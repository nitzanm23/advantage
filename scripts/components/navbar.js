/**
 * AdVantage: shared navbar.
 *
 * Loads components/navbar.html into every page and handles the signed-in and signed-out links, the
 * mobile menu, the active link, the scrolled state, the theme toggle, and logout.
 */

import { getElement, getElements, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";
import { initThemeToggle } from "../core/theme.js";

// --- Configuration ---

/**
 * Runtime configuration for shared navbar loading, authentication-aware navigation,
 * mobile menu behavior, routing, and scroll-state management.
 *
 * @type {Readonly<{
 *   templateUrl: URL;
 *   navbarSelector: string;
 *   scrollThresholdPx: number;
 *   authenticatedLogoRedirect: string;
 *   unauthenticatedLogoRedirect: string;
 *   loginPageUrl: string;
 *   logoutRedirect: string;
 *   fetchOptions: Readonly<RequestInit>;
 * }>}
 */
const CONFIG = Object.freeze({
  templateUrl: new URL("../../components/navbar.html", import.meta.url),
  navbarSelector: "#navbar",
  scrollThresholdPx: 50,
  authenticatedLogoRedirect: "./dashboard.html",
  unauthenticatedLogoRedirect: "./index.html",
  loginPageUrl: "./login.html",
  logoutRedirect: "./index.html",
  fetchOptions: Object.freeze({ cache: "no-store" }),
});

/**
 * Shared navbar DOM selector contracts.
 *
 * @type {Readonly<Record<string, string>>}
 */
const SELECTORS = Object.freeze({
  menuToggle: "#menu-icon",
  navLinks: "#nav-links",
  logoutButton: "#logout-btn",
  logoLink: "#navbar-logo-link",
  visibilityItems: "[data-visible]",
  authRequiredLinks: 'a[data-requires-auth="true"]',
  navLinksWithData: "a[data-nav]",
});

/**
 * Authentication visibility rendering modes for navbar elements.
 *
 * @type {Readonly<{
 *   auth: string;
 *   guest: string;
 * }>}
 */
const VISIBILITY_MODES = Object.freeze({
  auth: "auth",
  guest: "guest",
});

// --- DOM Cache ---
const dom = Object.freeze({
  navbarHost: () => getElement(CONFIG.navbarSelector),
  menuToggle: () => getElement(SELECTORS.menuToggle),
  navLinks: () => getElement(SELECTORS.navLinks),
  logoutButton: () => getElement(SELECTORS.logoutButton),
  logoLink: () => getElement(SELECTORS.logoLink),
  visibilityItems: () => getElements(SELECTORS.visibilityItems),
  authRequiredLinks: () => getElements(SELECTORS.authRequiredLinks),
  navLinksWithData: () => getElements(SELECTORS.navLinksWithData),
});

// --- Template Loading ---

/**
 * Fetches the shared navbar HTML template from the component directory.
 *
 * @returns {Promise<string>}
 * @throws {Error}
 */
async function fetchNavbarTemplate() {
  const response = await fetch(CONFIG.templateUrl, CONFIG.fetchOptions);

  if (!response.ok) {
    throw new Error(`Failed to load navbar template: HTTP ${response.status}`);
  }

  return response.text();
}

/**
 * Injects the shared navbar template into the configured navbar host element.
 *
 * @param {string} html
 */
function insertNavbarHTML(html) {
  const navbarHost = dom.navbarHost();

  if (!navbarHost) return;

  navbarHost.innerHTML = html;
}

// --- Page Helpers ---
function getCurrentPageFile() {
  return window.location.pathname.split("/").pop() || "index.html";
}

function getNavKeyFromPage(pageFile) {
  return pageFile.replace(".html", "");
}

// --- Navbar State ---
function setLogoNavigation(isLoggedIn) {
  const logoLink = dom.logoLink();

  if (!logoLink) return;

  logoLink.href = isLoggedIn
    ? CONFIG.authenticatedLogoRedirect
    : CONFIG.unauthenticatedLogoRedirect;
}

/**
 * Synchronizes authentication-aware navbar visibility states.
 *
 * @param {boolean} isLoggedIn
 */
function configureVisibility(isLoggedIn) {
  dom.visibilityItems().forEach((item) => {
    const mode = item.dataset.visible;
    const shouldShow =
      (mode === VISIBILITY_MODES.auth && isLoggedIn) ||
      (mode === VISIBILITY_MODES.guest && !isLoggedIn);

    item.hidden = !shouldShow;
  });
}

/**
 * Prevents unauthenticated access to protected navbar routes.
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

/**
 * Synchronizes active navigation link state with the current page route.
 */
function markActiveLink() {
  const navKey = getNavKeyFromPage(getCurrentPageFile());

  dom.navLinksWithData().forEach((link) => {
    const isActive = link.dataset.nav === navKey;

    link.classList.toggle("is-active", isActive);

    if (isActive) {
      link.setAttribute("aria-current", "page");
      return;
    }

    link.removeAttribute("aria-current");
  });
}

/**
 * Applies navbar scroll-state styling based on the current viewport offset.
 */
function applyScrollState() {
  const navbarHost = dom.navbarHost();

  if (!navbarHost) return;

  navbarHost.classList.toggle(
    "is-scrolled",
    window.scrollY > CONFIG.scrollThresholdPx,
  );
}

// --- Mobile Menu ---
function isFocusInsideMenu() {
  const navLinks = dom.navLinks();

  return !!navLinks && navLinks.contains(document.activeElement);
}

/**
 * Closes the mobile navigation menu and optionally restores keyboard focus.
 *
 * @param {{
 *   restoreFocus?: boolean;
 * }} [options]
 */
function closeMobileMenu({ restoreFocus = false } = {}) {
  const navbarHost = dom.navbarHost();
  const toggle = dom.menuToggle();

  navbarHost?.classList.remove("is-open");
  toggle?.setAttribute("aria-expanded", "false");
  toggle?.setAttribute("aria-label", "Open navigation menu");

  if (restoreFocus && isFocusInsideMenu()) {
    toggle?.focus();
  }
}

/**
 * Toggles the mobile navigation menu accessibility and visibility state.
 */
function toggleMobileMenu() {
  const navbarHost = dom.navbarHost();
  const toggle = dom.menuToggle();

  if (!navbarHost || !toggle) return;

  const isOpen = navbarHost.classList.toggle("is-open");

  toggle.setAttribute("aria-expanded", String(isOpen));
  toggle.setAttribute(
    "aria-label",
    isOpen ? "Close navigation menu" : "Open navigation menu",
  );
}

// --- Auth ---

/**
 * Clears the authenticated session and redirects the user to the public homepage.
 */
function logout() {
  appState.logout();
  closeMobileMenu();
  window.location.href = CONFIG.logoutRedirect;
}

// --- Events ---

/**
 * Registers navbar interaction, accessibility, and authentication-aware event handlers.
 *
 * @param {boolean} isLoggedIn
 */
function wireEvents(isLoggedIn) {
  dom.menuToggle()?.addEventListener("click", toggleMobileMenu);
  dom.logoutButton()?.addEventListener("click", logout);

  guardProtectedLinks(isLoggedIn);

  window.addEventListener("scroll", applyScrollState, { passive: true });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMobileMenu({ restoreFocus: true });
    }
  });

  dom.navLinks()?.addEventListener("click", (event) => {
    const target = event.target;

    if (target instanceof HTMLAnchorElement) {
      closeMobileMenu();
    }
  });
}

// --- Init ---

/**
 * Loads and initializes the shared navbar component lifecycle.
 *
 * @returns {Promise<void>}
 */
async function initNavbar() {
  const navbarHost = dom.navbarHost();

  if (!navbarHost) return;

  try {
    appState.init();

    const html = await fetchNavbarTemplate();
    insertNavbarHTML(html);

    const isLoggedIn = appState.isLoggedIn;

    setLogoNavigation(isLoggedIn);
    configureVisibility(isLoggedIn);
    markActiveLink();
    applyScrollState();
    wireEvents(isLoggedIn);
    initThemeToggle();
  } catch (error) {
    console.error(error);
  }
}

// --- Bootstrap ---
runWhenDomReady(initNavbar);
