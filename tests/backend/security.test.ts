import test from "node:test";
import assert from "node:assert/strict";
const { call, login }: typeof import("./setup") = await import(
  "./" + "setup.ts"
);
const future = new Date(Date.now() + 86400000).toISOString();

test("foreign owner cannot modify, see bids, or request private AI tools", async () => {
  const other = (
    await call(
      "auth/register",
      "",
      { name: "Test", role: "farmer", phone: "01800000000", pin: "1234" },
      201,
    )
  ).cookie;
  await call("inventory/tomato", other, { quantityKg: 12 }, 403, "PATCH");
  await call("offers?inventoryId=tomato", other, undefined, 403);
  await call(
    "ai/assist",
    other,
    { message: "profit", inventoryId: "tomato" },
    403,
  );
  assert.equal((await call("dashboard", other)).data.inventory.length, 0);
});
test("nonfood inventory and reserved quantities stay isolated", async () => {
  const f = await login(),
    r = await login(3),
    recycler = await login(6);
  const item = {
    crop: "rice",
    quantityKg: 1.5,
    costPerKg: 2,
    condition: "damaged",
    storage: "ambient",
    harvestedAt: new Date().toISOString(),
    edibleConfirmed: false,
  };
  const id = (await call("inventory", f, item, 201)).data.id;
  const listing = {
    inventoryId: id,
    quantityKg: 1.25,
    eligibility: "nonfood",
    pricePerKg: 1,
    expiresAt: future,
  };
  await call("surplus", f, { ...listing, eligibility: "edible" }, 409);
  const s = (await call("surplus", f, listing, 201)).data;
  await call("inventory/" + id, f, { quantityKg: 1 }, 409, "PATCH");
  await call("surplus/" + s.id + "/accept", r, { quantityKg: 1 }, 403);
  await call("surplus/" + s.id + "/accept", recycler, { quantityKg: 1.25 });
  const updated = (
    await call("inventory/" + id, f, { costPerKg: 3 }, 200, "PATCH")
  ).data;
  assert.equal(updated.quantityKg, 0.25);
});
test("rate limiting rejects repeated incorrect PINs", async () => {
  for (let n = 0; n < 13; n++)
    await call(
      "auth/login",
      "",
      { phone: "01799999999", pin: "1234" },
      n === 12 ? 429 : 401,
    );
});
