/**
 * AdVantage: landing page editor.
 *
 * Edits one landing page: hero text, logo, image, services, testimonials, contact block, colors,
 * and a connected banner, with a live preview. Saves a draft or marks the page ready.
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
 * Runtime configuration for landing page editing, preview rendering, validation, banner integration, and theme-aware defaults.
 *
 * @type {Readonly<{
 *   assetType: string;
 *   mode: Readonly<{
 *     create: string;
 *     edit: string;
 *   }>;
 *   validation: Readonly<{
 *     minNameLength: number;
 *     slugPattern: RegExp;
 *   }>;
 *   defaultStyles: Readonly<{
 *     heroBgColor: string;
 *     heroTextColor: string;
 *     heroCtaColor: string;
 *   }>;
 *   defaultStrings: Readonly<Record<string, string>>;
 *   bannerDefaults: Readonly<{
 *     bgColor: string;
 *     text: string;
 *     ctaText: string;
 *   }>;
 *   selectors: Readonly<{
 *     fadeSections: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  assetType: "landingPages",
  mode: Object.freeze({
    create: "create",
    edit: "edit",
  }),
  validation: Object.freeze({
    minNameLength: 3,
    slugPattern: /^[a-zA-Z0-9-]+$/,
  }),
  defaultStyles: Object.freeze({
    heroBgColor: "#f5f5f5",
    heroTextColor: "#111827",
    heroCtaColor: "#176d61",
  }),
  defaultStrings: Object.freeze({
    businessName: "Your Business Name",
    businessTagline: "Your tagline or main value proposition will appear here.",
    heroCtaText: "Get started today",
    service1: "Service One",
    service2: "Service Two",
    service3: "Service Three",
    serviceDesc: "Description of the service.",
    testimonial1: "“This is the best service I’ve ever used!”",
    testimonial2: "“Outstanding experience, highly recommend.”",
    testimonial3: "“Professional and reliable service every time.”",
    author1: "- Happy Customer",
    author2: "- Satisfied Client",
    author3: "- Loyal Customer",
    contactHeadline: "Contact us",
    contactCtaText: "Send message",
    businessNameFallback: "Your Business Name",
    blankLogoSrc:
      "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==",
  }),
  bannerDefaults: Object.freeze({
    bgColor: "#0f766e",
    text: "Big seasonal promotion - add a short and compelling message here.",
    ctaText: "Shop now",
  }),
  selectors: Object.freeze({
    fadeSections: ".fade-section",
  }),
});

// --- State ---

/**
 * Mutable runtime state for landing page editor routing, campaign context, and loaded asset data.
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
 * URL-derived landing editor routing parameters.
 *
 * @typedef {Object} LandingEditorParams
 * @property {string | null} campaignId
 * @property {string | null} assetId
 * @property {string} mode
 * @property {string} type
 */

/**
 * Normalized landing page editor form payload.
 *
 * @typedef {Object} LandingFormData
 * @property {string} name
 * @property {string} slug
 * @property {{
 *   title: string;
 *   subtitle: string;
 *   ctaText: string;
 *   logoUrl: string;
 * }} hero
 * @property {{
 *   service1: { title: string; desc: string };
 *   service2: { title: string; desc: string };
 *   service3: { title: string; desc: string };
 * }} services
 * @property {{
 *   test1: { quote: string; author: string };
 *   test2: { quote: string; author: string };
 *   test3: { quote: string; author: string };
 * }} testimonials
 * @property {{
 *   headline: string;
 *   ctaText: string;
 *   footerBusinessName: string;
 * }} contact
 * @property {{
 *   heroBgColor: string;
 *   heroTextColor: string;
 *   heroCtaColor: string;
 * }} styles
 * @property {{
 *   heroBannerId: string;
 * }} banners
 */

