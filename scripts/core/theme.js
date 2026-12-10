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
 * Theme settings: the two themes, the attribute on <html>, and the toggle's selectors.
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
 * The system color scheme: "dark" or "light".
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
 * True for a theme this app supports.
 *
 * @param {string | null} theme
 * @returns {boolean}
 */
function isValidTheme(theme) {
  return Object.values(CONFIG.themes).includes(theme);
}

/**
 * The saved theme, or the system's if none is saved.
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
 * Sets the theme on <html>, saves it, updates the toggle, and fires advantage:theme-change. An
 * unknown theme falls back to light.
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
 * Switches between light and dark.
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
 * Updates the toggle's icon and label for the current theme.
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
 * Connects the theme toggle and shows the current theme on it.
 */
export function initThemeToggle() {
  const toggle = document.querySelector(CONFIG.selectors.themeToggle);

  if (!toggle) return;

  updateThemeToggleUI(getInitialTheme());
  toggle.addEventListener("click", toggleTheme);
}

// --- Bootstrap Early Theme ---
applyTheme(getInitialTheme());
