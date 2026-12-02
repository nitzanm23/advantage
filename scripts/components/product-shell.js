/**
 * AdVantage: workspace shell.
 *
 * Shared additions for every page: a skip link, accessible dialogs, the workspace breadcrumb, the
 * campaign workflow guide, the dashboard "continue" card, and a warning when another tab changes
 * the saved workspace.
 */

import { appState } from "../core/app-state.js";
import { STORAGE_KEYS } from "../core/config.js";
import { element, enhanceDialogs, notify } from "./ui.js";
import { getCampaignReadiness } from "../features/campaign-progress.js";
import { downloadCampaign } from "../features/workspace-tools.js";
import { runWhenDomReady } from "../utils/dom.js";

// --- Campaign workflow guide ---
/** The plan, build, review, and export steps of a campaign, with the next step highlighted. */
function campaignGuide(campaign) {
  const readiness = getCampaignReadiness(campaign);
  const section = element("section", "campaign-journey");
  section.id = "campaign-journey";
  section.setAttribute("aria-label", "Campaign workflow");
  const heading = element("div", "campaign-journey__heading");
  const title = element("div");
  title.append(
    element("p", "product-eyebrow", "CAMPAIGN WORKFLOW"),
    element(
      "h2",
      "",
      readiness.next
        ? "Your next step, made clear."
        : "Your campaign is ready to go.",
    ),
  );
  const count = element(
    "span",
    "product-count",
    `${readiness.completed} of 4 complete`,
  );
  heading.append(title, count);
  const list = element("ol", "campaign-journey__steps");
  for (const step of readiness.steps) {
    const item = element(
      "li",
      `journey-step${step.complete ? " is-complete" : ""}${readiness.next?.key === step.key ? " is-current" : ""}`,
    );
    const icon = element(
      "span",
      "journey-step__mark",
      step.complete ? "✓" : "",
    );
    icon.setAttribute("aria-hidden", "true");
    const text = element("div");
    text.append(
      element("strong", "", step.title),
      element("span", "", step.detail),
    );
    item.append(icon, text);
    if (readiness.next?.key === step.key)
      item.setAttribute("aria-current", "step");
    list.append(item);
  }
  const footer = element("div", "campaign-journey__footer");
  const text =
    readiness.next?.key === "build"
      ? "Start with one asset. Add more as your campaign grows."
      : readiness.next?.key === "review"
        ? "Open your drafts, refine the content, and choose “Save & mark ready”."
        : readiness.next?.key === "export"
          ? "Everything is reviewed. Take your campaign content with you."
          : "Make another change whenever you need. Export again to update your downloaded copy.";
  footer.append(element("p", "", text));
  const action = element(
    "button",
    "btn btn-primary",
    readiness.next?.key === "build"
      ? "Add your first asset"
      : readiness.next?.key === "review"
        ? "Review campaign assets"
        : "Download campaign HTML",
  );
  action.type = "button";
  action.addEventListener("click", () => {
    if (readiness.next?.key === "build")
      document.querySelector("[data-create-asset]")?.click();
    else if (readiness.next?.key === "review")
      document.querySelector(".campaign-assets-grid")?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    else {
      try {
        downloadCampaign(campaign.id);
      } catch (error) {
        notify(error.message, { error: true });
      }
    }
  });
  footer.append(action);
  section.append(heading, list, footer);
  return section;
}

/** Shows or updates the guide on the campaign page. */
function refreshGuide() {
  const id = new URLSearchParams(location.search).get("id");
  if (!id || !document.querySelector(".campaign-page")) return;
  const campaign = appState.getCampaignById(id);
  if (!campaign) return;
  const old = document.getElementById("campaign-journey");
  const guide = campaignGuide(campaign);
  if (old) old.replaceWith(guide);
  else document.querySelector(".campaign-hero")?.after(guide);
}

// --- Dashboard ---
/**
 * Fills the dashboard's "Pick up where you left off" card with the most recently edited campaign.
 */
function refreshDashboard() {
  const aside = document.querySelector(".dashboard-highlight");
  if (!aside) return;
  const campaign = [...appState.getCampaigns()].sort(
    (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  )[0];
  if (!campaign) return;
  const readiness = getCampaignReadiness(campaign);
  aside.replaceChildren();
  const label = element("p", "product-eyebrow", "PICK UP WHERE YOU LEFT OFF");
  label.style.color = "#a6dec8";
  const heading = element("h2", "dashboard-highlight__title", campaign.name);
  heading.id = "dashboard-highlight-title";
  const copy = element(
    "p",
    "continue-copy",
    readiness.next
      ? readiness.next.detail
      : "Your latest export is up to date. Keep creating whenever inspiration strikes.",
  );
  const progress = document.createElement("progress");
  progress.max = 4;
  progress.value = readiness.completed;
  progress.setAttribute("aria-label", "Campaign workflow completion");
  const count = element(
    "p",
    "continue-count",
    `${readiness.assets.length} assets · ${readiness.completed} of 4 steps complete`,
  );
  const link = element("a", "btn btn-primary", "Continue campaign");
  link.href = `./campaign.html?id=${encodeURIComponent(campaign.id)}`;
  aside.append(label, heading, copy, progress, count, link);
}

// --- Setup ---
/** Adds the shared workspace features to the page once the DOM is ready. */
function init() {
  const main = document.querySelector("main");
  if (!main) return;
  main.id ||= "main-content";
  main.tabIndex = -1;
  const skip = element("a", "skip-link", "Skip to content");
  skip.href = `#${main.id}`;
  document.body.prepend(skip);
  enhanceDialogs();
  const workspace = main.matches(
    ".dashboard-page,.campaigns-page,.campaign-page,.editor-page",
  );
  if (workspace) {
    const content = main.querySelector(":scope > .content") || main;
    const nav = element("nav", "workspace-breadcrumb");
    nav.setAttribute("aria-label", "Breadcrumb");
    const home = element("a", "", "Workspace");
    home.href = "./dashboard.html";
    nav.append(home);
    if (!main.classList.contains("dashboard-page")) {
      const link = element("a", "", "Campaigns");
      link.href = "./campaigns.html";
      nav.append(element("span", "", "/"), link);
    }
    if (main.classList.contains("editor-page")) {
      const id = new URLSearchParams(location.search).get("campaignId");
      const link = element("a", "", "Campaign");
      link.href = `./campaign.html?id=${encodeURIComponent(id || "")}`;
      nav.append(element("span", "", "/"), link);
    }
    const current = element(
      "span",
      "",
      main.classList.contains("editor-page")
        ? location.pathname.endsWith("-preview.html")
          ? "Preview"
          : "Editor"
        : main.classList.contains("campaign-page")
          ? "Campaign overview"
          : main.classList.contains("campaigns-page")
            ? "All campaigns"
            : "Overview",
    );
    current.setAttribute("aria-current", "page");
    nav.append(element("span", "", "/"), current);
    content.prepend(nav);
  }
  refreshGuide();
  refreshDashboard();
  window.addEventListener("workspace:changed", () => {
    appState.refreshConnectedUser();
    refreshGuide();
    queueMicrotask(refreshDashboard);
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEYS.USERS && event.key !== STORAGE_KEYS.SESSION)
      return;
    notify(
      "This workspace changed in another tab. Save a backup of your work before reloading to see the latest version.",
      { error: true },
    );
  });
}
runWhenDomReady(init);
