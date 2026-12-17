import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

process.env.DATABASE_PROVIDER = "sqlite";
process.env.DATABASE_PATH = ":memory:";
process.env.DEMO_MODE = "true";
process.env.AI_MODE = "local";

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

async function login(phone: string): Promise<string> {
  const loginRoute = await import("../../src/app/api/auth/login/route.ts");
  const res = await loginRoute.POST(
    new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone, pin: "2468" }),
    }),
    { params: Promise.resolve({ id: "" }) },
  );
  assert.equal(res.status, 200);
  const cookie = res.headers.get("set-cookie");
  assert.ok(cookie);
  return cookie.split(";")[0];
}

test("strict offline local-mode proof: real local Gemma tools & translation with ZERO external HTTP calls", async (t) => {
  const realFetch = globalThis.fetch;
  const observedHosts: string[] = [];

  // Block ALL non-localhost outbound network traffic (simulates disconnected laptop with local Ollama running)
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const parsed = new URL(rawUrl);
    observedHosts.push(parsed.host);
    if (parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") {
      throw new Error(`EXTERNAL_NETWORK_BLOCKED_IN_LOCAL_MODE:${parsed.host}`);
    }
    return realFetch(input, init);
  });

  const farmerCookie = await login("01700000001");
  const buyerCookie = await login("01700000002");

  const assistRoute = await import("../../src/app/api/ai/assist/route.ts");
  const previewRoute = await import("../../src/app/api/messages/preview/route.ts");
  const transcribeRoute = await import("../../src/app/api/messages/transcribe/route.ts");
  const ctx = { params: Promise.resolve({ id: "" }) };

  // 1. Farmer profit query -> real local Ollama gemma4:e2b-it-q4_K_M + find_buyers tool
  const profitRes = await assistRoute.POST(
    new Request("http://localhost/api/ai/assist", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: farmerCookie },
      body: JSON.stringify({
        message: "আমার ১০০ কেজি টমেটো কোথায় বিক্রি করলে সবচেয়ে বেশি লাভ হবে?",
        mode: "local",
      }),
    }),
    ctx,
  );
  assert.equal(profitRes.status, 200);
  const profitJson = await profitRes.json();
  assert.equal(profitJson.ok, true);
  assert.equal(profitJson.data.provider, "ollama");
  assert.equal(profitJson.data.status, "ok");
  assert.equal(profitJson.data.toolResults[0].name, "find_buyers");
  assert.ok(profitJson.data.dataAsOf);

  // 2. Farmer urgency query -> real local Ollama + check_spoilage_risk tool
  const riskRes = await assistRoute.POST(
    new Request("http://localhost/api/ai/assist", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: farmerCookie },
      body: JSON.stringify({
        message: "আমার কোন ফসল জরুরি বিক্রি করা দরকার?",
        mode: "local",
      }),
    }),
    ctx,
  );
  assert.equal(riskRes.status, 200);
  const riskJson = await riskRes.json();
  assert.equal(riskJson.data.provider, "ollama");
  assert.equal(riskJson.data.toolResults[0].name, "check_spoilage_risk");

  // 3. Off-topic refusal in Bangla
  const offTopicRes = await assistRoute.POST(
    new Request("http://localhost/api/ai/assist", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: farmerCookie },
      body: JSON.stringify({
        message: "আজকের ফুটবল খেলার স্কোর কত?",
        mode: "local",
      }),
    }),
    ctx,
  );
  assert.equal(offTopicRes.status, 200);
  const offTopicJson = await offTopicRes.json();
  assert.equal(offTopicJson.data.status, "refused");

  // 4. Buyer blocked from farmer AI assistant (403)
  const buyerAiRes = await assistRoute.POST(
    new Request("http://localhost/api/ai/assist", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: buyerCookie },
      body: JSON.stringify({ message: "টমেটোর দাম কত?", mode: "local" }),
    }),
    ctx,
  );
  assert.equal(buyerAiRes.status, 403);

  // 5. Local Banglish -> Bangla message translation works offline via local Gemma
  const previewRes = await previewRoute.POST(
    new Request("http://localhost/api/messages/preview", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: buyerCookie },
      body: JSON.stringify({
        peerId: "f-demo",
        originalText: "Bhai, kal 100 kg tomato lagbe. 45 taka/kg dite parbo.",
        targetLanguage: "bn",
      }),
    }),
  );
  assert.equal(previewRes.status, 200);
  const previewJson = await previewRes.json();
  assert.equal(previewJson.data.provider, "ollama");
  assert.match(previewJson.data.translatedText, /[\u0980-\u09FF]/);

  // 6. Cloud audio transcription degrades honestly in local mode (503)
  const form = new FormData();
  form.append("audio", new Blob([new Uint8Array([1, 2, 3, 4])], { type: "audio/webm" }), "a.webm");
  form.append("peerId", "b-export");
  form.append("targetLanguage", "en");
  const transcribeRes = await transcribeRoute.POST(
    new Request("http://localhost/api/messages/transcribe", {
      method: "POST",
      headers: { cookie: farmerCookie },
      body: form,
    }),
  );
  assert.equal(transcribeRes.status, 503);

  // 7. Assert EVERY single fetch call went ONLY to local Ollama (127.0.0.1:11434)
  assert.ok(observedHosts.length >= 5, `Expected live local Ollama calls, got ${observedHosts.length}`);
  assert.ok(
    observedHosts.every((h) => h === "127.0.0.1:11434" || h === "localhost:11434"),
    `Unexpected external host contacted in local mode: ${observedHosts.join(", ")}`,
  );
});
