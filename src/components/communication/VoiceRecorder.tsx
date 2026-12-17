"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, AlertCircle, Loader2 } from "lucide-react";
import type { ApiResponse, MessagePreview, TargetLanguage, UiLocale } from "@/lib/contracts";
import { useLocale } from "@/lib/client/i18n";

const MAX_RECORD_SECONDS = 20;
const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

interface VoiceRecorderProps {
  peerId: string;
  targetLanguage: TargetLanguage;
  disabled?: boolean;
  onTranscribed: (preview: MessagePreview) => void;
}

const COPY: Record<
  UiLocale,
  {
    emptyAudio: string;
    tooLarge: string;
    transcribingStatus: string;
    transcribeFailed: string;
    transcribedReview: string;
    offlineError: string;
    needConsent: string;
    micUnsupported: string;
    micDenied: string;
    consentLabel: string;
    converting: string;
    speakBtn: string;
    stopBtn: (sec: number, max: number) => string;
  }
> = {
  bn: {
    emptyAudio: "কোনো শব্দ রেকর্ড হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
    tooLarge: "অডিও ৫ মেগাবাইটের বেশি হয়েছে। অনুগ্রহ করে ২০ সেকেন্ডের মধ্যে বলুন।",
    transcribingStatus: "অডিও থেকে লেখা ও অনুবাদ তৈরি হচ্ছে...",
    transcribeFailed: "ভয়েস রূপান্তর করা যায়নি। অনুগ্রহ করে লিখে পাঠান।",
    transcribedReview: "অডিও রূপান্তর হয়েছে। পাঠানোর আগে নিচে লেখা ও অনুবাদ যাচাই করুন।",
    offlineError:
      "অডিও সার্ভারে পাঠানো যায়নি (অফলাইন থাকতে পারেন)। অডিওটি পাঠানো হয়নি — অনুগ্রহ করে লিখে খসড়া রাখুন।",
    needConsent: "রেকর্ড করার আগে ভয়েস অনুবাদের অনুমতি (চেকবক্স) নিশ্চিত করুন।",
    micUnsupported: "এই ব্রাউজারে মাইক্রোফোন রেকর্ডিং সমর্থিত নয়। আপনি লিখে বার্তা পাঠাতে পারেন।",
    micDenied: "মাইক্রোফোন চালু করা যায়নি বা অনুমতি দেওয়া হয়নি। অনুগ্রহ করে লিখে বার্তা পাঠান।",
    consentLabel:
      "ভয়েস রেকর্ডিং শুধুমাত্র লেখা ও অনুবাদ তৈরির জন্য পাঠানো হবে (সংরক্ষণ করা হবে না, সর্বোচ্চ ২০ সেকেন্ড)।",
    converting: "রূপান্তর হচ্ছে...",
    speakBtn: "বাংলায় বলুন (ভয়েস)",
    stopBtn: (sec, max) => `থামান (${sec}/${max} সে.)`,
  },
  en: {
    emptyAudio: "No audio was captured. Please try recording again.",
    tooLarge: "Audio exceeds 5 MB. Please keep recordings within 20 seconds.",
    transcribingStatus: "Transcribing and translating audio...",
    transcribeFailed: "Could not transcribe voice. Please type your message instead.",
    transcribedReview: "Audio transcribed. Please review the text and translation below before sending.",
    offlineError:
      "Could not send audio to server (you may be offline). Audio was not sent — please type your message.",
    needConsent: "Please check the voice translation consent box before recording.",
    micUnsupported: "Microphone recording is not supported in this browser. You can type your message instead.",
    micDenied: "Microphone could not be started or permission was denied. Please type your message.",
    consentLabel:
      "Voice recording is sent only for transcription and translation (not stored on server, max 20 seconds).",
    converting: "Transcribing...",
    speakBtn: "Speak Bengali (Voice)",
    stopBtn: (sec, max) => `Stop (${sec}/${max}s)`,
  },
};

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return "";
}

