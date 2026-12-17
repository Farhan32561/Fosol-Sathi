"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { useLocale } from "@/lib/client/i18n";

type ToastKind = "success" | "error";
interface ToastItem {
  id: number;
  kind: ToastKind;
  text: string;
}

const ToastCtx = createContext<{ push: (kind: ToastKind, text: string) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const { t } = useLocale();

  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (kind: ToastKind, text: string) => {
      const id = ++seq.current;
      setItems((xs) => [...xs.slice(-2), { id, kind, text }]);
      setTimeout(() => dismiss(id), kind === "error" ? 7000 : 4500);
    },
    [dismiss],
  );

  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:pr-6"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role={item.kind === "error" ? "alert" : "status"}
            className={`toast-in pointer-events-auto flex w-full max-w-md items-start gap-2 rounded-[14px] px-4 py-3 text-[15px] shadow-lg ${
              item.kind === "success" ? "bg-deep text-white" : "bg-danger text-white"
            }`}
          >
            {item.kind === "success" ? (
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-lime" aria-hidden />
            ) : (
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
            )}
            <span className="flex-1">{item.text}</span>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              className="on-dark -m-1 inline-flex size-8 items-center justify-center rounded-full hover:bg-white/15"
              aria-label={t("common.dismissToast")}
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  return ctx ?? { push: () => undefined };
}
