/**
 * AdVantage: newsletter editor.
 *
 * Edits one newsletter: sender, subject, preheader, logo, hero image, body, promotion, and call to
 * action (a URL or a landing page from the campaign), with a live preview.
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
 * Runtime configuration for newsletter editing, CTA handling,
 * validation, preview rendering, uploads, and theme-aware defaults.
 *
 * @type {Readonly<{
 *   assetType: string;
 *   mode: Readonly<{
 *     create: string;
 *     edit: string;
 *   }>;
 *   validation: Readonly<{
 *     minNameLength: number;
 *     minSubjectLength: number;
 *   }>;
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
  mode: Object.freeze({
    create: "create",
    edit: "edit",
  }),
  validation: Object.freeze({
    minNameLength: 3,
    minSubjectLength: 3,
  }),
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
 * Mutable runtime state for newsletter editor routing,
 * hydrated campaign data, and active asset context.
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
 * URL-derived newsletter editor routing parameters.
 *
 * @typedef {Object} NewsletterEditorParams
 * @property {string | null} campaignId
 * @property {string | null} assetId
 * @property {string} mode
 * @property {string} type
 */

/**
 * Normalized newsletter editor form payload.
 *
 * @typedef {Object} NewsletterFormData
 * @property {string} name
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
  editorTitle: () => getElement("#editor-title"),
  editorSubtitle: () => getElement("#editor-subtitle"),
  editorStatusPill: () => getElement("#editor-status-pill"),
  editorBack: () => getElement("#editor-back"),

  newsletterName: () => getElement("#newsletter-name"),
  newsletterUrl: () => getElement("#newsletter-url"),

  newsletterSubject: () => getElement("#newsletter-subject"),
  newsletterPreheader: () => getElement("#newsletter-preheader"),
  newsletterFromName: () => getElement("#newsletter-from-name"),

  newsletterLogoUrl: () => getElement("#newsletter-logo-url"),
  newsletterLogoFile: () => getElement("#newsletter-logo-file"),

  newsletterBgColor: () => getElement("#newsletter-bg-color"),
  newsletterTextColor: () => getElement("#newsletter-text-color"),
  newsletterAccentColor: () => getElement("#newsletter-accent-color"),

  newsletterTitle: () => getElement("#newsletter-title"),
  newsletterSubtitle: () => getElement("#newsletter-subtitle"),

  newsletterHeroImageUrl: () => getElement("#newsletter-hero-image-url"),
  newsletterHeroImageFile: () => getElement("#newsletter-hero-image-file"),

  newsletterHeading: () => getElement("#newsletter-heading"),
  newsletterBodyText: () => getElement("#newsletter-body-text"),

  newsletterPromoTitle: () => getElement("#newsletter-promo-title"),
  newsletterPromoText: () => getElement("#newsletter-promo-text"),
  newsletterPromoBgColor: () => getElement("#newsletter-promo-bg-color"),

  nlCtaText: () => getElement("#nl-cta-text"),
  nlCtaLinkType: () => getElement("#nl-cta-link-type"),
  nlCtaUrl: () => getElement("#nl-cta-url"),
  nlCtaUrlRow: () => getElement("#nl-cta-url-row"),
  nlCtaLanding: () => getElement("#nl-cta-landing"),
  nlCtaLandingRow: () => getElement("#nl-cta-landing-row"),

  newsletterFooterText: () => getElement("#newsletter-footer-text"),

  btnSaveDraft: () => getElement("#btn-save-draft"),
  btnPublish: () => getElement("#btn-publish"),

  newsletterErrorName: () => getElement("#newsletter-error-name"),
  newsletterErrorSubject: () => getElement("#newsletter-error-subject"),
  newsletterGlobalError: () => getElement("#newsletter-global-error"),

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
function syncNewsletterStylesWithTheme() {
  updatePreviewFromForm();
}

// --- URL Helpers ---

/**
 * Resolves URL-derived newsletter editor routing parameters.
 *
 * @returns {NewsletterEditorParams}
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
 * Builds a public newsletter preview URL for published newsletter assets.
 *
 * @param {string} baseOrigin
 * @param {string} campaignId
 * @param {string} assetId
 * @returns {string}
 */
function buildNewsletterUrl(baseOrigin, campaignId, assetId) {
  return buildPreviewUrl("newsletters", campaignId, assetId);
}

