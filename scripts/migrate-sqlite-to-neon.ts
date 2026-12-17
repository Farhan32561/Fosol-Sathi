import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import pg from "pg";

const { Pool } = pg;

function validateSchemaName(raw: string | undefined): string {
  const name = (raw || "fosol_sathi").trim();
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) {
    throw new Error(`Invalid DATABASE_SCHEMA name: ${name}`);
  }
  return name;
}

function buildPostgresSchemaSql(schemaName: string): string {
  return `
CREATE SCHEMA IF NOT EXISTS "${schemaName}";
SET search_path TO "${schemaName}";

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('buyer', 'farmer')),
  buyer_type TEXT,
  area TEXT,
  phone TEXT UNIQUE NOT NULL,
  pin_hash TEXT NOT NULL,
  pin_salt TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES users(id),
  "expiresAt" BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS inventory (
  id TEXT PRIMARY KEY,
  "farmerId" TEXT NOT NULL REFERENCES users(id),
  crop TEXT NOT NULL,
  "quantityKg" DOUBLE PRECISION NOT NULL CHECK ("quantityKg" >= 0),
  "costPerKg" DOUBLE PRECISION NOT NULL CHECK ("costPerKg" >= 0),
  "harvestedAt" TEXT NOT NULL,
  storage TEXT NOT NULL,
  condition TEXT NOT NULL,
  "edibleConfirmed" INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS offers (
  id TEXT PRIMARY KEY,
  "inventoryId" TEXT NOT NULL REFERENCES inventory(id),
  "buyerId" TEXT NOT NULL REFERENCES users(id),
  "offeredPricePerKg" DOUBLE PRECISION NOT NULL,
  "maxQuantityKg" DOUBLE PRECISION NOT NULL CHECK ("maxQuantityKg" > 0),
  "transportCost" DOUBLE PRECISION NOT NULL,
  "storageCost" DOUBLE PRECISION NOT NULL,
  "expiresAt" TEXT NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS surplus (
  id TEXT PRIMARY KEY,
  "inventoryId" TEXT NOT NULL REFERENCES inventory(id),
  "farmerId" TEXT NOT NULL REFERENCES users(id),
  "quantityKg" DOUBLE PRECISION NOT NULL CHECK ("quantityKg" >= 0),
  "pricePerKg" DOUBLE PRECISION NOT NULL,
  eligibility TEXT NOT NULL,
  "expiresAt" TEXT NOT NULL,
  status TEXT NOT NULL,
  "createdAt" TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS reservations
  ON surplus ("inventoryId", status, "expiresAt");

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  "offerId" TEXT UNIQUE REFERENCES offers(id),
  "surplusId" TEXT REFERENCES surplus(id),
  "farmerId" TEXT NOT NULL REFERENCES users(id),
  "buyerId" TEXT NOT NULL REFERENCES users(id),
  crop TEXT NOT NULL,
  "quantityKg" DOUBLE PRECISION NOT NULL CHECK ("quantityKg" > 0),
  "pricePerKg" DOUBLE PRECISION NOT NULL,
  "transportCost" DOUBLE PRECISION NOT NULL,
  "storageCost" DOUBLE PRECISION NOT NULL,
  "netProceeds" DOUBLE PRECISION NOT NULL,
  "netProfit" DOUBLE PRECISION NOT NULL,
  status TEXT NOT NULL,
  "createdAt" TEXT NOT NULL,
  "completedAt" TEXT
);

CREATE TABLE IF NOT EXISTS demands (
  id TEXT PRIMARY KEY,
  "buyerId" TEXT NOT NULL REFERENCES users(id),
  crop TEXT NOT NULL,
  "quantityKg" DOUBLE PRECISION NOT NULL,
  "committedKg" DOUBLE PRECISION,
  "neededBy" TEXT NOT NULL,
  market TEXT NOT NULL,
  "createdAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS prices (
  id TEXT PRIMARY KEY,
  crop TEXT NOT NULL,
  market TEXT NOT NULL,
  "pricePerKg" DOUBLE PRECISION NOT NULL,
  kind TEXT NOT NULL,
  "sourceType" TEXT NOT NULL,
  "sourceLabel" TEXT NOT NULL,
  "observedAt" TEXT NOT NULL,
  verified INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS warehouses (
  id TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  area TEXT NOT NULL,
  "storageType" TEXT NOT NULL,
  "capacityKg" DOUBLE PRECISION NOT NULL,
  "rentBdt" DOUBLE PRECISION NOT NULL,
  period TEXT NOT NULL,
  description TEXT NOT NULL,
  "availableFrom" TEXT NOT NULL,
  "availableUntil" TEXT NOT NULL,
  "createdAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ratings (
  id TEXT PRIMARY KEY,
  "orderId" TEXT UNIQUE NOT NULL REFERENCES orders(id),
  "farmerId" TEXT NOT NULL REFERENCES users(id),
  "buyerId" TEXT NOT NULL REFERENCES users(id),
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  "createdAt" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL REFERENCES users(id),
  recipient_id TEXT NOT NULL REFERENCES users(id),
  original_text TEXT NOT NULL,
  original_language TEXT NOT NULL CHECK (original_language IN ('bn', 'en', 'banglish', 'mixed')),
  translated_text TEXT NOT NULL,
  translated_language TEXT NOT NULL CHECK (translated_language IN ('bn', 'en')),
  provider TEXT NOT NULL CHECK (provider IN ('gemini', 'ollama', 'none')),
  reviewed INTEGER NOT NULL DEFAULT 1 CHECK (reviewed IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_messages_pair_time
  ON messages (sender_id, recipient_id, created_at);

CREATE INDEX IF NOT EXISTS idx_messages_recipient_sender_time
  ON messages (recipient_id, sender_id, created_at);

CREATE TABLE IF NOT EXISTS seeds (
  version INTEGER PRIMARY KEY
);
`;
}

