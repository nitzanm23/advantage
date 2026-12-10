/**
 * AdVantage: campaign page.
 *
 * One campaign and its assets: create, rename, and delete landing pages, newsletters, and banners,
 * and open their editors and previews.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { createAssetCover } from "../components/asset-cover.js";
import { initScrollReveal } from "../utils/animations.js";
import { guardPage } from "../core/auth-guard.js";
import { ENV, ROUTES } from "../core/config.js";
import { getElement, getElements, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";
import { notify } from "../components/ui.js";
import { createIcon } from "../utils/icons.js";

// --- Configuration ---
/**
 * Campaign page settings: URL parameters, the minimum asset name length, asset types and their
 * labels, editor and preview pages, date format, and selectors.
 *
 * @type {Readonly<{
 *   campaignIdParam: string;
 *   autoCreateParam: string;
 *   minAssetNameLength: number;
 *   assetTypes: Readonly<{
 *     landingPages: string;
 *     newsletters: string;
 *     banners: string;
 *   }>;
 *   dashboardAssetAliases: Readonly<Record<string, string>>;
 *   editorRoutes: Readonly<Record<string, string>>;
 *   previewRoutes: Readonly<Record<string, string>>;
 *   assetLabels: Readonly<Record<string, string>>;
 *   dateOptions: Intl.DateTimeFormatOptions;
 *   selectors: Readonly<{
 *     fadeSections: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  campaignIdParam: "id",
  autoCreateParam: "autoCreate",
  minAssetNameLength: 3,
  assetTypes: Object.freeze({
    landingPages: "landingPages",
    newsletters: "newsletters",
    banners: "banners",
  }),
  dashboardAssetAliases: Object.freeze({
    landing: "landingPages",
    newsletter: "newsletters",
    banner: "banners",
  }),
  editorRoutes: Object.freeze({
    landingPages: "./landing-page-editor.html",
    newsletters: "./newsletter-editor.html",
    banners: "./banner-editor.html",
  }),
  previewRoutes: Object.freeze({
    landingPages: "./landing-preview.html",
    newsletters: "./newsletter-preview.html",
    banners: "./banner-preview.html",
  }),
  assetLabels: Object.freeze({
    landingPages: "landing page",
    newsletters: "newsletter",
    banners: "banner",
  }),
  dateOptions: Object.freeze({
    year: "numeric",
    month: "short",
    day: "numeric",
  }),
  selectors: Object.freeze({
    fadeSections: ".fade-section",
  }),
});

// --- State ---
/**
 * The open campaign, the asset dialog (type, mode, asset being edited), the asset to delete, and
 * where focus was before a dialog opened.
 *
 * @type {{
 *   currentCampaign: object | null;
 *   assetModalType: string | null;
 *   assetModalMode: string;
 *   editingAssetId: string | null;
 *   deleteTarget: {
 *     type: string;
 *     assetId: string;
 *   } | null;
 *   lastFocusedElement: Element | null;
 * }}
 */
const state = {
  currentCampaign: null,
  assetModalType: null,
  assetModalMode: "create",
  editingAssetId: null,
  deleteTarget: null,
  lastFocusedElement: null,
};

/**
 * Values from the asset dialog.
 *
 * @typedef {Object} AssetFormValues
 * @property {string} name
 */

/**
 * Computed campaign status metadata.
 *
 * @typedef {Object} CampaignStatus
 * @property {string} key
 * @property {string} label
 * @property {string} className
 */

// --- DOM Cache ---
const dom = Object.freeze({
  campaignTitle: () => getElement("#campaign-title"),
  campaignDescription: () => getElement("#campaign-description"),
  campaignDates: () => getElement("#campaign-dates"),
  campaignUpdated: () => getElement("#campaign-updated"),
  campaignStatus: () => getElement("#campaign-status"),

  summaryLandingCount: () => getElement("#summary-landing-count"),
  summaryNewsletterCount: () => getElement("#summary-newsletter-count"),
  summaryBannerCount: () => getElement("#summary-banner-count"),

  landingList: () => getElement("#landing-list"),
  newsletterList: () => getElement("#newsletter-list"),
  bannerList: () => getElement("#banner-list"),

  emptyLanding: () => getElement("#empty-landing"),
  emptyNewsletter: () => getElement("#empty-newsletter"),
  emptyBanner: () => getElement("#empty-banner"),

  createAssetButtons: () => getElements("[data-create-asset]"),

  assetModal: () => getElement("#asset-modal"),
  assetModalTitle: () => getElement("#asset-modal-title"),
  assetModalDescription: () => getElement("#asset-modal-description"),
  assetForm: () => getElement("#asset-form"),
  assetNameInput: () => getElement("#asset-name"),
  assetNameError: () => getElement("#asset-name-error"),
  assetGlobalError: () => getElement("#asset-global-error"),
  assetModalClose: () => getElement("#asset-modal-close"),
  assetCancel: () => getElement("#asset-cancel"),
  assetSubmit: () => getElement("#asset-submit"),

  deleteAssetModal: () => getElement("#delete-asset-modal"),
  deleteAssetDescription: () => getElement("#delete-asset-description"),
  deleteAssetClose: () => getElement("#delete-asset-close"),
  deleteAssetCancel: () => getElement("#delete-asset-cancel"),
  deleteAssetConfirm: () => getElement("#delete-asset-confirm"),
});

