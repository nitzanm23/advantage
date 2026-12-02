/**
 * AdVantage: login and sign-up switch.
 *
 * Switches the login page between its two forms, keeps the hidden form inert, and moves focus to
 * the visible one. The animation lives in login.css.
 */

/** Accessible mode switching; animation belongs to the auth stylesheet. */
const focusTimers = new WeakMap();

/**
 * Switches the login page between the sign-in and register panels: only the active panel is
 * reachable, and the side panel text, URL, and focus follow.
 */
export function switchAuthMode(
  root,
  mode,
  { focus = true, updateUrl = true } = {},
) {
  if (!root) return;
  const register = mode === "register";
  clearTimeout(focusTimers.get(root));
  root.classList.toggle("is-register", register);

  for (const panel of root.querySelectorAll(".auth__panel")) {
    const active =
      panel.classList.contains("auth__panel--register") === register;
    panel.inert = !active;
    panel.setAttribute("aria-hidden", String(!active));
  }

  const visualTitle = root.querySelector("[data-auth-visual-title]");
  const visualCopy = root.querySelector("[data-auth-visual-copy]");
  const visualButton = root.querySelector(".auth__visual-switch");
  if (visualTitle)
    visualTitle.textContent = register
      ? "Your ideas. One connected workspace."
      : "Good ideas deserve a great launch.";
  if (visualCopy)
    visualCopy.textContent = register
      ? "Create your local demo account and bring your campaign to life. Already have an account? Pick up where you left off."
      : "Build your next campaign with connected landing pages, newsletters, and banners. New here? Let’s get you started.";
  if (visualButton) {
    visualButton.textContent = register
      ? "Sign in instead"
      : "Create an account";
    visualButton.dataset.authMode = register ? "login" : "register";
    visualButton.setAttribute(
      "aria-controls",
      register ? "login-panel" : "register-panel",
    );
  }

  const status = root.querySelector("#auth-mode-status");
  if (status)
    status.textContent = register ? "Create account form" : "Sign in form";
  document.title = register
    ? "Create Account | AdVantage"
    : "Login | AdVantage";
  if (updateUrl) {
    const url = new URL(window.location.href);
    if (register) url.searchParams.set("mode", "signup");
    else url.searchParams.delete("mode");
    window.history.replaceState(null, "", url);
  }

  if (focus) {
    const trigger = document.activeElement;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timer = setTimeout(
      () => {
        // Do not steal focus if the user already started working in the active form.
        if (
          document.activeElement !== trigger &&
          document.activeElement !== document.body
        )
          return;
        root
          .querySelector(register ? "#username-register" : "#username-login")
          ?.focus({ preventScroll: true });
      },
      reduced ? 0 : 700,
    );
    focusTimers.set(root, timer);
  }
}
