"use client";

import type { ApiResponse, UiLocale } from "@/lib/contracts";

/** Error thrown for any non-ok API envelope or network/route failure. */
export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const STATUS_MESSAGES: Record<UiLocale, Record<number, string>> = {
  bn: {
    400: "তথ্য সঠিক নয়। ঘরগুলো আবার দেখুন।",
    401: "আপনি লগইন করা নেই। আবার লগইন করুন।",
    403: "এই কাজটি করার অনুমতি আপনার নেই।",
    404: "এই সেবা বা তথ্য পাওয়া যায়নি।",
    409: "পরিমাণ বা অবস্থা বদলে গেছে। তথ্য রিফ্রেশ করে আবার চেষ্টা করুন।",
    429: "অনেকবার চেষ্টা হয়েছে। একটু পরে আবার চেষ্টা করুন।",
    503: "সেবাটি এখন পাওয়া যাচ্ছে না।",
  },
  en: {
    400: "Some details are not valid. Please check the fields again.",
    401: "You are not logged in. Please log in again.",
    403: "You do not have permission to do this.",
    404: "This service or record was not found.",
    409: "The quantity or status has changed. Refresh and try again.",
    429: "Too many attempts. Please try again in a moment.",
    503: "The service is unavailable right now.",
  },
};

const CODE_MESSAGES: Record<UiLocale, Record<string, string>> = {
  bn: {
    network: "সার্ভারের সাথে সংযোগ হয়নি। নেটওয়ার্ক বা অ্যাপ সার্ভার চালু আছে কিনা দেখুন।",
    route_unavailable: "এই সেবাটি এখনো চালু হয়নি।",
    bad_response: "সার্ভার থেকে অপ্রত্যাশিত উত্তর এসেছে।",
  },
  en: {
    network: "Could not reach the server. Check your network or that the app server is running.",
    route_unavailable: "This service is not available yet.",
    bad_response: "The server sent an unexpected response.",
  },
};

const GENERIC: Record<UiLocale, string> = {
  bn: "কিছু একটা সমস্যা হয়েছে।",
  en: "Something went wrong.",
};

type Method = "GET" | "POST" | "PATCH" | "DELETE";

/**
 * Same-origin JSON fetch against /api/* using the HttpOnly session cookie.
 * Never fakes success: throws ApiError on any failure (including a missing route).
 * Messages stored on the error are Bengali (server language); use errorMessage(err, locale) to display.
 */
export async function api<T>(
  path: string,
  options: { method?: Method; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const { method = "GET", body, signal } = options;
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      cache: "no-store",
      credentials: "same-origin",
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw new ApiError(0, "network", CODE_MESSAGES.bn.network);
  }

  let json: ApiResponse<T> | null = null;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    json = null;
  }

  if (!json || typeof json !== "object" || !("ok" in json)) {
    if (res.status === 404) {
      throw new ApiError(404, "route_unavailable", CODE_MESSAGES.bn.route_unavailable);
    }
    throw new ApiError(res.status, "bad_response", STATUS_MESSAGES.bn[res.status] ?? CODE_MESSAGES.bn.bad_response);
  }

  if (!json.ok) {
    throw new ApiError(
      res.status,
      json.error?.code ?? "error",
      json.error?.message || STATUS_MESSAGES.bn[res.status] || GENERIC.bn,
      json.error?.details,
    );
  }
  return json.data;
}

const BENGALI = /[ঀ-৿]/;

/**
 * Human-readable message for any thrown value in the requested UI language.
 * "bn" keeps the server's own (Bengali) message; "en" maps by error code / HTTP status
 * so no Bengali-only server text leaks into the English UI.
 */
export function errorMessage(err: unknown, locale: UiLocale = "bn"): string {
  const l: UiLocale = locale === "en" ? "en" : "bn";
  if (err instanceof ApiError) {
    if (l === "bn") return err.message;
    return CODE_MESSAGES.en[err.code] ?? STATUS_MESSAGES.en[err.status] ?? (BENGALI.test(err.message) ? GENERIC.en : err.message);
  }
  if (err instanceof Error && err.message) {
    if (l === "en" && BENGALI.test(err.message)) return GENERIC.en;
    return err.message;
  }
  return GENERIC[l];
}
