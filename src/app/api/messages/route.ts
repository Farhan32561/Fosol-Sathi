import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/core/db";
import { getSession } from "@/server/core/auth";
import {
  ensureDemoMessagesSeeded,
  findAuthorizedPeer,
  insertMessage,
  listAuthorizedPeers,
  listConversationMessages,
} from "@/server/communication/repository";

export const runtime = "nodejs";

const SendMessageSchema = z.object({
  peerId: z.string().min(1).max(100),
  originalText: z.string().trim().min(1).max(1000),
  originalLanguage: z.enum(["bn", "en", "banglish", "mixed"]),
  translatedText: z.string().trim().min(1).max(1500),
  translatedLanguage: z.enum(["bn", "en"]),
  provider: z.enum(["gemini", "ollama", "none"]),
  reviewed: z.literal(true),
});

export async function GET(request: Request) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "UNAUTHORIZED", message: "বার্তা দেখতে আগে লগইন করুন।" },
        },
        { status: 401 },
      );
    }

    const db = await getDb();
    await ensureDemoMessagesSeeded(db);

    const url = new URL(request.url);
    const peerId = url.searchParams.get("peerId")?.trim();

    if (!peerId) {
      // If no peerId supplied, return empty list along with authorized peers metadata
      const peers = await listAuthorizedPeers(db, session);
      return NextResponse.json({
        ok: true,
        data: [],
        peers,
      });
    }

    const peer = await findAuthorizedPeer(db, session, peerId);
    if (!peer) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "FORBIDDEN",
            message: "এই ব্যবহারকারীর সাথে কথোপকথনের অনুমতি নেই।",
          },
        },
        { status: 403 },
      );
    }

    const messages = await listConversationMessages(db, session.userId, peer.id);
    return NextResponse.json({
      ok: true,
      data: messages,
    });
  } catch (err) {
    console.error("[GET /api/messages]", err);
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "বার্তা লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।",
        },
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "UNAUTHORIZED", message: "বার্তা পাঠাতে আগে লগইন করুন।" },
        },
        { status: 401 },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "INVALID_JSON", message: "সঠিক তথ্য পাঠানো হয়নি।" },
        },
        { status: 400 },
      );
    }

    const parsed = SendMessageSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "বার্তা পাঠানোর আগে অনুবাদ যাচাই ও সম্পূর্ণ করুন।",
            details: parsed.error.flatten(),
          },
        },
        { status: 400 },
      );
    }

    const db = await getDb();
    await ensureDemoMessagesSeeded(db);

    const peer = await findAuthorizedPeer(db, session, parsed.data.peerId);
    if (!peer) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "FORBIDDEN",
            message: "এই প্রাপকের কাছে বার্তা পাঠানোর অনুমতি নেই।",
          },
        },
        { status: 403 },
      );
    }

    const message = await insertMessage(db, {
      senderId: session.userId,
      recipientId: peer.id,
      originalText: parsed.data.originalText,
      originalLanguage: parsed.data.originalLanguage,
      translatedText: parsed.data.translatedText,
      translatedLanguage: parsed.data.translatedLanguage,
      provider: parsed.data.provider,
      reviewed: true,
    });

    return NextResponse.json({ ok: true, data: message }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/messages]", err);
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "বার্তা সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
        },
      },
      { status: 500 },
    );
  }
}
