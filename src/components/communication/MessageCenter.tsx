"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Languages,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  ApiResponse,
  DashboardData,
  MessageItem,
  MessagePreview,
  PublicProfile,
  Session,
  TargetLanguage,
  UiLocale,
} from "@/lib/contracts";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { LanguageToggle } from "@/components/ui/LanguageToggle";
import {
  getBengaliVoiceState,
  speakBengaliText,
  stopSpeaking,
  type BengaliVoiceState,
} from "./ttsHelper";
import { VoiceRecorder } from "./VoiceRecorder";

interface MessageCenterProps {
  initialPeerId?: string;
}

const PROVIDER_LABELS: Record<UiLocale, Record<string, string>> = {
  bn: {
    gemini: "Gemini অনুবাদ",
    ollama: "স্থানীয় Gemma অনুবাদ",
    none: "সরাসরি বার্তা",
  },
  en: {
    gemini: "Gemini translation",
    ollama: "Local Gemma translation",
    none: "Direct message",
  },
};

const MSG_COPY: Record<
  UiLocale,
  {
    loadingCenter: string;
    pageTitle: string;
    loginRequired: string;
    sessionError: string;
    serverUnreachable: string;
    loginBtn: string;
    homeBtn: string;
    dashboardBtn: string;
    subtitleSuffix: string;
    farmerRole: string;
    buyerRole: string;
    voiceActive: (lang: string | null) => string;
    voiceUnavailable: string;
    buyersList: string;
    farmersList: string;
    noPeers: (isFarmer: boolean) => string;
    peerListAria: string;
    selectPeer: string;
    pollingHint: string;
    refreshBtn: string;
    loadingThread: string;
    emptyThread: string;
    threadLoadError: string;
    threadOfflineError: string;
    originalLabel: (lang: string) => string;
    hideOriginal: string;
    showOriginal: string;
    stopSpeakAria: string;
    playSpeakAria: string;
    stopBtn: string;
    listenBtn: string;
    composeLabel: string;
    targetLangLabel: string;
    optBn: string;
    optEn: string;
    composePlaceholder: string;
    noAutoSendNote: string;
    previewing: string;
    previewBtn: string;
    enterMessageFirst: string;
    previewFailed: string;
    manualReviewWarning: string;
    offlinePreviewError: string;
    offlineWarning: string;
    reviewTitle: string;
    originalTextPrefix: string;
    reviewedLabel: string;
    cancelBtn: string;
    sendingBtn: string;
    sendBtn: string;
    emptyTranslationError: string;
    sendFailed: string;
    sendSuccess: string;
    sendNetworkError: string;
  }
