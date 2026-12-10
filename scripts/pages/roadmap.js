/**
 * AdVantage: roadmap page.
 *
 * Filters the roadmap cards by category and updates the count of each column.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { initScrollReveal } from "../utils/animations.js";

import { getElement, getElements, runWhenDomReady } from "../utils/dom.js";

// --- Configuration ---
/**
 * Roadmap settings: the starting filter, selectors, and CSS classes.
 *
 * @type {Readonly<{
 *   defaultFilter: string;
 *   selectors: Readonly<{
 *     fadeSections: string;
 *     filterChips: string;
 *     roadmapCards: string;
 *     roadmapColumns: string;
 *   }>;
 *   classes: Readonly<{
 *     active: string;
 *     hidden: string;
 *   }>;
 * }>}
 */
const CONFIG = Object.freeze({
  defaultFilter: "all",

  selectors: Object.freeze({
    fadeSections: ".fade-section",
    filterChips: ".roadmap-filter-chip",
    roadmapCards: ".roadmap-card",
    roadmapColumns: ".roadmap-column",
  }),

  classes: Object.freeze({
    active: "is-active",
    hidden: "is-hidden",
  }),
});

// --- State ---
/**
 * The active filter.
 *
 * @type {{
 *   activeFilter: string;
 * }}
 */
const state = {
  activeFilter: CONFIG.defaultFilter,
};

// --- DOM Cache ---
const dom = Object.freeze({
  filterChips: () => getElements(CONFIG.selectors.filterChips),
  roadmapCards: () => getElements(CONFIG.selectors.roadmapCards),
  roadmapColumns: () => getElements(CONFIG.selectors.roadmapColumns),
  countElement: (status) => getElement(`[data-count-for="${status}"]`),
});

// --- Filter Helpers ---
/**
 * True when the card belongs to the active filter.
 *
 * @param {Element} card
 * @param {string} filter
 * @returns {boolean}
 */
function isCardVisibleForFilter(card, filter) {
  const category = card.dataset.category || "";

  return filter === CONFIG.defaultFilter || category === filter;
}

function setActiveFilterChip(activeChip) {
  dom.filterChips().forEach((chip) => {
    chip.classList.toggle(CONFIG.classes.active, chip === activeChip);
  });
}

/**
 * Shows only the cards of the active filter.
 *
 * @param {string} filter
 */
function filterRoadmapCards(filter) {
  dom.roadmapCards().forEach((card) => {
    const shouldShow = isCardVisibleForFilter(card, filter);

    card.classList.toggle(CONFIG.classes.hidden, !shouldShow);
  });
}

/**
 * Updates the number of visible cards in each column.
 */
function updateColumnCounts() {
  dom.roadmapColumns().forEach((column) => {
    const status = column.dataset.status;
    const countElement = dom.countElement(status);

    if (!status || !countElement) return;

    const visibleCards = column.querySelectorAll(
      `${CONFIG.selectors.roadmapCards}:not(.${CONFIG.classes.hidden})`,
    );

    countElement.textContent = String(visibleCards.length);
  });
}

/**
 * Applies a filter and updates the column counts.
 *
 * @param {string} filter
 */
function applyRoadmapFilter(filter) {
  state.activeFilter = filter;

  filterRoadmapCards(filter);
  updateColumnCounts();
}

// --- Events ---
/**
 * Applies the clicked filter.
 *
 * @param {MouseEvent} event
 */
function handleFilterClick(event) {
  const chip = event.currentTarget;
  const filter = chip.dataset.filter || CONFIG.defaultFilter;

  setActiveFilterChip(chip);
  applyRoadmapFilter(filter);
}

function wireEvents() {
  dom.filterChips().forEach((chip) => {
    chip.addEventListener("click", handleFilterClick);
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
 * Initializes roadmap filtering, the column counts, and the scroll reveal.
 */
function initRoadmapPage() {
  wireEvents();
  applyRoadmapFilter(CONFIG.defaultFilter);
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initRoadmapPage);
