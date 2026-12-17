"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useLocale } from "@/lib/client/i18n";

/**
 * Accessible modal using native <dialog> (focus trap, Esc to close, focus restore).
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const { t } = useLocale();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      lastFocus.current = document.activeElement as HTMLElement | null;
      d.showModal();
    } else if (!open && d.open) {
      d.close();
      lastFocus.current?.focus?.();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="app-dialog"
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="dialog-panel flex max-h-[calc(100dvh-24px)] flex-col overflow-hidden rounded-[20px] bg-surface text-ink shadow-xl">
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 id="modal-title" className="text-[20px] font-bold">
                {title}
              </h2>
              {description && <p className="mt-0.5 text-[15px] text-muted">{description}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ctl -mr-2 inline-flex size-12 shrink-0 items-center justify-center rounded-full text-muted hover:bg-moss"
              aria-label={t("common.close")}
            >
              <X className="size-6" aria-hidden />
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-bg px-5 py-3">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
