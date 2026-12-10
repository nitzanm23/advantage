/**
 * AdVantage: settings.
 *
 * App name and version, storage keys, page routes, defaults, and validation patterns, in one place.
 * Every object is deep-frozen so no script can change it at runtime.
 */

// --- Utilities ---
/**
 * Freezes an object and every object inside it.
 *
 * @template T
 * @param {T} object
 * @returns {Readonly<T>}
 */
function deepFreeze(object) {
  Object.getOwnPropertyNames(object).forEach((property) => {
    const value = object[property];

    if (value && typeof value === "object") {
      deepFreeze(value);
    }
  });

  return Object.freeze(object);
}

// --- Environment Metadata ---
/**
 * App name and mode.
 *
 * @type {Readonly<{
 *   APP_NAME: string;
 *   MODE: string;
 * }>}
 */
export const ENV = deepFreeze({
  APP_NAME: "AdVantage",
  MODE: "demo",
});

// --- App Constants ---
/**
 * Loader delay, session length, and salt length.
 *
 * @type {Readonly<{
 *   LOADER_DELAY_MS: number;
 *   SESSION_TTL_MS: number;
 *   SALT_LENGTH: number;
 * }>}
 */
export const APP_CONSTANTS = deepFreeze({
  LOADER_DELAY_MS: 1800,
  SESSION_TTL_MS: 24 * 60 * 60 * 1000,
  SALT_LENGTH: 16,
});

// --- Storage Keys ---
// The site shares its origin (nitzanm23.github.io) with other projects, so every key is prefixed
// with the project name and ends in a version: bump v1 if the saved shape changes.
const STORAGE_NAMESPACE = "advantage";
const STORAGE_VERSION = "v1";

/**
 * localStorage keys for the users, the session, and the theme.
 *
 * @type {Readonly<{
 *   USERS: string;
 *   SESSION: string;
 *   THEME: string;
 * }>}
 */
export const STORAGE_KEYS = Object.freeze({
  USERS: `${STORAGE_NAMESPACE}:users:${STORAGE_VERSION}`,
  SESSION: `${STORAGE_NAMESPACE}:session:${STORAGE_VERSION}`,
  THEME: `${STORAGE_NAMESPACE}:theme:${STORAGE_VERSION}`,
});

// --- Pages ---
/**
 * File names of the main pages.
 *
 * @type {Readonly<{
 *   HOME: string;
 *   LOGIN: string;
 *   DASHBOARD: string;
 *   CAMPAIGNS: string;
 * }>}
 */
export const PAGES = deepFreeze({
  HOME: "index.html",
  LOGIN: "login.html",
  DASHBOARD: "dashboard.html",
  CAMPAIGNS: "campaigns.html",
});

// --- Routes ---
/**
 * Page paths built from PAGES.
 *
 * @type {Readonly<{
 *   HOME: string;
 *   LOGIN: string;
 *   DASHBOARD: string;
 *   CAMPAIGNS: string;
 * }>}
 */
export const ROUTES = deepFreeze({
  HOME: `./${PAGES.HOME}`,
  LOGIN: `./${PAGES.LOGIN}`,
  DASHBOARD: `./${PAGES.DASHBOARD}`,
  CAMPAIGNS: `./${PAGES.CAMPAIGNS}`,
});

// --- Public Pages ---
export const PUBLIC_PAGES = Object.freeze([
  "",
  PAGES.HOME,
  "templates.html",
  "about.html",
  "services.html",
  "ai-safety.html",
  "pricing.html",
  "contact.html",
  "faq.html",
  "help-center.html",
  "privacy.html",
  "terms.html",
  "cookies.html",
  "security.html",
  "roadmap.html",
  PAGES.LOGIN,
]);

// --- Defaults ---
/**
 * Default role of a new user and the default theme.
 *
 * @type {Readonly<{
 *   USER_ROLE: string;
 *   THEME: string;
 * }>}
 */
export const DEFAULTS = deepFreeze({
  USER_ROLE: "user",
  THEME: "light",
});

// --- Validation Patterns ---
/**
 * Rules for usernames, email addresses, and passwords.
 *
 * @type {Readonly<{
 *   USERNAME: RegExp;
 *   EMAIL: RegExp;
 *   PASSWORD: RegExp;
 * }>}
 */
export const REGEX_PATTERNS = deepFreeze({
  USERNAME: /^[a-zA-Z0-9._]+$/,
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PASSWORD: /^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])(?=.*\W)(?!.*\s).{8,16}$/,
});
