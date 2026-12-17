"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Save } from "lucide-react";
import type { InventoryItem, ProduceCondition, StorageType } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import {
  CONDITION_LABELS,
  STORAGE_LABELS,
  cropSuggestions,
  dateInputToIsoStart,
  dateInputValue,
  isoToDateInput,
  parseNum,
} from "@/lib/client/format";
import { useFmt, useLocale, type MessageKey } from "@/lib/client/i18n";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CheckboxField, ChoiceGroup, InputField } from "@/components/ui/Field";
import { InlineError, Note } from "@/components/ui/States";
import { useAction } from "@/components/ui/useAction";

export function InventoryForm({
  open,
  item,
  onClose,
  onSaved,
}: {
  open: boolean;
  item?: InventoryItem | null;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const { t, locale } = useLocale();
  const f = useFmt();
  const editing = !!item;
  const [crop, setCrop] = useState("");
  const [qty, setQty] = useState("");
  const [cost, setCost] = useState("");
  const [harvested, setHarvested] = useState(dateInputValue(0));
  const [storage, setStorage] = useState<StorageType>("ambient");
  const [condition, setCondition] = useState<ProduceCondition>("good");
  const [edible, setEdible] = useState(false);
  const [errs, setErrs] = useState<Record<string, MessageKey>>({});
  const action = useAction();

  useEffect(() => {
    if (!open) return;
    setCrop(item ? f.crop(item.crop) : "");
    setQty(item ? String(item.quantityKg) : "");
    setCost(item?.costPerKg !== undefined ? String(item.costPerKg) : "");
    setHarvested(item ? isoToDateInput(item.harvestedAt) : dateInputValue(0));
    setStorage(item?.storage ?? "ambient");
    setCondition(item?.condition ?? "good");
    setEdible(item?.edibleConfirmed ?? false);
    setErrs({});
    action.setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item]);

  const err = (k: string) => (errs[k] ? t(errs[k]) : undefined);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const q = parseNum(qty);
    const c = parseNum(cost);
    const errors: Record<string, MessageKey> = {};
    if (crop.trim().length < 1) errors.crop = "invf.err.crop";
    if (!Number.isFinite(q) || q <= 0) errors.qty = "invf.err.qty";
    if (!Number.isFinite(c) || c < 0) errors.cost = "invf.err.cost";
    if (!harvested) errors.harvested = "common.err.date";
    else if (harvested > dateInputValue(0)) errors.harvested = "invf.err.future";
    setErrs(errors);
    if (Object.keys(errors).length) return;

    const full = {
      crop: crop.trim(),
      quantityKg: q,
      costPerKg: c,
      harvestedAt: dateInputToIsoStart(harvested),
      storage,
      condition,
      edibleConfirmed: edible,
    };
    // When editing, send ONLY changed fields (server locks some fields while stock is reserved by rescue listings).
    let body: Partial<typeof full> = full;
    if (item) {
      const diff: Partial<typeof full> = {};
      if (crop.trim() !== f.crop(item.crop)) diff.crop = full.crop;
      if (q !== item.quantityKg) diff.quantityKg = q;
      if (c !== item.costPerKg) diff.costPerKg = c;
      if (harvested !== isoToDateInput(item.harvestedAt)) diff.harvestedAt = full.harvestedAt;
      if (storage !== item.storage) diff.storage = storage;
      if (condition !== item.condition) diff.condition = condition;
      if (edible !== item.edibleConfirmed) diff.edibleConfirmed = edible;
      if (Object.keys(diff).length === 0) {
        onClose();
        return;
      }
      body = diff;
    }
    const saved = await action.run(() =>
      editing
        ? api<InventoryItem>(`/api/inventory/${encodeURIComponent(item!.id)}`, { method: "PATCH", body })
        : api<InventoryItem>("/api/inventory", { method: "POST", body }),
    );
    if (saved) {
      onSaved(editing ? t("invf.updated", { crop: f.crop(saved.crop) }) : t("invf.added", { crop: f.crop(saved.crop), qty: f.kg(saved.quantityKg) }));
      onClose();
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? t("invf.titleEdit") : t("invf.titleNew")} description={t("invf.desc")}>
      <form id="inventory-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <InputField
          label={t("invf.crop")}
          list="crop-suggestions"
          placeholder={t("invf.cropPlaceholder")}
          value={crop}
          onChange={(e) => setCrop(e.target.value)}
          error={err("crop")}
          maxLength={40}
        />
        <datalist id="crop-suggestions">
          {cropSuggestions(locale).map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField label={t("common.quantity")} inputMode="decimal" suffix={f.kgUnit} value={qty} onChange={(e) => setQty(e.target.value)} error={err("qty")} />
          <InputField
            label={t("invf.cost")}
            inputMode="decimal"
            suffix={f.perKgUnit}
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            error={err("cost")}
          />
        </div>
        <InputField
          label={t("invf.harvested")}
          type="date"
          max={dateInputValue(0)}
          value={harvested}
          onChange={(e) => setHarvested(e.target.value)}
          error={err("harvested")}
        />
        <ChoiceGroup
          legend={t("invf.storage")}
          value={storage}
          onChange={setStorage}
          columns={3}
          options={(Object.keys(STORAGE_LABELS) as StorageType[]).map((v) => ({ value: v, label: f.storage(v) }))}
        />
        <ChoiceGroup
          legend={t("invf.condition")}
          value={condition}
          onChange={setCondition}
          columns={3}
          options={(Object.keys(CONDITION_LABELS) as ProduceCondition[]).map((v) => ({ value: v, label: f.condition(v) }))}
        />
        <CheckboxField label={t("invf.edible")} hint={t("invf.edibleHint")} checked={edible} onChange={setEdible} />
        <Note>{t("invf.note")}</Note>
        <InlineError message={action.error} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={action.busy} icon={<Save className="size-5" aria-hidden />}>
            {editing ? t("invf.save") : t("farmer.tile.add")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
