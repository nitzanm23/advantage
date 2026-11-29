/**
 * AdVantage: AI safety page.
 *
 * Shows a welcome line for signed-in users and reveals sections on scroll.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { initScrollReveal } from "../utils/animations.js";

import { getElement, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";

// --- Configuration ---

/**
 * Runtime configuration for page interaction selectors and visual effects.
 *
 * @type {Readonly<{
 *   selectors: Readonly<{
 *     fadeSections: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  selectors: Object.freeze({
    fadeSections: ".fade-section",
  }),
});

// --- State ---

/**
 * Mutable runtime state for authenticated user personalization.
 *
 * @type {{
 *   user: { username: string } | null;
 * }}
 */
const state = {
  user: null,
};

// --- DOM Cache ---
const dom = Object.freeze({
  userLine: () => getElement("#ai-user-line"),
});

// --- User Context ---

/**
 * Safely resolves the currently authenticated user from application state.
 *
 * @returns {{ username: string } | null}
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

function renderWelcomeMessage() {
  const userLine = dom.userLine();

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
    ". These principles describe a concept, not a feature in your workspace.",
  );
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---
function initAiSafetyPage() {
  state.user = resolveAuthenticatedUser();
  renderWelcomeMessage();
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initAiSafetyPage);