// --- Normalization Helpers ---
function normalizeText(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Normalizes persisted newsletter metadata into editor-safe runtime structures.
 *
 * @param {object} asset
 * @returns {object}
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
      fromName: content.fromName || "",
      businessName: content.businessName || "",
      logoUrl: content.logoUrl || "",
      title: content.title || "",
      subtitle: content.subtitle || "",
      heroImageUrl: content.heroImageUrl || "",
      heading: content.heading || "",
      bodyText: content.bodyText || "",
      promoTitle: content.promoTitle || "",
      promoText: content.promoText || "",
      footerText: content.footerText || "",
      cta: {
        text: cta.text || "",
        type: cta.type || "",
        url: cta.url || "",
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

// --- Data Access ---

/**
 * Safely resolves campaign and newsletter asset references from routing parameters.
 *
 * @param {NewsletterEditorParams} params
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
    console.error("Failed to load newsletter asset.", error);
    return { campaign, asset: null };
  }
}

// --- Page Title ---
function renderPageTitle() {
  document.title = `${state.asset?.name || "Newsletter Editor"} | ${ENV.APP_NAME}`;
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

// --- Landing Selection ---

/**
 * Populates landing-page CTA selection options from the active campaign context.
 *
 * @param {object} campaign
 * @param {object} meta
 */
function initLandingSelect(campaign, meta) {
  const select = dom.nlCtaLanding();

  if (!select || !campaign) return;

  select.innerHTML = "";

  const noneOption = document.createElement("option");
  noneOption.value = "";
  noneOption.textContent = "No landing page";

  select.appendChild(noneOption);

  const landingPages = campaign.assets?.landingPages || [];

  landingPages.forEach((landingPage) => {
    const option = document.createElement("option");

    option.value = landingPage.id;
    option.textContent = landingPage.name || "Untitled landing page";

    select.appendChild(option);
  });

  select.value = meta.content.cta.landingId || "";
}

// --- Form Management ---
function updateCtaVisibility() {
  const type = dom.nlCtaLinkType()?.value || "";

  if (dom.nlCtaUrlRow()) {
    dom.nlCtaUrlRow().hidden = type !== CONFIG.ctaTypes.url;
  }

  if (dom.nlCtaLandingRow()) {
    dom.nlCtaLandingRow().hidden = type !== CONFIG.ctaTypes.landing;
  }
}

function fillForm(asset, meta) {
  if (dom.editorTitle()) {
    dom.editorTitle().textContent = asset?.name || "Newsletter";
  }

  if (dom.newsletterName()) dom.newsletterName().value = asset?.name || "";
  if (dom.newsletterUrl())
    dom.newsletterUrl().textContent = asset?.url || "Not published yet";

  if (dom.newsletterSubject())
    dom.newsletterSubject().value = meta.content.subject;
  if (dom.newsletterPreheader())
    dom.newsletterPreheader().value = meta.content.preheader;
  if (dom.newsletterFromName())
    dom.newsletterFromName().value = meta.content.fromName;
  if (dom.newsletterLogoUrl())
    dom.newsletterLogoUrl().value = meta.content.logoUrl;

  if (dom.newsletterBgColor())
    dom.newsletterBgColor().value = meta.styles.bgColor;
  if (dom.newsletterTextColor())
    dom.newsletterTextColor().value = meta.styles.textColor;
  if (dom.newsletterAccentColor())
    dom.newsletterAccentColor().value = meta.styles.accentColor;

  if (dom.newsletterTitle()) dom.newsletterTitle().value = meta.content.title;
  if (dom.newsletterSubtitle())
    dom.newsletterSubtitle().value = meta.content.subtitle;
  if (dom.newsletterHeroImageUrl())
    dom.newsletterHeroImageUrl().value = meta.content.heroImageUrl;

  if (dom.newsletterHeading())
    dom.newsletterHeading().value = meta.content.heading;
  if (dom.newsletterBodyText())
    dom.newsletterBodyText().value = meta.content.bodyText;

  if (dom.newsletterPromoTitle())
    dom.newsletterPromoTitle().value = meta.content.promoTitle;
  if (dom.newsletterPromoText())
    dom.newsletterPromoText().value = meta.content.promoText;
  if (dom.newsletterPromoBgColor())
    dom.newsletterPromoBgColor().value = meta.styles.promoBgColor;

  if (dom.nlCtaText()) dom.nlCtaText().value = meta.content.cta.text;
  if (dom.nlCtaLinkType()) dom.nlCtaLinkType().value = meta.content.cta.type;
  if (dom.nlCtaUrl()) dom.nlCtaUrl().value = meta.content.cta.url;

  if (dom.newsletterFooterText())
    dom.newsletterFooterText().value = meta.content.footerText;

  setStatusPill(meta.status);
  updateCtaVisibility();
}

/**
 * Reads and normalizes the current newsletter editor form state.
 *
 * @returns {NewsletterFormData}
 */
function readForm() {
  const fromName = normalizeText(dom.newsletterFromName()?.value);

  return {
    name: normalizeText(dom.newsletterName()?.value),
    content: {
      subject: normalizeText(dom.newsletterSubject()?.value),
      preheader: String(dom.newsletterPreheader()?.value || "").trim(),
      fromName,
      businessName: fromName,
      logoUrl: safeUrl(dom.newsletterLogoUrl()?.value, { image: true }),
      title: normalizeText(dom.newsletterTitle()?.value),
      subtitle: String(dom.newsletterSubtitle()?.value || "").trim(),
      heroImageUrl: safeUrl(dom.newsletterHeroImageUrl()?.value, {
        image: true,
      }),
      heading: normalizeText(dom.newsletterHeading()?.value),
      bodyText: String(dom.newsletterBodyText()?.value || "").trim(),
      promoTitle: normalizeText(dom.newsletterPromoTitle()?.value),
      promoText: String(dom.newsletterPromoText()?.value || "").trim(),
      footerText: String(dom.newsletterFooterText()?.value || "").trim(),
      cta: {
        text: normalizeText(dom.nlCtaText()?.value),
        type: dom.nlCtaLinkType()?.value || "",
        url: safeUrl(dom.nlCtaUrl()?.value),
        landingId: dom.nlCtaLanding()?.value || "",
      },
    },
    styles: {
      bgColor: dom.newsletterBgColor()?.value || CONFIG.styles.bgColor,
      textColor: dom.newsletterTextColor()?.value || CONFIG.styles.textColor,
      accentColor:
        dom.newsletterAccentColor()?.value || CONFIG.styles.accentColor,
      promoBgColor:
        dom.newsletterPromoBgColor()?.value || CONFIG.styles.promoBgColor,
    },
  };
}

// --- Validation ---
function clearErrors() {
  if (dom.newsletterErrorName()) dom.newsletterErrorName().textContent = "";
  if (dom.newsletterErrorSubject())
    dom.newsletterErrorSubject().textContent = "";

  if (dom.newsletterGlobalError()) {
    dom.newsletterGlobalError().textContent = "";
    dom.newsletterGlobalError().hidden = true;
  }
}

function setGlobalError(message) {
  const globalError = dom.newsletterGlobalError();

  if (!globalError) return;

  globalError.textContent = message;
  globalError.hidden = false;
}

/**
 * Validates normalized newsletter editor form data and renders validation feedback.
 *
 * @param {NewsletterFormData} data
 * @returns {boolean}
 */
function validateForm(data) {
  clearErrors();

  let isValid = true;

  if (!data.name || data.name.length < CONFIG.validation.minNameLength) {
    if (dom.newsletterErrorName()) {
      dom.newsletterErrorName().textContent = `Please enter a name of at least ${CONFIG.validation.minNameLength} characters.`;
    }

    isValid = false;
  }

  if (
    !data.content.subject ||
    data.content.subject.length < CONFIG.validation.minSubjectLength
  ) {
    if (dom.newsletterErrorSubject()) {
      dom.newsletterErrorSubject().textContent = `Please enter a subject of at least ${CONFIG.validation.minSubjectLength} characters.`;
    }

    isValid = false;
  }

  if (!isValid) return false;

  return validateNewsletterUniqueness(data);
}

/**
 * Validates newsletter uniqueness constraints within the active campaign scope.
 *
 * @param {NewsletterFormData} data
 * @returns {boolean}
 */
function validateNewsletterUniqueness(data) {
  try {
    const newsletters = Array.isArray(state.campaign?.assets?.newsletters)
      ? state.campaign.assets.newsletters
      : [];

    const targetName = data.name.toLowerCase();

    const duplicate = newsletters.some((newsletter) => {
      if (!newsletter) return false;
      if (state.params.assetId && newsletter.id === state.params.assetId)
        return false;

      return normalizeText(newsletter.name).toLowerCase() === targetName;
    });

    if (!duplicate) return true;

    if (dom.newsletterErrorName()) {
      dom.newsletterErrorName().textContent =
        "A newsletter with this name already exists in this campaign.";
    }

    return false;
  } catch (error) {
    console.error("Failed to validate newsletter uniqueness.", error);
    setGlobalError("Unexpected validation error. Please try again.");
    return false;
  }
}

// --- File Upload ---

/**
 * Resolves the effective CTA destination URL from normalized newsletter form data.
 *
 * @param {NewsletterFormData} data
 * @returns {string}
 */
function bindImageUpload(fileInputId, targetInputId) {
  const input = getElement(fileInputId);
  input?.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    input.disabled = true;
    try {
      const value = await readImageUpload(file);
      const target = getElement(targetInputId);
      target.value = value;
      target.dispatchEvent(new Event("input", { bubbles: true }));
      updatePreviewFromForm();
    } catch (error) {
      setGlobalError(error.message || "Unable to process image.");
      input.value = "";
    } finally {
      input.disabled = false;
    }
  });
}

