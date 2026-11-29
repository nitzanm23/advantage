/**
 * AdVantage: shared footer.
 *
 * Loads components/footer.html into every page, keeps the copyright year current, sends the logo to
 * the home page or the dashboard, and hides workspace links from signed-out visitors.
 */

import { getElement, getElements, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";

// --- Configuration ---

/**
 * Runtime configuration for shared footer loading, routing behavior, and protected navigation.
 *
 * @type {Readonly<{
 *   templateUrl: URL;
 *   footerSelector: string;
 *   yearSelector: string;
 *   logoLinkSelector: string;
 *   authRequiredLinkSelector: string;
 *   authenticatedLogoRedirect: string;
 *   unauthenticatedLogoRedirect: string;
 *   loginPageUrl: string;
 *   fetchOptions: Readonly<RequestInit>;
 * }>}
 */
const CONFIG = Object.freeze({
  templateUrl: new URL("../../components/footer.html", import.meta.url),
  footerSelector: "#footer",
  yearSelector: "#current-year",
  logoLinkSelector: ".footer__logo-link",
  authRequiredLinkSelector: '.footer__link[data-requires-auth="true"]',
  authenticatedLogoRedirect: "./dashboard.html",
  unauthenticatedLogoRedirect: "./index.html",
  loginPageUrl: "./login.html",
  fetchOptions: Object.freeze({ cache: "no-store" }),
});

// --- DOM Cache ---
const dom = Object.freeze({
  footerHost: () => getElement(CONFIG.footerSelector),
  currentYear: () => getElement(CONFIG.yearSelector),
  logoLink: () => getElement(CONFIG.logoLinkSelector),
  authRequiredLinks: () => getElements(CONFIG.authRequiredLinkSelector),
});

// --- Template Loading ---

/**
 * Fetches the shared footer HTML template from the component directory.
 *
 * @returns {Promise<string>}
 * @throws {Error}
 */
async function fetchFooterTemplate() {
  const response = await fetch(CONFIG.templateUrl, CONFIG.fetchOptions);

  if (!response.ok) {
    throw new Error(`Failed to load footer template: HTTP ${response.status}`);
  }

  return response.text();
}

/**
 * Injects the shared footer template into the configured footer host element.
 *
 * @param {string} html
 */
function insertFooterHTML(html) {
  const footerHost = dom.footerHost();

  if (!footerHost) return;

  footerHost.innerHTML = html;
}

// --- Footer State ---
function setCurrentYear() {
  const currentYear = dom.currentYear();

  if (!currentYear) return;

  currentYear.textContent = String(new Date().getFullYear());
}

function setLogoNavigation(isLoggedIn) {
  const logoLink = dom.logoLink();

  if (!logoLink) return;

  logoLink.href = isLoggedIn
    ? CONFIG.authenticatedLogoRedirect
    : CONFIG.unauthenticatedLogoRedirect;
}

/**
 * Prevents unauthenticated access to protected footer links.
 *
 * @param {boolean} isLoggedIn
 */
function guardProtectedLinks(isLoggedIn) {
  dom.authRequiredLinks().forEach((link) => {
    link.addEventListener("click", (event) => {
      if (isLoggedIn) return;

      event.preventDefault();
      window.location.href = CONFIG.loginPageUrl;
    });
  });
}

// --- Init ---

/**
 * Loads and initializes the shared footer component lifecycle.
 *
 * @returns {Promise<void>}
 */
async function initFooter() {
  const footerHost = dom.footerHost();

  if (!footerHost) return;

  try {
    appState.init();

    const html = await fetchFooterTemplate();
    insertFooterHTML(html);

    const isLoggedIn = appState.isLoggedIn;

    setCurrentYear();
    setLogoNavigation(isLoggedIn);
    guardProtectedLinks(isLoggedIn);
  } catch (error) {
    console.error(error);
  }
}

// --- Bootstrap ---
runWhenDomReady(initFooter);
