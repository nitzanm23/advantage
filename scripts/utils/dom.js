/**
 * AdVantage: DOM helpers.
 *
 * Shortcuts for selecting elements, binding and delegating events, and running code once the DOM is
 * ready.
 */

// --- Selectors ---
/** The first element matching `selector`, or null. */
export function getElement(selector, root = document) {
  return root.querySelector(selector);
}

/** Every element matching `selector`, as an array. */
export function getElements(selector, root = document) {
  return [...root.querySelectorAll(selector)];
}

/**
 * Returns a required DOM element or throws when the selector cannot be resolved.
 *
 * @param {string} selector
 * @param {ParentNode} [root=document]
 * @returns {Element}
 * @throws {Error}
 */
export function getRequiredElement(selector, root = document) {
  const element = getElement(selector, root);

  if (!element) {
    throw new Error(`Required element not found: ${selector}`);
  }

  return element;
}

// --- Events ---
/** Adds an event listener if the element exists. */
export function on(element, eventName, handler, options) {
  if (!element) return;

  element.addEventListener(eventName, handler, options);
}

/** Adds the same listener to every element. */
export function onAll(elements, eventName, handler, options) {
  elements.forEach((element) => {
    on(element, eventName, handler, options);
  });
}

/**
 * Registers delegated event handling for dynamically matched descendant elements.
 *
 * @param {Element | Document} root
 * @param {string} eventName
 * @param {string} selector
 * @param {(event: Event, matchedElement: Element) => void} handler
 * @param {AddEventListenerOptions | boolean} [options]
 */
export function delegate(root, eventName, selector, handler, options) {
  on(
    root,
    eventName,
    (event) => {
      const target = event.target;

      if (!(target instanceof Element)) return;

      const matchedElement = target.closest(selector);

      if (!matchedElement || !root.contains(matchedElement)) return;

      handler(event, matchedElement);
    },
    options,
  );
}

// --- Bootstrap ---
/**
 * Executes a callback immediately or after DOMContentLoaded depending on document readiness.
 *
 * @param {() => void} callback
 */
export function runWhenDomReady(callback) {
  async function run() {
    try {
      await callback();
    } catch (error) {
      console.error("Page initialization failed.", error);
      if (document.getElementById("page-error")) return;
      const notice = document.createElement("section");
      notice.id = "page-error";
      notice.className = "workspace-tools";
      notice.setAttribute("role", "alert");
      const title = document.createElement("strong");
      title.textContent = "This page could not be loaded.";
      const message = document.createElement("p");
      message.textContent =
        error.message ||
        "Please reload and try again. Your saved data has not been cleared.";
      notice.append(title, message);
      (document.querySelector("main") || document.body).prepend(notice);
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
    return;
  }

  run();
}
