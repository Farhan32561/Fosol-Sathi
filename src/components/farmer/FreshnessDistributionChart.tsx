"use client";

import { Leaf } from "lucide-react";
import type { FreshnessBucket, FreshnessCategory, InventoryItem } from "@/lib/contracts";
import { freshnessBuckets } from "@/lib/client/freshness";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { Card, SectionHeader } from "@/components/ui/Card";
import { FRESHNESS_STYLE } from "@/components/ui/Badges";
import { EmptyState, Note } from "@/components/ui/States";

/**
 * Pure CSS stacked distribution bar + 5 category cards.
 * Shows ACTUAL kg and lot counts only (server freshnessSummary, else computed from real inventory rows).
 * No percentages or spoilage numbers are invented. Width transitions are disabled by the global
 * prefers-reduced-motion rule.
 */
export function FreshnessDistributionChart({
  summary,
  inventory,
  active,
  onSelect,
}: {
  summary?: FreshnessBucket[];
  inventory: InventoryItem[];
  active?: FreshnessCategory | "all";
  onSelect?: (c: FreshnessCategory | "all") => void;
}) {
  const { t } = useLocale();
  const f = useFmt();
  const { buckets, source } = freshnessBuckets(summary, inventory);
  const total = buckets.reduce((a, b) => a + b.totalKg, 0);

  return (
    <Card labelledBy="fresh-title">
      <SectionHeader
        id="fresh-title"
        title={t("fresh.chart.title")}
        subtitle={t("fresh.chart.subtitle")}
        icon={<Leaf className="size-5" />}
      />
      {total <= 0 ? (
        <EmptyState title={t("fresh.chart.empty")} />
      ) : (
        <>
          <p className="tabular mb-2 text-[15px] font-semibold">
            {t("fresh.chart.total", { qty: f.kg(total), n: f.int(buckets.reduce((a, b) => a + b.lotCount, 0)) })}
          </p>
          {/* Stacked bar: 2px surface gaps between segments; labels live in the cards below. */}
          <div
            role="img"
            aria-label={`${t("fresh.chart.barAria", { total: f.kg(total) })}: ${buckets
              .filter((b) => b.totalKg > 0)
              .map((b) => `${f.freshness(b.category)} ${f.kg(b.totalKg)}`)
              .join(", ")}`}
            className="flex h-6 w-full gap-[2px] overflow-hidden rounded-[8px] bg-surface"
          >
            {buckets
              .filter((b) => b.totalKg > 0)
              .map((b) => {
                const s = FRESHNESS_STYLE[b.category];
                return (
                  <span
                    key={b.category}
                    title={`${f.freshness(b.category)}: ${f.kg(b.totalKg)} · ${t("fresh.chart.lots", { n: f.int(b.lotCount) })}`}
                    className="h-full rounded-[4px] transition-[flex-grow] duration-300 ease-out"
                    style={{
                      flexGrow: b.totalKg,
                      flexBasis: 0,
                      minWidth: 6,
                      backgroundColor: s.bar,
                      // texture on the non-food segment so it never relies on hue alone
                      backgroundImage:
                        b.category === "nonfood_recovery"
                          ? "repeating-linear-gradient(45deg, rgba(255,255,255,0.28) 0 3px, transparent 3px 7px)"
                          : undefined,
                    }}
                  />
                );
              })}
          </div>

          <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" aria-label={t("fresh.label")}>
            {buckets.map((b) => (
              <li key={b.category}>
                <BucketCard
                  bucket={b}
                  pressed={active === b.category}
                  onClick={onSelect ? () => onSelect(active === b.category ? "all" : b.category) : undefined}
                />
              </li>
            ))}
          </ul>
          {onSelect && <p className="mt-2 text-[13px] text-muted">{t("fresh.chart.filterHint")}</p>}
        </>
      )}
      <div className="mt-3 flex flex-col gap-1">
        {source === "client" && total > 0 && <p className="text-[13px] text-muted">{t("fresh.chart.sourceClient")}</p>}
        <Note>{t("fresh.chart.note")}</Note>
      </div>
    </Card>
  );
}

function BucketCard({ bucket: b, pressed, onClick }: { bucket: FreshnessBucket; pressed?: boolean; onClick?: () => void }) {
  const { t } = useLocale();
  const f = useFmt();
  const s = FRESHNESS_STYLE[b.category];
  const empty = b.lotCount === 0;
  const body = (
    <>
      <span className="flex items-center gap-1.5 text-[14px] font-semibold leading-tight">
        <s.Icon className="size-4 shrink-0" aria-hidden />
        <span className={`size-2.5 shrink-0 rounded-full ${s.dot}`} aria-hidden />
        {f.freshness(b.category)}
      </span>
      <span className={`tabular text-[20px] font-bold leading-tight ${empty ? "text-muted" : "text-ink"}`}>{f.kg(b.totalKg)}</span>
      <span className="tabular text-[13px] text-muted">
        {t("fresh.chart.lots", { n: f.int(b.lotCount) })}
        {b.availableKg !== b.totalKg && !empty ? ` · ${t("fresh.chart.available", { qty: f.kg(b.availableKg) })}` : ""}
      </span>
    </>
  );
  const cls = `flex h-full w-full flex-col items-start gap-1 rounded-[14px] border-[1.5px] p-3 text-left ${
    pressed ? "border-forest bg-moss" : "border-line bg-bg"
  } ${empty ? "opacity-70" : ""}`;
  if (!onClick) return <div className={cls}>{body}</div>;
  return (
    <button type="button" onClick={onClick} aria-pressed={!!pressed} className={`ctl min-h-12 hover:border-forest ${cls}`}>
      {body}
    </button>
  );
}
