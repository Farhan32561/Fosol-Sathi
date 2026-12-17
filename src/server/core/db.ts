import { AsyncLocalStorage } from "node:async_hooks";
import { Pool, type PoolClient } from "pg";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomBytes, scryptSync } from "node:crypto";
import { DEMO_CREDENTIALS, type AsyncDatabaseAdapter, type AsyncStatement, type DatabaseProvider } from "@/lib/contracts";

export const demo = (process.env.DEMO_MODE ?? "true") === "true";
export function hashPin(pin: string, salt = randomBytes(16).toString("hex")) {
  return {
    pin_hash: scryptSync(pin, salt, 64).toString("hex"),
    pin_salt: salt,
  };
}

const schema = `
CREATE TABLE IF NOT EXISTS users(
 id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('buyer','farmer')),
 buyer_type TEXT, area TEXT, phone TEXT UNIQUE NOT NULL, pin_hash TEXT NOT NULL,
 pin_salt TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(
 digest TEXT PRIMARY KEY,"userId" TEXT NOT NULL REFERENCES users,"expiresAt" INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS inventory(
 id TEXT PRIMARY KEY,"farmerId" TEXT NOT NULL REFERENCES users,crop TEXT NOT NULL,
 "quantityKg" REAL NOT NULL CHECK("quantityKg">=0),"costPerKg" REAL NOT NULL CHECK("costPerKg">=0),
 "harvestedAt" TEXT NOT NULL,storage TEXT NOT NULL,condition TEXT NOT NULL,"edibleConfirmed" INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS offers(
 id TEXT PRIMARY KEY,"inventoryId" TEXT NOT NULL REFERENCES inventory,"buyerId" TEXT NOT NULL REFERENCES users,
 "offeredPricePerKg" REAL NOT NULL,"maxQuantityKg" REAL NOT NULL CHECK("maxQuantityKg">0),
 "transportCost" REAL NOT NULL,"storageCost" REAL NOT NULL,"expiresAt" TEXT NOT NULL,status TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS surplus(
 id TEXT PRIMARY KEY,"inventoryId" TEXT NOT NULL REFERENCES inventory,"farmerId" TEXT NOT NULL REFERENCES users,
 "quantityKg" REAL NOT NULL CHECK("quantityKg">=0),"pricePerKg" REAL NOT NULL,eligibility TEXT NOT NULL,
 "expiresAt" TEXT NOT NULL,status TEXT NOT NULL,"createdAt" TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS reservations ON surplus("inventoryId",status,"expiresAt");
CREATE TABLE IF NOT EXISTS orders(
 id TEXT PRIMARY KEY,"offerId" TEXT UNIQUE REFERENCES offers,"surplusId" TEXT REFERENCES surplus,
 "farmerId" TEXT NOT NULL REFERENCES users,"buyerId" TEXT NOT NULL REFERENCES users,crop TEXT NOT NULL,
 "quantityKg" REAL NOT NULL CHECK("quantityKg">0),"pricePerKg" REAL NOT NULL,"transportCost" REAL NOT NULL,
 "storageCost" REAL NOT NULL,"netProceeds" REAL NOT NULL,"netProfit" REAL NOT NULL,
 status TEXT NOT NULL,"createdAt" TEXT NOT NULL,"completedAt" TEXT);
CREATE TABLE IF NOT EXISTS demands(
 id TEXT PRIMARY KEY,"buyerId" TEXT NOT NULL REFERENCES users,crop TEXT NOT NULL,"quantityKg" REAL NOT NULL,
 "committedKg" REAL,"neededBy" TEXT NOT NULL,market TEXT NOT NULL,"createdAt" TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS prices(
 id TEXT PRIMARY KEY,crop TEXT NOT NULL,market TEXT NOT NULL,"pricePerKg" REAL NOT NULL,
 kind TEXT NOT NULL,"sourceType" TEXT NOT NULL,"sourceLabel" TEXT NOT NULL,"observedAt" TEXT NOT NULL,verified INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS warehouses(
 id TEXT PRIMARY KEY,"userId" TEXT NOT NULL REFERENCES users,kind TEXT NOT NULL,area TEXT NOT NULL,
 "storageType" TEXT NOT NULL,"capacityKg" REAL NOT NULL,"rentBdt" REAL NOT NULL,period TEXT NOT NULL,
 description TEXT NOT NULL,"availableFrom" TEXT NOT NULL,"availableUntil" TEXT NOT NULL,"createdAt" TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ratings(
 id TEXT PRIMARY KEY,"orderId" TEXT UNIQUE NOT NULL REFERENCES orders,"farmerId" TEXT NOT NULL REFERENCES users,
 "buyerId" TEXT NOT NULL REFERENCES users,stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
 comment TEXT NOT NULL,"createdAt" TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS seeds(version INTEGER PRIMARY KEY);
`;

