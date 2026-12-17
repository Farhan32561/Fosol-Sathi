import { test } from "node:test";
import assert from "node:assert/strict";
import { bn } from "../../src/lib/client/messages/bn.ts";
import { en } from "../../src/lib/client/messages/en.ts";
import { bdt, bnDateTime, freshnessLabel, kg } from "../../src/lib/client/format.ts";
import { FRESHNESS_ORDER, summarizeFreshness } from "../../src/lib/client/freshness.ts";

test("bn and en dictionaries have identical key sets with non-empty values", () => {
  const bnKeys = Object.keys(bn).sort();
  const enKeys = Object.keys(en).sort();
  assert.deepEqual(enKeys, bnKeys);
  for (const key of bnKeys as Array<keyof typeof bn>) {
    assert.ok(bn[key].trim().length > 0, `bn[${String(key)}] must be non-empty`);
    assert.ok(en[key].trim().length > 0, `en[${String(key)}] must be non-empty`);
  }
});

test("all 5 FreshnessCategory labels render cleanly in both bn and en", () => {
  assert.deepEqual(FRESHNESS_ORDER, ["fresh", "sell_soon", "urgent_sale", "requires_inspection", "nonfood_recovery"]);
  for (const cat of FRESHNESS_ORDER) {
    const bnText = freshnessLabel(cat, "bn");
    const enText = freshnessLabel(cat, "en");
    assert.notEqual(bnText, cat, `Missing bn label for ${cat}`);
    assert.notEqual(enText, cat, `Missing en label for ${cat}`);
    assert.notEqual(bnText, enText, `bn and en should differ for ${cat}`);
  }
});

test("summarizeFreshness totals exact kg across categories", () => {
  const buckets = summarizeFreshness([
    {
      id: "1",
      farmerId: "f1",
      crop: "tomato",
      quantityKg: 80,
      availableQuantityKg: 60,
      harvestedAt: "2026-12-17T00:00:00Z",
      storage: "ambient",
      condition: "good",
      edibleConfirmed: true,
      risk: "low",
      freshnessCategory: "fresh",
      riskReason: "ভালো",
    },
    {
      id: "2",
      farmerId: "f1",
      crop: "tomato",
      quantityKg: 20,
      availableQuantityKg: 20,
      harvestedAt: "2026-12-17T00:00:00Z",
      storage: "ambient",
      condition: "damaged",
      edibleConfirmed: false,
      risk: "urgent",
      freshnessCategory: "nonfood_recovery",
      riskReason: "নষ্ট",
    },
  ] as Parameters<typeof summarizeFreshness>[0]);

  const byCat = Object.fromEntries(buckets.map((b) => [b.category, b]));
  assert.equal(byCat.fresh.totalKg, 80);
  assert.equal(byCat.fresh.availableKg, 60);
  assert.equal(byCat.fresh.lotCount, 1);
  assert.equal(byCat.nonfood_recovery.totalKg, 20);
  assert.equal(byCat.nonfood_recovery.lotCount, 1);
  assert.equal(byCat.sell_soon.totalKg, 0);
});

test("bdt, kg, and bnDateTime format appropriately in bn and en", () => {
  assert.equal(bdt(2100, "en"), "৳2,100");
  assert.match(bdt(2100, "bn"), /^৳[০-৯,]+$/);
  assert.equal(kg(50, "en"), "50 kg");
  assert.match(kg(50, "bn"), /কেজি$/);
  assert.match(bnDateTime("2026-12-17T06:00:00Z", "en"), /\(Dhaka\)$/);
  assert.match(bnDateTime("2026-12-17T06:00:00Z", "bn"), /\(ঢাকা সময়\)$/);
});
