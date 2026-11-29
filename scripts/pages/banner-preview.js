/**
 * AdVantage: banner preview.
 *
 * Read-only view of one saved banner, with its orientation, background, text, button, and
 * placements.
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
 * Runtime configuration for banner preview defaults and visual effect selectors.
 *
 * @type {Readonly<{
 *   assetType: string;
 *   defaults: Readonly<{
 *     orientation: string;
 *     bgType: string;
 *     bgColor: string;
 *     text: string;
 *     ctaText: string;
 *     fontFamily: string;
 *     contentAlign: string;
 *   }>;
 *   selectors: Readonly<{
 *     fadeSections: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  assetType: "banners",
  defaults: Object.freeze({
    orientation: "landscape",
    bgType: "color",
    bgColor: "#0f766e",
    text: "Big seasonal promotion - add a short and compelling message here.",
    ctaText: "Shop now",
    fontFamily: "system",
    contentAlign: "center",
  }),
  selectors: Object.freeze({
    fadeSections: ".fade-section",
  }),
});

// --- State ---

/**
 * Mutable runtime state for loaded banner preview data and URL parameters.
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
 * URL-derived banner preview parameters.
 *
 * @typedef {Object} BannerPreviewParams
 * @property {string | null} campaignId
 * @property {string | null} assetId
 * @property {string} type
 */

// --- DOM Cache ---
const dom = Object.freeze({
  title: () => getElement("#bp-title"),
  subtitle: () => getElement("#bp-subtitle"),
  statusPill: () => getElement("#bp-status-pill"),
  previewBack: () => getElement("#preview-back"),

  previewLayout: () => getElement("#preview-layout"),
  previewErrorState: () => getElement("#preview-error-state"),
  previewErrorMessage: () => getElement("#preview-error-message"),

  bannerPreview: () => getElement("#banner-preview"),
  bannerPreviewInner: () =>
    getElement("#banner-preview .banner-preview__inner"),
  previewBannerText: () => getElement("#preview-banner-text"),
  previewBannerCta: () => getElement("#preview-banner-cta"),
  previewBannerPlacements: () => getElement("#preview-banner-placements"),
});

// --- URL Helpers ---
function getParams() {
  const url = new URL(window.location.href);

  return {
    campaignId: url.searchParams.get("campaignId"),
    assetId: url.searchParams.get("assetId"),
    type: CONFIG.assetType,
  };
}

// --- Normalization Helpers ---
function normalizeMeta(asset) {
  const meta = asset?.meta || {};
  const background = meta.background || {};
  const content = meta.content || {};
  const styles = meta.styles || {};
  const placements = meta.placements || {};

  return {
    status: meta.status || "draft",
    orientation: meta.orientation || CONFIG.defaults.orientation,
    background: {
      type: background.type || CONFIG.defaults.bgType,
      color: background.color || CONFIG.defaults.bgColor,
      imageUrl: background.imageUrl || "",
    },
    content: {
      text: content.text || "",
      ctaText: content.ctaText || CONFIG.defaults.ctaText,
      ctaUrl: content.ctaUrl || "",
    },
    styles: {
      fontFamily: styles.fontFamily || CONFIG.defaults.fontFamily,
      contentAlign: styles.contentAlign || CONFIG.defaults.contentAlign,
    },
    placements: {
      homepage: !!placements.homepage,
      landingHero: !!placements.landingHero,
      landingInline: !!placements.landingInline,
      newsletter: !!placements.newsletter,
    },
  };
}

// --- Error State ---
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
 * Loads and normalizes the requested banner asset from application state.
 *
 * @returns {boolean}
 */
function loadBannerAsset() {
  state.params = getParams();

  if (!state.params.campaignId || !state.params.assetId) {
    showErrorState("Missing banner information.");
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
    console.error("Failed to load banner asset.", error);
  }

  if (!asset) {
    showErrorState("Banner asset not found.");
    return false;
  }

  state.campaign = campaign;
  state.asset = asset;
  state.meta = normalizeMeta(asset);

  return true;
}

// --- Page Title ---
function renderPageTitle() {
  document.title = `${state.asset?.name || "Banner Preview"} | ${ENV.APP_NAME}`;
}

