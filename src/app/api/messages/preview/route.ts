import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/core/db";
import { getSession } from "@/server/core/auth";
import { findAuthorizedPeer } from "@/server/communication/repository";
import { generateTranslationPreview } from "@/server/communication/translator";

export const runtime = "nodejs";

const PreviewSchema = z.object({
  peerId: z.string().min(1).max(100),
  originalText: z.string().trim().min(1).max(1000),
  targetLanguage: z.enum(["bn", "en"]),
});

// Simple per-user sliding window rate limiter (30 previews / minute)
const rateBuckets = new Map<string, number[]>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (rateBuckets.get(userId) ?? []).filter((t) => t > windowStart);
  if (recent.length >= 30) {
    rateBuckets.set(userId, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(userId, recent);
  return false;
}

export async function POST(request: Request) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "UNAUTHORIZED", message: "অনুবাদ ব্যবহার করতে আগে লগইন করুন।" },
        },
        { status: 401 },
      );
    }

    if (isRateLimited(session.userId)) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "RATE_LIMITED",
            message: "অনেক বেশি অনুরোধ পাঠানো হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",
          },
        },
        { status: 429 },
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

    const parsed = PreviewSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "অনুগ্রহ করে বার্তা এবং লক্ষ্য ভাষা সঠিকভাবে দিন।",
            details: parsed.error.flatten(),
          },
        },
        { status: 400 },
      );
    }

    const db = await getDb();
    const peer = await findAuthorizedPeer(db, session, parsed.data.peerId);
    if (!peer) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "FORBIDDEN",
            message: "এই প্রাপকের জন্য অনুবাদ তৈরি করার অনুমতি নেই।",
          },
        },
        { status: 403 },
      );
    }

    try {
      const preview = await generateTranslationPreview(
        parsed.data.originalText,
        parsed.data.targetLanguage,
      );
      return NextResponse.json({ ok: true, data: preview });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "TRANSLATION_UNAVAILABLE",
            message:
              msg.includes("GEMINI_NOT_CONFIGURED")
                ? "অনুবাদ সেবা এখন প্রস্তুত নয় (Gemini API কী বা স্থানীয় Ollama চালু নেই)। আপনি চাইলে নিজে অনুবাদ লিখে পাঠাতে পারেন।"
                : "এই মুহূর্তে স্বয়ংক্রিয় অনুবাদ করা যায়নি। নেটওয়ার্ক বা স্থানীয় মডেল যাচাই করুন অথবা নিজে লিখে পাঠান।",
          },
        },
        { status: 503 },
      );
    }
  } catch (err) {
    console.error("[POST /api/messages/preview]", err);
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "অনুবাদ তৈরি করতে সমস্যা হয়েছে।",
        },
      },
      { status: 500 },
    );
  }
}
