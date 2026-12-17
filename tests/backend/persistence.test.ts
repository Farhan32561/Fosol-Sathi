import { mkdtempSync, unlinkSync, rmdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
await import("./" + "setup.ts");
const { query, getDb, resetDbForTests, transaction, getProvider } = await import("@/server/core/db");

test("reopen temporary database without resetting seed or losing stock changes", async () => {
  const dir = getProvider() === "sqlite" ? mkdtempSync(join("tests", "backend", "db-")) : undefined;
  const path = dir && join(dir, "isolated.sqlite");
  if (path) process.env.DATABASE_PATH = path;
  try {
    for (const expected of [100, 60]) {
      assert.equal((await query("SELECT COUNT(*) n FROM users").get())?.n, 6);
      assert.equal((await query('SELECT "quantityKg" FROM inventory WHERE id=?').get("tomato"))?.quantityKg, expected);
      await query('UPDATE inventory SET "quantityKg"=60 WHERE id=?').run("tomato");
      await resetDbForTests();
    }
  } finally {
    await resetDbForTests();
    process.env.DATABASE_PATH = ":memory:";
    if (path && existsSync(path)) unlinkSync(path);
    if (dir) rmdirSync(dir);
  }
});

test("nested calls share rollback and preserve literal question marks", async () => {
  const stmt = (await getDb()).prepare("SELECT '?' AS literal, version FROM seeds WHERE version=?");
  await assert.rejects(transaction(async () => {
    await query("INSERT INTO seeds VALUES(?)").run(7);
    await (await getDb()).transaction(async () => {
      const row = await stmt.get(7);
      assert.equal(row?.literal, "?");
    });
    throw new Error("abort test");
  }), /abort test/);
  assert.equal(await stmt.get(7), undefined);
});

test("concurrent transactions serialize read-modify-write", async () => {
  await query("INSERT INTO seeds VALUES(?)").run(20);
  const increment = () => transaction(async () => {
    const row = await query("SELECT MAX(version) AS n FROM seeds").get<{ n: number }>();
    assert.ok(row);
    await query("INSERT INTO seeds VALUES(?)").run(row.n + 1);
  });
  await Promise.all([increment(), increment()]);
  assert.equal((await query("SELECT MAX(version) AS n FROM seeds").get())?.n, 22);
});
