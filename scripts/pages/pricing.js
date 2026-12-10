/**
 * AdVantage: pricing page.
 *
 * Sends the plan buttons to the workspace or the login page, and reveals sections on scroll.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { initScrollReveal } from "../utils/animations.js";
import { ROUTES } from "../core/config.js";
import { getElement, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";

// --- Configuration ---
/**
 * Selectors and text on the pricing page.
 *
 * @type {Readonly<{
 *   selectors: Readonly<{
 *     fadeSections: string;
 *   }>;
 *   text: Readonly<{
 *     guestCta: string;
 *     authenticatedCta: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  selectors: Object.freeze({
    fadeSections: ".fade-section",
  }),
  text: Object.freeze({
    guestCta: "Get started",
    authenticatedCta: "Open dashboard",
  }),
});

// --- State ---
/**
 * The signed-in user.
 *
 * @type {{
 *   user: object | null;
 * }}
 */
const state = {
  user: null,
};

// --- DOM Cache ---
const dom = Object.freeze({
  pricingPrimaryCta: () => getElement("[data-pricing-primary-cta]"),
});

// --- User Context ---
/**
 * The signed-in user, or null (also when the saved data cannot be read).
 *
 * @returns {object | null}
 */
function resolveAuthenticatedUser() {
  try {
    appState.init();

    if (!appState.isLoggedIn || !appState.connectedUser) {
      return null;
    }

    return appState.connectedUser;
  } catch (error) {
    console.error("Failed to resolve authenticated user.", error);
    return null;
  }
}

/**
 * Points the main button at the dashboard when signed in, or at sign-up when signed out.
 */
function renderPrimaryCta() {
  const cta = dom.pricingPrimaryCta();

  if (!cta) return;

  if (state.user) {
    cta.textContent = CONFIG.text.authenticatedCta;
    cta.href = ROUTES.DASHBOARD;
    return;
  }

  cta.textContent = CONFIG.text.guestCta;
  cta.href = "./login.html?mode=signup";
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---
/**
 * Initializes the plan buttons and the scroll reveal.
 */
function initPricingPage() {
  state.user = resolveAuthenticatedUser();
  renderPrimaryCta();
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initPricingPage);
