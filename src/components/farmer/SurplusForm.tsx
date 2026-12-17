"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, LifeBuoy, Recycle, Utensils } from "lucide-react";
import type { InventoryItem, SurplusDraft, SurplusEligibility, SurplusItem } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { dateInputToIsoEndOfDay, dateInputValue, isoToDateInput, parseNum } from "@/lib/client/format";
import { freshnessOf } from "@/lib/client/freshness";
import { useFmt, useLocale, type MessageKey } from "@/lib/client/i18n";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CheckboxField, ChoiceGroup, InputField, SelectField } from "@/components/ui/Field";
import { InlineError, Note } from "@/components/ui/States";
import { FreshnessBadge, RiskBadge } from "@/components/ui/Badges";
import { useAction } from "@/components/ui/useAction";
import { availableKg, sortByRisk } from "./InventoryList";

export interface SurplusFormState {
  open: boolean;
  inventoryId?: string;
  draft?: SurplusDraft;
  fromAi?: boolean;
}

type ErrEntry = { key: MessageKey; vars?: Record<string, string> };

export function SurplusForm({
  state,
  inventory,
  surplus,
  onClose,
  onSaved,
}: {
  state: SurplusFormState;
  inventory: InventoryItem[];
  surplus: SurplusItem[];
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const { t } = useLocale();
  const f = useFmt();
  const [step, setStep] = useState<"edit" | "confirm">("edit");
  const [invId, setInvId] = useState("");
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState("");
  const [elig, setElig] = useState<SurplusEligibility>("edible");
  const [expires, setExpires] = useState(dateInputValue(2));
  const [edibleOk, setEdibleOk] = useState(false);
  const [noGuarantee, setNoGuarantee] = useState(false);
  const [errs, setErrs] = useState<Record<string, ErrEntry>>({});
  const action = useAction();

  useEffect(() => {
    if (!state.open) return;
    const d = state.draft;
    const id = d?.inventoryId ?? state.inventoryId ?? sortByRisk(inventory)[0]?.id ?? "";
    const inv = inventory.find((i) => i.id === id);
    setInvId(id);
    setQty(d ? String(d.quantityKg) : inv ? String(availableKg(inv, surplus)) : "");
    setPrice(d ? String(d.pricePerKg) : "");
    setElig(d?.eligibility ?? (inv && !inv.edibleConfirmed && inv.condition !== "good" ? "nonfood" : "edible"));
    setExpires(d ? isoToDateInput(d.expiresAt) || dateInputValue(2) : dateInputValue(2));
    setEdibleOk(false);
    setNoGuarantee(false);
    setErrs({});
    setStep("edit");
    action.setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.open, state.draft, state.inventoryId]);

  const inv = inventory.find((i) => i.id === invId) ?? null;
  const avail = inv ? availableKg(inv, surplus) : 0;
  const q = parseNum(qty);
  const p = parseNum(price);
  const err = (k: string) => (errs[k] ? t(errs[k].key, errs[k].vars) : undefined);

  function validate(): boolean {
    const e: Record<string, ErrEntry> = {};
    if (!inv) e.inv = { key: "common.err.chooseCrop" };
    if (!Number.isFinite(q) || q <= 0) e.qty = { key: "common.err.qtyPositive" };
    else if (q > avail) e.qty = { key: "sf.err.qtyMax", vars: { qty: f.kg(avail) } };
    if (!Number.isFinite(p) || p < 0) e.price = { key: "sf.err.price" };
    if (!expires) e.expires = { key: "sf.err.expires" };
    else if (expires < dateInputValue(0)) e.expires = { key: "common.err.dateTodayOrLater" };
    if (elig === "edible" && inv?.condition === "unknown") e.edible = { key: "sf.err.unknown" };
    else if (elig === "edible" && !edibleOk) e.edible = { key: "sf.err.edible" };
    if (elig === "nonfood" && inv?.edibleConfirmed) e.elig = { key: "sf.err.nonfood" };
    setErrs(e);
    return Object.keys(e).length === 0;
  }

  async function submit() {
    if (!inv || !noGuarantee) {
      setErrs((e) => ({ ...e, guarantee: { key: "sf.err.guarantee" } }));
      return;
    }
    const res = await action.run(async () => {
      // Farmer's explicit confirmation is also saved to the stock record so the server can allow edible sale.
      if (elig === "edible" && !inv.edibleConfirmed) {
        await api<InventoryItem>(`/api/inventory/${encodeURIComponent(inv.id)}`, { method: "PATCH", body: { edibleConfirmed: true } });
      }
      return api<SurplusItem>("/api/surplus", {
        method: "POST",
        body: {
          inventoryId: inv.id,
          quantityKg: q,
          pricePerKg: p,
          eligibility: elig,
          expiresAt: dateInputToIsoEndOfDay(expires),
        },
      });
    });
    if (res) {
      onSaved(t("sf.success", { crop: f.crop(res.crop), qty: f.kg(res.quantityKg), price: f.perKg(res.pricePerKg) }));
      onClose();
    }
  }

  const buyers = elig === "edible" ? t("sf.buyersEdible") : t("sf.buyersNonfood");

  return (
    <Modal
      open={state.open}
      onClose={onClose}
      title={step === "edit" ? t("sf.titleEdit") : t("sf.titleConfirm")}
      description={state.fromAi ? t("sf.fromAi") : undefined}
    >
      {step === "edit" ? (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (validate()) setStep("confirm");
          }}
          className="flex flex-col gap-4"
        >
          <SelectField
            label={t("common.whichCrop")}
            value={invId}
            onChange={(e) => {
              setInvId(e.target.value);
              const ni = inventory.find((i) => i.id === e.target.value);
              if (ni) setQty(String(availableKg(ni, surplus)));
            }}
            error={err("inv")}
            options={[
              { value: "", label: t("common.chooseCrop"), disabled: true },
              ...sortByRisk(inventory).map((i) => ({
                value: i.id,
                label: `${f.crop(i.crop)} · ${f.kg(availableKg(i, surplus))} · ${f.freshness(freshnessOf(i))}`,
                disabled: availableKg(i, surplus) <= 0,
              })),
            ]}
          />
          {inv && (
            <div className="flex flex-wrap items-center gap-2 text-[15px]">
              <FreshnessBadge category={freshnessOf(inv)} size="sm" />
              <RiskBadge risk={inv.risk} size="sm" />
              <span className="text-muted">{f.riskReason(inv)}</span>
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label={t("common.quantity")}
              inputMode="decimal"
              suffix={f.kgUnit}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              error={err("qty")}
              hint={inv ? t("sf.sellableHint", { qty: f.kg(avail) }) : undefined}
            />
            <InputField
              label={t("sf.price")}
              inputMode="decimal"
              suffix={f.perKgUnit}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              error={err("price")}
            />
          </div>
          <ChoiceGroup
            legend={t("sf.useLegend")}
            value={elig}
            onChange={setElig}
            options={[
              { value: "edible", label: f.eligibility("edible"), hint: t("sf.edibleHint"), icon: <Utensils className="size-5" /> },
              { value: "nonfood", label: f.eligibility("nonfood"), hint: t("sf.nonfoodHint"), icon: <Recycle className="size-5" /> },
            ]}
          />
          {errs.elig && (
            <p role="alert" className="-mt-2 text-[14px] font-medium text-danger">
              {err("elig")}
            </p>
          )}
          {elig === "edible" && (
            <CheckboxField
              label={t("sf.edibleConfirm")}
              hint={inv && !inv.edibleConfirmed ? t("sf.edibleSaveHint") : undefined}
              checked={edibleOk}
              onChange={setEdibleOk}
              error={err("edible")}
            />
          )}
          <InputField
            label={t("sf.expires")}
            type="date"
            min={dateInputValue(0)}
            value={expires}
            onChange={(e) => setExpires(e.target.value)}
            error={err("expires")}
            hint={t("sf.expiresHint")}
          />
          {Number.isFinite(q) && Number.isFinite(p) && q > 0 && (
            <p className="tabular rounded-[12px] bg-moss px-4 py-3 text-[16px]">
              {t("sf.totalEst")} <strong>{f.bdt(q * p)}</strong> ({f.kg(q)} × {f.perKg(p)})
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" icon={<ArrowRight className="size-5" aria-hidden />}>
              {t("sf.next")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          <dl className="tabular grid grid-cols-2 gap-3 rounded-[16px] border border-line bg-bg p-4 text-[16px]">
            <div><dt className="text-muted">{t("common.crop")}</dt><dd className="font-semibold">{f.crop(inv?.crop)}</dd></div>
            <div><dt className="text-muted">{t("common.quantity")}</dt><dd className="font-semibold">{f.kg(q)}</dd></div>
            <div><dt className="text-muted">{t("common.price")}</dt><dd className="font-semibold">{f.perKg(p)}</dd></div>
            <div><dt className="text-muted">{t("sf.total")}</dt><dd className="font-semibold">{f.bdt(q * p)}</dd></div>
            <div><dt className="text-muted">{t("sf.use")}</dt><dd className="font-semibold">{f.eligibility(elig)}</dd></div>
            <div><dt className="text-muted">{t("sf.expiry")}</dt><dd className="font-semibold">{f.date(dateInputToIsoEndOfDay(expires))}</dd></div>
          </dl>
          <p className="text-[16px]">
            {t("sf.whoCanBuy")} <strong>{buyers}</strong>
          </p>
          <CheckboxField label={t("sf.noGuarantee")} checked={noGuarantee} onChange={setNoGuarantee} error={err("guarantee")} />
          {elig === "edible" && <Note tone="amber">{t("sf.unsafe")}</Note>}
          <InlineError message={action.error} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setStep("edit")} icon={<ArrowLeft className="size-5" aria-hidden />}>
              {t("sf.change")}
            </Button>
            <Button onClick={submit} loading={action.busy} disabled={!noGuarantee} icon={<LifeBuoy className="size-5" aria-hidden />}>
              {t("sf.publish")}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
