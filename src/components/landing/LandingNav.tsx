"use client";

import { ArrowRight, LogIn } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { LinkButton } from "@/components/ui/Button";
import { LanguageToggle } from "@/components/ui/LanguageToggle";
import { useLocale } from "@/lib/client/i18n";
import { dashboardPath, useSession } from "@/lib/client/useSession";

export function LandingNav() {
  const { state } = useSession();
  const { t } = useLocale();
  return (
    <header className="mx-auto flex w-full max-w-[1240px] items-center justify-between gap-2 px-4 py-3 sm:px-10">
      <Logo />
      <nav aria-label={t("landing.nav.aria")} className="flex items-center gap-1 sm:gap-2">
        <a href="#how" className="ctl hidden min-h-12 items-center rounded-[12px] px-3 font-medium text-muted hover:bg-moss hover:text-forest md:inline-flex">
          {t("landing.nav.how")}
        </a>
        <a href="#roles" className="ctl hidden min-h-12 items-center rounded-[12px] px-3 font-medium text-muted hover:bg-moss hover:text-forest md:inline-flex">
          {t("landing.nav.roles")}
        </a>
        {/* Visible on every breakpoint (mobile + desktop) */}
        <LanguageToggle />
        {state.status === "authed" ? (
          <LinkButton href={dashboardPath(state.session.role)} size="md" icon={<ArrowRight className="size-5" aria-hidden />}>
            <span className="hidden sm:inline">{t("common.myDashboard")}</span>
            <span className="sr-only sm:hidden">{t("common.myDashboard")}</span>
          </LinkButton>
        ) : (
          <LinkButton href="/login" size="md" variant="secondary" icon={<LogIn className="size-5" aria-hidden />}>
            {t("landing.nav.login")}
          </LinkButton>
        )}
      </nav>
    </header>
  );
}
