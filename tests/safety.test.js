/**
 * AdVantage: safety tests.
 *
 * Safe URLs and images, cleaned metadata, the escaped HTML export, and the WCAG contrast helpers.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { safeUrl, sanitizeMetadata } from "../scripts/utils/media.js";
import { contrastRatio, readableText } from "../scripts/utils/colors.js";
import { exportCampaignHtml } from "../scripts/features/exporter.js";
import { buildTemplateCampaign } from "../scripts/features/templates.js";

test("safeUrl keeps web, mail, phone, and relative links and blocks script URLs", () => {
  for (const url of [
    "https://example.com",
    "mailto:a@example.com",
    "tel:+972",
    "./page.html",
    "#top",
  ]) {
    assert.equal(safeUrl(url), url);
  }
  for (const url of [
    "javascript:alert(1)",
    " JavaScript:alert(1)",
    "data:text/html,x",
    "//evil.example",
    "vbscript:x",
  ]) {
    assert.equal(safeUrl(url), "", url);
  }
});

test("image URLs allow only http(s) and base64 raster images", () => {
  assert.equal(
    safeUrl("data:image/png;base64,AAAA", { image: true }),
    "data:image/png;base64,AAAA",
  );
  assert.equal(
    safeUrl("data:image/svg+xml;base64,AAAA", { image: true }),
    "",
    "SVG can carry script",
  );
  assert.equal(safeUrl("mailto:a@example.com", { image: true }), "");
});

test("saved metadata is cleaned before it is stored", () => {
  const meta = sanitizeMetadata({
    content: {
      ctaUrl: "javascript:alert(1)",
      logoUrl: "https://example.com/logo.png",
      title: "Hi",
    },
  });
  assert.deepEqual(meta.content, {
    ctaUrl: "",
    logoUrl: "https://example.com/logo.png",
    title: "Hi",
  });
  assert.throws(
    () => sanitizeMetadata(JSON.parse('{"__proto__":{"x":1}}')),
    /Unsupported/,
  );
  assert.throws(() => sanitizeMetadata({ run: () => {} }), /Unsupported/);
});

test("the HTML export escapes content and drops unsafe colors and links", () => {
  const campaign = buildTemplateCampaign(
    "launch",
    "https://example.com/art.webp",
  );
  const [landing] = campaign.assets.landingPages;
  landing.meta.content.hero.title = '<img src=x onerror="alert(1)">';
  landing.meta.styles.heroBgColor = "red;background:url(https://evil.example)";
  campaign.assets.banners[0].meta.content.ctaUrl = "javascript:alert(1)";

  const html = exportCampaignHtml(campaign);
  assert.ok(!html.includes("<img src=x"), "content is escaped");
  assert.ok(html.includes("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;"));
  assert.ok(
    !html.includes("evil.example"),
    "a non-hex color never reaches a style attribute",
  );
  assert.ok(!html.includes("javascript:"), "an unsafe link becomes plain text");
  assert.equal(
    (html.match(/<h1>/g) || []).length,
    1,
    "one h1: the campaign name",
  );
});

test("contrast helpers follow the WCAG formula", () => {
  assert.equal(contrastRatio("#000000", "#ffffff"), 21);
  assert.equal(contrastRatio("#fff", "#ffffff"), 1);
  assert.equal(contrastRatio("not-a-color", "#ffffff"), null);
  assert.equal(readableText("#176d61"), "#ffffff");
  assert.equal(readableText("#dcf58b"), "#172b2b");
});
