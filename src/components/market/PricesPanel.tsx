"use client";

import { useState, type FormEvent } from "react";
import { ExternalLink, Plus, Tag } from "lucide-react";
import type { PriceItem, PriceKind } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { ALL_SOURCE_BADGE_TEXTS, cropSuggestions, dateInputToIsoStart, dateInputValue, parseNum } from "@/lib/client/format";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { Button } from "@/components/ui/Button";
import { Card, SectionHeader } from "@/components/ui/Card";
import { ChoiceGroup, InputField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Pill, SourceTag } from "@/components/ui/Badges";
import { EmptyState, InlineError, Note } from "@/components/ui/States";
import { useAction } from "@/components/ui/useAction";

const SAFE_URL = /^https?:\/\//i;

export function PricesPanel({
  prices,
  canQuote,
  onCreated,
}: {
  prices: PriceItem[];
  canQuote?: boolean;
  onCreated?: (m: string) => void;
}) {
  const { t } = useLocale();
  const f = useFmt();
  const [filter, setFilter] = useState<"all" | PriceKind>("all");
  const [open, setOpen] = useState(false);

  const visible = prices.filter((p) => filter === "all" || p.kind === filter);
  const filters: { id: "all" | PriceKind; label: string }[] = [
    { id: "all", label: t("common.all") },
    { id: "wholesale", label: f.priceKind("wholesale") },
    { id: "retail", label: f.priceKind("retail") },
  ];

  return (
    <Card>
      <SectionHeader
        title={t("pr.title")}
        subtitle={t("pr.subtitle")}
        icon={<Tag className="size-5" />}
        action={
          canQuote && (
            <Button size="md" icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>
              {t("pr.quote")}
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t("pr.filterAria")}>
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
        <EmptyState title={t("pr.empty")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((p) => {
            const label = p.sourceLabel?.trim();
            const showExtraLabel = !!label && !ALL_SOURCE_BADGE_TEXTS.includes(label);
            return (
              <li key={p.id} className="rounded-[14px] border border-line bg-bg p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-[18px]">{f.crop(p.crop)}</strong>
                    <span className="ml-2 text-[15px] text-muted">{p.market}</span>
                  </div>
                  <span className="tabular text-[20px] font-bold text-forest">{f.perKg(p.pricePerKg)}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                  <Pill>{f.priceKind(p.kind)}</Pill>
                  <SourceTag sourceType={p.sourceType} verified={p.verified} label={p.sourceLabel} />
                  {showExtraLabel && <span>{label}</span>}
                  <span>· {f.date(p.observedAt)}</span>
                  {p.sourceUrl && SAFE_URL.test(p.sourceUrl) && (
                    <a
                      href={p.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-info underline"
                    >
                      {t("pr.sourceLink")}
                      <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4">
        <Note tone="blue">{t("pr.note")}</Note>
      </div>

      {canQuote && (
        <PriceModal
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

function PriceModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (m: string) => void }) {
  const { t, locale } = useLocale();
  const f = useFmt();
  const [crop, setCrop] = useState("");
  const [market, setMarket] = useState("");
  const [price, setPrice] = useState("");
  const [kind, setKind] = useState<PriceKind>("wholesale");
  const [observedAt, setObservedAt] = useState(dateInputValue(0));
  const [errs, setErrs] = useState<Record<string, string>>({});
  const action = useAction();
  const listId = "price-crop-list";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const pr = parseNum(price);
    const er: Record<string, string> = {};
    if (!crop.trim()) er.crop = t("common.err.crop");
    if (!market.trim()) er.market = t("pqf.err.market");
    if (!Number.isFinite(pr) || pr <= 0) er.price = t("pqf.err.price");
    if (!observedAt) er.observedAt = t("pqf.err.date");
    setErrs(er);
    if (Object.keys(er).length) return;

    const res = await action.run(() =>
      api<PriceItem>("/api/prices", {
        method: "POST",
        body: {
          crop: crop.trim(),
          market: market.trim(),
          pricePerKg: pr,
          kind,
          observedAt: dateInputToIsoStart(observedAt),
        },
      }),
    );
    if (res) {
      const savedCrop = crop.trim();
      setCrop("");
      setMarket("");
      setPrice("");
      onCreated(t("pqf.success", { crop: f.crop(savedCrop), price: f.perKg(pr) }));
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t("pqf.title")} description={t("pqf.desc")}>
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

        <InputField
          label={t("df.market")}
          value={market}
          onChange={(e) => setMarket(e.target.value)}
          placeholder={t("df.marketPlaceholder")}
          error={errs.market}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            label={t("common.price")}
            inputMode="decimal"
            suffix={f.perKgUnit}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            error={errs.price}
          />
          <InputField
            label={t("pqf.date")}
            type="date"
            max={dateInputValue(0)}
            value={observedAt}
            onChange={(e) => setObservedAt(e.target.value)}
            error={errs.observedAt}
          />
        </div>

        <ChoiceGroup
          legend={t("pqf.kind")}
          value={kind}
          onChange={setKind}
          options={[
            { value: "wholesale", label: f.priceKind("wholesale") },
            { value: "retail", label: f.priceKind("retail") },
          ]}
        />

        <InlineError message={action.error ? f.error(action.error) : null} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={action.busy}>
            {t("pqf.submit")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
