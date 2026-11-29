/**
 * AdVantage: dashboard.
 *
 * The signed-in home: greeting and clock, campaign and asset counts, recent campaigns, and quick
 * actions to create a campaign or an asset.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { initScrollReveal } from "../utils/animations.js";
import { guardPage } from "../core/auth-guard.js";
import { ROUTES } from "../core/config.js";
import { getElement, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";
import { createIcon } from "../utils/icons.js";

// --- Configuration ---

/**
 * Runtime configuration for dashboard rendering, campaign aggregation, quick-create flows, and UI behavior.
 *
 * @type {Readonly<{
 *   recentCampaignsLimit: number;
 *   clockUpdateIntervalMs: number;
 *   assetTypes: Readonly<{
 *     landing: string;
 *     newsletter: string;
 *     banner: string;
 *   }>;
 *   dateOptions: Intl.DateTimeFormatOptions;
 *   selectors: Readonly<{
 *     fadeSections: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  recentCampaignsLimit: 5,
  clockUpdateIntervalMs: 60 * 1000,
  assetTypes: Object.freeze({
    landing: "landing",
    newsletter: "newsletter",
    banner: "banner",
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

/**
 * Human-readable asset labels used across dashboard quick-create flows.
 *
 * @type {Readonly<Record<string, string>>}
 */
const ASSET_LABELS = Object.freeze({
  [CONFIG.assetTypes.landing]: "landing page",
  [CONFIG.assetTypes.newsletter]: "newsletter",
  [CONFIG.assetTypes.banner]: "banner",
});

// --- State ---

/**
 * Mutable runtime state for dashboard quick-create interactions and live clock updates.
 *
 * @type {{
 *   quickCreateType: string | null;
 *   clockTimerId: number | null;
 *   lastFocusedElement: Element | null;
 * }}
 */
const state = {
  quickCreateType: null,
  clockTimerId: null,
  lastFocusedElement: null,
};

/**
 * Computed campaign lifecycle status metadata.
 *
 * @typedef {Object} CampaignStatus
 * @property {string} key
 * @property {string} label
 * @property {string} className
 */

/**
 * Aggregated dashboard campaign and asset statistics.
 *
 * @typedef {Object} DashboardStats
 * @property {number} totalCampaigns
 * @property {number} active
 * @property {number} upcoming
 * @property {number} ended
 * @property {number} draft
 * @property {number} landingPages
 * @property {number} newsletters
 * @property {number} banners
 * @property {number} totalAssets
 */

// --- DOM Cache ---
const dom = Object.freeze({
  statTotalCampaigns: () => getElement("#stat-total-campaigns"),
  statActiveCampaigns: () => getElement("#stat-active-campaigns"),
  statEndedCampaigns: () => getElement("#stat-ended-campaigns"),
  statTotalAssets: () => getElement("#stat-total-assets"),
  statLandingCount: () => getElement("#stat-landing-count"),
  statNewsletterCount: () => getElement("#stat-newsletter-count"),
  statBannerCount: () => getElement("#stat-banner-count"),

  recentList: () => getElement("#dashboard-recent-list"),
  recentEmpty: () => getElement("#dashboard-recent-empty"),
  highlightBody: () => getElement("#dashboard-highlight-body"),

  greetingMain: () => getElement("#dashboard-greeting-main"),
  username: () => getElement("#dashboard-username"),
  greetingEyebrow: () => getElement("#dashboard-greeting-eyebrow"),
  time: () => getElement("#dashboard-time"),

  createCampaignButton: () => getElement("#dashboard-create-campaign"),
  viewCampaignsButton: () => getElement("#dashboard-view-campaigns"),
  emptyCreateButton: () => getElement("#dashboard-empty-create"),

  newLandingButton: () => getElement("#qa-new-landing"),
  newNewsletterButton: () => getElement("#qa-new-newsletter"),
  newBannerButton: () => getElement("#qa-new-banner"),

  quickCreateModal: () => getElement("#quick-create-modal"),
  quickCreateTitle: () => getElement("#quick-create-title"),
  quickCreateDescription: () => getElement("#quick-create-description"),
  quickCreateCampaign: () => getElement("#quick-create-campaign"),
  quickCreateForm: () => getElement("#quick-create-form"),
  quickCreateClose: () => getElement("#quick-create-close"),
  quickCreateCancel: () => getElement("#quick-create-cancel"),
});

