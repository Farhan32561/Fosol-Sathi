import { NextResponse } from "next/server";
import { getDb } from "@/server/core/db";
import { getSession } from "@/server/core/auth";
import { findAuthorizedPeer } from "@/server/communication/repository";
import {
  MAX_AUDIO_BYTES,
  transcribeAndTranslateAudio,
} from "@/server/communication/transcriber";
import type { TargetLanguage } from "@/lib/contracts";

export const runtime = "nodejs";

const rateBuckets = new Map<string, number[]>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (rateBuckets.get(userId) ?? []).filter((t) => t > windowStart);
  if (recent.length >= 12) {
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
          error: { code: "UNAUTHORIZED", message: "ভয়েস বার্তা ব্যবহার করতে আগে লগইন করুন।" },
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
            message: "অনেক বেশি ভয়েস অনুরোধ পাঠানো হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।",
          },
        },
        { status: 429 },
      );
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "INVALID_MULTIPART", message: "অডিও ডেটা সঠিকভাবে পাওয়া যায়নি।" },
        },
        { status: 400 },
      );
    }

    const audioFile = formData.get("audio");
    const peerId = String(formData.get("peerId") ?? "").trim();
    const rawTarget = String(formData.get("targetLanguage") ?? "bn").trim();

    if (!(audioFile instanceof Blob)) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "MISSING_AUDIO", message: "কোনো অডিও ফাইল পাওয়া যায়নি।" },
        },
        { status: 400 },
      );
    }

    if (rawTarget !== "bn" && rawTarget !== "en") {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "INVALID_TARGET_LANG", message: "সঠিক লক্ষ্য ভাষা (bn বা en) নির্বাচন করুন।" },
        },
        { status: 400 },
      );
    }

    if (audioFile.size === 0 || audioFile.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "INVALID_AUDIO_SIZE",
            message: "অডিও ফাইল খালি বা ৫ মেগাবাইটের বেশি হতে পারবে না।",
          },
        },
        { status: 400 },
      );
    }

    const db = await getDb();
    const peer = await findAuthorizedPeer(db, session, peerId);
    if (!peer) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "FORBIDDEN",
            message: "এই প্রাপকের জন্য ভয়েস রূপান্তরের অনুমতি নেই।",
          },
        },
        { status: 403 },
      );
    }

    const buffer = Buffer.from(await audioFile.arrayBuffer());
    const mimeType = audioFile.type || "audio/webm";

    try {
      const preview = await transcribeAndTranslateAudio(
        buffer,
        mimeType,
        rawTarget as TargetLanguage,
      );
      return NextResponse.json({ ok: true, data: preview });
    } catch (err) {
      const code = err instanceof Error ? err.message : "TRANSCRIBE_FAILED";
      if (code === "UNSUPPORTED_AUDIO_TYPE") {
        return NextResponse.json(
          {
            ok: false,
            error: {
              code,
              message: "এই অডিও ফরম্যাট সমর্থিত নয়। অনুগ্রহ করে আবার রেকর্ড করুন অথবা লিখে পাঠান।",
            },
          },
          { status: 400 },
        );
      }
      if (code === "LOCAL_MODE_NO_CLOUD_AUDIO") {
        return NextResponse.json(
          {
            ok: false,
            error: {
              code,
              message:
                "লোকাল অফলাইন মোডে ভয়েস রূপান্তর চালু নেই। অনুগ্রহ করে লিখে বার্তা পাঠান অথবা অনলাইন মোডে যান।",
            },
          },
          { status: 503 },
        );
      }
      if (code === "GEMINI_NOT_CONFIGURED") {
        return NextResponse.json(
          {
            ok: false,
            error: {
              code,
              message:
                "ভয়েস রূপান্তরের জন্য Gemini API কী সেট করা নেই। আপনি লিখে বার্তা পাঠাতে পারবেন।",
            },
          },
          { status: 503 },
        );
      }
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "TRANSCRIBE_UNAVAILABLE",
            message:
              "এই মুহূর্তে ভয়েস থেকে লেখা তৈরি করা যায়নি (ইন্টারনেট বা এপিআই সংযোগ নেই)। অনুগ্রহ করে লিখে পাঠান।",
          },
        },
        { status: 503 },
      );
    }
  } catch (err) {
    console.error("[POST /api/messages/transcribe]", err);
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "অডিও প্রক্রিয়াকরণে সমস্যা হয়েছে।",
        },
      },
      { status: 500 },
    );
  }
}
