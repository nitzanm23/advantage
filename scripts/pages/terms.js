/**
 * AdVantage: terms page.
 *
 * Scrolls smoothly to a section from the table of contents and reveals sections on scroll.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { initScrollReveal } from "../utils/animations.js";

import { getElement, getElements, runWhenDomReady } from "../utils/dom.js";

// --- Configuration ---

/**
 * Runtime configuration for terms-page smooth navigation,
 * scroll offsets, and visual effects.
 *
 * @type {Readonly<{
 *   selectors: Readonly<{
 *     fadeSections: string;
 *     tocLinks: string;
 *   }>;
 *   scrollOffset: number;
 * }>}
 */
const CONFIG = Object.freeze({
  selectors: Object.freeze({
    fadeSections: ".fade-section",
    tocLinks: ".terms-toc__list a",
  }),

  scrollOffset: 110,
});

// --- DOM Cache ---
const dom = Object.freeze({
  tocLinks: () => getElements(CONFIG.selectors.tocLinks),
});

// --- Scroll Helpers ---

/**
 * Smoothly scrolls the viewport to a targeted terms-page section while accounting for fixed layout offsets.
 *
 * @param {string} sectionId
 */
function scrollToSection(sectionId) {
  const targetSection = getElement(sectionId);

  if (!targetSection) return;

  const targetPosition =
    targetSection.getBoundingClientRect().top +
    window.scrollY -
    CONFIG.scrollOffset;

  window.scrollTo({
    top: targetPosition,
    behavior: "smooth",
  });
}

// --- Events ---

/**
 * Handles terms-page table-of-contents navigation interactions.
 *
 * @param {MouseEvent} event
 */
function handleTocLinkClick(event) {
  event.preventDefault();

  const sectionId = event.currentTarget.getAttribute("href");

  if (!sectionId) return;

  scrollToSection(sectionId);
}

function wireEvents() {
  dom.tocLinks().forEach((link) => {
    link.addEventListener("click", handleTocLinkClick);
  });
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---

/**
 * Initializes smooth in-page navigation and the scroll reveal.
 */
function initTermsPage() {
  wireEvents();
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initTermsPage);
