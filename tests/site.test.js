/**
 * AdVantage: site tests.
 *
 * Static checks with no browser: local files, self-hosted assets, icons, page metadata, ARIA
 * references, indexing, and README links.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PUBLIC_PAGES } from "../scripts/core/config.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (path) => readFileSync(resolve(root, path), "utf8");
const pages = readdirSync(root).filter((file) => file.endsWith(".html"));
const components = ["components/navbar.html", "components/footer.html"];
const sprite = read("assets/icons/icons.svg");
const symbols = new Set(
  [...sprite.matchAll(/<symbol id="([^"]+)"/g)].map((match) => match[1]),
);

function scriptFiles(dir = "scripts") {
  return readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap(
    (entry) =>
      // Hidden system files such as macOS .DS_Store are not project files
      entry.name.startsWith(".")
        ? []
        : entry.isDirectory()
          ? scriptFiles(`${dir}/${entry.name}`)
          : [`${dir}/${entry.name}`],
  );
}

test("every local file a page or component links to exists", () => {
  for (const file of [...pages, ...components]) {
    for (const [, url] of read(file).matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      if (/^(?:https?:|mailto:|tel:|#|data:)/.test(url)) continue;
      // 404.html sets <base href="/advantage/">, the site's root on GitHub Pages
      const path = url.split(/[?#]/)[0].replace(/^\/advantage\//, "./");
      assert.ok(
        existsSync(resolve(root, path)),
        `${file} links to a missing file: ${url}`,
      );
    }
  }
});

test("nothing loads from another site: fonts, icons, and scripts are self-hosted", () => {
  for (const file of [...pages, ...components]) {
    const html = read(file);
    for (const [tag] of html.matchAll(/<(?:script|link|img|iframe)\b[^>]*>/g)) {
      if (/rel="canonical"/.test(tag)) continue;
      assert.ok(
        !/(?:src|href)="(?:https?:)?\/\//.test(tag),
        `${file} loads a remote file: ${tag}`,
      );
    }
  }
});

test("every icon the pages and scripts use exists in the sprite", () => {
  for (const file of [...pages, ...components]) {
    for (const [, id] of read(file).matchAll(/icons\.svg#([a-z0-9-]+)/g)) {
      assert.ok(symbols.has(id), `${file} uses a missing icon: ${id}`);
    }
  }
  for (const file of scriptFiles()) {
    for (const [, id] of read(file).matchAll(/"(bx[sl]?-[a-z0-9-]+)"/g)) {
      assert.ok(symbols.has(id), `${file} uses a missing icon: ${id}`);
    }
  }
});

test("every page has the shared metadata, one h1, and unique ids", () => {
  for (const file of pages) {
    const html = read(file);
    assert.match(html, /<html lang="en">/, file);
    assert.match(
      html,
      /<title>[^<]+\| ?AdVantage|<title>AdVantage \|/,
      `${file}: title`,
    );
    assert.match(
      html,
      /<meta\s+name="description"\s+content="[^"]{50,}"/,
      `${file}: description`,
    );
    assert.match(
      html,
      /<meta name="author" content="NM Dev · Nitzan Mizrachi" \/>/,
      `${file}: author`,
    );
    assert.equal(
      (html.match(/<h1\b/g) || []).length,
      1,
      `${file}: exactly one h1`,
    );

    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
    assert.deepEqual(duplicates, [], `${file}: duplicate ids`);
  }
});

test("ARIA references point to ids on the same page", () => {
  for (const file of pages) {
    const html = read(file);
    const ids = new Set(
      [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]),
    );
    for (const [, value] of html.matchAll(
      /aria-(?:labelledby|describedby|controls)="([^"]+)"/g,
    )) {
      for (const id of value.split(/\s+/))
        assert.ok(ids.has(id), `${file}: missing #${id}`);
    }
  }
});

test("public pages are indexed with Open Graph tags; workspace pages are not", () => {
  for (const file of pages) {
    const html = read(file);
    const isPublic = PUBLIC_PAGES.includes(file);
    assert.equal(
      /name="robots" content="noindex"/.test(html),
      !isPublic,
      `${file}: robots`,
    );
    assert.equal(
      /property="og:image"/.test(html),
      isPublic,
      `${file}: Open Graph`,
    );
  }
  for (const page of PUBLIC_PAGES.filter(Boolean)) {
    assert.ok(pages.includes(page), `config lists a missing page: ${page}`);
  }
});

test("every local file the README links to exists", () => {
  const links = read("README.md").matchAll(
    /(?:src|href)="\.\/([^"#]+)"|\]\((?!https?:|#)([^)]+)\)/g,
  );
  for (const [, attribute, markdown] of links) {
    const path = attribute ?? markdown;
    assert.ok(
      existsSync(resolve(root, path)),
      `README links to a missing file: ${path}`,
    );
  }
});

test("the editor preview frame loads stylesheets that exist", () => {
  const source = read("scripts/features/editor-workspace.js");
  const names = [
    ...source.matchAll(/"((?:base|shared|components|pages)\/[a-z-]+)"/g),
  ];
  assert.ok(names.length > 0, "no stylesheet list found");
  for (const [, name] of names) {
    assert.ok(
      existsSync(resolve(root, `styles/${name}.css`)),
      `missing styles/${name}.css`,
    );
  }
});
