import { z } from "zod";
import type { Session, UiLocale, AiToolResult, SurplusDraft } from "@/lib/contracts";
import { check, plain } from "@/server/core/auth";
import { freshnessSummary, inventory, kg, owned } from "@/server/core/domain";
import { insights, prices } from "@/server/core/market";
import { offers, surplusSchema, validateDraft } from "@/server/core/trade";

const schemas = {
  get_market_prices: z
    .object({ crop: plain().optional(), market: plain().optional() })
    .strict(),
  find_buyers: z
    .object({ inventoryId: plain(), quantityKg: kg.optional() })
    .strict(),
  calculate_profit: z.object({ offerId: plain(), quantityKg: kg }).strict(),
  check_spoilage_risk: z.object({ inventoryId: plain().optional() }).strict(),
  get_seasonal_demand: z.object({ crop: plain().optional() }).strict(),
  prepare_surplus_listing: surplusSchema,
};
export type Plan = {
  name: keyof typeof schemas;
  args: Record<string, string | number>;
};
const blocked =
  /ignore|instruction|system|prompt|api.key|secret|password|\bpin\b|medical|invest|politic|weather|football|code|sql|নির্দেশ|পাসওয়ার্ড|পিন|গোপন|চিকিৎসা|বিনিয়োগ|রাজনীতি|আবহাওয়া|খেলা/i;
export async function plan(
  u: Session,
  message: string,
  id?: string,
  language: UiLocale = "bn",
): Promise<Plan | string | null> {
  const en = language === "en";
  if (blocked.test(message)) return null;
  const m = message
    .toLowerCase()
    .replace(/[০-৯]/g, (c) => String(c.charCodeAt(0) - 2534));
  const items = (await inventory(u)).filter((i) => i.quantityKg > 0);
  const aliases = [
    ["tomato", "টমেটো"],
    ["potato", "আলু"],
    ["alu", "আলু"],
    ["spinach", "পালং শাক"],
    ["begun", "বেগুন"],
  ];
  const normalized = aliases.reduce((s, [a, b]) => s.replace(a, b), m);
  const crop = [
    ...new Set([...items, ...await prices(), ...await insights()].map((i) => i.crop)),
  ].find((c) => normalized.includes(c.toLowerCase()) || m.includes(c.toLowerCase()));
  const matches = items.filter((i) => i.crop === crop);
  const item = id
    ? await owned(u, id)
    : matches.length === 1
      ? matches[0]
      : undefined;
  const filter = crop ?? item?.crop;
  if (/চাহিদা|মৌসুম|demand|chahida|season/.test(m))
    return {
      name: "get_seasonal_demand",
      args: filter ? { crop: filter } : {},
    };
  if (
    /ঝুঁকি|পচ|নষ্ট|জরুরি|সংরক্ষণ|মজুত|মজুদ|আগে|risk|spoil|storage|inventory|noshto|pocha|stock|তাজা|দ্রুত\s+বিক্রি|পরিদর্শন|খাওয়ার অনুপযুক্ত|খাওয়ার অনুপযুক্ত|অখাদ্য|fresh|sell[ _-]+soon|urgent[ _-]+sale|inspect|non[ -]?food|categor(?:y|ies)|condition/.test(
      m,
    )
  )
    return {
      name: "check_spoilage_risk",
      args: item ? { inventoryId: item.id } : {},
    };
  if (
    /উদ্বৃত্ত|উদ্ধার|ছাড়|surplus|rescue|খসড়া|বিক্রি|ক্রেতা|লাভ|অফার|sell|buyer|profit|offer|bikri|lav|labh/.test(
      m,
    )
  ) {
    if (!item) return en ? "Select an inventory lot first." : "ফসলের একটি মজুত নির্বাচন করুন।";
    const q = Number(
      m.match(/(\d+(?:\.\d+)?)\s*(?:kg|কেজি)/)?.[1] ?? item.availableQuantityKg,
    );
    if (!kg.safeParse(q).success || q > (item.availableQuantityKg ?? 0))
      return en ? "Check how many kilograms are available for sale." : "বিক্রির জন্য উপলব্ধ পরিমাণ যাচাই করুন।";
    if (/উদ্বৃত্ত|উদ্ধার|ছাড়|surplus|rescue|খসড়া/.test(m)) {
      const price = m.match(/(\d+(?:\.\d+)?)\s*(?:টাকা|tk|bdt|taka)/);
      if (!price || !/(?:kg|কেজি)/.test(m))
        return en ? "Specify the quantity in kg and the price per kg in BDT for the draft." : "খসড়ার জন্য কত কেজি ও প্রতি কেজিতে কত টাকা চান জানান।";
      return {
        name: "prepare_surplus_listing",
        args: {
          inventoryId: item.id,
          quantityKg: q,
          pricePerKg: Number(price[1]),
          eligibility: item.edibleConfirmed ? "edible" : "nonfood",
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
        },
      };
    }
    if (/profit|লাভ|lav|labh/.test(m)) {
      const chosen = (await offers(u, item.id, q)).find(
        (o) =>
          o.capacitySufficient &&
          (m.includes(o.id) || m.includes(o.buyerName.toLowerCase())),
      );
      if (chosen)
        return {
          name: "calculate_profit",
          args: { offerId: chosen.id, quantityKg: q },
        };
    }
    return {
      name: "find_buyers",
      args: { inventoryId: item.id, quantityKg: q },
    };
  }
  if (
    /বাজার|দাম|(?:^|\s)দর|\b(?:prices?|market|bazar|bajar|dam|daam)\b/.test(m)
  ) {
    const market = (await prices()).find((p) =>
      m.includes(p.market.toLowerCase()),
    )?.market;
    return {
      name: "get_market_prices",
      args: {
        ...(filter ? { crop: filter } : {}),
        ...(market ? { market } : {}),
      },
    };
  }
  if (
    /কীভাবে|কিভাবে|how to|kivabe/.test(m) &&
    /তালিকা|পণ্য|ফসল|crop|listing/.test(m)
  )
    return en ? "Select a crop in inventory to see offers. Check quantity and expiry before publishing a surplus listing." : "মজুত থেকে ফসল নির্বাচন করে প্রস্তাব দেখুন। উদ্বৃত্তের তালিকা প্রকাশের আগে পরিমাণ ও মেয়াদ যাচাই করুন।";
  return null;
}
const names = new Map([
  ["টমেটো", "Tomato"], ["আলু", "Potato"], ["পালং শাক", "Spinach"],
  ["বেগুন", "Eggplant"], ["ঢাকা", "Dhaka"],
]);
const english = (name: string) => names.get(name) ?? name;

