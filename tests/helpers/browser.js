/**
 * AdVantage: browser storage for tests in Node.
 *
 * The core modules read localStorage and sessionStorage, which Node does not have. Importing this
 * file first installs an in-memory version of both on globalThis. Node already provides crypto,
 * TextEncoder, and structuredClone, so the real hashing and id code runs in the tests.
 */

class MemoryStorage {
  #data = new Map();

  get length() {
    return this.#data.size;
  }

  key(index) {
    return [...this.#data.keys()][index] ?? null;
  }

  getItem(key) {
    return this.#data.has(key) ? this.#data.get(key) : null;
  }

  setItem(key, value) {
    this.#data.set(key, String(value));
  }

  removeItem(key) {
    this.#data.delete(key);
  }

  clear() {
    this.#data.clear();
  }
}

globalThis.localStorage = new MemoryStorage();
globalThis.sessionStorage = new MemoryStorage();

/** Empties both stores, so every test starts from a fresh browser. */
export function resetStorage() {
  localStorage.clear();
  sessionStorage.clear();
}