export function VoiceRecorder({
  peerId,
  targetLanguage,
  disabled,
  onTranscribed,
}: VoiceRecorderProps) {
  const { locale } = useLocale();
  const c = COPY[locale];

  const [consentGiven, setConsentGiven] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function cleanupStream() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recorderRef.current = null;
  }

  async function uploadAudioBlob(blob: Blob, mimeType: string) {
    if (blob.size === 0) {
      setErrorMsg(c.emptyAudio);
      return;
    }
    if (blob.size > MAX_AUDIO_BYTES) {
      setErrorMsg(c.tooLarge);
      return;
    }

    setIsUploading(true);
    setErrorMsg(null);
    setStatusNote(c.transcribingStatus);

    try {
      const formData = new FormData();
      const ext = mimeType.includes("ogg")
        ? "ogg"
        : mimeType.includes("mp4")
          ? "m4a"
          : "webm";
      formData.append("audio", blob, `voice-message.${ext}`);
      formData.append("peerId", peerId);
      formData.append("targetLanguage", targetLanguage);

      const response = await fetch("/api/messages/transcribe", {
        method: "POST",
        body: formData,
      });

      const json = (await response.json()) as ApiResponse<MessagePreview>;
      if (!response.ok || !json.ok) {
        const message =
          locale === "bn" && !json.ok
            ? json.error.message
            : !json.ok && json.error.code === "LOCAL_MODE_NO_CLOUD_AUDIO"
              ? locale === "en"
                ? "Voice transcription is unavailable in offline local mode. Please type your message or switch to online mode."
                : json.error.message
              : c.transcribeFailed;
        setErrorMsg(message);
        setStatusNote(null);
        return;
      }

      setStatusNote(c.transcribedReview);
      onTranscribed(json.data);
    } catch {
      setErrorMsg(c.offlineError);
      setStatusNote(null);
    } finally {
      setIsUploading(false);
    }
  }

  async function startRecording() {
    setErrorMsg(null);
    setStatusNote(null);

    if (!consentGiven) {
      setErrorMsg(c.needConsent);
      return;
    }

    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setErrorMsg(c.micUnsupported);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = pickSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const actualMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: actualMime });
        cleanupStream();
        setIsRecording(false);
        setElapsedSec(0);
        void uploadAudioBlob(blob, actualMime);
      };

      recorder.start();
      setIsRecording(true);
      setElapsedSec(0);

      let seconds = 0;
      timerRef.current = setInterval(() => {
        seconds += 1;
        setElapsedSec(seconds);
        if (seconds >= MAX_RECORD_SECONDS && recorderRef.current?.state === "recording") {
          recorderRef.current.stop();
        }
      }, 1000);
    } catch {
      cleanupStream();
      setErrorMsg(c.micDenied);
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
    }
  }

  return (
    <div className="rounded-2xl border border-[#D8E0D3] bg-[#F5F7EF] p-3.5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[#18271B]">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => {
              setConsentGiven(e.target.checked);
              setErrorMsg(null);
            }}
            disabled={isRecording || isUploading || disabled}
            className="mt-1 h-4 w-4 rounded border-[#526456] accent-[#214C32]"
          />
          <span>{c.consentLabel}</span>
        </label>

        <div className="shrink-0">
          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={disabled || isUploading || !peerId}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#214C32] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#12291D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#214C32] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {c.converting}
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  {c.speakBtn}
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#B42318] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#8E1B12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318] sm:w-auto"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
              {c.stopBtn(elapsedSec, MAX_RECORD_SECONDS)}
            </button>
          )}
        </div>
      </div>

      {statusNote && (
        <p className="mt-2 text-xs font-medium text-[#214C32]" role="status">
          {statusNote}
        </p>
      )}

      {errorMsg && (
        <div
          className="mt-2 flex items-start gap-2 rounded-xl border border-[#B42318]/30 bg-white px-3 py-2 text-xs text-[#B42318]"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
