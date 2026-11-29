/**
 * AdVantage: about page.
 *
 * Shows a welcome line for signed-in users, animates the number cards, and reveals sections on
 * scroll.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { initScrollReveal } from "../utils/animations.js";

import { getElement, getElements, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";

// --- Configuration ---

/**
 * Runtime configuration for KPI animation behavior and DOM selectors.
 *
 * @type {Readonly<{
 *   selectors: Readonly<{
 *     fadeSections: string;
 *     kpiCards: string;
 *   }>;
 *   kpi: Readonly<{
 *     observerThreshold: number;
 *     durationMs: number;
 *     minFrameMs: number;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  selectors: Object.freeze({
    fadeSections: ".fade-section",
    kpiCards: "[data-kpi]",
  }),
  kpi: Object.freeze({
    observerThreshold: 0.4,
    durationMs: 1200,
    minFrameMs: 16,
  }),
});

// --- State ---

/**
 * Mutable runtime state for personalization and KPI animation tracking.
 *
 * @type {{
 *   user: { username: string } | null;
 *   animatedKpis: WeakSet<Element>;
 *   prefersReducedMotion: boolean;
 * }}
 */
const state = {
  user: null,
  animatedKpis: new WeakSet(),
  prefersReducedMotion: false,
};

// --- DOM Cache ---
const dom = Object.freeze({
  userLine: () => getElement("#about-user-line"),
  kpiCards: () => getElements(CONFIG.selectors.kpiCards),
});

// --- Motion Helpers ---
function detectReducedMotionPreference() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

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
    ". Here's a closer look at AdVantage.",
  );
}

// --- KPI Helpers ---
function formatKpiValue(value, suffix) {
  return `${value.toLocaleString()}${suffix}`;
}

/**
 * Animates a KPI counter from zero to its target value using an eased progress curve.
 *
 * @param {HTMLElement} card - KPI card element containing counter metadata.
 */
function animateKpiCounter(card) {
  if (!card || state.animatedKpis.has(card)) return;

  state.animatedKpis.add(card);

  const numberElement = card.querySelector(".about-kpi-card__number");
  const target = Number(card.dataset.kpi || 0);
  const suffix = card.dataset.kpiSuffix || "";

  if (!numberElement || Number.isNaN(target)) return;

  if (state.prefersReducedMotion) {
    numberElement.textContent = formatKpiValue(target, suffix);
    return;
  }

  const startedAt = performance.now();

  function tick(now) {
    const progress = Math.min((now - startedAt) / CONFIG.kpi.durationMs, 1);
    const easedProgress = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(target * easedProgress);

    numberElement.textContent = formatKpiValue(current, suffix);

    if (progress < 1) {
      window.requestAnimationFrame(tick);
    }
  }

  window.requestAnimationFrame(tick);
}

function initKpiCounters() {
  const cards = dom.kpiCards();

  if (!cards.length) return;

  if (!("IntersectionObserver" in window)) {
    cards.forEach(animateKpiCounter);
    return;
  }

  const observer = new IntersectionObserver(
    (entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;

        animateKpiCounter(entry.target);
        currentObserver.unobserve(entry.target);
      });
    },
    {
      threshold: CONFIG.kpi.observerThreshold,
    },
  );

  cards.forEach((card) => observer.observe(card));
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---
function initAboutPage() {
  state.prefersReducedMotion = detectReducedMotionPreference();
  state.user = resolveAuthenticatedUser();
  renderWelcomeMessage();
  initKpiCounters();
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initAboutPage);
