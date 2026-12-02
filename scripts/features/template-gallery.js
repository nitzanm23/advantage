/**
 * AdVantage: template gallery.
 *
 * Renders a card for each template with covers of its three assets, and calls back when a template
 * is previewed.
 */

import { TEMPLATE_PRESETS, buildTemplateCampaign } from "./templates.js";
import { createAssetCover } from "../components/asset-cover.js";
import { element } from "../components/ui.js";

/** Renders a card for every template, with a preview button and a "Use template" action. */
export function renderTemplateGallery(root, { onPreview } = {}) {
  if (!root) return;
  root.replaceChildren();
  for (const preset of TEMPLATE_PRESETS) {
    const card = element("article", "template-card");
    const preview = element("button", "template-card__preview");
    preview.type = "button";
    preview.setAttribute("aria-label", `Preview ${preset.label}`);
    preview.append(
      createAssetCover(
        "landingPages",
        buildTemplateCampaign(preset.key).assets.landingPages[0],
      ),
    );
    preview.addEventListener("click", () => {
      if (onPreview) onPreview(preset.key);
      else window.location.href = `./templates.html?view=${preset.key}`;
    });
    const body = element("div", "template-card__body");
    const label = element("p", "studio-kicker", preset.label);
    const title = element("h3", "", preset.brand);
    const description = element(
      "p",
      "template-card__description",
      preset.description,
    );
    const footer = element("div", "template-card__footer");
    footer.append(
      element("span", "template-card__count", "3 connected assets"),
    );
    const use = element("a", "template-card__use", "Use template");
    use.href = `./templates.html?use=${preset.key}`;
    footer.append(use);
    body.append(label, title, description, footer);
    card.append(preview, body);
    root.append(card);
  }
}
