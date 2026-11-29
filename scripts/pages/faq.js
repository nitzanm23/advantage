/**
 * AdVantage: FAQ page.
 *
 * An accessible accordion (aria-expanded, one panel per question), plus sections revealed on
 * scroll.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { initScrollReveal } from "../utils/animations.js";

import { getElements, runWhenDomReady } from "../utils/dom.js";

// --- Configuration ---

/**
 * Runtime configuration for FAQ accordion behavior, animation selectors, and accessibility state classes.
 *
 * @type {Readonly<{
 *   selectors: Readonly<{
 *     fadeSections: string;
 *     faqItems: string;
 *     faqQuestion: string;
 *     faqAnswer: string;
 *   }>;
 *   classes: Readonly<{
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
    faqItems: ".faq-item",
    faqQuestion: ".faq-question",
    faqAnswer: ".faq-answer",
  }),
  classes: Object.freeze({
    open: "is-open",
  }),
  values: Object.freeze({
    closedHeight: "0px",
  }),
});

// --- DOM Cache ---
const dom = Object.freeze({
  faqItems: () => getElements(CONFIG.selectors.faqItems),
});

// --- Accordion Helpers ---

/**
 * Resolves the interactive accordion elements for a FAQ item container.
 *
 * @param {Element} item
 * @returns {{
 *   question: Element | null;
 *   answer: Element | null;
 * }}
 */
function getAccordionParts(item) {
  return {
    question: item.querySelector(CONFIG.selectors.faqQuestion),
    answer: item.querySelector(CONFIG.selectors.faqAnswer),
  };
}

function closeAccordionItem(item) {
  const { question, answer } = getAccordionParts(item);

  if (!question || !answer) return;

  item.classList.remove(CONFIG.classes.open);
  question.setAttribute("aria-expanded", "false");
  answer.style.maxHeight = CONFIG.values.closedHeight;
}

function openAccordionItem(item) {
  const { question, answer } = getAccordionParts(item);

  if (!question || !answer) return;

  item.classList.add(CONFIG.classes.open);
  question.setAttribute("aria-expanded", "true");
  answer.style.maxHeight = `${answer.scrollHeight}px`;
}

function toggleAccordionItem(item) {
  if (item.classList.contains(CONFIG.classes.open)) {
    closeAccordionItem(item);
    return;
  }

  openAccordionItem(item);
}

/**
 * Recalculates open accordion panel heights after viewport layout changes.
 */
function syncOpenAnswerHeights() {
  dom.faqItems().forEach((item) => {
    if (!item.classList.contains(CONFIG.classes.open)) return;

    const { answer } = getAccordionParts(item);

    if (!answer) return;

    answer.style.maxHeight = `${answer.scrollHeight}px`;
  });
}

// --- Events ---

/**
 * Handles FAQ accordion toggle interactions.
 *
 * @param {MouseEvent} event
 */
function handleAccordionClick(event) {
  const item = event.currentTarget.closest(CONFIG.selectors.faqItems);

  if (!item) return;

  toggleAccordionItem(item);
}

function wireAccordionEvents() {
  dom.faqItems().forEach((item) => {
    const { question, answer } = getAccordionParts(item);

    if (!question || !answer) return;

    item.classList.remove(CONFIG.classes.open);
    question.setAttribute("aria-expanded", "false");
    answer.style.maxHeight = CONFIG.values.closedHeight;

    question.addEventListener("click", handleAccordionClick);
  });

  window.addEventListener("resize", syncOpenAnswerHeights);
}

function wireEvents() {
  wireAccordionEvents();
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---
function initFaqPage() {
  wireEvents();
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initFaqPage);
