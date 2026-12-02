/**
 * AdVantage: campaign tests.
 *
 * Campaign dates and validation, per-user data, unique names and slugs, duplicates, deletes, and
 * the workflow.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  signedInWorkspace,
  daysFromNow,
  PASSWORD,
} from "./helpers/workspace.js";
import { appState } from "../scripts/core/app-state.js";
import { getCampaignReadiness } from "../scripts/features/campaign-progress.js";
import { generateUniqueCampaignName } from "../scripts/core/models.js";

test("a draft needs only a name; a scheduled campaign needs valid future dates", async () => {
  const state = await signedInWorkspace();

  const draft = state.createCampaign({
    name: "  Spring   launch ",
    isDraft: true,
  });
  assert.equal(draft.name, "Spring launch", "extra spaces are removed");
  assert.equal(draft.startDate, null);

  assert.throws(() => state.createCampaign({ name: "" }), /name is required/);
  assert.throws(
    () => state.createCampaign({ name: "spring LAUNCH", isDraft: true }),
    /already exists/,
    "names are unique regardless of case",
  );
  assert.throws(
    () => state.createCampaign({ name: "No dates" }),
    /dates are required/,
  );
  assert.throws(
    () =>
      state.createCampaign({
        name: "Backwards",
        startDate: daysFromNow(5),
        endDate: daysFromNow(2),
      }),
    /End date cannot be before start date/,
  );
  assert.throws(
    () =>
      state.createCampaign({
        name: "Over",
        startDate: daysFromNow(-5),
        endDate: daysFromNow(-1),
      }),
    /End date must be in the future/,
  );

  const scheduled = state.createCampaign({
    name: "Summer",
    startDate: daysFromNow(1),
    endDate: daysFromNow(30),
  });
  assert.equal(scheduled.isDraft, false);
  assert.deepEqual(
    state.getCampaigns().map((campaign) => campaign.name),
    ["Spring launch", "Summer"],
  );
});

test("each user sees only their own campaigns", async () => {
  const state = await signedInWorkspace("first");
  state.createCampaign({ name: "Private plan", isDraft: true });

  await state.registerUser({
    username: "second",
    email: "second@example.com",
    password: PASSWORD,
  });
  await state.loginUser("second", PASSWORD);
  assert.deepEqual(state.getCampaigns(), []);
});

test("assets need a unique name, and landing pages a unique slug", async () => {
  const state = await signedInWorkspace();
  const { id } = state.createCampaign({ name: "Launch", isDraft: true });

  state.addCampaignAsset(id, "landingPages", {
    name: "Home",
    meta: { slug: "home" },
  });
  assert.throws(
    () => state.addCampaignAsset(id, "landingPages", { name: "home" }),
    /already exists/,
  );
  assert.throws(
    () =>
      state.addCampaignAsset(id, "landingPages", {
        name: "Other",
        meta: { slug: "HOME" },
      }),
    /slug already exists/,
  );
  assert.throws(
    () => state.addCampaignAsset(id, "videos", { name: "Clip" }),
    /Invalid asset type/,
  );

  state.addCampaignAsset(id, "banner", { name: "Hero banner" });
  const campaign = state.getCampaignById(id);
  assert.equal(campaign.assets.landingPages.length, 1);
  assert.equal(
    campaign.assets.banners.length,
    1,
    "the 'banner' alias maps to banners",
  );
});

test("duplicating a campaign copies its assets as drafts and keeps their links inside the copy", async () => {
  const state = await signedInWorkspace();
  const { id } = state.createCampaign({ name: "Launch", isDraft: true });
  const banner = state.addCampaignAsset(id, "banners", { name: "Banner" });
  const landing = state.addCampaignAsset(id, "landingPages", {
    name: "Page",
    meta: { status: "published", banners: { heroBannerId: banner.id } },
  });
  state.addCampaignAsset(id, "newsletters", {
    name: "Email",
    meta: { content: { cta: { type: "landing", landingId: landing.id } } },
  });

  const copy = state.duplicateCampaign(id);
  assert.equal(copy.name, "Launch (Copy)");
  assert.equal(state.duplicateCampaign(id).name, "Launch (Copy 2)");

  const [copiedLanding] = copy.assets.landingPages;
  const [copiedBanner] = copy.assets.banners;
  const [copiedEmail] = copy.assets.newsletters;
  assert.notEqual(copiedLanding.id, landing.id, "assets get new ids");
  assert.equal(copiedLanding.meta.status, "draft");
  assert.equal(copiedLanding.meta.banners.heroBannerId, copiedBanner.id);
  assert.equal(copiedEmail.meta.content.cta.landingId, copiedLanding.id);
});

test("deleting removes only the chosen campaign or asset", async () => {
  const state = await signedInWorkspace();
  const keep = state.createCampaign({ name: "Keep", isDraft: true });
  const drop = state.createCampaign({ name: "Drop", isDraft: true });
  const first = state.addCampaignAsset(keep.id, "banners", { name: "First" });
  state.addCampaignAsset(keep.id, "banners", { name: "Second" });

  state.deleteCampaignAsset(keep.id, "banners", first.id);
  state.deleteCampaign(drop.id);

  assert.deepEqual(
    state.getCampaigns().map((campaign) => campaign.name),
    ["Keep"],
  );
  assert.deepEqual(
    state.getCampaignById(keep.id).assets.banners.map((asset) => asset.name),
    ["Second"],
  );
});

test("unique copy names count up and ignore case", () => {
  const campaigns = [{ name: "Launch" }, { name: "launch (copy)" }];
  assert.equal(generateUniqueCampaignName("New", campaigns), "New");
  assert.equal(
    generateUniqueCampaignName("Launch", campaigns),
    "Launch (Copy 2)",
  );
  assert.equal(generateUniqueCampaignName("", []), "Untitled campaign");
});

test("the workflow moves from plan to build, review, and export", () => {
  const steps = (campaign) =>
    getCampaignReadiness(campaign).next?.key ?? "done";
  const asset = (status) => ({ id: status, meta: { status } });
  const campaign = {
    name: "Launch",
    updatedAt: "2026-11-01T10:00:00.000Z",
    assets: { landingPages: [], newsletters: [], banners: [] },
  };

  assert.equal(steps({ ...campaign, name: " " }), "plan");
  assert.equal(steps(campaign), "build");
  campaign.assets.banners = [asset("draft")];
  assert.equal(steps(campaign), "review");
  campaign.assets.banners = [asset("published")];
  assert.equal(steps(campaign), "export");
  campaign.lastExportedAt = "2026-11-02T10:00:00.000Z";
  assert.equal(steps(campaign), "done");
  assert.equal(getCampaignReadiness(campaign).percent, 100);

  campaign.updatedAt = "2026-11-03T10:00:00.000Z";
  assert.equal(
    steps(campaign),
    "export",
    "a change after the export needs a new export",
  );
  appState.connectedUser = null;
});
