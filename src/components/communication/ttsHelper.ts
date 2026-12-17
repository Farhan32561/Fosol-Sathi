"use client";

import type { UiLocale } from "@/lib/contracts";

export interface BengaliVoiceState {
  supported: boolean;
  bengaliVoiceAvailable: boolean;
  voiceName: string | null;
  voiceLang: string | null;
  checked: boolean;
}

/**
 * Finds an actual Bengali speech synthesis voice (preferring bn-BD, then any bn-*).
 * Never silently falls back to an English voice.
 */
export function findBengaliVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }

  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) {
    return null;
  }

  const exactBd = voices.find((v) => v.lang.toLowerCase() === "bn-bd");
  if (exactBd) return exactBd;

  const anyBn = voices.find(
    (v) =>
      v.lang.toLowerCase().startsWith("bn") ||
      v.name.toLowerCase().includes("bengali") ||
      v.name.toLowerCase().includes("bangla"),
  );
  return anyBn ?? null;
}

export function getBengaliVoiceState(): BengaliVoiceState {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return {
      supported: false,
      bengaliVoiceAvailable: false,
      voiceName: null,
      voiceLang: null,
      checked: true,
    };
  }

  const voice = findBengaliVoice();
  return {
    supported: true,
    bengaliVoiceAvailable: Boolean(voice),
    voiceName: voice?.name ?? null,
    voiceLang: voice?.lang ?? null,
    checked: true,
  };
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakBengaliText(
  text: string,
  callbacks: {
    locale?: UiLocale;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (reason: string) => void;
  } = {},
): boolean {
  const isEn = callbacks.locale === "en";

  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    callbacks.onError?.(
      isEn
        ? "Bengali voice read-aloud is not supported in this browser."
        : "এই ব্রাউজারে বাংলা ভয়েস রিড-আউট সমর্থিত নয়।",
    );
    return false;
  }

  const voice = findBengaliVoice();
  if (!voice) {
    callbacks.onError?.(
      isEn
        ? "No Bengali voice (bn-BD/bn) is installed on this device or browser. You can read the translated text instead."
        : "এই ডিভাইস বা ব্রাউজারে বাংলা কণ্ঠস্বর (bn-BD/bn) পাওয়া যায়নি। আপনি বাংলা অনুবাদটি পড়ে দেখতে পারেন।",
    );
    return false;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang || "bn-BD";
  utterance.rate = 0.95;

  utterance.onstart = () => callbacks.onStart?.();
  utterance.onend = () => callbacks.onEnd?.();
  utterance.onerror = () => {
    callbacks.onError?.(
      isEn
        ? "Could not play Bengali audio (may be unavailable offline or due to system voice limits)."
        : "বাংলা ভয়েস চালু করা যায়নি (অফলাইন বা সিস্টেম ভয়েস সীমাবদ্ধতার কারণে হতে পারে)।",
    );
  };

  window.speechSynthesis.speak(utterance);
  return true;
}
