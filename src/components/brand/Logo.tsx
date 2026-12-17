"use client";

import Link from "next/link";
import { useLocale } from "@/lib/client/i18n";

/** Original leaf-over-field mark + wordmark (Bangla or English). */
export function LogoMark({ className = "size-9", dark = false }: { className?: string; dark?: boolean }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden focusable="false">
      <rect width="40" height="40" rx="11" fill={dark ? "#D5EB59" : "#214C32"} />
      <path d="M7 29c6-3.2 12.5-3.2 26 0" stroke={dark ? "#12291D" : "#D5EB59"} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M9 33.5c6.5-2.4 13-2.4 22 0" stroke={dark ? "#12291D" : "#D5EB59"} strokeWidth="2" fill="none" strokeLinecap="round" opacity=".6" />
      <path
        d="M20 25.5c0-7.5 4-12.6 11-14-0.4 7.6-4.6 12.6-11 14Zm0 0c0-5.8-3-9.5-8.4-10.6 0.4 5.6 3.4 9.4 8.4 10.6Z"
        fill={dark ? "#12291D" : "#ffffff"}
      />
    </svg>
  );
}

export function Logo({ href = "/", dark = false, compact = false }: { href?: string; dark?: boolean; compact?: boolean }) {
  const { t } = useLocale();
  return (
    <Link
      href={href}
      className={`inline-flex min-h-12 items-center gap-2.5 rounded-[12px] ${dark ? "on-dark" : ""}`}
      aria-label={t("brand.homeAria")}
    >
      <LogoMark dark={dark} />
      {!compact && (
        <span className={`text-[22px] font-bold tracking-tight ${dark ? "text-white" : "text-forest"}`}>{t("brand.name")}</span>
      )}
    </Link>
  );
}
