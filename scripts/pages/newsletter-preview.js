/**
 * AdVantage: newsletter preview.
 *
 * Read-only view of one saved newsletter, laid out like an email with its header, content, and call
 * to action.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { readableText } from "../utils/colors.js";
import { initScrollReveal } from "../utils/animations.js";
import { guardPage } from "../core/auth-guard.js";
import { ENV, ROUTES } from "../core/config.js";
import { getElement, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";

// --- Configuration ---

/**
 * Runtime configuration for newsletter preview rendering,
 * CTA handling, fallback content, and visual effects.
 *
 * @type {Readonly<{
 *   assetType: string;
 *   ctaTypes: Readonly<{
 *     url: string;
 *     landing: string;
 *   }>;
 *   defaults: Readonly<Record<string, string>>;
 *   styles: Readonly<{
 *     bgColor: string;
 *     textColor: string;
 *     accentColor: string;
 *     promoBgColor: string;
 *   }>;
 *   selectors: Readonly<{
 *     fadeSections: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  assetType: "newsletters",
  ctaTypes: Object.freeze({
    url: "url",
    landing: "landing",
  }),
  defaults: Object.freeze({
    subject: "Your Newsletter Subject",
    preheader: "Short preheader text that appears in the inbox…",
    businessName: "Your Business Inc.",
    title: "Your Newsletter Title",
    subtitle: "A short, catchy subtitle that makes people want to read more.",
    heading: "Main Story Heading",
    bodyText:
      "This is the main body of your newsletter. Tell your story here in a couple of short, readable paragraphs.",
    promoTitle: "Special promotion!",
    promoText: "Get 50% off on your next purchase this week only.",
    ctaText: "Read more",
    footerText: "You receive this email because you subscribed to our updates.",
    blankImageSrc:
      "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==",
  }),
  styles: Object.freeze({
    bgColor: "#ffffff",
    textColor: "#0f172a",
    accentColor: "#176d61",
    promoBgColor: "#16a34a",
  }),
  selectors: Object.freeze({
    fadeSections: ".fade-section",
  }),
});

// --- State ---

/**
 * Mutable runtime state for newsletter preview routing,
 * hydrated asset data, and normalized rendering metadata.
 *
 * @type {{
 *   campaign: object | null;
 *   asset: object | null;
 *   meta: object | null;
 *   params: {
 *     campaignId: string | null;
 *     assetId: string | null;
 *     type: string;
 *   };
 * }}
 */
const state = {
  campaign: null,
  asset: null,
  meta: null,
  params: {
    campaignId: null,
    assetId: null,
    type: CONFIG.assetType,
  },
};

/**
 * URL-derived newsletter preview routing parameters.
 *
 * @typedef {Object} NewsletterPreviewParams
 * @property {string | null} campaignId
 * @property {string | null} assetId
 * @property {string} type
 */

/**
 * Normalized newsletter preview metadata used by the rendering layer.
 *
 * @typedef {Object} NormalizedNewsletterMeta
 * @property {string} status
 * @property {{
 *   subject: string;
 *   preheader: string;
 *   fromName: string;
 *   businessName: string;
 *   logoUrl: string;
 *   title: string;
 *   subtitle: string;
 *   heroImageUrl: string;
 *   heading: string;
 *   bodyText: string;
 *   promoTitle: string;
 *   promoText: string;
 *   footerText: string;
 *   cta: {
 *     text: string;
 *     type: string;
 *     url: string;
 *     landingId: string;
 *   };
 * }} content
 * @property {{
 *   bgColor: string;
 *   textColor: string;
 *   accentColor: string;
 *   promoBgColor: string;
 * }} styles
 */

