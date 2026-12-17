import test from "node:test";
import assert from "node:assert/strict";
const { call, login }: typeof import("./setup") = await import(
  "./" + "setup.ts"
);
const future = new Date(Date.now() + 86400000).toISOString();

test("rank, reprice, reserve and prevent double sales", async () => {
  const f = await login(),
    b = await login(2),
    r = await login(3);
  const bids = (await call("offers?inventoryId=tomato", f)).data;
  assert.deepEqual(
    bids.map((o: { netProfit: number }) => o.netProfit),
    [2100, 1900, 1800],
  );
  assert.doesNotMatch(
    JSON.stringify((await call("inventory", b)).data),
    /costPerKg/,
  );
  assert.doesNotMatch(
    JSON.stringify((await call("offers", b)).data),
    /netProfit|netProceeds/,
  );
  const path = "offers/offer-b/accept";
  await call(path, b, { quantityKg: 60 }, 403);
  await call(path, f, { quantityKg: 101 }, 409);
  const { data } = await call(path, f, { quantityKg: 60 });
  assert.equal(data.order.netProfit, 1100);
  assert.equal(data.inventory.quantityKg, 40);
  await call(path, f, { quantityKg: 1 }, 409);
  const rescue = {
    inventoryId: "tomato",
    quantityKg: 40,
    pricePerKg: 25,
    eligibility: "edible",
    expiresAt: future,
  };
  const list = (await call("surplus", f, rescue, 201)).data;
  await call("surplus", f, rescue, 409);
  await call("offers/offer-a/accept", f, { quantityKg: 1 }, 409);
  const accept = "surplus/" + list.id + "/accept";
  await call(accept, b, { quantityKg: 10 }, 403);
  await call(accept, r, { quantityKg: 10 });
  await call(accept, r, { quantityKg: 31 }, 409);
  const sold = (await call(accept, r, { quantityKg: 30 })).data;
  assert.equal(sold.surplus.status, "reserved");
  assert.doesNotMatch(JSON.stringify(sold), /netProfit|costPerKg|netProceeds/);
  await call(accept, r, { quantityKg: 1 }, 409);
});
test("inspection and expired bids", async () => {
  const f = await login(),
    b = await login(2);
  const bid = {
    inventoryId: "potato",
    maxQuantityKg: 10,
    offeredPricePerKg: 20,
    storageCost: 0,
    transportCost: 1,
    expiresAt: future,
  };
  await call("offers", b, { ...bid, inventoryId: "inspect" }, 409);
  const { data } = await call("offers", b, bid, 201);
  const { query } = await import("@/server/core/db");
  await query(`UPDATE offers SET "expiresAt"=? WHERE id=?`).run(
    new Date(0).toISOString(),
    data.id,
  );
  await call("offers/" + data.id + "/accept", f, { quantityKg: 2 }, 409);
});
