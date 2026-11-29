/**
 * AdVantage: templates page.
 *
 * Previews the three templates and creates a draft campaign from the chosen one. Signed-out
 * visitors go to the login page first and come back to finish.
 */

import "../components/navbar.js";
import "../components/footer.js";

import { appState } from "../core/app-state.js";
import { getTemplate } from "../features/templates.js";
import { initShowcase } from "../features/studio-showcase.js";
import { renderTemplateGallery } from "../features/template-gallery.js";
import { createTemplateCampaign } from "../features/template-service.js";
import { runWhenDomReady } from "../utils/dom.js";
import { notify } from "../components/ui.js";

async function init() {
  appState.init();
  const params = new URLSearchParams(location.search);
  let selected = params.get("view") || "launch";
  try {
    getTemplate(selected);
  } catch {
    selected = "launch";
  }
  const showcaseRoot = document.querySelector("[data-showcase]");
  const showcase = initShowcase(showcaseRoot, selected);
  const useButton = document.getElementById("use-selected-template");
  showcaseRoot.querySelector("select").addEventListener("change", (event) => {
    selected = event.target.value;
  });
  renderTemplateGallery(document.querySelector("[data-template-gallery]"), {
    onPreview(key) {
      selected = key;
      showcase.selectTemplate(key);
      showcaseRoot.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
      showcaseRoot
        .querySelector('[aria-selected="true"]')
        ?.focus({ preventScroll: true });
    },
  });
  let busy = false;
  async function useTemplate(key) {
    if (busy) return;
    try {
      getTemplate(key);
    } catch {
      notify("Choose one of the available templates.", { error: true });
      return;
    }
    if (!appState.connectedUser) {
      location.href = `./login.html?template=${key}`;
      return;
    }
    busy = true;
    useButton.disabled = true;
    useButton.textContent = "Creating your campaign…";
    try {
      const campaign = await createTemplateCampaign(appState, key);
      location.href = `./campaign.html?id=${encodeURIComponent(campaign.id)}`;
    } catch (error) {
      notify(error.message || "The template could not be created.", {
        error: true,
      });
      busy = false;
      useButton.disabled = false;
      useButton.textContent = "Use this template";
    }
  }
  useButton.addEventListener("click", () => useTemplate(selected));
  if (params.has("use")) {
    const key = params.get("use");
    // Remove the creation intent before running, so a reload after an error cannot duplicate work.
    const url = new URL(location.href);
    url.searchParams.delete("use");
    history.replaceState(null, "", url);
    await useTemplate(key);
  }
}
runWhenDomReady(init);
