"use client";

import { useEffect, useMemo, useState } from "react";
import { Award, Calculator, CheckCircle2, Clock, Scale, Truck } from "lucide-react";
import type { InventoryItem, OfferItem, SurplusItem } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { isPast, parseNum } from "@/lib/client/format";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { offerBreakdown } from "@/lib/client/profit";
import { Button } from "@/components/ui/Button";
import { Card, SectionHeader } from "@/components/ui/Card";
import { InputField, SelectField } from "@/components/ui/Field";
import { EmptyState, ErrorState, LoadingBlock, Note } from "@/components/ui/States";
import { Pill } from "@/components/ui/Badges";
import { AcceptOfferModal } from "./AcceptOfferModal";
import { availableKg } from "./InventoryList";

export function OfferComparison({
  inventory,
  surplus,
  selectedId,
  onSelect,
  onAccepted,
  reloadKey,
}: {
  inventory: InventoryItem[];
  surplus: SurplusItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAccepted: (msg: string) => void;
  reloadKey: string;
}) {
  const { t } = useLocale();
  const f = useFmt();
  const item = inventory.find((i) => i.id === selectedId) ?? null;
  const avail = item ? availableKg(item, surplus) : 0;
  const [qtyText, setQtyText] = useState("");
  const [offers, setOffers] = useState<OfferItem[] | null>(null);
  const [loadErr, setLoadErr] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [accepting, setAccepting] = useState<OfferItem | null>(null);
  const [nonce, setNonce] = useState(0);

  // Default compare quantity = full sellable stock
  useEffect(() => {
    if (item) setQtyText(String(avail || item.quantityKg));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  const qty = parseNum(qtyText);
  const qtyValid = Number.isFinite(qty) && qty > 0;

  // Fetch server-ranked offers at the requested quantity (debounced)
  useEffect(() => {
    if (!item || !qtyValid) {
      setOffers(null);
      return;
    }
    const ctrl = new AbortController();
    const tm = setTimeout(async () => {
      setLoading(true);
      setLoadErr(null);
      try {
        const data = await api<OfferItem[]>(
          `/api/offers?inventoryId=${encodeURIComponent(item.id)}&quantityKg=${encodeURIComponent(String(qty))}`,
          { signal: ctrl.signal },
        );
        setOffers(data);
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        setLoadErr(err ?? new Error(""));
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 350);
    return () => {
      clearTimeout(tm);
      ctrl.abort();
    };
  }, [item, qty, qtyValid, nonce, reloadKey]);

  const ranked = useMemo(() => {
    if (!offers) return [];
    return [...offers].sort((a, b) => {
      const ao = a.status === "open" && a.capacitySufficient !== false && !isPast(a.expiresAt) ? 0 : 1;
      const bo = b.status === "open" && b.capacitySufficient !== false && !isPast(b.expiresAt) ? 0 : 1;
      if (ao !== bo) return ao - bo;
      return (b.netProfit ?? -Infinity) - (a.netProfit ?? -Infinity);
    });
  }, [offers]);

  const bestId = ranked.find((o) => o.status === "open" && o.capacitySufficient !== false && !isPast(o.expiresAt))?.id;
  const highestPriceId = useMemo(() => {
    const open = ranked.filter((o) => o.status === "open");
    return open.length ? open.reduce((m, o) => (o.offeredPricePerKg > m.offeredPricePerKg ? o : m)).id : undefined;
  }, [ranked]);

  const options = inventory
    .filter((i) => i.quantityKg > 0)
    .map((i) => ({ value: i.id, label: `${f.crop(i.crop)} · ${f.kg(availableKg(i, surplus))}` }));

  return (
    <Card labelledBy="offers-title">
      <SectionHeader id="offers-title" title={t("offers.title")} subtitle={t("offers.subtitle")} icon={<Scale className="size-5" />} />
      {options.length === 0 ? (
        <EmptyState title={t("offers.noCrops.title")} body={t("offers.noCrops.body")} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField
              label={t("common.whichCrop")}
              value={selectedId ?? ""}
              onChange={(e) => onSelect(e.target.value)}
              options={[{ value: "", label: t("common.chooseCrop"), disabled: true }, ...options]}
            />
            <InputField
              label={t("offers.qty")}
              inputMode="decimal"
              suffix={f.kgUnit}
              value={qtyText}
              onChange={(e) => setQtyText(e.target.value)}
              error={item && !qtyValid && qtyText !== "" ? t("offers.err.qty") : null}
              disabled={!item}
            />
          </div>

          <div className="mt-4" aria-live="polite">
            {!item ? (
              <EmptyState title={t("offers.pickOne")} icon={<Calculator className="size-8" />} />
            ) : loading && !offers ? (
              <LoadingBlock rows={3} label={t("offers.loading")} />
            ) : loadErr ? (
              <ErrorState message={f.error(loadErr)} onRetry={() => setNonce((n) => n + 1)} />
            ) : ranked.length === 0 ? (
              <EmptyState title={t("offers.empty.title")} body={t("offers.empty.body")} />
            ) : (
              <ol className={`flex flex-col gap-3 ${loading ? "opacity-60" : ""}`}>
                {ranked.map((o, idx) => {
                  const isBest = o.id === bestId;
                  const expired = o.status === "expired" || isPast(o.expiresAt);
                  const partial = o.capacitySufficient === false;
                  const evalQ = o.evaluatedQuantityKg ?? qty;
                  const b = offerBreakdown(o.offeredPricePerKg, evalQ, item.costPerKg, o.transportCost, o.storageCost);
                  const net = o.netProfit ?? b.netProfit;
                  const canAccept = o.status === "open" && !expired && avail > 0;
                  return (
                    <li
                      key={o.id}
                      className={`rounded-[16px] border-2 p-4 ${isBest ? "border-forest bg-[#F7FBF4]" : "border-line bg-surface"} ${
                        expired || o.status === "accepted" ? "opacity-70" : ""
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="tabular text-[15px] font-bold text-muted">#{f.int(idx + 1)}</span>
                            <h3 className="text-[18px] font-bold">{o.buyerName}</h3>
                            {o.buyerType && <Pill>{f.buyerType(o.buyerType)}</Pill>}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {isBest && (
                              <Pill tone="forest" icon={<Award className="size-3.5" aria-hidden />}>
                                {t("offers.best")}
                              </Pill>
                            )}
                            {o.id === highestPriceId && !isBest && <Pill tone="blue">{t("offers.highestPrice")}</Pill>}
                            {partial && <Pill tone="amber">{t("offers.partial", { qty: f.kg(o.maxQuantityKg) })}</Pill>}
                            {expired && <Pill tone="red">{t("common.expired")}</Pill>}
                            {o.status === "accepted" && <Pill tone="neutral">{t("common.accepted")}</Pill>}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[13px] text-muted">{t("offers.estNet")}</p>
                          <p className={`tabular text-[24px] font-bold leading-tight ${net !== null && net < 0 ? "text-danger" : "text-forest"}`}>
                            {f.bdt(net)}
                          </p>
                          <p className="tabular text-[13px] text-muted">{t("offers.forQty", { qty: f.kg(evalQ) })}</p>
                        </div>
                      </div>

                      <dl className="tabular mt-3 grid grid-cols-2 gap-x-4 gap-y-1 rounded-[12px] bg-bg p-3 text-[15px] sm:grid-cols-3">
                        <BD label={t("common.price")} value={f.perKg(o.offeredPricePerKg)} />
                        <BD label={t("offers.revenue")} value={f.bdt(b.revenue)} />
                        <BD label={t("offers.production")} value={b.production === null ? "—" : `− ${f.bdt(b.production)}`} />
                        <BD label={t("offers.transport")} value={`− ${f.bdt(o.transportCost)}`} icon={<Truck className="size-3.5" aria-hidden />} />
                        <BD label={t("offers.storage")} value={`− ${f.bdt(o.storageCost)}`} />
                        <BD label={t("offers.netProceeds")} value={f.bdt(o.netProceeds ?? b.netProceeds)} />
                      </dl>
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <p className="inline-flex items-center gap-1.5 text-[14px] text-muted">
                          <Clock className="size-4" aria-hidden />
                          {t("offers.expiry", { time: f.dateTime(o.expiresAt), qty: f.kg(o.maxQuantityKg) })}
                        </p>
                        <Button
                          variant={isBest ? "primary" : "secondary"}
                          onClick={() => setAccepting(o)}
                          disabled={!canAccept}
                          icon={<CheckCircle2 className="size-5" aria-hidden />}
                        >
                          {t("offers.accept")}
                        </Button>
                      </div>
                      {f.serverText(o.assumptionsNote) && <p className="mt-2 text-[13px] text-muted">{f.serverText(o.assumptionsNote)}</p>}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
          <div className="mt-4">
            <Note>{t("offers.note")}</Note>
          </div>
        </>
      )}

      <AcceptOfferModal
        offer={accepting}
        inventory={item}
        available={avail}
        defaultQty={qtyValid ? qty : avail}
        onClose={() => setAccepting(null)}
        onAccepted={(msg) => {
          onAccepted(msg);
          setNonce((n) => n + 1);
        }}
      />
    </Card>
  );
}

function BD({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="inline-flex items-center gap-1 text-[13px] text-muted">
        {icon}
        {label}
      </dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
