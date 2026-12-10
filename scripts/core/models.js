/**
 * AdVantage: data models.
 *
 * Pure helpers that create and check users, sessions, campaigns, and assets: password hashing with
 * a per-user salt, session expiry, unique campaign names, and campaign date rules.
 */

import { buildPreviewUrl } from "../utils/urls.js";
import { sanitizeMetadata } from "../utils/media.js";
import { APP_CONSTANTS, DEFAULTS } from "./config.js";
import {
  loadUsersFromStorage,
  loadSessionFromStorage,
  clearSessionFromStorage,
} from "./storage.js";

// --- Crypto Helpers ---
/** A random hex salt from the Web Crypto API. */
export function generateSalt(length = APP_CONSTANTS.SALT_LENGTH) {
  const bytes = new Uint8Array(length);

  crypto.getRandomValues(bytes);

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

/**
 * SHA-256 of a text, as hex.
 *
 * @param {string} text
 * @returns {Promise<string>}
 */
export async function sha256Hex(text) {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);

  return Array.from(new Uint8Array(hashBuffer), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/**
 * Hashes a password with the user's own salt.
 *
 * @param {string} password
 * @param {string} salt
 * @returns {Promise<string>}
 */
export async function hashPasswordWithSalt(password, salt) {
  return sha256Hex(`${password}:${salt}`);
}

// --- Normalization Helpers ---
/** The current time as an ISO string. */
export function createTimestamp() {
  return new Date().toISOString();
}

/** Trims a value and collapses repeated whitespace. */
export function normalizeText(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ");
}

/** `normalizeText`, lowercased, for case-insensitive comparisons. */
export function normalizeLower(value) {
  return normalizeText(value).toLowerCase();
}

/** A trimmed, lowercased slug. */
export function normalizeSlug(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

/** True for an object that is not null or an array. */
export function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// --- User Helpers ---
/**
 * A new user record with an id, the default role and theme, and an empty campaign list.
 *
 * @param {{
 *   username: string;
 *   email: string;
 *   passwordHash: string;
 *   salt: string;
 * }} payload
 * @returns {UserModel}
 */
export function createUser({ username, email, passwordHash, salt }) {
  const now = createTimestamp();

  return {
    id: crypto.randomUUID(),
    username,
    email,
    passwordHash,
    salt,
    role: DEFAULTS.USER_ROLE,
    preferences: {
      theme: DEFAULTS.THEME,
    },
    createdAt: now,
    updatedAt: now,
    campaignsList: [],
  };
}

/** The user with this username (case-insensitive), or null. */
export function findUserByUsername(users, username) {
  const target = normalizeLower(username);

  return users.find((user) => normalizeLower(user.username) === target) || null;
}

/** The user with this email (case-insensitive), or null. */
export function findUserByEmail(users, email) {
  const target = normalizeLower(email);

  return users.find((user) => normalizeLower(user.email) === target) || null;
}

/**
 * True for a session that has all its fields and has not expired.
 *
 * @param {SessionModel | null} session
 * @returns {boolean}
 */
export function isSessionValid(session) {
  return (
    session &&
    typeof session.username === "string" &&
    typeof session.userId === "string" &&
    Number.isFinite(session.loggedInAt) &&
    session.expiresAt > session.loggedInAt &&
    typeof session.expiresAt === "number" &&
    Date.now() < session.expiresAt
  );
}

/**
 * A session for this user that expires after SESSION_TTL_MS.
 *
 * @param {UserModel} user
 * @returns {SessionModel}
 */
export function createSession(user) {
  const now = Date.now();

  return {
    username: user.username,
    userId: user.id,
    loggedInAt: now,
    expiresAt: now + APP_CONSTANTS.SESSION_TTL_MS,
  };
}

// --- Campaign Helpers ---
/** The user's campaign list, created if it is missing. */
export function ensureCampaignsList(user) {
  if (!user.campaignsList) {
    user.campaignsList = [];
  }

  return user.campaignsList;
}

/** The campaign's asset lists, created if missing, with every asset's metadata sanitized. */
export function ensureAssetsContainer(campaign) {
  campaign.assets ||= {};
  campaign.assets.landingPages ||= [];
  campaign.assets.newsletters ||= [];
  campaign.assets.banners ||= [];

  for (const [type, list] of Object.entries(campaign.assets)) {
    if (!Array.isArray(list)) continue;
    for (const asset of list) {
      if (asset.meta) asset.meta = sanitizeMetadata(asset.meta);
      if (asset.url && typeof window !== "undefined")
        asset.url = buildPreviewUrl(
          type,
          campaign.id,
          asset.id,
          asset.meta?.slug || "",
        );
    }
  }
  return campaign.assets;
}

/**
 * Maps an asset type, or one of its other names (landing, email, banner), to its list key on the
 * campaign. Throws for an unknown type.
 *
 * @param {string} assetType
 * @returns {'landingPages' | 'newsletters' | 'banners'}
 * @throws {Error}
 */
export function resolveAssetKey(assetType) {
  const assetMap = {
    landingPages: "landingPages",
    landing: "landingPages",
    newsletter: "newsletters",
    newsletters: "newsletters",
    email: "newsletters",
    emails: "newsletters",
    banner: "banners",
    banners: "banners",
  };

  const key = assetMap[assetType];

  if (!key) {
    throw new Error("Invalid asset type");
  }

  return key;
}

/**
 * Points a copied campaign's internal links at the new asset ids: a newsletter button can open a
 * landing page, and a landing page can show a banner. Links to assets that were not copied are
 * cleared.
 *
 * @param {CampaignModel} campaign
 * @param {Map<string, string>} idMap - old asset id to new asset id
 */
export function remapAssetLinks(campaign, idMap) {
  for (const asset of campaign.assets.newsletters) {
    const cta = asset.meta?.content?.cta;
    if (cta?.landingId) cta.landingId = idMap.get(cta.landingId) || "";
  }

  for (const asset of campaign.assets.landingPages) {
    const banners = asset.meta?.banners;
    if (banners?.heroBannerId)
      banners.heroBannerId = idMap.get(banners.heroBannerId) || "";
  }
}

/**
 * The name itself if no campaign uses it, otherwise "Name (Copy)", "Name (Copy 2)", and so on
 * (case-insensitive).
 */
export function generateUniqueCampaignName(baseName, campaigns) {
  const base = normalizeText(baseName) || "Untitled campaign";
  const existingNames = new Set(
    campaigns.map((campaign) => normalizeLower(campaign.name)),
  );

  if (!existingNames.has(base.toLowerCase())) {
    return base;
  }

  let copyName = `${base} (Copy)`;

  if (!existingNames.has(copyName.toLowerCase())) {
    return copyName;
  }

  let counter = 2;

  while (true) {
    copyName = `${base} (Copy ${counter})`;

    if (!existingNames.has(copyName.toLowerCase())) {
      return copyName;
    }

    counter += 1;
  }
}

/**
 * Throws unless both dates are set and valid, the end is not before the start, and the end is still
 * in the future.
 *
 * @param {{
 *   startDate: string;
 *   endDate: string;
 * }}
 * @throws {Error}
 */
export function validateCampaignDates({ startDate, endDate }) {
  if (!startDate || !endDate) {
    throw new Error("Start and end dates are required for non-draft campaigns");
  }

  const start = new Date(startDate);
  const end = new Date(endDate);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error("Invalid dates");
  }

  const normalizedStart = new Date(start.getTime());
  const normalizedEnd = new Date(end.getTime());

  normalizedStart.setSeconds(0, 0);
  normalizedEnd.setSeconds(0, 0);

  if (normalizedEnd < normalizedStart) {
    throw new Error("End date cannot be before start date");
  }

  const now = new Date();

  now.setSeconds(0, 0);

  if (normalizedEnd <= now) {
    throw new Error("End date must be in the future");
  }
}

/**
 * A new campaign record with an id and empty asset lists. A draft has no dates.
 *
 * @param {{
 *   name: string;
 *   startDate: string;
 *   endDate: string;
 *   description?: string;
 *   isDraft?: boolean;
 * }} payload
 * @returns {CampaignModel}
 */
export function createCampaignModel({
  name,
  startDate,
  endDate,
  description = "",
  isDraft = false,
}) {
  const now = createTimestamp();

  return {
    id: crypto.randomUUID(),
    name,
    description: String(description || "").trim(),
    startDate: isDraft ? null : startDate,
    endDate: isDraft ? null : endDate,
    isDraft: !!isDraft,
    archived: false,
    createdAt: now,
    updatedAt: now,
    assets: {
      landingPages: [],
      newsletters: [],
      banners: [],
    },
  };
}

/**
 * A new asset record with an id and timestamps.
 *
 * @param {{
 *   name: string;
 *   url?: string | null;
 *   meta?: object;
 * }} payload
 * @returns {CampaignAsset}
 */
export function createAssetModel({ name, url = null, meta }) {
  const now = createTimestamp();

  return {
    id: crypto.randomUUID(),
    name,
    url,
    ...(meta ? { meta } : {}),
    createdAt: now,
    updatedAt: now,
  };
}

// --- Current User Helpers ---
/**
 * Loads the saved users and finds the signed-in one.
 * @returns {{ users: object[], index: number }}
 */
export function loadAndFindCurrentUser(connectedUser) {
  if (!connectedUser) {
    throw new Error("No connected user");
  }

  const users = loadUsersFromStorage();
  const index = users.findIndex((user) => user.id === connectedUser.id);

  if (index === -1) {
    throw new Error("User not found");
  }

  ensureCampaignsList(users[index]);

  return { users, index };
}

/**
 * Reloads the users and the session from storage. An expired session, or one whose user is gone, is
 * cleared.
 *
 * @param {typeof appState} appStateRef
 */
export function syncStateFromStorage(appStateRef) {
  appStateRef.users = loadUsersFromStorage();

  const session = loadSessionFromStorage();

  if (!isSessionValid(session)) {
    clearSessionFromStorage();
    appStateRef.connectedUser = null;
    return;
  }

  const user = findUserByUsername(appStateRef.users, session.username);

  if (!user || user.id !== session.userId) {
    clearSessionFromStorage();
    appStateRef.connectedUser = null;
    return;
  }

  ensureCampaignsList(user).forEach((campaign) => {
    ensureAssetsContainer(campaign);
  });

  appStateRef.connectedUser = user;
}
