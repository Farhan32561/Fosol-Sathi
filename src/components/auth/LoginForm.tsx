"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FlaskConical, LogIn, ShoppingBasket, Sprout } from "lucide-react";
import { DEMO_CREDENTIALS, type Session } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { toAsciiDigits } from "@/lib/client/format";
import { useFmt, useLocale, type MessageKey } from "@/lib/client/i18n";
import { dashboardPath } from "@/lib/client/useSession";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/Field";
import { InlineError } from "@/components/ui/States";

/** Localised demo account labels (contract only ships Bengali labelBn). */
const DEMO_LABEL: Record<string, MessageKey> = {
  farmer: "auth.demo.farmer",
  wholesaler: "auth.demo.wholesaler",
  restaurant: "auth.demo.restaurant",
  international: "auth.demo.international",
};

function safeNext(next: string | null, role: Session["role"]): string {
  if (next === "/farmer" && role === "farmer") return next;
  if (next === "/buyer" && role === "buyer") return next;
  if (next?.startsWith("/messages")) return next;
  return dashboardPath(role);
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { t } = useLocale();
  const f = useFmt();
  const roleHint = params.get("role") === "buyer" ? "buyer" : params.get("role") === "farmer" ? "farmer" : null;
  const next = params.get("next");

  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [fieldErr, setFieldErr] = useState<{ phone?: MessageKey; pin?: MessageKey }>({});
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function doLogin(p: string, n: string, key: string) {
    setBusy(key);
    setError(null);
    try {
      const session = await api<Session>("/api/auth/login", { method: "POST", body: { phone: p, pin: n } });
      router.replace(safeNext(next, session.role));
      router.refresh();
    } catch (err) {
      setError(err);
      setBusy(null);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const p = toAsciiDigits(phone).replace(/[\s-]/g, "");
    const n = toAsciiDigits(pin).trim();
    const errs: typeof fieldErr = {};
    if (!/^01\d{9}$/.test(p)) errs.phone = "auth.err.phone";
    if (!/^\d{4,6}$/.test(n)) errs.pin = "auth.err.pin";
    setFieldErr(errs);
    if (Object.keys(errs).length) return;
    void doLogin(p, n, "form");
  }

  const demos = [...DEMO_CREDENTIALS].sort((a, b) => {
    if (!roleHint) return 0;
    return (a.role === roleHint ? 0 : 1) - (b.role === roleHint ? 0 : 1);
  });

  function demoLabel(d: (typeof DEMO_CREDENTIALS)[number]): string {
    const k = DEMO_LABEL["buyerType" in d ? d.buyerType : "farmer"];
    return k ? t(k) : d.labelBn;
  }

  return (
    <div className="flex flex-col gap-8">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <InputField
          label={t("auth.phone")}
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder={t("auth.phonePlaceholder")}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={fieldErr.phone ? t(fieldErr.phone) : undefined}
        />
        <InputField
          label={t("auth.pin")}
          name="pin"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          error={fieldErr.pin ? t(fieldErr.pin) : undefined}
          hint={t("auth.pinHint")}
        />
        <InlineError message={error ? f.error(error) : null} />
        <Button type="submit" loading={busy === "form"} disabled={!!busy} icon={<LogIn className="size-5" aria-hidden />}>
          {t("auth.loginBtn")}
        </Button>
        <p className="text-center text-[16px] text-muted">
          {t("auth.noAccount")}{" "}
          <Link href="/register" className="font-semibold text-forest underline underline-offset-4">
            {t("auth.registerLink")}
          </Link>
        </p>
      </form>

      <section aria-labelledby="demo-title" className="rounded-[18px] border-2 border-dashed border-[#EBD2AE] bg-[#FFFAF2] p-4">
        <h2 id="demo-title" className="flex items-center gap-2 text-[17px] font-bold text-[#6d420c]">
          <FlaskConical className="size-5" aria-hidden />
          {t("auth.demo.title")}
        </h2>
        <p className="mt-1 text-[14px] text-[#6d420c]">{t("auth.demo.body")}</p>
        <div className="mt-3 grid grid-cols-1 gap-2">
          {demos.map((d) => (
            <Button
              key={d.id}
              variant="secondary"
              className="justify-start text-left"
              loading={busy === d.id}
              disabled={!!busy}
              onClick={() => doLogin(d.phone, d.pin, d.id)}
              icon={d.role === "farmer" ? <Sprout className="size-5" aria-hidden /> : <ShoppingBasket className="size-5" aria-hidden />}
            >
              <span className="flex-1">{demoLabel(d)}</span>
              <span className="rounded-full bg-[#FBF0E1] px-2 py-0.5 text-[12px] font-semibold text-amber">{t("common.demo")}</span>
            </Button>
          ))}
        </div>
      </section>
    </div>
  );
}