> = {
  bn: {
    loadingCenter: "বার্তা কেন্দ্র লোড হচ্ছে...",
    pageTitle: "সরাসরি বার্তা ও অনুবাদ",
    loginRequired: "সরাসরি বার্তা ও অনুবাদ ব্যবহার করতে আগে লগইন করুন।",
    sessionError: "সেশন যাচাই করা যায়নি। অনুগ্রহ করে আবার লগইন করুন।",
    serverUnreachable: "সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।",
    loginBtn: "লগইন করুন",
    homeBtn: "মূল পাতা",
    dashboardBtn: "ড্যাশবোর্ড",
    subtitleSuffix: "মূল ও অনুবাদ পাশাপাশি দেখুন",
    farmerRole: "কৃষক",
    buyerRole: "ক্রেতা",
    voiceActive: (lang) => `বাংলা শোনা চালু (${lang ?? "bn"})`,
    voiceUnavailable: "বাংলা ভয়েস কণ্ঠস্বর অনুপলব্ধ (শুধু লেখা)",
    buyersList: "ক্রেতাদের তালিকা",
    farmersList: "কৃষকদের তালিকা",
    noPeers: (isFarmer) =>
      `কথোপকথনের জন্য এখনো কোনো ${isFarmer ? "ক্রেতা" : "কৃষক"} পাওয়া যায়নি।`,
    peerListAria: "কথোপকথনের তালিকা",
    selectPeer: "একজন প্রাপক নির্বাচন করুন",
    pollingHint: "প্রতি ৪ সেকেন্ডে নতুন বার্তা যাচাই হয়",
    refreshBtn: "রিফ্রেশ",
    loadingThread: "বার্তা লোড হচ্ছে...",
    emptyThread:
      "এই কথোপকথনে এখনো কোনো বার্তা নেই। নিচ থেকে বাংলা, বাংলিশ বা ইংরেজিতে বার্তা পাঠান।",
    threadLoadError: "বার্তা লোড করা যায়নি।",
    threadOfflineError: "বার্তা লোড করতে সমস্যা হয়েছে (অফলাইন বা সার্ভার অনুপলব্ধ)।",
    originalLabel: (lang) => `মূল বার্তা (${lang}): `,
    hideOriginal: "মূল বার্তা লুকান",
    showOriginal: "মূল বার্তা",
    stopSpeakAria: "পড়া থামান",
    playSpeakAria: "বাংলায় শুনুন",
    stopBtn: "থামান",
    listenBtn: "শুনুন",
    composeLabel: "বার্তা লিখুন (বাংলা, Banglish বা English)",
    targetLangLabel: "অনুবাদের ভাষা:",
    optBn: "বাংলা (Bangla)",
    optEn: "ইংরেজি (English)",
    composePlaceholder:
      "উদাহরণ: Bhai, kal 100 kg tomato lagbe. 45 taka/kg dite parbo. অথবা আমি ৬০ কেজি টমেটো দিতে পারব।",
    noAutoSendNote: "স্বয়ংক্রিয়ভাবে পাঠানো হয় না — আগে অনুবাদ দেখে নিশ্চিত করুন।",
    previewing: "অনুবাদ তৈরি হচ্ছে...",
    previewBtn: "অনুবাদ দেখুন (প্রিভিউ)",
    enterMessageFirst: "আগে আপনার বার্তা লিখুন অথবা ভয়েস রেকর্ড করুন।",
    previewFailed: "অনুবাদ তৈরি করা যায়নি।",
    manualReviewWarning:
      "স্বয়ংক্রিয় অনুবাদ এখন পাওয়া যায়নি। নিচে নিজে যাচাই বা অনুবাদ লিখে সরাসরি পাঠাতে পারেন।",
    offlinePreviewError:
      "অনুবাদ সার্ভারে সংযোগ পাওয়া যায়নি। নিচে আপনার লেখা যাচাই করে পাঠাতে পারেন।",
    offlineWarning: "অফলাইন/সংযোগ ত্রুটি: স্বয়ংক্রিয় অনুবাদ ছাড়া মূল লেখা রাখা হয়েছে।",
    reviewTitle: "পাঠানোর আগে অনুবাদ যাচাই ও সম্পাদনা করুন",
    originalTextPrefix: "মূল বার্তা: ",
    reviewedLabel: "অনুবাদিত বার্তা (প্রয়োজনে সংশোধন করুন):",
    cancelBtn: "বাতিল",
    sendingBtn: "পাঠানো হচ্ছে...",
    sendBtn: "নিশ্চিত করে পাঠান",
    emptyTranslationError: "অনুবাদ ঘরটি খালি রাখা যাবে না।",
    sendFailed: "বার্তা পাঠানো যায়নি।",
    sendSuccess: "বার্তা সফলভাবে পাঠানো ও সংরক্ষণ করা হয়েছে।",
    sendNetworkError: "বার্তা সংরক্ষণ করা যায়নি (নেটওয়ার্ক সমস্যা)।",
  },
  en: {
    loadingCenter: "Loading message center...",
    pageTitle: "Direct Messages & Translation",
    loginRequired: "Please log in first to use direct messaging and translation.",
    sessionError: "Could not verify session. Please log in again.",
    serverUnreachable: "Could not connect to the server.",
    loginBtn: "Log in",
    homeBtn: "Home",
    dashboardBtn: "Dashboard",
    subtitleSuffix: "View original and translated messages side-by-side",
    farmerRole: "Farmer",
    buyerRole: "Buyer",
    voiceActive: (lang) => `Bengali audio ready (${lang ?? "bn"})`,
    voiceUnavailable: "Bengali voice unavailable (text only)",
    buyersList: "Buyers",
    farmersList: "Farmers",
    noPeers: (isFarmer) => `No ${isFarmer ? "buyers" : "farmers"} found to message yet.`,
    peerListAria: "Conversation contacts",
    selectPeer: "Select a recipient",
    pollingHint: "Checks for new messages every 4 seconds",
    refreshBtn: "Refresh",
    loadingThread: "Loading messages...",
    emptyThread: "No messages in this conversation yet. Send a message below in Bengali, Banglish, or English.",
    threadLoadError: "Could not load messages.",
    threadOfflineError: "Failed to load messages (offline or server unavailable).",
    originalLabel: (lang) => `Original (${lang}): `,
    hideOriginal: "Hide original",
    showOriginal: "Original message",
    stopSpeakAria: "Stop reading",
    playSpeakAria: "Listen in Bengali",
    stopBtn: "Stop",
    listenBtn: "Listen",
    composeLabel: "Write a message (Bengali, Banglish, or English)",
    targetLangLabel: "Translate to:",
    optBn: "Bengali (বাংলা)",
    optEn: "English",
    composePlaceholder:
      "Example: Bhai, kal 100 kg tomato lagbe. 45 taka/kg dite parbo. Or write in English/Bengali.",
    noAutoSendNote: "Messages are never auto-sent — review the translation before confirming.",
    previewing: "Translating...",
    previewBtn: "Preview Translation",
    enterMessageFirst: "Please write a message or record voice first.",
    previewFailed: "Could not generate translation.",
    manualReviewWarning:
      "Automatic translation is currently unavailable. You can verify or edit the text below before sending.",
    offlinePreviewError:
      "Could not reach translation service. Review your text below to send directly.",
    offlineWarning: "Offline/connection error: original text kept without auto-translation.",
    reviewTitle: "Review & edit translation before sending",
    originalTextPrefix: "Original: ",
    reviewedLabel: "Translated message (edit if needed):",
    cancelBtn: "Cancel",
    sendingBtn: "Sending...",
    sendBtn: "Confirm & Send",
    emptyTranslationError: "Translated message cannot be empty.",
    sendFailed: "Could not send message.",
    sendSuccess: "Message sent and saved.",
    sendNetworkError: "Could not save message (network error).",
  },
};

