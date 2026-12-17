import { z } from "zod";
import { randomUUID } from "node:crypto";
import { check, endpoint, ok, plain, requireUser } from "@/server/core/auth";
import { query, transaction } from "@/server/core/db";
import type {
  Session,
  UserRole,
  InventoryItem,
  FreshnessBucket,
  FreshnessCategory,
} from "@/lib/contracts";

export const now = () => new Date().toISOString();
export const date = z
  .string()
  .refine(
    (s) =>
      /^\d{4}-\d\d-\d\d(?:T.*)?$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      z.string().date().safeParse(s.slice(0, 10)).success,
  )
  .transform((s) => new Date(s).toISOString());
export const future = date.refine((s) => s > now());
export const past = date.refine((s) => s <= now());
export const kg = z.number().positive().max(1e6).multipleOf(0.001);
export const money = z.number().nonnegative().max(1e7).multipleOf(0.01);
export const weight = (n: number) => Math.round(n * 1000) / 1000;
export const amount = (n: number) => Math.round(n * 100) / 100;
export const inventorySchema = z
  .object({
    crop: plain(),
    quantityKg: kg,
    costPerKg: money,
    harvestedAt: past,
    storage: z.enum(["ambient", "cool", "cold"]),
    condition: z.enum(["good", "damaged", "unknown"]),
    edibleConfirmed: z.boolean(),
  })
  .strict();
export function read(fn: (user: Session, params: URLSearchParams) => unknown) {
  return endpoint(async (req) =>
    ok(await fn(await requireUser(req), new URL(req.url).searchParams)),
  );
}
export function write<S extends z.ZodTypeAny>(
  role: UserRole | null,
  schema: S,
  fn: (user: Session, data: z.output<S>, id: string) => unknown,
  status = 201,
) {
  return endpoint(async (req, id) => {
    const u = await requireUser(req, role ?? undefined);
    const input = schema.parse(await req.json());
    return transaction(async () => ok(await fn(u, input, id), status));
  });
}
// Only internal fields or strict schema outputs supply column names.
export async function insert(
  table:
    | "inventory"
    | "offers"
    | "surplus"
    | "orders"
    | "demands"
    | "prices"
    | "warehouses"
    | "ratings",
  data: Record<string, unknown>,
) {
  const row = { id: randomUUID(), ...data };
  const keys = Object.keys(row);
  await query(
    "INSERT INTO " +
      table +
      " (" +
      keys.map(key => '"' + key + '"').join(",") +
      ") VALUES(" +
      keys.map(() => "?").join(",") +
      ")",
  ).run(
    ...Object.values(row).map((v) => (typeof v === "boolean" ? Number(v) : v)),
  );
  return row.id;
}
export type Stock = Required<InventoryItem>;
export const freshness = z.enum([
  "fresh", "sell_soon", "urgent_sale", "requires_inspection", "nonfood_recovery",
]);
export function freshnessSummary(items: InventoryItem[]): FreshnessBucket[] {
  return freshness.options.map((category) => {
    const bucket = { category, totalKg: 0, availableKg: 0, lotCount: 0 };
    for (const item of items) {
      if (item.freshnessCategory !== category) continue;
      bucket.totalKg = weight(bucket.totalKg + item.quantityKg);
      bucket.availableKg = weight(bucket.availableKg + (item.availableQuantityKg ?? 0));
      bucket.lotCount++;
    }
    return bucket;
  });
}
export function shelfLifeDays(crop: string) {
  return /টমেটো|tomato/i.test(crop)
    ? 5
    : /শাক|greens|spinach/i.test(crop)
      ? 2
      : /আলু|potato/i.test(crop)
        ? 30
        : 0;
}
export function estimate(item: InventoryItem): Pick<Stock, "risk" | "riskReason" | "riskReasonEn" | "freshnessCategory"> {
  const base = shelfLifeDays(item.crop);
  if (!base || item.condition === "unknown" || !item.edibleConfirmed) {
    const nonfood = !item.edibleConfirmed && item.condition === "damaged";
    return {
      risk: "inspect",
      freshnessCategory: nonfood ? "nonfood_recovery" : "requires_inspection",
      riskReasonEn: nonfood
        ? "Damaged produce with no confirmation of edibility. Use for non-food recovery."
        : !base
          ? "No shelf-life estimate is available for this crop. Inspect it in person."
          : "Condition or edibility is unconfirmed. Inspect the lot in person.",
      riskReason: "বয়স বা অবস্থা অনিশ্চিত। সরাসরি পরীক্ষা করুন।",
    };
  }
  const days = base * { ambient: 1, cool: 1.5, cold: 2 }[item.storage];
  const age = (Date.now() - Date.parse(item.harvestedAt)) / 86400000 / days;
  const risk =
    item.condition === "damaged" || age >= 0.9
      ? "urgent"
      : age >= 0.7
        ? "high"
        : age >= 0.4
          ? "medium"
          : "low";
  return {
    risk,
    freshnessCategory: risk === "urgent" ? "urgent_sale" : risk === "low" ? "fresh" : "sell_soon",
    riskReasonEn: (item.condition === "damaged"
      ? "Visible damage makes this lot urgent."
      : `Harvest age is ${(age * days).toFixed(1)} days against an estimated ${days} days in ${item.storage} storage.`) +
      " Check food safety in person.",
    riskReason:
      "আনুমানিক " +
      days +
      " দিন ধরে বয়স ও ক্ষতি বিবেচিত। খাদ্য নিরাপত্তা নিজে যাচাই করুন।",
  };
}
export const availableSql = `i."quantityKg"-COALESCE(
 (SELECT SUM("quantityKg") FROM surplus WHERE "inventoryId"=i.id AND status='open' AND "expiresAt">?),0) "availableQuantityKg"`;
