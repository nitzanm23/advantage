/**
 * AdVantage: light and dark theme.
 *
 * Applies the saved theme (or the system preference) to <html data-theme>, keeps the navbar toggle
 * in sync, and announces changes with an "advantage:theme-change" event.
 */

import { DEFAULTS, STORAGE_KEYS } from "./config.js";
import { setIcon } from "../utils/icons.js";

// --- Configuration ---

/**
 * Runtime configuration for application theme management,
 * persistence, UI synchronization, and document theme state.
 *
 * @type {Readonly<{
 *   themes: Readonly<{
 *     light: string;
 *     dark: string;
 *   }>;
 *   attribute: string;
 *   selectors: Readonly<{
 *     themeToggle: string;
 *     themeToggleIcon: string;
 *     themeToggleText: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  themes: Object.freeze({
    light: "light",
    dark: "dark",
  }),
  attribute: "data-theme",
  selectors: Object.freeze({
    themeToggle: "[data-theme-toggle]",
    themeToggleIcon: "[data-theme-toggle-icon]",
    themeToggleText: "[data-theme-toggle-text]",
  }),
});

// --- Theme State ---

/**
 * Resolves the preferred operating-system color scheme.
 *
 * @returns {string}
 */
function getSystemTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? CONFIG.themes.dark
    : CONFIG.themes.light;
}

function getStoredTheme() {
  try {
    return localStorage.getItem(STORAGE_KEYS.THEME);
  } catch {
    return null; // storage blocked: fall back to the system theme
  }
}

/**
 * Determines whether a provided theme value is supported by the application runtime.
 *
 * @param {string | null} theme
 * @returns {boolean}
 */
function isValidTheme(theme) {
  return Object.values(CONFIG.themes).includes(theme);
}

/**
 * Resolves the initial application theme from persisted preferences or system defaults.
 *
 * @returns {string}
 */
export function getInitialTheme() {
  const storedTheme = getStoredTheme();

  if (isValidTheme(storedTheme)) {
    return storedTheme;
  }

  return DEFAULTS.THEME || getSystemTheme();
}

/**
 * Applies a normalized theme across the document runtime and synchronizes persisted preferences.
 *
 * @param {string} theme
 */
export function applyTheme(theme) {
  const resolvedTheme = isValidTheme(theme) ? theme : CONFIG.themes.light;

  document.documentElement.setAttribute(CONFIG.attribute, resolvedTheme);
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, resolvedTheme);
  } catch {
    /* The theme still applies for this visit. */
  }

  updateThemeToggleUI(resolvedTheme);

  window.dispatchEvent(
    new CustomEvent("advantage:theme-change", {
      detail: {
        theme: resolvedTheme,
      },
    }),
  );
}

/**
 * Toggles the active application theme between light and dark modes.
 */
export function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute(CONFIG.attribute);
  const nextTheme =
    currentTheme === CONFIG.themes.dark
      ? CONFIG.themes.light
      : CONFIG.themes.dark;

  applyTheme(nextTheme);
}

// --- UI Sync ---

/**
 * Synchronizes theme-toggle UI elements with the active runtime theme state.
 *
 * @param {string} theme
 */
function updateThemeToggleUI(theme) {
  const toggle = document.querySelector(CONFIG.selectors.themeToggle);
  const icon = document.querySelector(CONFIG.selectors.themeToggleIcon);
  const text = document.querySelector(CONFIG.selectors.themeToggleText);

  const isDark = theme === CONFIG.themes.dark;

  toggle?.setAttribute(
    "aria-label",
    isDark ? "Switch to light mode" : "Switch to dark mode",
  );
  toggle?.setAttribute(
    "title",
    isDark ? "Switch to light mode" : "Switch to dark mode",
  );

  if (icon) {
    setIcon(icon, isDark ? "bx-sun" : "bx-moon");
  }

  if (text) {
    text.textContent = isDark ? "Light" : "Dark";
  }
}

// --- Init ---

/**
 * Initializes shared theme-toggle interactions and UI synchronization behavior.
 */
export function initThemeToggle() {
  const toggle = document.querySelector(CONFIG.selectors.themeToggle);

  if (!toggle) return;

  updateThemeToggleUI(getInitialTheme());
  toggle.addEventListener("click", toggleTheme);
}

// --- Bootstrap Early Theme ---
applyTheme(getInitialTheme());
