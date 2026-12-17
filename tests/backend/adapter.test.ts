import test from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { registerHooks } from "node:module";

test("PostgreSQL driver binds one client, translates parameters and normalizes numeric fields", async (t) => {
  // Test file runs in its own process. Never connect to the configured database.
  process.env.DATABASE_PROVIDER = "postgres";
  process.env.DATABASE_URL = "postgres://localhost/unused";
  registerHooks({
    resolve(specifier, context, next) {
      if (specifier.startsWith("@/"))
        return { shortCircuit: true, url: new URL("../../src/" + specifier.slice(2) + ".ts", import.meta.url).href };
      return next(specifier, context);
    },
  });
  const schema = "fosol_sathi_test_" + crypto.randomUUID().replaceAll("-", "");
  process.env.DATABASE_SCHEMA = schema;
  process.env.DEMO_MODE = "false";
  const calls: string[] = [];
  const connect = t.mock.method(Pool.prototype, "connect", async () => ({
    async query(sql: string) {
      calls.push(sql);
      return {
        fields: [{ name: "expiresAt", dataTypeID: 20 }, { name: "price", dataTypeID: 1700 }],
        rows: [{ expiresAt: "1800000000000", price: "12.50" }],
      };
    },
    release() { calls.push("release"); },
  }));
  const { getDb, query, transaction, resetDbForTests } = await import("@/server/core/db");
  const db = await getDb();
  assert.ok(calls.includes('CREATE SCHEMA IF NOT EXISTS "' + schema + '"'));
  assert.ok(calls.includes("COMMIT"));
  calls.length = 0;
  await assert.rejects(transaction(async () => {
    const row = await query("SELECT '?', ?, \"?\", $$?$$, ? /* ? */").get(1, 2);
    assert.equal(row?.expiresAt, 1800000000000);
    assert.equal(row?.price, 12.5);
    await db.prepare("SELECT ?").all(3);
    throw new Error("abort test");
  }), /abort test/);
  assert.equal(connect.mock.callCount(), 2);
  assert.ok(calls.includes('SET LOCAL search_path TO "' + schema + '"'));
  assert.deepEqual(calls.slice(-4), [
    "SELECT '?', $1, \"?\", $$?$$, $2 /* ? */", "SELECT $1", "ROLLBACK", "release",
  ]);
  await resetDbForTests();
});
