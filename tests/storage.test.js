/**
 * AdVantage: storage tests.
 *
 * The storage key convention, an empty browser, corrupt data, a full quota, and clearing only this
 * project's data.
 */

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { resetStorage } from "./helpers/browser.js";
import { STORAGE_KEYS } from "../scripts/core/config.js";
import {
  clearAppStorage,
  loadUsersFromStorage,
  saveUsersToStorage,
} from "../scripts/core/storage.js";

beforeEach(resetStorage);

test("keys follow the name:key:version convention and never collide", () => {
  const keys = Object.values(STORAGE_KEYS);
  assert.equal(new Set(keys).size, keys.length);
  for (const key of keys) assert.match(key, /^advantage:[a-z]+:v1$/);
});

test("an empty browser starts with no users", () => {
  assert.deepEqual(loadUsersFromStorage(), []);
});

test("corrupt or invalid saved data throws instead of being replaced", () => {
  for (const saved of [
    "{not json",
    JSON.stringify({ users: [] }),
    JSON.stringify([{ id: 1 }]),
  ]) {
    localStorage.setItem(STORAGE_KEYS.USERS, saved);
    assert.throws(
      () => loadUsersFromStorage(),
      /could not be read|invalid format/,
    );
    assert.equal(
      localStorage.getItem(STORAGE_KEYS.USERS),
      saved,
      "the saved data is untouched",
    );
  }
});

test("a full storage quota reports that nothing was saved", () => {
  const original = localStorage.setItem;
  localStorage.setItem = () => {
    throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
  };
  try {
    assert.throws(() => saveUsersToStorage([]), /Storage is full/);
  } finally {
    localStorage.setItem = original;
  }
});

test("clearing AdVantage data keeps the data of other projects on the same origin", () => {
  for (const key of Object.values(STORAGE_KEYS)) {
    localStorage.setItem(key, "x");
    sessionStorage.setItem(key, "x");
  }
  localStorage.setItem("bingo-game:v1", "keep");
  localStorage.setItem("battleship-game:v1", "keep");

  clearAppStorage();

  for (const key of Object.values(STORAGE_KEYS)) {
    assert.equal(localStorage.getItem(key), null);
    assert.equal(sessionStorage.getItem(key), null);
  }
  assert.equal(localStorage.getItem("bingo-game:v1"), "keep");
  assert.equal(localStorage.getItem("battleship-game:v1"), "keep");
});
