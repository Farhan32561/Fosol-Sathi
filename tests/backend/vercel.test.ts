import test from "node:test";
import assert from "node:assert/strict";
const { call, login }: typeof import("./setup") = await import("./" + "setup.ts");

test("Vercel never probes or calls Ollama", async (t) => {
  process.env.VERCEL = "1";
  t.after(() => { delete process.env.VERCEL; });
  const fetch = t.mock.method(globalThis, "fetch", async () => { throw new Error("unexpected network"); });
  const cookie = await login();
  const status = (await call("ai/status", cookie)).data;
  assert.equal(status.ollamaAvailable, false);
  assert.equal(status.localApp, false);
  assert.equal(status.mode, "cloud");
  for (const mode of ["local", undefined, "auto"]) {
    const {data} = await call("ai/assist", cookie, {message: "tomato market price", mode});
    assert.equal(data.status, mode === "auto" ? "ok" : "unavailable");
  }
  assert.equal(fetch.mock.callCount(), 0);
});
