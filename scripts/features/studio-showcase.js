/**
 * AdVantage: home page showcase.
 *
 * The interactive sample on the home and templates pages: tabs switch between the landing page,
 * newsletter, and banner of a template, and a select switches the template.
 */

import {
  TEMPLATE_PRESETS,
  buildTemplateCampaign,
  getTemplate,
} from "./templates.js";
import { createAssetCover } from "../components/asset-cover.js";

/**
 * The showcase window on the home and templates pages: switches between templates and between the
 * landing page, newsletter, and banner.
 */
export function initShowcase(root, initialKey = "launch") {
  if (!root) return;
  let key = initialKey,
    type = "landingPages";
  const select = root.querySelector("select");
  if (select && !select.options.length) {
    for (const preset of TEMPLATE_PRESETS)
      select.add(new Option(preset.brand, preset.key));
  }
  const render = () => {
    const campaign = buildTemplateCampaign(key),
      preset = getTemplate(key);
    const stage = root.querySelector("[data-showcase-stage]");
    stage.replaceChildren(
      createAssetCover(type, campaign.assets[type][0], { large: true }),
    );
    stage.dataset.type = type;
    root.querySelectorAll("[data-asset-type]").forEach((button) => {
      const active = button.dataset.assetType === type;
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
    });
    const status = root.querySelector("[data-showcase-status]");
    if (status)
      status.textContent = `${preset.brand} · ${type === "landingPages" ? "Landing page" : type === "newsletters" ? "Newsletter" : "Banner"} preview`;
    if (select) select.value = key;
  };
  const tabs = [...root.querySelectorAll("[data-asset-type]")];
  tabs.forEach((button, index) => {
    button.addEventListener("click", () => {
      type = button.dataset.assetType;
      render();
    });
    button.addEventListener("keydown", (event) => {
      let next;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft")
        next = (index + tabs.length - 1) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;
      else return;
      event.preventDefault();
      type = tabs[next].dataset.assetType;
      render();
      tabs[next].focus();
    });
  });
  select?.addEventListener("change", () => {
    key = select.value;
    render();
  });
  render();
  return {
    selectTemplate(next) {
      getTemplate(next);
      key = next;
      render();
    },
  };
}