// --- DOM Cache ---
const dom = Object.freeze({
  editorTitle: () => getElement("#editor-title"),
  editorSubtitle: () => getElement("#editor-subtitle"),
  editorStatusPill: () => getElement("#editor-status-pill"),
  editorBack: () => getElement("#editor-back"),

  landingName: () => getElement("#landing-name"),
  landingSlug: () => getElement("#landing-slug"),
  landingUrl: () => getElement("#landing-url"),

  heroTitle: () => getElement("#hero-title"),
  heroSubtitle: () => getElement("#hero-subtitle"),
  heroCtaText: () => getElement("#hero-cta-text"),
  heroBgColor: () => getElement("#hero-bg-color"),
  heroTextColor: () => getElement("#hero-text-color"),
  heroCtaColor: () => getElement("#hero-cta-color"),
  heroImageUrl: () => document.getElementById("hero-image-url"),
  heroImageFile: () => document.getElementById("hero-image-file"),
  heroLogoUrl: () => getElement("#hero-logo-url"),
  heroLogoFile: () => getElement("#hero-logo-file"),

  service1Title: () => getElement("#service1-title"),
  service1Desc: () => getElement("#service1-desc"),
  service2Title: () => getElement("#service2-title"),
  service2Desc: () => getElement("#service2-desc"),
  service3Title: () => getElement("#service3-title"),
  service3Desc: () => getElement("#service3-desc"),

  test1Quote: () => getElement("#test1-quote"),
  test1Author: () => getElement("#test1-author"),
  test2Quote: () => getElement("#test2-quote"),
  test2Author: () => getElement("#test2-author"),
  test3Quote: () => getElement("#test3-quote"),
  test3Author: () => getElement("#test3-author"),

  contactHeadline: () => getElement("#contact-headline"),
  contactCtaText: () => getElement("#contact-cta-text"),
  footerBusinessName: () => getElement("#footer-business-name"),

  landingHeroBanner: () => getElement("#landing-hero-banner"),

  btnSaveDraft: () => getElement("#btn-save-draft"),
  btnPublish: () => getElement("#btn-publish"),
  currentYearEditor: () => getElement("#current-year-editor"),

  landingErrorName: () => getElement("#landing-error-name"),
  landingErrorSlug: () => getElement("#landing-error-slug"),
  landingGlobalError: () => getElement("#landing-global-error"),

  previewHero: () => getElement("#preview-hero"),
  previewHeroTitle: () => getElement("#preview-hero-title"),
  previewHeroSubtitle: () => getElement("#preview-hero-subtitle"),
  previewHeroCta: () => getElement("#preview-hero-cta"),
  previewHeroLogo: () => getElement("#preview-hero-logo"),
  previewHeroBanner: () => getElement("#preview-hero-banner"),

  previewService1Title: () => getElement("#preview-service1-title"),
  previewService1Desc: () => getElement("#preview-service1-desc"),
  previewService2Title: () => getElement("#preview-service2-title"),
  previewService2Desc: () => getElement("#preview-service2-desc"),
  previewService3Title: () => getElement("#preview-service3-title"),
  previewService3Desc: () => getElement("#preview-service3-desc"),

  previewTest1Quote: () => getElement("#preview-test1-quote"),
  previewTest1Author: () => getElement("#preview-test1-author"),
  previewTest2Quote: () => getElement("#preview-test2-quote"),
  previewTest2Author: () => getElement("#preview-test2-author"),
  previewTest3Quote: () => getElement("#preview-test3-quote"),
  previewTest3Author: () => getElement("#preview-test3-author"),

  previewContactHeadline: () => getElement("#preview-contact-headline"),
  previewContactCta: () => getElement("#preview-contact-cta"),
  previewFooterBusinessName: () => getElement("#preview-footer-business-name"),
});

// --- Theme Helpers ---
function isDarkTheme() {
  return document.documentElement.dataset.theme === "dark";
}

/**
 * Resolves theme-aware fallback colors while preserving customized user selections.
 *
 * @param {string} currentColor
 * @param {string} lightDefault
 * @param {string} darkDefault
 * @returns {string}
 */
function resolveThemeColor(currentColor, lightDefault, darkDefault) {
  const normalizedColor = String(currentColor || "").toLowerCase();

  const isDefaultColor =
    !normalizedColor ||
    normalizedColor === lightDefault ||
    normalizedColor === darkDefault;

  if (!isDefaultColor) {
    return normalizedColor;
  }

  return isDarkTheme() ? darkDefault : lightDefault;
}

function getThemeDefaultHeroBgColor(currentColor) {
  return resolveThemeColor(
    currentColor,
    CONFIG.defaultStyles.heroBgColor,
    "#0f172a",
  );
}

function getThemeDefaultHeroTextColor(currentColor) {
  return resolveThemeColor(
    currentColor,
    CONFIG.defaultStyles.heroTextColor,
    "#f8fafc",
  );
}

