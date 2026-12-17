"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { UiLocale } from "@/lib/contracts";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_STORAGE_KEY,
  isLocale,
  normalizeLocale,
  titleKeyForPath,
  translate,
  type MessageKey,
  type TranslateVars,
} from "./messages";
import * as F from "./format";
import { errorMessage } from "./api";

export { DEFAULT_LOCALE };
export type { MessageKey, TranslateVars };

export type TFunction = (key: MessageKey, vars?: TranslateVars) => string;

interface LocaleCtx {
  locale: UiLocale;
  setLocale: (l: UiLocale) => void;
  toggleLocale: () => void;
  t: TFunction;
}

const Ctx = createContext<LocaleCtx | null>(null);

function persist(l: UiLocale) {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, l);
  } catch {
    /* storage may be blocked — cookie still works */
  }
  document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * Holds the UI language. Bengali is the default. The server passes the cookie value as
 * `initialLocale` so the first paint already matches (no flash, no hydration mismatch).
 */
export function LocaleProvider({ children, initialLocale = DEFAULT_LOCALE }: { children: ReactNode; initialLocale?: UiLocale }) {
  const [locale, setLocaleState] = useState<UiLocale>(normalizeLocale(initialLocale));
  const pathname = usePathname();

  // Adopt a stored choice if the cookie was missing/cleared, and re-sync both stores.
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    } catch {
      stored = null;
    }
    const cookieHas = document.cookie.split(/;\s*/).some((c) => c.startsWith(`${LOCALE_COOKIE}=`));
    if (isLocale(stored) && stored !== locale && !cookieHas) {
      setLocaleState(stored);
      persist(stored);
    } else {
      persist(locale);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep <html lang> and the document title in sync across toggles and client navigation.
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = translate(locale, titleKeyForPath(pathname));
  }, [locale, pathname]);

  const setLocale = useCallback((l: UiLocale) => {
    const next = normalizeLocale(l);
    setLocaleState(next);
    persist(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((cur) => {
      const next: UiLocale = cur === "bn" ? "en" : "bn";
      persist(next);
      return next;
    });
  }, []);

  const t = useCallback<TFunction>((key, vars) => translate(locale, key, vars), [locale]);

  const value = useMemo(() => ({ locale, setLocale, toggleLocale, t }), [locale, setLocale, toggleLocale, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Works outside the provider too (falls back to Bengali), so isolated components never crash. */
export function useLocale(): LocaleCtx {
  const ctx = useContext(Ctx);
  if (ctx) return ctx;
  return {
    locale: DEFAULT_LOCALE,
    setLocale: () => undefined,
    toggleLocale: () => undefined,
    t: (key, vars) => translate(DEFAULT_LOCALE, key, vars),
  };
}

/** Formatters bound to the active locale: `const f = useFmt(); f.kg(10)`. */
export function useFmt() {
  const { locale } = useLocale();
  return useMemo(
    () => ({
      locale,
      num: (n: number | null | undefined, opts?: { int?: boolean }) => F.bnNum(n, opts, locale),
      int: (n: number | null | undefined) => F.bnNum(n, { int: true }, locale),
      bdt: (n: number | null | undefined) => F.bdt(n, locale),
      kg: (n: number | null | undefined) => F.kg(n, locale),
      perKg: (n: number | null | undefined) => F.perKg(n, locale),
      kgUnit: F.kgUnit(locale),
      perKgUnit: F.perKgUnit(locale),
      date: (v: string | null | undefined) => F.bnDate(v, locale),
      dateTime: (v: string | null | undefined) => F.bnDateTime(v, locale),
      crop: (c: string | null | undefined) => F.cropLabel(c, locale),
      risk: (r: string) => F.riskLabel(r, locale),
      freshness: (c: string) => F.freshnessLabel(c, locale),
      storage: (s: string) => F.storageLabel(s, locale),
      condition: (c: string) => F.conditionLabel(c, locale),
      buyerType: (b: string | null | undefined) => F.buyerTypeLabel(b, locale),
      eligibility: (e: string) => F.eligibilityLabel(e, locale),
      priceKind: (k: string) => F.priceKindLabel(k, locale),
      source: (s: string, verified?: boolean) => F.sourceLabel(s, locale, verified ?? true),
      warehouseKind: (k: string) => F.warehouseKindLabel(k, locale),
      period: (p: string) => F.periodLabel(p, locale),
      provider: (p: string) => F.providerLabel(p, locale),
      warehouseStorage: (s: string) => F.warehouseStorageLabel(s, locale),
      error: (err: unknown) => errorMessage(err, locale),
      riskReason: (item: { riskReason?: string; riskReasonEn?: string }) =>
        locale === "en" ? item.riskReasonEn ?? item.riskReason ?? "" : item.riskReason ?? "",
      /** Server free text that has no English variant: hidden in English UI when it is Bengali-only. */
      serverText: (s: string | null | undefined) => (!s ? "" : locale === "en" && /[ঀ-৿]/.test(s) ? "" : s),
    }),
    [locale],
  );
}
