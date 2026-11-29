/**
 * AdVantage: login page.
 *
 * Login, sign-up, and the local password reset, with field validation, password visibility toggles,
 * success dialogs, and the sample workspace button.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { TEMPLATE_PRESETS } from "../features/templates.js";
import { switchAuthMode } from "../features/auth-mode.js";
import { openDemoWorkspace } from "../features/demo.js";
import { guardPage } from "../core/auth-guard.js";

import { getElement, getElements, runWhenDomReady } from "../utils/dom.js";
import { appState } from "../core/app-state.js";
import { setIcon } from "../utils/icons.js";

function getPostLoginRoute() {
  const key = new URLSearchParams(location.search).get("template");
  return TEMPLATE_PRESETS.some((preset) => preset.key === key)
    ? `./templates.html?use=${encodeURIComponent(key)}`
    : "./dashboard.html";
}

// --- Configuration ---

/**
 * Runtime configuration for authentication flows, redirects, modals, and toast behavior.
 *
 * @type {Readonly<{
 *   toastDurationMs: number;
 *   toastFadeDurationMs: number;
 *   redirectDelayMs: number;
 *   urlModeParam: string;
 *   urlModeSignUp: string;
 * }>}
 */
const CONFIG = Object.freeze({
  toastDurationMs: 3000,
  toastFadeDurationMs: 300,
  redirectDelayMs: 700,
  urlModeParam: "mode",
  urlModeSignUp: "signup",
});

/**
 * Shared authentication validation and feedback messages.
 *
 * @type {Readonly<{
 *   invalidUsername: string;
 *   invalidEmail: string;
 *   invalidPassword: string;
 *   passwordMismatch: string;
 *   loginSuccess: string;
 *   resetSuccess: string;
 * }>}
 */
const MESSAGES = Object.freeze({
  invalidUsername: "Only letters, numbers, dots, and underscores are allowed.",
  invalidEmail: "Please enter a valid email address.",
  invalidPassword:
    "Password must include uppercase, lowercase, number, symbol, and be 8-16 characters.",
  passwordMismatch: "Passwords do not match.",
  loginSuccess: "Login successful. Redirecting...",
  resetSuccess: "Password updated successfully. You can now log in.",
});

// --- State ---

/**
 * Mutable runtime state for modal focus restoration.
 *
 * @type {{
 *   lastFocusedElement: Element | null;
 * }}
 */
const state = {
  lastFocusedElement: null,
};

/**
 * Normalized login form payload.
 *
 * @typedef {Object} LoginFormValues
 * @property {string} username
 * @property {string} password
 */

/**
 * Normalized registration form payload.
 *
 * @typedef {Object} RegisterFormValues
 * @property {string} username
 * @property {string} email
 * @property {string} password
 */

/**
 * Normalized password reset form payload.
 *
 * @typedef {Object} ResetFormValues
 * @property {string} email
 * @property {string} newPassword
 * @property {string} confirmPassword
 */

// --- DOM Cache ---
const dom = Object.freeze({
  authRoot: () => getElement(".auth"),

  loginForm: () => getElement("#login-form"),
  registerForm: () => getElement("#register-form"),
  resetPasswordForm: () => getElement("#reset-password-form"),

  usernameLogin: () => getElement("#username-login"),
  passwordLogin: () => getElement("#password-login"),

  usernameRegister: () => getElement("#username-register"),
  emailRegister: () => getElement("#email-register"),
  passwordRegister: () => getElement("#password-register"),

  resetModal: () => getElement("#reset-password-modal"),
  resetEmail: () => getElement("#reset-email"),
  resetNewPassword: () => getElement("#reset-new-password"),
  resetConfirmPassword: () => getElement("#reset-confirm-password"),

  successModal: () => getElement("#registration-success-modal"),
  successButton: () => getElement("[data-success-ok]"),

  forgotTrigger: () => getElement("#forgot-password-trigger"),
  closeResetModalButtons: () => getElements("[data-close-reset-modal]"),
  authModeButtons: () => getElements("[data-auth-mode]"),
  passwordToggleButtons: () => getElements("[data-password-toggle]"),
  toastRegion: () => getElement("#toast-region"),
});

// --- Toasts ---