function syncHeroStylesWithTheme() {
  const heroBgInput = dom.heroBgColor();
  const heroTextInput = dom.heroTextColor();

  if (heroBgInput) {
    heroBgInput.value = getThemeDefaultHeroBgColor(heroBgInput.value);
  }

  if (heroTextInput) {
    heroTextInput.value = getThemeDefaultHeroTextColor(heroTextInput.value);
  }

  updatePreviewFromForm();
}

// --- URL Helpers ---

/**
 * Resolves URL-derived landing editor routing parameters.
 *
 * @returns {LandingEditorParams}
 */
function getParams() {
  const url = new URL(window.location.href);

  return {
    campaignId: url.searchParams.get("campaignId"),
    assetId: url.searchParams.get("assetId"),
    mode: url.searchParams.get("mode") || CONFIG.mode.edit,
    type: CONFIG.assetType,
  };
}

/**
 * Builds a public landing preview URL for a published landing page asset.
 *
 * @param {string} baseOrigin
 * @param {string} campaignId
 * @param {string} assetId
 * @param {string} slug
 * @returns {string}
 */
function buildLandingUrl(baseOrigin, campaignId, assetId, slug) {
  return buildPreviewUrl("landingPages", campaignId, assetId, slug);
}

// --- Normalization Helpers ---
function normalizeText(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeSlug(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

/**
 * Normalizes persisted landing asset metadata into editor-safe runtime structures.
 *
 * @param {object} asset
 * @returns {object}
 */
function normalizeMeta(asset) {
  const meta = asset?.meta || {};
  const content = meta.content || {};
  const hero = content.hero || {};
  const services = content.services || {};
  const testimonials = content.testimonials || {};
  const contact = content.contact || {};
  const styles = meta.styles || {};
  const banners = meta.banners || {};

  return {
    slug: meta.slug || "",
    status: meta.status || "draft",
    content: {
      hero: {
        title: hero.title || "",
        subtitle: hero.subtitle || "",
        ctaText: hero.ctaText || "",
        logoUrl: hero.logoUrl || "",
        imageUrl: hero.imageUrl || "",
      },
      services: {
        service1: {
          title: services.service1?.title || "",
          desc: services.service1?.desc || "",
        },
        service2: {
          title: services.service2?.title || "",
          desc: services.service2?.desc || "",
        },
        service3: {
          title: services.service3?.title || "",
          desc: services.service3?.desc || "",
        },
      },
      testimonials: {
        test1: {
          quote: testimonials.test1?.quote || "",
          author: testimonials.test1?.author || "",
        },
        test2: {
          quote: testimonials.test2?.quote || "",
          author: testimonials.test2?.author || "",
        },
        test3: {
          quote: testimonials.test3?.quote || "",
          author: testimonials.test3?.author || "",
        },
      },
      contact: {
        headline: contact.headline || "",
        ctaText: contact.ctaText || "",
        footerBusinessName: contact.footerBusinessName || "",
      },
    },
    styles: {
      heroBgColor: getThemeDefaultHeroBgColor(styles.heroBgColor),
      heroTextColor: getThemeDefaultHeroTextColor(styles.heroTextColor),
      heroCtaColor: styles.heroCtaColor || CONFIG.defaultStyles.heroCtaColor,
    },
    banners: {
      heroBannerId: banners.heroBannerId || "",
    },
  };
}

/**
 * Normalizes persisted banner metadata into preview-safe rendering structures.
 *
 * @param {object} banner
 * @returns {object}
 */
function normalizeBannerMeta(banner) {
  const meta = banner?.meta || {};
  const background = meta.background || {};
  const content = meta.content || {};
  const placements = meta.placements || {};
  const styles = meta.styles || {};

  return {
    status: meta.status || "draft",
    orientation: meta.orientation || "landscape",
    background: {
      type: background.type || "color",
      color: background.color || CONFIG.bannerDefaults.bgColor,
      imageUrl: background.imageUrl || "",
    },
    content: {
      text: content.text || CONFIG.bannerDefaults.text,
      ctaText: content.ctaText || CONFIG.bannerDefaults.ctaText,
      ctaUrl: content.ctaUrl || "",
    },
    styles: {
      fontFamily: styles.fontFamily || "system",
      contentAlign: styles.contentAlign || "center",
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

/**
 * Safely resolves campaign and landing asset references from runtime routing parameters.
 *
 * @param {LandingEditorParams} params
 * @returns {{
 *   campaign: object | null;
 *   asset: object | null;
 * }}
 */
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
    console.error("Failed to load landing asset.", error);
    return { campaign, asset: null };
  }
}

// --- Page Title ---
function renderPageTitle() {
  document.title = `${state.asset?.name || "Landing Page Editor"} | ${ENV.APP_NAME}`;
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

// --- Banner Selection ---
function initHeroBannerSelect(campaign, meta) {
  const select = dom.landingHeroBanner();

  if (!select || !campaign) return;

  select.innerHTML = "";

  const noneOption = document.createElement("option");
  noneOption.value = "";
  noneOption.textContent = "No banner";

  select.appendChild(noneOption);

  const banners = campaign.assets?.banners || [];

  banners.forEach((banner) => {
    const option = document.createElement("option");

    option.value = banner.id;
    option.textContent = banner.name || "Untitled banner";

    select.appendChild(option);
  });

  select.value = meta?.banners?.heroBannerId || "";
}

// --- Form Management ---
function fillForm(asset, meta) {
  if (dom.editorTitle()) {
    dom.editorTitle().textContent = asset?.name || "Landing page";
  }

  if (dom.landingName()) dom.landingName().value = asset?.name || "";
  if (dom.landingSlug()) dom.landingSlug().value = meta.slug;
  if (dom.landingUrl())
    dom.landingUrl().textContent = asset?.url || "No saved preview yet";

  if (dom.heroTitle()) dom.heroTitle().value = meta.content.hero.title;
  if (dom.heroSubtitle()) dom.heroSubtitle().value = meta.content.hero.subtitle;
  if (dom.heroCtaText()) dom.heroCtaText().value = meta.content.hero.ctaText;
  if (dom.heroImageUrl())
    dom.heroImageUrl().value = meta.content.hero.imageUrl || "";
  if (dom.heroLogoUrl()) dom.heroLogoUrl().value = meta.content.hero.logoUrl;

  if (dom.heroBgColor()) dom.heroBgColor().value = meta.styles.heroBgColor;
  if (dom.heroTextColor())
    dom.heroTextColor().value = meta.styles.heroTextColor;
  if (dom.heroCtaColor()) dom.heroCtaColor().value = meta.styles.heroCtaColor;

  if (dom.service1Title())
    dom.service1Title().value = meta.content.services.service1.title;
  if (dom.service1Desc())
    dom.service1Desc().value = meta.content.services.service1.desc;
  if (dom.service2Title())
    dom.service2Title().value = meta.content.services.service2.title;
  if (dom.service2Desc())
    dom.service2Desc().value = meta.content.services.service2.desc;
  if (dom.service3Title())
    dom.service3Title().value = meta.content.services.service3.title;
  if (dom.service3Desc())
    dom.service3Desc().value = meta.content.services.service3.desc;

  if (dom.test1Quote())
    dom.test1Quote().value = meta.content.testimonials.test1.quote;
  if (dom.test1Author())
    dom.test1Author().value = meta.content.testimonials.test1.author;
  if (dom.test2Quote())
    dom.test2Quote().value = meta.content.testimonials.test2.quote;
  if (dom.test2Author())
    dom.test2Author().value = meta.content.testimonials.test2.author;
  if (dom.test3Quote())
    dom.test3Quote().value = meta.content.testimonials.test3.quote;
  if (dom.test3Author())
    dom.test3Author().value = meta.content.testimonials.test3.author;

  if (dom.contactHeadline())
    dom.contactHeadline().value = meta.content.contact.headline;
  if (dom.contactCtaText())
    dom.contactCtaText().value = meta.content.contact.ctaText;
  if (dom.footerBusinessName()) {
    dom.footerBusinessName().value = meta.content.contact.footerBusinessName;
  }

  setStatusPill(meta.status);
}

/**
 * Reads and normalizes the current landing editor form state.
 *
 * @returns {LandingFormData}
 */
function readForm() {
  return {
    name: normalizeText(dom.landingName()?.value),
    slug: normalizeSlug(dom.landingSlug()?.value),
    hero: {
      title: normalizeText(dom.heroTitle()?.value),
      subtitle: String(dom.heroSubtitle()?.value || "").trim(),
      ctaText: normalizeText(dom.heroCtaText()?.value),
      logoUrl: safeUrl(dom.heroLogoUrl()?.value, { image: true }),
      imageUrl: safeUrl(dom.heroImageUrl()?.value, { image: true }),
    },
    services: {
      service1: {
        title: normalizeText(dom.service1Title()?.value),
        desc: String(dom.service1Desc()?.value || "").trim(),
      },
      service2: {
        title: normalizeText(dom.service2Title()?.value),
        desc: String(dom.service2Desc()?.value || "").trim(),
      },
      service3: {
        title: normalizeText(dom.service3Title()?.value),
        desc: String(dom.service3Desc()?.value || "").trim(),
      },
    },
    testimonials: {
      test1: {
        quote: String(dom.test1Quote()?.value || "").trim(),
        author: normalizeText(dom.test1Author()?.value),
      },
      test2: {
        quote: String(dom.test2Quote()?.value || "").trim(),
        author: normalizeText(dom.test2Author()?.value),
      },
      test3: {
        quote: String(dom.test3Quote()?.value || "").trim(),
        author: normalizeText(dom.test3Author()?.value),
      },
    },
    contact: {
      headline: normalizeText(dom.contactHeadline()?.value),
      ctaText: normalizeText(dom.contactCtaText()?.value),
      footerBusinessName: normalizeText(dom.footerBusinessName()?.value),
    },
    styles: {
      heroBgColor: dom.heroBgColor()?.value || CONFIG.defaultStyles.heroBgColor,
      heroTextColor:
        dom.heroTextColor()?.value || CONFIG.defaultStyles.heroTextColor,
      heroCtaColor:
        dom.heroCtaColor()?.value || CONFIG.defaultStyles.heroCtaColor,
    },
    banners: {
      heroBannerId: dom.landingHeroBanner()?.value || "",
    },
  };
}

// --- Validation ---
function clearErrors() {
  if (dom.landingErrorName()) dom.landingErrorName().textContent = "";
  if (dom.landingErrorSlug()) dom.landingErrorSlug().textContent = "";

  if (dom.landingGlobalError()) {
    dom.landingGlobalError().textContent = "";
    dom.landingGlobalError().hidden = true;
  }
}

function setGlobalError(message) {
  const globalError = dom.landingGlobalError();

  if (!globalError) return;

  globalError.textContent = message;
  globalError.hidden = false;
}

/**
 * Validates normalized landing editor form data and renders validation feedback.
 *
 * @param {LandingFormData} data
 * @returns {boolean}
 */
function validateForm(data) {
  clearErrors();

  let isValid = true;

  if (!data.name || data.name.length < CONFIG.validation.minNameLength) {
    if (dom.landingErrorName()) {
      dom.landingErrorName().textContent = `Please enter a name of at least ${CONFIG.validation.minNameLength} characters.`;
    }

    isValid = false;
  }

  if (data.slug && !CONFIG.validation.slugPattern.test(data.slug)) {
    if (dom.landingErrorSlug()) {
      dom.landingErrorSlug().textContent =
        "Slug can only contain letters, numbers, and dashes.";
    }

    isValid = false;
  }

  if (!isValid) return false;

  return validateLandingUniqueness(data);
}

/**
 * Validates landing page uniqueness constraints within the active campaign scope.
 *
 * @param {LandingFormData} data
 * @returns {boolean}
 */
function validateLandingUniqueness(data) {
  try {
    const landings = Array.isArray(state.campaign?.assets?.landingPages)
      ? state.campaign.assets.landingPages
      : [];

    const targetName = data.name.toLowerCase();
    const targetSlug = data.slug ? data.slug.toLowerCase() : null;

    const duplicate = landings.some((landing) => {
      if (!landing) return false;
      if (state.params.assetId && landing.id === state.params.assetId)
        return false;

      const landingName = normalizeText(landing.name).toLowerCase();
      const landingSlug = normalizeSlug(landing?.meta?.slug);

      return (
        landingName === targetName || (targetSlug && landingSlug === targetSlug)
      );
    });

    if (!duplicate) return true;

    if (dom.landingErrorName()) {
      dom.landingErrorName().textContent =
        "A landing page with this name or slug already exists in this campaign.";
    }

    return false;
  } catch (error) {
    console.error("Failed to validate landing uniqueness.", error);
    setGlobalError(
      "Unexpected error while validating landing. Please try again.",
    );
    return false;
  }
}

// --- File Upload ---

/**
 * Processes uploaded hero logo images and converts them into preview-ready data URLs.
 *
 * @param {Event} event
 */
async function handleHeroLogoFileChange(event) {
  const input = event.target;
  const file = input.files?.[0];
  if (!file) return;
  input.disabled = true;
  try {
    const value = await readImageUpload(file);
    dom.heroLogoUrl().value = value;
    dom.heroLogoUrl().dispatchEvent(new Event("input", { bubbles: true }));
    updatePreviewFromForm();
  } catch (error) {
    setGlobalError(error.message || "Unable to process image.");
    input.value = "";
  } finally {
    input.disabled = false;
  }
}

// --- Banner Preview Rendering ---

/**
 * Renders a normalized banner preview inside the landing hero preview slot.
 *
 * @param {object | null} campaign
 * @param {string} bannerId
 */
function renderHeroBannerPreview(campaign, bannerId) {
  const slot = dom.previewHeroBanner();

  if (!slot) return;

  if (!campaign || !bannerId) {
    slot.hidden = true;
    slot.innerHTML = "";
    return;
  }

  const banner = campaign.assets?.banners?.find((item) => item.id === bannerId);

  if (!banner) {
    slot.hidden = true;
    slot.innerHTML = "";
    return;
  }

  const bannerMeta = normalizeBannerMeta(banner);

  slot.hidden = false;
  slot.innerHTML = `
    <div class="banner-preview banner-preview--${bannerMeta.orientation}">
      <div class="banner-preview__inner">
        <p class="banner-preview__text"></p>
        <button class="banner-preview__cta" type="button"></button>
      </div>
    </div>
  `;

  const previewElement = slot.querySelector(".banner-preview");
  const innerElement = slot.querySelector(".banner-preview__inner");
  const textElement = slot.querySelector(".banner-preview__text");
  const ctaElement = slot.querySelector(".banner-preview__cta");

  if (previewElement) {
    if (
      bannerMeta.background.type === "image" &&
      bannerMeta.background.imageUrl
    ) {
      previewElement.style.backgroundImage = `url("${bannerMeta.background.imageUrl}")`;
      previewElement.classList.add("has-image");
      previewElement.style.backgroundSize = "cover";
      previewElement.style.backgroundPosition = "center";
      previewElement.style.backgroundColor = bannerMeta.background.color;
    } else {
      previewElement.style.backgroundImage = "none";
      previewElement.classList.remove("has-image");
      previewElement.style.backgroundColor = bannerMeta.background.color;
    }

    if (
      bannerMeta.styles.fontFamily &&
      bannerMeta.styles.fontFamily !== "system"
    ) {
      previewElement.style.fontFamily = bannerMeta.styles.fontFamily;
    }
  }

  if (innerElement) {
    innerElement.classList.remove(
      "banner-preview__inner--align-left",
      "banner-preview__inner--align-center",
      "banner-preview__inner--align-right",
    );

    innerElement.classList.add(
      `banner-preview__inner--align-${bannerMeta.styles.contentAlign}`,
    );
  }

  if (textElement) {
    textElement.style.color =
      bannerMeta.background.type === "image"
        ? "#fff"
        : readableText(bannerMeta.background.color);
    textElement.textContent = bannerMeta.content.text;
  }

  if (ctaElement) {
    const nextCtaElement = ctaElement.cloneNode(true);

    nextCtaElement.textContent = bannerMeta.content.ctaText;

    const ctaUrl = bannerMeta.content.ctaUrl.trim();

    if (ctaUrl) {
      nextCtaElement.style.cursor = "pointer";
      nextCtaElement.title = ctaUrl;
      nextCtaElement.addEventListener("click", () => {
        window.open(ctaUrl, "_blank", "noopener");
      });
    } else {
      nextCtaElement.style.cursor = "default";
      nextCtaElement.title = "";
    }

    ctaElement.replaceWith(nextCtaElement);
  }
}

// --- Live Preview ---

/**
 * Synchronizes the landing page live preview from normalized editor form state.
 */
function updatePreviewFromForm() {
  const data = readForm();

  if (dom.previewHero()) {
    dom.previewHero().style.backgroundColor = data.styles.heroBgColor;
    dom.previewHero().style.color = data.styles.heroTextColor;
  }

  if (dom.previewHeroTitle()) {
    dom.previewHeroTitle().textContent =
      data.hero.title || CONFIG.defaultStrings.businessName;
    dom.previewHeroTitle().style.color = data.styles.heroTextColor;
  }

  if (dom.previewHeroSubtitle()) {
    dom.previewHeroSubtitle().textContent =
      data.hero.subtitle || CONFIG.defaultStrings.businessTagline;
    dom.previewHeroSubtitle().style.color = data.styles.heroTextColor;
  }

  if (dom.previewHeroCta()) {
    dom.previewHeroCta().textContent =
      data.hero.ctaText || CONFIG.defaultStrings.heroCtaText;
    dom.previewHeroCta().style.background = data.styles.heroCtaColor;
    dom.previewHeroCta().style.backgroundColor = data.styles.heroCtaColor;
  }

  renderHeroLogo(data.hero.logoUrl);
  const heroImage = document.getElementById("preview-hero-image");
  if (heroImage) {
    heroImage.hidden = !data.hero.imageUrl;
    if (data.hero.imageUrl) heroImage.src = data.hero.imageUrl;
    else heroImage.removeAttribute("src");
  }
  if (dom.previewHeroCta())
    dom.previewHeroCta().style.color = readableText(data.styles.heroCtaColor);
  for (const index of [1, 2, 3]) {
    const quote = document.getElementById(`preview-test${index}-quote`);
    if (quote)
      quote.closest("figure").hidden =
        !data.testimonials[`test${index}`]?.quote;
  }
  const testimonialSection = document
    .getElementById("preview-test1-quote")
    ?.closest(".landing-preview__section");
  if (testimonialSection)
    testimonialSection.hidden = !Object.values(data.testimonials).some(
      (item) => item.quote,
    );

  if (dom.previewService1Title()) {
    dom.previewService1Title().textContent =
      data.services.service1.title || CONFIG.defaultStrings.service1;
  }

  if (dom.previewService1Desc()) {
    dom.previewService1Desc().textContent =
      data.services.service1.desc || CONFIG.defaultStrings.serviceDesc;
  }

  if (dom.previewService2Title()) {
    dom.previewService2Title().textContent =
      data.services.service2.title || CONFIG.defaultStrings.service2;
  }

  if (dom.previewService2Desc()) {
    dom.previewService2Desc().textContent =
      data.services.service2.desc || CONFIG.defaultStrings.serviceDesc;
  }

  if (dom.previewService3Title()) {
    dom.previewService3Title().textContent =
      data.services.service3.title || CONFIG.defaultStrings.service3;
  }

  if (dom.previewService3Desc()) {
    dom.previewService3Desc().textContent =
      data.services.service3.desc || CONFIG.defaultStrings.serviceDesc;
  }

  if (dom.previewTest1Quote()) {
    dom.previewTest1Quote().textContent =
      data.testimonials.test1.quote || CONFIG.defaultStrings.testimonial1;
  }

  if (dom.previewTest1Author()) {
    dom.previewTest1Author().textContent =
      data.testimonials.test1.author || CONFIG.defaultStrings.author1;
  }

  if (dom.previewTest2Quote()) {
    dom.previewTest2Quote().textContent =
      data.testimonials.test2.quote || CONFIG.defaultStrings.testimonial2;
  }

  if (dom.previewTest2Author()) {
    dom.previewTest2Author().textContent =
      data.testimonials.test2.author || CONFIG.defaultStrings.author2;
  }

  if (dom.previewTest3Quote()) {
    dom.previewTest3Quote().textContent =
      data.testimonials.test3.quote || CONFIG.defaultStrings.testimonial3;
  }

  if (dom.previewTest3Author()) {
    dom.previewTest3Author().textContent =
      data.testimonials.test3.author || CONFIG.defaultStrings.author3;
  }

  if (dom.previewContactHeadline()) {
    dom.previewContactHeadline().textContent =
      data.contact.headline || CONFIG.defaultStrings.contactHeadline;
  }

  if (dom.previewContactCta()) {
    dom.previewContactCta().textContent =
      data.contact.ctaText || CONFIG.defaultStrings.contactCtaText;
  }

  if (dom.previewFooterBusinessName()) {
    dom.previewFooterBusinessName().textContent =
      data.contact.footerBusinessName ||
      CONFIG.defaultStrings.businessNameFallback;
  }

  renderHeroBannerPreview(state.campaign, data.banners.heroBannerId);
}

function renderHeroLogo(logoUrl) {
  const logo = dom.previewHeroLogo();

  if (!logo) return;

  const safeLogoUrl = logoUrl.trim();

  if (safeLogoUrl) {
    logo.hidden = false;
    logo.style.display = "block";
    logo.src = safeLogoUrl;
    logo.alt = "Business logo";
    return;
  }

  logo.hidden = true;
  logo.style.display = "none";
  logo.src = CONFIG.defaultStrings.blankLogoSrc;
  logo.alt = "";
}

// --- Save Operations ---

/**
 * Builds a normalized persistence patch payload for landing page updates.
 *
 * @param {'draft' | 'published'} status
 * @returns {{
 *   data: LandingFormData;
 *   patch: object;
 * }}
 */
function buildLandingPatch(status) {
  const data = readForm();
  const isPublished = status === "published";

  return {
    data,
    patch: {
      name: data.name,
      url: isPublished
        ? buildLandingUrl(
            window.location.origin,
            state.params.campaignId,
            state.params.assetId,
            data.slug,
          )
        : state.asset?.url || null,
      meta: {
        slug: data.slug,
        status,
        content: {
          hero: data.hero,
          services: data.services,
          testimonials: data.testimonials,
          contact: data.contact,
        },
        styles: data.styles,
        banners: {
          heroBannerId: data.banners.heroBannerId || "",
        },
      },
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Validates and persists landing page updates for the requested publishing state.
 *
 * @param {'draft' | 'published'} status
 */
function saveLanding(status) {
  if (document.querySelector('input[type="file"]:disabled')) {
    setGlobalError("Please wait for the image to finish processing.");
    return;
  }
  clearErrors();

  const { data, patch } = buildLandingPatch(status);

  if (!validateForm(data)) {
    document.dispatchEvent(new CustomEvent("editor:invalid"));
    return;
  }
  if (status === "published" && !data.hero.title) {
    setGlobalError("Add a headline in Content before marking this page ready.");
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

    if (dom.landingUrl()) {
      dom.landingUrl().textContent = patch.url || "No saved preview yet";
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
    console.error("Failed to save landing page.", error);
    setGlobalError(
      error?.message || "Unable to save landing page. Please try again.",
    );
  }
}

function saveDraft() {
  saveLanding("draft");
}

function publishLanding() {
  saveLanding("published");
}

// --- Events ---
function wireEvents() {
  dom.heroImageFile()?.addEventListener("change", async (event) => {
    const input = event.target,
      file = input.files?.[0];
    if (!file) return;
    input.disabled = true;
    try {
      dom.heroImageUrl().value = await readImageUpload(file);
      dom.heroImageUrl().dispatchEvent(new Event("input", { bubbles: true }));
      updatePreviewFromForm();
    } catch (error) {
      setGlobalError(error.message);
      input.value = "";
    } finally {
      input.disabled = false;
    }
  });
  dom.editorBack()?.addEventListener("click", () => {
    window.location.href = `./campaign.html?id=${encodeURIComponent(state.params.campaignId)}`;
  });

  [
    "hero-title",
    "hero-subtitle",
    "hero-cta-text",
    "hero-bg-color",
    "hero-text-color",
    "hero-cta-color",
    "hero-logo-url",
    "hero-image-url",
    "service1-title",
    "service1-desc",
    "service2-title",
    "service2-desc",
    "service3-title",
    "service3-desc",
    "test1-quote",
    "test1-author",
    "test2-quote",
    "test2-author",
    "test3-quote",
    "test3-author",
    "contact-headline",
    "contact-cta-text",
    "footer-business-name",
  ].forEach((id) => {
    const element = getElement(`#${id}`);

    if (!element) return;

    element.addEventListener("input", updatePreviewFromForm);
  });

  dom.landingHeroBanner()?.addEventListener("change", updatePreviewFromForm);
  dom.heroLogoFile()?.addEventListener("change", handleHeroLogoFileChange);
  // "Save draft" is the form's submit button, so Enter in a field saves a draft too.
  document
    .getElementById("landing-form")
    ?.addEventListener("submit", (event) => {
      event.preventDefault();
      saveDraft();
    });
  dom.btnPublish()?.addEventListener("click", publishLanding);
  window.addEventListener("advantage:theme-change", syncHeroStylesWithTheme);
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---

/**
 * Initializes landing editor routing, state hydration, live preview rendering, and editor interactions.
 */
function initLandingEditorPage() {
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
  initHeroBannerSelect(campaign, meta);
  fillForm(asset, meta);
  updatePreviewFromForm();
  wireEvents();
  editorSession = createEditorSession(document.getElementById("landing-form"));
  initEditorWorkspace(document.getElementById("landing-form"), "landingPages");
  initEffects();

  if (dom.currentYearEditor()) {
    dom.currentYearEditor().textContent = String(new Date().getFullYear());
  }
}

// --- Bootstrap ---
runWhenDomReady(initLandingEditorPage);
