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
 * Fired on window once the loader is gone and the page can start its animations.
 *
 * @type {string}
 */
export const PAGE_LOADED_EVENT = "advantage:page-loaded";

// --- State ---
/**
 * Whether the page has been revealed.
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
 * Fires PAGE_LOADED_EVENT.
 */
function dispatchPageLoadedEvent() {
  window.dispatchEvent(new CustomEvent(PAGE_LOADED_EVENT));
}

// --- Loader ---
/**
 * Hides the loader and makes the page usable again (removes inert and aria-busy). Runs only once.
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
 * Reveals the page after the loader delay, or at once when the page has no loader.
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
