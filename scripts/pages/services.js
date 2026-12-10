/**
 * AdVantage: services page.
 *
 * Shows a welcome line for signed-in users, sends the calls to action to the right page, and
 * reveals sections on scroll.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { initScrollReveal } from "../utils/animations.js";
import { ROUTES } from "../core/config.js";
import { getElement, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";

// --- Configuration ---
/**
 * Selectors and text on the services page.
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
  servicesUserLine: () => getElement("#services-user-line"),
  servicesPrimaryCta: () => getElement("[data-services-primary-cta]"),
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
 * Shows the welcome line for a signed-in user.
 */
function renderUserPersonalization() {
  const userLine = dom.servicesUserLine();

  if (!userLine) return;

  if (!state.user) {
    userLine.textContent = "";
    return;
  }

  const name = document.createElement("strong");
  name.textContent = state.user.username;
  userLine.replaceChildren(
    "Welcome back, ",
    name,
    ". Explore what you can build with AdVantage.",
  );
}

/**
 * Points the main button at the dashboard when signed in, or at sign-up when signed out.
 */
function renderPrimaryCta() {
  const cta = dom.servicesPrimaryCta();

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
 * Initializes the welcome line, the calls to action, and the scroll reveal.
 */
function initServicesPage() {
  state.user = resolveAuthenticatedUser();
  renderUserPersonalization();
  renderPrimaryCta();
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initServicesPage);
