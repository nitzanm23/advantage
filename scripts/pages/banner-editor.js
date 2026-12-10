/**
 * AdVantage: banner editor.
 *
 * Edits one banner: text, button, background color or uploaded image, orientation, and placements,
 * with a live preview. Saves a draft or marks the banner ready.
 */

import { readableText } from "../utils/colors.js";
import { initEditorWorkspace } from "../features/editor-workspace.js";
import { notify } from "../components/ui.js";
import { readImageUpload, safeUrl } from "../utils/media.js";
import { createEditorSession } from "../features/editor-session.js";
import { buildPreviewUrl } from "../utils/urls.js";

let editorSession;

import "../components/navbar.js";
import "../components/footer.js";

import { initScrollReveal } from "../utils/animations.js";
import { guardPage } from "../core/auth-guard.js";
import { ENV, ROUTES } from "../core/config.js";
import { getElement, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";

// --- Configuration ---
/**
 * Banner editor settings: the asset type, edit modes, validation limits, defaults, and selectors.
 *
 * @type {Readonly<{
 *   assetType: string;
 *   mode: Readonly<{
 *     create: string;
 *     edit: string;
 *   }>;
 *   validation: Readonly<{
 *     minNameLength: number;
 *   }>;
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
  mode: Object.freeze({
    create: "create",
    edit: "edit",
  }),
  validation: Object.freeze({
    minNameLength: 3,
  }),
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
 * The campaign and banner being edited, and the URL parameters.
 *
 * @type {{
 *   campaign: object | null;
 *   asset: object | null;
 *   params: {
 *     campaignId: string | null;
 *     assetId: string | null;
 *     mode: string;
 *     type: string;
 *   };
 * }}
 */
const state = {
  campaign: null,
  asset: null,
  params: {
    campaignId: null,
    assetId: null,
    mode: CONFIG.mode.edit,
    type: CONFIG.assetType,
  },
};

/**
 * Parameters read from the editor's URL.
 *
 * @typedef {Object} BannerEditorParams
 * @property {string | null} campaignId
 * @property {string | null} assetId
 * @property {string} mode
 * @property {string} type
 */

/**
 * Values from the banner form.
 *
 * @typedef {Object} BannerFormData
 * @property {string} name
 * @property {string} orientation
 * @property {{
 *   type: string;
 *   color: string;
 *   imageUrl: string;
 * }} background
 * @property {{
 *   text: string;
 *   ctaText: string;
 *   ctaUrl: string;
 * }} content
 * @property {{
 *   fontFamily: string;
 *   contentAlign: string;
 * }} styles
 * @property {{
 *   homepage: boolean;
 *   landingHero: boolean;
 *   landingInline: boolean;
 *   newsletter: boolean;
 * }} placements
 */

// --- DOM Cache ---
const dom = Object.freeze({
  editorTitle: () => getElement("#editor-title"),
  editorSubtitle: () => getElement("#editor-subtitle"),
  editorStatusPill: () => getElement("#editor-status-pill"),
  editorBack: () => getElement("#editor-back"),

  bannerName: () => getElement("#banner-name"),
  bannerOrientation: () => getElement("#banner-orientation"),
  bannerUrl: () => getElement("#banner-url"),

  bannerBgType: () => getElement("#banner-bg-type"),
  bannerBgColor: () => getElement("#banner-bg-color"),
  bannerBgImageUrl: () => getElement("#banner-bg-image-url"),
  bannerBgImageFile: () => getElement("#banner-bg-image-file"),

  bannerText: () => getElement("#banner-text"),
  bannerCtaText: () => getElement("#banner-cta-text"),
  bannerCtaUrl: () => getElement("#banner-cta-url"),

  bannerFont: () => getElement("#banner-font"),
  bannerAlign: () => getElement("#banner-align"),

  placementHomepage: () => getElement("#placement-homepage"),
  placementLandingHero: () => getElement("#placement-landing-hero"),
  placementLandingInline: () => getElement("#placement-landing-inline"),
  placementNewsletter: () => getElement("#placement-newsletter"),

  bannerErrorName: () => getElement("#banner-error-name"),
  bannerErrorText: () => getElement("#banner-error-text"),
  bannerErrorBgImage: () => getElement("#banner-error-bg-image"),
  bannerGlobalError: () => getElement("#banner-global-error"),

  bannerPreview: () => getElement("#banner-preview"),
  bannerPreviewInner: () =>
    getElement("#banner-preview .banner-preview__inner"),
  previewBannerText: () => getElement("#preview-banner-text"),
  previewBannerCta: () => getElement("#preview-banner-cta"),
  previewBannerPlacements: () => getElement("#preview-banner-placements"),

  btnSaveDraft: () => getElement("#btn-save-draft"),
  btnPublish: () => getElement("#btn-publish"),
});

// --- URL Helpers ---
function getParams() {
  const url = new URL(window.location.href);

  return {
    campaignId: url.searchParams.get("campaignId"),
    assetId: url.searchParams.get("assetId"),
    mode: url.searchParams.get("mode") || CONFIG.mode.edit,
    type: CONFIG.assetType,
  };
}

function buildBannerUrl(baseOrigin, campaignId, assetId) {
  return buildPreviewUrl("banners", campaignId, assetId);
}

// --- Normalization Helpers ---
function normalizeText(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ");
}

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

// --- Data Access ---
function safeGetCampaignAndAsset(params) {
  if (!params.campaignId) {
    return { campaign: null, asset: null };
  }

  const campaign = appState.getCampaignById(params.campaignId);

  if (!campaign) {
    return { campaign: null, asset: null };
  }

  if (!params.assetId) {
    return { campaign, asset: null };
  }

  try {
    return {
      campaign,
      asset: appState.getCampaignAsset(
        params.campaignId,
        params.type,
        params.assetId,
      ),
    };
  } catch (error) {
    console.error("Failed to load banner asset.", error);
    return { campaign, asset: null };
  }
}

// --- Page Title ---
function renderPageTitle() {
  document.title = `${state.asset?.name || "Banner Editor"} | ${ENV.APP_NAME}`;
}

// --- Status Display ---
function setStatusPill(statusKey) {
  const pill = dom.editorStatusPill();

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

// --- Form Management ---
function fillForm(asset, meta) {
  if (dom.editorTitle()) {
    dom.editorTitle().textContent = asset?.name || "Banner";
  }

  if (dom.bannerName()) dom.bannerName().value = asset?.name || "";
  if (dom.bannerOrientation()) dom.bannerOrientation().value = meta.orientation;
  if (dom.bannerUrl())
    dom.bannerUrl().textContent = asset?.url || "No saved preview yet";

  if (dom.bannerBgType()) dom.bannerBgType().value = meta.background.type;
  if (dom.bannerBgColor()) dom.bannerBgColor().value = meta.background.color;
  if (dom.bannerBgImageUrl())
    dom.bannerBgImageUrl().value = meta.background.imageUrl;

  if (dom.bannerText()) dom.bannerText().value = meta.content.text;
  if (dom.bannerCtaText()) dom.bannerCtaText().value = meta.content.ctaText;
  if (dom.bannerCtaUrl()) dom.bannerCtaUrl().value = meta.content.ctaUrl;

  if (dom.bannerFont()) dom.bannerFont().value = meta.styles.fontFamily;
  if (dom.bannerAlign()) dom.bannerAlign().value = meta.styles.contentAlign;

  if (dom.placementHomepage())
    dom.placementHomepage().checked = meta.placements.homepage;
  if (dom.placementLandingHero())
    dom.placementLandingHero().checked = meta.placements.landingHero;
  if (dom.placementLandingInline())
    dom.placementLandingInline().checked = meta.placements.landingInline;
  if (dom.placementNewsletter())
    dom.placementNewsletter().checked = meta.placements.newsletter;

  if (dom.bannerBgImageFile()) dom.bannerBgImageFile().value = "";

  setStatusPill(meta.status);
}

/**
 * Reads the form into a banner object, with text trimmed and the image URL checked.
 *
 * @returns {BannerFormData}
 */
function readForm() {
  const bgType = dom.bannerBgType()?.value || CONFIG.defaults.bgType;
  const bgImageUrl = safeUrl(dom.bannerBgImageUrl()?.value, { image: true });

  return {
    name: normalizeText(dom.bannerName()?.value),
    orientation: dom.bannerOrientation()?.value || CONFIG.defaults.orientation,
    background: {
      type: bgType,
      color: dom.bannerBgColor()?.value || CONFIG.defaults.bgColor,
      imageUrl: bgType === "image" ? bgImageUrl : "",
    },
    content: {
      text: String(dom.bannerText()?.value || "").trim(),
      ctaText:
        normalizeText(dom.bannerCtaText()?.value) || CONFIG.defaults.ctaText,
      ctaUrl: safeUrl(dom.bannerCtaUrl()?.value),
    },
    styles: {
      fontFamily: dom.bannerFont()?.value || CONFIG.defaults.fontFamily,
      contentAlign: dom.bannerAlign()?.value || CONFIG.defaults.contentAlign,
    },
    placements: {
      homepage: !!dom.placementHomepage()?.checked,
      landingHero: !!dom.placementLandingHero()?.checked,
      landingInline: !!dom.placementLandingInline()?.checked,
      newsletter: !!dom.placementNewsletter()?.checked,
    },
  };
}

// --- Validation ---
function clearErrors() {
  if (dom.bannerErrorName()) dom.bannerErrorName().textContent = "";
  if (dom.bannerErrorText()) dom.bannerErrorText().textContent = "";
  if (dom.bannerErrorBgImage()) dom.bannerErrorBgImage().textContent = "";

  if (dom.bannerGlobalError()) {
    dom.bannerGlobalError().textContent = "";
    dom.bannerGlobalError().hidden = true;
  }
}

function setGlobalError(message) {
  const globalError = dom.bannerGlobalError();

  if (!globalError) return;

  globalError.textContent = message;
  globalError.hidden = false;
}

/**
 * Checks the banner and shows an error next to each field that fails.
 *
 * @param {BannerFormData} data
 * @returns {boolean}
 */
function validateForm(data) {
  clearErrors();

  let isValid = true;

  if (!data.name || data.name.length < CONFIG.validation.minNameLength) {
    if (dom.bannerErrorName()) {
      dom.bannerErrorName().textContent = `Please enter a name of at least ${CONFIG.validation.minNameLength} characters.`;
    }

    isValid = false;
  }

  if (!data.content.text) {
    if (dom.bannerErrorText()) {
      dom.bannerErrorText().textContent = "Please enter banner text.";
    }

    isValid = false;
  }

  if (data.background.type === "image" && !data.background.imageUrl) {
    if (dom.bannerErrorBgImage()) {
      dom.bannerErrorBgImage().textContent =
        "Please choose a background image URL or upload an image.";
    }

    isValid = false;
  }

  if (!isValid) return false;

  return validateBannerUniqueness(data);
}

function validateBannerUniqueness(data) {
  try {
    const banners = Array.isArray(state.campaign?.assets?.banners)
      ? state.campaign.assets.banners
      : [];

    const targetName = data.name.toLowerCase();

    const duplicate = banners.some((banner) => {
      if (!banner) return false;
      if (state.params.assetId && banner.id === state.params.assetId)
        return false;

      return normalizeText(banner.name).toLowerCase() === targetName;
    });

    if (!duplicate) return true;

    if (dom.bannerErrorName()) {
      dom.bannerErrorName().textContent =
        "A banner with this name already exists in this campaign.";
    }

    return false;
  } catch (error) {
    console.error("Failed to validate banner uniqueness.", error);
    setGlobalError("Unexpected validation error. Please try again.");
    return false;
  }
}

// --- File Upload ---
/**
 * Reads an uploaded background image, resizes it, puts it in the form as a data URL, and switches
 * the background to the image.
 *
 * @param {Event} event
 */
async function handleBackgroundImageUpload(event) {
  const input = event.target;
  const file = input.files?.[0];
  if (!file) return;
  input.disabled = true;
  try {
    const value = await readImageUpload(file);
    dom.bannerBgImageUrl().value = value;
    dom.bannerBgType().value = "image";
    dom.bannerBgImageUrl().dispatchEvent(new Event("input", { bubbles: true }));
    updatePreviewFromForm();
  } catch (error) {
    setGlobalError(error.message || "Unable to process image.");
    input.value = "";
  } finally {
    input.disabled = false;
  }
}

// --- Preview Rendering ---
function applyPreviewOrientation(data) {
  const preview = dom.bannerPreview();

  if (!preview) return;

  preview.classList.remove(
    "banner-preview--landscape",
    "banner-preview--portrait",
    "banner-preview--square",
  );

  preview.classList.add(
    `banner-preview--${data.orientation || CONFIG.defaults.orientation}`,
  );
}

function applyPreviewBackground(data) {
  const preview = dom.bannerPreview();

  if (!preview) return;

  if (data.background.type === "image" && data.background.imageUrl) {
    preview.style.backgroundImage = `url("${data.background.imageUrl}")`;
    preview.classList.add("has-image");
    preview.style.backgroundSize = "cover";
    preview.style.backgroundPosition = "center";
    preview.style.backgroundColor =
      data.background.color || CONFIG.defaults.bgColor;
    return;
  }

  preview.style.backgroundImage = "none";
  preview.classList.remove("has-image");
  preview.style.backgroundSize = "";
  preview.style.backgroundPosition = "";
  preview.style.backgroundColor =
    data.background.color || CONFIG.defaults.bgColor;
}

function applyPreviewStyles(data) {
  const inner = dom.bannerPreviewInner();

  if (!inner) return;

  inner.classList.remove(
    "banner-preview__inner--align-left",
    "banner-preview__inner--align-center",
    "banner-preview__inner--align-right",
  );

  inner.classList.add(
    `banner-preview__inner--align-${data.styles.contentAlign}`,
  );

  inner.style.fontFamily =
    data.styles.fontFamily && data.styles.fontFamily !== "system"
      ? data.styles.fontFamily
      : "";
}

function renderPreviewContent(data) {
  if (dom.previewBannerText()) {
    dom.previewBannerText().style.color =
      data.background.type === "image"
        ? "#fff"
        : readableText(data.background.color);
    dom.previewBannerText().style.textShadow =
      data.background.type === "image" ? "0 2px 5px #000" : "none";
    dom.previewBannerText().textContent =
      data.content.text || CONFIG.defaults.text;
  }

  const cta = dom.previewBannerCta();

  if (!cta) return;

  const nextCta = cta.cloneNode(true);
  const ctaUrl = data.content.ctaUrl.trim();

  nextCta.textContent = data.content.ctaText || CONFIG.defaults.ctaText;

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

function renderPreviewPlacements(data) {
  const container = dom.previewBannerPlacements();

  if (!container) return;

  container.innerHTML = "";

  const labels = [];

  if (data.placements.homepage) labels.push("Homepage hero");
  if (data.placements.landingHero) labels.push("Landing - hero");
  if (data.placements.landingInline) labels.push("Landing - inline");
  if (data.placements.newsletter) labels.push("Newsletter");

  if (!labels.length) {
    const empty = document.createElement("span");

    empty.className = "field-helper";
    empty.textContent = "No placements selected yet.";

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

function updatePreviewFromForm() {
  const data = readForm();

  document.title = `${data.name || "Banner"} | ${ENV.APP_NAME}`;

  applyPreviewOrientation(data);
  applyPreviewBackground(data);
  applyPreviewStyles(data);
  renderPreviewContent(data);
  renderPreviewPlacements(data);
}

// --- Save Operations ---
/**
 * The changes to save for this banner, with the given status.
 *
 * @param {'draft' | 'published'} status
 * @returns {{
 *   data: BannerFormData;
 *   patch: object;
 * }}
 */
function buildBannerPatch(status) {
  const data = readForm();
  const isPublished = status === "published";

  return {
    data,
    patch: {
      name: data.name,
      url: isPublished
        ? buildBannerUrl(
            window.location.origin,
            state.params.campaignId,
            state.params.assetId,
          )
        : state.asset?.url || null,
      meta: {
        status,
        orientation: data.orientation,
        background: data.background,
        content: data.content,
        styles: data.styles,
        placements: data.placements,
      },
      updatedAt: new Date().toISOString(),
    },
  };
}

function saveBanner(status) {
  if (document.querySelector('input[type="file"]:disabled')) {
    setGlobalError("Please wait for the image to finish processing.");
    return;
  }
  clearErrors();

  const { data, patch } = buildBannerPatch(status);

  if (!validateForm(data)) {
    document.dispatchEvent(new CustomEvent("editor:invalid"));
    return;
  }
  if (status === "published" && !data.content.text) {
    setGlobalError("Add your banner text in Content before marking it ready.");
    document.querySelector('[role="tab"][id$="-tab-1"]')?.click();
    return;
  }

  try {
    state.asset = appState.updateCampaignAsset(
      state.params.campaignId,
      state.params.type,
      state.params.assetId,
      patch,
    );

    if (dom.bannerUrl()) {
      dom.bannerUrl().textContent = patch.url || "No saved preview yet";
    }

    editorSession?.saved();
    setStatusPill(status);
    updatePreviewFromForm();

    notify(
      status === "published"
        ? "Saved and marked ready for review."
        : "Draft saved. Keep creating.",
    );
  } catch (error) {
    console.error("Failed to save banner.", error);
    setGlobalError(
      error?.message || "Unable to save banner. Please try again.",
    );
  }
}

function saveDraft() {
  saveBanner("draft");
}

function publishBanner() {
  saveBanner("published");
}

// --- Events ---
function wireEvents() {
  dom.editorBack()?.addEventListener("click", () => {
    window.location.href = `./campaign.html?id=${encodeURIComponent(state.params.campaignId)}`;
  });

  [
    "banner-name",
    "banner-orientation",
    "banner-bg-type",
    "banner-bg-color",
    "banner-bg-image-url",
    "banner-text",
    "banner-cta-text",
    "banner-cta-url",
    "banner-font",
    "banner-align",
    "placement-homepage",
    "placement-landing-hero",
    "placement-landing-inline",
    "placement-newsletter",
  ].forEach((id) => {
    const element = getElement(`#${id}`);

    if (!element) return;

    const eventName =
      element.tagName === "SELECT" ||
      element.type === "checkbox" ||
      element.type === "color"
        ? "change"
        : "input";

    element.addEventListener(eventName, updatePreviewFromForm);
  });

  dom
    .bannerBgImageFile()
    ?.addEventListener("change", handleBackgroundImageUpload);
  // "Save draft" is the form's submit button, so Enter in a field saves a draft too.
  document
    .getElementById("banner-form")
    ?.addEventListener("submit", (event) => {
      event.preventDefault();
      saveDraft();
    });
  dom.btnPublish()?.addEventListener("click", publishBanner);
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---
function initBannerEditorPage() {
  const user = guardPage({ requireAuth: true });
  if (!user) return;

  state.params = getParams();

  const { campaign, asset } = safeGetCampaignAndAsset(state.params);

  if (!campaign || !state.params.campaignId) {
    window.location.href = ROUTES.CAMPAIGNS;
    return;
  }

  if (!asset || !state.params.assetId) {
    window.location.href = `./campaign.html?id=${encodeURIComponent(state.params.campaignId)}`;
    return;
  }

  state.campaign = campaign;
  state.asset = asset;

  const meta = normalizeMeta(asset);

  renderPageTitle();
  fillForm(asset, meta);
  updatePreviewFromForm();
  wireEvents();
  editorSession = createEditorSession(document.getElementById("banner-form"));
  initEditorWorkspace(document.getElementById("banner-form"), "banners");
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initBannerEditorPage);
