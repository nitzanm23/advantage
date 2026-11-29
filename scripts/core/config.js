/**
 * AdVantage: settings.
 *
 * App name and version, storage keys, page routes, defaults, and validation patterns, in one place.
 * Every object is deep-frozen so no script can change it at runtime.
 */

// --- Utilities ---

/**
 * Recursively freezes nested objects to enforce immutable runtime configuration.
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
 * Immutable application environment metadata.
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
 * Shared application runtime constants.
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
 * Local storage keys used throughout the application.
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
 * Static application page filenames.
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
 * Application route paths derived from page definitions.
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
 * Shared default application values.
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
 * Shared validation patterns used across forms and authentication flows.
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
