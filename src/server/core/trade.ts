import { z } from "zod";
import type {
  Session,
  OfferItem,
  OrderItem,
  SurplusItem,
  CreateSurplusInput,
} from "@/lib/contracts";
import { check, endpoint, ok, plain, requireUser } from "@/server/core/auth";
import { query, transaction } from "@/server/core/db";
import {
  amount,
  availableSql,
  edible,
  foodBuyer,
  freshness,
  future,
  insert,
  inventory,
  inventorySchema,
  kg,
  money,
  now,
  owned,
  read,
  shelfLifeDays,
  stock,
  weight,
  write,
  type Stock,
} from "@/server/core/domain";

export const inventoryGet = read((u, params) =>
  inventory(u, freshness.optional().parse(params.get("freshnessCategory") ?? undefined)),
);
export const inventorySplit = write(
  "farmer",
  inventorySchema.pick({ quantityKg: true, condition: true, edibleConfirmed: true, storage: true })
    .partial({ storage: true }).strict(),
  async (u, input, id) => {
    const old = await owned(u, id);
    check(input.quantityKg > 0 && input.quantityKg < old.availableQuantityKg);
    await query('UPDATE inventory SET "quantityKg"=? WHERE id=?')
      .run(weight(old.quantityKg - input.quantityKg), id);
    const childId = await insert("inventory", {
      ...input,
      storage: input.storage ?? old.storage,
      farmerId: old.farmerId,
      crop: old.crop,
      costPerKg: old.costPerKg,
      harvestedAt: old.harvestedAt,
    });
    const source = await stock(id);
    if (!edible(source)) await expireBids(id);
    return { source, splitLot: await stock(childId) };
  },
);
export const inventoryPost = write("farmer", inventorySchema, async (u, input) =>
  await stock(await insert("inventory", { ...input, farmerId: u.userId })),
);
export const inventoryPatch = write(
  "farmer",
  inventorySchema.partial().refine((v) => Object.keys(v).length > 0),
  async (u, input, id) => {
    const old = await owned(u, id);
    const i = { ...old, ...input };
    const reserved = weight(old.quantityKg - old.availableQuantityKg);
    check(i.quantityKg >= reserved);
    if (reserved)
      check(
        i.crop === old.crop &&
          i.edibleConfirmed === old.edibleConfirmed &&
          i.condition === old.condition &&
          i.harvestedAt === old.harvestedAt,
      );
    if (i.crop !== old.crop || !edible(i)) await expireBids(id);
    await query(
      `UPDATE inventory SET crop=?,"quantityKg"=?,"costPerKg"=?,"harvestedAt"=?,storage=?,condition=?,"edibleConfirmed"=? WHERE id=?`,
    ).run(
      i.crop,
      i.quantityKg,
      i.costPerKg,
      i.harvestedAt,
      i.storage,
      i.condition,
      Number(i.edibleConfirmed),
      id,
    );
    return await stock(id);
  },
  200,
);
async function expireBids(id: string) {
  await query(
    `UPDATE offers SET status='expired' WHERE "inventoryId"=? AND status='open'`,
  ).run(id);
}
function totals(
  price: number,
  q: number,
  cost: number,
  transport: number,
  storage: number,
) {
  const netProceeds = amount(price * q - transport - storage);
  return { netProceeds, netProfit: amount(netProceeds - amount(cost * q)) };
}
const bidSchema = z
  .object({
    inventoryId: plain(),
    offeredPricePerKg: money,
    maxQuantityKg: kg,
    transportCost: money,
    storageCost: money,
    expiresAt: future,
  })
  .strict();
