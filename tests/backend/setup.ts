import { after } from "node:test";
import { randomBytes } from "node:crypto";
import { Client } from "pg";

const schema = "fosol_sathi_test_" + randomBytes(12).toString("hex");
process.env.DATABASE_SCHEMA = schema;
process.env.DATABASE_PROVIDER ||= process.env.VERCEL === "1" ? "postgres" : "sqlite";
delete process.env.VERCEL;
delete process.env.GEMINI_API_KEY;
after(async () => {
  const { resetDbForTests, getProvider } = await import("@/server/core/db");
  await resetDbForTests();
  if (getProvider() !== "postgres" || !process.env.DATABASE_URL) return;
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
  } finally {
    await client.end();
  }
});
import { registerHooks } from "node:module";
import assert from "node:assert/strict";
process.env.DATABASE_PATH = ":memory:";
process.env.DEMO_MODE = "true";
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/"))
      return {
        shortCircuit: true,
        url: new URL("../../src/" + specifier.slice(2) + ".ts", import.meta.url)
          .href,
      };
    return next(specifier, context);
  },
});
export async function call(
  path: string,
  cookie = "",
  body?: unknown,
  status = 200,
  method = body === undefined ? "GET" : "POST",
) {
  const route = await import(
    "../../src/app/api/" +
      path
        .split("?")[0]
        .replace(/\/[^/]+\/(accept|complete|split)$/, "/[id]/$1")
        .replace(/^inventory\/[^/]+$/, "inventory/[id]") +
      "/route.ts"
  );
  const response: Response = await route[method](
    new Request("http://localhost/api/" + path, {
      method,
      headers: { cookie },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: path.split("/")[1] }) },
  );
  const result = await response.json();
  assert.equal(response.status, status, path + " " + result.error?.code);
  assert.equal(result.ok, status < 400);
  return {
    data: result.data,
    cookie: response.headers.get("set-cookie") ?? "",
  };
}
export async function login(n = 1) {
  return (
    await call("auth/login", "", { phone: "0170000000" + n, pin: "2468" })
  ).cookie;
}
