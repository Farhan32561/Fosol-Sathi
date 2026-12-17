"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import type { InventoryItem, OfferItem } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { dateInputToIsoEndOfDay, dateInputValue, parseNum } from "@/lib/client/format";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/Field";
import { InlineError, Note } from "@/components/ui/States";
import { useAction } from "@/components/ui/useAction";

export function OfferForm({ item, onClose, onCreated }: { item: InventoryItem | null; onClose: () => void; onCreated: (m: string) => void }) {
  const { t } = useLocale();
  const f = useFmt();
  const avail = item ? item.availableQuantityKg ?? item.quantityKg : 0;
  const [price, setPrice] = useState("");
  const [maxQ, setMaxQ] = useState("");
  const [transport, setTransport] = useState("0");
  const [storage, setStorage] = useState("0");
  const [expires, setExpires] = useState(dateInputValue(2));
  const [errs, setErrs] = useState<Record<string, string>>({});
  const action = useAction();

  useEffect(() => {
    if (item) {
      setPrice("");
      setMaxQ(String(avail));
      setTransport("0");
      setStorage("0");
      setExpires(dateInputValue(2));
      setErrs({});
      action.setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  const p = parseNum(price);
  const q = parseNum(maxQ);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!item) return;
    const tr = parseNum(transport);
    const st = parseNum(storage);
    const er: Record<string, string> = {};
    if (!Number.isFinite(p) || p <= 0) er.price = t("of.err.price");
    if (!Number.isFinite(q) || q <= 0) er.maxQ = t("common.err.qtyPositive");
    if (!Number.isFinite(tr) || tr < 0) er.transport = t("common.err.nonNegative");
    if (!Number.isFinite(st) || st < 0) er.storage = t("common.err.nonNegative");
    if (!expires || expires < dateInputValue(0)) er.expires = t("common.err.dateTodayOrLater");
    setErrs(er);
    if (Object.keys(er).length) return;
    const res = await action.run(() =>
      api<OfferItem>("/api/offers", {
        method: "POST",
        body: {
          inventoryId: item.id,
          offeredPricePerKg: p,
          maxQuantityKg: q,
          transportCost: tr,
          storageCost: st,
          expiresAt: dateInputToIsoEndOfDay(expires),
        },
      }),
    );
    if (res) {
      onCreated(t("of.success", { crop: f.crop(item.crop), price: f.perKg(p) }));
      onClose();
    }
  }

  return (
    <Modal
      open={!!item}
      onClose={onClose}
      title={t("of.title")}
      description={item ? t("of.desc", { crop: f.crop(item.crop), farmer: item.farmerName ?? t("common.farmer"), qty: f.kg(avail) }) : undefined}
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField label={t("of.price")} inputMode="decimal" suffix={f.perKgUnit} value={price} onChange={(e) => setPrice(e.target.value)} error={errs.price} />
          <InputField
            label={t("of.maxQty")}
            inputMode="decimal"
            suffix={f.kgUnit}
            value={maxQ}
            onChange={(e) => setMaxQ(e.target.value)}
            error={errs.maxQ}
            hint={t("of.maxQtyHint")}
          />
          <InputField
            label={t("of.transport")}
            inputMode="decimal"
            suffix="৳"
            value={transport}
            onChange={(e) => setTransport(e.target.value)}
            error={errs.transport}
            hint={t("of.transportHint")}
          />
          <InputField label={t("of.storage")} inputMode="decimal" suffix="৳" value={storage} onChange={(e) => setStorage(e.target.value)} error={errs.storage} />
        </div>
        <InputField label={t("of.expiry")} type="date" min={dateInputValue(0)} value={expires} onChange={(e) => setExpires(e.target.value)} error={errs.expires} />
        {Number.isFinite(p) && Number.isFinite(q) && p > 0 && q > 0 && (
          <p className="tabular rounded-[12px] bg-moss px-4 py-3 text-[15px]">
            {t("of.maxValue")} <strong>{f.bdt(p * q)}</strong>
          </p>
        )}
        <Note>{t("of.note")}</Note>
        <InlineError message={action.error} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" size="md" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" size="md" loading={action.busy} icon={<Send className="size-5" aria-hidden />}>{t("of.send")}</Button>
        </div>
      </form>
    </Modal>
  );
}