export async function offers(u: Session, inventoryId?: string, quantity?: number) {
  if (inventoryId && u.role === "farmer") await owned(u, inventoryId);
  type Bid = OfferItem & Pick<Stock, "edibleConfirmed" | "condition" | "costPerKg" | "availableQuantityKg">;
  const rows = await query(`SELECT o.*,i.crop,b.name "buyerName",b.buyer_type "buyerType",
 i."edibleConfirmed",i.condition,i."costPerKg",${availableSql}
 FROM offers o JOIN users b ON b.id=o."buyerId" JOIN inventory i ON i.id=o."inventoryId"
 WHERE (i."farmerId"=? OR o."buyerId"=?) AND (CAST(? AS TEXT) IS NULL OR i.id=?)`)
    .all<Bid>(now(), u.userId, u.userId, inventoryId ?? null, inventoryId ?? null);
  return rows
    .map(({ edibleConfirmed, condition, costPerKg, availableQuantityKg, ...o }): OfferItem => {
      const available = weight(availableQuantityKg);
      if (o.status === "open" && (o.expiresAt <= now() || !foodBuyer(o) || !shelfLifeDays(o.crop!))) o.status = "expired";
      const q = quantity ?? available;
      const capacitySufficient =
        q > 0 &&
        q <= o.maxQuantityKg &&
        q <= available &&
        Boolean(edibleConfirmed) && condition !== "unknown" &&
        o.status === "open";
      const evaluatedQuantityKg = Math.min(
        q,
        available,
        o.maxQuantityKg,
      );
      const result = {
        ...o,
        evaluatedQuantityKg,
        capacitySufficient,
        assumptionsNote: "পরিবহন ও সংরক্ষণ খরচ স্থির।",
      };
      if (u.role === "buyer" || !evaluatedQuantityKg || o.status !== "open")
        return result;
      return {
        ...result,
        ...totals(
          o.offeredPricePerKg,
          evaluatedQuantityKg,
          costPerKg,
          o.transportCost,
          o.storageCost,
        ),
      };
    })
    .sort(
      (a, b) =>
        a.inventoryId.localeCompare(b.inventoryId) ||
        Number(b.capacitySufficient) - Number(a.capacitySufficient) ||
        (a.capacitySufficient
          ? (b.netProfit ?? 0) - (a.netProfit ?? 0)
          : b.evaluatedQuantityKg - a.evaluatedQuantityKg),
    );
}
export const offersGet = read(async (u, p) =>
  await offers(
    u,
    p.get("inventoryId") ?? undefined,
    p.has("quantityKg") ? kg.parse(Number(p.get("quantityKg"))) : undefined,
  ),
);
export const offersPost = write("buyer", bidSchema, async (u, input) => {
  check(foodBuyer(u), 403);
  const i = await stock(input.inventoryId);
  check(edible(i) && input.maxQuantityKg <= i.availableQuantityKg);
  const id = await insert("offers", { ...input, buyerId: u.userId, status: "open" });
  return (await offers(u, i.id)).find((o) => o.id === id);
});
export async function orders(u: Session) {
  const financials = u.role === "farmer" ? `,o."netProfit",o."netProceeds"` : "";
  return (await query(`SELECT o.id,o."offerId",o."surplusId",o."farmerId",o."buyerId",o.crop,o."quantityKg",o."pricePerKg",
 o."transportCost",o."storageCost",o.status,o."createdAt",o."completedAt",b.name "buyerName",f.name "farmerName",
 EXISTS(SELECT 1 FROM ratings WHERE "orderId"=o.id) rated ${financials}
 FROM orders o JOIN users b ON b.id=o."buyerId" JOIN users f ON f.id=o."farmerId"
 WHERE o."buyerId"=? OR o."farmerId"=? ORDER BY o."createdAt" DESC`)
    .all<OrderItem>(u.userId, u.userId))
    .map((o) => ({
      ...o,
      rated: Boolean(o.rated),
      completedAt: o.completedAt ?? undefined,
      offerId: o.offerId ?? undefined,
      surplusId: o.surplusId ?? undefined,
    }));
}
export const ordersGet = read(orders);
async function sell(
  u: Session,
  i: Stock,
  buyerId: string,
  q: number,
  price: number,
  source: { offerId: string } | { surplusId: string },
  transport = 0,
  storage = 0,
) {
  check(q <= i.quantityKg);
  const remaining = weight(i.quantityKg - q);
  await query(`UPDATE inventory SET "quantityKg"=? WHERE id=?`).run(remaining, i.id);
  if (!remaining) await expireBids(i.id);
  const id = await insert("orders", {
    ...source,
    farmerId: i.farmerId,
    buyerId,
    crop: i.crop,
    quantityKg: q,
    pricePerKg: price,
    transportCost: transport,
    storageCost: storage,
    ...totals(price, q, i.costPerKg, transport, storage),
    status: "accepted",
    createdAt: now(),
  });
  return (await orders(u)).find((o) => o.id === id)!;
}
const accept = z.object({ quantityKg: kg }).strict();
export const acceptOffer = write(
  "farmer",
  accept,
  async (u, { quantityKg: q }, id) => {
    const o = await query(`SELECT o.*, b.buyer_type "buyerType" FROM offers o JOIN users b ON b.id=o."buyerId" WHERE o.id=?`).get<OfferItem>(id);
    check(o, 404);
    const i = await owned(u, o.inventoryId);
    check(
      o.status === "open" &&
        o.expiresAt > now() &&
        foodBuyer(o) &&
        edible(i) &&
        q <= i.availableQuantityKg &&
        q <= o.maxQuantityKg,
    );
    await query(`UPDATE offers SET status='accepted' WHERE id=?`).run(id);
    const order = await sell(
      u,
      i,
      o.buyerId,
      q,
      o.offeredPricePerKg,
      { offerId: id },
      o.transportCost,
      o.storageCost,
    );
    return { order, inventory: await stock(i.id) };
  },
  200,
);
export const complete = endpoint(async (req, id) => {
  const u = await requireUser(req);
  return transaction(async () => {
    const row = await query(`SELECT * FROM orders WHERE id=?`).get<OrderItem>(id);
    check(row, 404);
    check([row.farmerId, row.buyerId].includes(u.userId), 403);
    check(row.status === "accepted");
    await query(`UPDATE orders SET status='completed',"completedAt"=? WHERE id=?`).run(
      now(),
      id,
    );
    return ok((await orders(u)).find((o) => o.id === id));
  });
});
export const surplusSchema = z
  .object({
    inventoryId: plain(),
    quantityKg: kg,
    pricePerKg: money,
    eligibility: z.enum(["edible", "nonfood"]),
    expiresAt: future,
  })
  .strict();
