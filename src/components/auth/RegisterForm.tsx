"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, ShoppingBasket, Sprout, UserPlus, Volume2, VolumeX } from "lucide-react";
import type { BuyerType, Session, UserRole } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { BUYER_TYPE_LABELS, toAsciiDigits } from "@/lib/client/format";
import { useFmt, useLocale, type MessageKey } from "@/lib/client/i18n";
import { useBanglaSpeech } from "@/lib/client/speech";
import { dashboardPath } from "@/lib/client/useSession";
import { Button } from "@/components/ui/Button";
import { InputField, SelectField } from "@/components/ui/Field";
import { InlineError } from "@/components/ui/States";

const STEPS: { title: MessageKey; speak: MessageKey }[] = [
  { title: "reg.step1.title", speak: "reg.step1.speak" },
  { title: "reg.step2.title", speak: "reg.step2.speak" },
  { title: "reg.step3.title", speak: "reg.step3.speak" },
];

export function RegisterForm() {
  const router = useRouter();
  const speech = useBanglaSpeech();
  const { t, locale } = useLocale();
  const f = useFmt();
  const [step, setStep] = useState(0);
  const [role, setRole] = useState<UserRole | null>(null);
  const [buyerType, setBuyerType] = useState<BuyerType>("wholesaler");
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [errs, setErrs] = useState<Record<string, MessageKey>>({});
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  function validateStep(s: number): boolean {
    const e: Record<string, MessageKey> = {};
    if (s === 0 && !role) e.role = "reg.err.role";
    if (s === 1) {
      if (name.trim().length < 2) e.name = "reg.err.name";
      if (name.trim().length > 60) e.name = "reg.err.nameLong";
      if (area.trim().length > 80) e.area = "reg.err.areaLong";
    }
    if (s === 2) {
      const p = toAsciiDigits(phone).replace(/[\s-]/g, "");
      if (!/^01\d{9}$/.test(p)) e.phone = "auth.err.phone";
      const n = toAsciiDigits(pin);
      if (!/^\d{4,6}$/.test(n)) e.pin = "auth.err.pin";
      else if (n !== toAsciiDigits(pin2)) e.pin2 = "reg.err.pinMismatch";
    }
    setErrs(e);
    return Object.keys(e).length === 0;
  }

  const err = (k: string) => (errs[k] ? t(errs[k]) : undefined);

  function next() {
    if (validateStep(step)) setStep((s) => Math.min(2, s + 1));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (step < 2) return next();
    if (!validateStep(2) || !role) return;
    setBusy(true);
    setError(null);
    try {
      const session = await api<Session>("/api/auth/register", {
        method: "POST",
        body: {
          name: name.trim(),
          phone: toAsciiDigits(phone).replace(/[\s-]/g, ""),
          pin: toAsciiDigits(pin),
          role,
          buyerType: role === "buyer" ? buyerType : undefined,
          area: area.trim() || undefined,
        },
      });
      router.replace(dashboardPath(session.role));
      router.refresh();
    } catch (er) {
      setError(er);
      setBusy(false);
    }
  }

  // Read-aloud uses a Bengali voice only, so it is offered in Bangla mode.
  const speakOn = locale === "bn";

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {/* Stepper */}
      <ol className="grid grid-cols-3 gap-2" aria-label={t("reg.stepsAria")}>
        {STEPS.map((s, i) => (
          <li key={s.title} aria-current={i === step ? "step" : undefined} className="flex flex-col gap-1.5">
            <span className={`h-1.5 rounded-full ${i <= step ? "bg-forest" : "bg-line"}`} aria-hidden />
            <span className={`text-[14px] ${i === step ? "font-bold text-forest" : "text-muted"}`}>
              {t("reg.stepLabel", { n: f.int(i + 1), title: t(s.title) })}
            </span>
          </li>
        ))}
      </ol>

      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[22px] font-bold">{t(STEPS[step].title)}</h2>
        {speakOn &&
          (speech.available ? (
            <Button
              variant="ghost"
              size="md"
              onClick={() => (speech.speaking ? speech.stop() : speech.speak(t(STEPS[step].speak)))}
              icon={speech.speaking ? <VolumeX className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
            >
              {speech.speaking ? t("reg.stop") : t("common.listen")}
            </Button>
          ) : (
            <span className="text-[13px] text-muted">{t("reg.noVoice")}</span>
          ))}
      </div>

      {step === 0 && (
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">{t("reg.roleLegend")}</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                { v: "farmer", label: "reg.farmer", hint: "reg.farmerHint", Icon: Sprout },
                { v: "buyer", label: "reg.buyer", hint: "reg.buyerHint", Icon: ShoppingBasket },
              ] as const
            ).map(({ v, label, hint, Icon }) => {
              const on = role === v;
              return (
                <label
                  key={v}
                  className={`ctl relative flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-[18px] border-2 p-4 text-center has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-info has-[:focus-visible]:outline ${
                    on ? "border-forest bg-moss" : "border-line bg-surface hover:border-[#b9c6b3]"
                  }`}
                >
                  <input type="radio" name="role" className="sr-only" checked={on} onChange={() => setRole(v)} />
                  {on && <Check className="absolute right-3 top-3 size-6 text-forest" aria-hidden />}
                  <span className="inline-flex size-16 items-center justify-center rounded-full bg-forest text-white" aria-hidden>
                    <Icon className="size-8" />
                  </span>
                  <span className="text-[20px] font-bold">{t(label)}</span>
                  <span className="text-[15px] text-muted">{t(hint)}</span>
                </label>
              );
            })}
          </div>
          {errs.role && <p role="alert" className="text-[14px] font-medium text-danger">{t(errs.role)}</p>}
          {role === "buyer" && (
            <SelectField
              label={t("reg.buyerType")}
              value={buyerType}
              onChange={(e) => setBuyerType(e.target.value as BuyerType)}
              options={(Object.keys(BUYER_TYPE_LABELS) as BuyerType[]).map((value) => ({ value, label: f.buyerType(value) }))}
              hint={t("reg.buyerTypeHint")}
            />
          )}
        </fieldset>
      )}

      {step === 1 && (
        <div className="flex flex-col gap-4">
          <InputField label={t("reg.name")} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={err("name")} maxLength={60} />
          <InputField
            label={t("reg.area")}
            placeholder={t("reg.areaPlaceholder")}
            value={area}
            onChange={(e) => setArea(e.target.value)}
            error={err("area")}
            maxLength={80}
          />
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-4">
          <InputField
            label={t("auth.phone")}
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder={t("auth.phonePlaceholder")}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            error={err("phone")}
          />
          <InputField
            label={t("reg.newPin")}
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            error={err("pin")}
          />
          <InputField
            label={t("reg.pinAgain")}
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            value={pin2}
            onChange={(e) => setPin2(e.target.value)}
            error={err("pin2")}
          />
          <p className="text-[14px] text-muted">{t("reg.privacy")}</p>
        </div>
      )}

      <InlineError message={error ? f.error(error) : null} />

      <div className="flex gap-3">
        {step > 0 && (
          <Button variant="secondary" onClick={() => setStep((s) => s - 1)} icon={<ArrowLeft className="size-5" aria-hidden />}>
            {t("reg.back")}
          </Button>
        )}
        {step < 2 ? (
          <Button className="flex-1" onClick={next} icon={<ArrowRight className="size-5" aria-hidden />}>
            {t("reg.next")}
          </Button>
        ) : (
          <Button type="submit" className="flex-1" loading={busy} icon={<UserPlus className="size-5" aria-hidden />}>
            {t("reg.submit")}
          </Button>
        )}
      </div>

      <p className="text-center text-[16px] text-muted">
        {t("reg.haveAccount")}{" "}
        <Link href="/login" className="font-semibold text-forest underline underline-offset-4">
          {t("auth.loginBtn")}
        </Link>
      </p>
    </form>
  );
}
