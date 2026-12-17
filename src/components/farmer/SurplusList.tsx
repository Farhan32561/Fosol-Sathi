"use client";

import { LifeBuoy, Plus } from "lucide-react";
import type { SurplusItem } from "@/lib/contracts";
import { isPast } from "@/lib/client/format";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Badges";
import { EmptyState, Note } from "@/components/ui/States";

export function SurplusStatus({ s }: { s: SurplusItem }) {
  const { t } = useLocale();
  const expired = s.status === "expired" || isPast(s.expiresAt);
  if (expired) return <Pill tone="red">{t("common.expired")}</Pill>;
  if (s.status === "reserved") return <Pill tone="neutral">{t("surplus.reserved")}</Pill>;
  return <Pill tone="forest">{t("surplus.open")}</Pill>;
}

export function SurplusList({ surplus, onNew }: { surplus: SurplusItem[]; onNew: () => void }) {
  const { t } = useLocale();
  const f = useFmt();
  const rows = [...surplus].sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
  return (
    <Card labelledBy="surplus-title">
      <SectionHeader
        id="surplus-title"
        title={t("sl.title")}
        subtitle={t("sl.subtitle")}
        icon={<LifeBuoy className="size-5" />}
        action={
          <Button size="md" variant="danger" onClick={onNew} icon={<Plus className="size-5" aria-hidden />}>
            {t("sl.new")}
          </Button>
        }
      />
      {rows.length === 0 ? (
        <EmptyState title={t("sl.empty.title")} body={t("sl.empty.body")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((s) => (
            <li key={s.id} className="flex flex-wrap items-start justify-between gap-2 rounded-[16px] border border-line p-4">
              <div>
                <p className="text-[18px] font-bold">
                  {f.crop(s.crop)} · <span className="tabular">{f.kg(s.quantityKg)}</span>
                </p>
                <p className="tabular text-[15px] text-muted">
                  {t("sl.meta", { price: f.perKg(s.pricePerKg), total: f.bdt(s.pricePerKg * s.quantityKg), date: f.date(s.expiresAt) })}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Pill tone={s.eligibility === "edible" ? "blue" : "amber"}>{f.eligibility(s.eligibility)}</Pill>
                <SurplusStatus s={s} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3">
        <Note>{t("sl.note")}</Note>
      </div>
    </Card>
  );
}
