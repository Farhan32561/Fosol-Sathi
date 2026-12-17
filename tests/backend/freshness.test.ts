import test from "node:test";
import assert from "node:assert/strict";
import type { InventoryItem } from "@/lib/contracts";
const { call, login }: typeof import("./setup") = await import("./" + "setup.ts");

test("five categories, reservation-aware totals, buyer isolation and bilingual AI", async (t) => {
  const farmer = (await call("auth/register", "", {
    name: "Owner", phone: "01910000000", pin: "1234", role: "farmer",
  }, 201)).cookie;
  const lot = {
    crop: "tomato", quantityKg: 1.125, costPerKg: 5, storage: "ambient",
    condition: "good", edibleConfirmed: true, harvestedAt: new Date().toISOString(),
  };
  const ago = (days: number) => new Date(Date.now() - days * 86400000).toISOString();
  const cases = [
    ["fresh", {}], ["fresh", {}],
    ["sell_soon", { harvestedAt: ago(3) }], ["sell_soon", { harvestedAt: ago(4) }],
    ["urgent_sale", { condition: "damaged" }], ["urgent_sale", { harvestedAt: ago(5) }],
    ["requires_inspection", { crop: "unlisted" }],
    ["requires_inspection", { condition: "unknown" }],
    ["requires_inspection", { edibleConfirmed: false }],
    ["nonfood_recovery", { condition: "damaged", edibleConfirmed: false, crop: "unlisted" }],
  ] as const;
  const items: InventoryItem[] = [];
  for (const [category, changes] of cases) {
    const { data } = await call("inventory", farmer, { ...lot, ...changes }, 201);
    assert.equal(data.freshnessCategory, category);
    assert.match(data.riskReasonEn, /[a-z]/);
    assert.doesNotMatch(data.riskReasonEn, /%/);
    items.push(data);
  }
  await call("surplus", farmer, {
    inventoryId: items[0].id, quantityKg: 0.375, pricePerKg: 3,
    eligibility: "edible", expiresAt: ago(-1),
  }, 201);
  const expected = [
    { category: "fresh", totalKg: 2.25, availableKg: 1.875, lotCount: 2 },
    { category: "sell_soon", totalKg: 2.25, availableKg: 2.25, lotCount: 2 },
    { category: "urgent_sale", totalKg: 2.25, availableKg: 2.25, lotCount: 2 },
    { category: "requires_inspection", totalKg: 3.375, availableKg: 3.375, lotCount: 3 },
    { category: "nonfood_recovery", totalKg: 1.125, availableKg: 1.125, lotCount: 1 },
  ];
  assert.deepEqual((await call("dashboard", farmer)).data.freshnessSummary, expected);
  for (const { category, lotCount } of expected) {
    const { data } = await call("inventory?freshnessCategory=" + category, farmer);
    assert.equal(data.length, lotCount);
    assert.ok(data.every((i: InventoryItem) => i.freshnessCategory === category));
  }
  await call("inventory?freshnessCategory=low", farmer, undefined, 400);
  const recycler = await login(6);
  assert.deepEqual((await call("inventory", recycler)).data, []);
  const bid = {
    inventoryId: items[0].id, maxQuantityKg: 0.5, offeredPricePerKg: 2,
    transportCost: 0, storageCost: 0, expiresAt: ago(-1),
  };
  await call("offers", recycler, bid, 403);
  const buyer = await login(2);
  await call("offers", buyer, { ...bid, inventoryId: items[6].id }, 409);
  const visible: InventoryItem[] = (await call("inventory", buyer)).data;
  assert.ok(visible.length > 0);
  for (const row of visible) {
    assert.ok(["fresh", "sell_soon", "urgent_sale"].includes(row.freshnessCategory!));
    assert.ok(row.riskReasonEn);
    assert.ok(!("costPerKg" in row));
  }

  t.mock.method(globalThis, "fetch", async () => { throw new Error("offline"); });
  const ask = async (message: string, language?: string, mode = "local") =>
    (await call("ai/assist", farmer, { message, language, mode })).data;
  const en = await ask("freshness by category", "en");
  assert.equal(en.language, "en");
  assert.match(en.answerBn, /Rules-based .*Sell soon 2.25 kg/);
  assert.deepEqual(en.toolResults[0].data.freshnessSummary, expected);
  const bn = await ask("দ্রুত বিক্রি");
  assert.equal(bn.language, "bn");
  assert.match(bn.answerBn, /তাজা 2.25 কেজি/);
  assert.equal((await ask("football", "en")).answerBn,
    "Sorry, I can only help with crop sales, market prices, demand, storage, and freshness management.");
  assert.match((await ask("inspect", "en", "cloud")).answerBn, /unavailable/);
});

