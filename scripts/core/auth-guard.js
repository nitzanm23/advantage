/**
 * AdVantage: page access guard.
 *
 * Runs at the top of each page script: workspace pages send signed-out visitors to the login page,
 * and guest-only pages (login) send signed-in users to the dashboard.
 */

import { PAGES, PUBLIC_PAGES, ROUTES } from "./config.js";
import { appState } from "./app-state.js";

// --- Configuration ---
/**
 * Where the guard sends visitors by default: signed-out visitors to the login page, signed-in users
 * to the dashboard.
 *
 * @type {Readonly<{
 *   defaultProtectedRedirect: string;
 *   defaultAuthenticatedRedirect: string;
 * }>}
 */
const CONFIG = Object.freeze({
  defaultProtectedRedirect: ROUTES.LOGIN,
  defaultAuthenticatedRedirect: ROUTES.DASHBOARD,
});

/**
 * Options for the page guard.
 *
 * @typedef {Object} GuardPageOptions
 * @property {boolean} [requireAuth]
 * @property {boolean} [guestOnly]
 * @property {string} [protectedRedirect]
 * @property {string} [authenticatedRedirect]
 */

// --- Page Helpers ---
function getCurrentPageFile() {
  return window.location.pathname.split("/").pop() || PAGES.HOME;
}

function isPublicPage(pageFile) {
  return PUBLIC_PAGES.includes(pageFile);
}

function redirectTo(path) {
  window.location.href = path;
}

// --- Guard ---
/**
 * The signed-in user.
 *
 * @typedef {Object} AuthenticatedUser
 * @property {string} username
 */

/**
 * Protects pages based on authentication state and redirect rules.
 *
 * @param {GuardPageOptions} [options] - Authentication guard configuration.
 * @returns {AuthenticatedUser | null}
 */
export function guardPage(options = {}) {
  const config = {
    requireAuth: false,
    guestOnly: false,
    protectedRedirect: CONFIG.defaultProtectedRedirect,
    authenticatedRedirect: CONFIG.defaultAuthenticatedRedirect,
    ...options,
  };

  appState.init();

  const currentUser = appState.connectedUser;
  const currentPage = getCurrentPageFile();

  if (config.guestOnly && appState.isLoggedIn) {
    redirectTo(config.authenticatedRedirect);
    return null;
  }

  if (config.requireAuth && !appState.isLoggedIn) {
    redirectTo(config.protectedRedirect);
    return null;
  }

  if (
    !config.requireAuth &&
    !config.guestOnly &&
    !isPublicPage(currentPage) &&
    !appState.isLoggedIn
  ) {
    redirectTo(config.protectedRedirect);
    return null;
  }

  return currentUser;
}
