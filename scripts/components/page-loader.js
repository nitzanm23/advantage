/**
 * AdVantage: opening loader.
 *
 * Shows the logo overlay while a page starts, then reveals the app and fires PAGE_LOADED_EVENT so
 * page scripts can start their animations.
 */

import { APP_CONSTANTS } from "../core/config.js";
import { getElement, runWhenDomReady } from "../utils/dom.js";

// --- Configuration ---

/**
 * Global lifecycle event dispatched after the application UI is fully revealed.
 *
 * @type {string}
 */
export const PAGE_LOADED_EVENT = "advantage:page-loaded";

// --- State ---

/**
 * Mutable page loader runtime state.
 *
 * @type {{
 *   isRevealed: boolean;
 * }}
 */
const state = {
  isRevealed: false,
};

// --- DOM Cache ---
const dom = Object.freeze({
  body: () => document.body,
  loaderOverlay: () => getElement("#page-loader-overlay"),
  appRoot: () => getElement("#app-root"),
});

// --- Lifecycle ---

/**
 * Dispatches the shared application page-ready lifecycle event.
 */
function dispatchPageLoadedEvent() {
  window.dispatchEvent(new CustomEvent(PAGE_LOADED_EVENT));
}

// --- Loader ---

/**
 * Reveals the application UI and synchronizes accessibility and lifecycle state.
 */
function revealPage() {
  if (state.isRevealed) return;

  const body = dom.body();
  const loaderOverlay = dom.loaderOverlay();
  const appRoot = dom.appRoot();

  body?.classList.remove("is-loading");
  body?.classList.add("is-loaded");
  body?.removeAttribute("aria-busy");

  loaderOverlay?.setAttribute("aria-hidden", "true");
  // The app is inert (hidden from screen readers and keyboard) while the loader shows.
  appRoot?.removeAttribute("inert");

  state.isRevealed = true;
  dispatchPageLoadedEvent();
}

// --- Init ---

/**
 * Initializes loader timing and safe application reveal behavior.
 */
function initPageLoader() {
  const body = dom.body();

  if (!body?.classList.contains("is-loading")) {
    revealPage();
    return;
  }

  window.setTimeout(revealPage, APP_CONSTANTS.LOADER_DELAY_MS);
}

// --- Bootstrap ---
runWhenDomReady(initPageLoader);
