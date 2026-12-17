import type { AsyncDatabaseAdapter } from "@/lib/contracts";

/**
 * Idempotent schema initializer for Antigravity-owned communication tables.
 * Compatible with both SQLite and PostgreSQL. Never alters core tables owned by Codex.
 */
export async function ensureMessagesTable(db: AsyncDatabaseAdapter): Promise<void> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL,
      recipient_id TEXT NOT NULL,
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
  `);
}
