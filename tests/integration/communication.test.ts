import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import type { AsyncDatabaseAdapter, Session } from "../../src/lib/contracts.ts";
import { ensureMessagesTable } from "../../src/server/communication/schema.ts";
import {
  ensureDemoMessagesSeeded,
  findAuthorizedPeer,
  insertMessage,
  listConversationMessages,
} from "../../src/server/communication/repository.ts";
import {
  checkNumericPreservation,
  detectLanguageHeuristic,
  generateTranslationPreview,
} from "../../src/server/communication/translator.ts";

function createTestDb(): AsyncDatabaseAdapter {
  const raw = new DatabaseSync(":memory:");
  raw.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      buyer_type TEXT,
      area TEXT
    );
    INSERT INTO users (id, name, role, buyer_type, area) VALUES
      ('f-demo', 'রহিম উদ্দিন', 'farmer', NULL, 'বগুড়া'),
      ('f-other', 'জামাল মিয়া', 'farmer', NULL, 'রাজশাহী'),
      ('b-demo', 'করিম ট্রেডার্স', 'buyer', 'wholesaler', 'কারওয়ান বাজার'),
      ('b-export', 'Global Fresh', 'buyer', 'international', 'Dhaka');
  `);

  const adapter: AsyncDatabaseAdapter = {
    provider: "sqlite",
    exec: async (sql: string) => {
      raw.exec(sql);
    },
    prepare: (sql: string) => {
      const stmt = raw.prepare(sql);
      return {
        get: async <T = Record<string, unknown>>(...params: unknown[]) =>
          stmt.get(...(params as never[])) as T | undefined,
        all: async <T = Record<string, unknown>>(...params: unknown[]) =>
          stmt.all(...(params as never[])) as T[],
        run: async (...params: unknown[]) => {
          const res = stmt.run(...(params as never[]));
          return {
            changes: Number(res.changes),
            lastInsertRowid: res.lastInsertRowid,
          };
        },
      };
    },
    transaction: async <T>(fn: () => Promise<T>): Promise<T> => {
      raw.exec("BEGIN IMMEDIATE");
      try {
        const res = await fn();
        raw.exec("COMMIT");
        return res;
      } catch (err) {
        raw.exec("ROLLBACK");
        throw err;
      }
    },
  };
  return adapter;
}

test("communication schema & participant isolation work correctly", async () => {
  const db = createTestDb();
  await ensureMessagesTable(db);
  await ensureDemoMessagesSeeded(db);

  const farmer: Session = { userId: "f-demo", role: "farmer", name: "রহিম উদ্দিন" };
  const otherFarmer: Session = { userId: "f-other", role: "farmer", name: "জামাল মিয়া" };
  const buyer: Session = {
    userId: "b-demo",
    role: "buyer",
    name: "করিম ট্রেডার্স",
    buyerType: "wholesaler",
  };

  // Farmer can talk to buyer, NOT to another farmer or self
  assert.ok(await findAuthorizedPeer(db, farmer, "b-demo"));
  assert.equal(await findAuthorizedPeer(db, farmer, "f-other"), null);
  assert.equal(await findAuthorizedPeer(db, farmer, "f-demo"), null);

  // Seeded messages exist for f-demo <-> b-export and f-demo <-> b-demo
  const seeded = await listConversationMessages(db, farmer.userId, "b-export");
  assert.equal(seeded.length, 2);

  // Other farmer cannot see f-demo's messages with b-export
  const otherThread = await listConversationMessages(db, otherFarmer.userId, "b-export");
  assert.equal(otherThread.length, 0);

  // Inserting a new reviewed message persists chronologically
  const inserted = await insertMessage(db, {
    senderId: buyer.userId,
    recipientId: farmer.userId,
    originalText: "Aj 30 kg begun, Saturday delivery, 35 tk/kg.",
    originalLanguage: "mixed",
    translatedText: "আজ ৩০ কেজি বেগুন, শনিবার ডেলিভারি, প্রতি কেজি ৩৫ টাকা।",
    translatedLanguage: "bn",
    provider: "gemini",
    reviewed: true,
  });

  const thread = await listConversationMessages(db, farmer.userId, buyer.userId);
  assert.equal(thread.length, 2);
  assert.equal(thread[1].id, inserted.id);
  assert.equal(thread[1].reviewed, true);
});

test("language heuristics & numeric preservation guardrails detect mismatches", () => {
  assert.equal(
    detectLanguageHeuristic("Bhai, kal 100 kg tomato lagbe. 45 taka/kg dite parbo."),
    "banglish",
  );
  assert.equal(
    detectLanguageHeuristic("I need 100 kg of tomatoes tomorrow at BDT 45 per kg."),
    "en",
  );
  assert.equal(
    detectLanguageHeuristic("আমি ২৫ কেজি দিতে পারব না, ১৫ কেজি পারব।"),
    "bn",
  );

  // Preserved Bengali digits pass
  assert.equal(
    checkNumericPreservation(
      "I need 100 kg of tomatoes tomorrow at BDT 45 per kg.",
      "আগামীকাল আমার ১০০ কেজি টমেটো লাগবে, প্রতি কেজি ৪৫ টাকা।",
    ),
    undefined,
  );

  // Altered/missing number triggers Bangla warning
  const warning = checkNumericPreservation(
    "আমি ২৫ কেজি দিতে পারব না, ১৫ কেজি পারব।",
    "I cannot supply 25 kg, I can supply 10 kg.",
  );
  assert.ok(warning && warning.includes("15"));
});

test("translation preview passthrough, local isolation, and Vercel safety", async () => {
  // Bangla -> Bangla passthrough without calling external providers
  const passthrough = await generateTranslationPreview(
    "আমি ৬০ কেজি টমেটো দিতে পারব।",
    "bn",
    {
      geminiFn: async () => {
        throw new Error("Should not call Gemini for bn->bn");
      },
      ollamaFn: async () => {
        throw new Error("Should not call Ollama for bn->bn");
      },
    },
  );
  assert.equal(passthrough.provider, "none");
  assert.equal(passthrough.translatedText, "আমি ৬০ কেজি টমেটো দিতে পারব।");

  // Explicit local mode skips Gemini completely and uses Ollama
  let geminiCalled = false;
  const localRes = await generateTranslationPreview(
    "I need 100 kg of tomatoes tomorrow at BDT 45 per kg.",
    "bn",
    {
      mode: "local",
      geminiFn: async () => {
        geminiCalled = true;
        throw new Error("Must not call Gemini in local mode");
      },
      ollamaFn: async () => ({
        originalLanguage: "en",
        translatedText: "আগামীকাল আমার ১০০ কেজি টমেটো লাগবে, প্রতি কেজি ৪৫ টাকা।",
        translatedLanguage: "bn",
      }),
    },
  );
  assert.equal(geminiCalled, false);
  assert.equal(localRes.provider, "ollama");
  assert.equal(localRes.warningBn, undefined);

  // Vercel environment NEVER calls localhost Ollama even when Gemini fails
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    let ollamaCalledOnVercel = false;
    await assert.rejects(
      () =>
        generateTranslationPreview(
          "I need 100 kg of tomatoes.",
          "bn",
          {
            mode: "auto",
            geminiFn: async () => {
              throw new Error("CLOUD_FAIL");
            },
            ollamaFn: async () => {
              ollamaCalledOnVercel = true;
              throw new Error("Must not call Ollama on Vercel");
            },
          },
        ),
      /TRANSLATION_UNAVAILABLE/,
    );
    assert.equal(ollamaCalledOnVercel, false);
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});
