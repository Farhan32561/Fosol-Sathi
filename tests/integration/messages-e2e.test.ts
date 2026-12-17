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

async function loginAs(phone: string, pin = "2468"): Promise<string> {
  const loginRoute = await import("../../src/app/api/auth/login/route.ts");
  const res = await loginRoute.POST(
    new Request("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone, pin }),
    }),
    { params: Promise.resolve({ id: "" }) },
  );
  assert.equal(res.status, 200, `Login failed for ${phone}`);
  const cookie = res.headers.get("set-cookie");
  assert.ok(cookie, "Expected Set-Cookie header");
  return cookie.split(";")[0];
}

test("full E2E messages auth, role isolation, live Gemma preview, and persistence", async () => {
  const messagesRoute = await import("../../src/app/api/messages/route.ts");
  const previewRoute = await import("../../src/app/api/messages/preview/route.ts");
  const transcribeRoute = await import("../../src/app/api/messages/transcribe/route.ts");

  // 1. Unauthenticated rejected with 401
  const unauthGet = await messagesRoute.GET(new Request("http://localhost/api/messages?peerId=b-demo"));
  assert.equal(unauthGet.status, 401);

  // 2. Real login for farmer and wholesaler buyer
  const farmerCookie = await loginAs("01700000001");
  const buyerCookie = await loginAs("01700000002");

  // 3. Farmer lists peers and reads seeded export thread
  const peersRes = await messagesRoute.GET(
    new Request("http://localhost/api/messages", { headers: { cookie: farmerCookie } }),
  );
  assert.equal(peersRes.status, 200);
  const peersJson = await peersRes.json();
  assert.equal(peersJson.ok, true);
  assert.ok(Array.isArray(peersJson.peers) && peersJson.peers.length >= 3);

  const exportThreadRes = await messagesRoute.GET(
    new Request("http://localhost/api/messages?peerId=b-export", {
      headers: { cookie: farmerCookie },
    }),
  );
  assert.equal(exportThreadRes.status, 200);
  const exportThread = await exportThreadRes.json();
  assert.equal(exportThread.ok, true);
  assert.equal(exportThread.data.length, 2);

  // 4. Role isolation: buyer cannot message another buyer; farmer cannot message self
  const buyerToBuyer = await messagesRoute.GET(
    new Request("http://localhost/api/messages?peerId=b-export", {
      headers: { cookie: buyerCookie },
    }),
  );
  assert.equal(buyerToBuyer.status, 403);

  const selfMsg = await messagesRoute.GET(
    new Request("http://localhost/api/messages?peerId=f-demo", {
      headers: { cookie: farmerCookie },
    }),
  );
  assert.equal(selfMsg.status, 403);

  // 5. Buyer generates live local Gemma translation preview (Banglish -> Bangla)
  const previewRes = await previewRoute.POST(
    new Request("http://localhost/api/messages/preview", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: buyerCookie },
      body: JSON.stringify({
        peerId: "f-demo",
        originalText: "Aj 30 kg begun, Saturday delivery, 35 tk/kg.",
        targetLanguage: "bn",
      }),
    }),
  );
  assert.equal(previewRes.status, 200);
  const previewJson = await previewRes.json();
  assert.equal(previewJson.ok, true);
  assert.equal(previewJson.data.provider, "ollama");
  assert.equal(previewJson.data.needsReview, true);
  assert.match(previewJson.data.translatedText, /[\u0980-\u09FF]/);

  // 6. Sending without reviewed=true is rejected (400)
  const unreviewedRes = await messagesRoute.POST(
    new Request("http://localhost/api/messages", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: buyerCookie },
      body: JSON.stringify({
        peerId: "f-demo",
        originalText: previewJson.data.originalText,
        originalLanguage: previewJson.data.originalLanguage,
        translatedText: previewJson.data.translatedText,
        translatedLanguage: previewJson.data.translatedLanguage,
        provider: previewJson.data.provider,
        reviewed: false,
      }),
    }),
  );
  assert.equal(unreviewedRes.status, 400);

  // 7. Buyer confirms and sends reviewed message; farmer sees it in thread
  const sendRes = await messagesRoute.POST(
    new Request("http://localhost/api/messages", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: buyerCookie },
      body: JSON.stringify({
        peerId: "f-demo",
        originalText: previewJson.data.originalText,
        originalLanguage: previewJson.data.originalLanguage,
        translatedText: previewJson.data.translatedText,
        translatedLanguage: previewJson.data.translatedLanguage,
        provider: previewJson.data.provider,
        reviewed: true,
      }),
    }),
  );
  assert.equal(sendRes.status, 201);
  const sentJson = await sendRes.json();
  assert.equal(sentJson.ok, true);

  const farmerReadsBuyerRes = await messagesRoute.GET(
    new Request("http://localhost/api/messages?peerId=b-demo", {
      headers: { cookie: farmerCookie },
    }),
  );
  assert.equal(farmerReadsBuyerRes.status, 200);
  const farmerThread = await farmerReadsBuyerRes.json();
  assert.ok(farmerThread.data.some((m: { id: string }) => m.id === sentJson.data.id));

  // 8. Transcribe route honestly rejects cloud audio when AI_MODE=local (503)
  const form = new FormData();
  form.append("audio", new Blob([new Uint8Array([1, 2, 3, 4])], { type: "audio/webm" }), "test.webm");
  form.append("peerId", "b-export");
  form.append("targetLanguage", "en");
  const transcribeLocalRes = await transcribeRoute.POST(
    new Request("http://localhost/api/messages/transcribe", {
      method: "POST",
      headers: { cookie: farmerCookie },
      body: form,
    }),
  );
  assert.equal(transcribeLocalRes.status, 503);
  const transcribeJson = await transcribeLocalRes.json();
  assert.equal(transcribeJson.error.code, "LOCAL_MODE_NO_CLOUD_AUDIO");
});
