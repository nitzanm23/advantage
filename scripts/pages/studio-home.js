/**
 * AdVantage: home page studio.
 *
 * Starts the template showcase and the template gallery on the home page.
 */

import { initShowcase } from "../features/studio-showcase.js";
import { renderTemplateGallery } from "../features/template-gallery.js";
import { runWhenDomReady } from "../utils/dom.js";

runWhenDomReady(() => {
  initShowcase(document.querySelector("[data-showcase]"));
  renderTemplateGallery(document.querySelector("[data-template-gallery]"));
});
