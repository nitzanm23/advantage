/**
 * AdVantage: security page.
 *
 * Reveals the page sections as they scroll into view.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { initScrollReveal } from "../utils/animations.js";

import { runWhenDomReady } from "../utils/dom.js";

// --- Configuration ---

/**
 * Runtime configuration for security page visual effects and scroll interactions.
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

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---

/**
 * Initializes the scroll reveal.
 */
function initSecurityPage() {
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initSecurityPage);
