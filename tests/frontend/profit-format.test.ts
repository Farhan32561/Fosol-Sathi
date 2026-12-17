import { test } from "node:test";
import assert from "node:assert/strict";
import { offerBreakdown } from "../../src/lib/client/profit.ts";
import { toAsciiDigits, parseNum, cropLabel, bdt } from "../../src/lib/client/format.ts";

test("demo 100kg tomato offers rank B > C > A by net profit (spec numbers)", () => {
  const cost = 20;
  const a = offerBreakdown(40, 100, cost, 200, 0);
  const b = offerBreakdown(45, 100, cost, 400, 0);
  const c = offerBreakdown(50, 100, cost, 1100, 0);
  assert.equal(a.netProfit, 1800);
  assert.equal(b.netProfit, 2100);
  assert.equal(c.netProfit, 1900);
  const ranked = [
    ["A", a.netProfit!],
    ["B", b.netProfit!],
    ["C", c.netProfit!],
  ].sort((x, y) => (y[1] as number) - (x[1] as number));
  assert.deepEqual(ranked.map((r) => r[0]), ["B", "C", "A"]);
});

test("accepting 60kg of offer B recomputes with fixed transport (not reused 100kg figures)", () => {
  const r = offerBreakdown(45, 60, 20, 400, 0);
  assert.equal(r.revenue, 2700);
  assert.equal(r.production, 1200);
  assert.equal(r.netProceeds, 2300);
  assert.equal(r.netProfit, 1100);
});

test("buyer view without private cost yields null profit, not a fake number", () => {
  const r = offerBreakdown(45, 60, undefined, 400, 0);
  assert.equal(r.production, null);
  assert.equal(r.netProfit, null);
});

test("Bengali digit parsing", () => {
  assert.equal(toAsciiDigits("০১৭০০০০০০০১"), "01700000001");
  assert.equal(parseNum("৬০"), 60);
  assert.ok(Number.isNaN(parseNum("")));
  assert.ok(Number.isNaN(parseNum("abc")));
});

test("labels and currency", () => {
  assert.equal(cropLabel("Tomato"), "টমেটো");
  assert.equal(cropLabel("কাঁঠাল"), "কাঁঠাল");
  assert.equal(bdt(null), "—");
  assert.match(bdt(2100), /^৳/);
});
