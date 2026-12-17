import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import type { Session, UserRole } from "@/lib/contracts";
import { demo, hashPin, query, transaction } from "@/server/core/db";

export class Problem extends Error {
  status: number;
  constructor(status: number) {
    super();
    this.status = status;
  }
}
export function check(condition: unknown, status = 409): asserts condition {
  if (!condition) throw new Problem(status);
}
const errors: Record<number, string[]> = {
  400: ["INVALID", "তথ্য সঠিকভাবে দিন।"],
  401: ["UNAUTHORIZED", "ফোন ও পিন যাচাই করে লগইন করুন।"],
  403: ["FORBIDDEN", "অনুমতি নেই।"],
  404: ["NOT_FOUND", "তথ্য পাওয়া যায়নি।"],
  409: ["CONFLICT", "পরিমাণ, সময় বা বর্তমান অবস্থা যাচাই করুন।"],
  429: ["RATE_LIMIT", "একটু পরে আবার চেষ্টা করুন।"],
  503: ["UNAVAILABLE", "সেবা এখন পাওয়া যাচ্ছে না।"],
};
export function ok(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (cookie) headers.set("Set-Cookie", cookie);
  return Response.json({ ok: true, data }, { status, headers });
}
export function endpoint(
  fn: (req: Request, id: string) => Promise<Response> | Response,
) {
  return async (req: Request, ctx: { params: Promise<{ id?: string }> }) => {
    try {
      const url = new URL(req.url);
      const origin = req.headers.get("origin");
      if (req.method !== "GET" && origin) check(origin === url.origin, 403);
      return await fn(req, (await ctx?.params)?.id ?? "");
    } catch (e) {
      const status =
        e instanceof Problem
          ? e.status
          : e instanceof z.ZodError || e instanceof SyntaxError
            ? 400
            : 503;
      const [code, message] = errors[status];
      return Response.json(
        { ok: false, error: { code, message } },
        { status, headers: { "Cache-Control": "no-store" } },
      );
    }
  };
}
const limits = new Map<string, { count: number; end: number }>();
export function limit(key: string, max = 12) {
  const now = Date.now();
  for (const [k, v] of limits) if (v.end <= now) limits.delete(k);
  const entry = limits.get(key) ?? { count: 0, end: now + 60000 };
  limits.set(key, entry);
  check(++entry.count <= max, 429);
}
export const plain = (length = 100) =>
  z
    .string()
    .trim()
    .min(1)
    .max(length)
    .regex(/^[^<>\x00]*$/);
const credentials = z
  .object({
    phone: z.string().regex(/^01[3-9]\d{8}$/),
    pin: z.string().regex(/^\d{4,8}$/),
  })
  .strict();
const registration = credentials
  .extend({
    name: plain(),
    area: plain().optional(),
    role: z.enum(["farmer", "buyer"]),
    buyerType: z
      .enum([
        "wholesaler",
        "retailer",
        "restaurant",
        "processor",
        "nonfood_recycler",
        "international",
        "warehouse_provider",
      ])
      .optional(),
  })
  .refine((u) => u.role === "buyer" || !u.buyerType);
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const tokenOf = (req: Request) =>
  req.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)fs_session=([a-f0-9]{64})(?:;|$)/)?.[1];
const profile =
  `SELECT u.id "userId",u.name,u.role,u.buyer_type "buyerType",u.area FROM users u`;
function visible(user?: Session) {
  if (
    !user ||
    (!demo &&
      [
        "f-demo",
        "b-demo",
        "b-retail",
        "b-export",
        "b-recycler",
        "b-restaurant",
      ].includes(user.userId))
  )
    return null;
  return {
    ...user,
    buyerType: user.buyerType ?? undefined,
    area: user.area ?? undefined,
  };
}
export async function getSession(request: Request): Promise<Session | null> {
  const token = tokenOf(request);
  if (!token) return null;
  return visible(
    await query(
      profile +
        ` JOIN sessions s ON u.id=s."userId" WHERE s.digest=? AND s."expiresAt">?`,
    ).get<Session>(digest(token), Date.now()),
  );
}
export async function requireUser(req: Request, role?: UserRole) {
  const user = await getSession(req);
  check(user, 401);
  check(!role || user.role === role, 403);
  return user;
}
function cookie(req: Request, token = "") {
  const url = new URL(req.url);
  const secure =
    url.protocol === "https:" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  return (
    "fs_session=" +
    token +
    "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
    (token ? 86400 : 0) +
    (secure ? "; Secure" : "")
  );
}
async function issue(req: Request, id: string, status: number) {
  const user = visible(await query(profile + " WHERE u.id=?").get<Session>(id));
  check(user, 401);
  const token = randomBytes(32).toString("hex");
  await query(`DELETE FROM sessions WHERE "expiresAt"<=? OR digest=?`).run(
    Date.now(),
    digest(tokenOf(req) ?? ""),
  );
  await query("INSERT INTO sessions VALUES(?,?,?)").run(
    digest(token),
    id,
    Date.now() + 86400000,
  );
  return ok(user, status, cookie(req, token));
}
export const session = endpoint(async (req) => ok(await requireUser(req)));
export const logout = endpoint(async (req) => {
  await query(`DELETE FROM sessions WHERE digest=?`).run(digest(tokenOf(req) ?? ""));
  return ok({ loggedOut: true }, 200, cookie(req));
});
export const login = endpoint(async (req) => {
  limit("auth", 100);
  const { phone, pin } = credentials.parse(await req.json());
  limit(phone);
  const row = await query(
    `SELECT id,pin_hash,pin_salt FROM users WHERE phone=?`,
  ).get<{ id: string; pin_hash: string; pin_salt: string }>(phone);
  const hash = hashPin(pin, row?.pin_salt);
  check(
    row &&
      timingSafeEqual(Buffer.from(hash.pin_hash), Buffer.from(row.pin_hash)),
    401,
  );
  return transaction(async () => issue(req, row.id, 200));
});
export const register = endpoint(async (req) => {
  limit("register", 20);
  const u = registration.parse(await req.json());
  const id = randomUUID();
  const hash = hashPin(u.pin);
  return transaction(async () => {
    check(!await query(`SELECT id FROM users WHERE phone=?`).get(u.phone));
    await query("INSERT INTO users VALUES(?,?,?,?,?,?,?,?,?)").run(
      id,
      u.name,
      u.role,
      u.role === "buyer" ? (u.buyerType ?? "wholesaler") : null,
      u.area ?? null,
      u.phone,
      hash.pin_hash,
      hash.pin_salt,
      new Date().toISOString(),
    );
    return await issue(req, id, 201);
  });
});
