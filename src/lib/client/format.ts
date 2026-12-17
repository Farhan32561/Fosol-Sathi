import type {
  AiProvider,
  BuyerType,
  FreshnessCategory,
  PriceKind,
  PriceSourceType,
  ProduceCondition,
  RiskLevel,
  StorageType,
  SurplusEligibility,
  UiLocale,
  WarehouseKind,
  WarehousePeriod,
} from "@/lib/contracts";

/**
 * Locale-aware display formatting. Every helper takes an optional `locale` (default "bn"),
 * so existing Bengali call sites keep working unchanged.
 */

const TZ = "Asia/Dhaka";

const NUM: Record<UiLocale, Intl.NumberFormat> = {
  bn: new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 2 }),
  en: new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }),
};
const INT: Record<UiLocale, Intl.NumberFormat> = {
  bn: new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 0 }),
  en: new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }),
};

function loc(l: UiLocale | undefined): UiLocale {
  return l === "en" ? "en" : "bn";
}

export function bnNum(n: number | null | undefined, opts?: { int?: boolean }, locale: UiLocale = "bn"): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  const l = loc(locale);
  return (opts?.int ? INT[l] : NUM[l]).format(n);
}
/** Alias with locale first: fmtNum(n, "en", { int: true }). */
export function fmtNum(n: number | null | undefined, locale: UiLocale = "bn", opts?: { int?: boolean }): string {
  return bnNum(n, opts, locale);
}

/** BDT with ৳ sign, max 2 decimals (Bengali digits for "bn", ASCII for "en"). */
export function bdt(n: number | null | undefined, locale: UiLocale = "bn"): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  const sign = n < 0 ? "−" : "";
  return `${sign}৳${NUM[loc(locale)].format(Math.abs(Math.round(n * 100) / 100))}`;
}

export function kg(n: number | null | undefined, locale: UiLocale = "bn"): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return `${NUM[loc(locale)].format(n)} ${loc(locale) === "en" ? "kg" : "কেজি"}`;
}

export function perKg(n: number | null | undefined, locale: UiLocale = "bn"): string {
  return `${bdt(n, locale)}/${loc(locale) === "en" ? "kg" : "কেজি"}`;
}

/** Unit suffix for inputs. */
export function kgUnit(locale: UiLocale = "bn"): string {
  return loc(locale) === "en" ? "kg" : "কেজি";
}
export function perKgUnit(locale: UiLocale = "bn"): string {
  return loc(locale) === "en" ? "৳/kg" : "৳/কেজি";
}

