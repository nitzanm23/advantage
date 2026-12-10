/**
 * AdVantage: campaigns page.
 *
 * Lists the user's campaigns with search and status filters, and creates, edits, duplicates,
 * renews, and deletes them.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { createCampaignCover } from "../components/asset-cover.js";
import { getCampaignReadiness } from "../features/campaign-progress.js";
import { notify } from "../components/ui.js";
import { initScrollReveal } from "../utils/animations.js";
import { guardPage } from "../core/auth-guard.js";

import { getElement, getElements, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";
import { createIcon } from "../utils/icons.js";

// --- Configuration ---
/**
 * Campaigns page settings: renewal length, minimum name length, card animation delay, URL
 * parameters, filters, date format, and selectors.
 *
 * @type {Readonly<{
 *   renewalDays: number;
 *   minCampaignNameLength: number;
 *   cardAnimationDelayMs: number;
 *   urlCreateParam: string;
 *   intent: Readonly<{
 *     create: string;
 *     edit: string;
 *   }>;
 *   filter: Readonly<{
 *     all: string;
 *     active: string;
 *     upcoming: string;
 *     ended: string;
 *     draft: string;
 *   }>;
 *   dateTimeOptions: Intl.DateTimeFormatOptions;
 *   selectors: Readonly<{
 *     fadeSections: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  renewalDays: 14,
  minCampaignNameLength: 3,
  cardAnimationDelayMs: 50,
  urlCreateParam: "new",
  intent: Object.freeze({
    create: "create",
    edit: "edit",
  }),
  filter: Object.freeze({
    all: "all",
    active: "active",
    upcoming: "upcoming",
    ended: "ended",
    draft: "draft",
  }),
  dateTimeOptions: Object.freeze({
    dateStyle: "medium",
    timeStyle: "short",
  }),
  selectors: Object.freeze({
    fadeSections: ".fade-section",
  }),
});

// --- State ---
/**
 * The filter and search, the expanded card, the campaign dialog (mode, campaign being edited), the
 * campaign to delete, and where focus was before a dialog opened.
 *
 * @type {{
 *   filter: string;
 *   search: string;
 *   expandedId: string | null;
 *   modalMode: string;
 *   editingId: string | null;
 *   deleteTargetId: string | null;
 *   lastFocusedElement: Element | null;
 * }}
 */
const state = {
  filter: CONFIG.filter.all,
  search: "",
  expandedId: null,
  modalMode: CONFIG.intent.create,
  editingId: null,
  deleteTargetId: null,
  lastFocusedElement: null,
};

/**
 * A campaign's status: key, label, and CSS class.
 *
 * @typedef {Object} CampaignStatus
 * @property {string} key
 * @property {string} label
 * @property {string} className
 */

/**
 * Values from the campaign dialog.
 *
 * @typedef {Object} CampaignFormValues
 * @property {string} name
 * @property {string} startDate
 * @property {string} endDate
 * @property {string} description
 * @property {boolean} isDraft
 */

// --- DOM Cache ---
const dom = Object.freeze({
  campaignsGrid: () => getElement("#campaigns-grid"),
  campaignsEmpty: () => getElement("#campaigns-empty"),
  campaignsEmptyCreate: () => getElement("#campaigns-empty-create"),
  campaignsSubtitle: () => getElement("#campaigns-subtitle"),
  campaignSearch: () => getElement("#campaign-search"),
  filterButtons: () => getElements("[data-status]"),

  campaignModal: () => getElement("#campaign-modal"),
  campaignModalTitle: () => getElement("#campaign-modal-title"),
  campaignSubmitButton: () => getElement("#campaign-submit"),
  campaignForm: () => getElement("#campaign-form"),
  campaignNameInput: () => getElement("#campaign-name"),
  campaignStartInput: () => getElement("#campaign-start"),
  campaignEndInput: () => getElement("#campaign-end"),
  campaignDescriptionInput: () => getElement("#campaign-description"),
  campaignDraftCheckbox: () => getElement("#campaign-is-draft"),
  campaignModalClose: () => getElement("#campaign-modal-close"),
  campaignCancel: () => getElement("#campaign-cancel"),

  errName: () => getElement("#err-name"),
  errStart: () => getElement("#err-start"),
  errEnd: () => getElement("#err-end"),
  globalError: () => getElement("#campaign-global-error"),

  deleteModal: () => getElement("#delete-modal"),
  deleteModalText: () => getElement("#delete-modal-text"),
  deleteModalClose: () => getElement("#delete-modal-close"),
  deleteCancel: () => getElement("#delete-cancel"),
  deleteConfirm: () => getElement("#delete-confirm"),

  newCampaignButton: () => getElement("#btn-new-campaign"),
});