export async function validateDraft(u: Session, input: CreateSurplusInput) {
  const i = await owned(u, input.inventoryId);
  check(input.quantityKg <= i.availableQuantityKg && input.expiresAt > now());
  check(input.eligibility === "edible" ? edible(i) : !i.edibleConfirmed);
  return input;
}
function qualified(u: Session, s: SurplusItem) {
  return s.eligibility === "edible"
    ? ["restaurant", "processor"].includes(u.buyerType ?? "")
    : u.buyerType === "nonfood_recycler";
}
async function listings() {
  return (await query(`SELECT s.*,i.crop,i."edibleConfirmed",f.name "farmerName" FROM surplus s JOIN inventory i ON s."inventoryId"=i.id
 JOIN users f ON s."farmerId"=f.id ORDER BY s."createdAt" DESC`)
    .all<SurplusItem>())
    .map((s) => {
      if (s.status === "open" && s.expiresAt <= now()) s.status = "expired";
      return { ...s, edibleConfirmed: Boolean(s.edibleConfirmed) };
    });
}
export async function surplus(u: Session) {
  return (await listings()).filter((s) =>
    u.role === "farmer"
      ? s.farmerId === u.userId
      : s.status === "open" && qualified(u, s),
  );
}
export const surplusGet = read(surplus);
export const surplusPost = write("farmer", surplusSchema, async (u, input) => {
  const id = await insert("surplus", {
    ...await validateDraft(u, input),
    farmerId: u.userId,
    status: "open",
    createdAt: now(),
  });
  return (await listings()).find((s) => s.id === id);
});
export const acceptSurplus = write(
  "buyer",
  accept,
  async (u, { quantityKg: q }, id) => {
    const s = (await listings()).find((s) => s.id === id);
    check(s, 404);
    check(qualified(u, s), 403);
    const i = await stock(s.inventoryId);
    check(s.status === "open" && q <= s.quantityKg && s.expiresAt > now());
    check(s.eligibility === "edible" ? edible(i) : !i.edibleConfirmed);
    const left = weight(s.quantityKg - q);
    await query(`UPDATE surplus SET "quantityKg"=?,status=? WHERE id=?`).run(
      left,
      left ? "open" : "reserved",
      id,
    );
    const order = await sell(u, i, u.userId, q, s.pricePerKg, { surplusId: id });
    return { order, surplus: (await listings()).find((row) => row.id === id) };
  },
  200,
);
