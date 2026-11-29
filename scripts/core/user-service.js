/**
 * AdVantage: accounts.
 *
 * Register, log in, log out, and reset a password in this local demo. Passwords are validated,
 * salted, and hashed with SHA-256; only the hash is saved.
 */

import { REGEX_PATTERNS, ENV } from "./config.js";
import {
  loadUsersFromStorage,
  saveUsersToStorage,
  saveSessionToStorage,
  clearSessionFromStorage,
} from "./storage.js";
import {
  generateSalt,
  hashPasswordWithSalt,
  createTimestamp,
  normalizeText,
  normalizeLower,
  isPlainObject,
  createUser,
  findUserByUsername,
  findUserByEmail,
  createSession,
} from "./models.js";

export const userService = {
  // --- Validation Helpers ---
  validateUsername(username) {
    return REGEX_PATTERNS.USERNAME.test(normalizeText(username));
  },

  validatePassword(password) {
    return REGEX_PATTERNS.PASSWORD.test(String(password || "").trim());
  },

  validateEmail(email) {
    return REGEX_PATTERNS.EMAIL.test(String(email || "").trim());
  },

  // --- Session Helpers ---
  get isLoggedIn() {
    return !!this.connectedUser;
  },

  logout() {
    clearSessionFromStorage();
    this.connectedUser = null;
  },

  // --- Authentication API ---
  async registerUser({ username, email, password }) {
    const cleanUsername = normalizeText(username);
    const cleanEmail = String(email || "")
      .trim()
      .toLowerCase();
    const cleanPassword = String(password || "").trim();

    if (!this.validateUsername(cleanUsername)) {
      throw new Error("Invalid username");
    }

    if (!this.validateEmail(cleanEmail)) {
      throw new Error("Invalid email");
    }

    if (!this.validatePassword(cleanPassword)) {
      throw new Error("Invalid password");
    }

    const users = loadUsersFromStorage();

    if (findUserByUsername(users, cleanUsername)) {
      throw new Error("Username already exists");
    }

    if (findUserByEmail(users, cleanEmail)) {
      throw new Error("Email already registered");
    }

    const salt = generateSalt();
    const passwordHash = await hashPasswordWithSalt(cleanPassword, salt);

    const user = createUser({
      username: cleanUsername,
      email: cleanEmail,
      passwordHash,
      salt,
    });

    users.push(user);
    saveUsersToStorage(users);

    this.users = users;

    return {
      id: user.id,
      username: user.username,
      email: user.email,
    };
  },

  async loginUser(usernameOrPayload, passwordArg) {
    const username = isPlainObject(usernameOrPayload)
      ? usernameOrPayload.username
      : usernameOrPayload;

    const password = isPlainObject(usernameOrPayload)
      ? usernameOrPayload.password
      : passwordArg;

    const cleanUsername = normalizeText(username);
    const cleanPassword = String(password || "").trim();

    const users = loadUsersFromStorage();
    const user = findUserByUsername(users, cleanUsername);

    if (!user || !user.salt || !user.passwordHash) {
      throw new Error("Invalid username or password");
    }

    const candidateHash = await hashPasswordWithSalt(cleanPassword, user.salt);

    if (candidateHash !== user.passwordHash) {
      throw new Error("Invalid username or password");
    }

    const session = createSession(user);

    saveSessionToStorage(session);

    this.users = users;
    this.connectedUser = user;

    return {
      id: user.id,
      username: user.username,
      email: user.email,
    };
  },

  async resetPasswordByEmail({ email, newPassword }) {
    if (ENV.MODE !== "demo")
      throw new Error("Local password reset is available only in demo mode.");
    const cleanEmail = String(email || "")
      .trim()
      .toLowerCase();
    const cleanPassword = String(newPassword || "").trim();

    if (!this.validateEmail(cleanEmail)) {
      throw new Error("Invalid email");
    }

    if (!this.validatePassword(cleanPassword)) {
      throw new Error("Invalid password");
    }

    const users = loadUsersFromStorage();
    const userIndex = users.findIndex(
      (user) => normalizeLower(user.email) === cleanEmail,
    );

    if (userIndex === -1) {
      throw new Error("Email not found");
    }

    const salt = generateSalt();
    const passwordHash = await hashPasswordWithSalt(cleanPassword, salt);

    users[userIndex] = {
      ...users[userIndex],
      salt,
      passwordHash,
      updatedAt: createTimestamp(),
    };

    saveUsersToStorage(users);

    this.users = users;

    if (this.connectedUser?.id === users[userIndex].id) {
      this.connectedUser = users[userIndex];
    }

    return {
      id: users[userIndex].id,
      username: users[userIndex].username,
      email: users[userIndex].email,
    };
  },
};