// --- Date Helpers ---
function parseDate(value) {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function toDateTimeLocalValue(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";

  const pad = (value) => String(value).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function formatDateRange(startIso, endIso, isDraft) {
  if (isDraft || (!startIso && !endIso)) {
    return "Draft · dates not set yet";
  }

  const start = parseDate(startIso);
  const end = parseDate(endIso);

  if (!start || !end) return "-";

  return `${start.toLocaleString(undefined, CONFIG.dateTimeOptions)} → ${end.toLocaleString(
    undefined,
    CONFIG.dateTimeOptions,
  )}`;
}

function formatUpdatedAt(value) {
  const date = parseDate(value);

  if (!date) return "Updated: -";

  return `Updated: ${date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })}`;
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
      key: CONFIG.filter.draft,
      label: "Draft",
      className: "campaign-card__status--draft",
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
      key: CONFIG.filter.upcoming,
      label: "Upcoming",
      className: "campaign-card__status--upcoming",
    };
  }

  if (now > end) {
    return {
      key: CONFIG.filter.ended,
      label: "Ended",
      className: "campaign-card__status--ended",
    };
  }

  return {
    key: CONFIG.filter.active,
    label: "Active",
    className: "campaign-card__status--active",
  };
}

function getAssetCounts(campaign) {
  return {
    landingPages: campaign.assets?.landingPages?.length || 0,
    newsletters: campaign.assets?.newsletters?.length || 0,
    banners: campaign.assets?.banners?.length || 0,
  };
}

/**
 * The campaigns that match the search and the status filter, earliest start date first.
 *
 * @param {object[]} campaigns
 * @returns {object[]}
 */
function getFilteredCampaigns(campaigns) {
  const search = state.search.trim().toLowerCase();

  return [...campaigns]
    .filter((campaign) => {
      const haystack =
        `${campaign.name || ""} ${campaign.description || ""}`.toLowerCase();

      if (search && !haystack.includes(search)) return false;

      const status = computeCampaignStatus(campaign);

      if (state.filter === CONFIG.filter.all) return true;

      return status.key === state.filter;
    })
    .sort((a, b) => {
      const first =
        parseDate(a.startDate) || parseDate(a.createdAt) || new Date(0);
      const second =
        parseDate(b.startDate) || parseDate(b.createdAt) || new Date(0);

      return first - second;
    });
}

// --- Form Helpers ---
function clearFormErrors() {
  [dom.errName(), dom.errStart(), dom.errEnd()].forEach((element) => {
    if (element) element.textContent = "";
  });

  [
    dom.campaignNameInput(),
    dom.campaignStartInput(),
    dom.campaignEndInput(),
  ].forEach((input) => {
    input?.classList.remove("is-invalid");
  });

  const globalError = dom.globalError();

  if (globalError) {
    globalError.textContent = "";
    globalError.hidden = true;
  }
}

function setFieldError(input, errorElement, message) {
  if (input) input.classList.add("is-invalid");
  if (errorElement) errorElement.textContent = message;
}

function setGlobalError(message) {
  const globalError = dom.globalError();

  if (!globalError) return;

  globalError.textContent = message;
  globalError.hidden = false;
}

function resetCampaignForm() {
  dom.campaignForm()?.reset();
  clearFormErrors();
  toggleDraftMode(false);
}

function toggleDraftMode(isDraft) {
  const startInput = dom.campaignStartInput();
  const endInput = dom.campaignEndInput();

  if (startInput) {
    startInput.disabled = isDraft;
    if (isDraft) startInput.value = "";
  }

  if (endInput) {
    endInput.disabled = isDraft;
    if (isDraft) endInput.value = "";
  }

  if (isDraft) {
    dom.errStart().textContent = "";
    dom.errEnd().textContent = "";
  }
}

function setDefaultDates() {
  const startInput = dom.campaignStartInput();
  const endInput = dom.campaignEndInput();

  if (!startInput || !endInput) return;

  const now = new Date();
  const end = new Date(
    now.getTime() + CONFIG.renewalDays * 24 * 60 * 60 * 1000,
  );

  startInput.value = toDateTimeLocalValue(now);
  endInput.value = toDateTimeLocalValue(end);
}

