import { randomUUID } from "crypto";
import type {
  AsyncDatabaseAdapter,
  MessageItem,
  MessageLanguage,
  PublicProfile,
  Session,
  TargetLanguage,
  TranslationProvider,
} from "@/lib/contracts";
import { ensureMessagesTable } from "./schema.ts";

interface MessageRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  original_text: string;
  original_language: MessageLanguage;
  translated_text: string;
  translated_language: TargetLanguage;
  provider: TranslationProvider;
  reviewed: number;
  created_at: string;
}

interface UserRow {
  id: string;
  name: string;
  role: "farmer" | "buyer";
  buyer_type?: string | null;
  area?: string | null;
}

function mapMessageRow(row: MessageRow): MessageItem {
  return {
    id: row.id,
    senderId: row.sender_id,
    recipientId: row.recipient_id,
    originalText: row.original_text,
    originalLanguage: row.original_language,
    translatedText: row.translated_text,
    translatedLanguage: row.translated_language,
    provider: row.provider,
    reviewed: Boolean(row.reviewed),
    createdAt: row.created_at,
  };
}

/**
 * Checks whether a peer exists and is an allowed opposite-role communication partner
 * (farmer <-> buyer). Prevents self-messaging or cross-private thread peeking.
 */
export async function findAuthorizedPeer(
  db: AsyncDatabaseAdapter,
  session: Session,
  peerId: string,
): Promise<PublicProfile | null> {
  if (!peerId || peerId === session.userId) {
    return null;
  }

  const peer = await db
    .prepare(
      `SELECT id, name, role, buyer_type, area FROM users WHERE id = ?`,
    )
    .get<UserRow>(peerId);

  if (!peer) {
    return null;
  }

  // Only allow farmer <-> buyer direct threads
  if (peer.role === session.role) {
    return null;
  }

  return {
    id: peer.id,
    name: peer.name,
    role: peer.role,
    buyerType: peer.buyer_type ?? undefined,
    area: peer.area ?? undefined,
  };
}

export async function listAuthorizedPeers(
  db: AsyncDatabaseAdapter,
  session: Session,
): Promise<PublicProfile[]> {
  const targetRole = session.role === "farmer" ? "buyer" : "farmer";
  const rows = await db
    .prepare(
      `SELECT id, name, role, buyer_type, area FROM users WHERE role = ? ORDER BY name ASC`,
    )
    .all<UserRow>(targetRole);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    role: row.role,
    buyerType: row.buyer_type ?? undefined,
    area: row.area ?? undefined,
  }));
}

export async function listConversationMessages(
  db: AsyncDatabaseAdapter,
  userId: string,
  peerId: string,
): Promise<MessageItem[]> {
  await ensureMessagesTable(db);
  const rows = await db
    .prepare(
      `SELECT id, sender_id, recipient_id, original_text, original_language,
              translated_text, translated_language, provider, reviewed, created_at
       FROM messages
       WHERE (sender_id = ? AND recipient_id = ?)
          OR (sender_id = ? AND recipient_id = ?)
       ORDER BY created_at ASC, id ASC`,
    )
    .all<MessageRow>(userId, peerId, peerId, userId);

  return rows.map(mapMessageRow);
}

export interface CreateMessageParams {
  senderId: string;
  recipientId: string;
  originalText: string;
  originalLanguage: MessageLanguage;
  translatedText: string;
  translatedLanguage: TargetLanguage;
  provider: TranslationProvider;
  reviewed: boolean;
  createdAt?: string;
}

export async function insertMessage(
  db: AsyncDatabaseAdapter,
  params: CreateMessageParams,
): Promise<MessageItem> {
  await ensureMessagesTable(db);
  const id = `msg-${randomUUID().slice(0, 12)}`;
  const createdAt = params.createdAt ?? new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO messages (
        id, sender_id, recipient_id, original_text, original_language,
        translated_text, translated_language, provider, reviewed, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      params.senderId,
      params.recipientId,
      params.originalText,
      params.originalLanguage,
      params.translatedText,
      params.translatedLanguage,
      params.provider,
      params.reviewed ? 1 : 0,
      createdAt,
    );

  return {
    id,
    senderId: params.senderId,
    recipientId: params.recipientId,
    originalText: params.originalText,
    originalLanguage: params.originalLanguage,
    translatedText: params.translatedText,
    translatedLanguage: params.translatedLanguage,
    provider: params.provider,
    reviewed: params.reviewed,
    createdAt,
  };
}

/**
 * Seeds 3 realistic synthetic demo messages between demo farmer and export/wholesaler buyers
 * ONLY when messages table is empty and users exist (idempotent).
 */
export async function ensureDemoMessagesSeeded(db: AsyncDatabaseAdapter): Promise<void> {
  await ensureMessagesTable(db);
  const countRow = await db
    .prepare(`SELECT COUNT(*) as count FROM messages`)
    .get<{ count: number | string | bigint }>();

  if (countRow && Number(countRow.count) > 0) {
    return;
  }

  const usersExist = await db
    .prepare(`SELECT COUNT(*) as count FROM users WHERE id IN ('f-demo', 'b-demo', 'b-export')`)
    .get<{ count: number | string | bigint }>();

  if (!usersExist || Number(usersExist.count) < 3) {
    return;
  }

  const now = Date.now();
  const samples: CreateMessageParams[] = [
    {
      senderId: "b-export",
      recipientId: "f-demo",
      originalText: "I need 100 kg of tomatoes tomorrow at BDT 45 per kg.",
      originalLanguage: "en",
      translatedText: "আগামীকাল আমার ১০০ কেজি টমেটো লাগবে, প্রতি কেজি ৪৫ টাকা দরে।",
      translatedLanguage: "bn",
      provider: "gemini",
      reviewed: true,
      createdAt: new Date(now - 35 * 60_000).toISOString(),
    },
    {
      senderId: "f-demo",
      recipientId: "b-export",
      originalText: "আমি ৬০ কেজি ভালো টমেটো আগামীকাল সকালে দিতে পারব, প্রতি কেজি ৪৫ টাকা।",
      originalLanguage: "bn",
      translatedText: "I can supply 60 kg of good tomatoes tomorrow morning at BDT 45 per kg.",
      translatedLanguage: "en",
      provider: "gemini",
      reviewed: true,
      createdAt: new Date(now - 20 * 60_000).toISOString(),
    },
    {
      senderId: "b-demo",
      recipientId: "f-demo",
      originalText: "Bhai, kal 100 kg tomato lagbe. 45 taka/kg dite parbo.",
      originalLanguage: "banglish",
      translatedText: "ভাই, কাল ১০০ কেজি টমেটো লাগবে। প্রতি কেজি ৪৫ টাকা দিতে পারব।",
      translatedLanguage: "bn",
      provider: "gemini",
      reviewed: true,
      createdAt: new Date(now - 10 * 60_000).toISOString(),
    },
  ];

  for (const sample of samples) {
    await insertMessage(db, sample);
  }
}
