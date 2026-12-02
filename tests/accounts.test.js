/**
 * AdVantage: account tests.
 *
 * Registration with salted hashes, validation, login and 24-hour sessions, logout, and password
 * reset.
 */

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { resetStorage } from "./helpers/browser.js";
import { appState } from "../scripts/core/app-state.js";
import { STORAGE_KEYS } from "../scripts/core/config.js";
import { createSession, isSessionValid } from "../scripts/core/models.js";

const PASSWORD = "Demo#2026a";
const savedUsers = () => JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS));

beforeEach(() => {
  resetStorage();
  appState.users = [];
  appState.connectedUser = null;
});

test("registration saves a salted hash, never the password", async () => {
  await appState.registerUser({
    username: "nitzan",
    email: "N@Example.com",
    password: PASSWORD,
  });

  const [user] = savedUsers();
  assert.equal(user.username, "nitzan");
  assert.equal(user.email, "n@example.com", "emails are stored in lower case");
  assert.match(user.salt, /^[0-9a-f]{32}$/, "16 random bytes as hex");
  assert.match(user.passwordHash, /^[0-9a-f]{64}$/, "a SHA-256 digest");
  assert.ok(!JSON.stringify(user).includes(PASSWORD));
});

test("two users with the same password get different hashes", async () => {
  await appState.registerUser({
    username: "first",
    email: "a@example.com",
    password: PASSWORD,
  });
  await appState.registerUser({
    username: "second",
    email: "b@example.com",
    password: PASSWORD,
  });

  const [first, second] = savedUsers();
  assert.notEqual(first.salt, second.salt);
  assert.notEqual(first.passwordHash, second.passwordHash);
});

test("registration rejects invalid fields and duplicates", async () => {
  const valid = {
    username: "nitzan",
    email: "n@example.com",
    password: PASSWORD,
  };
  const cases = [
    [{ ...valid, username: "bad name!" }, /Invalid username/],
    [{ ...valid, email: "not-an-email" }, /Invalid email/],
    [{ ...valid, password: "short1!" }, /Invalid password/],
    [{ ...valid, password: "alllowercase1!" }, /Invalid password/],
  ];
  for (const [payload, error] of cases) {
    await assert.rejects(appState.registerUser(payload), error);
  }

  await appState.registerUser(valid);
  await assert.rejects(
    appState.registerUser({
      ...valid,
      username: "NITZAN",
      email: "other@example.com",
    }),
    /Username already exists/,
    "usernames are unique regardless of case",
  );
  await assert.rejects(
    appState.registerUser({ ...valid, username: "other" }),
    /Email already registered/,
  );
});

test("login checks the password and saves a 24-hour session", async () => {
  await appState.registerUser({
    username: "nitzan",
    email: "n@example.com",
    password: PASSWORD,
  });

  await assert.rejects(
    appState.loginUser("nitzan", "Wrong#2026a"),
    /Invalid username or password/,
  );
  await assert.rejects(
    appState.loginUser("nobody", PASSWORD),
    /Invalid username or password/,
  );
  assert.equal(appState.isLoggedIn, false);

  await appState.loginUser("nitzan", PASSWORD);
  assert.equal(appState.isLoggedIn, true);

  const session = JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSION));
  assert.equal(session.username, "nitzan");
  assert.equal(session.expiresAt - session.loggedInAt, 24 * 60 * 60 * 1000);
});

test("a session restores the user after a reload, until it expires or is tampered with", async () => {
  await appState.registerUser({
    username: "nitzan",
    email: "n@example.com",
    password: PASSWORD,
  });
  await appState.loginUser("nitzan", PASSWORD);

  appState.connectedUser = null;
  appState.init();
  assert.equal(appState.connectedUser?.username, "nitzan", "valid session");

  const session = JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSION));
  for (const tampered of [
    { ...session, expiresAt: Date.now() - 1 },
    { ...session, userId: "someone-else" },
    { ...session, loggedInAt: "yesterday" },
  ]) {
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(tampered));
    sessionStorage.clear();
    appState.init();
    assert.equal(appState.connectedUser, null);
    assert.equal(
      localStorage.getItem(STORAGE_KEYS.SESSION),
      null,
      "a bad session is removed",
    );
  }
});

test("isSessionValid accepts only a well-formed, unexpired session", () => {
  const session = createSession({ id: "user-1", username: "nitzan" });
  assert.equal(isSessionValid(session), true);
  assert.ok(!isSessionValid(null));
  assert.ok(!isSessionValid({ ...session, expiresAt: Date.now() - 1 }));
  assert.ok(
    !isSessionValid({ ...session, expiresAt: String(session.expiresAt) }),
  );
  assert.ok(!isSessionValid({ ...session, username: 42 }));
});

test("logout clears the session from both stores", async () => {
  await appState.registerUser({
    username: "nitzan",
    email: "n@example.com",
    password: PASSWORD,
  });
  await appState.loginUser("nitzan", PASSWORD);
  appState.logout();

  assert.equal(appState.isLoggedIn, false);
  assert.equal(localStorage.getItem(STORAGE_KEYS.SESSION), null);
  assert.equal(sessionStorage.getItem(STORAGE_KEYS.SESSION), null);
});

test("password reset replaces the salt and hash, and the new password works", async () => {
  await appState.registerUser({
    username: "nitzan",
    email: "n@example.com",
    password: PASSWORD,
  });
  const before = savedUsers()[0];

  await assert.rejects(
    appState.resetPasswordByEmail({
      email: "nobody@example.com",
      newPassword: "Next#2026b",
    }),
    /Email not found/,
  );
  await appState.resetPasswordByEmail({
    email: "N@example.com",
    newPassword: "Next#2026b",
  });

  const after = savedUsers()[0];
  assert.notEqual(after.salt, before.salt);
  assert.notEqual(after.passwordHash, before.passwordHash);
  await assert.rejects(appState.loginUser("nitzan", PASSWORD));
  await appState.loginUser("nitzan", "Next#2026b");
});