function getCampaignFormValues() {
  return {
    name: dom.campaignNameInput()?.value.trim() || "",
    startDate: dom.campaignStartInput()?.value || "",
    endDate: dom.campaignEndInput()?.value || "",
    description: dom.campaignDescriptionInput()?.value.trim() || "",
    isDraft: !!dom.campaignDraftCheckbox()?.checked,
  };
}

/**
 * Checks the campaign dialog and shows an error next to each field that fails.
 *
 * @param {CampaignFormValues} values
 * @returns {boolean}
 */
function validateCampaignForm(values) {
  let isValid = true;

  clearFormErrors();

  if (values.name.length < CONFIG.minCampaignNameLength) {
    setFieldError(
      dom.campaignNameInput(),
      dom.errName(),
      `Campaign name must be at least ${CONFIG.minCampaignNameLength} characters.`,
    );
    isValid = false;
  }

  if (!values.isDraft) {
    const start = parseDate(values.startDate);
    const end = parseDate(values.endDate);

    if (!start) {
      setFieldError(
        dom.campaignStartInput(),
        dom.errStart(),
        "Start date is required.",
      );
      isValid = false;
    }

    if (!end) {
      setFieldError(
        dom.campaignEndInput(),
        dom.errEnd(),
        "End date is required.",
      );
      isValid = false;
    }

    if (start && end && end < start) {
      setFieldError(
        dom.campaignEndInput(),
        dom.errEnd(),
        "End date cannot be before start date.",
      );
      isValid = false;
    }

    const now = new Date();
    now.setSeconds(0, 0);

    if (end && end <= now) {
      setFieldError(
        dom.campaignEndInput(),
        dom.errEnd(),
        "End date must be in the future.",
      );
      isValid = false;
    }
  }

  return isValid;
}

// --- Modal Management ---
function openCampaignModal(mode = CONFIG.intent.create, campaignId = null) {
  const modal = dom.campaignModal();

  if (!modal) return;

  state.modalMode = mode;
  state.editingId = campaignId;
  state.lastFocusedElement = document.activeElement;

  resetCampaignForm();

  const isEditMode = mode === CONFIG.intent.edit;
  const campaign = isEditMode ? appState.getCampaignById(campaignId) : null;

  dom.campaignModalTitle().textContent = isEditMode
    ? "Edit campaign"
    : "Create new campaign";
  dom.campaignSubmitButton().textContent = isEditMode
    ? "Save changes"
    : "Create campaign";

  if (isEditMode && campaign) {
    dom.campaignNameInput().value = campaign.name || "";
    dom.campaignStartInput().value = campaign.startDate || "";
    dom.campaignEndInput().value = campaign.endDate || "";
    dom.campaignDescriptionInput().value = campaign.description || "";
    dom.campaignDraftCheckbox().checked = !!campaign.isDraft;
    toggleDraftMode(!!campaign.isDraft);
  }

  if (!isEditMode) {
    setDefaultDates();
  }

  modal.hidden = false;
  dom.campaignNameInput()?.focus();
}

function closeCampaignModal() {
  const modal = dom.campaignModal();

  if (!modal) return;

  modal.hidden = true;
  resetCampaignForm();

  state.modalMode = CONFIG.intent.create;
  state.editingId = null;

  if (state.lastFocusedElement instanceof HTMLElement) {
    state.lastFocusedElement.focus();
  }

  state.lastFocusedElement = null;
}

function openDeleteModal(campaign) {
  const modal = dom.deleteModal();
  const text = dom.deleteModalText();

  if (!modal || !campaign) return;

  state.deleteTargetId = campaign.id;
  state.lastFocusedElement = document.activeElement;

  if (text) {
    text.textContent = `Are you sure you want to delete "${campaign.name}"? This action cannot be undone.`;
  }

  modal.hidden = false;
  dom.deleteConfirm()?.focus();
}

function closeDeleteModal() {
  const modal = dom.deleteModal();

  if (!modal) return;

  modal.hidden = true;
  state.deleteTargetId = null;

  if (state.lastFocusedElement instanceof HTMLElement) {
    state.lastFocusedElement.focus();
  }

  state.lastFocusedElement = null;
}

// --- Campaign Actions ---
function openCampaign(campaignId) {
  window.location.href = `./campaign.html?id=${encodeURIComponent(campaignId)}`;
}

