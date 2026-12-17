/**
 * Server- and client-safe i18n core (no "use client", no browser APIs).
 * Static UI text comes only from these dictionaries — never from AI translation.
 */
import type { UiLocale } from "@/lib/contracts";
import { bn, type MessageKey, type Messages } from "./bn";
import { en } from "./en";
import { interpolate, type TranslateVars } from "./interpolate";

export type { MessageKey, Messages, TranslateVars };

export const DEFAULT_LOCALE: UiLocale = "bn";
export const LOCALES: readonly UiLocale[] = ["bn", "en"] as const;
export const LOCALE_COOKIE = "fs_locale";
export const LOCALE_STORAGE_KEY = "fs_locale";

export const DICTIONARIES: Record<UiLocale, Messages> = { bn, en };

export function normalizeLocale(v: unknown): UiLocale {
  return v === "en" ? "en" : v === "bn" ? "bn" : DEFAULT_LOCALE;
}
export function isLocale(v: unknown): v is UiLocale {
  return v === "bn" || v === "en";
}

export function translate(locale: UiLocale, key: MessageKey, vars?: TranslateVars): string {
  const dict = DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
  return interpolate(dict[key] ?? DICTIONARIES[DEFAULT_LOCALE][key] ?? key, vars);
}

/** Document title key for a pathname (kept in sync on toggle and navigation). */
export function titleKeyForPath(pathname: string | null | undefined): MessageKey {
  const p = pathname ?? "/";
  if (p.startsWith("/login")) return "meta.title.login";
  if (p.startsWith("/register")) return "meta.title.register";
  if (p.startsWith("/farmer")) return "meta.title.farmer";
  if (p.startsWith("/buyer")) return "meta.title.buyer";
  if (p.startsWith("/messages")) return "meta.title.messages";
  return "meta.title.home";
}
