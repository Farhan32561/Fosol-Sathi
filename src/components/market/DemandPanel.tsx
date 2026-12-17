"use client";

import { useState, type FormEvent } from "react";
import { Plus, TrendingUp } from "lucide-react";
import type { DemandInsight, DemandItem } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { cropSuggestions, dateInputToIsoEndOfDay, dateInputValue, parseNum } from "@/lib/client/format";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { Button } from "@/components/ui/Button";
import { Card, SectionHeader } from "@/components/ui/Card";
import { InputField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Pill } from "@/components/ui/Badges";
import { EmptyState, InlineError, Note } from "@/components/ui/States";
import { useAction } from "@/components/ui/useAction";

export function DemandGap({ insights }: { insights: DemandInsight[] }) {
  const { t } = useLocale();
  const f = useFmt();
  const max = Math.max(1, ...insights.map((d) => Math.max(d.demandKg, d.committedKg ?? 0)));

  return (
    <Card>
      <SectionHeader
        title={t("dg.title")}
        subtitle={t("dg.subtitle")}
        icon={<TrendingUp className="size-5" />}
      />
      {insights.length === 0 ? (
        <EmptyState title={t("dg.empty")} />
      ) : (
        <div className="flex flex-col gap-4">
          {insights.map((d) => {
            const dw = Math.round((d.demandKg / max) * 100);
            const sw = d.committedKg !== null ? Math.round((d.committedKg / max) * 100) : 0;
            const gapText =
              d.gapKg === null
                ? t("dg.gapUnknown")
                : d.gapKg > 0
                  ? t("dg.gap", { qty: f.kg(d.gapKg) })
                  : t("dg.surplus", { qty: f.kg(Math.abs(d.gapKg)) });
            const gapTone = d.gapKg === null ? "text-muted" : d.gapKg > 0 ? "text-forest" : "text-amber";

            return (
              <div key={d.crop} className="rounded-[12px] border border-line bg-bg p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-[17px]">{f.crop(d.crop)}</strong>
                  <span className={`text-[14px] font-bold ${gapTone}`}>{gapText}</span>
                </div>
                <p className="mt-1 text-[14px] text-muted">
                  {t("dg.line", {
                    demand: f.kg(d.demandKg),
                    supply: d.committedKg === null ? "—" : f.kg(d.committedKg),
                  })}
                </p>
                <div className="mt-2 flex flex-col gap-1.5" aria-hidden>
                  <div className="flex items-center gap-2">
                    <span className="w-16 shrink-0 text-[12px] text-muted">{t("dg.legendDemand")}</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white">
                      <div className="h-full rounded-full bg-forest" style={{ width: `${Math.min(100, dw)}%` }} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-16 shrink-0 text-[12px] text-muted">{t("dg.legendSupply")}</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white">
                      <div className="h-full rounded-full bg-amber" style={{ width: `${Math.min(100, sw)}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          <Note>{t("dg.note")}</Note>
        </div>
      )}
    </Card>
  );
}

export function DemandList({
  demands,
  ownUserId,
  canCreate,
  onCreated,
}: {
  demands: DemandItem[];
  ownUserId?: string;
  canCreate?: boolean;
  onCreated?: (msg: string) => void;
}) {
  const { t } = useLocale();
  const f = useFmt();
  const [open, setOpen] = useState(false);

  return (
    <Card>
      <SectionHeader
        title={t("dl.title")}
        subtitle={t("dl.subtitle")}
        icon={<TrendingUp className="size-5" />}
        action={
          canCreate && (
            <Button size="md" icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>
              {t("dl.create")}
            </Button>
          )
        }
      />

      {demands.length === 0 ? (
        <EmptyState title={t("dl.empty")} />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {demands.map((d) => (
            <li key={d.id} className="rounded-[14px] border border-line bg-bg p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-[18px]">
                  {f.crop(d.crop)} — <span className="tabular">{f.kg(d.quantityKg)}</span>
                </strong>
                {ownUserId && d.buyerId === ownUserId && <Pill tone="forest">{t("common.you")}</Pill>}
              </div>
              <p className="mt-1 text-[15px] text-muted">
                {d.buyerName} · {d.market}
              </p>
              <p className="mt-1 text-[14px] font-medium text-ink">{t("dl.byDate", { date: f.date(d.neededBy) })}</p>
            </li>
          ))}
        </ul>
      )}

      {canCreate && (
        <DemandModal
          open={open}
          onClose={() => setOpen(false)}
          onCreated={(m) => {
            setOpen(false);
            onCreated?.(m);
          }}
        />
      )}
    </Card>
  );
}

function DemandModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (m: string) => void }) {
  const { t, locale } = useLocale();
  const f = useFmt();
  const [crop, setCrop] = useState("");
  const [qty, setQty] = useState("");
  const [committed, setCommitted] = useState("");
  const [neededBy, setNeededBy] = useState(dateInputValue(5));
  const [market, setMarket] = useState("");
  const [errs, setErrs] = useState<Record<string, string>>({});
  const action = useAction();
  const listId = "demand-crop-list";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const q = parseNum(qty);
    const c = committed.trim() ? parseNum(committed) : null;
    const er: Record<string, string> = {};
    if (!crop.trim()) er.crop = t("common.err.crop");
    if (!Number.isFinite(q) || q <= 0) er.qty = t("common.err.qtyPositive");
    if (c !== null && (!Number.isFinite(c) || c < 0)) er.committed = t("df.err.committed");
    if (!neededBy || neededBy < dateInputValue(0)) er.neededBy = t("common.err.dateTodayOrLater");
    if (!market.trim()) er.market = t("df.err.market");
    setErrs(er);
    if (Object.keys(er).length) return;

    const res = await action.run(() =>
      api<DemandItem>("/api/demands", {
        method: "POST",
        body: {
          crop: crop.trim(),
          quantityKg: q,
          ...(c !== null ? { committedKg: c } : {}),
          neededBy: dateInputToIsoEndOfDay(neededBy),
          market: market.trim(),
        },
      }),
    );
    if (res) {
      const savedCrop = crop.trim();
      setCrop("");
      setQty("");
      setCommitted("");
      setMarket("");
      onCreated(t("df.success", { crop: f.crop(savedCrop), qty: f.kg(q) }));
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t("df.title")} description={t("df.desc")}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <InputField
          label={t("invf.crop")}
          value={crop}
          onChange={(e) => setCrop(e.target.value)}
          list={listId}
          placeholder={t("invf.cropPlaceholder")}
          error={errs.crop}
        />
        <datalist id={listId}>
          {cropSuggestions(locale).map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            label={t("common.quantity")}
            inputMode="decimal"
            suffix={f.kgUnit}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            error={errs.qty}
          />
          <InputField
            label={t("df.committed")}
            hint={t("df.committedHint")}
            inputMode="decimal"
            suffix={f.kgUnit}
            value={committed}
            onChange={(e) => setCommitted(e.target.value)}
            error={errs.committed}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            label={t("df.neededBy")}
            type="date"
            min={dateInputValue(0)}
            value={neededBy}
            onChange={(e) => setNeededBy(e.target.value)}
            error={errs.neededBy}
          />
          <InputField
            label={t("df.market")}
            value={market}
            onChange={(e) => setMarket(e.target.value)}
            placeholder={t("df.marketPlaceholder")}
            error={errs.market}
          />
        </div>

        <InlineError message={action.error ? f.error(action.error) : null} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={action.busy}>
            {t("common.publish")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