/**
 * Restarts an ended campaign: it runs from now for CONFIG.renewalDays days.
 *
 * @param {object} campaign
 */
function renewCampaign(campaign) {
  const now = new Date();
  const end = new Date(
    now.getTime() + CONFIG.renewalDays * 24 * 60 * 60 * 1000,
  );

  try {
    appState.updateCampaignMeta(campaign.id, {
      isDraft: false,
      startDate: toDateTimeLocalValue(now),
      endDate: toDateTimeLocalValue(end),
    });

    renderCampaignsList();
  } catch (error) {
    setGlobalError(error.message || "Unable to renew campaign.");
  }
}

function duplicateCampaign(campaignId) {
  try {
    appState.duplicateCampaign(campaignId);
    renderCampaignsList();
  } catch (error) {
    setGlobalError(error.message || "Unable to duplicate campaign.");
  }
}

function confirmDeleteCampaign() {
  if (!state.deleteTargetId) return;

  try {
    appState.deleteCampaign(state.deleteTargetId);
    closeDeleteModal();
    renderCampaignsList();
  } catch (error) {
    setGlobalError(error.message || "Unable to delete campaign.");
  }
}

function submitCampaignForm(event) {
  event.preventDefault();

  const values = getCampaignFormValues();

  if (!validateCampaignForm(values)) return;

  try {
    if (state.modalMode === CONFIG.intent.edit && state.editingId) {
      appState.updateCampaignMeta(state.editingId, values);
    } else {
      appState.createCampaign(values);
    }

    closeCampaignModal();
    renderCampaignsList();
    notify(
      state.modalMode === CONFIG.intent.edit
        ? "Campaign updated."
        : "Campaign created. Open it to add your first asset.",
    );
  } catch (error) {
    setGlobalError(error.message || "Unable to save campaign.");
  }
}

// --- Element Builders ---
function createIconButton(iconClass, title, modifierClass, onClick) {
  const button = document.createElement("button");

  button.className =
    "campaign-card__btn dark-btn-secondary campaign-card__btn--icon";
  button.type = "button";
  button.title = title;
  button.setAttribute("aria-label", title);
  button.append(createIcon(iconClass));

  if (modifierClass) {
    button.classList.add(modifierClass);
  }

  button.addEventListener("click", (event) => {
    event.stopPropagation();
    onClick();
  });

  return button;
}

function createExpandedArea(status, counts) {
  const expanded = document.createElement("div");
  expanded.className = "campaign-card__expanded";

  const grid = document.createElement("div");
  grid.className = "campaign-card__expanded-grid";

  const summary = document.createElement("div");
  const summaryTitle = document.createElement("div");
  const summaryText = document.createElement("p");

  summaryTitle.className = "campaign-card__section-title";
  summaryTitle.textContent = "Summary";

  summaryText.className = "campaign-card__summary-text";

  const messages = {
    [CONFIG.filter.draft]:
      "This campaign is saved as a draft. Add dates and assets when you are ready to launch.",
    [CONFIG.filter.upcoming]:
      "This campaign is scheduled and will become active once the start date is reached.",
    [CONFIG.filter.active]:
      "This campaign is currently active. Keep its assets aligned with your live messaging.",
    [CONFIG.filter.ended]:
      "This campaign has ended. You can renew it or duplicate it to reuse the structure.",
  };

  summaryText.textContent =
    messages[status.key] ||
    "Track this campaign’s goals, timeline, and assets in one place.";

  summary.append(summaryTitle, summaryText);

  const assets = document.createElement("div");
  const assetsTitle = document.createElement("div");
  const assetsList = document.createElement("ul");

  assetsTitle.className = "campaign-card__section-title";
  assetsTitle.textContent = "Assets overview";

  assetsList.className = "campaign-card__mini-list";

  [
    `Landing pages: ${counts.landingPages || "none yet"}`,
    `Newsletters: ${counts.newsletters || "none yet"}`,
    `Banners: ${counts.banners || "none yet"}`,
    "Open the campaign to manage assets.",
  ].forEach((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    assetsList.appendChild(item);
  });

  assets.append(assetsTitle, assetsList);
  grid.append(summary, assets);
  expanded.appendChild(grid);

  return expanded;
}

/**
 * Builds a campaign card with its details and actions.
 *
 * @param {object} campaign
 * @param {number} index
 * @returns {HTMLElement}
 */
