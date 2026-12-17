"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { HandCoins, MessagesSquare, Search, ShoppingBasket } from "lucide-react";
import type { InventoryItem } from "@/lib/contracts";
import { freshnessOf } from "@/lib/client/freshness";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { FreshnessBadge, RiskBadge } from "@/components/ui/Badges";
import { FreshnessFilter, type FreshnessFilterValue } from "@/components/ui/FreshnessFilter";
import { EmptyState } from "@/components/ui/States";

/** Public, safe inventory listing — no farmer cost/profit fields are rendered. */
export function InventoryBrowse({ inventory, onOffer }: { inventory: InventoryItem[]; onOffer: (item: InventoryItem) => void }) {
  const { t } = useLocale();
  const f = useFmt();
  const [q, setQ] = useState("");
  const [freshFilter, setFreshFilter] = useState<FreshnessFilterValue>("all");

  const available = useMemo(
    () => inventory.filter((i) => (i.availableQuantityKg ?? i.quantityKg) > 0),
    [inventory],
  );

  const counts = useMemo(() => {
    const m: Partial<Record<FreshnessFilterValue, number>> = { all: available.length };
    for (const it of available) {
      const c = freshnessOf(it);
      m[c] = (m[c] ?? 0) + 1;
    }
    return m;
  }, [available]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return available
      .filter((i) => freshFilter === "all" || freshnessOf(i) === freshFilter)
      .filter(
        (i) =>
          !term ||
          f.crop(i.crop).toLowerCase().includes(term) ||
          i.crop.toLowerCase().includes(term) ||
          (i.farmerName ?? "").toLowerCase().includes(term),
      );
  }, [available, q, freshFilter, f]);

  return (
    <Card labelledBy="browse-title">
      <SectionHeader
        id="browse-title"
        title={t("browse.title")}
        subtitle={t("browse.subtitle")}
        icon={<ShoppingBasket className="size-5" />}
      />
      <label className="relative mb-3 block">
        <span className="sr-only">{t("browse.search")}</span>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
        {/* Inline padding: unlayered `.field-input { padding }` in globals.css would otherwise override a Tailwind pl-* utility. */}
        <input
          className="field-input"
          style={{ paddingLeft: 46 }}
          placeholder={t("browse.search")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      {available.length > 0 && <FreshnessFilter value={freshFilter} onChange={setFreshFilter} counts={counts} />}
      {rows.length === 0 ? (
        <EmptyState
          title={
            available.length === 0
              ? t("browse.empty")
              : freshFilter !== "all" && !q.trim()
                ? t("fresh.filterEmpty")
                : t("browse.noMatch")
          }
          action={
            freshFilter !== "all" ? (
              <Button size="md" variant="secondary" onClick={() => setFreshFilter("all")}>
                {t("fresh.showAll")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div>
          {/* Desktop (xl+): fixed layout so columns always fit the card — no horizontal scroll at 1280/1440. */}
          <table className="tabular hidden w-full table-fixed text-left text-[15px] xl:table">
            <colgroup>
              <col className="w-[12%]" />
              <col className="w-[13%]" />
              <col className="w-[11%]" />
              <col className="w-[12%]" />
              <col />
              <col className="w-[20%]" />
              <col className="w-[148px]" />
            </colgroup>
            <thead className="text-[14px] text-muted">
              <tr className="border-b border-line">
                <th className="py-2 pr-2 font-semibold">{t("common.crop")}</th>
                <th className="py-2 pr-2 font-semibold">{t("common.farmer")}</th>
                <th className="py-2 pr-2 font-semibold">{t("common.sellable")}</th>
                <th className="py-2 pr-2 font-semibold">{t("browse.col.harvested")}</th>
                <th className="py-2 pr-2 font-semibold">{t("browse.col.storageCond")}</th>
                <th className="py-2 pr-2 font-semibold">{t("browse.col.freshness")}</th>
                <th className="py-2 font-semibold"><span className="sr-only">{t("browse.col.actions")}</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className="border-b border-line align-middle last:border-0">
                  <td className="break-words py-3 pr-2 font-semibold">{f.crop(i.crop)}</td>
                  <td className="break-words py-3 pr-2">{i.farmerName ?? "—"}</td>
                  <td className="py-3 pr-2">{f.kg(i.availableQuantityKg ?? i.quantityKg)}</td>
                  <td className="py-3 pr-2">{f.date(i.harvestedAt)}</td>
                  <td className="break-words py-3 pr-2">{f.storage(i.storage)} · {f.condition(i.condition)}</td>
                  <td className="py-3 pr-2">
                    <div className="flex flex-wrap gap-1">
                      <FreshnessBadge category={freshnessOf(i)} size="sm" />
                      <RiskBadge risk={i.risk} size="sm" />
                    </div>
                  </td>
                  <td className="py-3">
                    <div className="flex justify-end gap-1">
                      <Button size="md" onClick={() => onOffer(i)} icon={<HandCoins className="size-4" aria-hidden />}>{t("browse.offer")}</Button>
                      <Link
                        href={`/messages?peerId=${encodeURIComponent(i.farmerId)}`}
                        className="ctl inline-flex size-12 items-center justify-center rounded-[12px] text-forest hover:bg-moss"
                        aria-label={t("browse.messageAria", { name: i.farmerName ?? t("common.farmer") })}
                      >
                        <MessagesSquare className="size-5" aria-hidden />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {/* Mobile/tablet stacked cards (2-up from md until the table appears at xl) */}
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:hidden">
            {rows.map((i) => (
              <li key={i.id} className="rounded-[16px] border border-line p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[18px] font-bold">{f.crop(i.crop)}</p>
                    <p className="text-[15px] text-muted">{i.farmerName ?? t("common.farmer")}</p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <FreshnessBadge category={freshnessOf(i)} size="sm" />
                    <RiskBadge risk={i.risk} size="sm" />
                  </div>
                </div>
                <p className="tabular mt-2 text-[15px]">
                  <strong>{f.kg(i.availableQuantityKg ?? i.quantityKg)}</strong> · {t("browse.harvestedOn", { date: f.date(i.harvestedAt) })}
                </p>
                <p className="text-[14px] text-muted">{f.storage(i.storage)} · {f.condition(i.condition)}</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button size="md" onClick={() => onOffer(i)} icon={<HandCoins className="size-4" aria-hidden />}>{t("browse.offerLong")}</Button>
                  <Link
                    href={`/messages?peerId=${encodeURIComponent(i.farmerId)}`}
                    className="ctl inline-flex min-h-12 items-center justify-center gap-1.5 rounded-[12px] border-[1.5px] border-forest font-semibold text-forest hover:bg-moss"
                  >
                    <MessagesSquare className="size-5" aria-hidden /> {t("common.messages")}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
