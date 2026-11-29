/**
 * AdVantage: help center.
 *
 * Searches the help categories as you type, runs the accordion, and scrolls to a section from the
 * quick links.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { initScrollReveal } from "../utils/animations.js";

import { getElement, getElements, runWhenDomReady } from "../utils/dom.js";

// --- Configuration ---

/**
 * Runtime configuration for help center search, accordion interactions, quick navigation, and visual effects.
 *
 * @type {Readonly<{
 *   selectors: Readonly<{
 *     fadeSections: string;
 *     searchInput: string;
 *     categoryCards: string;
 *     quickLinkButtons: string;
 *     accordionItems: string;
 *     accordionHeaders: string;
 *     accordionBodies: string;
 *   }>;
 *   classes: Readonly<{
 *     hidden: string;
 *     open: string;
 *   }>;
 *   values: Readonly<{
 *     closedHeight: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  selectors: Object.freeze({
    fadeSections: ".fade-section",

    searchInput: "#hc-search-input",
    categoryCards: ".hc-category-card",
    quickLinkButtons: ".hc-chip",

    accordionItems: ".hc-accordion-item",
    accordionHeaders: ".hc-accordion-header",
    accordionBodies: ".hc-accordion-body",
  }),

  classes: Object.freeze({
    hidden: "is-hidden",
    open: "is-open",
  }),

  values: Object.freeze({
    closedHeight: "0px",
  }),
});

// --- DOM Cache ---
const dom = Object.freeze({
  searchInput: () => getElement(CONFIG.selectors.searchInput),

  categoryCards: () => getElements(CONFIG.selectors.categoryCards),
  quickLinkButtons: () => getElements(CONFIG.selectors.quickLinkButtons),

  accordionItems: () => getElements(CONFIG.selectors.accordionItems),

  emptyState: () => getElement("#hc-empty-state"),
});

// --- Search Logic ---
function normalizeSearchValue(value) {
  return value.trim().toLowerCase();
}

/**
 * Builds normalized searchable text content for a help center category card.
 *
 * @param {Element} card
 * @returns {string}
 */
function getCategorySearchText(card) {
  return normalizeSearchValue(card.textContent || "");
}

function updateEmptyState(hasVisibleCards) {
  const emptyState = dom.emptyState();

  if (!emptyState) return;

  emptyState.hidden = hasVisibleCards;
}

/**
 * Filters help center categories using normalized search input.
 *
 * @param {string} searchValue
 */
function filterCategories(searchValue) {
  const normalizedValue = normalizeSearchValue(searchValue);

  let visibleCards = 0;

  dom.categoryCards().forEach((card) => {
    const searchableText = getCategorySearchText(card);

    const shouldShow =
      !normalizedValue || searchableText.includes(normalizedValue);

    card.classList.toggle(CONFIG.classes.hidden, !shouldShow);

    if (shouldShow) {
      visibleCards += 1;
    }
  });

  updateEmptyState(visibleCards > 0);
}

/**
 * Handles live help center category filtering from search input changes.
 *
 * @param {InputEvent} event
 */
function handleSearchInput(event) {
  filterCategories(event.target.value);
}

// --- Quick Links ---

/**
 * Scrolls smoothly to a targeted help center section from a quick-link interaction.
 *
 * @param {MouseEvent} event
 */
function handleQuickLinkClick(event) {
  const targetSelector = event.currentTarget.dataset.scrollTarget;

  if (!targetSelector) return;

  const targetElement = getElement(targetSelector);

  if (!targetElement) return;

  targetElement.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}

function wireQuickLinkEvents() {
  dom.quickLinkButtons().forEach((button) => {
    button.addEventListener("click", handleQuickLinkClick);
  });
}

// --- Accordion Helpers ---

/**
 * Resolves the interactive accordion elements for a help center accordion item.
 *
 * @param {Element} item
 * @returns {{
 *   header: Element | null;
 *   body: Element | null;
 * }}
 */
function getAccordionParts(item) {
  return {
    header: item.querySelector(CONFIG.selectors.accordionHeaders),
    body: item.querySelector(CONFIG.selectors.accordionBodies),
  };
}

function closeAccordionItem(item) {
  const { header, body } = getAccordionParts(item);

  if (!header || !body) return;

  item.classList.remove(CONFIG.classes.open);

  header.setAttribute("aria-expanded", "false");

  body.style.maxHeight = CONFIG.values.closedHeight;
}

function openAccordionItem(item) {
  const { header, body } = getAccordionParts(item);

  if (!header || !body) return;

  item.classList.add(CONFIG.classes.open);

  header.setAttribute("aria-expanded", "true");

  body.style.maxHeight = `${body.scrollHeight}px`;
}

function toggleAccordionItem(item) {
  if (item.classList.contains(CONFIG.classes.open)) {
    closeAccordionItem(item);
    return;
  }

  openAccordionItem(item);
}

/**
 * Recalculates open accordion panel heights after layout or viewport changes.
 */
function syncAccordionHeights() {
  dom.accordionItems().forEach((item) => {
    if (!item.classList.contains(CONFIG.classes.open)) return;

    const { body } = getAccordionParts(item);

    if (!body) return;

    body.style.maxHeight = `${body.scrollHeight}px`;
  });
}

// --- Accordion Events ---

/**
 * Handles help center accordion toggle interactions.
 *
 * @param {MouseEvent} event
 */
function handleAccordionClick(event) {
  const item = event.currentTarget.closest(CONFIG.selectors.accordionItems);

  if (!item) return;

  toggleAccordionItem(item);
}

function wireAccordionEvents() {
  dom.accordionItems().forEach((item) => {
    const { header, body } = getAccordionParts(item);

    if (!header || !body) return;

    item.classList.remove(CONFIG.classes.open);

    header.setAttribute("aria-expanded", "false");

    body.style.maxHeight = CONFIG.values.closedHeight;

    header.addEventListener("click", handleAccordionClick);
  });

  window.addEventListener("resize", syncAccordionHeights);
}

// --- Events ---
function wireEvents() {
  dom.searchInput()?.addEventListener("input", handleSearchInput);

  wireQuickLinkEvents();
  wireAccordionEvents();
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---
function initHelpCenterPage() {
  wireEvents();
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initHelpCenterPage);