function createCampaignCard(campaign, index) {
  const card = document.createElement("article");
  const status = computeCampaignStatus(campaign);
  const counts = getAssetCounts(campaign);

  card.className = "campaign-card";
  card.dataset.id = campaign.id;
  card.style.animationDelay = `${(CONFIG.cardAnimationDelayMs * index) / 1000}s`;

  if (state.expandedId === campaign.id) {
    card.classList.add("is-expanded");
  }

  const header = document.createElement("header");
  header.className = "campaign-card__header";

  const titleGroup = document.createElement("div");
  titleGroup.className = "campaign-card__title-group";

  const nameRow = document.createElement("div");
  nameRow.className = "campaign-card__name-row";

  const name = document.createElement("h3");
  name.className = "campaign-card__name";
  name.textContent = campaign.name || "Untitled campaign";

  const statusElement = document.createElement("span");
  statusElement.className = `campaign-card__status ${status.className}`;
  statusElement.textContent = status.label;

  nameRow.append(name, statusElement);
  titleGroup.appendChild(nameRow);

  const toggleButton = document.createElement("button");
  toggleButton.className = "campaign-card__toggle";
  toggleButton.type = "button";
  toggleButton.setAttribute("aria-label", "Toggle campaign details");
  toggleButton.append(createIcon("bx-chevron-down"));

  header.append(titleGroup, toggleButton);

  const dates = document.createElement("p");
  dates.className = "campaign-card__dates";
  dates.textContent = formatDateRange(
    campaign.startDate,
    campaign.endDate,
    status.key === CONFIG.filter.draft,
  );

  const description = document.createElement("p");
  description.className = "campaign-card__description";
  description.textContent = campaign.description || "No description yet.";

  const assets = document.createElement("div");
  assets.className = "campaign-card__assets";

  [
    `Landing pages: ${counts.landingPages}`,
    `Newsletters: ${counts.newsletters}`,
    `Banners: ${counts.banners}`,
  ].forEach((label) => {
    const pill = document.createElement("span");
    pill.className = "campaign-card__asset-pill";
    pill.textContent = label;
    assets.appendChild(pill);
  });

  const footer = document.createElement("footer");
  footer.className = "campaign-card__footer";

  const meta = document.createElement("p");
  meta.className = "campaign-card__meta";
  meta.textContent = formatUpdatedAt(campaign.updatedAt || campaign.createdAt);

  const actions = document.createElement("div");
  actions.className = "campaign-card__actions";

  actions.append(
    createIconButton(
      "bx-folder-open",
      "Open campaign",
      "campaign-card__btn--primary",
      () => openCampaign(campaign.id),
    ),
    createIconButton("bx-edit-alt", "Edit campaign", null, () =>
      openCampaignModal(CONFIG.intent.edit, campaign.id),
    ),
    createIconButton("bx-copy", "Duplicate campaign", null, () =>
      duplicateCampaign(campaign.id),
    ),
  );

  if (status.key === CONFIG.filter.ended) {
    actions.appendChild(
      createIconButton("bx-refresh", "Renew campaign", null, () =>
        renewCampaign(campaign),
      ),
    );
  }

  actions.appendChild(
    createIconButton(
      "bx-trash",
      "Delete campaign",
      "campaign-card__btn--danger",
      () => openDeleteModal(campaign),
    ),
  );

  footer.append(meta, actions);

  toggleButton.addEventListener("click", () => {
    state.expandedId = state.expandedId === campaign.id ? null : campaign.id;
    renderCampaignsList();
  });

  const cover = document.createElement("button");
  cover.type = "button";
  cover.className = "campaign-card__cover";
  cover.setAttribute("aria-label", `Open ${campaign.name}`);
  cover.append(createCampaignCover(campaign));
  cover.addEventListener("click", () => openCampaign(campaign.id));
  const progress = document.createElement("div");
  progress.className = "campaign-card__progress";
  const readiness = getCampaignReadiness(campaign);
  const text = document.createElement("span");
  text.textContent = `${readiness.completed} of 4 steps complete`;
  const bar = document.createElement("progress");
  bar.max = 4;
  bar.value = readiness.completed;
  bar.setAttribute("aria-label", "Campaign workflow completion");
  progress.append(text, bar);
  card.append(
    cover,
    header,
    dates,
    description,
    assets,
    progress,
    footer,
    createExpandedArea(status, counts),
  );

  return card;
}