// --- DOM Cache ---
const dom = Object.freeze({
  nlpTitle: () => getElement("#nlp-title"),
  nlpSubtitle: () => getElement("#nlp-subtitle"),
  nlpStatusPill: () => getElement("#nlp-status-pill"),
  previewBack: () => getElement("#preview-back"),

  previewLayout: () => getElement("#preview-layout"),
  previewErrorState: () => getElement("#preview-error-state"),
  previewErrorMessage: () => getElement("#preview-error-message"),

  previewInner: () =>
    getElement("#newsletter-preview .newsletter-preview__inner"),

  previewNlFrom: () => getElement("#preview-nl-from"),
  previewNlSubject: () => getElement("#preview-nl-subject"),
  previewNlPreheader: () => getElement("#preview-nl-preheader"),

  previewNlLogo: () => getElement("#preview-nl-logo"),

  previewNlTitle: () => getElement("#preview-nl-title"),
  previewNlSubtitle: () => getElement("#preview-nl-subtitle"),
  previewNlHeroImage: () => getElement("#preview-nl-hero-image"),

  previewNlHeading: () => getElement("#preview-nl-heading"),
  previewNlText: () => getElement("#preview-nl-text"),

  previewNlPromo: () => getElement("#preview-nl-promo"),
  previewNlPromoTitle: () => getElement("#preview-nl-promo-title"),
  previewNlPromoText: () => getElement("#preview-nl-promo-text"),

  previewNlCta: () => getElement("#preview-nl-cta"),

  previewNlBusinessName: () => getElement("#preview-nl-business-name"),
  previewNlFooterText: () => getElement("#preview-nl-footer-text"),
});

// Content colors are independent of the workspace light/dark setting.
function getThemeDefaultBgColor(currentColor) {
  return currentColor || CONFIG.styles.bgColor;
}
function getThemeDefaultTextColor(currentColor) {
  return currentColor || CONFIG.styles.textColor;
}

// --- URL Helpers ---

/**
 * Resolves URL-derived newsletter preview routing parameters.
 *
 * @returns {NewsletterPreviewParams}
 */
function getParams() {
  const url = new URL(window.location.href);

  return {
    campaignId: url.searchParams.get("campaignId"),
    assetId: url.searchParams.get("assetId"),
    type: CONFIG.assetType,
  };
}

// --- Normalization Helpers ---
/**
 * Normalizes persisted newsletter metadata into preview-safe rendering structures.
 *
 * @param {object} asset
 * @returns {NormalizedNewsletterMeta}
 */
function normalizeMeta(asset) {
  const meta = asset?.meta || {};
  const content = meta.content || {};
  const styles = meta.styles || {};
  const cta = content.cta || {};

  return {
    status: meta.status || "draft",
    content: {
      subject: content.subject || "",
      preheader: content.preheader || "",
      fromName: content.fromName || content.businessName || "",
      businessName: content.businessName || content.fromName || "",
      logoUrl: content.logoUrl || "",
      title: content.title || content.heroTitle || "",
      subtitle: content.subtitle || "",
      heroImageUrl: content.heroImageUrl || "",
      heading: content.heading || "",
      bodyText: content.bodyText || "",
      promoTitle: content.promoTitle || "",
      promoText: content.promoText || "",
      footerText: content.footerText || "",
      cta: {
        text: cta.text || content.ctaText || "",
        type: cta.type || (content.ctaUrl ? CONFIG.ctaTypes.url : ""),
        url: cta.url || content.ctaUrl || "",
        landingId: cta.landingId || "",
      },
    },
    styles: {
      bgColor: getThemeDefaultBgColor(styles.bgColor),
      textColor: getThemeDefaultTextColor(styles.textColor),
      accentColor: styles.accentColor || CONFIG.styles.accentColor,
      promoBgColor: styles.promoBgColor || CONFIG.styles.promoBgColor,
    },
  };
}

// --- Error State ---

/**
 * Switches the preview UI into an error-state presentation mode.
 *
 * @param {string} message
 */
function showErrorState(message) {
  if (dom.previewLayout()) {
    dom.previewLayout().hidden = true;
  }

  if (dom.previewErrorState()) {
    dom.previewErrorState().hidden = false;
  }

  if (dom.previewErrorMessage()) {
    dom.previewErrorMessage().textContent = message;
  }
}

// --- Data Access ---

/**
 * Loads and hydrates newsletter preview runtime state from persisted campaign assets.
 *
 * @returns {boolean}
 */
