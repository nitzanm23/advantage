/**
 * AdVantage: unsaved changes.
 *
 * Tracks whether an editor form has unsaved changes and warns before the page is left, using the
 * form values themselves as the source of truth.
 */

import { confirmAction } from "../components/ui.js";

/** Unsaved-change protection uses the form itself as its source of truth. */
export function createEditorSession(form) {
  if (!form) return { saved() {}, dirty: () => false, dispose() {} };
  const snapshot = () =>
    JSON.stringify(
      [...form.querySelectorAll("input, textarea, select")]
        .filter((field) => field.type !== "file")
        .map((field) => [
          field.id || field.name,
          field.type === "checkbox" ? field.checked : field.value,
        ])
        .sort((a, b) => a[0].localeCompare(b[0])),
    );
  let baseline = snapshot();
  const status = document.createElement("p");
  status.className = "editor-save-state";
  status.setAttribute("role", "status");
  status.textContent = "All changes saved";
  form.prepend(status);
  const dirty = () =>
    !!form.querySelector('input[type="file"]:disabled') ||
    snapshot() !== baseline;
  function update() {
    const changed = dirty();
    status.textContent = changed ? "Unsaved changes" : "All changes saved";
    status.classList.toggle("is-dirty", changed);
  }
  // Set once the user agrees to leave, so the browser does not ask a second time
  let leaving = false;
  function beforeUnload(event) {
    if (leaving || !dirty()) return;
    event.preventDefault();
    event.returnValue = "";
  }
  function navigation(event) {
    const target = event.target.closest("a[href], #editor-back");
    if (leaving || !target || event.defaultPrevented || !dirty()) return;
    const href = target.getAttribute("href");
    if (href?.startsWith("#")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    void confirmAction({
      title: "Leave without saving?",
      message: "You have unsaved changes. Leave this editor and discard them?",
      confirmText: "Discard and leave",
    }).then((leave) => {
      if (!leave) return;
      leaving = true;
      // Runs the original link or Back button, now without the warning
      target.click();
    });
  }
  const ui = new AbortController();
  form.addEventListener("input", update, { signal: ui.signal });
  form.addEventListener("change", update, { signal: ui.signal });
  window.addEventListener("beforeunload", beforeUnload, { signal: ui.signal });
  document.addEventListener("click", navigation, {
    capture: true,
    signal: ui.signal,
  });
  return {
    dirty,
    saved() {
      baseline = snapshot();
      update();
    },
    dispose() {
      ui.abort();
      status.remove();
    },
  };
}