// --- Rendering ---
function renderSubtitle(campaigns) {
  const subtitle = dom.campaignsSubtitle();

  if (!subtitle) return;

  const count = campaigns.length;
  const label = count === 1 ? "campaign" : "campaigns";

  subtitle.textContent = `Manage ${count} ${label} in your workspace. Group landing pages, newsletters, and banners under one strategy.`;
}

/**
 * Draws the campaigns that match the search and filter.
 */
function renderCampaignsList() {
  const grid = dom.campaignsGrid();
  const empty = dom.campaignsEmpty();
  const campaigns = appState.getCampaigns();
  const filteredCampaigns = getFilteredCampaigns(campaigns);

  if (!grid || !empty) return;

  renderSubtitle(campaigns);

  grid.innerHTML = "";

  if (!filteredCampaigns.length) {
    empty.hidden = false;
    empty.querySelector(".campaigns-empty__title").textContent =
      campaigns.length
        ? "No campaigns match this view"
        : "Your next campaign starts here";
    empty.querySelector(".campaigns-empty__text").textContent = campaigns.length
      ? "Try a different status or return to all campaigns."
      : "Create a campaign, add an asset, and bring your idea to life.";
    let reset = empty.querySelector("[data-clear-filter]");
    if (!reset) {
      reset = document.createElement("button");
      reset.type = "button";
      reset.className = "btn btn-secondary";
      reset.dataset.clearFilter = "";
      reset.textContent = "Show all campaigns";
      reset.addEventListener("click", () => {
        state.filter = "all";
        state.search = "";
        if (dom.campaignSearch()) dom.campaignSearch().value = "";
        updateActiveFilterButtons();
        renderCampaignsList();
      });
      empty.append(reset);
    }
    reset.hidden = !campaigns.length;
    return;
  }

  empty.hidden = true;

  filteredCampaigns.forEach((campaign, index) => {
    grid.appendChild(createCampaignCard(campaign, index));
  });
}

function updateActiveFilterButtons() {
  dom.filterButtons().forEach((button) => {
    const isActive = button.dataset.status === state.filter;

    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

// --- Events ---
function wireEvents() {
  dom.newCampaignButton()?.addEventListener("click", () => openCampaignModal());
  dom
    .campaignsEmptyCreate()
    ?.addEventListener("click", () => openCampaignModal());

  dom.campaignSearch()?.addEventListener("input", (event) => {
    state.search = event.target.value;
    renderCampaignsList();
  });

  dom.filterButtons().forEach((button) => {
    button.addEventListener("click", () => {
      state.filter = button.dataset.status || CONFIG.filter.all;
      updateActiveFilterButtons();
      renderCampaignsList();
    });
  });

  dom.campaignDraftCheckbox()?.addEventListener("change", (event) => {
    toggleDraftMode(event.target.checked);

    if (!event.target.checked) {
      setDefaultDates();
    }
  });

  dom.campaignForm()?.addEventListener("submit", submitCampaignForm);
  dom.campaignModalClose()?.addEventListener("click", closeCampaignModal);
  dom.campaignCancel()?.addEventListener("click", closeCampaignModal);

  dom.deleteModalClose()?.addEventListener("click", closeDeleteModal);
  dom.deleteCancel()?.addEventListener("click", closeDeleteModal);
  dom.deleteConfirm()?.addEventListener("click", confirmDeleteCampaign);

  dom.campaignModal()?.addEventListener("click", (event) => {
    if (event.target === dom.campaignModal()) {
      closeCampaignModal();
    }
  });

  dom.deleteModal()?.addEventListener("click", (event) => {
    if (event.target === dom.deleteModal()) {
      closeDeleteModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    if (!dom.campaignModal()?.hidden) {
      closeCampaignModal();
    }

    if (!dom.deleteModal()?.hidden) {
      closeDeleteModal();
    }
  });
}

// --- URL Intent ---
function applyUrlIntent() {
  const params = new URLSearchParams(window.location.search);

  if (params.get(CONFIG.urlCreateParam) === "1") {
    openCampaignModal(CONFIG.intent.create);
    window.history.replaceState({}, "", "./campaigns.html");
  }
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---
function initCampaignsPage() {
  const user = guardPage({ requireAuth: true });
  if (!user) return;
  updateActiveFilterButtons();
  wireEvents();
  renderCampaignsList();
  applyUrlIntent();
  initEffects();
  window.addEventListener("workspace:changed", () => {
    appState.refreshConnectedUser();
    renderCampaignsList();
    initEffects();
  });
}

// --- Bootstrap ---
runWhenDomReady(initCampaignsPage);
