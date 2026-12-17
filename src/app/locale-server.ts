// Server-only helper (uses next/headers); import it only from server components / generateMetadata.
import { cookies } from "next/headers";
import type { Metadata } from "next";
import type { UiLocale } from "@/lib/contracts";
import { LOCALE_COOKIE, normalizeLocale, translate, type MessageKey } from "@/lib/client/messages";

/** UI locale from the `fs_locale` cookie (Bengali when absent/invalid). */
export async function getServerLocale(): Promise<UiLocale> {
  const store = await cookies();
  return normalizeLocale(store.get(LOCALE_COOKIE)?.value);
}

/** Localised page title for generateMetadata. */
export async function localizedTitle(key: MessageKey): Promise<Metadata> {
  const locale = await getServerLocale();
  return { title: translate(locale, key) };
}
