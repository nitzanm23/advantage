/**
 * AdVantage: browser storage.
 *
 * The only module that reads and writes localStorage and sessionStorage. A corrupt or blocked store
 * throws a clear error instead of silently replacing the saved workspace.
 */

import { STORAGE_KEYS } from "./config.js";

/** A failed or corrupt read must never silently overwrite a user's workspace. */
export function safeParse(json, fallback) {
  if (!json) return fallback;
  try {
    return JSON.parse(json);
  } catch {
    throw new Error(
      "Saved data could not be read. Export a backup before clearing browser data.",
    );
  }
}
function get(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    throw new Error(
      "Browser storage is unavailable. Enable site storage or use a regular browsing window.",
    );
  }
}
export function loadUsersFromStorage() {
  const users = safeParse(get(localStorage, STORAGE_KEYS.USERS), []);
  if (
    !Array.isArray(users) ||
    users.some(
      (user) =>
        !user ||
        typeof user.id !== "string" ||
        typeof user.username !== "string",
    )
  ) {
    throw new Error(
      "The saved workspace has an invalid format. Restore a valid backup.",
    );
  }
  return users;
}
export function saveUsersToStorage(users) {
  const json = JSON.stringify(users);
  try {
    localStorage.setItem(STORAGE_KEYS.USERS, json);
  } catch (error) {
    if (error?.name === "QuotaExceededError" || error?.code === 22) {
      throw new Error(
        "Storage is full. Your changes were not saved. Export a backup, then remove unused images or assets.",
      );
    }
    throw new Error(
      "The workspace could not be saved. Check browser storage permissions; your changes were not saved.",
    );
  }
  if (
    typeof window !== "undefined" &&
    typeof window.dispatchEvent === "function"
  )
    queueMicrotask(() =>
      window.dispatchEvent(new CustomEvent("workspace:changed")),
    );
}
export function loadSessionFromStorage() {
  let raw = null;
  try {
    raw = sessionStorage.getItem(STORAGE_KEYS.SESSION);
  } catch {
    /* Local fallback is allowed. */
  }
  if (!raw) raw = get(localStorage, STORAGE_KEYS.SESSION);
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export function saveSessionToStorage(session) {
  const json = JSON.stringify(session);
  try {
    localStorage.setItem(STORAGE_KEYS.SESSION, json);
  } catch {
    throw new Error(
      "Sign-in could not be saved. Enable browser storage and try again.",
    );
  }
  try {
    sessionStorage.setItem(STORAGE_KEYS.SESSION, json);
  } catch {
    /* Persistent session already saved. */
  }
}
export function clearSessionFromStorage() {
  try {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
  } catch {
    /* Storage may be blocked. */
  }
  try {
    sessionStorage.removeItem(STORAGE_KEYS.SESSION);
  } catch {
    /* Storage may be blocked. */
  }
}

/** Removes only this project's keys: other projects on the same origin keep their data. */
export function clearAppStorage() {
  for (const key of Object.values(STORAGE_KEYS)) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* Storage may be blocked. */
    }
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* Storage may be blocked. */
    }
  }
}