// --- Navigation Helpers ---
function goToCampaignsCreate() {
  window.location.href = `${ROUTES.CAMPAIGNS}?new=1`;
}

function goToCampaigns() {
  window.location.href = ROUTES.CAMPAIGNS;
}

function goToCampaign(campaignId) {
  window.location.href = `./campaign.html?id=${encodeURIComponent(campaignId)}`;
}

function goToAssetCreation(campaignId, type) {
  window.location.href = `./campaign.html?id=${encodeURIComponent(campaignId)}&autoCreate=${encodeURIComponent(type)}`;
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

function formatUpdatedAt(value) {
  const date = parseDate(value);

  if (!date) return "Updated: -";

  return `Updated: ${date.toLocaleDateString(undefined, CONFIG.dateOptions)}`;
}

// --- Campaign Helpers ---

/**
 * Computes the current lifecycle state of a campaign from draft and date metadata.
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
      className: "dashboard-status-pill--draft",
    };
  }

  const start = parseDate(campaign.startDate);
  const end = parseDate(campaign.endDate);

  if (!start || !end || end < start) {
    return { key: "unknown", label: "-", className: "" };
  }

  const now = new Date();

  now.setSeconds(0, 0);
  start.setSeconds(0, 0);
  end.setSeconds(0, 0);

  if (now < start) {
    return {
      key: "upcoming",
      label: "Upcoming",
      className: "dashboard-status-pill--upcoming",
    };
  }

  if (now > end) {
    return {
      key: "ended",
      label: "Ended",
      className: "dashboard-status-pill--ended",
    };
  }

  return {
    key: "active",
    label: "Active",
    className: "dashboard-status-pill--active",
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
 * Aggregates dashboard statistics from campaign collections and asset counts.
 *
 * @param {object[]} campaigns
 * @returns {DashboardStats}
 */
function computeStats(campaigns) {
  return campaigns.reduce(
    (stats, campaign) => {
      const status = computeCampaignStatus(campaign);
      const counts = getAssetCounts(campaign);

      stats.totalCampaigns += 1;
      stats[status.key] = (stats[status.key] || 0) + 1;

      stats.landingPages += counts.landingPages;
      stats.newsletters += counts.newsletters;
      stats.banners += counts.banners;
      stats.totalAssets +=
        counts.landingPages + counts.newsletters + counts.banners;

      return stats;
    },
    {
      totalCampaigns: 0,
      active: 0,
      upcoming: 0,
      ended: 0,
      draft: 0,
      landingPages: 0,
      newsletters: 0,
      banners: 0,
      totalAssets: 0,
    },
  );
}

/**
 * Selects the highest-priority dashboard campaign highlight from upcoming or active campaigns.
 *
 * @param {object[]} campaigns
 * @returns {object | null}
 */
function findHighlightedCampaign(campaigns) {
  const upcoming = [];
  const active = [];

  campaigns.forEach((campaign) => {
    const status = computeCampaignStatus(campaign);

    if (status.key === "upcoming") {
      upcoming.push(campaign);
    }

    if (status.key === "active") {
      active.push(campaign);
    }
  });

  if (upcoming.length) {
    return upcoming.sort(
      (a, b) => parseDate(a.startDate) - parseDate(b.startDate),
    )[0];
  }

  if (active.length) {
    return active.sort(
      (a, b) =>
        parseDate(b.updatedAt || b.createdAt) -
        parseDate(a.updatedAt || a.createdAt),
    )[0];
  }

  return null;
}

// --- Element Builders ---
function createStatusPill(status) {
  const pill = document.createElement("span");

  pill.className = `dashboard-status-pill ${status.className}`;
  pill.textContent = status.label;

  return pill;
}

function createRecentHeaderRow() {
  const row = document.createElement("div");
  row.className = "dashboard-table__row dashboard-table__head";

  ["Campaign", "Status", "Dates", ""].forEach((text) => {
    const cell = document.createElement("div");
    cell.textContent = text;
    row.appendChild(cell);
  });

  return row;
}

/**
 * Creates a rendered dashboard table row for a recent campaign entry.
 *
 * @param {object} campaign
 * @returns {HTMLElement}
 */
function createRecentCampaignRow(campaign) {
  const row = document.createElement("div");
  row.className = "dashboard-table__row";

  const status = computeCampaignStatus(campaign);

  const nameCell = document.createElement("div");

  const name = document.createElement("div");
  name.className = "dashboard-table__name";
  name.textContent = campaign.name || "Untitled campaign";

  const description = document.createElement("div");
  description.className = "dashboard-table__description";
  description.textContent =
    campaign.description || formatUpdatedAt(campaign.updatedAt);

  nameCell.append(name, description);

  const statusCell = document.createElement("div");
  statusCell.appendChild(createStatusPill(status));

  const datesCell = document.createElement("div");
  datesCell.className = "dashboard-table__dates";
  datesCell.textContent = formatDateRange(
    campaign.startDate,
    campaign.endDate,
    status.key === "draft",
  );

  const actionCell = document.createElement("div");
  const openButton = document.createElement("button");

  openButton.className =
    "btn btn-secondary dark-btn-secondary btn-small dashboard-table__button dashboard-table__btn--primary";
  openButton.type = "button";
  openButton.title = "Open campaign";
  openButton.setAttribute("aria-label", `Open ${campaign.name || "campaign"}`);
  openButton.append(createIcon("bx-folder-open"));
  openButton.addEventListener("click", () => goToCampaign(campaign.id));

  actionCell.appendChild(openButton);
  row.append(nameCell, statusCell, datesCell, actionCell);

  return row;
}

function renderStats(campaigns) {
  const stats = computeStats(campaigns);

  dom.statTotalCampaigns().textContent = String(stats.totalCampaigns);
  dom.statActiveCampaigns().textContent = String(stats.active);
  dom.statEndedCampaigns().textContent = String(stats.ended);
  dom.statTotalAssets().textContent = String(stats.totalAssets);
  dom.statLandingCount().textContent = String(stats.landingPages);
  dom.statNewsletterCount().textContent = String(stats.newsletters);
  dom.statBannerCount().textContent = String(stats.banners);
}

function renderRecentCampaigns(campaigns) {
  const list = dom.recentList();
  const empty = dom.recentEmpty();

  if (!list || !empty) return;

  list.innerHTML = "";

  if (!campaigns.length) {
    empty.hidden = false;
    return;
  }

  empty.hidden = true;
  list.appendChild(createRecentHeaderRow());

  [...campaigns]
    .sort(
      (a, b) =>
        parseDate(b.updatedAt || b.createdAt) -
        parseDate(a.updatedAt || a.createdAt),
    )
    .slice(0, CONFIG.recentCampaignsLimit)
    .forEach((campaign) => {
      list.appendChild(createRecentCampaignRow(campaign));
    });
}

function renderHighlight(campaigns) {
  const body = dom.highlightBody();
  if (!body) return;

  const campaign = findHighlightedCampaign(campaigns);

  body.innerHTML = "";

  if (!campaign) {
    const empty = document.createElement("p");
    empty.className = "dashboard-highlight__empty";
    empty.textContent =
      "No upcoming or active campaigns yet. Create one to see it here.";
    body.appendChild(empty);
    return;
  }

  const status = computeCampaignStatus(campaign);
  const counts = getAssetCounts(campaign);

  const name = document.createElement("h3");
  name.className = "dashboard-highlight__campaign-name";
  name.textContent = campaign.name || "Untitled campaign";

  const chips = document.createElement("div");
  chips.className = "dashboard-highlight__chips";
  chips.appendChild(createStatusPill(status));

  const dates = document.createElement("p");
  dates.className = "dashboard-highlight__dates";
  dates.textContent = formatDateRange(
    campaign.startDate,
    campaign.endDate,
    status.key === "draft",
  );

  const meta = document.createElement("p");
  meta.className = "dashboard-highlight__meta";
  meta.textContent = `Assets: ${counts.landingPages} landings · ${counts.newsletters} newsletters · ${counts.banners} banners`;

  const button = document.createElement("button");
  button.className = "btn btn-primary btn-small dashboard-highlight__button";
  button.type = "button";
  button.textContent = "Go to campaign";
  button.addEventListener("click", () => goToCampaign(campaign.id));

  body.append(name, chips, dates, meta, button);
}

// --- Greeting & Clock ---

/**
 * Resolves a contextual greeting message from the current hour.
 *
 * @param {Date} [date]
 * @returns {string}
 */
function computeGreeting(date = new Date()) {
  const hour = date.getHours();

  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";

  return "Good evening";
}

function renderGreeting(user) {
  const now = new Date();

  dom.greetingMain().textContent = computeGreeting(now);
  dom.username().textContent = user?.username || "Marketer";
  dom.greetingEyebrow().textContent = "Welcome to your workspace";
}

function renderClock() {
  const time = dom.time();
  if (!time) return;

  const now = new Date();
  time.textContent = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  time.dateTime = now.toISOString();
}

function startClock() {
  renderClock();

  if (state.clockTimerId) {
    window.clearInterval(state.clockTimerId);
  }

  state.clockTimerId = window.setInterval(
    renderClock,
    CONFIG.clockUpdateIntervalMs,
  );
}

// --- Quick Create Modal ---

/**
 * Opens the quick-create asset modal and populates campaign selection options.
 *
 * @param {string} type
 * @param {object[]} campaigns
 */
function openQuickCreateModal(type, campaigns) {
  const modal = dom.quickCreateModal();
  const title = dom.quickCreateTitle();
  const description = dom.quickCreateDescription();
  const select = dom.quickCreateCampaign();

  if (!modal || !title || !description || !select) return;

  const label = ASSET_LABELS[type] || "asset";

  state.quickCreateType = type;
  state.lastFocusedElement = document.activeElement;

  title.textContent = `Create new ${label}`;
  description.textContent = `Select the campaign this new ${label} should belong to.`;

  select.innerHTML = "";

  campaigns.forEach((campaign) => {
    const option = document.createElement("option");
    option.value = campaign.id;
    option.textContent = campaign.name || "Untitled campaign";
    select.appendChild(option);
  });

  modal.hidden = false;
  select.focus();
}

function closeQuickCreateModal() {
  const modal = dom.quickCreateModal();

  if (modal) modal.hidden = true;

  state.quickCreateType = null;

  if (state.lastFocusedElement instanceof HTMLElement) {
    state.lastFocusedElement.focus();
  }

  state.lastFocusedElement = null;
}

function confirmQuickCreate(event) {
  event.preventDefault();

  const select = dom.quickCreateCampaign();
  const type = state.quickCreateType;
  const campaignId = select?.value;

  if (!type || !campaignId) {
    closeQuickCreateModal();
    return;
  }

  goToAssetCreation(campaignId, type);
}

/**
 * Resolves the appropriate quick-create flow based on available campaign count.
 *
 * @param {string} type
 * @param {object[]} campaigns
 */
function handleQuickCreate(type, campaigns) {
  if (!campaigns.length) {
    goToCampaignsCreate();
    return;
  }

  if (campaigns.length === 1) {
    goToAssetCreation(campaigns[0].id, type);
    return;
  }

  openQuickCreateModal(type, campaigns);
}

// --- Events ---
function wireEvents() {
  dom.createCampaignButton()?.addEventListener("click", goToCampaignsCreate);
  dom.emptyCreateButton()?.addEventListener("click", goToCampaignsCreate);
  dom.viewCampaignsButton()?.addEventListener("click", goToCampaigns);

  dom.newLandingButton()?.addEventListener("click", () => {
    handleQuickCreate(CONFIG.assetTypes.landing, appState.getCampaigns());
  });

  dom.newNewsletterButton()?.addEventListener("click", () => {
    handleQuickCreate(CONFIG.assetTypes.newsletter, appState.getCampaigns());
  });

  dom.newBannerButton()?.addEventListener("click", () => {
    handleQuickCreate(CONFIG.assetTypes.banner, appState.getCampaigns());
  });

  dom.quickCreateClose()?.addEventListener("click", closeQuickCreateModal);
  dom.quickCreateCancel()?.addEventListener("click", closeQuickCreateModal);
  dom.quickCreateForm()?.addEventListener("submit", confirmQuickCreate);

  dom.quickCreateModal()?.addEventListener("click", (event) => {
    if (event.target === dom.quickCreateModal()) {
      closeQuickCreateModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !dom.quickCreateModal()?.hidden) {
      closeQuickCreateModal();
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
function initDashboardPage() {
  const user = guardPage({ requireAuth: true });
  if (!user) return;

  const campaigns = appState.getCampaigns();
  renderGreeting(user);
  startClock();
  renderStats(campaigns);
  renderRecentCampaigns(campaigns);
  renderHighlight(campaigns);
  wireEvents();
  initEffects();
  window.addEventListener("workspace:changed", () => {
    appState.refreshConnectedUser();
    const latest = appState.getCampaigns();
    renderStats(latest);
    renderRecentCampaigns(latest);
    renderHighlight(latest);
  });
}

// --- Bootstrap ---
runWhenDomReady(initDashboardPage);
