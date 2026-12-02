/**
 * AdVantage: HTML export.
 *
 * Turns a campaign into one standalone HTML file. Every value is escaped, colors are checked
 * against a hex pattern, and URLs pass through safeUrl.
 *
 * Heading levels: the campaign name is the page's <h1>, each asset name an <h2>, and the asset's
 * own headline an <h3>, so the exported page has a correct outline for screen readers.
 */

import { readableText } from "../utils/colors.js";
import { safeUrl } from "../utils/media.js";

const BRAND = "#176d61";
const INK = "#172b2b";
const SOFT = "#e6f2ed";

// --- Safe values ---
const HTML_ENTITIES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Escapes text for HTML content and attribute values. */
function escape(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => HTML_ENTITIES[character],
  );
}

/** Returns the color only if it is a hex color, so nothing else reaches a style attribute. */
function hexColor(value, fallback) {
  return /^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(value || "") ? value : fallback;
}

/** Makes relative URLs absolute, so links still work when the file is opened elsewhere. */
function absoluteUrl(value) {
  if (
    !value ||
    value.startsWith("#") ||
    /^(?:data:|https?:|mailto:|tel:)/i.test(value)
  ) {
    return value;
  }
  return typeof window === "undefined"
    ? value
    : new URL(value, window.location.href).href;
}

// --- Building blocks ---
function image(value, alt) {
  const url = absoluteUrl(safeUrl(value, { image: true }));
  return url ? `<img src="${escape(url)}" alt="${escape(alt)}">` : "";
}

/** A link styled as a button, or plain text in the same style when the URL is not safe. */
function button(text, url, accent = BRAND) {
  const label = escape(text || "Learn more");
  const href = absoluteUrl(safeUrl(url));
  if (!href) return `<span class="cta">${label}</span>`;

  const background = hexColor(accent, BRAND);
  const style = `background:${background};color:${readableText(background)}`;
  return `<a class="cta" style="${style}" href="${escape(href)}">${label}</a>`;
}

function list(items, render) {
  return Object.values(items || {})
    .map(render)
    .join("");
}

// --- Assets ---
function renderLanding(asset, campaign, title) {
  const meta = asset.meta || {};
  const content = meta.content || {};
  const styles = meta.styles || {};
  const hero = content.hero || {};
  const contact = content.contact || {};
  const banner = campaign.assets?.banners?.find(
    (item) => item.id === meta.banners?.heroBannerId,
  );

  const heroStyle = `background:${hexColor(styles.heroBgColor, SOFT)};color:${hexColor(styles.heroTextColor, INK)}`;
  const services = list(
    content.services,
    (item) =>
      `<section><h4>${escape(item.title)}</h4><p>${escape(item.desc)}</p></section>`,
  );
  const testimonials = Object.values(content.testimonials || {})
    .filter((item) => item.quote)
    .map(
      (item) =>
        `<blockquote>${escape(item.quote)}<footer>${escape(item.author)}</footer></blockquote>`,
    )
    .join("");

  return `<article id="asset-${escape(asset.id)}">${title}
<header style="${heroStyle}">
${image(hero.logoUrl, "Logo")}
<h3>${escape(hero.title)}</h3>
<p>${escape(hero.subtitle)}</p>
${button(hero.ctaText, `#contact-${asset.id}`, styles.heroCtaColor)}
${image(hero.imageUrl, "")}
</header>
${banner ? renderBanner(banner, asset.id) : ""}
<div class="grid">${services}</div>
${testimonials}
<footer id="contact-${escape(asset.id)}">
<h4>${escape(contact.headline)}</h4>
<p>${escape(contact.ctaText)}</p>
${escape(contact.footerBusinessName)}
</footer>
</article>`;
}

function renderNewsletter(asset, campaign, title) {
  const meta = asset.meta || {};
  const content = meta.content || {};
  const styles = meta.styles || {};
  const cta = content.cta || {};
  const landing = campaign.assets?.landingPages?.find(
    (item) => item.id === cta.landingId,
  );
  const ctaUrl =
    cta.type === "landing" && landing ? `#asset-${landing.id}` : cta.url;
  const style = `background:${hexColor(styles.bgColor, "#ffffff")};color:${hexColor(styles.textColor, INK)}`;

  return `<article id="asset-${escape(asset.id)}" style="${style}">${title}
${image(content.logoUrl, "Logo")}
<p>${escape(content.fromName)} · ${escape(content.subject)}</p>
<small>${escape(content.preheader)}</small>
<h3>${escape(content.title)}</h3>
<p>${escape(content.subtitle)}</p>
${image(content.heroImageUrl, "")}
<h4>${escape(content.heading)}</h4>
<p class="body">${escape(content.bodyText)}</p>
<aside><h4>${escape(content.promoTitle)}</h4><p>${escape(content.promoText)}</p></aside>
${button(cta.text, ctaUrl, styles.accentColor)}
<footer>${escape(content.footerText)}</footer>
</article>`;
}