// --- CTA Helpers ---

/**
 * Resolves the effective CTA destination URL from normalized newsletter form data.
 *
 * @param {NewsletterFormData} data
 * @returns {string}
 */
function resolveCtaHref(data) {
  const cta = data.content.cta;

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

// --- Live Preview ---
function renderPreviewLogo(logoUrl) {
  const logo = dom.previewNlLogo();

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
  logo.src = CONFIG.defaults.blankImageSrc;
  logo.alt = "";
}

function renderPreviewHeroImage(heroImageUrl) {
  const image = dom.previewNlHeroImage();

  if (!image) return;

  const safeImageUrl = heroImageUrl.trim();

  if (safeImageUrl) {
    image.hidden = false;
    image.style.display = "block";
    image.src = safeImageUrl;
    return;
  }

  image.hidden = true;
  image.style.display = "none";
  image.src = CONFIG.defaults.blankImageSrc;
}

/**
 * Synchronizes the newsletter live preview from normalized editor form state.
 */
function updatePreviewFromForm() {
  const data = readForm();

  document.title = `${data.name || "Newsletter"} | ${ENV.APP_NAME}`;

  if (dom.previewInner()) {
    dom.previewInner().style.backgroundColor = data.styles.bgColor;
    dom.previewInner().style.color = data.styles.textColor;
  }

  if (dom.previewNlFrom()) {
    dom.previewNlFrom().textContent = `From: ${
      data.content.fromName || CONFIG.defaults.businessName
    }`;
  }

  if (dom.previewNlSubject()) {
    dom.previewNlSubject().textContent =
      data.content.subject || CONFIG.defaults.subject;
  }

  if (dom.previewNlPreheader()) {
    dom.previewNlPreheader().textContent =
      data.content.preheader || CONFIG.defaults.preheader;
  }

  renderPreviewLogo(data.content.logoUrl);

  if (dom.previewNlTitle()) {
    dom.previewNlTitle().textContent =
      data.content.title || CONFIG.defaults.title;
  }

  if (dom.previewNlSubtitle()) {
    dom.previewNlSubtitle().textContent =
      data.content.subtitle || CONFIG.defaults.subtitle;
  }

  renderPreviewHeroImage(data.content.heroImageUrl);

  if (dom.previewNlHeading()) {
    dom.previewNlHeading().textContent =
      data.content.heading || CONFIG.defaults.heading;
  }

  if (dom.previewNlText()) {
    dom.previewNlText().textContent =
      data.content.bodyText || CONFIG.defaults.bodyText;
  }

  if (dom.previewNlPromo()) {
    dom.previewNlPromo().hidden =
      !data.content.promoTitle && !data.content.promoText;
    dom.previewNlPromo().style.backgroundColor = data.styles.promoBgColor;
  }

  if (dom.previewNlPromoTitle()) {
    dom.previewNlPromoTitle().textContent =
      data.content.promoTitle || CONFIG.defaults.promoTitle;
  }

  if (dom.previewNlPromoText()) {
    dom.previewNlPromoText().style.color = readableText(
      data.styles.promoBgColor,
    );
    dom.previewNlPromoText().textContent =
      data.content.promoText || CONFIG.defaults.promoText;
  }

  renderPreviewCta(data);

  if (dom.previewNlBusinessName()) {
    dom.previewNlBusinessName().textContent =
      data.content.businessName || CONFIG.defaults.businessName;
  }

  if (dom.previewNlFooterText()) {
    dom.previewNlFooterText().textContent =
      data.content.footerText || CONFIG.defaults.footerText;
  }
}

/**
 * Renders and synchronizes the newsletter CTA preview button state and interaction behavior.
 *
 * @param {NewsletterFormData} data
 */
function renderPreviewCta(data) {
  const ctaButton = dom.previewNlCta();

  if (!ctaButton) return;

  const href = resolveCtaHref(data);
  const nextButton = ctaButton.cloneNode(true);

  nextButton.textContent = data.content.cta.text || CONFIG.defaults.ctaText;
  nextButton.style.background = data.styles.accentColor;
  nextButton.style.backgroundColor = data.styles.accentColor;

  ctaButton.parentNode?.replaceChild(nextButton, ctaButton);

  if (href) {
    nextButton.style.cursor = "pointer";
    nextButton.addEventListener("click", () => {
      window.open(href, "_blank", "noopener,noreferrer");
    });
    return;
  }

  nextButton.style.cursor = "default";
}

// --- Save Operations ---

/**
 * Builds a normalized persistence patch payload for newsletter updates.
 *
 * @param {'draft' | 'published'} status
 * @returns {{
 *   data: NewsletterFormData;
 *   patch: object;
 * }}
 */
function buildNewsletterPatch(status) {
  const data = readForm();
  const isPublished = status === "published";

  return {
    data,
    patch: {
      name: data.name,
      url: isPublished
        ? buildNewsletterUrl(
            window.location.origin,
            state.params.campaignId,
            state.params.assetId,
          )
        : state.asset?.url || null,
      meta: {
        status,
        content: data.content,
        styles: data.styles,
      },
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Validates and persists newsletter updates for the requested publishing state.
 *
 * @param {'draft' | 'published'} status
 */
function saveNewsletter(status) {
  if (document.querySelector('input[type="file"]:disabled')) {
    setGlobalError("Please wait for the image to finish processing.");
    return;
  }
  clearErrors();

  const { data, patch } = buildNewsletterPatch(status);

  if (!validateForm(data)) {
    document.dispatchEvent(new CustomEvent("editor:invalid"));
    return;
  }
  if (
    status === "published" &&
    (!data.content.subject || !data.content.title || !data.content.bodyText)
  ) {
    setGlobalError(
      "Add a subject, title, and body in Content before marking this newsletter ready.",
    );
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

    if (dom.newsletterUrl()) {
      dom.newsletterUrl().textContent = patch.url || "Not published yet";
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
    console.error("Failed to save newsletter.", error);
    setGlobalError(
      error?.message || "Unable to save newsletter. Please try again.",
    );
  }
}

function saveDraft() {
  saveNewsletter("draft");
}

function publishNewsletter() {
  saveNewsletter("published");
}

// --- Events ---
function wireEvents() {
  dom.editorBack()?.addEventListener("click", () => {
    window.location.href = `./campaign.html?id=${encodeURIComponent(state.params.campaignId)}`;
  });

  [
    "newsletter-name",
    "newsletter-subject",
    "newsletter-preheader",
    "newsletter-from-name",
    "newsletter-logo-url",
    "newsletter-bg-color",
    "newsletter-text-color",
    "newsletter-accent-color",
    "newsletter-title",
    "newsletter-subtitle",
    "newsletter-hero-image-url",
    "newsletter-heading",
    "newsletter-body-text",
    "newsletter-promo-title",
    "newsletter-promo-text",
    "newsletter-promo-bg-color",
    "nl-cta-text",
    "nl-cta-link-type",
    "nl-cta-url",
    "nl-cta-landing",
    "newsletter-footer-text",
  ].forEach((id) => {
    const element = getElement(`#${id}`);

    if (!element) return;

    const eventName =
      element.tagName === "SELECT" || element.type === "color"
        ? "change"
        : "input";

    element.addEventListener(eventName, updatePreviewFromForm);
  });

  dom.nlCtaLinkType()?.addEventListener("change", updateCtaVisibility);
  // "Save draft" is the form's submit button, so Enter in a field saves a draft too.
  document
    .getElementById("newsletter-form")
    ?.addEventListener("submit", (event) => {
      event.preventDefault();
      saveDraft();
    });
  dom.btnPublish()?.addEventListener("click", publishNewsletter);
  bindImageUpload("#newsletter-logo-file", "#newsletter-logo-url");
  bindImageUpload("#newsletter-hero-image-file", "#newsletter-hero-image-url");
  window.addEventListener("advantage:theme-change", () => {
    syncNewsletterStylesWithTheme();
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
 * Initializes newsletter editor routing, hydration,
 * preview rendering, CTA synchronization, and visual interactions.
 */
function initNewsletterEditorPage() {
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
  initLandingSelect(campaign, meta);
  fillForm(asset, meta);
  syncNewsletterStylesWithTheme();
  updatePreviewFromForm();
  wireEvents();
  editorSession = createEditorSession(
    document.getElementById("newsletter-form"),
  );
  initEditorWorkspace(
    document.getElementById("newsletter-form"),
    "newsletters",
  );
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initNewsletterEditorPage);
