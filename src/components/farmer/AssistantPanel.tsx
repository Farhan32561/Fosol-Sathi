"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  Cloud,
  Cpu,
  Database,
  FileCheck2,
  HelpCircle,
  Languages,
  Laptop,
  RefreshCw,
  Send,
  ShieldAlert,
  Volume2,
} from "lucide-react";
import type { AiAssistInput, AiMode, AiResult, AiStatusResponse, InventoryItem, SurplusDraft } from "@/lib/contracts";
import { api } from "@/lib/client/api";
import { useFmt, useLocale, type MessageKey } from "@/lib/client/i18n";
import { useBanglaSpeech } from "@/lib/client/speech";
import { Button } from "@/components/ui/Button";
import { Card, SectionHeader } from "@/components/ui/Card";
import { DemoTag, Pill } from "@/components/ui/Badges";
import { ErrorState, Note } from "@/components/ui/States";

const CHIPS: MessageKey[] = ["ai.chip1", "ai.chip2", "ai.chip3", "ai.chip4", "ai.chip5"];

interface Turn {
  id: number;
  question: string;
  result?: AiResult;
  error?: unknown;
}

export function AssistantPanel({
  inventory,
  onApproveDraft,
}: {
  inventory: InventoryItem[];
  onApproveDraft: (draft: SurplusDraft) => void;
}) {
  const { t, locale } = useLocale();
  const f = useFmt();
  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [statusErr, setStatusErr] = useState<unknown>(null);
  const [mode, setMode] = useState<AiMode>("auto");
  const [inventoryId, setInventoryId] = useState("");
  const [text, setText] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pending, setPending] = useState(false);
  const seq = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const speech = useBanglaSpeech();

  async function loadStatus() {
    setStatusErr(null);
    try {
      const s = await api<AiStatusResponse>("/api/ai/status");
      setStatus(s);
      setMode((m) => (m === "cloud" && !s.geminiConfigured ? "auto" : m));
    } catch (err) {
      setStatusErr(err ?? new Error(""));
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [turns]);

  async function ask(q: string) {
    const question = q.trim();
    if (!question || pending) return;
    if (question.length > 500) return;
    const id = ++seq.current;
    setTurns((tt) => [...tt, { id, question }]);
    setText("");
    setPending(true);
    try {
      const body: AiAssistInput = { message: question, mode, inventoryId: inventoryId || undefined, language: locale };
      const result = await api<AiResult>("/api/ai/assist", { method: "POST", body });
      setTurns((tt) => tt.map((x) => (x.id === id ? { ...x, result } : x)));
    } catch (err) {
      setTurns((tt) => tt.map((x) => (x.id === id ? { ...x, error: err ?? new Error("") } : x)));
    } finally {
      setPending(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(text);
  }

  const modes: { v: AiMode; label: MessageKey; hint: MessageKey; icon: typeof Cpu; disabled?: boolean }[] = [
    { v: "auto", label: "ai.mode.auto", hint: "ai.mode.autoHint", icon: RefreshCw },
    { v: "local", label: "ai.mode.local", hint: "ai.mode.localHint", icon: Laptop, disabled: status ? !status.ollamaAvailable : false },
    { v: "cloud", label: "ai.mode.cloud", hint: "ai.mode.cloudHint", icon: Cloud, disabled: status ? !status.geminiConfigured : true },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Card labelledBy="ai-title">
        <SectionHeader id="ai-title" title={t("ai.title")} subtitle={t("ai.subtitle")} icon={<HelpCircle className="size-5" />} />

        {/* Provider status */}
        <div className="flex flex-wrap items-center gap-2 text-[14px]" aria-live="polite">
          {statusErr ? (
            <span className="inline-flex items-center gap-1 text-danger">
              <AlertCircle className="size-4" aria-hidden /> {t("ai.statusErr", { error: f.error(statusErr) })}
              <button type="button" onClick={loadStatus} className="ml-1 min-h-11 font-semibold underline underline-offset-2">
                {t("ai.checkAgain")}
              </button>
            </span>
          ) : !status ? (
            <span className="text-muted">{t("ai.statusLoading")}</span>
          ) : (
            <>
              <Pill tone={status.ollamaAvailable ? "forest" : "red"} icon={<Laptop className="size-3.5" aria-hidden />}>
                {status.ollamaAvailable ? t("ai.localOn") : t("ai.localOff")}
              </Pill>
              <Pill tone={status.geminiConfigured ? "blue" : "neutral"} icon={<Cloud className="size-3.5" aria-hidden />}>
                {status.geminiConfigured ? t("ai.geminiOn") : t("ai.geminiOff")}
              </Pill>
              {status.model && <span className="text-muted">{t("ai.model", { model: status.model })}</span>}
            </>
          )}
        </div>

        <fieldset className="mt-4">
          <legend className="mb-1.5 text-[16px] font-semibold">{t("ai.modeLegend")}</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {modes.map((m) => {
              const on = mode === m.v;
              return (
                <label
                  key={m.v}
                  className={`ctl flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-[12px] border-[1.5px] px-3 py-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-info ${
                    on ? "border-forest bg-moss" : "border-line bg-surface"
                  } ${m.disabled ? "cursor-not-allowed opacity-50" : ""}`}
                >
                  <input type="radio" name="ai-mode" className="size-5 accent-[#214C32]" checked={on} disabled={m.disabled} onChange={() => setMode(m.v)} />
                  <m.icon className="size-5 text-forest" aria-hidden />
                  <span className="flex flex-col leading-tight">
                    <span className="font-semibold">{t(m.label)}</span>
                    <span className="text-[13px] text-muted">{t(m.hint)}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </Card>

      {/* Conversation */}
      <Card className="flex flex-col gap-4" labelledBy="ai-conv">
        <h3 id="ai-conv" className="sr-only">
          {t("ai.convTitle")}
        </h3>
        {turns.length === 0 && (
          <div>
            <p className="mb-2 font-semibold">{t("ai.chipsIntro")}</p>
            <div className="flex flex-wrap gap-2">
              {CHIPS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => ask(t(c))}
                  disabled={pending}
                  className="ctl min-h-12 rounded-full border-[1.5px] border-line bg-bg px-4 py-2 text-left text-[15px] font-medium hover:border-forest hover:bg-moss"
                >
                  {t(c)}
                </button>
              ))}
            </div>
          </div>
        )}

        <ol className="flex flex-col gap-4" aria-live="polite">
          {turns.map((tn) => (
            <li key={tn.id} className="flex flex-col gap-2">
              <p className="ml-auto max-w-[85%] rounded-[16px] rounded-br-[4px] bg-forest px-4 py-2.5 text-white">{tn.question}</p>
              {!tn.result && !tn.error && (
                <div role="status" className="flex max-w-[85%] flex-col gap-2 rounded-[16px] border border-line bg-bg p-4">
                  <span className="text-[14px] text-muted">{t("ai.thinking")}</span>
                  <div className="skeleton h-4 w-3/4" aria-hidden />
                  <div className="skeleton h-4 w-1/2" aria-hidden />
                </div>
              )}
              {tn.error !== undefined && <ErrorState title={t("ai.noAnswer")} message={f.error(tn.error)} onRetry={() => ask(tn.question)} />}
              {tn.result && (
                <AnswerCard
                  result={tn.result}
                  inventory={inventory}
                  onApproveDraft={onApproveDraft}
                  speak={speech.available ? speech.speak : undefined}
                />
              )}
            </li>
          ))}
        </ol>
        <div ref={endRef} />

        <form onSubmit={onSubmit} className="flex flex-col gap-2 border-t border-line pt-4">
          {inventory.length > 0 && (
            <label className="flex flex-col gap-1 text-[15px]">
              <span className="font-semibold">{t("ai.whichCrop")}</span>
              <select className="field-input" value={inventoryId} onChange={(e) => setInventoryId(e.target.value)}>
                <option value="">{t("ai.allCrops")}</option>
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {f.crop(i.crop)} · {f.kg(i.quantityKg)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label htmlFor="ai-input" className="font-semibold">
            {t("ai.inputLabel")}
          </label>
          <div className="flex gap-2">
            <input
              id="ai-input"
              className="field-input flex-1"
              placeholder={t("ai.placeholder")}
              value={text}
              maxLength={500}
              onChange={(e) => setText(e.target.value)}
              enterKeyHint="send"
            />
            <Button type="submit" loading={pending} disabled={!text.trim()} aria-label={t("ai.sendAria")} icon={<Send className="size-5" aria-hidden />}>
              <span className="hidden sm:inline">{t("ai.send")}</span>
            </Button>
          </div>
        </form>
        <Note>{t("ai.note")}</Note>
      </Card>
    </div>
  );
}

function AnswerCard({
  result,
  inventory,
  onApproveDraft,
  speak,
}: {
  result: AiResult;
  inventory: InventoryItem[];
  onApproveDraft: (d: SurplusDraft) => void;
  speak?: (t: string) => boolean;
}) {
  const { t, locale } = useLocale();
  const f = useFmt();
  const ProviderIcon = result.provider === "ollama" ? Laptop : result.provider === "gemini" ? Cloud : result.provider === "rules" ? BookOpen : ShieldAlert;
  const tone = result.status === "ok" ? (result.provider === "rules" ? "amber" : "forest") : result.status === "refused" ? "blue" : "red";
  const draftInv = result.draft ? inventory.find((i) => i.id === result.draft!.inventoryId) : undefined;
  // Older backends omit `language`; their answers are Bengali.
  const answerLang = result.language ?? "bn";
  const canSpeak = !!speak && answerLang === "bn" && !!result.answerBn;

  return (
    <div className="flex max-w-full flex-col gap-3 rounded-[16px] rounded-bl-[4px] border border-line bg-bg p-4 sm:max-w-[92%]">
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone={tone} icon={<ProviderIcon className="size-3.5" aria-hidden />}>
          {t("ai.source", { provider: f.provider(result.provider) })}
        </Pill>
        {result.status === "ok" && <Pill tone="neutral">{t("ai.status.ok")}</Pill>}
        {result.status === "refused" && <Pill tone="blue">{t("ai.refused")}</Pill>}
        {result.status === "unavailable" && <Pill tone="red">{t("ai.unavailable")}</Pill>}
        {answerLang !== locale && (
          <Pill tone="neutral" icon={<Languages className="size-3.5" aria-hidden />}>
            {t("ai.otherLanguage")}
          </Pill>
        )}
        {result.isDemo && <DemoTag />}
        <span className="text-[13px] text-muted">{t("common.dataTime", { time: f.dateTime(result.dataAsOf) })}</span>
      </div>
      <p lang={answerLang} className="whitespace-pre-line text-[17px] leading-relaxed">
        {result.answerBn}
      </p>
      {canSpeak && (
        <Button variant="ghost" size="md" className="w-fit" onClick={() => speak!(result.answerBn)} icon={<Volume2 className="size-5" aria-hidden />}>
          {t("common.listen")}
        </Button>
      )}

      {result.toolResults?.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-muted">
            <Database className="size-4" aria-hidden /> {t("ai.basedOn")}
          </p>
          {result.toolResults.map((tr, i) => (
            <details key={`${tr.name}-${i}`} className="group rounded-[12px] border border-line bg-surface">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2">
                <span className="flex flex-col">
                  <span className="font-mono text-[12px] text-muted">{tr.name}</span>
                  <span lang={answerLang} className="text-[15px]">
                    {tr.summary}
                  </span>
                </span>
                <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="border-t border-line px-3 py-2">
                <ToolData data={tr.data} />
              </div>
            </details>
          ))}
        </div>
      )}

      {result.draft && (
        <div className="rounded-[14px] border-2 border-dashed border-forest bg-surface p-3">
          <p className="inline-flex items-center gap-1.5 font-semibold text-forest">
            <FileCheck2 className="size-5" aria-hidden /> {t("ai.draftTitle")}
          </p>
          <p className="tabular mt-1 text-[15px]">
            {f.crop(draftInv?.crop)} · {f.kg(result.draft.quantityKg)} · {f.perKg(result.draft.pricePerKg)} · {f.eligibility(result.draft.eligibility)} ·{" "}
            {t("ai.draftExpiry", { date: f.date(result.draft.expiresAt) })}
          </p>
          <Button className="mt-2 w-full sm:w-auto" onClick={() => onApproveDraft(result.draft!)} icon={<FileCheck2 className="size-5" aria-hidden />}>
            {t("ai.draftApprove")}
          </Button>
        </div>
      )}
    </div>
  );
}

/** Render tool data compactly: arrays of flat objects as a table, otherwise formatted JSON (plain text, never HTML). */
function ToolData({ data }: { data: unknown }) {
  const rows = Array.isArray(data) ? data : null;
  const flat =
    rows &&
    rows.length > 0 &&
    rows.length <= 20 &&
    rows.every((r) => r && typeof r === "object" && !Array.isArray(r) && Object.values(r).every((v) => v === null || typeof v !== "object"));
  if (flat) {
    const cols = Array.from(new Set(rows!.flatMap((r) => Object.keys(r as object)))).slice(0, 8);
    return (
      <div className="overflow-x-auto">
        <table className="tabular w-full text-left text-[13px]">
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c} className="whitespace-nowrap px-2 py-1 font-mono font-semibold text-muted">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows!.map((r, i) => (
              <tr key={i} className="border-t border-line">
                {cols.map((c) => (
                  <td key={c} className="whitespace-nowrap px-2 py-1">
                    {String((r as Record<string, unknown>)[c] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  let txt: string;
  try {
    txt = JSON.stringify(data, null, 2) ?? "—";
  } catch {
    txt = String(data);
  }
  return <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-[12px] text-ink">{txt.slice(0, 4000)}</pre>;
}
