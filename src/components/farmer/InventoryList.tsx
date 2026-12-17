"use client";

import { useMemo, useState } from "react";
import { Lock, Pencil, Plus, Scale, Scissors, Siren, Snowflake, Thermometer, Warehouse } from "lucide-react";
import type { InventoryItem, StorageType, SurplusItem } from "@/lib/contracts";
import { RISK_ORDER, daysFromNow } from "@/lib/client/format";
import { freshnessOf } from "@/lib/client/freshness";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { FreshnessBadge, RiskBadge } from "@/components/ui/Badges";
import { Button } from "@/components/ui/Button";
import { Card, SectionHeader } from "@/components/ui/Card";
import { FreshnessFilter, type FreshnessFilterValue } from "@/components/ui/FreshnessFilter";
import { EmptyState, Note } from "@/components/ui/States";

const STORAGE_ICON: Record<StorageType, typeof Thermometer> = { ambient: Thermometer, cool: Warehouse, cold: Snowflake };

/** Available = server availableQuantityKg when given, else stock minus open rescue listings. */
export function availableKg(item: InventoryItem, surplus: SurplusItem[]): number {
  if (typeof item.availableQuantityKg === "number") return item.availableQuantityKg;
  const reserved = surplus
    .filter((s) => s.inventoryId === item.id && s.status === "open")
    .reduce((a, s) => a + s.quantityKg, 0);
  return Math.max(0, item.quantityKg - reserved);
}

export function sortByRisk(items: InventoryItem[]): InventoryItem[] {
  return [...items].sort((a, b) => (RISK_ORDER[a.risk] ?? 9) - (RISK_ORDER[b.risk] ?? 9));
}

export function InventoryList({
  inventory,
  surplus,
  offerCounts,
  onAdd,
  onEdit,
  onSell,
  onRescue,
  onSplit,
  filter: filterProp,
  onFilter,
}: {
  inventory: InventoryItem[];
  surplus: SurplusItem[];
  offerCounts: Record<string, number>;
  onAdd: () => void;
  onEdit: (item: InventoryItem) => void;
  onSell: (item: InventoryItem) => void;
  onRescue: (item: InventoryItem) => void;
  onSplit: (item: InventoryItem) => void;
  /** Controlled filter (shared with the freshness chart); falls back to local state. */
  filter?: FreshnessFilterValue;
  onFilter?: (v: FreshnessFilterValue) => void;
}) {
  const { t } = useLocale();
  const f = useFmt();
  const [localFilter, setLocalFilter] = useState<FreshnessFilterValue>("all");
  const filter = filterProp ?? localFilter;
  const setFilter = onFilter ?? setLocalFilter;

  const counts = useMemo(() => {
    const m: Partial<Record<FreshnessFilterValue, number>> = { all: inventory.length };
    for (const it of inventory) {
      const c = freshnessOf(it);
      m[c] = (m[c] ?? 0) + 1;
    }
    return m;
  }, [inventory]);

  const items = sortByRisk(inventory).filter((it) => filter === "all" || freshnessOf(it) === filter);

  return (
    <Card labelledBy="inv-title">
      <SectionHeader
        id="inv-title"
        title={t("inv.title")}
        subtitle={t("inv.subtitle")}
        icon={<Warehouse className="size-5" />}
        action={
          <Button size="md" onClick={onAdd} icon={<Plus className="size-5" aria-hidden />}>
            {t("farmer.tile.add")}
          </Button>
        }
      />
      {inventory.length > 0 && <FreshnessFilter value={filter} onChange={setFilter} counts={counts} />}
      {inventory.length === 0 ? (
        <EmptyState title={t("inv.empty.title")} body={t("inv.empty.body")} />
      ) : items.length === 0 ? (
        <EmptyState
          title={t("fresh.filterEmpty")}
          action={
            <Button size="md" variant="secondary" onClick={() => setFilter("all")}>
              {t("fresh.showAll")}
            </Button>
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((it) => {
            const avail = availableKg(it, surplus);
            const age = daysFromNow(it.harvestedAt);
            const SIcon = STORAGE_ICON[it.storage] ?? Thermometer;
            const nOffers = offerCounts[it.id] ?? 0;
            const urgent = it.risk === "urgent" || it.risk === "high";
            const reason = f.riskReason(it);
            return (
              <li
                key={it.id}
                className={`rounded-[16px] border p-4 ${urgent ? "border-[#F2C4BE] bg-[#FFFBFA]" : "border-line bg-surface"}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[20px] font-bold">{f.crop(it.crop)}</h3>
                    <p className="tabular text-[17px]">
                      <span className="font-semibold">{f.kg(avail)}</span>
                      <span className="text-muted"> {t("inv.sellableSuffix")}</span>
                      {avail !== it.quantityKg && <span className="text-[14px] text-muted"> · {t("inv.totalStock", { qty: f.kg(it.quantityKg) })}</span>}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <FreshnessBadge category={freshnessOf(it)} />
                    <RiskBadge risk={it.risk} size="sm" />
                  </div>
                </div>
                {reason && <p className="mt-2 text-[15px] text-ink">{reason}</p>}
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[15px] sm:grid-cols-4">
                  <div>
                    <dt className="text-muted">{t("inv.harvested")}</dt>
                    <dd className="tabular">
                      {f.date(it.harvestedAt)}
                      {age !== null && age <= 0 && <span className="text-muted"> {t("inv.daysAgo", { n: f.int(-age) })}</span>}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t("inv.storage")}</dt>
                    <dd className="inline-flex items-center gap-1">
                      <SIcon className="size-4 text-muted" aria-hidden />
                      {f.storage(it.storage)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t("inv.condition")}</dt>
                    <dd>
                      {f.condition(it.condition)}
                      {it.edibleConfirmed ? ` · ${t("inv.edibleConfirmed")}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline-flex items-center gap-1 text-muted">
                      <Lock className="size-3.5" aria-hidden /> {t("inv.costPrivate")}
                    </dt>
                    <dd className="tabular">{f.perKg(it.costPerKg)}</dd>
                  </div>
                </dl>
                <div className="mt-4 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
                  <Button size="lg" onClick={() => onSell(it)} disabled={avail <= 0} icon={<Scale className="size-5" aria-hidden />}>
                    {nOffers > 0 ? t("inv.viewOffersCount", { n: f.int(nOffers) }) : t("inv.viewOffers")}
                  </Button>
                  <Button
                    size="lg"
                    variant={urgent ? "danger" : "secondary"}
                    onClick={() => onRescue(it)}
                    disabled={avail <= 0}
                    icon={<Siren className="size-5" aria-hidden />}
                  >
                    {t("inv.urgentSale")}
                  </Button>
                  {avail > 0 && (
                    <Button size="lg" variant="secondary" onClick={() => onSplit(it)} icon={<Scissors className="size-5" aria-hidden />}>
                      {t("inv.split")}
                    </Button>
                  )}
                  <Button size="lg" variant="ghost" onClick={() => onEdit(it)} icon={<Pencil className="size-5" aria-hidden />}>
                    {t("inv.edit")}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4">
        <Note>{t("inv.note")}</Note>
      </div>
    </Card>
  );
}
