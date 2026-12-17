"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Clock3,
  Languages,
  LifeBuoy,
  MessagesSquare,
  Scale,
  ShoppingBasket,
  Sprout,
  Store,
  Warehouse,
} from "lucide-react";
import { LandingNav } from "@/components/landing/LandingNav";
import { Reveal } from "@/components/landing/Reveal";
import { LogoMark } from "@/components/brand/Logo";
import { LinkButton } from "@/components/ui/Button";
import { useFmt, useLocale, type MessageKey } from "@/lib/client/i18n";

const STEPS: { icon: typeof Scale; title: MessageKey; body: MessageKey }[] = [
  { icon: Scale, title: "landing.step1.title", body: "landing.step1.body" },
  { icon: LifeBuoy, title: "landing.step2.title", body: "landing.step2.body" },
  { icon: BarChart3, title: "landing.step3.title", body: "landing.step3.body" },
];

export function LandingContent() {
  const { t } = useLocale();
  const f = useFmt();
  return (
    <div className="min-h-dvh bg-bg">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-[12px] focus:bg-forest focus:px-4 focus:py-3 focus:text-white">
        {t("common.skipToMain")}
      </a>
      <LandingNav />

      <main id="main">
        {/* HERO — asymmetric editorial */}
        <section className="mx-auto grid w-full max-w-[1240px] grid-cols-1 items-center gap-8 px-4 pb-12 pt-6 sm:px-10 lg:grid-cols-12 lg:gap-10 lg:pb-20 lg:pt-10">
          <div className="lg:col-span-6">
            <p className="hero-reveal mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[15px] font-medium text-forest">
              <Sprout className="size-4" aria-hidden />
              {t("landing.hero.kicker")}
            </p>
            <h1 className="hero-reveal hero-reveal-2 text-[clamp(34px,7.4vw,62px)] font-bold leading-[1.22] tracking-tight text-ink">
              {t("landing.hero.title1")}
              <br />
              <span className="relative inline-block text-forest">
                {t("landing.hero.title2")}
                <svg className="absolute -bottom-1 left-0 h-3 w-full" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden>
                  <path d="M2 8 C60 2 140 2 198 7" stroke="#D5EB59" strokeWidth="6" fill="none" strokeLinecap="round" />
                </svg>
              </span>
            </h1>
            <p className="hero-reveal hero-reveal-3 mt-5 max-w-xl text-[18px] leading-relaxed text-muted sm:text-[19px]">{t("landing.hero.body")}</p>
            <div className="hero-reveal hero-reveal-3 mt-7 flex flex-col gap-3 sm:flex-row">
              <LinkButton href="/login?role=farmer" className="lift sm:min-w-64 text-[18px]" icon={<Sprout className="size-5" aria-hidden />}>
                {t("landing.cta.farmer")}
              </LinkButton>
              <LinkButton href="/login?role=buyer" variant="secondary" className="lift sm:min-w-56" icon={<ShoppingBasket className="size-5" aria-hidden />}>
                {t("landing.cta.buyer")}
              </LinkButton>
            </div>
            <p className="mt-4 text-[15px] text-muted">
              {t("landing.hero.new")}{" "}
              <Link href="/register" className="font-semibold text-forest underline underline-offset-4 hover:text-deep">
                {t("landing.hero.register")}
              </Link>
            </p>
          </div>

          <div className="relative lg:col-span-6">
            <div className="hero-reveal hero-reveal-2 overflow-hidden rounded-[28px] border border-line bg-surface">
              <Image src="/hero-field.svg" alt={t("landing.hero.imageAlt")} width={640} height={560} priority className="h-auto w-full" />
            </div>
            {/* Real app glimpse — clearly demo-labelled synthetic numbers */}
            <figure
              className="hero-reveal hero-reveal-3 relative -mt-20 ml-auto mr-3 w-[min(330px,88%)] rounded-[18px] border border-line bg-surface p-4 shadow-[0_12px_32px_-12px_rgba(18,41,29,0.35)] sm:mr-6 lg:absolute lg:-bottom-8 lg:-left-8 lg:mt-0 lg:mr-0"
              aria-label={t("landing.sample.aria")}
            >
              <figcaption className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[15px] font-bold text-ink">
                  {f.crop("tomato")} · {f.kg(100)}
                </span>
                <span className="rounded-full border border-[#EBD2AE] bg-[#FBF0E1] px-2 py-0.5 text-[12px] font-semibold text-amber">{t("landing.sample.badge")}</span>
              </figcaption>
              <ul className="flex flex-col gap-1.5 text-[14px]">
                <li className="flex items-center justify-between rounded-[10px] bg-moss px-3 py-2">
                  <span>
                    <span className="font-semibold text-forest">{t("landing.sample.buyerB")}</span> · {f.perKg(45)}
                  </span>
                  <span className="tabular font-bold text-forest">{t("landing.sample.net", { amount: f.bdt(2100) })}</span>
                </li>
                <li className="flex items-center justify-between px-3 py-1.5 text-muted">
                  <span>
                    {t("landing.sample.buyerC")} · {f.perKg(50)}
                  </span>
                  <span className="tabular">{t("landing.sample.net", { amount: f.bdt(1900) })}</span>
                </li>
                <li className="flex items-center justify-between px-3 py-1.5 text-muted">
                  <span>
                    {t("landing.sample.buyerA")} · {f.perKg(40)}
                  </span>
                  <span className="tabular">{t("landing.sample.net", { amount: f.bdt(1800) })}</span>
                </li>
              </ul>
              <p className="mt-2 text-[12.5px] leading-snug text-muted">{t("landing.sample.note")}</p>
            </figure>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how" aria-labelledby="how-title" className="scroll-mt-6 border-t border-line bg-surface">
          <div className="mx-auto w-full max-w-[1240px] px-4 py-14 sm:px-10 lg:py-20">
            <Reveal>
              <h2 id="how-title" className="max-w-2xl text-[clamp(28px,4.6vw,42px)] font-bold text-ink">
                {t("landing.how.title")}
              </h2>
            </Reveal>
            <ol className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <Reveal index={i} className="h-full">
                    <div className="flex h-full flex-col gap-3 rounded-[20px] border border-line bg-bg p-6">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex size-12 items-center justify-center rounded-[14px] bg-forest text-white" aria-hidden>
                          <s.icon className="size-6" />
                        </span>
                        <span className="text-[40px] font-bold leading-none text-line" aria-hidden>
                          {f.int(i + 1)}
                        </span>
                      </div>
                      <h3 className="text-[20px] font-bold text-ink">{t(s.title)}</h3>
                      <p className="text-[16px] leading-relaxed text-muted">{t(s.body)}</p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FARMER / BUYER VALUE — deep forest panel */}
        <section id="roles" aria-labelledby="roles-title" className="scroll-mt-6 bg-deep text-white">
          <div className="mx-auto grid w-full max-w-[1240px] grid-cols-1 gap-10 px-4 py-14 sm:px-10 lg:grid-cols-12 lg:py-20">
            <Reveal className="lg:col-span-5">
              <h2 id="roles-title" className="text-[clamp(28px,4.6vw,44px)] font-bold leading-tight">
                {t("landing.roles.title1")}
                <br />
                <span className="text-lime">{t("landing.roles.title2")}</span>
              </h2>
              <p className="mt-4 max-w-md text-[17px] leading-relaxed text-white/80">{t("landing.roles.body")}</p>
            </Reveal>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              <Reveal index={0}>
                <div className="h-full rounded-[20px] border border-white/15 bg-white/[0.04] p-6">
                  <p className="mb-4 inline-flex items-center gap-2 text-[18px] font-bold text-lime">
                    <Sprout className="size-5" aria-hidden /> {t("common.farmer")}
                  </p>
                  <ul className="flex flex-col gap-3 text-[16px] text-white/90">
                    <li className="flex gap-2.5"><Scale className="mt-1 size-5 shrink-0 text-lime" aria-hidden />{t("landing.roles.farmer1")}</li>
                    <li className="flex gap-2.5"><Clock3 className="mt-1 size-5 shrink-0 text-lime" aria-hidden />{t("landing.roles.farmer2")}</li>
                    <li className="flex gap-2.5"><MessagesSquare className="mt-1 size-5 shrink-0 text-lime" aria-hidden />{t("landing.roles.farmer3")}</li>
                  </ul>
                </div>
              </Reveal>
              <Reveal index={1}>
                <div className="h-full rounded-[20px] border border-white/15 bg-white/[0.04] p-6">
                  <p className="mb-4 inline-flex items-center gap-2 text-[18px] font-bold text-lime">
                    <Store className="size-5" aria-hidden /> {t("common.buyer")}
                  </p>
                  <ul className="flex flex-col gap-3 text-[16px] text-white/90">
                    <li className="flex gap-2.5"><ShoppingBasket className="mt-1 size-5 shrink-0 text-lime" aria-hidden />{t("landing.roles.buyer1")}</li>
                    <li className="flex gap-2.5"><Languages className="mt-1 size-5 shrink-0 text-lime" aria-hidden />{t("landing.roles.buyer2")}</li>
                    <li className="flex gap-2.5"><Warehouse className="mt-1 size-5 shrink-0 text-lime" aria-hidden />{t("landing.roles.buyer3")}</li>
                  </ul>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section aria-labelledby="cta-title" className="mx-auto w-full max-w-[1240px] px-4 py-14 sm:px-10 lg:py-20">
          <Reveal>
            <div className="flex flex-col items-start gap-6 rounded-[24px] border border-line bg-surface p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <h2 id="cta-title" className="text-[clamp(26px,4vw,36px)] font-bold text-ink">
                  {t("landing.final.title")}
                </h2>
                <p className="mt-2 text-[16px] text-muted">{t("landing.final.body")}</p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <LinkButton href="/login?role=farmer" icon={<Sprout className="size-5" aria-hidden />}>
                  {t("landing.cta.farmer")}
                </LinkButton>
                <LinkButton href="/login?role=buyer" variant="secondary" icon={<ArrowRight className="size-5" aria-hidden />}>
                  {t("landing.cta.buyer")}
                </LinkButton>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-2 px-4 py-6 text-[14px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <span className="inline-flex items-center gap-2">
            <LogoMark className="size-6" /> {t("landing.footer.brand")}
          </span>
          <span>{t("landing.footer.note")}</span>
        </div>
      </footer>
    </div>
  );
}
