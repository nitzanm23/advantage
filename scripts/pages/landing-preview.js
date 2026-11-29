/**
 * AdVantage: landing page preview.
 *
 * Read-only view of one saved landing page, including its connected banner.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { readableText } from "../utils/colors.js";
import { initScrollReveal } from "../utils/animations.js";
import { guardPage } from "../core/auth-guard.js";
import { ENV } from "../core/config.js";
import { getElement, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";

// --- Configuration ---

/**
 * Runtime configuration for landing preview rendering, theme-aware defaults, banner presentation, and visual effects.
 *
 * @type {Readonly<{
 *   assetType: string;
 *   fallbackImageSrc: string;
 *   defaults: Readonly<Record<string, string>>;
 *   defaultStyles: Readonly<{
 *     heroBgColor: string;
 *     heroTextColor: string;
 *     heroCtaColor: string;
 *   }>;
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
  fallbackImageSrc:
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==",
  defaults: Object.freeze({
    businessName: "Your Business Name",
    businessTagline: "Your tagline or main value proposition will appear here.",
    heroCtaText: "Get started today",
    service1: "Service One",
    service2: "Service Two",
    service3: "Service Three",
    serviceDescription: "Description of the service.",
    testimonial1: "“This is the best service I’ve ever used!”",
    testimonial2: "“Outstanding experience, highly recommend.”",
    testimonial3: "“Professional and reliable service every time.”",
    author1: "- Happy Customer",
    author2: "- Satisfied Client",
    author3: "- Loyal Customer",
    contactHeadline: "Contact us",
    contactCtaText: "Send message",
  }),
  defaultStyles: Object.freeze({
    heroBgColor: "#f5f5f5",
    heroTextColor: "#111827",
    heroCtaColor: "#176d61",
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
 * Mutable runtime state for landing preview routing, hydrated asset data, and normalized preview metadata.
 *
 * @type {{
 *   campaign: object | null;
 *   asset: object | null;
 *   meta: object | null;
 *   params: {
 *     campaignId: string | null;
 *     assetId: string | null;
 *     slug: string;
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
    slug: "",
  },
};

/**
 * URL-derived landing preview routing parameters.
 *
 * @typedef {Object} LandingPreviewParams
 * @property {string | null} campaignId
 * @property {string | null} assetId
 * @property {string} slug
 */

/**
 * Normalized landing preview metadata used by the rendering layer.
 *
 * @typedef {Object} NormalizedLandingMeta
 * @property {string} slug
 * @property {string} status
 * @property {object} content
 * @property {object} styles
 * @property {{
 *   heroBannerId: string;
 * }} banners
 */

// --- DOM Cache ---
const dom = Object.freeze({
  lpTitle: () => getElement("#lp-title"),
  lpSubtitle: () => getElement("#lp-subtitle"),
  lpStatusPill: () => getElement("#lp-status-pill"),
  previewBack: () => getElement("#preview-back"),

  previewLayout: () => getElement("#preview-layout"),
  previewErrorState: () => getElement("#preview-error-state"),
  previewErrorMessage: () => getElement("#preview-error-message"),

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
  currentYearPreview: () => getElement("#current-year-preview"),
});

// --- Theme Helpers ---
function isDarkTheme() {
  return document.documentElement.dataset.theme === "dark";
}

/**
 * Resolves theme-aware fallback colors while preserving customized persisted values.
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

// --- URL Helpers ---

/**
 * Resolves URL-derived landing preview routing parameters.
 *
 * @returns {LandingPreviewParams}
 */
function getParams() {
  const url = new URL(window.location.href);

  return {
    campaignId: url.searchParams.get("campaignId"),
    assetId: url.searchParams.get("assetId"),
    slug: url.searchParams.get("slug") || "",
  };
}