// --- URL Helpers ---
function getCampaignIdFromUrl() {
  const params = new URLSearchParams(window.location.search);

  return params.get(CONFIG.campaignIdParam);
}

function getAutoCreateTypeFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const rawType = params.get(CONFIG.autoCreateParam);

  return CONFIG.dashboardAssetAliases[rawType] || rawType;
}

function clearAutoCreateParam() {
  const params = new URLSearchParams(window.location.search);

  if (!params.has(CONFIG.autoCreateParam)) return;

  params.delete(CONFIG.autoCreateParam);

  const nextUrl = `./campaign.html?${params.toString()}`;
  window.history.replaceState({}, "", nextUrl);
}

// --- Date Helpers ---
function parseDate(value) {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDateRange(startIso, endIso, isDraft) {
  if (isDraft || (!startIso && !endIso)) {
    return "Draft · dates not set yet";
  }

  const start = parseDate(startIso);
  const end = parseDate(endIso);

  if (!start || !end) return "-";

  return `${start.toLocaleDateString(undefined, CONFIG.dateOptions)} → ${end.toLocaleDateString(
    undefined,
    CONFIG.dateOptions,
  )}`;
}

function formatCreatedAt(value) {
  const date = parseDate(value);

  if (!date) return "Created: -";

  return `Created: ${date.toLocaleDateString(undefined, CONFIG.dateOptions)}`;
}

function formatUpdatedAt(value) {
  const date = parseDate(value);

  if (!date) return "Updated: -";

  return `Updated: ${date.toLocaleDateString(undefined, CONFIG.dateOptions)}`;
}

// --- Campaign Helpers ---
/**
 * Whether the campaign is a draft, upcoming, active, or ended.
 *
 * @param {object} campaign
 * @returns {CampaignStatus}
 */
function computeCampaignStatus(campaign) {
  if (
    !campaign ||
    campaign.isDraft ||
    (!campaign.startDate && !campaign.endDate)
  ) {
    return {
      key: "draft",
      label: "Draft",
      className: "campaign-status-pill--draft",
    };
  }

  const start = parseDate(campaign.startDate);
  const end = parseDate(campaign.endDate);

  if (!start || !end || end < start) {
    return {
      key: "unknown",
      label: "-",
      className: "",
    };
  }

  const now = new Date();

  now.setSeconds(0, 0);
  start.setSeconds(0, 0);
  end.setSeconds(0, 0);

  if (now < start) {
    return {
      key: "upcoming",
      label: "Upcoming",
      className: "campaign-status-pill--upcoming",
    };
  }

  if (now > end) {
    return {
      key: "ended",
      label: "Ended",
      className: "campaign-status-pill--ended",
    };
  }

  return {
    key: "active",
    label: "Active",
    className: "campaign-status-pill--active",
  };
}

function getAssetCounts(campaign) {
  return {
    landingPages: campaign.assets?.landingPages?.length || 0,
    newsletters: campaign.assets?.newsletters?.length || 0,
    banners: campaign.assets?.banners?.length || 0,
  };
}

function resolveAssetListElements(type) {
  const map = {
    landingPages: {
      list: dom.landingList(),
      empty: dom.emptyLanding(),
    },
    newsletters: {
      list: dom.newsletterList(),
      empty: dom.emptyNewsletter(),
    },
    banners: {
      list: dom.bannerList(),
      empty: dom.emptyBanner(),
    },
  };

  return map[type];
}

// --- Navigation ---
/**
 * The editor link for an asset.
 *
 * @param {string} type
 * @param {string} campaignId
 * @param {string | null} [assetId]
 * @returns {string}
 */
function buildEditorUrl(type, campaignId, assetId = null) {
  const route = CONFIG.editorRoutes[type];

  if (!route) {
    return ROUTES.CAMPAIGNS;
  }

  const params = new URLSearchParams({
    campaignId,
    mode: assetId ? "edit" : "create",
  });

  if (assetId) {
    params.set("assetId", assetId);
  }

  return `${route}?${params.toString()}`;
}

/**
 * The preview link for an asset, if its type has a preview.
 *
 * @param {string} type
 * @param {string} campaignId
 * @param {object} asset
 * @returns {string | null}
 */
function buildPreviewUrl(type, campaignId, asset) {
  const route = CONFIG.previewRoutes[type];

  if (!route || !campaignId || !asset?.id) return null;

  const params = new URLSearchParams({
    campaignId,
    assetId: asset.id,
  });

  if (type === CONFIG.assetTypes.landingPages && asset.meta?.slug) {
    params.set("slug", asset.meta.slug);
  }

  return `${route}?${params.toString()}`;
}

function openAssetPreview(type, asset) {
  if (!state.currentCampaign) return;

  const previewUrl = buildPreviewUrl(type, state.currentCampaign.id, asset);

  if (!previewUrl) return;

  window.open(previewUrl, "_blank", "noopener,noreferrer");
}

function navigateToEditor(type, assetId = null) {
  if (!state.currentCampaign) return;

  window.location.href = buildEditorUrl(
    type,
    state.currentCampaign.id,
    assetId,
  );
}

// --- Page Title ---
function renderPageTitle() {
  document.title = `${state.currentCampaign?.name || "Campaign"} | ${ENV.APP_NAME}`;
}

// --- Form Helpers ---
function clearAssetFormErrors() {
  const input = dom.assetNameInput();
  const error = dom.assetNameError();
  const globalError = dom.assetGlobalError();

  input?.classList.remove("is-invalid");

  if (error) {
    error.textContent = "";
  }

  if (globalError) {
    globalError.textContent = "";
    globalError.hidden = true;
  }
}

function setAssetFieldError(message) {
  dom.assetNameInput()?.classList.add("is-invalid");

  if (dom.assetNameError()) {
    dom.assetNameError().textContent = message;
  }
}

function setAssetGlobalError(message) {
  const globalError = dom.assetGlobalError();

  if (!globalError) return;

  globalError.textContent = message;
  globalError.hidden = false;
}

function resetAssetForm() {
  dom.assetForm()?.reset();
  clearAssetFormErrors();
}

function getAssetFormValues() {
  return {
    name: dom.assetNameInput()?.value.trim() || "",
  };
}

/**
 * Checks the asset dialog and shows an error next to each field that fails.
 *
 * @param {AssetFormValues} values
 * @returns {boolean}
 */
function validateAssetForm(values) {
  clearAssetFormErrors();

  if (values.name.length < CONFIG.minAssetNameLength) {
    setAssetFieldError(
      `Asset name must be at least ${CONFIG.minAssetNameLength} characters.`,
    );
    return false;
  }

  return true;
}

// --- Modal Management ---
function openAssetModal(type, mode = "create", assetId = null) {
  const modal = dom.assetModal();
  if (!modal) return;

  state.assetModalType = type;
  state.assetModalMode = mode;
  state.editingAssetId = assetId;
  state.lastFocusedElement = document.activeElement;

  resetAssetForm();

  const label = CONFIG.assetLabels[type] || "asset";
  const isEditMode = mode === "edit";
  const asset = isEditMode
    ? appState.getCampaignAsset(state.currentCampaign.id, type, assetId)
    : null;

  dom.assetModalTitle().textContent = isEditMode
    ? `Edit ${label}`
    : `Create new ${label}`;
  dom.assetModalDescription().textContent = isEditMode
    ? `Update this ${label} name.`
    : `Name your ${label} and continue to the editor.`;
  dom.assetSubmit().textContent = isEditMode ? "Save changes" : "Continue";

  if (asset) {
    dom.assetNameInput().value = asset.name || "";
  }

  modal.hidden = false;
  dom.assetNameInput()?.focus();
}

function closeAssetModal() {
  const modal = dom.assetModal();

  if (!modal) return;

  modal.hidden = true;
  resetAssetForm();

  state.assetModalType = null;
  state.assetModalMode = "create";
  state.editingAssetId = null;

  if (state.lastFocusedElement instanceof HTMLElement) {
    state.lastFocusedElement.focus();
  }

  state.lastFocusedElement = null;
}

function openDeleteAssetModal(type, asset) {
  const modal = dom.deleteAssetModal();
  if (!modal || !asset) return;

  state.deleteTarget = {
    type,
    assetId: asset.id,
  };

  state.lastFocusedElement = document.activeElement;

  if (dom.deleteAssetDescription()) {
    dom.deleteAssetDescription().textContent = `Are you sure you want to delete "${asset.name}"? This action cannot be undone.`;
  }

  modal.hidden = false;
  dom.deleteAssetConfirm()?.focus();
}

function closeDeleteAssetModal() {
  const modal = dom.deleteAssetModal();

  if (!modal) return;

  modal.hidden = true;
  state.deleteTarget = null;

  if (state.lastFocusedElement instanceof HTMLElement) {
    state.lastFocusedElement.focus();
  }

  state.lastFocusedElement = null;
}

// --- Asset Actions ---
function submitAssetForm(event) {
  event.preventDefault();

  if (!state.currentCampaign || !state.assetModalType) return;

  const values = getAssetFormValues();

  if (!validateAssetForm(values)) return;

  try {
    if (state.assetModalMode === "edit" && state.editingAssetId) {
      appState.updateCampaignAsset(
        state.currentCampaign.id,
        state.assetModalType,
        state.editingAssetId,
        values,
      );

      refreshCampaign();
      closeAssetModal();
      return;
    }

    const asset = appState.addCampaignAsset(
      state.currentCampaign.id,
      state.assetModalType,
      values,
    );

    if (!asset?.id) {
      setAssetGlobalError(
        "Asset was created, but navigation failed. Please reopen it from the campaign page.",
      );
      refreshCampaign();
      return;
    }

    window.location.href = buildEditorUrl(
      state.assetModalType,
      state.currentCampaign.id,
      asset.id,
    );
  } catch (error) {
    setAssetGlobalError(error.message || "Unable to save asset.");
  }
}

function confirmDeleteAsset() {
  if (!state.currentCampaign || !state.deleteTarget) return;

  try {
    appState.deleteCampaignAsset(
      state.currentCampaign.id,
      state.deleteTarget.type,
      state.deleteTarget.assetId,
    );

    closeDeleteAssetModal();
    refreshCampaign();
  } catch (error) {
    closeDeleteAssetModal();
    notify(error.message || "The asset could not be deleted.", { error: true });
  }
}

// --- Element Builders ---
function createIconButton(iconClass, title, modifierClass, onClick) {
  const button = document.createElement("button");

  button.className =
    "btn btn-secondary dark-btn-secondary btn-small campaign-asset-card__button";

  if (modifierClass) {
    button.classList.add(modifierClass);
  }

  button.type = "button";
  button.title = title;
  button.setAttribute("aria-label", title);

  button.append(createIcon(iconClass));

  button.addEventListener("click", onClick);

  return button;
}

/**
 * Builds an asset card with links to its editor and preview, and rename and delete buttons.
 *
 * @param {object} asset
 * @param {string} type
 * @param {number} index
 * @returns {HTMLElement}
 */
function createAssetCard(asset, type, index) {
  const card = document.createElement("article");

  card.className = "campaign-asset-card";
  card.style.animationDelay = `${index * 0.04}s`;

  const content = document.createElement("div");
  content.className = "campaign-asset-card__content";

  const title = document.createElement("h3");
  title.className = "campaign-asset-card__title";
  title.textContent = asset.name || "Untitled asset";

  const meta = document.createElement("p");
  meta.className = "campaign-asset-card__meta";
  meta.textContent = `${formatCreatedAt(asset.createdAt)} · ${formatUpdatedAt(asset.updatedAt)}`;

  content.append(title, meta);

  const actions = document.createElement("div");
  actions.className = "campaign-asset-card__actions";

  actions.append(
    createIconButton(
      "bx-edit-alt",
      "Open editor",
      "campaign-asset-card__btn--primary",
      () => navigateToEditor(type, asset.id),
    ),
  );

  if (asset.id) {
    actions.append(
      createIconButton("bx-link-external", "Open preview", null, () =>
        openAssetPreview(type, asset),
      ),
    );
  }

  actions.append(
    createIconButton("bx-rename", "Rename asset", null, () =>
      openAssetModal(type, "edit", asset.id),
    ),

    createIconButton(
      "bx-trash",
      "Delete asset",
      "campaign-asset-card__btn--danger",
      () => openDeleteAssetModal(type, asset),
    ),
  );

  card.append(createAssetCover(type, asset), content, actions);

  return card;
}

// --- Rendering ---
function renderCampaignMeta(campaign) {
  const status = computeCampaignStatus(campaign);

  dom.campaignTitle().textContent = campaign.name || "Campaign";
  dom.campaignDescription().textContent =
    campaign.description || "No description provided yet.";
  dom.campaignDates().textContent = formatDateRange(
    campaign.startDate,
    campaign.endDate,
    status.key === "draft",
  );
  dom.campaignUpdated().textContent = formatUpdatedAt(
    campaign.updatedAt || campaign.createdAt,
  );

  const statusElement = dom.campaignStatus();

  statusElement.className = `campaign-status-pill ${status.className}`;
  statusElement.textContent = status.label;

  renderPageTitle();
}

function renderSummary(campaign) {
  const counts = getAssetCounts(campaign);

  dom.summaryLandingCount().textContent = String(counts.landingPages);
  dom.summaryNewsletterCount().textContent = String(counts.newsletters);
  dom.summaryBannerCount().textContent = String(counts.banners);
}

function renderAssetList(type, assets) {
  const elements = resolveAssetListElements(type);

  if (!elements?.list || !elements?.empty) return;

  elements.list.innerHTML = "";

  if (!assets.length) {
    elements.empty.hidden = false;
    return;
  }

  elements.empty.hidden = true;

  assets.forEach((asset, index) => {
    elements.list.appendChild(createAssetCard(asset, type, index));
  });
}

function renderAssets(campaign) {
  renderAssetList(
    CONFIG.assetTypes.landingPages,
    campaign.assets?.landingPages || [],
  );
  renderAssetList(
    CONFIG.assetTypes.newsletters,
    campaign.assets?.newsletters || [],
  );
  renderAssetList(CONFIG.assetTypes.banners, campaign.assets?.banners || []);
}

function renderCampaignPage() {
  if (!state.currentCampaign) return;

  renderCampaignMeta(state.currentCampaign);
  renderSummary(state.currentCampaign);
  renderAssets(state.currentCampaign);
}

// --- Refresh ---
/**
 * Reloads the campaign from storage and redraws the page.
 */
function refreshCampaign() {
  const campaignId = getCampaignIdFromUrl();

  state.currentCampaign = appState.getCampaignById(campaignId);

  if (!state.currentCampaign) {
    window.location.href = ROUTES.CAMPAIGNS;
    return;
  }

  renderCampaignPage();
}

// --- URL Intent ---
function applyAutoCreateIntent() {
  const type = getAutoCreateTypeFromUrl();

  if (!type || !CONFIG.assetTypes[type]) return;

  clearAutoCreateParam();
  openAssetModal(type);
}

// --- Events ---
function wireEvents() {
  dom.createAssetButtons().forEach((button) => {
    button.addEventListener("click", () => {
      openAssetModal(button.dataset.createAsset);
    });
  });

  dom.assetForm()?.addEventListener("submit", submitAssetForm);
  dom.assetModalClose()?.addEventListener("click", closeAssetModal);
  dom.assetCancel()?.addEventListener("click", closeAssetModal);

  dom.deleteAssetClose()?.addEventListener("click", closeDeleteAssetModal);
  dom.deleteAssetCancel()?.addEventListener("click", closeDeleteAssetModal);
  dom.deleteAssetConfirm()?.addEventListener("click", confirmDeleteAsset);

  dom.assetModal()?.addEventListener("click", (event) => {
    if (event.target === dom.assetModal()) {
      closeAssetModal();
    }
  });

  dom.deleteAssetModal()?.addEventListener("click", (event) => {
    if (event.target === dom.deleteAssetModal()) {
      closeDeleteAssetModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    if (!dom.assetModal()?.hidden) {
      closeAssetModal();
    }

    if (!dom.deleteAssetModal()?.hidden) {
      closeDeleteAssetModal();
    }
  });
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---
function initCampaignPage() {
  const user = guardPage({ requireAuth: true });
  if (!user) return;

  const campaignId = getCampaignIdFromUrl();

  if (!campaignId) {
    window.location.href = ROUTES.CAMPAIGNS;
    return;
  }

  refreshCampaign();
  wireEvents();
  applyAutoCreateIntent();
  initEffects();
  window.addEventListener("workspace:changed", () => {
    refreshCampaign();
    initEffects();
  });
}

// --- Bootstrap ---
runWhenDomReady(initCampaignPage);
