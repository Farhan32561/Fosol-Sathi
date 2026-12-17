import test from "node:test";
import assert from "node:assert/strict";
const { call, login }: typeof import("./setup") = await import(
  "./" + "setup.ts"
);
const future = new Date(Date.now() + 86400000).toISOString();

test("dashboard provenance, demand gaps and warehouse dates", async () => {
  const b = await login(2),
    f = await login();
  const quote = {
    crop: "rice",
    market: "Dhaka",
    kind: "retail",
    pricePerKg: 56,
    observedAt: new Date().toISOString(),
  };
  await call("prices", b, { ...quote, verified: true }, 400);
  await call("prices", f, quote, 403);
  assert.equal(
    (await call("prices", b, quote, 201)).data.sourceType,
    "community",
  );
  assert.equal((await call("prices?crop=rice", f)).data[0].verified, false);
  await call(
    "demands",
    b,
    { crop: "rice", market: "Dhaka", quantityKg: 5, neededBy: future },
    201,
  );
  const board = (await call("dashboard", b)).data;
  assert.doesNotMatch(
    JSON.stringify(board),
    /netProfit|netProceeds|costPerKg|pin_hash|phone/,
  );
  assert.equal(
    board.demandInsights.find((x: { crop: string }) => x.crop === "rice").gapKg,
    null,
  );
  assert.equal(
    board.demandInsights.find((x: { crop: string }) => x.crop === "টমেটো")
      .gapKg,
    200,
  );
  const store = {
    kind: "seek",
    area: "Dhaka",
    storageType: "cold",
    capacityKg: 50,
    rentBdt: 200,
    period: "day",
    description: "test",
    availableFrom: future,
    availableUntil: future,
  };
  await call("warehouses", f, store, 400);
  await call(
    "warehouses",
    f,
    { ...store, availableFrom: new Date().toISOString() },
    201,
  );
});
test("participant completion and unique ratings", async () => {
  const b = await login(2),
    f = await login(),
    other = await login(3);
  const order = (await call("offers/offer-a/accept", f, { quantityKg: 10 }))
    .data.order;
  const rating = { orderId: order.id, stars: 5, comment: "ভালো" };
  await call("ratings", b, rating, 409);
  const path = "orders/" + order.id + "/complete";
  await call(path, other, undefined, 403, "POST");
  await call(path, b, undefined, 200, "POST");
  await call("ratings", other, rating, 403);
  await call("ratings", b, rating, 201);
  await call("ratings", b, rating, 409);
  assert.equal((await call("dashboard", f)).data.ratings.length, 1);
});
