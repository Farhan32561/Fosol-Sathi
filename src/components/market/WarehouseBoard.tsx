"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { MessagesSquare, Plus, Warehouse } from "lucide-react";
import type { WarehouseItem, WarehouseKind, WarehousePeriod } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { dateInputToIsoEndOfDay, dateInputToIsoStart, dateInputValue, parseNum } from "@/lib/client/format";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { Button } from "@/components/ui/Button";
import { Card, SectionHeader } from "@/components/ui/Card";
import { ChoiceGroup, InputField, TextareaField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Pill } from "@/components/ui/Badges";
import { EmptyState, InlineError } from "@/components/ui/States";
import { useAction } from "@/components/ui/useAction";

export function WarehouseBoard({
  warehouses,
  ownUserId,
  onCreated,
}: {
  warehouses: WarehouseItem[];
  ownUserId?: string;
  onCreated?: (m: string) => void;
}) {
  const { t } = useLocale();
  const f = useFmt();
  const [filter, setFilter] = useState<"all" | WarehouseKind>("all");
  const [open, setOpen] = useState(false);

  const visible = warehouses.filter((w) => filter === "all" || w.kind === filter);
  const filters: { id: "all" | WarehouseKind; label: string }[] = [
    { id: "all", label: t("common.all") },
    { id: "offer", label: f.warehouseKind("offer") },
    { id: "seek", label: f.warehouseKind("seek") },
  ];

  return (
    <Card>
      <SectionHeader
        title={t("wh.title")}
        subtitle={t("wh.subtitle")}
        icon={<Warehouse className="size-5" />}
        action={
          <Button size="md" icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>
            {t("wh.post")}
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t("wh.filterAria")}>
        {filters.map((fl) => (
          <button
            key={fl.id}
            type="button"
            onClick={() => setFilter(fl.id)}
            aria-pressed={filter === fl.id}
            className={`ctl min-h-10 rounded-full border px-3.5 text-[14px] font-semibold ${
              filter === fl.id ? "border-forest bg-forest text-white" : "border-line bg-bg text-ink hover:border-forest"
            }`}
          >
            {fl.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState title={t("wh.empty")} />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visible.map((w) => {
            const isOwn = !!ownUserId && w.userId === ownUserId;
            return (
              <li key={w.id} className="flex flex-col justify-between gap-3 rounded-[14px] border border-line bg-bg p-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Pill tone={w.kind === "offer" ? "forest" : "amber"}>{f.warehouseKind(w.kind)}</Pill>
                    {isOwn && <Pill tone="blue">{t("wh.yours")}</Pill>}
                  </div>
                  <h3 className="mt-2 text-[18px] font-bold">
                    {w.area} — {f.warehouseStorage(w.storageType)}
                  </h3>
                  <p className="mt-1 text-[15px] font-semibold text-forest">
                    {t("wh.capacity", { qty: f.kg(w.capacityKg) })} ·{" "}
                    <span className="tabular">
                      {f.bdt(w.rentBdt)}/{f.period(w.period)}
                    </span>
                  </p>
                  <p className="mt-1 text-[14px] text-muted">
                    {f.date(w.availableFrom)} — {f.date(w.availableUntil)}
                  </p>
                  {w.description && <p className="mt-2 text-[14px] text-ink">{w.description}</p>}
                  {w.userName && <p className="mt-1 text-[13px] text-muted">{w.userName}</p>}
                </div>

                {!isOwn && (
                  <Link
                    href="/messages"
                    className="ctl inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] border border-line bg-surface px-3.5 font-semibold text-ink hover:border-forest"
                  >
                    <MessagesSquare className="size-4 text-forest" aria-hidden />
                    {t("wh.contact")}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <WarehouseModal
        open={open}
        onClose={() => setOpen(false)}
        onCreated={(m) => {
          setOpen(false);
          onCreated?.(m);
        }}
      />
    </Card>
  );
}

function WarehouseModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (m: string) => void }) {
  const { t } = useLocale();
  const f = useFmt();
  const [kind, setKind] = useState<WarehouseKind>("offer");
  const [area, setArea] = useState("");
  const [storageType, setStorageType] = useState("");
  const [capacity, setCapacity] = useState("");
  const [rent, setRent] = useState("");
  const [period, setPeriod] = useState<WarehousePeriod>("day");
  const [from, setFrom] = useState(dateInputValue(0));
  const [until, setUntil] = useState(dateInputValue(14));
  const [description, setDescription] = useState("");
  const [errs, setErrs] = useState<Record<string, string>>({});
  const action = useAction();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const cap = parseNum(capacity);
    const r = parseNum(rent);
    const er: Record<string, string> = {};
    if (!area.trim()) er.area = t("whf.err.area");
    if (!storageType.trim()) er.storageType = t("whf.err.storageType");
    if (!Number.isFinite(cap) || cap <= 0) er.capacity = t("whf.err.capacity");
    if (!Number.isFinite(r) || r < 0) er.rent = t("whf.err.rent");
    if (!from) er.from = t("common.err.date");
    if (!until || until < from) er.until = t("whf.err.until");
    setErrs(er);
    if (Object.keys(er).length) return;

    const res = await action.run(() =>
      api<WarehouseItem>("/api/warehouses", {
        method: "POST",
        body: {
          kind,
          area: area.trim(),
          storageType: storageType.trim(),
          capacityKg: cap,
          rentBdt: r,
          period,
          availableFrom: dateInputToIsoStart(from),
          availableUntil: dateInputToIsoEndOfDay(until),
          description: description.trim(),
        },
      }),
    );
    if (res) {
      const savedArea = area.trim();
      setArea("");
      setStorageType("");
      setCapacity("");
      setRent("");
      setDescription("");
      onCreated(t("whf.success", { area: savedArea }));
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t("whf.title")}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <ChoiceGroup
          legend={t("whf.kind")}
          value={kind}
          onChange={setKind}
          options={[
            { value: "offer", label: f.warehouseKind("offer") },
            { value: "seek", label: f.warehouseKind("seek") },
          ]}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField label={t("whf.area")} value={area} onChange={(e) => setArea(e.target.value)} error={errs.area} />
          <InputField
            label={t("whf.storageType")}
            value={storageType}
            onChange={(e) => setStorageType(e.target.value)}
            placeholder={t("whf.storageTypePlaceholder")}
            error={errs.storageType}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            label={t("whf.capacity")}
            inputMode="decimal"
            suffix={f.kgUnit}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            error={errs.capacity}
          />
          <InputField
            label={t("whf.rent")}
            inputMode="decimal"
            suffix="৳"
            value={rent}
            onChange={(e) => setRent(e.target.value)}
            error={errs.rent}
          />
        </div>

        <ChoiceGroup
          legend={t("whf.period")}
          value={period}
          onChange={setPeriod}
          options={[
            { value: "day", label: t("whf.perDay") },
            { value: "month", label: t("whf.perMonth") },
          ]}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField label={t("whf.from")} type="date" value={from} onChange={(e) => setFrom(e.target.value)} error={errs.from} />
          <InputField label={t("whf.until")} type="date" value={until} min={from} onChange={(e) => setUntil(e.target.value)} error={errs.until} />
        </div>

        <TextareaField label={t("whf.desc")} value={description} onChange={(e) => setDescription(e.target.value)} />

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
