/**
 * AdVantage: preview links.
 *
 * Builds the preview page URL of an asset from its type, campaign, and id.
 */

/**
 * The preview page URL for an asset, with the campaign, asset, and optional slug in the query
 * string.
 */
export function buildPreviewUrl(
  type,
  campaignId,
  assetId,
  slug = "",
  base = window.location.href,
) {
  const pages = {
    landingPages: "landing-preview.html",
    newsletters: "newsletter-preview.html",
    banners: "banner-preview.html",
  };
  if (!pages[type]) throw new Error("Unknown preview type.");
  const url = new URL(`./${pages[type]}`, base);
  url.searchParams.set("campaignId", campaignId);
  url.searchParams.set("assetId", assetId);
  if (slug) url.searchParams.set("slug", slug);
  return url.href;
}
