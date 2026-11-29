/**
 * AdVantage: home page.
 *
 * Waits for the opening loader, points the main call to action at the workspace or the login page,
 * and starts the home page effects.
 */

import "../components/navbar.js";
import "../components/footer.js";
import "../components/page-loader.js";

import { initScrollRevealAfterPageLoad } from "../utils/animations.js";
import { ROUTES } from "../core/config.js";
import { getElement, getElements, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";

// --- Configuration ---

/**
 * Runtime configuration for homepage personalization, smooth scrolling, visual effects, and motion preferences.
 *
 * @type {Readonly<{
 *   selectors: Readonly<{
 *     fadeSections: string;
 *     smoothLinks: string;
 *   }>;
 *   classes: Readonly<{
 *     reducedMotion: string;
 *   }>;
 *   text: Readonly<{
 *     authenticatedHeroCta: string;
 *     authenticatedHeroSubtitle: string;
 *     guestHeroSubtitle: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  selectors: Object.freeze({
    fadeSections: ".fade-section",
    smoothLinks: 'a[href^="#"]',
  }),
  classes: Object.freeze({
    reducedMotion: "reduced-motion",
  }),
  text: Object.freeze({
    authenticatedHeroCta: "Open dashboard",
    authenticatedHeroSubtitle:
      "Pick up where you left off, or start with a fresh point of view. Your next campaign is waiting.",
    guestHeroSubtitle:
      "One idea. A landing page, an email, a banner. Build them together, make them yours.",
  }),
});

// --- State ---

/**
 * Mutable homepage runtime state for authenticated personalization and motion preferences.
 *
 * @type {{
 *   user: object | null;
 *   prefersReducedMotion: boolean;
 * }}
 */
const state = {
  user: null,
  prefersReducedMotion: false,
};

// --- DOM Cache ---
const dom = Object.freeze({
  body: () => document.body,

  heroSubtitle: () => getElement("[data-home-subtitle]"),

  primaryHomeCta: () => getElement("[data-primary-home-cta]"),

  secondaryHomeCta: () => getElement("[data-secondary-home-cta]"),

  dashboardLinks: () => getElements("[data-dashboard-link]"),

  smoothLinks: () => getElements(CONFIG.selectors.smoothLinks),
});

// --- Motion Helpers ---
function detectReducedMotionPreference() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function applyReducedMotionClass() {
  if (!state.prefersReducedMotion) return;

  dom.body()?.classList.add(CONFIG.classes.reducedMotion);
}

// --- Authentication Helpers ---

/**
 * Safely resolves the currently authenticated application user.
 *
 * @returns {object | null}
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

// --- Hero Personalization ---
function renderHeroSubtitle() {
  const subtitle = dom.heroSubtitle();

  if (!subtitle) return;

  if (state.user) {
    subtitle.textContent = CONFIG.text.authenticatedHeroSubtitle;
    return;
  }

  subtitle.textContent = CONFIG.text.guestHeroSubtitle;
}

function renderPrimaryCta() {
  const cta = dom.primaryHomeCta();

  if (!cta) return;

  if (state.user) {
    cta.textContent = CONFIG.text.authenticatedHeroCta;
    cta.href = ROUTES.DASHBOARD;
    return;
  }

  cta.href = "./login.html";
}

function renderSecondaryCta() {
  const cta = dom.secondaryHomeCta();

  if (!cta) return;

  if (state.user) {
    cta.textContent = "Continue to dashboard";
    cta.href = ROUTES.DASHBOARD;
    return;
  }

  cta.textContent = "Sign in to AdVantage";
  cta.href = "./login.html";
}

function renderDashboardLinks() {
  const links = dom.dashboardLinks();

  if (!links.length) return;

  links.forEach((link) => {
    if (state.user) {
      link.href = ROUTES.DASHBOARD;
      return;
    }

    link.href = "./login.html";
  });
}

/**
 * Synchronizes homepage personalization state across hero content and dashboard-aware navigation.
 */
function renderHomepagePersonalization() {
  renderHeroSubtitle();
  renderPrimaryCta();
  renderSecondaryCta();
  renderDashboardLinks();
}

// --- Smooth Scroll ---

/**
 * Handles animated in-page anchor navigation interactions.
 *
 * @param {MouseEvent} event
 */
function handleSmoothScroll(event) {
  const trigger = event.currentTarget;

  if (!(trigger instanceof HTMLAnchorElement)) return;

  const href = trigger.getAttribute("href");

  if (!href || !href.startsWith("#")) return;

  const target = getElement(href);

  if (!target) return;

  event.preventDefault();

  target.scrollIntoView({
    behavior: state.prefersReducedMotion ? "auto" : "smooth",
    block: "start",
  });
}

function wireSmoothScrollLinks() {
  const links = dom.smoothLinks();

  if (!links.length) return;

  links.forEach((link) => {
    link.addEventListener("click", handleSmoothScroll);
  });
}

// --- Effects ---
function initEffects() {
  initScrollRevealAfterPageLoad({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Environment ---

// --- Init ---

/**
 * Initializes homepage personalization, motion preferences, navigation behavior, and visual effects.
 */
function initHomepage() {
  state.prefersReducedMotion = detectReducedMotionPreference();
  state.user = resolveAuthenticatedUser();

  applyReducedMotionClass();
  renderHomepagePersonalization();
  wireSmoothScrollLinks();
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initHomepage);
