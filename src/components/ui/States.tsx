"use client";

import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { useLocale } from "@/lib/client/i18n";
import { Button } from "./Button";

export function LoadingBlock({ rows = 3, label }: { rows?: number; label?: string }) {
  const { t } = useLocale();
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-3">
      <span className="sr-only">{label ?? t("common.loading")}</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton h-20 w-full" aria-hidden />
      ))}
    </div>
  );
}

export function EmptyState({ title, body, action, icon }: { title: string; body?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[16px] border border-dashed border-line bg-bg px-5 py-8 text-center">
      <span className="text-muted" aria-hidden>
        {icon ?? <Inbox className="size-8" />}
      </span>
      <p className="font-semibold">{title}</p>
      {body && <p className="max-w-md text-[15px] text-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, title }: { message: string; onRetry?: () => void; title?: string }) {
  const { t } = useLocale();
  return (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-[16px] border border-[#F2C4BE] bg-[#FDF3F2] px-5 py-4">
      <p className="flex items-center gap-2 font-semibold text-danger">
        <AlertCircle className="size-5" aria-hidden />
        {title ?? t("common.loadErrorTitle")}
      </p>
      <p className="text-[15px] text-ink">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="md" onClick={onRetry} icon={<RefreshCw className="size-4" aria-hidden />}>
          {t("common.retry")}
        </Button>
      )}
    </div>
  );
}

export function InlineError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-[12px] bg-[#FDF3F2] px-3 py-2 text-[15px] font-medium text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

export function Note({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "amber" | "blue" }) {
  const cls =
    tone === "amber"
      ? "bg-[#FBF0E1] text-[#6d420c] border-[#EBD2AE]"
      : tone === "blue"
        ? "bg-[#E6EEF7] text-[#1c4673] border-[#BFD0E4]"
        : "bg-bg text-muted border-line";
  return <p className={`rounded-[12px] border px-3 py-2 text-[14px] leading-relaxed ${cls}`}>{children}</p>;
}
