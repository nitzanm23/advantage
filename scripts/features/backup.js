/**
 * AdVantage: backup and restore.
 *
 * Exports the signed-in user's campaigns as JSON and restores them. A restore validates every
 * field, gives each campaign and asset a new id, and keeps the links between assets.
 */

import { loadUsersFromStorage, saveUsersToStorage } from "../core/storage.js";
import {
  ensureAssetsContainer,
  generateUniqueCampaignName,
  remapAssetLinks,
} from "../core/models.js";
import { sanitizeMetadata } from "../utils/media.js";

// --- Backup ---
const TYPES = ["landingPages", "newsletters", "banners"];
/** The signed-in user's campaigns as a versioned JSON backup. */
export function createBackup(state) {
  if (!state.connectedUser) throw new Error("Sign in first.");
  return JSON.stringify(
    {
      format: "advantage-workspace",
      version: 1,
      exportedAt: new Date().toISOString(),
      campaigns: state.getCampaigns(),
    },
    null,
    2,
  );
}

/**
 * Restores a backup as new draft campaigns. Rejects files over 4 MB, other formats, and prototype-
 * pollution keys.
 * @returns {number} how many campaigns were restored
 */
export function restoreBackup(state, text) {
  if (!state.connectedUser) throw new Error("Sign in first.");
  if (new TextEncoder().encode(text).length > 4 * 1024 * 1024)
    throw new Error("Backup must be smaller than 4 MB.");
  const data = JSON.parse(text, (key, value) => {
    if (["__proto__", "prototype", "constructor"].includes(key))
      throw new Error("Unsupported backup property.");
    return value;
  });
  if (
    data?.format !== "advantage-workspace" ||
    data.version !== 1 ||
    !Array.isArray(data.campaigns) ||
    data.campaigns.length > 100
  )
    throw new Error("Choose an AdVantage version 1 backup.");
  const users = loadUsersFromStorage();
  const user = users.find((item) => item.id === state.connectedUser.id);
  if (!user) throw new Error("Sign in again.");
  const campaigns = (user.campaignsList ||= []);
  const now = new Date().toISOString();
  for (const source of data.campaigns) {
    if (
      !source ||
      typeof source.name !== "string" ||
      !source.name.trim() ||
      source.name.length > 200 ||
      !source.assets ||
      typeof source.assets !== "object"
    )
      throw new Error("Invalid campaign in backup.");
    const campaign = {
      id: crypto.randomUUID(),
      name: generateUniqueCampaignName(source.name, campaigns),
      description: String(source.description || "").slice(0, 10000),
      isDraft: true,
      archived: false,
      startDate: null,
      endDate: null,
      createdAt: now,
      updatedAt: now,
      assets: {},
    };
    const ids = new Map();
    for (const type of TYPES) {
      const list = source.assets[type];
      if (!Array.isArray(list) || list.length > 100)
        throw new Error("Invalid asset collection.");
      campaign.assets[type] = list.map((asset) => {
        if (
          asset?.meta &&
          (typeof asset.meta !== "object" || Array.isArray(asset.meta))
        )
          throw new Error("Invalid asset metadata.");
        if (
          !asset ||
          typeof asset.id !== "string" ||
          typeof asset.name !== "string" ||
          !asset.name.trim()
        )
          throw new Error("Invalid asset in backup.");
        if (ids.has(asset.id)) throw new Error("Duplicate asset identifier.");
        const id = crypto.randomUUID();
        ids.set(asset.id, id);
        return {
          id,
          name: asset.name.slice(0, 200),
          url: null,
          meta: { ...sanitizeMetadata(asset.meta || {}), status: "draft" },
          createdAt: now,
          updatedAt: now,
        };
      });
    }
    remapAssetLinks(campaign, ids);
    ensureAssetsContainer(campaign);
    campaigns.push(campaign);
  }
  saveUsersToStorage(users);
  state.users = users;
  state.connectedUser = user;
  return data.campaigns.length;
}

// --- Download ---
/** Downloads text as a file. */
export function downloadFile(name, text, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
