"use client";

import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, MessagesSquare, RefreshCw } from "lucide-react";
import type { Session } from "@/lib/contracts";
import { Logo } from "@/components/brand/Logo";
import { LanguageToggle } from "@/components/ui/LanguageToggle";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { logout } from "@/lib/client/useSession";
import { useToast } from "@/components/ui/Toast";

export interface ShellTab {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

/** Tab state synced with location.hash so refresh/back keep the section. */
export function useHashTab(ids: string[], fallback: string) {
  const [tab, setTab] = useState(fallback);
  useEffect(() => {
    const read = () => {
      const h = window.location.hash.replace("#", "");
      if (ids.includes(h)) setTab(h);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = useCallback((id: string) => {
    setTab(id);
    if (window.location.hash !== `#${id}`) history.replaceState(null, "", `#${id}`);
    window.scrollTo({ top: 0 });
    // move focus to the main heading region for keyboard/screen-reader users
    requestAnimationFrame(() => document.getElementById("app-main")?.focus({ preventScroll: true }));
  }, []);
  return [tab, go] as const;
}

export function AppShell({
  session,
  tabs,
  active,
  onTab,
  onRefresh,
  refreshing,
  dataMode,
  children,
}: {
  session: Session;
  tabs: ShellTab[];
  active: string;
  onTab: (id: string) => void;
  onRefresh: () => void;
  refreshing: boolean;
  dataMode?: "demo" | "live";
  children: ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const { t } = useLocale();
  const f = useFmt();
  const [loggingOut, setLoggingOut] = useState(false);
  const home = session.role === "farmer" ? "/farmer" : "/buyer";
  const roleLabel = session.role === "farmer" ? t("common.farmer") : f.buyerType(session.buyerType) || t("common.buyer");

  async function onLogout() {
    setLoggingOut(true);
    try {
      await logout();
      router.replace("/login");
      router.refresh();
    } catch (err) {
      toast.push("error", f.error(err));
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-dvh bg-bg md:grid md:grid-cols-[264px_1fr]">
      <a href="#app-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-[12px] focus:bg-forest focus:px-4 focus:py-3 focus:text-white">
        {t("common.skipToMain")}
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-4 py-5 md:flex">
        <div className="px-2">
          <Logo href={home} />
        </div>
        <nav aria-label={t("shell.dashNav")} className="mt-8 flex flex-col gap-1">
          {tabs.map((tb) => {
            const on = tb.id === active;
            return (
              <button
                key={tb.id}
                type="button"
                onClick={() => onTab(tb.id)}
                aria-current={on ? "page" : undefined}
                className={`ctl flex min-h-12 items-center gap-3 rounded-[12px] px-3 text-left text-[16px] font-semibold ${
                  on ? "bg-forest text-white" : "text-muted hover:bg-moss hover:text-forest"
                }`}
              >
                <tb.icon className="size-5" aria-hidden />
                {tb.label}
              </button>
            );
          })}
          <Link
            href="/messages"
            className="ctl mt-1 flex min-h-12 items-center gap-3 rounded-[12px] px-3 text-[16px] font-semibold text-muted hover:bg-moss hover:text-forest"
          >
            <MessagesSquare className="size-5" aria-hidden />
            {t("common.messages")}
          </Link>
        </nav>
        <div className="mt-auto flex flex-col gap-2 rounded-[16px] border border-line bg-bg p-3">
          <p className="truncate font-bold" title={session.name}>{session.name}</p>
          <p className="text-[14px] text-muted">{roleLabel}{session.area ? ` · ${session.area}` : ""}</p>
          {dataMode === "demo" && (
            <span className="w-fit rounded-full border border-[#EBD2AE] bg-[#FBF0E1] px-2 py-0.5 text-[12px] font-semibold text-amber">{t("shell.demoMode")}</span>
          )}
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className="ctl mt-1 inline-flex min-h-12 items-center gap-2 rounded-[12px] px-2 font-semibold text-danger hover:bg-[#FBE9E7]"
          >
            <LogOut className="size-5" aria-hidden />
            {loggingOut ? t("shell.loggingOut") : t("shell.logout")}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* Top bar (desktop + mobile) — language toggle is always visible here */}
        <header className="sticky top-0 z-30 border-b border-line bg-bg">
          <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-2 px-3 py-2 sm:px-6">
            <div className="flex min-w-0 items-center gap-2 md:hidden">
              <Logo href={home} compact />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-bold leading-tight">{session.name}</p>
                <p className="truncate text-[13px] leading-tight text-muted">{roleLabel}</p>
              </div>
            </div>
            <p className="hidden text-[15px] text-muted md:block">{tabs.find((tb) => tb.id === active)?.label}</p>
            <div className="flex shrink-0 items-center gap-1">
              <LanguageToggle />
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                className="ctl inline-flex size-12 items-center justify-center rounded-full text-forest hover:bg-moss"
                aria-label={t("shell.refreshAria")}
                title={t("shell.refresh")}
              >
                <RefreshCw className={`size-5 ${refreshing ? "animate-spin" : ""}`} aria-hidden />
              </button>
              <Link
                href="/messages"
                className="ctl inline-flex size-12 items-center justify-center rounded-full text-forest hover:bg-moss md:hidden"
                aria-label={t("common.messages")}
              >
                <MessagesSquare className="size-5" aria-hidden />
              </Link>
              <button
                type="button"
                onClick={onLogout}
                disabled={loggingOut}
                className="ctl inline-flex size-12 items-center justify-center rounded-full text-danger hover:bg-[#FBE9E7] md:hidden"
                aria-label={t("shell.logout")}
              >
                <LogOut className="size-5" aria-hidden />
              </button>
            </div>
          </div>
        </header>

        <main id="app-main" tabIndex={-1} className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-28 pt-4 outline-none sm:px-6 md:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav aria-label={t("shell.dashNav")} className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface md:hidden">
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((tb) => {
            const on = tb.id === active;
            return (
              <li key={tb.id}>
                <button
                  type="button"
                  onClick={() => onTab(tb.id)}
                  aria-current={on ? "page" : undefined}
                  className={`ctl flex min-h-[62px] w-full flex-col items-center justify-center gap-0.5 px-1 text-[13px] font-semibold ${
                    on ? "text-forest" : "text-muted"
                  }`}
                >
                  <span className={`inline-flex h-7 w-12 items-center justify-center rounded-full ${on ? "bg-moss" : ""}`}>
                    <tb.icon className="size-5" aria-hidden />
                  </span>
                  <span className="max-w-full truncate">{tb.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