/**
 * Renders a temporary toast notification inside the shared toast region.
 *
 * @param {string} message
 * @param {'info' | 'success' | 'warning' | 'error'} [type='info']
 */
function showToast(message, type = "info") {
  const toastRegion = dom.toastRegion();
  if (!toastRegion) return;

  const toast = document.createElement("div");

  toast.className = `toast toast--${type}`;
  toast.textContent = message;

  toastRegion.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.add("is-visible");
  });

  window.setTimeout(() => {
    toast.classList.remove("is-visible");

    window.setTimeout(() => {
      toast.remove();
    }, CONFIG.toastFadeDurationMs);
  }, CONFIG.toastDurationMs);
}

// --- Validation UI ---
function getFieldContainer(input) {
  return input?.closest(".auth__field") || null;
}

function clearFieldError(input) {
  const field = getFieldContainer(input);

  input?.classList.remove("is-invalid", "is-valid");
  field?.querySelector(".auth__error")?.remove();
}

function setFieldError(input, message) {
  if (!input) return;

  const field = getFieldContainer(input);
  if (!field) return;

  field.querySelector(".auth__error")?.remove();

  input.classList.toggle("is-invalid", !!message);
  input.classList.toggle("is-valid", !message);

  if (!message) return;

  const error = document.createElement("small");

  error.className = "auth__error";
  error.textContent = message;

  field.appendChild(error);
}

function clearFormState(form) {
  if (!form) return;

  form.querySelectorAll(".auth__error").forEach((error) => {
    error.remove();
  });

  form.querySelectorAll(".auth__input").forEach((input) => {
    input.classList.remove("is-invalid", "is-valid");
  });
}

function resetForm(form) {
  if (!form) return;

  form.reset();
  clearFormState(form);
  resetPasswordVisibility(form);
}

// --- Auth Mode ---
function setAuthMode(mode, options) {
  switchAuthMode(dom.authRoot(), mode, options);
}

function applyInitialModeFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const mode =
    params.get(CONFIG.urlModeParam) === CONFIG.urlModeSignUp
      ? "register"
      : "login";
  setAuthMode(mode, { focus: false, updateUrl: false });
}

// --- Password Visibility ---
function resetPasswordVisibility(root = document) {
  root.querySelectorAll("[data-password-toggle]").forEach((button) => {
    const input = getElement(`#${button.dataset.target}`);

    if (input) {
      input.type = "password";
    }

    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-label", "Show password");

    setIcon(button.querySelector(".icon"), "bx-show");
  });
}

/**
 * Toggles password field visibility and synchronizes accessibility state attributes.
 *
 * @param {HTMLElement} button
 */
function togglePasswordVisibility(button) {
  const targetId = button.dataset.target;
  const input = targetId ? getElement(`#${targetId}`) : null;

  if (!input) return;

  const isVisible = input.type === "text";

  input.type = isVisible ? "password" : "text";

  button.setAttribute("aria-pressed", String(!isVisible));
  button.setAttribute(
    "aria-label",
    isVisible ? "Show password" : "Hide password",
  );

  setIcon(button.querySelector(".icon"), isVisible ? "bx-show" : "bx-hide");

  input.focus();
}

// --- Modals ---

/**
 * Opens a modal dialog and stores the previously focused element for accessibility restoration.
 *
 * @param {HTMLElement | null} modal
 * @param {HTMLElement | null} focusTarget
 */
function openModal(modal, focusTarget) {
  if (!modal) return;

  state.lastFocusedElement = document.activeElement;
  modal.hidden = false;
  focusTarget?.focus();
}

/**
 * Closes a modal dialog and restores the previously focused element.
 *
 * @param {HTMLElement | null} modal
 */
function closeModal(modal) {
  if (!modal) return;

  modal.hidden = true;
  resetForm(modal.querySelector("form"));

  if (state.lastFocusedElement instanceof HTMLElement) {
    state.lastFocusedElement.focus();
  }

  state.lastFocusedElement = null;
}

function openResetPasswordModal() {
  openModal(dom.resetModal(), dom.resetEmail());
}

function closeResetPasswordModal() {
  closeModal(dom.resetModal());
}

function openRegistrationSuccessModal() {
  openModal(dom.successModal(), dom.successButton());
}

