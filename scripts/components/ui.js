/**
 * AdVantage: UI primitives.
 *
 * Small DOM helpers shared by the workspace: elements built with text only (never HTML), toast
 * notifications, and dialog focus handling.
 */

/** Small shared DOM primitives. User content is always inserted as text. */
export function element(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/**
 * Shows a toast in a shared live region (at most three at a time). Errors stay until closed. Other
 * toasts close after 7 seconds unless they have focus.
 */
export function notify(message, { error = false } = {}) {
  let region = document.getElementById("product-notifications");
  if (!region) {
    region = element("div", "product-notifications");
    region.id = "product-notifications";
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-relevant", "additions");
    document.body.append(region);
  }
  const toast = element(
    "div",
    `product-notice${error ? " product-notice--error" : ""}`,
  );
  const text = element("p", "", message);
  const close = element("button", "product-notice__close", "Dismiss");
  close.type = "button";
  close.addEventListener("click", () => toast.remove());
  toast.append(text, close);
  region.append(toast);
  while (region.children.length > 3) region.firstElementChild.remove();
  if (!error)
    setTimeout(() => {
      if (!toast.contains(document.activeElement)) toast.remove();
    }, 7000);
}

/**
 * Asks for confirmation in a modal dialog.
 * @returns {Promise<boolean>} true if the user confirmed
 */
export function confirmAction({ title, message, confirmText = "Continue" }) {
  return new Promise((resolve) => {
    const dialog = element("dialog", "product-dialog");
    const heading = element("h2", "", title);
    heading.id = "product-dialog-title";
    const description = element("p", "", message);
    description.id = "product-dialog-description";
    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.setAttribute("aria-describedby", description.id);
    const actions = element("div", "product-dialog__actions");
    const cancel = element("button", "btn btn-secondary", "Cancel");
    cancel.type = "button";
    const confirm = element("button", "btn btn-primary", confirmText);
    confirm.type = "button";
    let accepted = false;
    cancel.addEventListener("click", () => dialog.close());
    confirm.addEventListener("click", () => {
      accepted = true;
      dialog.close();
    });
    dialog.addEventListener(
      "close",
      () => {
        dialog.remove();
        resolve(accepted);
      },
      { once: true },
    );
    dialog.append(heading, description, actions);
    actions.append(cancel, confirm);
    document.body.append(dialog);
    dialog.showModal();
    cancel.focus();
  });
}

/** Keep focus in the existing custom dialogs without changing their page handlers. */
export function enhanceDialogs() {
  let active = null,
    previous = null;
  const visibleDialog = () =>
    [...document.querySelectorAll('[role="dialog"]')].find(
      (node) => node.getClientRects().length && !node.closest("[hidden]"),
    );
  const sync = () => {
    const next = visibleDialog();
    if (next === active) return;
    if (next) {
      previous = document.activeElement;
      active = next;
      if (!next.contains(document.activeElement))
        (
          next.querySelector(
            'input:not([type="hidden"]),select,button,a[href]',
          ) || next
        ).focus();
    } else {
      active = null;
      if (previous?.isConnected) previous.focus();
      previous = null;
    }
    document.documentElement.classList.toggle("has-product-dialog", !!active);
  };
  const observer = new MutationObserver(sync);
  observer.observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden"],
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || !active) return;
    const controls = [
      ...active.querySelectorAll(
        'a[href],button,input,select,textarea,[tabindex="0"]',
      ),
    ].filter((node) => !node.disabled && node.getClientRects().length);
    const first = controls[0],
      last = controls.at(-1);
    if (!first) {
      event.preventDefault();
      return;
    }
    if (
      event.shiftKey &&
      (document.activeElement === first ||
        !active.contains(document.activeElement))
    ) {
      last.focus();
      event.preventDefault();
    } else if (!event.shiftKey && document.activeElement === last) {
      first.focus();
      event.preventDefault();
    }
  });
  sync();
}
