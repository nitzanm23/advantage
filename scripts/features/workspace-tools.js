/**
 * AdVantage: workspace tools.
 *
 * The "Workspace tools" panel on workspace pages: download a JSON backup, restore one, and export a
 * campaign as HTML.
 */

import { appState } from "../core/app-state.js";
import { createBackup, restoreBackup, downloadFile } from "./backup.js";
import { exportCampaignHtml } from "./exporter.js";
import { confirmAction, notify } from "../components/ui.js";
import { runWhenDomReady } from "../utils/dom.js";

/** Exports a campaign as an HTML file named after it. */
export function downloadCampaign(campaignId) {
  const campaign = appState.getCampaignById(campaignId);
  if (!campaign) throw new Error("Choose a campaign first.");
  const fileName = (
    campaign.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "campaign"
  ).slice(0, 70);
  downloadFile(`${fileName}.html`, exportCampaignHtml(campaign), "text/html");
  const timestamp = new Date().toISOString();
  try {
    appState.updateCampaignMeta(campaign.id, { lastExportedAt: timestamp });
  } catch {
    notify("HTML downloaded, but the export date could not be saved.", {
      error: true,
    });
  }
  notify(
    "Campaign HTML downloaded. External images still need an internet connection.",
  );
}

function init() {
  if (!document.querySelector(".dashboard-page,.campaigns-page,.campaign-page"))
    return;
  appState.init();
  if (!appState.connectedUser) return;
  const main =
    document.querySelector("main > .content") || document.querySelector("main");
  if (!main) return;
  const panel = document.createElement("details");
  panel.className = "workspace-tools workspace-tools--compact";
  panel.innerHTML = `<summary><span>Workspace tools</span><span class="workspace-tools__hint">Backup, restore & export</span></summary><div class="workspace-tools__body"><p>Your work is stored in this browser. Keep a JSON backup before clearing browser data. Preview links require the matching local workspace.</p><div class="workspace-actions"><button class="btn btn-secondary" type="button" data-backup>Download backup</button><label class="workspace-upload">Restore a JSON backup<input type="file" name="backup" accept=".json,application/json" data-restore></label><label>Campaign to export<select name="exportCampaign" aria-label="Campaign to export"></select></label><button class="btn btn-primary" type="button" data-export>Download HTML</button></div><p role="status" class="workspace-feedback"></p></div>`;
  main.append(panel);
  const status = panel.querySelector('[role="status"]'),
    select = panel.querySelector("select");
  const populate = () => {
    const selected =
      select.value || new URLSearchParams(location.search).get("id");
    select.replaceChildren();
    for (const campaign of appState.getCampaigns())
      select.add(new Option(campaign.name, campaign.id));
    if ([...select.options].some((option) => option.value === selected))
      select.value = selected;
    panel.querySelector("[data-export]").disabled = !select.options.length;
  };
  populate();
  window.addEventListener("workspace:changed", populate);
  panel.querySelector("[data-backup]").addEventListener("click", () => {
    try {
      downloadFile(
        `advantage-backup-${new Date().toISOString().slice(0, 10)}.json`,
        createBackup(appState),
      );
      status.textContent = "Backup downloaded. Keep it somewhere safe.";
      notify(status.textContent);
    } catch (error) {
      status.textContent = error.message;
      notify(error.message, { error: true });
    }
  });
  panel
    .querySelector("[data-restore]")
    .addEventListener("change", async (event) => {
      const file = event.target.files[0];
      if (!file) return;
      try {
        if (file.size > 4 * 1024 * 1024)
          throw new Error("Backup must be smaller than 4 MB.");
        const text = await file.text();
        if (
          !(await confirmAction({
            title: "Restore your backup?",
            message:
              "Campaigns will be added as new drafts. Your existing campaigns will stay exactly where they are.",
            confirmText: "Add campaigns",
          }))
        )
          return;
        const count = restoreBackup(appState, text);
        populate();
        window.dispatchEvent(new CustomEvent("workspace:changed"));
        status.textContent = `${count} campaigns restored as new drafts.`;
        notify(status.textContent);
      } catch (error) {
        status.textContent = error.message;
        notify(error.message, { error: true });
      } finally {
        event.target.value = "";
      }
    });
  panel.querySelector("[data-export]").addEventListener("click", () => {
    try {
      downloadCampaign(select.value);
      status.textContent =
        "HTML downloaded. This is portable content, not email delivery or public hosting.";
    } catch (error) {
      status.textContent = error.message;
      notify(error.message, { error: true });
    }
  });
}
runWhenDomReady(init);
