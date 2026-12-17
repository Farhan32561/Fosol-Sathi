"use client";

import { ShieldAlert } from "lucide-react";
import type { UserRole } from "@/lib/contracts";
import { Logo } from "@/components/brand/Logo";
import { LinkButton } from "@/components/ui/Button";
import { LanguageToggle } from "@/components/ui/LanguageToggle";
import { ErrorState, LoadingBlock } from "@/components/ui/States";
import { useFmt, useLocale } from "@/lib/client/i18n";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="mx-auto flex max-w-[1120px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Logo />
        <LanguageToggle />
      </header>
      <main className="mx-auto max-w-[1120px] px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}

export function DashboardLoading() {
  const { t } = useLocale();
  return (
    <Frame>
      <div className="skeleton mb-4 h-10 w-64" aria-hidden />
      <LoadingBlock rows={4} label={t("dash.loading")} />
    </Frame>
  );
}

/** Pass the raw `error` so the message follows the active language; `message` is a fallback. */
export function DashboardError({ message, error, onRetry }: { message: string; error?: unknown; onRetry: () => void }) {
  const { t } = useLocale();
  const f = useFmt();
  return (
    <Frame>
      <ErrorState title={t("dash.errorTitle")} message={error !== undefined ? f.error(error) : message} onRetry={onRetry} />
      <div className="mt-4">
        <LinkButton href="/login" variant="secondary" size="md">
          {t("dash.goLogin")}
        </LinkButton>
      </div>
    </Frame>
  );
}

export function WrongRole({ actualRole }: { actualRole: UserRole }) {
  const { t } = useLocale();
  return (
    <Frame>
      <div role="alert" className="flex flex-col items-start gap-3 rounded-[18px] border border-line bg-surface p-6">
        <ShieldAlert className="size-8 text-amber" aria-hidden />
        <h1 className="text-[22px] font-bold">{t("dash.wrongRole.title")}</h1>
        <p className="text-muted">{t("dash.wrongRole.body", { role: actualRole === "farmer" ? t("common.farmer") : t("common.buyer") })}</p>
        <LinkButton href={actualRole === "farmer" ? "/farmer" : "/buyer"}>{t("common.myDashboard")}</LinkButton>
      </div>
    </Frame>
  );
}
