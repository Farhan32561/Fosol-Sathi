"use client";

import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { LanguageToggle } from "@/components/ui/LanguageToggle";
import { useLocale, type MessageKey } from "@/lib/client/i18n";

const COPY: Record<"login" | "register", { title: MessageKey; subtitle: MessageKey; a1: MessageKey; a2: MessageKey; body: MessageKey }> = {
  login: {
    title: "auth.login.title",
    subtitle: "auth.login.subtitle",
    a1: "auth.login.aside1",
    a2: "auth.login.aside2",
    body: "auth.login.asideBody",
  },
  register: {
    title: "auth.register.title",
    subtitle: "auth.register.subtitle",
    a1: "auth.register.aside1",
    a2: "auth.register.aside2",
    body: "auth.register.asideBody",
  },
};

/** Two-region auth layout: form on light surface, quiet deep-forest side panel on desktop. */
export function AuthFrame({ variant, children }: { variant: "login" | "register"; children: ReactNode }) {
  const { t } = useLocale();
  const c = COPY[variant];
  return (
    <div className="min-h-dvh bg-bg lg:grid lg:grid-cols-12">
      <div className="flex flex-col px-4 pb-10 pt-3 sm:px-10 lg:col-span-7 lg:px-16">
        <header className="flex items-center justify-between gap-3">
          <Logo />
          <LanguageToggle />
        </header>
        <main id="main" className="mx-auto mt-6 w-full max-w-[520px] lg:mt-14">
          <h1 className="text-[clamp(28px,6vw,38px)] font-bold text-ink">{t(c.title)}</h1>
          <p className="mt-2 text-[17px] text-muted">{t(c.subtitle)}</p>
          <div className="mt-6">{children}</div>
        </main>
      </div>
      <aside className="hidden bg-deep p-12 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-end">
        <div>
          <p className="text-[34px] font-bold leading-tight">
            {t(c.a1)}
            <br />
            <span className="text-lime">{t(c.a2)}</span>
          </p>
          <p className="mt-4 max-w-sm text-[16px] text-white/75">{t(c.body)}</p>
        </div>
      </aside>
    </div>
  );
}
