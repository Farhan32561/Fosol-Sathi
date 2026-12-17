"use client";

import { useCallback, useState } from "react";
import { errorMessage } from "@/lib/client/api";
import { useLocale } from "@/lib/client/i18n";

/**
 * Runs a real server write. Exposes busy + inline error; success only after server confirms.
 * The raw error is kept so its message re-renders in the active UI language after a toggle.
 */
export function useAction() {
  const { locale } = useLocale();
  const [busy, setBusy] = useState(false);
  const [raw, setRaw] = useState<unknown>(null);

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setRaw(null);
    try {
      return await fn();
    } catch (err) {
      setRaw(err ?? new Error(""));
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);

  const setError = useCallback((v: string | null) => setRaw(v), []);
  const error = raw === null ? null : typeof raw === "string" ? raw : errorMessage(raw, locale);

  return { busy, error, setError, run };
}