async function main() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set in environment.");
  }

  const schemaName = validateSchemaName(process.env.DATABASE_SCHEMA);
  const sqlitePath = resolve(process.env.DATABASE_PATH || "data/fosolsathi.sqlite");
  const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });

  const pool = new Pool({
    connectionString,
    max: 3,
  });

  const client = await pool.connect();
  try {
    // 1. Inspect target Neon project/database safely
    const infoRes = await client.query(
      "SELECT current_database() AS db, current_user AS usr, version() AS ver",
    );
    const schemasRes = await client.query(
      "SELECT schema_name FROM information_schema.schemata WHERE schema_name NOT LIKE 'pg_%' AND schema_name <> 'information_schema' ORDER BY schema_name",
    );
    const publicTablesRes = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name",
    );

    console.log("=== NEON CONNECTION VERIFIED ===");
    console.log("Database:", infoRes.rows[0].db);
    console.log("User:", infoRes.rows[0].usr);
    console.log("Postgres:", String(infoRes.rows[0].ver).split(",")[0]);
    console.log(
      "Existing schemas:",
      schemasRes.rows.map((r) => r.schema_name).join(", "),
    );
    console.log(
      "Existing public tables (untouched):",
      publicTablesRes.rows.map((r) => r.table_name).join(", ") || "(none)",
    );

    // 2. Create dedicated schema and equivalent tables + migrate synthetic demo rows
    await client.query("BEGIN");
    await client.query(buildPostgresSchemaSql(schemaName));

    const sqliteTables = new Set(
      sqlite
        .prepare(
          "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
        )
        .all()
        .map((r) => String((r as { name: string }).name)),
    );

    const readRows = (table: string): Record<string, unknown>[] => {
      if (!sqliteTables.has(table)) return [];
      return sqlite.prepare(`SELECT * FROM "${table}"`).all() as Record<string, unknown>[];
    };

    // Migrate in strict FK order; explicitly skip 'sessions'
    const migrationPlan: Array<{
      table: string;
      columns: string[];
      conflictTarget: string;
    }> = [
      {
        table: "users",
        columns: [
          "id",
          "name",
          "role",
          "buyer_type",
          "area",
          "phone",
          "pin_hash",
          "pin_salt",
          "created_at",
        ],
        conflictTarget: "(id)",
      },
      {
        table: "inventory",
        columns: [
          "id",
          "farmerId",
          "crop",
          "quantityKg",
          "costPerKg",
          "harvestedAt",
          "storage",
          "condition",
          "edibleConfirmed",
        ],
        conflictTarget: "(id)",
      },
      {
        table: "offers",
        columns: [
          "id",
          "inventoryId",
          "buyerId",
          "offeredPricePerKg",
          "maxQuantityKg",
          "transportCost",
          "storageCost",
          "expiresAt",
          "status",
        ],
        conflictTarget: "(id)",
      },
      {
        table: "surplus",
        columns: [
          "id",
          "inventoryId",
          "farmerId",
          "quantityKg",
          "pricePerKg",
          "eligibility",
          "expiresAt",
          "status",
          "createdAt",
        ],
        conflictTarget: "(id)",
      },
      {
        table: "orders",
        columns: [
          "id",
          "offerId",
          "surplusId",
          "farmerId",
          "buyerId",
          "crop",
          "quantityKg",
          "pricePerKg",
          "transportCost",
          "storageCost",
          "netProceeds",
          "netProfit",
          "status",
          "createdAt",
          "completedAt",
        ],
        conflictTarget: "(id)",
      },
      {
        table: "demands",
        columns: [
          "id",
          "buyerId",
          "crop",
          "quantityKg",
          "committedKg",
          "neededBy",
          "market",
          "createdAt",
        ],
        conflictTarget: "(id)",
      },
      {
        table: "prices",
        columns: [
          "id",
          "crop",
          "market",
          "pricePerKg",
          "kind",
          "sourceType",
          "sourceLabel",
          "observedAt",
          "verified",
        ],
        conflictTarget: "(id)",
      },
      {
        table: "warehouses",
        columns: [
          "id",
          "userId",
          "kind",
          "area",
          "storageType",
          "capacityKg",
          "rentBdt",
          "period",
          "description",
          "availableFrom",
          "availableUntil",
          "createdAt",
        ],
        conflictTarget: "(id)",
      },
      {
        table: "ratings",
        columns: [
          "id",
          "orderId",
          "farmerId",
          "buyerId",
          "stars",
          "comment",
          "createdAt",
        ],
        conflictTarget: "(id)",
      },
      {
        table: "messages",
        columns: [
          "id",
          "sender_id",
          "recipient_id",
          "original_text",
          "original_language",
          "translated_text",
          "translated_language",
          "provider",
          "reviewed",
          "created_at",
        ],
        conflictTarget: "(id)",
      },
      {
        table: "seeds",
        columns: ["version"],
        conflictTarget: "(version)",
      },
    ];

    const insertedCounts: Record<string, number> = {};
    for (const item of migrationPlan) {
      const rows = readRows(item.table);
      let inserted = 0;
      const quotedCols = item.columns.map((c) => `"${c}"`).join(", ");
      const placeholders = item.columns.map((_, idx) => `$${idx + 1}`).join(", ");
      const sql = `INSERT INTO "${schemaName}"."${item.table}" (${quotedCols}) VALUES (${placeholders}) ON CONFLICT ${item.conflictTarget} DO NOTHING`;

      for (const row of rows) {
        const values = item.columns.map((c) => row[c] ?? null);
        const res = await client.query(sql, values);
        inserted += res.rowCount ?? 0;
      }
      insertedCounts[item.table] = inserted;
    }

    await client.query("COMMIT");

    console.log("\n=== MIGRATION COMPLETE (sessions intentionally skipped) ===");
    console.log("Target schema:", schemaName);
    console.log("Inserted this run:", JSON.stringify(insertedCounts));

    // 3. Verify actual Neon table names & row counts
    const neonTablesRes = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY table_name",
      [schemaName],
    );

    console.log("\n=== VERIFIED NEON TABLES & ROW COUNTS ===");
    for (const { table_name } of neonTablesRes.rows) {
      const countRes = await client.query(
        `SELECT COUNT(*)::int AS count FROM "${schemaName}"."${table_name}"`,
      );
      console.log(`${schemaName}.${table_name}: ${countRes.rows[0].count}`);
    }

    const sampleUsers = await client.query(
      `SELECT id, name, role, buyer_type, area, phone FROM "${schemaName}"."users" ORDER BY id`,
    );
    const sampleOffers = await client.query(
      `SELECT id, "inventoryId", "buyerId", "offeredPricePerKg", "transportCost", status FROM "${schemaName}"."offers" ORDER BY id`,
    );
    const sampleMessages = await client.query(
      `SELECT id, sender_id, recipient_id, original_language, translated_language, provider FROM "${schemaName}"."messages" ORDER BY created_at`,
    );
    console.log("\n=== NEON SAMPLE NON-SENSITIVE RECORDS ===");
    console.log("users:", JSON.stringify(sampleUsers.rows));
    console.log("offers:", JSON.stringify(sampleOffers.rows));
    console.log("messages:", JSON.stringify(sampleMessages.rows));
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
    await pool.end();
    sqlite.close();
  }
}

main().catch((err) => {
  console.error("MIGRATION_FAILED:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
