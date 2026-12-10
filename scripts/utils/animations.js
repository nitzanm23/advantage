/**
 * AdVantage: scroll reveal.
 *
 * Fades sections in as they scroll into view with one IntersectionObserver. With reduced motion,
 * everything is shown at once.
 */

import { getElements } from "./dom.js";
import { PAGE_LOADED_EVENT } from "../components/page-loader.js";

// --- Configuration ---
/**
 * Default scroll reveal settings.
 *
 * @type {Readonly<{
 *   selector: string;
 *   rootMargin: string;
 *   threshold: number;
 *   visibleClass: string;
 *   replayOnScroll: boolean;
 *   staggerDelayMs: number;
 * }>}
 */
const DEFAULT_CONFIG = Object.freeze({
  selector: ".fade-section",
  rootMargin: "0px 0px -8% 0px",
  threshold: 0.2,
  visibleClass: "visible",
  replayOnScroll: false,
  staggerDelayMs: 80,
});

/**
 * Settings that override the defaults.
 *
 * @typedef {Object} ScrollRevealOptions
 * @property {string} [selector]
 * @property {string} [rootMargin]
 * @property {number} [threshold]
 * @property {string} [visibleClass]
 * @property {boolean} [replayOnScroll]
 * @property {number} [staggerDelayMs]
 */

// --- Motion Preference ---
function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// --- Stagger ---
function applyStaggerDelay(elements, delayMs) {
  elements.forEach((element, index) => {
    element.style.transitionDelay = `${index * delayMs}ms`;
  });
}

// --- Scroll Reveal ---
/**
 * Fades in matching elements as they scroll into view.
 *
 * @param {ScrollRevealOptions} [options] - Optional scroll reveal configuration.
 * @returns {IntersectionObserver | null}
 */
export function initScrollReveal(options = {}) {
  const config = {
    ...DEFAULT_CONFIG,
    ...options,
  };

  const elements = getElements(config.selector);

  if (elements.length === 0) return null;

  applyStaggerDelay(elements, config.staggerDelayMs);

  if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
    elements.forEach((element) => {
      element.classList.add(config.visibleClass);
      element.style.transitionDelay = "";
    });

    return null;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const isVisible = entry.isIntersecting;

        entry.target.classList.toggle(
          config.visibleClass,
          isVisible || !config.replayOnScroll,
        );

        if (isVisible && !config.replayOnScroll) {
          observer.unobserve(entry.target);
        }
      });
    },
    {
      rootMargin: config.rootMargin,
      threshold: config.threshold,
    },
  );

  elements.forEach((element) => {
    observer.observe(element);
  });

  return observer;
}

// --- Lifecycle Init ---
/**
 * Starts the scroll reveal once the page loader has finished.
 *
 * @param {ScrollRevealOptions} [options] - Optional scroll reveal configuration.
 */
export function initScrollRevealAfterPageLoad(options = {}) {
  window.addEventListener(
    PAGE_LOADED_EVENT,
    () => {
      initScrollReveal(options);
    },
    { once: true },
  );
}
