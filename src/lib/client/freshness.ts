import type { FreshnessBucket, FreshnessCategory, InventoryItem } from "@/lib/contracts";

/** Fixed display order of the 5 contract v1.2 categories. */
export const FRESHNESS_ORDER: FreshnessCategory[] = ["fresh", "sell_soon", "urgent_sale", "requires_inspection", "nonfood_recovery"];

/** Categories that edible-food buyers may see / that count as food. */
export const EDIBLE_CATEGORIES: FreshnessCategory[] = ["fresh", "sell_soon", "urgent_sale"];

/**
 * Category for an item. Server value wins; otherwise derive with the same rules as the
 * backend (HANDOFF v1.2) from existing fields only — never invents spoilage data.
 */
export function freshnessOf(item: Pick<InventoryItem, "freshnessCategory" | "risk" | "condition" | "edibleConfirmed">): FreshnessCategory {
  if (item.freshnessCategory && FRESHNESS_ORDER.includes(item.freshnessCategory)) return item.freshnessCategory;
  if (!item.edibleConfirmed && item.condition === "damaged") return "nonfood_recovery";
  if (item.risk === "inspect" || item.condition === "unknown" || !item.edibleConfirmed) return "requires_inspection";
  if (item.risk === "urgent") return "urgent_sale";
  if (item.risk === "low") return "fresh";
  return "sell_soon";
}

function round(n: number) {
  return Math.round(n * 1000) / 1000;
}

/** Client fallback summary from actual inventory rows (all 5 buckets, in order). */
export function summarizeFreshness(items: InventoryItem[]): FreshnessBucket[] {
  return FRESHNESS_ORDER.map((category) => {
    const b: FreshnessBucket = { category, totalKg: 0, availableKg: 0, lotCount: 0 };
    for (const it of items) {
      if (freshnessOf(it) !== category) continue;
      b.totalKg = round(b.totalKg + it.quantityKg);
      b.availableKg = round(b.availableKg + (typeof it.availableQuantityKg === "number" ? it.availableQuantityKg : it.quantityKg));
      b.lotCount++;
    }
    return b;
  });
}

/** Server summary when provided (normalised to all 5 in fixed order), else the client fallback. */
export function freshnessBuckets(summary: FreshnessBucket[] | undefined, items: InventoryItem[]): { buckets: FreshnessBucket[]; source: "server" | "client" } {
  if (Array.isArray(summary) && summary.length > 0) {
    const byCat = new Map(summary.map((b) => [b.category, b]));
    return {
      source: "server",
      buckets: FRESHNESS_ORDER.map((category) => byCat.get(category) ?? { category, totalKg: 0, availableKg: 0, lotCount: 0 }),
    };
  }
  return { source: "client", buckets: summarizeFreshness(items) };
}