function closeRegistrationSuccessModal() {
  closeModal(dom.successModal());
}

// --- Form Values ---

/**
 * Reads and normalizes login form values.
 *
 * @returns {LoginFormValues}
 */
function getLoginValues() {
  return {
    username: dom.usernameLogin()?.value.trim() || "",
    password: dom.passwordLogin()?.value.trim() || "",
  };
}

/**
 * Reads and normalizes registration form values.
 *
 * @returns {RegisterFormValues}
 */
function getRegisterValues() {
  return {
    username: dom.usernameRegister()?.value.trim() || "",
    email: dom.emailRegister()?.value.trim() || "",
    password: dom.passwordRegister()?.value.trim() || "",
  };
}

/**
 * Reads and normalizes password reset form values.
 *
 * @returns {ResetFormValues}
 */
function getResetValues() {
  return {
    email: dom.resetEmail()?.value.trim() || "",
    newPassword: dom.resetNewPassword()?.value.trim() || "",
    confirmPassword: dom.resetConfirmPassword()?.value.trim() || "",
  };
}

// --- Validation ---

/**
 * Validates login form values and renders validation feedback.
 *
 * @param {LoginFormValues} values
 * @returns {boolean}
 */
function validateLogin(values) {
  let isValid = true;

  if (!values.username) {
    setFieldError(dom.usernameLogin(), "Username is required.");
    isValid = false;
  } else {
    clearFieldError(dom.usernameLogin());
  }

  if (!values.password) {
    setFieldError(dom.passwordLogin(), "Password is required.");
    isValid = false;
  } else {
    clearFieldError(dom.passwordLogin());
  }

  return isValid;
}

/**
 * Validates registration form values and renders validation feedback.
 *
 * @param {RegisterFormValues} values
 * @returns {boolean}
 */
function validateRegister(values) {
  let isValid = true;

  if (!appState.validateUsername(values.username)) {
    setFieldError(dom.usernameRegister(), MESSAGES.invalidUsername);
    isValid = false;
  } else {
    clearFieldError(dom.usernameRegister());
  }

  if (!appState.validateEmail(values.email)) {
    setFieldError(dom.emailRegister(), MESSAGES.invalidEmail);
    isValid = false;
  } else {
    clearFieldError(dom.emailRegister());
  }

  if (!appState.validatePassword(values.password)) {
    setFieldError(dom.passwordRegister(), MESSAGES.invalidPassword);
    isValid = false;
  } else {
    clearFieldError(dom.passwordRegister());
  }

  return isValid;
}

/**
 * Validates password reset form values and renders validation feedback.
 *
 * @param {ResetFormValues} values
 * @returns {boolean}
 */
function validateReset(values) {
  let isValid = true;

  if (!appState.validateEmail(values.email)) {
    setFieldError(dom.resetEmail(), MESSAGES.invalidEmail);
    isValid = false;
  } else {
    clearFieldError(dom.resetEmail());
  }

  if (!appState.validatePassword(values.newPassword)) {
    setFieldError(dom.resetNewPassword(), MESSAGES.invalidPassword);
    isValid = false;
  } else {
    clearFieldError(dom.resetNewPassword());
  }

  if (values.newPassword !== values.confirmPassword) {
    setFieldError(dom.resetConfirmPassword(), MESSAGES.passwordMismatch);
    isValid = false;
  } else {
    clearFieldError(dom.resetConfirmPassword());
  }

  return isValid;
}

// --- Form Handlers ---

/**
 * Handles authenticated login submission and redirect orchestration.
 *
 * @param {SubmitEvent} event
 * @returns {Promise<void>}
 */
async function handleLoginSubmit(event) {
  event.preventDefault();

  const values = getLoginValues();

  clearFormState(event.currentTarget);

  if (!validateLogin(values)) return;

  try {
    await appState.loginUser(values);
    showToast(MESSAGES.loginSuccess, "success");

    window.setTimeout(() => {
      window.location.href = getPostLoginRoute();
    }, CONFIG.redirectDelayMs);
  } catch (error) {
    showToast(error.message || "Login failed.", "warning");
  }
}

/**
 * Handles registration flow validation, persistence, and success-state presentation.
 *
 * @param {SubmitEvent} event
 * @returns {Promise<void>}
 */