async function seed(db: AsyncDatabaseAdapter) {
  if (!(await db.prepare("INSERT INTO seeds VALUES(1) ON CONFLICT DO NOTHING").run()).changes)
    return;
  const day = (n = 0) => new Date(Date.now() + 86400000 * n).toISOString();
  const users = [
    ...DEMO_CREDENTIALS,
    {
      id: "b-retail",
      phone: "01700000005",
      role: "buyer",
      buyerType: "retailer",
      pin: "2468",
    },
    {
      id: "b-recycler",
      phone: "01700000006",
      role: "buyer",
      buyerType: "nonfood_recycler",
      pin: "2468",
    },
  ];
  const names = [
    "রহিম উদ্দিন",
    "করিম ট্রেডার্স",
    "ঢাকা কিচেন",
    "Global Fresh",
    "সবুজ বাজার",
    "সবুজ রিসাইকেল",
  ];
  for (const [i,u] of users.entries()) {
    const { pin_hash, pin_salt } = hashPin(u.pin);
    await db.prepare("INSERT INTO users VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING").run(
      u.id,
      names[i],
      u.role,
      "buyerType" in u ? u.buyerType : null,
      i ? "ঢাকা" : "বগুড়া",
      u.phone,
      pin_hash,
      pin_salt,
      day(),
    );
  }
  const stock = db.prepare(
    "INSERT INTO inventory VALUES(?,'f-demo',?,?,?,?,?,?,?) ON CONFLICT DO NOTHING",
  );
  await stock.run("tomato", "টমেটো", 100, 20, day(-4.6), "ambient", "good", 1);
  await stock.run("greens", "পালং শাক", 35, 12, day(-1), "cool", "good", 1);
  await stock.run("potato", "আলু", 300, 16, day(-3), "cold", "good", 1);
  await stock.run("inspect", "বেগুন", 25, 15, day(-2), "ambient", "unknown", 0);
  const bid = db.prepare(
    "INSERT INTO offers VALUES(?,'tomato',?,?,100,?,0,?,'open') ON CONFLICT DO NOTHING",
  );
  await bid.run("offer-a", "b-demo", 40, 200, day(5));
  await bid.run("offer-b", "b-retail", 45, 400, day(4));
  await bid.run("offer-c", "b-export", 50, 1100, day(3));
  for (const [i, crop] of ["টমেটো", "আলু", "পালং শাক"].entries()) {
    await db.prepare("INSERT INTO demands VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING").run(
      "d" + i,
      i ? "b-demo" : "b-restaurant",
      crop,
      500 + i * 100,
      i === 2 ? null : 300,
      day(60),
      "ঢাকা",
      day(),
    );
    await db.prepare(
      "INSERT INTO prices VALUES(?,?,?,?,?,'demo','ডেমো তথ্য',?,0) ON CONFLICT DO NOTHING",
    ).run(
      "p" + i,
      crop,
      "ঢাকা",
      [42, 28, 24][i],
      i ? "retail" : "wholesale",
      day(),
    );
  }
  for (const kind of ["seek", "offer"])
    await db.prepare(
      "INSERT INTO warehouses VALUES(?,?,?,'বগুড়া','cold',500,250,'day','ডেমো হিমাগার',?,?,?) ON CONFLICT DO NOTHING",
    ).run(
      kind,
      kind === "seek" ? "f-demo" : "b-demo",
      kind,
      day(),
      day(30),
      day(),
    );
}


export function getProvider(): DatabaseProvider {
  const provider = process.env.DATABASE_PROVIDER || (process.env.VERCEL === "1" ? "postgres" : "sqlite");
  if (provider !== "sqlite" && provider !== "postgres") throw new Error("Invalid DATABASE_PROVIDER");
  return provider;
}

function postgresSql(sql: string) {
  let index = 0;
  // Skip string literals, identifiers, dollar-quoted bodies and comments.
  return sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|(\$(?:[a-z_]\w*)?\$)[\s\S]*?\1|--[^\n]*|\/\*[\s\S]*?\*\/|\?/gi,
    token => token === "?" ? "$" + ++index : token);
}

type Driver = Pick<AsyncDatabaseAdapter, "exec" | "prepare">;
const active = new AsyncLocalStorage<Driver>();

function postgresDriver(client: PoolClient): Driver {
  return {
    async exec(sql) { await client.query(sql); },
    prepare(sql) {
      const text = postgresSql(sql);
      async function rows<T>(params: unknown[]) {
        const result = await client.query(text, params);
        for (const {name, dataTypeID} of result.fields) {
          if (dataTypeID === 20 || dataTypeID === 1700) {
            for (const row of result.rows) if (row[name] != null) row[name] = Number(row[name]);
          }
        }
        return result.rows as T[];
      }
      return {
        async get<T>(...params: unknown[]) { return (await rows<T>(params))[0]; },
        all<T>(...params: unknown[]) { return rows<T>(params); },
        async run(...params) {
          const result = await client.query(text, params);
          return {changes: result.rowCount ?? 0};
        },
      };
    },
  };
}

