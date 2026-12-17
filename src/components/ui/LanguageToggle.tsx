"use client";

import { Languages } from "lucide-react";
import { useLocale } from "@/lib/client/i18n";

/**
 * Compact `বাংলা | EN` switch. One button (≥44px tall) that flips the UI language;
 * the active language is shown filled, and aria-label announces current state + action.
 */
export function LanguageToggle({ className = "", showIcon = false }: { className?: string; showIcon?: boolean }) {
  const { locale, toggleLocale, t } = useLocale();
  const seg = (on: boolean) =>
    `inline-flex min-w-[42px] items-center justify-center rounded-full px-2.5 py-1 text-[14px] font-semibold leading-none ${
      on ? "bg-forest text-white" : "text-muted"
    }`;
  return (
    <button
      type="button"
      onClick={toggleLocale}
      aria-label={t("lang.toggleAria")}
      title={t("lang.toggleAria")}
      className={`ctl inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border-[1.5px] border-line bg-surface p-1 hover:border-forest ${className}`}
    >
      {showIcon && <Languages className="ml-1 size-4 text-forest" aria-hidden />}
      <span lang="bn" className={seg(locale === "bn")} aria-hidden>
        বাংলা
      </span>
      <span lang="en" className={seg(locale === "en")} aria-hidden>
        EN
      </span>
    </button>
  );
}