async function handleRegisterSubmit(event) {
  event.preventDefault();

  const values = getRegisterValues();

  clearFormState(event.currentTarget);

  if (!validateRegister(values)) return;

  try {
    await appState.registerUser(values);

    resetForm(event.currentTarget);
    setAuthMode("login");
    openRegistrationSuccessModal();
  } catch (error) {
    const message = error.message || "Registration failed.";

    if (message.toLowerCase().includes("username")) {
      setFieldError(dom.usernameRegister(), message);
      return;
    }

    if (message.toLowerCase().includes("email")) {
      setFieldError(dom.emailRegister(), message);
      return;
    }

    setFieldError(dom.passwordRegister(), message);
  }
}

/**
 * Handles password reset validation and persistence flow.
 *
 * @param {SubmitEvent} event
 * @returns {Promise<void>}
 */
async function handleResetSubmit(event) {
  event.preventDefault();

  const values = getResetValues();

  clearFormState(event.currentTarget);

  if (!validateReset(values)) return;

  try {
    await appState.resetPasswordByEmail({
      email: values.email,
      newPassword: values.newPassword,
    });

    closeResetPasswordModal();
    setAuthMode("login");
    showToast(MESSAGES.resetSuccess, "success");
  } catch (error) {
    showToast(error.message || "Unable to reset password.", "error");
  }
}

// --- Live Validation ---
function wireLiveValidation() {
  dom.usernameRegister()?.addEventListener("input", () => {
    const input = dom.usernameRegister();
    const isValid = appState.validateUsername(input.value.trim());

    setFieldError(input, isValid ? "" : MESSAGES.invalidUsername);
  });

  dom.emailRegister()?.addEventListener("input", () => {
    const input = dom.emailRegister();
    const isValid = appState.validateEmail(input.value.trim());

    setFieldError(input, isValid ? "" : MESSAGES.invalidEmail);
  });

  dom.passwordRegister()?.addEventListener("input", () => {
    const input = dom.passwordRegister();
    const isValid = appState.validatePassword(input.value.trim());

    setFieldError(input, isValid ? "" : MESSAGES.invalidPassword);
  });
}

// --- Events ---
function wireEvents() {
  dom.loginForm()?.addEventListener("submit", handleLoginSubmit);
  dom.registerForm()?.addEventListener("submit", handleRegisterSubmit);
  dom.resetPasswordForm()?.addEventListener("submit", handleResetSubmit);

  dom.authModeButtons().forEach((button) => {
    button.addEventListener("click", () => {
      setAuthMode(button.dataset.authMode);
    });
  });

  dom.passwordToggleButtons().forEach((button) => {
    button.addEventListener("click", () => {
      togglePasswordVisibility(button);
    });
  });

  dom.forgotTrigger()?.addEventListener("click", openResetPasswordModal);

  dom.closeResetModalButtons().forEach((button) => {
    button.addEventListener("click", closeResetPasswordModal);
  });

  dom.successButton()?.addEventListener("click", closeRegistrationSuccessModal);

  dom.resetModal()?.addEventListener("click", (event) => {
    if (event.target === dom.resetModal()) {
      closeResetPasswordModal();
    }
  });

  dom.successModal()?.addEventListener("click", (event) => {
    if (event.target === dom.successModal()) {
      closeRegistrationSuccessModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    if (!dom.resetModal()?.hidden) {
      closeResetPasswordModal();
    }

    if (!dom.successModal()?.hidden) {
      closeRegistrationSuccessModal();
    }
  });

  wireLiveValidation();
}

// --- Init ---

/**
 * Initializes authentication mode handling, validation flows, demo data, and modal interactions.
 *
 * @returns {Promise<void>}
 */
async function initLoginPage() {
  guardPage({ guestOnly: true });

  applyInitialModeFromUrl();
  wireEvents();
  const demo = document.querySelector("[data-open-demo]");
  demo?.addEventListener("click", async () => {
    demo.disabled = true;
    try {
      await openDemoWorkspace();
      window.location.href = getPostLoginRoute();
    } catch (error) {
      showToast(error.message, "error");
      demo.disabled = false;
    }
  });
}

// --- Bootstrap ---
runWhenDomReady(initLoginPage);
