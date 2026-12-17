"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import type { AcceptOfferResponse, InventoryItem, OfferItem } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { parseNum } from "@/lib/client/format";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { offerBreakdown } from "@/lib/client/profit";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/Field";
import { InlineError, Note } from "@/components/ui/States";
import { useAction } from "@/components/ui/useAction";

export function AcceptOfferModal({
  offer,
  inventory,
  available,
  defaultQty,
  onClose,
  onAccepted,
}: {
  offer: OfferItem | null;
  inventory: InventoryItem | null;
  available: number;
  defaultQty: number;
  onClose: () => void;
  onAccepted: (msg: string) => void;
}) {
  const { t } = useLocale();
  const f = useFmt();
  const [qty, setQty] = useState("");
  const [qErr, setQErr] = useState<string | null>(null);
  const action = useAction();
  const maxQ = offer ? Math.min(offer.maxQuantityKg, available) : 0;

  useEffect(() => {
    if (offer) {
      setQty(String(Math.min(defaultQty, maxQ)));
      setQErr(null);
      action.setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offer?.id]);

  if (!offer || !inventory) return <Modal open={false} onClose={onClose} title="">{null}</Modal>;

  const q = parseNum(qty);
  const valid = Number.isFinite(q) && q > 0 && q <= maxQ;
  const b = offerBreakdown(offer.offeredPricePerKg, valid ? q : 0, inventory.costPerKg, offer.transportCost, offer.storageCost);

  async function confirm() {
    if (!valid) {
      setQErr(t("accept.err.qty", { max: f.kg(maxQ) }));
      return;
    }
    setQErr(null);
    const res = await action.run(() =>
      api<AcceptOfferResponse>(`/api/offers/${encodeURIComponent(offer!.id)}/accept`, { method: "POST", body: { quantityKg: q } }),
    );
    if (res) {
      onAccepted(
        t("accept.success", {
          crop: f.crop(res.order.crop),
          qty: f.kg(res.order.quantityKg),
          buyer: offer!.buyerName,
          left: f.kg(res.inventory.quantityKg),
        }),
      );
      onClose();
    }
  }

  return (
    <Modal
      open={!!offer}
      onClose={onClose}
      title={t("accept.title")}
      description={`${f.crop(inventory.crop)} · ${offer.buyerName}${offer.buyerType ? ` (${f.buyerType(offer.buyerType)})` : ""}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={confirm} loading={action.busy} disabled={!valid} icon={<CheckCircle2 className="size-5" aria-hidden />}>
            {valid ? t("accept.confirmQty", { qty: f.kg(q) }) : t("common.enterQty")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <InputField
          label={t("accept.qty")}
          inputMode="decimal"
          suffix={f.kgUnit}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          error={qErr}
          hint={t("accept.qtyHint", { max: f.kg(maxQ), limit: f.kg(offer.maxQuantityKg), avail: f.kg(available) })}
        />
        <div className="rounded-[16px] border border-line bg-bg p-4">
          <p className="mb-2 font-semibold">{t("accept.recalc")}</p>
          <dl className="tabular flex flex-col gap-1.5 text-[16px]">
            <Row label={t("accept.revenue", { price: f.perKg(offer.offeredPricePerKg), qty: valid ? f.kg(q) : "—" })} value={f.bdt(b.revenue)} />
            <Row label={t("accept.production")} value={b.production === null ? "—" : `− ${f.bdt(b.production)}`} />
            <Row label={t("accept.transport")} value={`− ${f.bdt(b.transportCost)}`} />
            <Row label={t("accept.storage")} value={`− ${f.bdt(b.storageCost)}`} />
            <div className="my-1 border-t border-line" />
            <Row label={t("accept.proceeds")} value={f.bdt(b.netProceeds)} />
            <Row label={t("offers.estNet")} value={f.bdt(b.netProfit)} strong />
          </dl>
        </div>
        <Note tone="blue">{t("accept.note", { expiry: f.dateTime(offer.expiresAt) })}</Note>
        <InlineError message={action.error} />
      </div>
    </Modal>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${strong ? "text-[18px] font-bold text-forest" : ""}`}>
      <dt className={strong ? "" : "text-muted"}>{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
