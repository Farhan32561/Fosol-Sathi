"use client";

import { useState, type FormEvent } from "react";
import { Award, CheckCircle2, PackageCheck, Star } from "lucide-react";
import type { OrderItem, RatingItem } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { Button } from "@/components/ui/Button";
import { Card, SectionHeader } from "@/components/ui/Card";
import { TextareaField } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Pill } from "@/components/ui/Badges";
import { EmptyState, InlineError, Note } from "@/components/ui/States";
import { useAction } from "@/components/ui/useAction";

export function OrdersPanel({
  orders,
  ratings,
  role,
  onChanged,
}: {
  orders: OrderItem[];
  ratings: RatingItem[];
  role: "farmer" | "buyer";
  onChanged: (msg: string) => void;
}) {
  const { t } = useLocale();
  const f = useFmt();
  const [ratingOrder, setRatingOrder] = useState<OrderItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const action = useAction();

  const ratedOrderIds = new Set(ratings.map((r) => r.orderId));

  async function complete(order: OrderItem) {
    setBusyId(order.id);
    const res = await action.run(() => api<OrderItem>(`/api/orders/${encodeURIComponent(order.id)}/complete`, { method: "POST" }));
    setBusyId(null);
    if (res) {
      onChanged(t("ord.completedToast", { crop: f.crop(order.crop), qty: f.kg(order.quantityKg) }));
    }
  }

  return (
    <Card>
      <SectionHeader title={t("ord.title")} subtitle={t("ord.subtitle")} icon={<PackageCheck className="size-5" />} />

      <InlineError message={action.error ? f.error(action.error) : null} />

      {orders.length === 0 ? (
        <EmptyState title={t("ord.empty")} />
      ) : (
        <ul className="mt-2 flex flex-col gap-3">
          {orders.map((o) => {
            const peerName = role === "farmer" ? o.buyerName || "—" : o.farmerName || "—";
            const peerRole = role === "farmer" ? t("common.buyer") : t("common.farmer");
            const isDone = o.status === "completed";
            const isRated = o.rated || ratedOrderIds.has(o.id);
            const total = o.quantityKg * o.pricePerKg;

            return (
              <li key={o.id} className="flex flex-col gap-3 rounded-[14px] border border-line bg-bg p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[18px]">
                      {f.crop(o.crop)} · <span className="tabular">{f.kg(o.quantityKg)}</span>
                    </strong>
                    <Pill tone={isDone ? "forest" : "blue"}>{isDone ? t("ord.done") : t("ord.pending")}</Pill>
                    {o.surplusId && <Pill tone="amber">{t("ord.rescue")}</Pill>}
                    {isRated && <Pill tone="forest">{t("ord.rated")}</Pill>}
                  </div>
                  <p className="mt-1 text-[15px] text-muted">
                    {t("ord.peer", { role: peerRole, name: peerName })} · {f.perKg(o.pricePerKg)}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-muted">
                    <span>
                      {t("ord.total")}: <strong className="tabular text-ink">{f.bdt(total)}</strong>
                    </span>
                    {role === "farmer" && o.netProfit !== undefined && (
                      <span>
                        {t("offers.estNet")}: <strong className="tabular text-forest">{f.bdt(o.netProfit)}</strong>
                      </span>
                    )}
                    <span>
                      {t("ord.created")}: {f.dateTime(o.createdAt)}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {!isDone && (
                    <Button
                      size="md"
                      variant="primary"
                      loading={busyId === o.id && action.busy}
                      icon={<CheckCircle2 className="size-4" />}
                      onClick={() => complete(o)}
                    >
                      {t("ord.markDone")}
                    </Button>
                  )}
                  {role === "buyer" && isDone && !isRated && (
                    <Button size="md" variant="secondary" icon={<Star className="size-4" />} onClick={() => setRatingOrder(o)}>
                      {t("ord.rate")}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4">
        <Note>{t("ord.note")}</Note>
      </div>

      <RateModal
        order={ratingOrder}
        onClose={() => setRatingOrder(null)}
        onRated={(m) => {
          setRatingOrder(null);
          onChanged(m);
        }}
      />
    </Card>
  );
}

function RateModal({ order, onClose, onRated }: { order: OrderItem | null; onClose: () => void; onRated: (m: string) => void }) {
  const { t } = useLocale();
  const f = useFmt();
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const action = useAction();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!order) return;
    if (stars < 1 || stars > 5) {
      setErr(t("rate.err"));
      return;
    }
    setErr(null);
    const res = await action.run(() =>
      api<RatingItem>("/api/ratings", {
        method: "POST",
        body: { orderId: order.id, stars, comment: comment.trim() },
      }),
    );
    if (res) {
      setComment("");
      setStars(5);
      onRated(t("rate.success", { n: f.int(stars) }));
    }
  }

  return (
    <Modal
      open={!!order}
      onClose={onClose}
      title={t("rate.title")}
      description={order ? t("rate.desc", { crop: f.crop(order.crop), qty: f.kg(order.quantityKg) }) : undefined}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-[16px] font-semibold text-ink">{t("rate.legend")}</legend>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setStars(n)}
                aria-label={t("rate.starAria", { n: f.int(n) })}
                aria-pressed={stars === n}
                className={`ctl inline-flex min-h-12 min-w-12 items-center justify-center gap-1 rounded-[12px] border px-3 font-bold ${
                  stars >= n ? "border-amber bg-[#FBF0E1] text-amber" : "border-line bg-surface text-muted"
                }`}
              >
                <Star className={`size-5 ${stars >= n ? "fill-current" : ""}`} aria-hidden />
                <span className="tabular">{f.int(n)}</span>
              </button>
            ))}
          </div>
          {err && <InlineError message={err} />}
        </fieldset>

        <TextareaField label={t("rate.comment")} value={comment} onChange={(e) => setComment(e.target.value)} />

        <InlineError message={action.error ? f.error(action.error) : null} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={action.busy}>
            {t("common.submit")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function RatingsReceived({ ratings }: { ratings: RatingItem[] }) {
  const { t } = useLocale();
  const f = useFmt();
  const avg = ratings.length ? ratings.reduce((s, r) => s + r.stars, 0) / ratings.length : null;

  return (
    <Card>
      <SectionHeader
        title={t("rr.title")}
        subtitle={avg !== null ? t("rr.avg", { avg: f.num(avg), max: f.int(5), n: f.int(ratings.length) }) : t("rr.none")}
        icon={<Award className="size-5" />}
      />

      {ratings.length === 0 ? (
        <EmptyState title={t("rr.empty")} />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ratings.map((r) => (
            <li key={r.id} className="rounded-[14px] border border-line bg-bg p-3.5">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[16px]">{r.buyerName || t("common.buyer")}</strong>
                <span className="inline-flex items-center gap-1 font-bold text-amber">
                  <Star className="size-4 fill-current" aria-hidden />
                  <span className="tabular">{f.int(r.stars)}</span>
                </span>
              </div>
              <p className="mt-1 text-[13px] text-muted">{f.date(r.createdAt)}</p>
              {r.comment && <p className="mt-2 text-[15px] text-ink">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
