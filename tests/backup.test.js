/**
 * AdVantage: template and backup tests.
 *
 * Templates that build linked assets, new drafts from a template, and restoring backups safely.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { signedInWorkspace } from "./helpers/workspace.js";
import { createBackup, restoreBackup } from "../scripts/features/backup.js";
import { createTemplateCampaign } from "../scripts/features/template-service.js";
import {
  TEMPLATE_PRESETS,
  buildTemplateCampaign,
} from "../scripts/features/templates.js";

const ARTWORK = "data:image/webp;base64,UklGRg==";
const loadArtwork = async () => ARTWORK;

test("every template builds a linked landing page, newsletter, and banner", () => {
  for (const { key } of TEMPLATE_PRESETS) {
    const { assets } = buildTemplateCampaign(key, ARTWORK);
    const [landing] = assets.landingPages;
    const [newsletter] = assets.newsletters;
    const [banner] = assets.banners;

    assert.equal(
      landing.meta.banners.heroBannerId,
      banner.id,
      `${key}: page shows the banner`,
    );
    assert.equal(
      newsletter.meta.content.cta.landingId,
      landing.id,
      `${key}: email opens the page`,
    );
    assert.equal(banner.meta.background.imageUrl, ARTWORK);
  }
  assert.throws(
    () => buildTemplateCampaign("missing"),
    /Choose an available template/,
  );
});

test("a template becomes a draft campaign with new ids and working links", async () => {
  const state = await signedInWorkspace();
  const campaign = await createTemplateCampaign(state, "launch", {
    artworkLoader: loadArtwork,
  });

  assert.equal(campaign.isDraft, true);
  assert.notEqual(campaign.id, "template-campaign");
  const [landing] = campaign.assets.landingPages;
  const [banner] = campaign.assets.banners;
  const [newsletter] = campaign.assets.newsletters;
  assert.notEqual(landing.id, "template-landing");
  assert.equal(landing.meta.banners.heroBannerId, banner.id);
  assert.equal(newsletter.meta.content.cta.landingId, landing.id);

  const again = await createTemplateCampaign(state, "launch", {
    artworkLoader: loadArtwork,
  });
  assert.equal(
    again.name,
    `${campaign.name} (Copy)`,
    "using a template twice keeps names unique",
  );
});

test("a backup restores every campaign as a new draft with links intact", async () => {
  const state = await signedInWorkspace();
  await createTemplateCampaign(state, "event", { artworkLoader: loadArtwork });
  const backup = createBackup(state);

  const other = await signedInWorkspace("other");
  assert.equal(restoreBackup(other, backup), 1);

  const [restored] = other.getCampaigns();
  const [landing] = restored.assets.landingPages;
  assert.equal(restored.isDraft, true);
  assert.equal(landing.meta.status, "draft");
  assert.equal(
    landing.meta.banners.heroBannerId,
    restored.assets.banners[0].id,
  );
  assert.equal(
    restored.assets.newsletters[0].meta.content.cta.landingId,
    landing.id,
  );
});

test("restore rejects files that are not AdVantage backups or try to pollute objects", async () => {
  const state = await signedInWorkspace();
  const backup = (campaigns, extra = {}) =>
    JSON.stringify({
      format: "advantage-workspace",
      version: 1,
      campaigns,
      ...extra,
    });
  const assets = { landingPages: [], newsletters: [], banners: [] };

  assert.throws(() => restoreBackup(state, "{}"), /AdVantage version 1 backup/);
  assert.throws(
    () => restoreBackup(state, backup([], { version: 2 })),
    /version 1 backup/,
  );
  assert.throws(
    () => restoreBackup(state, backup([{ name: "", assets }])),
    /Invalid campaign/,
  );
  assert.throws(
    () =>
      restoreBackup(
        state,
        '{"format":"advantage-workspace","__proto__":{"admin":true}}',
      ),
    /Unsupported backup property/,
  );
  assert.throws(
    () =>
      restoreBackup(
        state,
        backup([{ name: "Big", assets }], { padding: "x".repeat(5e6) }),
      ),
    /smaller than 4 MB/,
  );
  assert.equal(
    state.getCampaigns().length,
    0,
    "nothing is saved from a rejected file",
  );
  assert.equal({}.admin, undefined);
});
