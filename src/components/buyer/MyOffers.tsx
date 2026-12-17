"use client";

import { HandCoins } from "lucide-react";
import type { OfferItem } from "@/lib/contracts";
import { isPast } from "@/lib/client/format";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Badges";
import { EmptyState } from "@/components/ui/States";

export function MyOffers({ offers }: { offers: OfferItem[] }) {
  const { t } = useLocale();
  const f = useFmt();
  const rows = [...offers].sort((a, b) => b.expiresAt.localeCompare(a.expiresAt));
  return (
    <Card labelledBy="myoffers-title">
      <SectionHeader id="myoffers-title" title={t("mo.title")} icon={<HandCoins className="size-5" />} />
      {rows.length === 0 ? (
        <EmptyState title={t("mo.empty.title")} body={t("mo.empty.body")} />
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {rows.map((o) => {
            const expired = o.status === "expired" || (o.status === "open" && isPast(o.expiresAt));
            return (
              <li key={o.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold">{f.crop(o.crop)}</p>
                  <p className="tabular text-[15px] text-muted">
                    {t("mo.meta", { price: f.perKg(o.offeredPricePerKg), qty: f.kg(o.maxQuantityKg), transport: f.bdt(o.transportCost) })}
                  </p>
                  <p className="text-[14px] text-muted">{t("mo.expiry", { time: f.dateTime(o.expiresAt) })}</p>
                </div>
                {o.status === "accepted" ? (
                  <Pill tone="forest">{t("common.accepted")}</Pill>
                ) : expired ? (
                  <Pill tone="red">{t("common.expired")}</Pill>
                ) : (
                  <Pill tone="blue">{t("mo.pending")}</Pill>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
