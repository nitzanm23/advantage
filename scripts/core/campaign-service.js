/**
 * AdVantage: campaigns and assets.
 *
 * Create, update, duplicate, renew, and delete campaigns and their assets for the signed-in user.
 * Every change is validated, then written to storage in one save.
 */

import { sanitizeMetadata, safeUrl } from "../utils/media.js";
import { saveUsersToStorage } from "./storage.js";
import {
  createTimestamp,
  normalizeText,
  normalizeLower,
  normalizeSlug,
  isPlainObject,
  ensureCampaignsList,
  ensureAssetsContainer,
  resolveAssetKey,
  generateUniqueCampaignName,
  validateCampaignDates,
  createCampaignModel,
  createAssetModel,
  loadAndFindCurrentUser,
  remapAssetLinks,
} from "./models.js";

export const campaignService = {
  // --- Campaign API ---
  getUserCampaignsList() {
    if (!this.connectedUser) return [];

    return ensureCampaignsList(this.connectedUser);
  },

  getCampaigns() {
    return this.getUserCampaignsList();
  },

  createCampaign({
    name,
    startDate,
    endDate,
    description = "",
    isDraft = false,
  }) {
    const cleanName = normalizeText(name);

    if (!cleanName) {
      throw new Error("Campaign name is required");
    }

    const { users, index } = loadAndFindCurrentUser(this.connectedUser);
    const campaigns = ensureCampaignsList(users[index]);

    const nameTaken = campaigns.some(
      (campaign) => normalizeLower(campaign.name) === cleanName.toLowerCase(),
    );

    if (nameTaken) {
      throw new Error("Campaign name already exists");
    }

    if (!isDraft) {
      validateCampaignDates({ startDate, endDate });
    }

    const campaign = createCampaignModel({
      name: cleanName,
      startDate,
      endDate,
      description,
      isDraft,
    });

    ensureAssetsContainer(campaign);

    campaigns.push(campaign);
    saveUsersToStorage(users);

    this.users = users;
    this.connectedUser = users[index];

    return campaign;
  },

  getCampaignById(campaignId) {
    if (!this.connectedUser) return null;

    const campaigns = ensureCampaignsList(this.connectedUser);
    const campaign = campaigns.find((item) => item.id === campaignId) || null;

    if (campaign) {
      ensureAssetsContainer(campaign);
    }

    return campaign;
  },

  updateCampaignMeta(campaignId, updates = {}) {
    const { users, index } = loadAndFindCurrentUser(this.connectedUser);
    const campaigns = ensureCampaignsList(users[index]);
    const campaignIndex = campaigns.findIndex(
      (campaign) => campaign.id === campaignId,
    );

    if (campaignIndex === -1) {
      throw new Error("Campaign not found");
    }

    const allowed = [
      "name",
      "description",
      "startDate",
      "endDate",
      "isDraft",
      "archived",
      "lastExportedAt",
    ];
    const nextUpdates = Object.fromEntries(
      Object.entries(updates).filter(([key]) => allowed.includes(key)),
    );

    if (
      "lastExportedAt" in nextUpdates &&
      !Number.isFinite(Date.parse(nextUpdates.lastExportedAt))
    )
      throw new Error("Invalid export date.");

    if (typeof nextUpdates.name === "string") {
      const cleanName = normalizeText(nextUpdates.name);

      if (!cleanName) {
        throw new Error("Campaign name is required");
      }

      const conflict = campaigns.some(
        (campaign, indexInList) =>
          indexInList !== campaignIndex &&
          normalizeLower(campaign.name) === cleanName.toLowerCase(),
      );

      if (conflict) {
        throw new Error("Campaign name already exists");
      }

      nextUpdates.name = cleanName;
    }

    if (nextUpdates.isDraft) {
      nextUpdates.startDate = null;
      nextUpdates.endDate = null;
    }

    const nextDraft = nextUpdates.isDraft ?? campaigns[campaignIndex].isDraft;
    if (
      !nextDraft &&
      ("isDraft" in nextUpdates || nextUpdates.startDate || nextUpdates.endDate)
    ) {
      const startDate =
        nextUpdates.startDate ?? campaigns[campaignIndex].startDate;
      const endDate = nextUpdates.endDate ?? campaigns[campaignIndex].endDate;

      validateCampaignDates({ startDate, endDate });
    }

    campaigns[campaignIndex] = {
      ...campaigns[campaignIndex],
      ...nextUpdates,
      ...(!("lastExportedAt" in nextUpdates) ? { lastExportedAt: null } : {}),
      updatedAt: nextUpdates.lastExportedAt || createTimestamp(),
    };

    ensureAssetsContainer(campaigns[campaignIndex]);
    saveUsersToStorage(users);

    this.users = users;
    this.connectedUser = users[index];

    return campaigns[campaignIndex];
  },

  deleteCampaign(campaignId) {
    const { users, index } = loadAndFindCurrentUser(this.connectedUser);
    const campaigns = ensureCampaignsList(users[index]);

    users[index].campaignsList = campaigns.filter(
      (campaign) => campaign.id !== campaignId,
    );

    saveUsersToStorage(users);

    this.users = users;
    this.connectedUser = users[index];

    return users[index].campaignsList;
  },

  duplicateCampaign(campaignId) {
    const { users, index } = loadAndFindCurrentUser(this.connectedUser);
    const campaigns = ensureCampaignsList(users[index]);
    const originalCampaign = campaigns.find(
      (campaign) => campaign.id === campaignId,
    );

    if (!originalCampaign) {
      throw new Error("Campaign not found");
    }

    ensureAssetsContainer(originalCampaign);

    const now = createTimestamp();
    const clonedCampaign = structuredClone(originalCampaign);

    clonedCampaign.id = crypto.randomUUID();
    delete clonedCampaign.lastExportedAt;
    clonedCampaign.name = generateUniqueCampaignName(
      originalCampaign.name,
      campaigns,
    );
    clonedCampaign.createdAt = now;
    clonedCampaign.updatedAt = now;

    ensureAssetsContainer(clonedCampaign);
    const idMap = new Map();
    for (const list of Object.values(clonedCampaign.assets)) {
      for (const asset of list) {
        const old = asset.id;
        asset.id = crypto.randomUUID();
        idMap.set(old, asset.id);
        asset.url = null;
        asset.meta = { ...asset.meta, status: "draft" };
      }
    }
    remapAssetLinks(clonedCampaign, idMap);

    campaigns.push(clonedCampaign);
    saveUsersToStorage(users);

    this.users = users;
    this.connectedUser = users[index];

    return clonedCampaign;
  },

  // --- Campaign Asset API ---
  addCampaignAsset(campaignId, assetType, payload = {}) {
    const { users, index } = loadAndFindCurrentUser(this.connectedUser);
    const campaigns = ensureCampaignsList(users[index]);
    const campaignIndex = campaigns.findIndex(
      (campaign) => campaign.id === campaignId,
    );

    if (campaignIndex === -1) {
      throw new Error("Campaign not found");
    }

    const campaign = campaigns[campaignIndex];
    const assetsContainer = ensureAssetsContainer(campaign);
    const key = resolveAssetKey(assetType);
    const assets = assetsContainer[key];

    const cleanName = normalizeText(payload.name);

    if (!cleanName) {
      throw new Error("Asset name is required");
    }

    const nameTaken = assets.some(
      (asset) => normalizeLower(asset.name) === cleanName.toLowerCase(),
    );

    if (nameTaken) {
      throw new Error("Asset name already exists in this section");
    }

    const url =
      typeof payload.url === "string" && payload.url.trim()
        ? safeUrl(payload.url) || null
        : null;
    const meta = isPlainObject(payload.meta)
      ? sanitizeMetadata(payload.meta)
      : undefined;

    if (key === "landingPages" && meta?.slug) {
      const targetSlug = normalizeSlug(meta.slug);

      const slugTaken = assets.some((asset) => {
        const slug = asset?.meta?.slug;
        return slug && normalizeSlug(slug) === targetSlug;
      });

      if (slugTaken) {
        throw new Error("Landing page slug already exists in this campaign");
      }
    }

    const asset = createAssetModel({
      name: cleanName,
      url,
      meta,
    });

    assets.push(asset);
    campaign.updatedAt = createTimestamp();
    campaign.lastExportedAt = null;

    saveUsersToStorage(users);

    this.users = users;
    this.connectedUser = users[index];

    return asset;
  },

  createCampaignAsset(campaignId, assetType, payload = {}) {
    return this.addCampaignAsset(campaignId, assetType, payload);
  },

  updateCampaignAsset(campaignId, assetType, assetId, updates = {}) {
    const { users, index } = loadAndFindCurrentUser(this.connectedUser);
    const campaigns = ensureCampaignsList(users[index]);
    const campaignIndex = campaigns.findIndex(
      (campaign) => campaign.id === campaignId,
    );

    if (campaignIndex === -1) {
      throw new Error("Campaign not found");
    }

    const campaign = campaigns[campaignIndex];
    const assetsContainer = ensureAssetsContainer(campaign);
    const key = resolveAssetKey(assetType);
    const assets = assetsContainer[key];
    const assetIndex = assets.findIndex((asset) => asset.id === assetId);

    if (assetIndex === -1) {
      throw new Error("Asset not found");
    }

    const currentAsset = assets[assetIndex];

    let nextName = currentAsset.name;

    if (typeof updates.name === "string") {
      const cleanName = normalizeText(updates.name);

      if (!cleanName) {
        throw new Error("Asset name is required");
      }

      const duplicateName = assets.some((asset, indexInList) => {
        if (indexInList === assetIndex) return false;
        return normalizeLower(asset.name) === cleanName.toLowerCase();
      });

      if (duplicateName) {
        throw new Error("Asset name already exists in this section");
      }

      nextName = cleanName;
    }

    let nextUrl = currentAsset.url;

    if (typeof updates.url === "string") {
      const cleanUrl = safeUrl(updates.url);
      nextUrl = cleanUrl || null;
    }

    const currentMeta = isPlainObject(currentAsset.meta)
      ? currentAsset.meta
      : null;
    const incomingMeta = isPlainObject(updates.meta)
      ? sanitizeMetadata(updates.meta)
      : null;
    const nextMeta =
      currentMeta || incomingMeta
        ? { ...(currentMeta || {}), ...(incomingMeta || {}) }
        : undefined;

    if (key === "landingPages") {
      const candidateSlug = incomingMeta?.slug ?? currentMeta?.slug ?? null;

      if (candidateSlug) {
        const targetSlug = normalizeSlug(candidateSlug);

        const duplicateSlug = assets.some((asset, indexInList) => {
          if (indexInList === assetIndex) return false;

          const slug = asset?.meta?.slug;
          return slug && normalizeSlug(slug) === targetSlug;
        });

        if (duplicateSlug) {
          throw new Error("Landing page slug already exists in this campaign");
        }
      }
    }

    assets[assetIndex] = {
      ...currentAsset,
      name: nextName,
      url: nextUrl,
      meta: nextMeta,
      updatedAt: createTimestamp(),
    };

    campaign.updatedAt = createTimestamp();
    campaign.lastExportedAt = null;

    saveUsersToStorage(users);

    this.users = users;
    this.connectedUser = users[index];

    return assets[assetIndex];
  },

  deleteCampaignAsset(campaignId, assetType, assetId) {
    const { users, index } = loadAndFindCurrentUser(this.connectedUser);
    const campaigns = ensureCampaignsList(users[index]);
    const campaignIndex = campaigns.findIndex(
      (campaign) => campaign.id === campaignId,
    );

    if (campaignIndex === -1) {
      throw new Error("Campaign not found");
    }

    const campaign = campaigns[campaignIndex];
    const assetsContainer = ensureAssetsContainer(campaign);
    const key = resolveAssetKey(assetType);

    assetsContainer[key] = assetsContainer[key].filter(
      (asset) => asset.id !== assetId,
    );
    campaign[key] = assetsContainer[key];
    campaign.updatedAt = createTimestamp();
    campaign.lastExportedAt = null;

    saveUsersToStorage(users);

    this.users = users;
    this.connectedUser = users[index];

    return assetsContainer[key];
  },

  getCampaignAsset(campaignId, assetType, assetId) {
    if (!this.connectedUser) return null;

    const campaigns = ensureCampaignsList(this.connectedUser);
    const campaign = campaigns.find((item) => item.id === campaignId);

    if (!campaign) return null;

    const assetsContainer = ensureAssetsContainer(campaign);
    const key = resolveAssetKey(assetType);

    return assetsContainer[key].find((asset) => asset.id === assetId) || null;
  },
};
