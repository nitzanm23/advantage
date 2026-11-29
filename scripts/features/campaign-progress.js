/**
 * AdVantage: campaign workflow.
 *
 * Works out the four workflow steps of a campaign (plan, build, review, export) from its saved
 * data. It describes local progress only, not real delivery.
 */

export const ASSET_TYPES = ["landingPages", "newsletters", "banners"];
/** Readiness describes the local workflow, never real delivery or campaign performance. */
export function getCampaignReadiness(campaign) {
  const assets = ASSET_TYPES.flatMap((type) => campaign.assets?.[type] || []);
  const reviewed =
    assets.length > 0 &&
    assets.every((asset) => asset.meta?.status === "published");
  const exported =
    reviewed &&
    Number.isFinite(Date.parse(campaign.lastExportedAt)) &&
    Date.parse(campaign.lastExportedAt) >= Date.parse(campaign.updatedAt);
  const steps = [
    {
      key: "plan",
      title: "Plan",
      detail: "Name your campaign and set its direction.",
      complete: !!campaign.name?.trim(),
    },
    {
      key: "build",
      title: "Build",
      detail: "Add a landing page, newsletter, or banner.",
      complete: assets.length > 0,
    },
    {
      key: "review",
      title: "Review",
      detail: "Review each asset and mark it ready.",
      complete: reviewed,
    },
    {
      key: "export",
      title: "Export",
      detail: "Download your campaign as standalone HTML.",
      complete: exported,
    },
  ];
  const completed = steps.filter((step) => step.complete).length;
  return {
    assets,
    steps,
    completed,
    percent: completed * 25,
    next: steps.find((step) => !step.complete) || null,
  };
}
