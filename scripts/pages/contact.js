/**
 * AdVantage: contact page.
 *
 * Validates the contact form and shows demo feedback (no message is sent), and lets a topic card
 * fill in the form's topic.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { initScrollReveal } from "../utils/animations.js";
import { REGEX_PATTERNS } from "../core/config.js";
import { getElement, getElements, runWhenDomReady } from "../utils/dom.js";

// --- Configuration ---
/**
 * Contact page settings: selectors, CSS classes, error messages, and the success message.
 *
 * @type {Readonly<{
 *   selectors: Readonly<{
 *     fadeSections: string;
 *     contactCards: string;
 *   }>;
 *   classes: Readonly<{
 *     statusSuccess: string;
 *     statusError: string;
 *     invalidField: string;
 *   }>;
 *   validationMessages: Readonly<{
 *     name: string;
 *     email: string;
 *     topic: string;
 *     subject: string;
 *     message: string;
 *   }>;
 *   successMessage: string;
 * }>}
 */
const CONFIG = Object.freeze({
  selectors: Object.freeze({
    fadeSections: ".fade-section",
    contactCards: ".contact-card",
  }),
  classes: Object.freeze({
    statusSuccess: "contact-status--success",
    statusError: "contact-status--error",
    invalidField: "is-invalid",
  }),
  validationMessages: Object.freeze({
    name: "Please enter your name.",
    email: "Please enter a valid email address.",
    topic: "Please choose a topic.",
    subject: "Please enter a short subject.",
    message: "Please write a short message.",
  }),
  successMessage:
    "Your message has been captured in this demo. In a real product, it would be sent to the support team.",
});

/**
 * Values from the contact form.
 *
 * @typedef {Object} ContactFormData
 * @property {string} name
 * @property {string} email
 * @property {string} topic
 * @property {string} subject
 * @property {string} message
 */

// --- DOM Cache ---
const dom = Object.freeze({
  form: () => getElement("#contact-form"),
  status: () => getElement("#contact-status"),

  nameInput: () => getElement("#contact-name"),
  emailInput: () => getElement("#contact-email"),
  topicSelect: () => getElement("#contact-topic"),
  subjectInput: () => getElement("#contact-subject"),
  messageInput: () => getElement("#contact-message"),

  contactCards: () => getElements(CONFIG.selectors.contactCards),
});

// --- Form Helpers ---
function getFieldErrorElement(fieldId) {
  return getElement(`.field-error[data-for="${fieldId}"]`);
}

function setFieldError(fieldId, message) {
  const errorElement = getFieldErrorElement(fieldId);
  const fieldElement = getElement(`#${fieldId}`);

  if (errorElement) {
    errorElement.textContent = message || "";
  }

  if (fieldElement) {
    fieldElement.classList.toggle(CONFIG.classes.invalidField, !!message);
    fieldElement.setAttribute("aria-invalid", message ? "true" : "false");
  }
}

function clearFieldErrors() {
  [
    "contact-name",
    "contact-email",
    "contact-topic",
    "contact-subject",
    "contact-message",
  ].forEach((fieldId) => {
    setFieldError(fieldId, "");
  });
}

function setStatus(message, type = "") {
  const status = dom.status();

  if (!status) return;

  status.textContent = message;
  status.className = "contact-status";

  if (type) {
    status.classList.add(type);
  }
}

/**
 * Reads the contact form, with text trimmed.
 *
 * @returns {ContactFormData}
 */
function readForm() {
  return {
    name: dom.nameInput()?.value.trim() || "",
    email: dom.emailInput()?.value.trim() || "",
    topic: dom.topicSelect()?.value || "",
    subject: dom.subjectInput()?.value.trim() || "",
    message: dom.messageInput()?.value.trim() || "",
  };
}

// --- Validation ---
/**
 * Checks the contact form and shows an error next to each field that fails.
 *
 * @param {ContactFormData} data
 * @returns {boolean}
 */
function validateForm(data) {
  clearFieldErrors();

  let isValid = true;

  if (!data.name) {
    setFieldError("contact-name", CONFIG.validationMessages.name);
    isValid = false;
  }

  if (!data.email || !REGEX_PATTERNS.EMAIL.test(data.email)) {
    setFieldError("contact-email", CONFIG.validationMessages.email);
    isValid = false;
  }

  if (!data.topic) {
    setFieldError("contact-topic", CONFIG.validationMessages.topic);
    isValid = false;
  }

  if (!data.subject) {
    setFieldError("contact-subject", CONFIG.validationMessages.subject);
    isValid = false;
  }

  if (!data.message) {
    setFieldError("contact-message", CONFIG.validationMessages.message);
    isValid = false;
  }

  return isValid;
}

// --- Form Submission ---
function handleFormSubmit(event) {
  event.preventDefault();

  const data = readForm();

  setStatus("");

  if (!validateForm(data)) {
    setStatus(
      "Please fix the highlighted fields and try again.",
      CONFIG.classes.statusError,
    );
    return;
  }

  setStatus(CONFIG.successMessage, CONFIG.classes.statusSuccess);

  dom.form()?.reset();

  clearFieldErrors();
}

// --- Contact Card Interaction ---
/**
 * Puts the clicked card's topic in the form and moves to the topic field.
 *
 * @param {MouseEvent} event
 */
function handleContactCardClick(event) {
  const card = event.currentTarget;
  const topic = card?.dataset?.topic;
  const topicSelect = dom.topicSelect();

  if (!topic || !topicSelect) return;

  topicSelect.value = topic;
  topicSelect.focus();

  topicSelect.scrollIntoView({
    behavior: "smooth",
    block: "center",
  });
}

function wireContactCardEvents() {
  dom.contactCards().forEach((card) => {
    card.addEventListener("click", handleContactCardClick);
  });
}

// --- Events ---
function wireEvents() {
  dom.form()?.addEventListener("submit", handleFormSubmit);

  wireContactCardEvents();
}

// --- Effects ---
function initEffects() {
  initScrollReveal({
    selector: CONFIG.selectors.fadeSections,
  });
}

// --- Init ---
function initContactPage() {
  wireEvents();
  initEffects();
}

// --- Bootstrap ---
runWhenDomReady(initContactPage);