// --- Normalization Helpers ---
function normalizeText(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Normalizes persisted landing metadata into preview-safe rendering structures.
 *
 * @param {object} asset
 * @returns {NormalizedLandingMeta}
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
  const styles = meta.styles || {};

  return {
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

// --- Data Loading ---

/**
 * Loads and hydrates landing preview runtime state from persisted campaign assets.
 *
 * @returns {boolean}
 */
function loadLandingAsset() {
  state.params = getParams();

  if (!state.params.campaignId || !state.params.assetId) {
    showErrorState("Missing landing page information.");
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
      CONFIG.assetType,
      state.params.assetId,
    );
  } catch (error) {
    console.error("Failed to load landing asset.", error);
  }

  if (!asset) {
    showErrorState("Landing asset not found.");
    return false;
  }

  state.campaign = campaign;
  state.asset = asset;
  state.meta = normalizeMeta(asset);

  return true;
}

// --- Page Title ---
function renderPageTitle() {
  document.title = `${state.asset?.name || "Landing Preview"} | ${ENV.APP_NAME}`;
}

// --- Status Display ---
function renderStatusPill(status) {
  const pill = dom.lpStatusPill();

  if (!pill) return;

  pill.className = "editor-status-pill";

  if (status === "published") {
    pill.textContent = "Ready";
    pill.classList.add("editor-status-pill--published");
    return;
  }

  pill.textContent = "Draft";
  pill.classList.add("editor-status-pill--draft");
}

// --- Hero Logo ---
function renderHeroLogo(logoUrl) {
  const logo = dom.previewHeroLogo();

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
  logo.src = CONFIG.fallbackImageSrc;
  logo.alt = "";
}

// --- Banner Rendering ---

/**
 * Renders the connected hero banner preview from normalized banner metadata.
 */
function renderHeroBanner() {
  const slot = dom.previewHeroBanner();

  if (!slot) return;

  const bannerId = state.meta?.banners?.heroBannerId;

  if (!bannerId) {
    slot.hidden = true;
    slot.innerHTML = "";
    return;
  }

  const banner = state.campaign?.assets?.banners?.find(
    (item) => item.id === bannerId,
  );

  if (!banner) {
    slot.hidden = true;
    slot.innerHTML = "";
    return;
  }

  const bannerMeta = normalizeBannerMeta(banner);

  slot.hidden = false;
  slot.innerHTML = "";

  const bannerElement = document.createElement("div");
  bannerElement.className = `banner-preview banner-preview--${bannerMeta.orientation}`;

  const innerElement = document.createElement("div");
  innerElement.className = `banner-preview__inner banner-preview__inner--align-${bannerMeta.styles.contentAlign}`;

  const textElement = document.createElement("p");
  textElement.className = "banner-preview__text";
  textElement.style.color =
    bannerMeta.background.type === "image"
      ? "#fff"
      : readableText(bannerMeta.background.color);
  textElement.textContent = bannerMeta.content.text;

  const ctaElement = document.createElement("button");
  ctaElement.className = "banner-preview__cta";
  ctaElement.type = "button";
  ctaElement.textContent = bannerMeta.content.ctaText;

  innerElement.append(textElement, ctaElement);
  bannerElement.appendChild(innerElement);
  slot.appendChild(bannerElement);

  if (
    bannerMeta.background.type === "image" &&
    bannerMeta.background.imageUrl
  ) {
    bannerElement.style.backgroundImage = `url("${bannerMeta.background.imageUrl}")`;
    bannerElement.classList.add("has-image");
    bannerElement.style.backgroundSize = "cover";
    bannerElement.style.backgroundPosition = "center";
    bannerElement.style.backgroundColor = bannerMeta.background.color;
  } else {
    bannerElement.style.backgroundImage = "none";
    bannerElement.classList.remove("has-image");
    bannerElement.style.backgroundColor = bannerMeta.background.color;
  }

  if (
    bannerMeta.styles.fontFamily &&
    bannerMeta.styles.fontFamily !== "system"
  ) {
    bannerElement.style.fontFamily = bannerMeta.styles.fontFamily;
  }

  const ctaUrl = bannerMeta.content.ctaUrl.trim();

  if (ctaUrl) {
    ctaElement.title = ctaUrl;
    ctaElement.addEventListener("click", () => {
      window.open(ctaUrl, "_blank", "noopener,noreferrer");
    });
  } else {
    ctaElement.title = "";
    ctaElement.style.cursor = "default";
  }
}

// --- Rendering ---
function renderHeader() {
  if (dom.lpTitle()) {
    dom.lpTitle().textContent = state.asset?.name || "Landing page";
  }

  if (dom.lpSubtitle()) {
    dom.lpSubtitle().textContent = `This is the live landing preview for ${state.campaign?.name || "this campaign"}.`;
  }

  renderStatusPill(state.meta.status);
}

function renderHero() {
  const hero = state.meta.content.hero;
  const styles = state.meta.styles;

  if (dom.previewHero()) {
    dom.previewHero().style.backgroundColor = styles.heroBgColor;
    dom.previewHero().style.color = styles.heroTextColor;
  }

  if (dom.previewHeroTitle()) {
    dom.previewHeroTitle().textContent =
      normalizeText(hero.title) || CONFIG.defaults.businessName;
    dom.previewHeroTitle().style.color = styles.heroTextColor;
  }

  if (dom.previewHeroSubtitle()) {
    dom.previewHeroSubtitle().textContent =
      hero.subtitle || CONFIG.defaults.businessTagline;
    dom.previewHeroSubtitle().style.color = styles.heroTextColor;
  }

  if (dom.previewHeroCta()) {
    dom.previewHeroCta().textContent =
      normalizeText(hero.ctaText) || CONFIG.defaults.heroCtaText;
    dom.previewHeroCta().style.background = styles.heroCtaColor;
    dom.previewHeroCta().style.backgroundColor = styles.heroCtaColor;
  }

  renderHeroLogo(hero.logoUrl);
  const heroImage = document.getElementById("preview-hero-image");
  if (heroImage) {
    heroImage.hidden = !hero.imageUrl;
    if (hero.imageUrl) heroImage.src = hero.imageUrl;
    else heroImage.removeAttribute("src");
  }
  if (dom.previewHeroCta())
    dom.previewHeroCta().style.color = readableText(styles.heroCtaColor);

  renderHeroBanner();
}

function renderServices() {
  const services = state.meta.content.services;

  dom.previewService1Title().textContent =
    normalizeText(services.service1.title) || CONFIG.defaults.service1;
  dom.previewService1Desc().textContent =
    services.service1.desc || CONFIG.defaults.serviceDescription;

  dom.previewService2Title().textContent =
    normalizeText(services.service2.title) || CONFIG.defaults.service2;
  dom.previewService2Desc().textContent =
    services.service2.desc || CONFIG.defaults.serviceDescription;

  dom.previewService3Title().textContent =
    normalizeText(services.service3.title) || CONFIG.defaults.service3;
  dom.previewService3Desc().textContent =
    services.service3.desc || CONFIG.defaults.serviceDescription;
}

function renderTestimonials() {
  const testimonials = state.meta.content.testimonials;

  dom.previewTest1Quote().textContent =
    testimonials.test1.quote || CONFIG.defaults.testimonial1;
  dom.previewTest1Author().textContent =
    normalizeText(testimonials.test1.author) || CONFIG.defaults.author1;

  dom.previewTest2Quote().textContent =
    testimonials.test2.quote || CONFIG.defaults.testimonial2;
  dom.previewTest2Author().textContent =
    normalizeText(testimonials.test2.author) || CONFIG.defaults.author2;

  dom.previewTest3Quote().textContent =
    testimonials.test3.quote || CONFIG.defaults.testimonial3;
  dom.previewTest3Author().textContent =
    normalizeText(testimonials.test3.author) || CONFIG.defaults.author3;
}

function renderContact() {
  const contact = state.meta.content.contact;

  dom.previewContactHeadline().textContent =
    normalizeText(contact.headline) || CONFIG.defaults.contactHeadline;
  dom.previewContactCta().textContent =
    normalizeText(contact.ctaText) || CONFIG.defaults.contactCtaText;
}

function renderFooter() {
  dom.previewFooterBusinessName().textContent =
    normalizeText(state.meta.content.contact.footerBusinessName) ||
    CONFIG.defaults.businessName;

  dom.currentYearPreview().textContent = String(new Date().getFullYear());
}

/**
 * Renders the complete landing preview experience from hydrated runtime state.
 */
function renderLandingPreview() {
  renderPageTitle();
  renderHeader();
  renderHero();
  for (const index of [1, 2, 3]) {
    const quote = document.getElementById(`preview-test${index}-quote`);
    if (quote)
      quote.closest("figure").hidden =
        !state.meta.content.testimonials[`test${index}`]?.quote;
  }
  const testimonialSection = document
    .getElementById("preview-test1-quote")
    ?.closest(".landing-preview__section");
  if (testimonialSection)
    testimonialSection.hidden = !Object.values(
      state.meta.content.testimonials,
    ).some((item) => item.quote);
  renderServices();
  renderTestimonials();
  renderContact();
  renderFooter();
}

// --- Events ---
function wireEvents() {
  dom.previewBack()?.addEventListener("click", () => {
    window.location.href = `./campaign.html?id=${encodeURIComponent(state.params.campaignId)}`;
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
 * Initializes landing preview authentication, state hydration, rendering, and visual interactions.
 */
function initLandingPreviewPage() {
  const user = guardPage({ requireAuth: true });
  if (!user) return;

  const isLoaded = loadLandingAsset();

  if (!isLoaded) {
    wireEvents();
    return;
  }

  renderLandingPreview();

  window.addEventListener("advantage:theme-change", () => {
    state.meta = normalizeMeta(state.asset);
    renderHero();
  });

  wireEvents();
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initLandingPreviewPage);
