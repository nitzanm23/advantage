/**
 * AdVantage: sample workspace.
 *
 * Signs in a local demo visitor and creates one template campaign, so reviewers can explore the
 * workspace in one click.
 */

import { appState } from "../core/app-state.js";
import { createTemplateCampaign } from "./template-service.js";

/**
 * Signs in the shared demo account (created on first use) and gives it a sample campaign if it has
 * none.
 */
export async function openDemoWorkspace() {
  appState.init();
  const username = "demo_visitor";
  const password = "DemoVisitor!42";
  if (!appState.users.some((user) => user.username === username)) {
    await appState.registerUser({
      username,
      email: "visitor@advantage.example",
      password,
    });
  }
  await appState.loginUser(username, password);
  if (!appState.getCampaigns().length)
    await createTemplateCampaign(appState, "launch");
}
