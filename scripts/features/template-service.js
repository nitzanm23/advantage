/**
 * AdVantage: create from a template.
 *
 * Creates a draft campaign from a template in one storage write, with the template artwork embedded
 * so later exports do not depend on this site.
 */

import { restoreBackup } from "./backup.js";
import { buildTemplateCampaign, getTemplate } from "./templates.js";

/** Embed the built-in artwork so template exports do not depend on a local server. */
async function loadArtwork(key) {
  getTemplate(key);
  const url = new URL(
    `../../assets/images/templates/${key}-art.webp`,
    import.meta.url,
  );
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(
      "The template artwork could not be loaded. Please try again.",
    );
  const blob = await response.blob();
  if (blob.size > 2 * 1024 * 1024)
    throw new Error("Template artwork is too large.");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () =>
      reject(new Error("The template artwork could not be read."));
    reader.readAsDataURL(blob);
  });
}

/** All three assets and their links are committed in one storage write. */
export async function createTemplateCampaign(
  state,
  key,
  { artworkLoader = loadArtwork } = {},
) {
  if (!state.connectedUser) throw new Error("Sign in to create a campaign.");
  getTemplate(key);
  const imageUrl = await artworkLoader(key);
  const before = new Set(state.getCampaigns().map((campaign) => campaign.id));
  const campaign = buildTemplateCampaign(key, imageUrl);
  restoreBackup(
    state,
    JSON.stringify({
      format: "advantage-workspace",
      version: 1,
      campaigns: [campaign],
    }),
  );
  return state.getCampaigns().find((item) => !before.has(item.id));
}
