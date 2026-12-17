"use client";

import { useEffect, useState } from "react";
import { Scissors } from "lucide-react";
import type { FreshnessCategory, InventoryItem, ProduceCondition, SplitInventoryInput, SplitInventoryResponse, StorageType, SurplusItem } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { CONDITION_LABELS, STORAGE_LABELS, parseNum } from "@/lib/client/format";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CheckboxField, ChoiceGroup, InputField } from "@/components/ui/Field";
import { FreshnessBadge } from "@/components/ui/Badges";
import { InlineError, Note } from "@/components/ui/States";
import { useAction } from "@/components/ui/useAction";
import { availableKg } from "./InventoryList";

/** Category the new lot will get when it is decidable without the server's age estimate. */
function previewCategory(condition: ProduceCondition, edible: boolean): FreshnessCategory | null {
  if (!edible && condition === "damaged") return "nonfood_recovery";
  if (condition === "unknown" || !edible) return "requires_inspection";
  if (condition === "damaged") return "urgent_sale";
  return null; // good + edible → depends on harvest age & storage; server decides
}

/**
 * Split a deteriorated / non-food / needs-inspection portion off a lot
 * (POST /api/inventory/[id]/split). Only unreserved available stock can be split.
 */
export function SplitLotModal({
  item,
  surplus,
  onClose,
  onSplit,
}: {
  item: InventoryItem | null;
  surplus: SurplusItem[];
  onClose: () => void;
  onSplit: (msg: string) => void;
}) {
  const { t } = useLocale();
  const f = useFmt();
  const [qty, setQty] = useState("");
  const [condition, setCondition] = useState<ProduceCondition>("damaged");
  const [edible, setEdible] = useState(false);
  const [storage, setStorage] = useState<StorageType>("ambient");
  const [qErr, setQErr] = useState<string | null>(null);
  const [eErr, setEErr] = useState<string | null>(null);
  const action = useAction();

  useEffect(() => {
    if (!item) return;
    setQty("");
    setCondition("damaged");
    setEdible(false);
    setStorage(item.storage);
    setQErr(null);
    setEErr(null);
    action.setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  // "Unknown" condition can never be confirmed edible.
  useEffect(() => {
    if (condition === "unknown") setEdible(false);
  }, [condition]);

  if (!item) return <Modal open={false} onClose={onClose} title="">{null}</Modal>;

  const avail = availableKg(item, surplus);
  const q = parseNum(qty);
  const valid = Number.isFinite(q) && q > 0 && q < avail;
  const cat = previewCategory(condition, edible);

  async function submit() {
    if (!item) return;
    if (!valid) {
      setQErr(t("split.err.qty", { max: f.kg(avail) }));
      return;
    }
    if (edible && condition === "unknown") {
      setEErr(t("split.err.edibleUnknown"));
      return;
    }
    setQErr(null);
    setEErr(null);
    const body: SplitInventoryInput = { quantityKg: q, condition, edibleConfirmed: edible, storage };
    const res = await action.run(() =>
      api<SplitInventoryResponse>(`/api/inventory/${encodeURIComponent(item.id)}/split`, { method: "POST", body }),
    );
    if (res) {
      onSplit(t("split.success", { crop: f.crop(res.splitLot.crop), qty: f.kg(res.splitLot.quantityKg) }));
      onClose();
    }
  }

  return (
    <Modal
      open={!!item}
      onClose={onClose}
      title={t("split.title")}
      description={t("split.desc", { crop: f.crop(item.crop), qty: f.kg(avail) })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} loading={action.busy} disabled={!valid || avail <= 0} icon={<Scissors className="size-5" aria-hidden />}>
            {valid ? t("split.submit", { qty: f.kg(q) }) : t("common.enterQty")}
          </Button>
        </>
      }
    >
      {avail <= 0 ? (
        <Note tone="amber">{t("split.noStock")}</Note>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-[15px] text-muted">{t("split.intro")}</p>
          <InputField
            label={t("split.qty")}
            inputMode="decimal"
            suffix={f.kgUnit}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            error={qErr}
            hint={t("split.qtyHint", { max: f.kg(avail) })}
          />
          <ChoiceGroup
            legend={t("split.condition")}
            value={condition}
            onChange={setCondition}
            columns={3}
            options={(Object.keys(CONDITION_LABELS) as ProduceCondition[]).map((v) => ({ value: v, label: f.condition(v) }))}
          />
          <CheckboxField
            label={t("split.edible")}
            hint={t("split.edibleHint")}
            checked={edible}
            onChange={(v) => {
              setEdible(v && condition !== "unknown");
              setEErr(v && condition === "unknown" ? t("split.err.edibleUnknown") : null);
            }}
            error={eErr}
          />
          <ChoiceGroup
            legend={t("split.storage")}
            value={storage}
            onChange={setStorage}
            columns={3}
            options={(Object.keys(STORAGE_LABELS) as StorageType[]).map((v) => ({ value: v, label: f.storage(v) }))}
          />
          {valid && (
            <div className="tabular flex flex-col gap-1.5 rounded-[12px] bg-moss px-4 py-3 text-[15px]">
              <p className="flex flex-wrap items-center gap-1.5">
                {t("split.preview", { qty: f.kg(q) })}
                {cat ? <FreshnessBadge category={cat} size="sm" /> : <span className="text-muted">{t("split.previewServer")}</span>}
              </p>
              <p>{t("split.remaining", { qty: f.kg(Math.round((item.quantityKg - q) * 1000) / 1000) })}</p>
            </div>
          )}
          <Note tone="blue">{t("split.note")}</Note>
          <InlineError message={action.error} />
        </div>
      )}
    </Modal>
  );
}
