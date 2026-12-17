"use client";

import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  FlaskConical,
  Leaf,
  Recycle,
  Search,
  Siren,
  Users,
} from "lucide-react";
import type { FreshnessCategory, PriceSourceType, RiskLevel } from "@/lib/contracts";
import { freshnessLabel, riskLabel, sourceLabel } from "@/lib/client/format";
import { useLocale } from "@/lib/client/i18n";
import type { ComponentType, ReactNode } from "react";

const RISK_STYLE: Record<RiskLevel, { cls: string; icon: ReactNode }> = {
  urgent: { cls: "bg-danger text-white", icon: <Siren className="size-4" aria-hidden /> },
  high: { cls: "bg-[#FBE9E7] text-danger border border-[#F2C4BE]", icon: <AlertTriangle className="size-4" aria-hidden /> },
  medium: { cls: "bg-[#FBF0E1] text-amber border border-[#EBD2AE]", icon: <Clock className="size-4" aria-hidden /> },
  low: { cls: "bg-moss text-forest border border-[#c3d6bb]", icon: <CheckCircle2 className="size-4" aria-hidden /> },
  inspect: { cls: "bg-[#E6EEF7] text-info border border-[#BFD0E4]", icon: <Search className="size-4" aria-hidden /> },
};

/** Risk status with icon + label (never colour alone). */
export function RiskBadge({ risk, size = "md" }: { risk: RiskLevel; size?: "sm" | "md" }) {
  const { locale } = useLocale();
  const s = RISK_STYLE[risk] ?? RISK_STYLE.inspect;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${s.cls} ${
        size === "sm" ? "px-2.5 py-0.5 text-[13px]" : "px-3 py-1 text-[14px]"
      }`}
    >
      {s.icon}
      {riskLabel(risk, locale)}
    </span>
  );
}

/** Visual tokens for the 5 freshness categories (shared by badge, filters and chart). */
export const FRESHNESS_STYLE: Record<
  FreshnessCategory,
  { badge: string; bar: string; dot: string; Icon: ComponentType<{ className?: string }> }
> = {
  fresh: { badge: "bg-moss text-forest border-[#c3d6bb]", bar: "#214C32", dot: "bg-forest", Icon: Leaf },
  sell_soon: { badge: "bg-[#FBF0E1] text-amber border-[#EBD2AE]", bar: "#A66312", dot: "bg-amber", Icon: Clock },
  urgent_sale: { badge: "bg-[#FBE9E7] text-danger border-[#F2C4BE]", bar: "#B42318", dot: "bg-danger", Icon: Siren },
  requires_inspection: { badge: "bg-[#E6EEF7] text-info border-[#BFD0E4]", bar: "#245991", dot: "bg-info", Icon: Search },
  nonfood_recovery: { badge: "bg-[#EFE9E1] text-[#5B4A36] border-[#D9CCBC]", bar: "#6B5640", dot: "bg-[#6B5640]", Icon: Recycle },
};

export function FreshnessBadge({ category, size = "md" }: { category: FreshnessCategory; size?: "sm" | "md" }) {
  const { locale } = useLocale();
  const s = FRESHNESS_STYLE[category] ?? FRESHNESS_STYLE.requires_inspection;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${s.badge} ${
        size === "sm" ? "px-2.5 py-0.5 text-[13px]" : "px-3 py-1 text-[14px]"
      }`}
    >
      <s.Icon className="size-4 shrink-0" aria-hidden />
      {freshnessLabel(category, locale)}
    </span>
  );
}

export function SourceTag({ sourceType, verified, label }: { sourceType: PriceSourceType; verified?: boolean; label?: string }) {
  const { locale } = useLocale();
  const map: Record<PriceSourceType, { cls: string; icon: ReactNode }> = {
    demo: { cls: "bg-[#FBF0E1] text-amber border-[#EBD2AE]", icon: <FlaskConical className="size-3.5" aria-hidden /> },
    community: { cls: "bg-[#E6EEF7] text-info border-[#BFD0E4]", icon: <Users className="size-3.5" aria-hidden /> },
    official: { cls: "bg-moss text-forest border-[#c3d6bb]", icon: <BadgeCheck className="size-3.5" aria-hidden /> },
  };
  const s = map[sourceType] ?? map.community;
  const text = sourceLabel(sourceType, locale, sourceType !== "official" || !!verified);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[13px] font-semibold ${s.cls}`}
      title={label}
    >
      {s.icon}
      {text}
    </span>
  );
}

export function DemoTag({ children }: { children?: ReactNode }) {
  const { t } = useLocale();
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#EBD2AE] bg-[#FBF0E1] px-2 py-0.5 text-[13px] font-semibold text-amber">
      <FlaskConical className="size-3.5" aria-hidden />
      {children ?? t("common.demoData")}
    </span>
  );
}

type Tone = "forest" | "amber" | "red" | "blue" | "neutral";
const TONES: Record<Tone, string> = {
  forest: "bg-moss text-forest",
  amber: "bg-[#FBF0E1] text-amber",
  red: "bg-[#FBE9E7] text-danger",
  blue: "bg-[#E6EEF7] text-info",
  neutral: "bg-[#EEF2EA] text-muted",
};

export function Pill({ tone = "neutral", icon, children }: { tone?: Tone; icon?: ReactNode; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${TONES[tone]}`}>
      {icon}
      {children}
    </span>
  );
}