type Dispatch = <T>(fn: (driver: Driver) => Promise<T>) => Promise<T>;
function statement(sql: string, dispatch: Dispatch): AsyncStatement {
  return {
    get<T>(...params: unknown[]) { return dispatch(d => d.prepare(sql).get<T>(...params)); },
    all<T>(...params: unknown[]) { return dispatch(d => d.prepare(sql).all<T>(...params)); },
    run(...params) { return dispatch(d => d.prepare(sql).run(...params)); },
  };
}

async function atomic<T>(driver: Driver, begin: string, fn: () => Promise<T>) {
  await driver.exec(begin);
  try {
    const result = await active.run(driver, fn);
    await driver.exec("COMMIT");
    return result;
  } catch (error) {
    await driver.exec("ROLLBACK");
    throw error;
  }
}

async function open(): Promise<AsyncDatabaseAdapter> {
  const provider = getProvider();
  const name = process.env.DATABASE_SCHEMA ?? "fosol_sathi";
  if (!/^[a-z_][a-z0-9_]*$/.test(name) || name.length > 63 || name === "public")
    throw new Error("Invalid DATABASE_SCHEMA");

  let execute: Dispatch;
  let transact: Dispatch;
  let close: () => Promise<void>;
  if (provider === "postgres") {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("Missing DATABASE_URL");
    const pool = new Pool({connectionString});
    // SET LOCAL also works behind a transaction-mode Neon pooler.
    function checkout(write: boolean): Dispatch {
      return async fn => {
        const client = await pool.connect();
        const driver = postgresDriver(client);
        try {
          return await atomic(driver, "BEGIN", async () => {
            await driver.exec('SET LOCAL search_path TO "' + name + '"');
            // Serialize read/check/write sequences, including first-time setup.
            if (write) await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [name]);
            return fn(driver);
          });
        } finally {
          client.release();
        }
      };
    }
    execute = checkout(false);
    transact = checkout(true);
    close = () => pool.end();
  } else {
    const { DatabaseSync } = await import("node:sqlite");
    const file = process.env.DATABASE_PATH || "data/fosolsathi.sqlite";
    if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
    const db = new DatabaseSync(file);
    db.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;");
    const driver: Driver = {
      async exec(sql) { db.exec(sql); },
      prepare(sql) {
        const stmt = db.prepare(sql);
        type Value = import("node:sqlite").SQLInputValue;
        return {
          async get<T>(...params: unknown[]) { return stmt.get(...params as Value[]) as T | undefined; },
          async all<T>(...params: unknown[]) { return stmt.all(...params as Value[]) as T[]; },
          async run(...params) {
            const result = stmt.run(...params as Value[]);
            return {...result, changes: Number(result.changes)};
          },
        };
      },
    };
    // Queue standalone operations too, so they cannot see uncommitted rows.
    let tail = Promise.resolve();
    execute = fn => {
      const result = tail.then(() => fn(driver));
      tail = result.then(() => {}, () => {});
      return result;
    };
    transact = fn => execute(d => atomic(d, "BEGIN IMMEDIATE", () => fn(d)));
    close = async () => { await tail; db.close(); };
  }

  const dispatch: Dispatch = fn => {
    const driver = active.getStore();
    return driver ? fn(driver) : execute(fn);
  };
  const adapter: AsyncDatabaseAdapter = {
    provider, close,
    exec: sql => dispatch(d => d.exec(sql)),
    prepare: sql => statement(sql, dispatch),
    transaction: fn => active.getStore() ? fn() : transact(() => fn()),
  };
  try {
    await adapter.transaction(async () => {
      if (provider === "postgres") {
        await adapter.exec('CREATE SCHEMA IF NOT EXISTS "' + name + '"');
        await adapter.exec(schema.replaceAll(" REAL", " DOUBLE PRECISION").replace('"expiresAt" INTEGER', '"expiresAt" BIGINT'));
      } else await adapter.exec(schema);
      if (demo) await seed(adapter);
    });
    return adapter;
  } catch (error) {
    await close();
    throw error;
  }
}

let connection: Promise<AsyncDatabaseAdapter> | undefined;
export async function getDb(): Promise<AsyncDatabaseAdapter> {
  return connection ??= open().catch(error => {
    connection = undefined;
    throw error;
  });
}
export function query(sql: string): AsyncStatement {
  return statement(sql, async fn => fn(await getDb()));
}
export async function transaction<T>(fn: () => Promise<T>): Promise<T> {
  return (await getDb()).transaction(fn);
}
export async function resetDbForTests(): Promise<void> {
  const db = await connection;
  connection = undefined;
  await db?.close?.();
}