test("atomic split preserves reservations, inherited fields and bid limits", async () => {
  const owner = await login();
  const other = (await call("auth/register", "", {
    name: "Other", phone: "01910000001", pin: "1234", role: "farmer",
  }, 201)).cookie;
  const path = "inventory/tomato/split";
  const input = { quantityKg: 15.125, condition: "damaged", edibleConfirmed: false };
  await call(path, other, input, 403);
  await call(path, await login(2), input, 403);
  await call(path, owner, { ...input, quantityKg: 0 }, 400);
  await call(path, owner, { ...input, costPerKg: 1 }, 400);
  await call("surplus", owner, {
    inventoryId: "tomato", quantityKg: 80, eligibility: "edible",
    pricePerKg: 10, expiresAt: new Date(Date.now() + 86400000).toISOString(),
  }, 201);
  for (const quantityKg of [20, 21, 101])
    await call(path, owner, { ...input, quantityKg }, 409);
  const { source, splitLot } = (await call(path, owner, input, 201)).data;
  assert.notEqual(source.id, splitLot.id);
  for (const key of ["crop", "farmerId", "costPerKg", "harvestedAt", "storage"])
    assert.equal(splitLot[key], source[key]);
  assert.equal(source.quantityKg + splitLot.quantityKg, 100);
  assert.equal(source.availableQuantityKg, 4.875);
  assert.equal(splitLot.freshnessCategory, "nonfood_recovery");
  const bids = (await call("offers?inventoryId=tomato", owner)).data;
  assert.equal(bids[0].evaluatedQuantityKg, 4.875);
  await call("offers/offer-a/accept", owner, { quantityKg: 5 }, 409);
  assert.equal((await call("inventory", owner)).data.length, 5);
});

test("a failed split insert rolls back the parent update", async (t) => {
  const farmer = await login();
  const { getDb } = await import("@/server/core/db");
  const db = await getDb();
  const prepare = db.prepare.bind(db);
  let attempted = false;
  t.mock.method(db, "prepare", (sql: string) => {
    if (sql.startsWith("INSERT INTO inventory")) {
      attempted = true;
      throw new Error("simulated child insert failure");
    }
    return prepare(sql);
  });
  await call("inventory/potato/split", farmer, {
    quantityKg: 10, condition: "unknown", edibleConfirmed: false, storage: "cool",
  }, 503);
  assert.ok(attempted);
  const rows: InventoryItem[] = (await call("inventory", farmer)).data;
  assert.equal(rows.find(i => i.id === "potato")?.quantityKg, 300);
});

test("both providers select vetted English hints", async (t) => {
  const farmer = await login();
  process.env.GEMINI_API_KEY = "synthetic-test";
  t.after(() => { delete process.env.GEMINI_API_KEY; });
  t.mock.method(globalThis, "fetch", async (request: Request | string, init?: RequestInit) => {
    const body = await new Request(request, init).json();
    if (body.tools) return Response.json({
      message: { role: "assistant", tool_calls: [
        { function: { name: "check_spoilage_risk", arguments: {} } },
      ] },
    });
    const schema = body.format ?? body.generationConfig.responseJsonSchema;
    const hints: string[] = schema.properties.hint.enum;
    for (const hint of hints) assert.doesNotMatch(hint, /[\u0980-\u09ff]/);
    const text = JSON.stringify({ hint: hints[0] });
    return Response.json(body.format
      ? { message: { content: text } }
      : { candidates: [{ content: { role: "model", parts: [{ text }] } }] });
  });
  for (const [mode, provider] of [["local", "ollama"], ["cloud", "gemini"]]) {
    const { data } = await call("ai/assist", farmer, {
      message: "sell soon", language: "en", mode,
    });
    assert.equal(data.provider, provider);
    assert.doesNotMatch(data.answerBn, /[\u0980-\u09ff]/);
    assert.ok(data.answerBn.endsWith("See the details below."));
  }
});
