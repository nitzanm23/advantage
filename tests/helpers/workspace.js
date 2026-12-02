/**
 * AdVantage: a signed-in workspace for tests.
 *
 * Registers and logs in a user through the real user service, so campaign tests start from the
 * same state as a visitor who just signed in.
 */

import { resetStorage } from "./browser.js";
import { appState } from "../../scripts/core/app-state.js";

export const PASSWORD = "Demo#2026a";

export async function signedInWorkspace(username = "nitzan") {
  resetStorage();
  appState.users = [];
  appState.connectedUser = null;
  await appState.registerUser({
    username,
    email: `${username}@example.com`,
    password: PASSWORD,
  });
  await appState.loginUser(username, PASSWORD);
  return appState;
}

/** A date `days` from now, in the format of the campaign date inputs. */
export function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16);
}
