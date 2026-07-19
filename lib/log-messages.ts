export function fallbackReviewMessage(loadNo: string, rawMode: string): string {
  return (
    `⚠️ Needs manual review — Load ${loadNo}: mode '${rawMode}' isn't a recognized type ` +
    `(Ambient/Refrigerated/Freezer). Defaulted to Reefer 53' as a placeholder. ` +
    `Confirm the correct temperature with Walmart before this load ships.`
  );
}

export const FALLBACK_TMS_NOTE =
  "Load created in TMS — equipment type is a placeholder, update once confirmed.";