function loadNewsletterAsset() {
  state.params = getParams();

  if (!state.params.campaignId || !state.params.assetId) {
    showErrorState("Missing newsletter information.");
    return false;
  }

  const campaign = appState.getCampaignById(state.params.campaignId);

  if (!campaign) {
    showErrorState("Campaign not found.");
    return false;
  }

  let asset = null;

  try {
    asset = appState.getCampaignAsset(
      state.params.campaignId,
      state.params.type,
      state.params.assetId,
    );
  } catch (error) {
    console.error("Failed to load newsletter asset.", error);
  }

  if (!asset) {
    showErrorState("Newsletter asset not found.");
    return false;
  }

  state.campaign = campaign;
  state.asset = asset;
  state.meta = normalizeMeta(asset);

  return true;
}

// --- Page Title ---
function renderPageTitle() {
  document.title = `${state.asset?.name || "Newsletter Preview"} | ${ENV.APP_NAME}`;
}

// --- Status Display ---
function setStatusPill(statusKey) {
  const pill = dom.nlpStatusPill();

  if (!pill) return;

  pill.className = "editor-status-pill";

  if (statusKey === "published") {
    pill.textContent = "Ready";
    pill.classList.add("editor-status-pill--published");
    return;
  }

  pill.textContent = "Draft";
  pill.classList.add("editor-status-pill--draft");
}

// --- CTA Helpers ---

/**
 * Resolves the effective CTA destination URL from normalized newsletter preview metadata.
 *
 * @param {NormalizedNewsletterMeta} meta
 * @returns {string}
 */
function resolveCtaHref(meta) {
  const cta = meta.content.cta;

  if (cta.type === CONFIG.ctaTypes.url) {
    return cta.url || "";
  }

  if (cta.type === CONFIG.ctaTypes.landing) {
    const landingPages = state.campaign?.assets?.landingPages || [];
    const landing = landingPages.find((item) => item.id === cta.landingId);

    return landing?.url || "";
  }

  return "";
}

// --- Image Rendering ---
function renderPreviewLogo(logoUrl) {
  const logo = dom.previewNlLogo();

  if (!logo) return;

  const safeLogoUrl = String(logoUrl || "").trim();

  if (safeLogoUrl) {
    logo.hidden = false;
    logo.style.display = "block";
    logo.src = safeLogoUrl;
    logo.alt = "Business logo";
    return;
  }

  logo.hidden = true;
  logo.style.display = "none";
  logo.src = CONFIG.defaults.blankImageSrc;
  logo.alt = "";
}

function renderPreviewHeroImage(heroImageUrl) {
  const image = dom.previewNlHeroImage();

  if (!image) return;

  const safeImageUrl = String(heroImageUrl || "").trim();

  if (safeImageUrl) {
    image.hidden = false;
    image.style.display = "block";
    image.src = safeImageUrl;
    image.alt = "Newsletter hero image";
    return;
  }

  image.hidden = true;
  image.style.display = "none";
  image.src = CONFIG.defaults.blankImageSrc;
  image.alt = "";
}

// --- Header Rendering ---

/**
 * Renders newsletter preview header metadata and publication state.
 */
function renderHeader() {
  if (dom.nlpTitle()) {
    dom.nlpTitle().textContent = state.asset?.name || "Newsletter preview";
  }

  if (dom.nlpSubtitle()) {
    dom.nlpSubtitle().textContent = `This is the live newsletter preview for ${
      state.campaign?.name || "this campaign"
    }.`;
  }

  setStatusPill(state.meta.status);
}

// --- Preview Rendering ---

/**
 * Applies normalized preview shell styling and theme-aware rendering colors.
 */
function renderPreviewShell() {
  if (dom.previewInner()) {
    dom.previewInner().style.backgroundColor = state.meta.styles.bgColor;
    dom.previewInner().style.color = state.meta.styles.textColor;
  }
}

/**
 * Renders normalized email header metadata for the newsletter preview.
 */
function renderEmailHeaders() {
  const content = state.meta.content;
  const fromName =
    content.fromName || content.businessName || CONFIG.defaults.businessName;

  if (dom.previewNlFrom()) {
    dom.previewNlFrom().textContent = `From: ${fromName}`;
  }

  if (dom.previewNlSubject()) {
    dom.previewNlSubject().textContent =
      content.subject || CONFIG.defaults.subject;
  }

  if (dom.previewNlPreheader()) {
    dom.previewNlPreheader().textContent =
      content.preheader || CONFIG.defaults.preheader;
  }
}