/** `insideId` is set when the banner is shown inside a landing page, which gives it a unique id. */
function renderBanner(asset, insideId = "", title = "") {
  const meta = asset.meta || {};
  const content = meta.content || {};
  const background = meta.background || {};
  const color = hexColor(background.color, SOFT);
  const id = insideId ? `${asset.id}-in-${insideId}` : asset.id;
  const artwork =
    background.type === "image" ? image(background.imageUrl, "") : "";

  return `<article id="asset-${escape(id)}" class="banner" style="background-color:${color};color:${readableText(color)}">${title}
${artwork}
<p class="banner__text">${escape(content.text)}</p>
${button(content.ctaText, content.ctaUrl)}
</article>`;
}

/** One asset as escaped HTML for the export. */
export function renderAsset(type, asset, campaign) {
  const title = `<h2>${escape(asset.name)}</h2>`;
  if (type === "landingPages") return renderLanding(asset, campaign, title);
  if (type === "newsletters") return renderNewsletter(asset, campaign, title);
  return renderBanner(asset, "", title);
}

// --- Document ---
const EXPORT_CSS = `
body { margin: 0; background: #f4f7f5; color: ${INK}; font: 17px/1.65 system-ui, sans-serif; }
main { max-width: 1000px; margin: auto; padding: 24px; }
article { margin: 24px 0; padding: clamp(18px, 4vw, 48px); border-radius: 20px; background: #ffffff; overflow-wrap: anywhere; }
header, footer, aside { padding: 24px; border-radius: 12px; }
h1, h3 { font-size: clamp(28px, 5vw, 48px); line-height: 1.15; }
img { display: block; max-width: 100%; max-height: 440px; margin: 16px auto; object-fit: contain; }
.cta { display: inline-block; padding: 12px 24px; border-radius: 9px; background: ${BRAND}; color: #ffffff; text-decoration: none; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); gap: 20px; }
.body { white-space: pre-wrap; }
blockquote { padding: 16px; border-left: 4px solid ${BRAND}; }
.banner { text-align: center; }
.banner__text { font-size: clamp(22px, 4vw, 36px); font-weight: 700; }
a:focus-visible { outline: 3px solid #f59e0b; outline-offset: 4px; }
@media print { body { background: #ffffff; } article { break-inside: avoid; } }
`;

/**
 * The whole campaign (landing pages, newsletters, and banners) as one self-contained HTML document.
 */
export function exportCampaignHtml(campaign) {
  const assets = ["landingPages", "newsletters", "banners"]
    .flatMap((type) =>
      (campaign.assets?.[type] || []).map((asset) =>
        renderAsset(type, asset, campaign),
      ),
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${escape(campaign.name)}</title>
<style>${EXPORT_CSS}</style>
</head>
<body>
<main>
<h1>${escape(campaign.name)}</h1>
<p>${escape(campaign.description)}</p>
${assets || "<p>This campaign has no assets yet.</p>"}
</main>
</body>
</html>
`;
}