// --- Status Display ---
function setStatusPill(statusKey) {
  const pill = dom.statusPill();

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

// --- Header Rendering ---
function renderHeader() {
  if (dom.title()) {
    dom.title().textContent = state.asset?.name || "Banner";
  }

  if (dom.subtitle()) {
    dom.subtitle().textContent = `This is the live banner preview for ${
      state.campaign?.name || "this campaign"
    }.`;
  }

  setStatusPill(state.meta.status);
}

// --- Preview Rendering ---
function applyPreviewOrientation() {
  const preview = dom.bannerPreview();

  if (!preview) return;

  preview.classList.remove(
    "banner-preview--landscape",
    "banner-preview--portrait",
    "banner-preview--square",
  );

  preview.classList.add(
    `banner-preview--${state.meta.orientation || CONFIG.defaults.orientation}`,
  );
}

function applyPreviewBackground() {
  const preview = dom.bannerPreview();

  if (!preview) return;

  if (
    state.meta.background.type === "image" &&
    state.meta.background.imageUrl
  ) {
    preview.style.backgroundImage = `url("${state.meta.background.imageUrl}")`;
    preview.classList.add("has-image");
    preview.style.backgroundSize = "cover";
    preview.style.backgroundPosition = "center";
    preview.style.backgroundColor =
      state.meta.background.color || CONFIG.defaults.bgColor;
    return;
  }

  preview.style.backgroundImage = "none";
  preview.classList.remove("has-image");
  preview.style.backgroundSize = "";
  preview.style.backgroundPosition = "";
  preview.style.backgroundColor =
    state.meta.background.color || CONFIG.defaults.bgColor;
}

function applyPreviewStyles() {
  const inner = dom.bannerPreviewInner();

  if (!inner) return;

  inner.classList.remove(
    "banner-preview__inner--align-left",
    "banner-preview__inner--align-center",
    "banner-preview__inner--align-right",
  );

  inner.classList.add(
    `banner-preview__inner--align-${state.meta.styles.contentAlign}`,
  );

  inner.style.fontFamily =
    state.meta.styles.fontFamily && state.meta.styles.fontFamily !== "system"
      ? state.meta.styles.fontFamily
      : "";
}

function renderPreviewContent() {
  if (dom.previewBannerText()) {
    dom.previewBannerText().style.color =
      state.meta.background.type === "image"
        ? "#fff"
        : readableText(state.meta.background.color);
    dom.previewBannerText().style.textShadow =
      state.meta.background.type === "image" ? "0 2px 5px #000" : "none";
    dom.previewBannerText().textContent =
      state.meta.content.text || CONFIG.defaults.text;
  }

  const cta = dom.previewBannerCta();

  if (!cta) return;

  const nextCta = cta.cloneNode(true);
  const ctaUrl = state.meta.content.ctaUrl.trim();

  nextCta.textContent = state.meta.content.ctaText || CONFIG.defaults.ctaText;

  cta.parentNode?.replaceChild(nextCta, cta);

  if (ctaUrl) {
    nextCta.style.cursor = "pointer";
    nextCta.title = ctaUrl;
    nextCta.addEventListener("click", () => {
      window.open(ctaUrl, "_blank", "noopener,noreferrer");
    });
    return;
  }

  nextCta.style.cursor = "default";
  nextCta.title = "";
}

function renderPreviewPlacements() {
  const container = dom.previewBannerPlacements();

  if (!container) return;

  container.innerHTML = "";

  const labels = [];

  if (state.meta.placements.homepage) labels.push("Homepage hero");
  if (state.meta.placements.landingHero) labels.push("Landing - hero");
  if (state.meta.placements.landingInline) labels.push("Landing - inline");
  if (state.meta.placements.newsletter) labels.push("Newsletter");

  if (!labels.length) {
    const empty = document.createElement("span");

    empty.className = "field-helper";
    empty.textContent = "No placements selected.";

    container.appendChild(empty);
    return;
  }

  labels.forEach((label) => {
    const item = document.createElement("span");

    item.className = "banner-placement-pill";
    item.textContent = label;

    container.appendChild(item);
  });
}

/**
 * Renders the complete banner preview UI from normalized runtime state.
 */
function renderBannerPreview() {
  renderPageTitle();
  renderHeader();
  applyPreviewOrientation();
  applyPreviewBackground();
  applyPreviewStyles();
  renderPreviewContent();
  renderPreviewPlacements();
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
function initBannerPreviewPage() {
  const user = guardPage({ requireAuth: true });
  if (!user) return;

  const isLoaded = loadBannerAsset();

  wireEvents();

  if (!isLoaded) return;

  renderBannerPreview();
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initBannerPreviewPage);
