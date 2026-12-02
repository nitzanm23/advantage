/**
 * AdVantage: asset covers.
 *
 * Builds the small visual cover of a landing page, newsletter, or banner from its saved content,
 * for the template gallery and campaign cards. Image URLs pass through safeUrl first.
 */

import { element } from "./ui.js";
import { safeUrl } from "../utils/media.js";
import { readableText } from "../utils/colors.js";

function validColor(value, fallback) {
  return /^#[a-f\d]{6}$/i.test(value || "") ? value : fallback;
}

/** A lightweight content preview, based on the actual saved asset, without an iframe per card. */
export function createAssetCover(type, asset, { large = false } = {}) {
  const meta = asset?.meta || {},
    content = meta.content || {},
    styles = meta.styles || {};
  const root = element(
    "div",
    `asset-cover asset-cover--${type}${large ? " asset-cover--large" : ""}`,
  );
  root.setAttribute("aria-hidden", "true");
  let title, subtitle, imageUrl, bg, text, cta;
  if (type === "landingPages") {
    title = content.hero?.title;
    subtitle = content.hero?.subtitle;
    imageUrl = content.hero?.imageUrl || content.hero?.logoUrl;
    bg = styles.heroBgColor;
    text = styles.heroTextColor;
    cta = content.hero?.ctaText;
  } else if (type === "newsletters") {
    title = content.title || content.subject;
    subtitle = content.subtitle;
    imageUrl = content.heroImageUrl || content.logoUrl;
    bg = "#ffffff";
    text = styles.textColor;
    cta = content.cta?.text;
  } else {
    title = content.text;
    subtitle = asset?.name;
    imageUrl = meta.background?.imageUrl;
    bg = meta.background?.color;
    text = imageUrl ? "#ffffff" : readableText(bg);
    cta = content.ctaText;
  }
  bg = validColor(bg, "#e7eee4");
  text = validColor(text, "#203e30");
  root.style.setProperty("--cover-bg", bg);
  root.style.setProperty("--cover-text", text);
  const visual = element("div", "asset-cover__art");
  const url = safeUrl(imageUrl, { image: true });
  if (url) {
    const image = element("img");
    image.src = url;
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener(
      "error",
      () => {
        image.remove();
        visual.classList.add("is-placeholder");
      },
      { once: true },
    );
    visual.append(image);
  } else visual.classList.add("is-placeholder");
  const copy = element("div", "asset-cover__copy");
  copy.append(
    element(
      "span",
      "asset-cover__eyebrow",
      type === "newsletters"
        ? content.fromName || "YOUR NEWSLETTER"
        : meta.templateKey
          ? "THE CAMPAIGN EDIT"
          : "YOUR NEXT IDEA",
    ),
  );
  copy.append(
    element(
      "strong",
      "asset-cover__title",
      title || asset?.name || "Make something memorable.",
    ),
  );
  copy.append(
    element(
      "span",
      "asset-cover__subtitle",
      subtitle || "A fresh start, ready for your ideas.",
    ),
  );
  copy.append(element("span", "asset-cover__cta", cta || "Discover more"));
  if (type === "newsletters") {
    root.append(
      element(
        "div",
        "asset-cover__mailbar",
        content.subject || "Your campaign announcement",
      ),
      visual,
      copy,
    );
  } else root.append(copy, visual);
  return root;
}

/**
 * The cover for a campaign card: its first landing page, newsletter, or banner, or a placeholder
 * with the campaign name.
 */
export function createCampaignCover(campaign) {
  for (const type of ["landingPages", "newsletters", "banners"]) {
    const asset = campaign.assets?.[type]?.[0];
    if (asset) return createAssetCover(type, asset);
  }
  return createAssetCover("landingPages", { name: campaign.name });
}
