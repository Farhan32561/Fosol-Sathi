"use client";

import type { FreshnessCategory } from "@/lib/contracts";
import { FRESHNESS_ORDER } from "@/lib/client/freshness";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { FRESHNESS_STYLE } from "./Badges";

export type FreshnessFilterValue = FreshnessCategory | "all";

/** "All" + 5 category pills with live counts (lots). 44px+ touch targets, aria-pressed state. */
export function FreshnessFilter({
  value,
  onChange,
  counts,
  categories = FRESHNESS_ORDER,
}: {
  value: FreshnessFilterValue;
  onChange: (v: FreshnessFilterValue) => void;
  counts: Partial<Record<FreshnessFilterValue, number>>;
  categories?: FreshnessCategory[];
}) {
  const { t } = useLocale();
  const f = useFmt();
  const opts: FreshnessFilterValue[] = ["all", ...categories];
  return (
    <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t("fresh.filterAria")}>
      {opts.map((c) => {
        const on = value === c;
        const Icon = c === "all" ? null : FRESHNESS_STYLE[c].Icon;
        const n = counts[c] ?? 0;
        return (
          <button
            key={c}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(c)}
            className={`ctl inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 text-[15px] font-semibold ${
              on ? "border-forest bg-forest text-white" : "border-line bg-surface text-muted hover:border-forest"
            }`}
          >
            {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
            {c === "all" ? t("common.all") : f.freshness(c)}
            <span className={`tabular rounded-full px-1.5 text-[13px] ${on ? "bg-white/20" : "bg-bg"}`}>{f.int(n)}</span>
          </button>
        );
      })}
    </div>
  );
}
