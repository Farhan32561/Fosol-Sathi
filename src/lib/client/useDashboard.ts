"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { DashboardData, UserRole } from "@/lib/contracts";
import { api, ApiError, errorMessage } from "./api";

export type DashboardState =
  | { phase: "loading" }
  | { phase: "error"; message: string; error: unknown }
  | { phase: "wrong-role"; actualRole: UserRole }
  | { phase: "ready"; data: DashboardData };

/**
 * Loads GET /api/dashboard for the given role page.
 * 401 → redirect to /login?next=...; other role → permission state.
 * `error` keeps the raw value so the UI can render it in the active language.
 */
export function useDashboard(role: UserRole) {
  const router = useRouter();
  const [state, setState] = useState<DashboardState>({ phase: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const hasData = useRef(false);

  const load = useCallback(async () => {
    if (hasData.current) setRefreshing(true);
    else setState({ phase: "loading" });
    try {
      const data = await api<DashboardData>("/api/dashboard");
      if (data.session.role !== role) {
        setState({ phase: "wrong-role", actualRole: data.session.role });
        return;
      }
      hasData.current = true;
      setState({ phase: "ready", data });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace(`/login?next=/${role}`);
        return;
      }
      if (hasData.current) {
        // keep showing existing data; surface error through caller via throw
        throw err;
      }
      setState({ phase: "error", message: errorMessage(err), error: err });
    } finally {
      setRefreshing(false);
    }
  }, [role, router]);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  return { state, reload: load, refreshing };
}