function toDate(v: string | number | Date | null | undefined): Date | null {
  if (v === null || v === undefined || v === "") return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function bnDate(v: string | null | undefined, locale: UiLocale = "bn"): string {
  const d = toDate(v);
  if (!d) return "—";
  const l = loc(locale);
  return new Intl.DateTimeFormat(l === "en" ? "en-US" : "bn-BD", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(d);
}
export const fmtDate = bnDate;

export function bnDateTime(v: string | null | undefined, locale: UiLocale = "bn"): string {
  const d = toDate(v);
  if (!d) return "—";
  if (loc(locale) === "en") {
    return `${new Intl.DateTimeFormat("en-US", {
      timeZone: TZ,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(d)} (Dhaka)`;
  }
  return `${new Intl.DateTimeFormat("bn-BD", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(d)} (ঢাকা সময়)`;
}
export const fmtDateTime = bnDateTime;

/** Whole days between now and a date (negative = past). */
export function daysFromNow(v: string | null | undefined): number | null {
  const d = toDate(v);
  if (!d) return null;
  return Math.round((d.getTime() - Date.now()) / 86_400_000);
}

export function isPast(v: string | null | undefined): boolean {
  const d = toDate(v);
  return d ? d.getTime() < Date.now() : false;
}

/** yyyy-mm-dd for <input type="date"> in Asia/Dhaka. */
export function dateInputValue(offsetDays = 0, from: Date = new Date()): string {
  const d = new Date(from.getTime() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Convert a date input (yyyy-mm-dd) to ISO at end of that day in Dhaka (+06:00). */
export function dateInputToIsoEndOfDay(v: string): string {
  return new Date(`${v}T23:59:00+06:00`).toISOString();
}
/** Convert a date input (yyyy-mm-dd) to ISO at start of that day in Dhaka (+06:00). */
export function dateInputToIsoStart(v: string): string {
  return new Date(`${v}T08:00:00+06:00`).toISOString();
}
export function isoToDateInput(v: string | null | undefined): string {
  const d = toDate(v);
  return d ? dateInputValue(0, d) : "";
}

/** Convert Bengali digits (০-৯) to ASCII so phone/PIN/number inputs accept both. */
export function toAsciiDigits(s: string): string {
  return s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
}

/** Parse a user-typed number (Bengali or ASCII digits). Returns NaN when invalid/empty. */
export function parseNum(s: string): number {
  const t = toAsciiDigits(s).replace(/,/g, "").trim();
  if (t === "") return NaN;
  return Number(t);
}

/* ---------- Labels (bn default, en alternative) ---------- */

export const CROP_LABELS: Record<string, string> = {
  tomato: "টমেটো",
  potato: "আলু",
  onion: "পেঁয়াজ",
  rice: "চাল",
  paddy: "ধান",
  eggplant: "বেগুন",
  brinjal: "বেগুন",
  cabbage: "বাঁধাকপি",
  cauliflower: "ফুলকপি",
  chili: "মরিচ",
  chilli: "মরিচ",
  "green chili": "কাঁচা মরিচ",
  cucumber: "শসা",
  pumpkin: "মিষ্টি কুমড়া",
  mango: "আম",
  banana: "কলা",
  lentil: "মসুর ডাল",
  garlic: "রসুন",
  spinach: "পালং শাক",
  carrot: "গাজর",
  jute: "পাট",
  wheat: "গম",
  maize: "ভুট্টা",
  corn: "ভুট্টা",
};

export const CROP_LABELS_EN: Record<string, string> = {
  tomato: "Tomato",
  potato: "Potato",
  onion: "Onion",
  rice: "Rice",
  paddy: "Paddy",
  eggplant: "Eggplant",
  brinjal: "Eggplant",
  cabbage: "Cabbage",
  cauliflower: "Cauliflower",
  chili: "Chili",
  chilli: "Chili",
  "green chili": "Green chili",
  cucumber: "Cucumber",
  pumpkin: "Pumpkin",
  mango: "Mango",
  banana: "Banana",
  lentil: "Lentil",
  garlic: "Garlic",
  spinach: "Spinach",
  carrot: "Carrot",
  jute: "Jute",
  wheat: "Wheat",
  maize: "Maize",
  corn: "Maize",
};

/** Bengali crop name → English key (first key wins), so farmer-typed Bangla names translate too. */
const BN_TO_KEY: Record<string, string> = Object.entries(CROP_LABELS).reduce<Record<string, string>>((m, [key, bn]) => {
  if (!(bn in m)) m[bn] = key;
  return m;
}, {});

export function cropLabel(crop: string | null | undefined, locale: UiLocale = "bn"): string {
  if (!crop) return "—";
  const raw = crop.trim();
  const key = raw.toLowerCase();
  if (loc(locale) === "en") {
    if (CROP_LABELS_EN[key]) return CROP_LABELS_EN[key];
    const k = BN_TO_KEY[raw];
    return k ? CROP_LABELS_EN[k] ?? raw : crop;
  }
  return CROP_LABELS[key] ?? crop;
}

/** Crop name suggestions for the "add crop" datalist in the active language. */
export function cropSuggestions(locale: UiLocale = "bn"): string[] {
  return Array.from(new Set(Object.values(loc(locale) === "en" ? CROP_LABELS_EN : CROP_LABELS)));
}

export const RISK_LABELS: Record<RiskLevel, string> = {
  urgent: "জরুরি",
  high: "উচ্চ ঝুঁকি",
  medium: "মাঝারি ঝুঁকি",
  low: "কম ঝুঁকি",
  inspect: "পরিদর্শন দরকার",
};
export const RISK_LABELS_EN: Record<RiskLevel, string> = {
  urgent: "Urgent",
  high: "High risk",
  medium: "Medium risk",
  low: "Low risk",
  inspect: "Needs inspection",
};

export const RISK_ORDER: Record<RiskLevel, number> = { urgent: 0, high: 1, inspect: 2, medium: 3, low: 4 };

export const FRESHNESS_LABELS: Record<FreshnessCategory, string> = {
  fresh: "তাজা",
  sell_soon: "দ্রুত বিক্রি প্রয়োজন",
  urgent_sale: "জরুরি বিক্রি",
  requires_inspection: "পরিদর্শন প্রয়োজন",
  nonfood_recovery: "খাওয়ার অনুপযুক্ত",
};
export const FRESHNESS_LABELS_EN: Record<FreshnessCategory, string> = {
  fresh: "Fresh",
  sell_soon: "Sell Soon",
  urgent_sale: "Urgent Sale",
  requires_inspection: "Requires Inspection",
  nonfood_recovery: "Non-food Recovery",
};

export const STORAGE_LABELS: Record<StorageType, string> = {
  ambient: "সাধারণ তাপমাত্রা",
  cool: "ঠান্ডা ঘর",
  cold: "হিমাগার",
};
export const STORAGE_LABELS_EN: Record<StorageType, string> = {
  ambient: "Room temperature",
  cool: "Cool room",
  cold: "Cold storage",
};

export const CONDITION_LABELS: Record<ProduceCondition, string> = {
  good: "ভালো",
  damaged: "ক্ষতিগ্রস্ত",
  unknown: "অজানা",
};
export const CONDITION_LABELS_EN: Record<ProduceCondition, string> = {
  good: "Good",
  damaged: "Damaged",
  unknown: "Unknown",
};

export const BUYER_TYPE_LABELS: Record<BuyerType, string> = {
  wholesaler: "পাইকারি ক্রেতা",
  retailer: "খুচরা বিক্রেতা",
  restaurant: "রেস্তোরাঁ",
  processor: "প্রক্রিয়াজাতকারী",
  nonfood_recycler: "অখাদ্য রিসাইক্লার",
  international: "বিদেশি ক্রেতা",
  warehouse_provider: "গুদাম সরবরাহকারী",
};
export const BUYER_TYPE_LABELS_EN: Record<BuyerType, string> = {
  wholesaler: "Wholesaler",
  retailer: "Retailer",
  restaurant: "Restaurant",
  processor: "Processor",
  nonfood_recycler: "Non-food recycler",
  international: "International buyer",
  warehouse_provider: "Warehouse provider",
};

export const ELIGIBILITY_LABELS: Record<SurplusEligibility, string> = {
  edible: "খাওয়ার উপযোগী",
  nonfood: "শুধু অখাদ্য ব্যবহার",
};
export const ELIGIBILITY_LABELS_EN: Record<SurplusEligibility, string> = {
  edible: "Edible",
  nonfood: "Non-food use only",
};

export const PRICE_KIND_LABELS: Record<PriceKind, string> = {
  wholesale: "পাইকারি",
  retail: "খুচরা",
};
export const PRICE_KIND_LABELS_EN: Record<PriceKind, string> = {
  wholesale: "Wholesale",
  retail: "Retail",
};

export const SOURCE_LABELS: Record<PriceSourceType, string> = {
  demo: "ডেমো তথ্য",
  community: "কমিউনিটি তথ্য (অযাচাইকৃত)",
  official: "সরকারি উৎস",
};
export const SOURCE_LABELS_EN: Record<PriceSourceType, string> = {
  demo: "Demo data",
  community: "Community data (unverified)",
  official: "Official source",
};
const UNVERIFIED_OFFICIAL: Record<UiLocale, string> = {
  bn: "সরকারি উৎস (অযাচাইকৃত)",
  en: "Official source (unverified)",
};

export const WAREHOUSE_KIND_LABELS: Record<WarehouseKind, string> = {
  seek: "জায়গা খুঁজছেন",
  offer: "ভাড়া দিচ্ছেন",
};
export const WAREHOUSE_KIND_LABELS_EN: Record<WarehouseKind, string> = {
  seek: "Looking for space",
  offer: "Space for rent",
};

export const PERIOD_LABELS: Record<WarehousePeriod, string> = {
  day: "দিন",
  month: "মাস",
};
export const PERIOD_LABELS_EN: Record<WarehousePeriod, string> = {
  day: "day",
  month: "month",
};

export const PROVIDER_LABELS: Record<AiProvider, string> = {
  ollama: "Gemma (লোকাল)",
  gemini: "Gemini (অনলাইন)",
  rules: "নিয়মভিত্তিক হিসাব (AI নয়)",
  none: "কোনো মডেল নয়",
};
export const PROVIDER_LABELS_EN: Record<AiProvider, string> = {
  ollama: "Gemma (local)",
  gemini: "Gemini (online)",
  rules: "Rule-based calculation (not AI)",
  none: "No model",
};

/** Free-text warehouse storageType: known English keys map to a label; anything else shows as typed. */
const WAREHOUSE_STORAGE: Record<UiLocale, Record<string, string>> = {
  bn: { cold: "হিমাগার", cool: "শীতল গুদাম", ambient: "সাধারণ গুদাম" },
  en: { cold: "Cold storage", cool: "Cool warehouse", ambient: "Ambient warehouse" },
};

function pick<K extends string>(bn: Record<K, string>, en: Record<K, string>, k: string | null | undefined, locale: UiLocale): string {
  if (!k) return "";
  const map = loc(locale) === "en" ? en : bn;
  return map[k as K] ?? k;
}

export const riskLabel = (r: RiskLevel | string, locale: UiLocale = "bn") => pick(RISK_LABELS, RISK_LABELS_EN, r, locale);
export const freshnessLabel = (c: FreshnessCategory | string, locale: UiLocale = "bn") =>
  pick(FRESHNESS_LABELS, FRESHNESS_LABELS_EN, c, locale);
export const storageLabel = (s: StorageType | string, locale: UiLocale = "bn") => pick(STORAGE_LABELS, STORAGE_LABELS_EN, s, locale);
export const conditionLabel = (c: ProduceCondition | string, locale: UiLocale = "bn") =>
  pick(CONDITION_LABELS, CONDITION_LABELS_EN, c, locale);
export function buyerTypeLabel(t: string | null | undefined, locale: UiLocale = "bn"): string {
  return pick(BUYER_TYPE_LABELS, BUYER_TYPE_LABELS_EN, t, locale);
}
export const eligibilityLabel = (e: SurplusEligibility | string, locale: UiLocale = "bn") =>
  pick(ELIGIBILITY_LABELS, ELIGIBILITY_LABELS_EN, e, locale);
export const priceKindLabel = (k: PriceKind | string, locale: UiLocale = "bn") => pick(PRICE_KIND_LABELS, PRICE_KIND_LABELS_EN, k, locale);
/** Price source badge text; unverified "official" is always labelled as unverified. */
export function sourceLabel(s: PriceSourceType | string, locale: UiLocale = "bn", verified = true): string {
  if (s === "official" && !verified) return UNVERIFIED_OFFICIAL[loc(locale)];
  return pick(SOURCE_LABELS, SOURCE_LABELS_EN, s, locale);
}
export const warehouseKindLabel = (k: WarehouseKind | string, locale: UiLocale = "bn") =>
  pick(WAREHOUSE_KIND_LABELS, WAREHOUSE_KIND_LABELS_EN, k, locale);
export const periodLabel = (p: WarehousePeriod | string, locale: UiLocale = "bn") => pick(PERIOD_LABELS, PERIOD_LABELS_EN, p, locale);
export const providerLabel = (p: AiProvider | string, locale: UiLocale = "bn") => pick(PROVIDER_LABELS, PROVIDER_LABELS_EN, p, locale);
export function warehouseStorageLabel(raw: string, locale: UiLocale = "bn"): string {
  return WAREHOUSE_STORAGE[loc(locale)][raw.trim().toLowerCase()] ?? raw;
}

/** All known source badge texts across both languages (used to hide duplicate source labels). */
export const ALL_SOURCE_BADGE_TEXTS: string[] = [
  ...Object.values(SOURCE_LABELS),
  ...Object.values(SOURCE_LABELS_EN),
  UNVERIFIED_OFFICIAL.bn,
  UNVERIFIED_OFFICIAL.en,
];
