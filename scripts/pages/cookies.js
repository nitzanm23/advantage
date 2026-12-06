/**
 * AdVantage: cookies page.
 *
 * Clears AdVantage's own saved data on request, leaving other sites on the same origin untouched.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { confirmAction } from "../components/ui.js";
import { initScrollReveal } from "../utils/animations.js";
import { ROUTES } from "../core/config.js";
import { clearAppStorage } from "../core/storage.js";
import { getElement, runWhenDomReady } from "../utils/dom.js";

// --- Configuration ---
/**
 * Runtime configuration for cookies page interactions and confirmation messaging.
 *
 * @type {Readonly<{
 *   selectors: Readonly<{
 *     fadeSections: string;
 *   }>;
 *   messages: Readonly<{
 *     clearDataConfirmation: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  selectors: Object.freeze({
    fadeSections: ".fade-section",
  }),
  messages: Object.freeze({
    clearDataConfirmation:
      "Are you sure? This will log you out and reset the AdVantage demo environment.",
  }),
});

// --- DOM Cache ---
const dom = Object.freeze({
  clearDataBtn: () => getElement("#clear-data-btn"),
});

// --- Data Management ---
/**
 * Clears local demo storage data and redirects the user to the homepage.
 */
function clearLocalDemoData() {
  clearAppStorage();

  window.location.href = ROUTES.HOME;
}

async function handleClearDataClick() {
  const confirmed = await confirmAction({
    title: "Reset the demo?",
    message: CONFIG.messages.clearDataConfirmation,
    confirmText: "Clear my data",
  });

  if (!confirmed) return;

  clearLocalDemoData();
}

// --- Events ---
function wireEvents() {
  dom.clearDataBtn()?.addEventListener("click", handleClearDataClick);
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---
function initCookiesPage() {
  wireEvents();
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initCookiesPage);