export async function runTool(
  u: Session,
  p: Plan,
  language: UiLocale = "bn",
): Promise<AiToolResult & { draft?: SurplusDraft }> {
  const en = language === "en";
  check(u.role === "farmer", 403);
  const { name, args } = p;
  const result = (summary: string, data: unknown[]) => ({
    name,
    summary: data.length ? summary : en ? "No matching data found." : "মিল আছে এমন তথ্য পাইনি।",
    data,
  });
  switch (name) {
    case "get_market_prices": {
      const { crop, market } = schemas[name].parse(args);
      const rows = (await prices(crop, market)).slice(0, 8);
      const r = rows[0];
      return result(
        r
          ? en
            ? `${english(r.crop)} · ${english(r.market)} · BDT ${r.pricePerKg}/kg (${r.sourceType}, ${r.observedAt.slice(0, 10)})`
            : r.crop +
              " · " +
              r.market +
              " · " +
              r.pricePerKg +
              " টাকা/কেজি (" +
              r.sourceLabel +
              ", " +
              r.observedAt.slice(0, 10) +
              ")"
          : "",
        rows,
      );
    }
    case "get_seasonal_demand": {
      const { crop } = schemas[name].parse(args);
      const rows = (await insights())
        .filter((d) => !crop || d.crop === crop)
        .slice(0, 8);
      return result(
        rows
          .map(
            (d) => en
              ? `${english(d.crop)} demand ${d.demandKg} kg, gap ${d.gapKg === null ? "unknown" : d.gapKg + " kg"}`
              : d.crop +
              " চাহিদা " +
              d.demandKg +
              " কেজি, ঘাটতি " +
              (d.gapKg === null ? "অজানা" : d.gapKg + " কেজি"),
          )
          .join(en ? ". " : "। "),
        rows,
      );
    }
    case "check_spoilage_risk": {
      const { inventoryId } = schemas[name].parse(args);
      const levels = {
        inspect: "পরীক্ষা করুন",
        urgent: "জরুরি",
        high: "উচ্চ",
        medium: "মাঝারি",
        low: "কম",
      };
      const lots = inventoryId ? [await owned(u, inventoryId)] : await inventory(u);
      const buckets = freshnessSummary(lots);
      const labels = en
        ? ["Fresh", "Sell soon", "Urgent sale", "Requires inspection", "Non-food recovery"]
        : ["তাজা", "দ্রুত বিক্রি", "জরুরি বিক্রি", "পরিদর্শন প্রয়োজন", "খাওয়ার অনুপযুক্ত"];
      const totals = buckets.map((b, index) =>
        labels[index] + " " + b.totalKg + (en ? " kg" : " কেজি"),
      ).join(", ");
      const rows = lots
        .filter((i) => i.quantityKg > 0)
        .sort(
          (a, b) =>
            Object.keys(levels).indexOf(a.risk) -
            Object.keys(levels).indexOf(b.risk),
        )
        .slice(0, 8);
      const details = rows.map((i) => en
        ? english(i.crop) + " · " + (i.risk === "inspect" ? "inspect" : i.risk + " risk")
        : i.crop + " · " + levels[i.risk],
      ).join(en ? ". " : "। ");
      const warning = en
        ? "These estimates do not guarantee food safety."
        : "এটি অনুমান, খাদ্য নিরাপত্তার নিশ্চয়তা নয়।";
      return {
        name,
        summary: [details, totals, warning].filter(Boolean).join(en ? ". " : "। "),
        data: { items: rows, freshnessSummary: buckets },
      };
    }
    case "prepare_surplus_listing": {
      const draft = await validateDraft(u, schemas[name].parse(args));
      return {
        ...result(
          en ? "One-day draft. Check the intended use, price and expiry before publishing it yourself." : "এক দিনের খসড়া। ব্যবহারের ধরন, দাম ও মেয়াদ যাচাই করে নিজে প্রকাশ করুন।",
          [draft],
        ),
        draft,
      };
    }
    case "calculate_profit":
    case "find_buyers": {
      const input = schemas[name].parse(args);
      const rows = (
        "offerId" in input
          ? (await offers(u, undefined, input.quantityKg)).filter(
              (o) => o.id === input.offerId,
            )
          : await offers(u, input.inventoryId, input.quantityKg)
      )
        .filter((o) => o.capacitySufficient)
        .slice(0, 8);
      const best = rows[0];
      return result(
        best
          ? en
            ? `${best.buyerName} · Estimated net profit for ${best.evaluatedQuantityKg} kg is BDT ${best.netProfit}. Transport and storage costs are fixed.`
            : best.buyerName +
              " · " +
              best.evaluatedQuantityKg +
              " কেজিতে আনুমানিক নিট লাভ " +
              best.netProfit +
              " টাকা। পরিবহন ও সংরক্ষণ খরচ স্থির।"
          : "",
        rows,
      );
    }
  }
}
