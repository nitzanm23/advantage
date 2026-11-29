/**
 * AdVantage: application state.
 *
 * One object that the pages use for everything: the signed-in user, the saved users, and the user
 * and campaign services. It reloads from storage on init().
 */

import { loadUsersFromStorage, saveUsersToStorage } from "./storage.js";
import {
  ensureCampaignsList,
  ensureAssetsContainer,
  syncStateFromStorage,
} from "./models.js";
import { userService } from "./user-service.js";
import { campaignService } from "./campaign-service.js";

export const appState = {
  users: [],
  connectedUser: null,

  // --- Initialization ---
  init() {
    syncStateFromStorage(this);
  },

  persist() {
    saveUsersToStorage(this.users);
  },

  refreshConnectedUser() {
    if (!this.connectedUser) return;

    this.users = loadUsersFromStorage();

    const latestUser =
      this.users.find((user) => user.id === this.connectedUser.id) || null;

    if (latestUser) {
      ensureCampaignsList(latestUser).forEach((campaign) => {
        ensureAssetsContainer(campaign);
      });
    }

    this.connectedUser = latestUser;
  },

  ...userService,
  ...campaignService,
  get isLoggedIn() {
    return !!this.connectedUser;
  },
};