const stockSql = `SELECT i.*,u.name "farmerName",${availableSql}
 FROM inventory i JOIN users u ON i."farmerId"=u.id`;

export async function stock(id: string) {
  const row = await query(stockSql + " WHERE i.id=?").get<Stock>(now(), id);
  check(row, 404);
  return normalizeStock(row);
}
function normalizeStock(row: Stock) {
  row.edibleConfirmed = Boolean(row.edibleConfirmed);
  row.availableQuantityKg = weight(row.availableQuantityKg);
  return { ...row, ...estimate(row) };
}
export async function owned(u: Session, id: string) {
  const i = await stock(id);
  check(i.farmerId === u.userId, 403);
  return i;
}
export const edible = (i: InventoryItem) =>
  i.edibleConfirmed && i.condition !== "unknown" && shelfLifeDays(i.crop) > 0;
export const foodBuyer = (u: Pick<Session, "buyerType">) =>
  ["wholesaler", "retailer", "restaurant", "processor", "international"].includes(u.buyerType ?? "");
export async function inventory(u: Session, filter?: FreshnessCategory): Promise<InventoryItem[]> {
  if (u.role === "buyer" && !foodBuyer(u)) return [];
  const rows = await query(
    stockSql + ` WHERE i."farmerId"=? OR CAST(? AS TEXT)='buyer'`,
  ).all<Stock>(now(), u.userId, u.role);
  const items = rows.map(normalizeStock).filter(i => !filter || i.freshnessCategory === filter);
  if (u.role === "farmer") return items;
  return items
    .filter((i) => edible(i) && i.availableQuantityKg > 0)
    .map((i) => ({
      id: i.id,
      farmerId: i.farmerId,
      farmerName: i.farmerName,
      crop: i.crop,
      quantityKg: i.availableQuantityKg,
      availableQuantityKg: i.availableQuantityKg,
      harvestedAt: i.harvestedAt,
      storage: i.storage,
      condition: i.condition,
      edibleConfirmed: i.edibleConfirmed,
      risk: i.risk,
      riskReason: i.riskReason,
      riskReasonEn: i.riskReasonEn,
      freshnessCategory: i.freshnessCategory,
    }));
}