function formatTime(iso: string, locale: UiLocale): string {
  try {
    return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "bn-BD", {
      timeZone: "Asia/Dhaka",
      hour: "2-digit",
      minute: "2-digit",
      day: "numeric",
      month: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getDefaultTargetLanguage(session: Session | null, peer: PublicProfile | null): TargetLanguage {
  if (!session || !peer) return "bn";
  if (session.role === "farmer" && peer.buyerType === "international") {
    return "en";
  }
  if (session.role === "buyer") {
    return "bn";
  }
  return "bn";
}

export function MessageCenter({ initialPeerId }: MessageCenterProps) {
  const { locale } = useLocale();
  const f = useFmt();
  const c = MSG_COPY[locale];
  const providerLabels = PROVIDER_LABELS[locale];

  const [session, setSession] = useState<Session | null>(null);
  const [peers, setPeers] = useState<PublicProfile[]>([]);
  const [selectedPeerId, setSelectedPeerId] = useState<string>(initialPeerId ?? "");
  const [messages, setMessages] = useState<MessageItem[]>([]);

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [threadError, setThreadError] = useState<string | null>(null);

  const [draftText, setDraftText] = useState("");
  const [targetLanguage, setTargetLanguage] = useState<TargetLanguage>("bn");
  const [preview, setPreview] = useState<MessagePreview | null>(null);
  const [editedTranslation, setEditedTranslation] = useState("");
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [composeError, setComposeError] = useState<string | null>(null);
  const [composeSuccess, setComposeSuccess] = useState<string | null>(null);

  const [expandedOriginals, setExpandedOriginals] = useState<Record<string, boolean>>({});

  const [voiceState, setVoiceState] = useState<BengaliVoiceState>({
    supported: false,
    bengaliVoiceAvailable: false,
    voiceName: null,
    voiceLang: null,
    checked: false,
  });
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const selectedPeer = useMemo(
    () => peers.find((p) => p.id === selectedPeerId) ?? null,
    [peers, selectedPeerId],
  );

  useEffect(() => {
    const refreshVoices = () => setVoiceState(getBengaliVoiceState());
    refreshVoices();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
      const timer = setTimeout(refreshVoices, 600);
      return () => {
        clearTimeout(timer);
        window.speechSynthesis.removeEventListener?.("voiceschanged", refreshVoices);
        stopSpeaking();
      };
    }
    return undefined;
  }, []);

  const loadSessionAndPeers = useCallback(async () => {
    setLoadingInit(true);
    setAuthError(null);

    try {
      const sessionRes = await fetch("/api/auth/session", { cache: "no-store" });
      if (sessionRes.status === 401) {
        setSession(null);
        setAuthError(MSG_COPY[locale].loginRequired);
        return;
      }

      const sessionJson = (await sessionRes.json()) as ApiResponse<Session>;
      if (!sessionRes.ok || !sessionJson.ok) {
        setSession(null);
        setAuthError(MSG_COPY[locale].sessionError);
        return;
      }

      const activeSession = sessionJson.data;
      setSession(activeSession);

      let loadedPeers: PublicProfile[] = [];
      try {
        const msgPeersRes = await fetch("/api/messages", { cache: "no-store" });
        const msgPeersJson = (await msgPeersRes.json()) as ApiResponse<MessageItem[]> & {
          peers?: PublicProfile[];
        };
        if (msgPeersRes.ok && msgPeersJson.ok && Array.isArray(msgPeersJson.peers)) {
          loadedPeers = msgPeersJson.peers;
        }
      } catch {
        // Fallback below
      }

      if (loadedPeers.length === 0) {
        try {
          const dashRes = await fetch("/api/dashboard", { cache: "no-store" });
          const dashJson = (await dashRes.json()) as ApiResponse<DashboardData>;
          if (dashRes.ok && dashJson.ok) {
            loadedPeers =
              activeSession.role === "farmer"
                ? dashJson.data.buyers
                : dashJson.data.farmers ?? [];
          }
        } catch {
          // Handled as empty peer state
        }
      }

      setPeers(loadedPeers);

      setSelectedPeerId((current) => {
        if (initialPeerId && loadedPeers.some((p) => p.id === initialPeerId)) {
          return initialPeerId;
        }
        if (current && loadedPeers.some((p) => p.id === current)) {
          return current;
        }
        return loadedPeers[0]?.id ?? "";
      });
    } catch {
      setAuthError(MSG_COPY[locale].serverUnreachable);
    } finally {
      setLoadingInit(false);
    }
  }, [initialPeerId, locale]);

  useEffect(() => {
    void loadSessionAndPeers();
  }, [loadSessionAndPeers]);

  useEffect(() => {
    if (session && selectedPeer) {
      setTargetLanguage(getDefaultTargetLanguage(session, selectedPeer));
      setPreview(null);
      setEditedTranslation("");
      setComposeError(null);
      setComposeSuccess(null);
    }
  }, [session, selectedPeer]);

  const fetchThread = useCallback(
    async (silent = false) => {
      if (!session || !selectedPeerId) {
        setMessages([]);
        return;
      }
      if (!silent) setLoadingThread(true);
      setThreadError(null);

      try {
        const res = await fetch(
          `/api/messages?peerId=${encodeURIComponent(selectedPeerId)}`,
          { cache: "no-store" },
        );
        const json = (await res.json()) as ApiResponse<MessageItem[]>;
        if (!res.ok || !json.ok) {
          setThreadError(
            locale === "bn" && !json.ok ? json.error.message : MSG_COPY[locale].threadLoadError,
          );
          return;
        }
        setMessages(json.data);
      } catch {
        setThreadError(MSG_COPY[locale].threadOfflineError);
      } finally {
        if (!silent) setLoadingThread(false);
      }
    },
    [session, selectedPeerId, locale],
  );

  useEffect(() => {
    if (!session || !selectedPeerId) return;
    void fetchThread(false);
    const interval = setInterval(() => {
      void fetchThread(true);
    }, 4000);
    return () => clearInterval(interval);
  }, [session, selectedPeerId, fetchThread]);

  async function handleGeneratePreview() {
    if (!selectedPeerId) return;
    const text = draftText.trim();
    if (!text) {
      setComposeError(c.enterMessageFirst);
      return;
    }

    setIsPreviewing(true);
    setComposeError(null);
    setComposeSuccess(null);

    try {
      const res = await fetch("/api/messages/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          peerId: selectedPeerId,
          originalText: text,
          targetLanguage,
        }),
      });
      const json = (await res.json()) as ApiResponse<MessagePreview>;
      if (!res.ok || !json.ok) {
        setComposeError(
          locale === "bn" && !json.ok ? json.error.message : c.previewFailed,
        );
        setPreview({
          originalText: text,
          originalLanguage: /[\u0980-\u09FF]/.test(text) ? "bn" : "en",
          translatedText: text,
          translatedLanguage: targetLanguage,
          provider: "none",
          needsReview: true,
          warningBn: c.manualReviewWarning,
        });
        setEditedTranslation(text);
        return;
      }

      setPreview(json.data);
      setEditedTranslation(json.data.translatedText);
    } catch {
      setComposeError(c.offlinePreviewError);
      setPreview({
        originalText: text,
        originalLanguage: /[\u0980-\u09FF]/.test(text) ? "bn" : "en",
        translatedText: text,
        translatedLanguage: targetLanguage,
        provider: "none",
        needsReview: true,
        warningBn: c.offlineWarning,
      });
      setEditedTranslation(text);
    } finally {
      setIsPreviewing(false);
    }
  }

  async function handleConfirmSend() {
    if (!selectedPeerId || !preview) return;
    const finalTranslation = editedTranslation.trim();
    if (!finalTranslation) {
      setComposeError(c.emptyTranslationError);
      return;
    }

    setIsSending(true);
    setComposeError(null);
    setComposeSuccess(null);

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          peerId: selectedPeerId,
          originalText: preview.originalText,
          originalLanguage: preview.originalLanguage,
          translatedText: finalTranslation,
          translatedLanguage: preview.translatedLanguage,
          provider: preview.provider,
          reviewed: true,
        }),
      });
      const json = (await res.json()) as ApiResponse<MessageItem>;
      if (!res.ok || !json.ok) {
        setComposeError(
          locale === "bn" && !json.ok ? json.error.message : c.sendFailed,
        );
        return;
      }

      setMessages((prev) => [...prev, json.data]);
      setDraftText("");
      setPreview(null);
      setEditedTranslation("");
      setComposeSuccess(c.sendSuccess);
      setTimeout(() => {
        threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    } catch {
      setComposeError(c.sendNetworkError);
    } finally {
      setIsSending(false);
    }
  }

  function handleVoiceTranscribed(transcribedPreview: MessagePreview) {
    setDraftText(transcribedPreview.originalText);
    setPreview(transcribedPreview);
    setEditedTranslation(transcribedPreview.translatedText);
    setComposeError(null);
    setComposeSuccess(null);
  }

  function handleToggleSpeak(msg: MessageItem) {
    setTtsNotice(null);
    if (speakingMessageId === msg.id) {
      stopSpeaking();
      setSpeakingMessageId(null);
      return;
    }

    const textToSpeak =
      msg.translatedLanguage === "bn"
        ? msg.translatedText
        : msg.originalLanguage === "bn"
          ? msg.originalText
          : msg.translatedText;

    const started = speakBengaliText(textToSpeak, {
      locale,
      onStart: () => setSpeakingMessageId(msg.id),
      onEnd: () => setSpeakingMessageId(null),
      onError: (reason) => {
        setSpeakingMessageId(null);
        setTtsNotice(reason);
      },
    });
    if (!started) {
      setSpeakingMessageId(null);
    }
  }

  if (loadingInit) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-[#D8E0D3] bg-white p-10 text-[#526456]">
          <Loader2 className="h-5 w-5 animate-spin text-[#214C32]" aria-hidden="true" />
          <span className="text-base font-medium">{c.loadingCenter}</span>
        </div>
      </div>
    );
  }

  if (!session || authError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="mb-3 flex justify-end">
          <LanguageToggle />
        </div>
        <div className="rounded-2xl border border-[#D8E0D3] bg-white p-6 text-center shadow-xs">
          <MessageSquare className="mx-auto h-10 w-10 text-[#214C32]" aria-hidden="true" />
          <h1 className="mt-3 text-xl font-bold text-[#18271B]">{c.pageTitle}</h1>
          <p className="mt-2 text-sm text-[#526456]">
            {authError || c.loginRequired}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#214C32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#12291D]"
            >
              {c.loginBtn}
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#D8E0D3] bg-[#F5F7EF] px-5 py-2.5 text-sm font-semibold text-[#18271B]"
            >
              {c.homeBtn}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const backHref = session.role === "farmer" ? "/farmer" : "/buyer";

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D8E0D3] bg-white px-4 py-3.5">
        <div className="flex items-center gap-3">
          <Link
            href={backHref}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D8E0D3] bg-[#F5F7EF] px-3.5 py-2 text-sm font-semibold text-[#18271B] hover:bg-[#DCE8D6]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {c.dashboardBtn}
          </Link>
          <div>
            <h1 className="text-lg font-bold text-[#18271B] sm:text-xl">
              {c.pageTitle}
            </h1>
            <p className="text-xs text-[#526456]">
              {session.name} ({session.role === "farmer" ? c.farmerRole : c.buyerRole}) • {c.subtitleSuffix}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              voiceState.bengaliVoiceAvailable
                ? "bg-[#DCE8D6] text-[#214C32]"
                : "bg-[#F5F7EF] text-[#526456]"
            }`}
          >
            {voiceState.bengaliVoiceAvailable ? (
              <>
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                {c.voiceActive(voiceState.voiceLang)}
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                {c.voiceUnavailable}
              </>
            )}
          </span>
          <LanguageToggle />
        </div>
      </header>

      {ttsNotice && (
        <div
          className="mb-4 flex items-start gap-2 rounded-xl border border-[#A66312]/30 bg-[#FFF8EB] px-4 py-3 text-sm text-[#A66312]"
          role="status"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{ttsNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <aside className="rounded-2xl border border-[#D8E0D3] bg-white p-4 lg:col-span-4">
          <h2 className="mb-3 text-sm font-bold text-[#18271B]">
            {session.role === "farmer" ? c.buyersList : c.farmersList}
          </h2>

          {peers.length === 0 ? (
            <p className="rounded-xl bg-[#F5F7EF] p-4 text-sm text-[#526456]">
              {c.noPeers(session.role === "farmer")}
            </p>
          ) : (
            <ul className="space-y-2" role="listbox" aria-label={c.peerListAria}>
              {peers.map((peer) => {
                const active = peer.id === selectedPeerId;
                return (
                  <li key={peer.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedPeerId(peer.id)}
                      className={`flex min-h-[52px] w-full flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                        active
                          ? "border-[#214C32] bg-[#DCE8D6] text-[#18271B]"
                          : "border-[#D8E0D3] bg-[#F5F7EF]/60 text-[#18271B] hover:bg-[#F5F7EF]"
                      }`}
                    >
                      <span className="text-sm font-bold">{peer.name}</span>
                      <span className="text-xs text-[#526456]">
                        {peer.buyerType ? f.buyerType(peer.buyerType) : c.farmerRole}
                        {peer.area ? ` • ${peer.area}` : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <section className="flex flex-col rounded-2xl border border-[#D8E0D3] bg-white lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8E0D3] px-4 py-3">
            <div>
              <h2 className="text-base font-bold text-[#18271B]">
                {selectedPeer ? selectedPeer.name : c.selectPeer}
              </h2>
              {selectedPeer && (
                <p className="text-xs text-[#526456]">
                  {selectedPeer.buyerType ? f.buyerType(selectedPeer.buyerType) : c.farmerRole} • {c.pollingHint}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => void fetchThread(false)}
              disabled={loadingThread || !selectedPeerId}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D8E0D3] bg-[#F5F7EF] px-3 py-2 text-xs font-semibold text-[#18271B] hover:bg-[#DCE8D6] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingThread ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {c.refreshBtn}
            </button>
          </div>

          <div className="min-h-[280px] max-h-[420px] flex-1 space-y-3 overflow-y-auto bg-[#F5F7EF]/50 p-4">
            {threadError && (
              <div
                className="rounded-xl border border-[#B42318]/30 bg-white p-3 text-sm text-[#B42318]"
                role="alert"
              >
                {threadError}
              </div>
            )}

            {loadingThread && messages.length === 0 ? (
              <div className="flex items-center justify-center py-10 text-sm text-[#526456]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                {c.loadingThread}
              </div>
            ) : messages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D8E0D3] bg-white p-6 text-center text-sm text-[#526456]">
                {c.emptyThread}
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === session.userId;
                const showOriginal = Boolean(expandedOriginals[msg.id]);
                const hasDistinctTranslation =
                  msg.originalText.trim() !== msg.translatedText.trim();
                const isSpeaking = speakingMessageId === msg.id;

                const primaryText =
                  locale === "en"
                    ? msg.translatedLanguage === "en"
                      ? msg.translatedText
                      : msg.originalLanguage === "en"
                        ? msg.originalText
                        : msg.translatedText
                    : session.role === "farmer"
                      ? msg.translatedLanguage === "bn"
                        ? msg.translatedText
                        : msg.originalLanguage === "bn"
                          ? msg.originalText
                          : msg.translatedText
                      : session.buyerType === "international"
                        ? msg.translatedLanguage === "en"
                          ? msg.translatedText
                          : msg.originalText
                        : msg.translatedText;

                const secondaryText =
                  primaryText === msg.translatedText ? msg.originalText : msg.translatedText;

                return (
                  <article
                    key={msg.id}
                    className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl border px-4 py-3 sm:max-w-[80%] ${
                        isMine
                          ? "border-[#214C32] bg-[#214C32] text-white"
                          : "border-[#D8E0D3] bg-white text-[#18271B]"
                      }`}
                    >
                      <p className="whitespace-pre-wrap text-[16px] leading-relaxed">
                        {primaryText}
                      </p>

                      {hasDistinctTranslation && showOriginal && (
                        <div
                          className={`mt-2.5 rounded-xl border px-3 py-2 text-xs leading-relaxed ${
                            isMine
                              ? "border-white/25 bg-white/10 text-white/90"
                              : "border-[#D8E0D3] bg-[#F5F7EF] text-[#526456]"
                          }`}
                        >
                          <span className="font-semibold">
                            {c.originalLabel(msg.originalLanguage)}
                          </span>
                          <span className="whitespace-pre-wrap">{secondaryText}</span>
                        </div>
                      )}

                      <div
                        className={`mt-2.5 flex flex-wrap items-center gap-2 text-[11px] ${
                          isMine ? "text-white/80" : "text-[#526456]"
                        }`}
                      >
                        <span>{formatTime(msg.createdAt, locale)}</span>
                        <span>•</span>
                        <span>{providerLabels[msg.provider] ?? msg.provider}</span>

                        {hasDistinctTranslation && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOriginals((prev) => ({
                                ...prev,
                                [msg.id]: !prev[msg.id],
                              }))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold underline-offset-2 hover:underline ${
                              isMine ? "bg-white/15 text-white" : "bg-[#F5F7EF] text-[#214C32]"
                            }`}
                          >
                            {showOriginal ? (
                              <>
                                <EyeOff className="h-3 w-3" aria-hidden="true" />
                                {c.hideOriginal}
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                {c.showOriginal}
                              </>
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleToggleSpeak(msg)}
                          aria-label={isSpeaking ? c.stopSpeakAria : c.playSpeakAria}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold ${
                            isMine ? "bg-white/15 text-white" : "bg-[#DCE8D6] text-[#214C32]"
                          }`}
                        >
                          <Volume2 className="h-3 w-3" aria-hidden="true" />
                          {isSpeaking ? c.stopBtn : c.listenBtn}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
            <div ref={threadEndRef} />
          </div>

          <div className="space-y-3 border-t border-[#D8E0D3] p-4">
            <VoiceRecorder
              peerId={selectedPeerId}
              targetLanguage={targetLanguage}
              disabled={!selectedPeerId}
              onTranscribed={handleVoiceTranscribed}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="message-input"
                className="text-sm font-semibold text-[#18271B]"
              >
                {c.composeLabel}
              </label>

              <div className="flex items-center gap-2 text-xs">
                <Globe className="h-4 w-4 text-[#526456]" aria-hidden="true" />
                <label htmlFor="target-lang" className="text-[#526456]">
                  {c.targetLangLabel}
                </label>
                <select
                  id="target-lang"
                  value={targetLanguage}
                  onChange={(e) => {
                    setTargetLanguage(e.target.value as TargetLanguage);
                    setPreview(null);
                  }}
                  className="min-h-[38px] rounded-lg border border-[#D8E0D3] bg-[#F5F7EF] px-2.5 py-1 font-semibold text-[#18271B]"
                >
                  <option value="bn">{c.optBn}</option>
                  <option value="en">{c.optEn}</option>
                </select>
              </div>
            </div>

            <textarea
              id="message-input"
              rows={3}
              maxLength={1000}
              value={draftText}
              onChange={(e) => {
                setDraftText(e.target.value);
                if (preview) setPreview(null);
              }}
              placeholder={c.composePlaceholder}
              className="w-full rounded-xl border border-[#D8E0D3] bg-white p-3 text-base text-[#18271B] placeholder:text-[#526456]/70 focus:border-[#214C32] focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#526456]">{c.noAutoSendNote}</span>
              <button
                type="button"
                onClick={() => void handleGeneratePreview()}
                disabled={isPreviewing || !selectedPeerId || !draftText.trim()}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#214C32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#12291D] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPreviewing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    {c.previewing}
                  </>
                ) : (
                  <>
                    <Languages className="h-4 w-4" aria-hidden="true" />
                    {c.previewBtn}
                  </>
                )}
              </button>
            </div>

            {preview && (
              <div className="space-y-3 rounded-2xl border-2 border-[#214C32] bg-[#F5F7EF] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#214C32]">
                    {c.reviewTitle}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-[#526456]">
                    {providerLabels[preview.provider]} • {preview.originalLanguage} →{" "}
                    {preview.translatedLanguage}
                  </span>
                </div>

                {preview.warningBn && (
                  <div
                    className="flex items-start gap-2 rounded-xl border border-[#A66312]/40 bg-[#FFF8EB] px-3 py-2 text-xs text-[#A66312]"
                    role="alert"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{preview.warningBn}</span>
                  </div>
                )}

                <div className="rounded-xl border border-[#D8E0D3] bg-white px-3 py-2 text-xs text-[#526456]">
                  <span className="font-semibold text-[#18271B]">{c.originalTextPrefix}</span>
                  {preview.originalText}
                </div>

                <div>
                  <label
                    htmlFor="reviewed-translation"
                    className="mb-1 block text-xs font-semibold text-[#18271B]"
                  >
                    {c.reviewedLabel}
                  </label>
                  <textarea
                    id="reviewed-translation"
                    rows={3}
                    maxLength={1500}
                    value={editedTranslation}
                    onChange={(e) => setEditedTranslation(e.target.value)}
                    className="w-full rounded-xl border border-[#214C32]/40 bg-white p-3 text-base text-[#18271B] focus:border-[#214C32] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreview(null);
                      setEditedTranslation("");
                    }}
                    className="min-h-[48px] rounded-xl border border-[#D8E0D3] bg-white px-4 py-2 text-sm font-semibold text-[#526456] hover:bg-[#F5F7EF]"
                  >
                    {c.cancelBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmSend()}
                    disabled={isSending || !editedTranslation.trim()}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#214C32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#12291D] disabled:opacity-50"
                  >
                    {isSending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        {c.sendingBtn}
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" aria-hidden="true" />
                        {c.sendBtn}
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {composeError && (
              <div
                className="rounded-xl border border-[#B42318]/30 bg-[#FEF3F2] px-3.5 py-2.5 text-sm text-[#B42318]"
                role="alert"
              >
                {composeError}
              </div>
            )}

            {composeSuccess && (
              <div
                className="flex items-center gap-2 rounded-xl border border-[#214C32]/30 bg-[#DCE8D6] px-3.5 py-2.5 text-sm font-medium text-[#214C32]"
                role="status"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{composeSuccess}</span>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
