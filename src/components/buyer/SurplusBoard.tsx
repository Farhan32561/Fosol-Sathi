"use client";

import { useEffect, useState } from "react";
import { LifeBuoy, Recycle, Utensils } from "lucide-react";
import type { AcceptSurplusResponse, Session, SurplusItem } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { isPast, parseNum } from "@/lib/client/format";
import { useFmt, useLocale, type TFunction } from "@/lib/client/i18n";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Pill } from "@/components/ui/Badges";
import { EmptyState, InlineError, Note } from "@/components/ui/States";
import { useAction } from "@/components/ui/useAction";
import { SurplusStatus } from "@/components/farmer/SurplusList";

/** Client hint only — the server enforces buyer qualification. */
function qualification(s: SurplusItem, t: TFunction, buyerType?: string): string | null {
  if (s.eligibility === "nonfood" && buyerType !== "nonfood_recycler") return t("sb.q.nonfood");
  if (s.eligibility === "edible" && buyerType !== "restaurant" && buyerType !== "processor") return t("sb.q.edible");
  if (s.eligibility === "edible" && s.edibleConfirmed === false) return t("sb.q.unconfirmed");
  return null;
}

export function SurplusBoard({ surplus, session, onReserved }: { surplus: SurplusItem[]; session: Session; onReserved: (m: string) => void }) {
  const { t } = useLocale();
  const f = useFmt();
  const [target, setTarget] = useState<SurplusItem | null>(null);
  const rows = [...surplus].sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
  const edibleRows = rows.filter((s) => s.eligibility === "edible");
  const nonfoodRows = rows.filter((s) => s.eligibility === "nonfood");

  const renderCard = (s: SurplusItem) => {
    const expired = s.status === "expired" || isPast(s.expiresAt);
    const block = qualification(s, t, session.buyerType);
    const canBuy = s.status === "open" && !expired && !block && s.quantityKg > 0;
    return (
      <li key={s.id} className={`flex flex-col gap-2 rounded-[16px] border border-line p-4 ${expired ? "opacity-70" : ""}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[18px] font-bold">{f.crop(s.crop)}</p>
            <p className="text-[15px] text-muted">{s.farmerName ?? t("common.farmer")}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Pill
              tone={s.eligibility === "edible" ? "blue" : "amber"}
              icon={s.eligibility === "edible" ? <Utensils className="size-3.5" aria-hidden /> : <Recycle className="size-3.5" aria-hidden />}
            >
              {f.eligibility(s.eligibility)}
            </Pill>
            <SurplusStatus s={s} />
          </div>
        </div>
        <p className="tabular text-[16px]">
          <strong>{f.kg(s.quantityKg)}</strong> {t("sb.left")} · <strong>{f.perKg(s.pricePerKg)}</strong>
        </p>
        <p className="text-[14px] text-muted">{t("sb.expiry", { date: f.date(s.expiresAt) })}</p>
        {block && <p className="text-[14px] font-medium text-amber">{block}</p>}
        <Button size="md" className="mt-1" onClick={() => setTarget(s)} disabled={!canBuy} icon={<LifeBuoy className="size-5" aria-hidden />}>
          {expired ? t("common.expired") : t("sb.reserve")}
        </Button>
      </li>
    );
  };

  const totalKg = (list: SurplusItem[]) => f.kg(list.reduce((a, b) => a + b.quantityKg, 0));
  const isFoodBuyer = session.buyerType === "restaurant" || session.buyerType === "processor";
  const isRecycler = session.buyerType === "nonfood_recycler";

  return (
    <Card labelledBy="rescue-title">
      <SectionHeader
        id="rescue-title"
        title={t("sb.title")}
        subtitle={t("sb.subtitle")}
        icon={<LifeBuoy className="size-5" />}
      />
      {rows.length === 0 ? (
        <EmptyState title={t("sb.empty")} />
      ) : (
        <div className="flex flex-col gap-5">
          <section aria-label={t("sb.group.edible")}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-[17px] font-bold">
                  <Utensils className="size-4 text-info" aria-hidden />
                  {t("sb.group.edible")}
                  {isFoodBuyer && <Pill tone="forest">{t("sb.group.yours")}</Pill>}
                </h3>
                <p className="text-[14px] text-muted">{t("sb.group.edibleHint")}</p>
              </div>
              <span className="tabular text-[14px] font-semibold text-muted">
                {t("sb.group.count", { n: f.int(edibleRows.length), qty: totalKg(edibleRows) })}
              </span>
            </div>
            {edibleRows.length === 0 ? (
              <p className="rounded-[12px] border border-dashed border-line px-4 py-3 text-[14px] text-muted">{t("sb.group.empty")}</p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">{edibleRows.map(renderCard)}</ul>
            )}
          </section>

          <section aria-label={t("sb.group.nonfood")}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-[17px] font-bold">
                  <Recycle className="size-4 text-amber" aria-hidden />
                  {t("sb.group.nonfood")}
                  {isRecycler && <Pill tone="amber">{t("sb.group.yours")}</Pill>}
                </h3>
                <p className="text-[14px] text-muted">{t("sb.group.nonfoodHint")}</p>
              </div>
              <span className="tabular text-[14px] font-semibold text-muted">
                {t("sb.group.count", { n: f.int(nonfoodRows.length), qty: totalKg(nonfoodRows) })}
              </span>
            </div>
            {nonfoodRows.length === 0 ? (
              <p className="rounded-[12px] border border-dashed border-line px-4 py-3 text-[14px] text-muted">{t("sb.group.empty")}</p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">{nonfoodRows.map(renderCard)}</ul>
            )}
          </section>
        </div>
      )}
      <div className="mt-4">
        <Note>{t("sb.note")}</Note>
      </div>
      <ReserveModal item={target} onClose={() => setTarget(null)} onReserved={onReserved} />
    </Card>
  );
}

function ReserveModal({ item, onClose, onReserved }: { item: SurplusItem | null; onClose: () => void; onReserved: (m: string) => void }) {
  const { t } = useLocale();
  const f = useFmt();
  const [qty, setQty] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const action = useAction();

  useEffect(() => {
    if (item) {
      setQty(String(item.quantityKg));
      setErr(null);
      action.setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  if (!item) return <Modal open={false} onClose={onClose} title="">{null}</Modal>;
  const q = parseNum(qty);
  const valid = Number.isFinite(q) && q > 0 && q <= item.quantityKg;

  async function submit() {
    if (!valid) {
      setErr(t("rm.err", { max: f.kg(item!.quantityKg) }));
      return;
    }
    const res = await action.run(() =>
      api<AcceptSurplusResponse>(`/api/surplus/${encodeURIComponent(item!.id)}/accept`, { method: "POST", body: { quantityKg: q } }),
    );
    if (res) {
      onReserved(t("rm.success", { crop: f.crop(res.order.crop), qty: f.kg(res.order.quantityKg), left: f.kg(res.surplus.quantityKg) }));
      onClose();
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={t("rm.title")}
      description={`${f.crop(item.crop)} · ${f.perKg(item.pricePerKg)} · ${f.eligibility(item.eligibility)}`}
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>{t("common.cancel")}</Button>
          <Button size="md" onClick={submit} loading={action.busy} disabled={!valid}>{t("common.confirm")}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <InputField
          label={t("rm.qty")}
          inputMode="decimal"
          suffix={f.kgUnit}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          error={err}
          hint={t("rm.qtyHint", { qty: f.kg(item.quantityKg) })}
        />
        {valid && (
          <p className="tabular rounded-[12px] bg-moss px-4 py-3">
            {t("rm.total")} <strong>{f.bdt(q * item.pricePerKg)}</strong>
          </p>
        )}
        <Note tone="blue">{t("rm.note")}</Note>
        <InlineError message={action.error} />
      </div>
    </Modal>
  );
}
