"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@/lib/contracts";
import { api, ApiError } from "./api";

export type SessionState = { status: "loading" } | { status: "anon" } | { status: "authed"; session: Session };

export function useSession() {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  const refresh = useCallback(async () => {
    try {
      const session = await api<Session>("/api/auth/session");
      setState({ status: "authed", session });
    } catch (err) {
      // 401 or unavailable route → treat as signed out (no fake session)
      if (err instanceof ApiError || err instanceof Error) setState({ status: "anon" });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { state, refresh };
}

export async function logout(): Promise<void> {
  await api<{ loggedOut: true }>("/api/auth/logout", { method: "POST" });
}

export function dashboardPath(role: Session["role"]) {
  return role === "farmer" ? "/farmer" : "/buyer";
}
