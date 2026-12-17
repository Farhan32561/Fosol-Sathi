import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { randomBytes } from "node:crypto";
import pg from "pg";

const tempSchema = `fosol_sathi_test_${randomBytes(4).toString("hex")}`;
const hasDbUrl = Boolean(process.env.DATABASE_URL?.trim());

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/server") {
      return next("next/server.js", context);
    }
    if (specifier.startsWith("@/")) {
      return {
        shortCircuit: true,
        url: new URL("../../src/" + specifier.slice(2) + ".ts", import.meta.url).href,
      };
    }
    return next(specifier, context);
  },
});

test(
  "Neon PostgreSQL + VERCEL=1 full dual-provider E2E parity (isolated temp schema)",
  { skip: !hasDbUrl },
  async (t) => {
    const prevProvider = process.env.DATABASE_PROVIDER;
    const prevSchema = process.env.DATABASE_SCHEMA;
    const prevVercel = process.env.VERCEL;
    const prevDemo = process.env.DEMO_MODE;

    process.env.DATABASE_PROVIDER = "postgres";
    process.env.DATABASE_SCHEMA = tempSchema;
    process.env.VERCEL = "1";
    process.env.DEMO_MODE = "true";

    const realFetch = globalThis.fetch;
    const localhostCalls: string[] = [];
    t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const u = new URL(rawUrl);
      if (u.hostname === "127.0.0.1" || u.hostname === "localhost") {
        localhostCalls.push(u.href);
        throw new Error(`VERCEL_MUST_NEVER_CALL_LOCALHOST_OLLAMA:${u.href}`);
      }
      return realFetch(input, init);
    });

    try {
      const dbMod = await import("../../src/server/core/db.ts");
      if (typeof (dbMod as { resetDbForTests?: () => Promise<void> }).resetDbForTests === "function") {
        await (dbMod as { resetDbForTests: () => Promise<void> }).resetDbForTests();
      }

      const db = await dbMod.getDb();
      assert.equal(db.provider, "postgres");

      const loginRoute = await import("../../src/app/api/auth/login/route.ts");
      const offersRoute = await import("../../src/app/api/offers/route.ts");
      const acceptOfferRoute = await import("../../src/app/api/offers/[id]/accept/route.ts");
      const surplusRoute = await import("../../src/app/api/surplus/route.ts");
      const acceptSurplusRoute = await import("../../src/app/api/surplus/[id]/accept/route.ts");
      const messagesRoute = await import("../../src/app/api/messages/route.ts");
      const aiStatusRoute = await import("../../src/app/api/ai/status/route.ts");
      const aiAssistRoute = await import("../../src/app/api/ai/assist/route.ts");

      const ctx = { params: Promise.resolve({ id: "" }) };
      const loginAs = async (phone: string) => {
        const res = await loginRoute.POST(
          new Request("https://fosolsathi.vercel.app/api/auth/login", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ phone, pin: "2468" }),
          }),
          ctx,
        );
        assert.equal(res.status, 200);
        return (res.headers.get("set-cookie") ?? "").split(";")[0];
      };

      const farmerCookie = await loginAs("01700000001");
      const restaurantCookie = await loginAs("01700000003");

      // 1. Offers ranked 2100 > 1900 > 1800 on Neon Postgres
      const offersRes = await offersRoute.GET(
        new Request("https://fosolsathi.vercel.app/api/offers?inventoryId=tomato&quantityKg=100", {
          headers: { cookie: farmerCookie },
        }),
        ctx,
      );
      assert.equal(offersRes.status, 200);
      const offersJson = await offersRes.json();
      assert.deepEqual(
        offersJson.data.map((o: { netProfit: number }) => o.netProfit),
        [2100, 1900, 1800],
      );

      // 2. Accept 60kg offer-b atomically in Neon Postgres
      const acceptRes = await acceptOfferRoute.POST(
        new Request("https://fosolsathi.vercel.app/api/offers/offer-b/accept", {
          method: "POST",
          headers: { "content-type": "application/json", cookie: farmerCookie },
          body: JSON.stringify({ quantityKg: 60 }),
        }),
        { params: Promise.resolve({ id: "offer-b" }) },
      );
      assert.equal(acceptRes.status, 200);
      const acceptJson = await acceptRes.json();
      assert.equal(acceptJson.data.inventory.quantityKg, 40);
      assert.equal(acceptJson.data.order.netProfit, 1100);

      // 3. List remaining 40kg as edible surplus & reserve as restaurant buyer
      const surplusCreateRes = await surplusRoute.POST(
        new Request("https://fosolsathi.vercel.app/api/surplus", {
          method: "POST",
          headers: { "content-type": "application/json", cookie: farmerCookie },
          body: JSON.stringify({
            inventoryId: "tomato",
            quantityKg: 40,
            pricePerKg: 25,
            eligibility: "edible",
            expiresAt: new Date(Date.now() + 86400000).toISOString(),
          }),
        }),
        ctx,
      );
      assert.equal(surplusCreateRes.status, 201);
      const surplusId = (await surplusCreateRes.json()).data.id;

      const reserveRes = await acceptSurplusRoute.POST(
        new Request(`https://fosolsathi.vercel.app/api/surplus/${surplusId}/accept`, {
          method: "POST",
          headers: { "content-type": "application/json", cookie: restaurantCookie },
          body: JSON.stringify({ quantityKg: 40 }),
        }),
        { params: Promise.resolve({ id: surplusId }) },
      );
      assert.equal(reserveRes.status, 200);
      const reserveJson = await reserveRes.json();
      assert.equal(reserveJson.data.surplus.status, "reserved");

      // 4. Messages persistence on Neon Postgres
      const msgPost = await messagesRoute.POST(
        new Request("https://fosolsathi.vercel.app/api/messages", {
          method: "POST",
          headers: { "content-type": "application/json", cookie: farmerCookie },
          body: JSON.stringify({
            peerId: "b-restaurant",
            originalText: "৪০ কেজি টমেটো পাঠাচ্ছি।",
            originalLanguage: "bn",
            translatedText: "৪০ কেজি টমেটো পাঠাচ্ছি।",
            translatedLanguage: "bn",
            provider: "none",
            reviewed: true,
          }),
        }),
      );
      assert.equal(msgPost.status, 201);

      const msgGet = await messagesRoute.GET(
        new Request("https://fosolsathi.vercel.app/api/messages?peerId=f-demo", {
          headers: { cookie: restaurantCookie },
        }),
      );
      assert.equal(msgGet.status, 200);
      const msgGetJson = await msgGet.json();
      assert.ok(
        msgGetJson.data.some((m: { originalText: string }) => m.originalText === "৪০ কেজি টমেটো পাঠাচ্ছি।"),
      );

      // 5. Vercel AI status & cloud-only enforcement (zero localhost Ollama calls)
      const stRes = await aiStatusRoute.GET(
        new Request("https://fosolsathi.vercel.app/api/ai/status", {
          headers: { cookie: farmerCookie },
        }),
        ctx,
      );
      assert.equal(stRes.status, 200);
      const stJson = await stRes.json();
      assert.equal(stJson.data.ollamaAvailable, false);
      assert.equal(stJson.data.localApp, false);

      // Explicit local mode on Vercel must NOT touch 127.0.0.1:11434
      const localOnVercel = await aiAssistRoute.POST(
        new Request("https://fosolsathi.vercel.app/api/ai/assist", {
          method: "POST",
          headers: { "content-type": "application/json", cookie: farmerCookie },
          body: JSON.stringify({ message: "কোন ফসল জরুরি?", mode: "local" }),
        }),
        ctx,
      );
      assert.equal(localOnVercel.status, 200);
      assert.equal(localhostCalls.length, 0);

      if (typeof (dbMod as { resetDbForTests?: () => Promise<void> }).resetDbForTests === "function") {
        await (dbMod as { resetDbForTests: () => Promise<void> }).resetDbForTests();
      }
    } finally {
      // Drop temporary test schema cleanly
      const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
      try {
        await pool.query(`DROP SCHEMA IF EXISTS "${tempSchema}" CASCADE`);
      } finally {
        await pool.end();
      }

      if (prevProvider === undefined) delete process.env.DATABASE_PROVIDER;
      else process.env.DATABASE_PROVIDER = prevProvider;
      if (prevSchema === undefined) delete process.env.DATABASE_SCHEMA;
      else process.env.DATABASE_SCHEMA = prevSchema;
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
      if (prevDemo === undefined) delete process.env.DEMO_MODE;
      else process.env.DEMO_MODE = prevDemo;
    }
  },
);
