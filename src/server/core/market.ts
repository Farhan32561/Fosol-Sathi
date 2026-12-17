import { z } from "zod";
import type {
  DashboardData,
  DemandInsight,
  DemandItem,
  OrderItem,
  PriceItem,
  PublicProfile,
  RatingItem,
  Session,
  WarehouseItem,
} from "@/lib/contracts";
import { check, plain } from "@/server/core/auth";
import { demo, query } from "@/server/core/db";
import {
  date,
  freshnessSummary,
  future,
  insert,
  inventory,
  kg,
  money,
  now,
  past,
  read,
  weight,
  write,
} from "@/server/core/domain";
import { offers, orders, surplus } from "@/server/core/trade";

async function demands() {
  return query(
    `SELECT d.*,u.name "buyerName" FROM demands d JOIN users u ON d."buyerId"=u.id WHERE "neededBy">? ORDER BY "neededBy"`,
  ).all<DemandItem>(now());
}
export async function insights(rows?: DemandItem[]) {
  rows ??= await demands();
  const map = new Map<string, DemandInsight>();
  for (const { crop, quantityKg, committedKg } of rows) {
    const item = map.get(crop) ?? {
      crop,
      demandKg: 0,
      committedKg: 0,
      gapKg: 0,
    };
    item.demandKg = weight(item.demandKg + quantityKg);
    item.committedKg =
      item.committedKg === null || committedKg == null
        ? null
        : weight(item.committedKg + committedKg);
    item.gapKg =
      item.committedKg === null
        ? null
        : weight(item.demandKg - item.committedKg);
    map.set(crop, item);
  }
  return [...map.values()];
}
export const demandsGet = read(demands);
const market = { crop: plain(), market: plain() };
export const demandsPost = write(
  "buyer",
  z
    .object({
      ...market,
      quantityKg: kg,
      committedKg: kg.or(z.literal(0)).nullish(),
      neededBy: future,
    })
    .strict()
    .refine((d) => (d.committedKg ?? 0) <= d.quantityKg),
  async (u, d) => {
    const id = await insert("demands", { ...d, buyerId: u.userId, createdAt: now() });
    return (await demands()).find((row) => row.id === id);
  },
);
export async function prices(crop?: string, marketName?: string) {
  return (await query(
    `SELECT * FROM prices WHERE (CAST(? AS TEXT) IS NULL OR crop=?) AND (CAST(? AS TEXT) IS NULL OR market=?) ORDER BY "observedAt" DESC`,
  )
    .all<PriceItem>(
      crop ?? null,
      crop ?? null,
      marketName ?? null,
      marketName ?? null,
    ))
    .map((p) => ({ ...p, verified: Boolean(p.verified) }));
}
export const pricesGet = read(async (_, params) => {
  const filter = z
    .object(market)
    .partial()
    .strict()
    .parse(Object.fromEntries(params));
  return await prices(filter.crop, filter.market);
});
export const pricesPost = write(
  "buyer",
  z
    .object({
      ...market,
      kind: z.enum(["wholesale", "retail"]),
      observedAt: past,
      pricePerKg: money,
    })
    .strict(),
  async (_, d) => {
    const id = await insert("prices", {
      ...d,
      verified: false,
      sourceType: "community",
      sourceLabel: "ক্রেতার তথ্য (যাচাই হয়নি)",
    });
    return (await prices()).find((p) => p.id === id);
  },
);
async function warehouses() {
  return query(
    `SELECT w.*,u.name "userName",u.role "userRole" FROM warehouses w JOIN users u ON u.id=w."userId" WHERE "availableUntil">? ORDER BY "createdAt" DESC`,
  ).all<WarehouseItem>(now());
}
export const warehousesGet = read(warehouses);
export const warehousesPost = write(
  null,
  z
    .object({
      kind: z.enum(["seek", "offer"]),
      area: plain(),
      storageType: plain(),
      capacityKg: kg,
      rentBdt: money,
      period: z.enum(["day", "month"]),
      description: plain(500).or(z.literal("")),
      availableFrom: date,
      availableUntil: future,
    })
    .strict()
    .refine((w) => w.availableFrom < w.availableUntil),
  async (u, w) => {
    const id = await insert("warehouses", {
      ...w,
      userId: u.userId,
      createdAt: now(),
    });
    return (await warehouses()).find((item) => item.id === id);
  },
);
async function ratings(u: Session) {
  return query(
    `SELECT r.*,b.name "buyerName" FROM ratings r JOIN users b ON b.id=r."buyerId" WHERE r."farmerId"=? OR r."buyerId"=? ORDER BY r."createdAt" DESC`,
  ).all<RatingItem>(u.userId, u.userId);
}
export const ratingsGet = read(ratings);
export const ratingsPost = write(
  "buyer",
  z
    .object({
      orderId: plain(),
      stars: z.number().int().min(1).max(5),
      comment: plain(500).or(z.literal("")),
    })
    .strict(),
  async (u, r) => {
    const order = await query(`SELECT * FROM orders WHERE id=?`).get<OrderItem>(
      r.orderId,
    );
    check(order, 404);
    check(order.buyerId === u.userId, 403);
    check(
      order.status === "completed" &&
        !await query(`SELECT id FROM ratings WHERE "orderId"=?`).get(r.orderId),
    );
    const id = await insert("ratings", {
      ...r,
      farmerId: order.farmerId,
      buyerId: u.userId,
      createdAt: now(),
    });
    return (await ratings(u)).find((item) => item.id === id);
  },
);
async function profiles(role: string) {
  return (await query(
    `SELECT id,name,role,buyer_type "buyerType",area FROM users WHERE role=?`,
  )
    .all<PublicProfile>(role))
    .map((p) => ({
      ...p,
      buyerType: p.buyerType ?? undefined,
      area: p.area ?? undefined,
    }));
}
export const dashboard = read(async (u): Promise<DashboardData> => {
  const rows = await demands();
  const items = await inventory(u);
  return {
    session: u,
    inventory: items,
    freshnessSummary: freshnessSummary(items),
    offers: await offers(u),
    orders: await orders(u),
    demands: rows,
    prices: await prices(),
    surplus: await surplus(u),
    warehouses: await warehouses(),
    ratings: await ratings(u),
    buyers: await profiles("buyer"),
    farmers: u.role === "buyer" ? await profiles("farmer") : undefined,
    demandInsights: await insights(rows),
    dataMode: demo ? "demo" : "live",
    asOf: now(),
  };
});