/**
 * Renders the main newsletter preview content and branding sections.
 */
function renderMainContent() {
  const content = state.meta.content;

  renderPreviewLogo(content.logoUrl);

  if (dom.previewNlTitle()) {
    dom.previewNlTitle().textContent = content.title || CONFIG.defaults.title;
  }

  if (dom.previewNlSubtitle()) {
    dom.previewNlSubtitle().textContent =
      content.subtitle || CONFIG.defaults.subtitle;
  }

  renderPreviewHeroImage(content.heroImageUrl);

  if (dom.previewNlHeading()) {
    dom.previewNlHeading().textContent =
      content.heading || CONFIG.defaults.heading;
  }

  if (dom.previewNlText()) {
    dom.previewNlText().textContent =
      content.bodyText || CONFIG.defaults.bodyText;
  }
}

/**
 * Renders newsletter promotion content and promotion visibility state.
 */
function renderPromotion() {
  const content = state.meta.content;
  const hasPromo = !!(content.promoTitle || content.promoText);

  if (dom.previewNlPromo()) {
    dom.previewNlPromo().hidden = !hasPromo;
    dom.previewNlPromo().style.backgroundColor = state.meta.styles.promoBgColor;
  }

  if (dom.previewNlPromoTitle()) {
    dom.previewNlPromoTitle().textContent =
      content.promoTitle || CONFIG.defaults.promoTitle;
  }

  if (dom.previewNlPromoText()) {
    dom.previewNlPromoText().style.color = readableText(
      state.meta.styles.promoBgColor,
    );
    dom.previewNlPromoText().textContent =
      content.promoText || CONFIG.defaults.promoText;
  }
}

/**
 * Renders and synchronizes the newsletter CTA preview button interaction state.
 */
function renderCta() {
  const ctaButton = dom.previewNlCta();

  if (!ctaButton) return;

  const href = resolveCtaHref(state.meta);
  const nextButton = ctaButton.cloneNode(true);

  nextButton.textContent =
    state.meta.content.cta.text || CONFIG.defaults.ctaText;
  nextButton.style.background = state.meta.styles.accentColor;
  nextButton.style.backgroundColor = state.meta.styles.accentColor;

  ctaButton.parentNode?.replaceChild(nextButton, ctaButton);

  if (href) {
    nextButton.style.cursor = "pointer";
    nextButton.title = href;

    nextButton.addEventListener("click", () => {
      window.open(href, "_blank", "noopener,noreferrer");
    });

    return;
  }

  nextButton.style.cursor = "default";
  nextButton.title = "";
}

/**
 * Renders newsletter footer branding and subscription messaging.
 */
function renderFooter() {
  const content = state.meta.content;

  if (dom.previewNlBusinessName()) {
    dom.previewNlBusinessName().textContent =
      content.businessName || content.fromName || CONFIG.defaults.businessName;
  }

  if (dom.previewNlFooterText()) {
    dom.previewNlFooterText().textContent =
      content.footerText || CONFIG.defaults.footerText;
  }
}

/**
 * Renders the complete newsletter preview experience from hydrated runtime state.
 */
function renderNewsletterPreview() {
  renderPageTitle();
  renderHeader();
  renderPreviewShell();
  renderEmailHeaders();
  renderMainContent();
  renderPromotion();
  renderCta();
  renderFooter();
}

// --- Events ---
function wireEvents() {
  dom.previewBack()?.addEventListener("click", () => {
    const campaignId = state.params.campaignId || "";

    if (!campaignId) {
      window.location.href = ROUTES.CAMPAIGNS;
      return;
    }

    window.location.href = `./campaign.html?id=${encodeURIComponent(campaignId)}`;
  });
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---

/**
 * Initializes newsletter preview authentication,
 * state hydration, rendering, and visual interactions.
 */
function initNewsletterPreviewPage() {
  const user = guardPage({ requireAuth: true });
  if (!user) return;

  const isLoaded = loadNewsletterAsset();

  wireEvents();

  if (!isLoaded) return;

  renderNewsletterPreview();

  window.addEventListener("advantage:theme-change", () => {
    state.meta = normalizeMeta(state.asset);
    renderNewsletterPreview();
  });

  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initNewsletterPreviewPage);
