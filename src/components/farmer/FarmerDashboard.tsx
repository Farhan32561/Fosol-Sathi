"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BarChart3, HelpCircle, MessagesSquare, Plus, Scale, Siren, Sprout } from "lucide-react";
import type { DashboardData, InventoryItem, SurplusDraft } from "@/lib/contracts";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { useDashboard } from "@/lib/client/useDashboard";
import { AppShell, useHashTab, type ShellTab } from "@/components/shell/AppShell";
import { DashboardError, DashboardLoading, WrongRole } from "@/components/shell/DashboardStates";
import { ToastProvider, useToast } from "@/components/ui/Toast";
import { DemoTag } from "@/components/ui/Badges";
import type { FreshnessFilterValue } from "@/components/ui/FreshnessFilter";
import { InventoryForm } from "./InventoryForm";
import { InventoryList, sortByRisk } from "./InventoryList";
import { OfferComparison } from "./OfferComparison";
import { SurplusForm, type SurplusFormState } from "./SurplusForm";
import { SurplusList } from "./SurplusList";
import { AssistantPanel } from "./AssistantPanel";
import { FreshnessDistributionChart } from "./FreshnessDistributionChart";
import { SplitLotModal } from "./SplitLotModal";
import { OrdersPanel, RatingsReceived } from "@/components/market/OrdersPanel";
import { DemandGap, DemandList } from "@/components/market/DemandPanel";
import { PricesPanel } from "@/components/market/PricesPanel";
import { WarehouseBoard } from "@/components/market/WarehouseBoard";

const TAB_IDS = ["home", "sell", "assistant", "market"];

export function FarmerDashboard() {
  return (
    <ToastProvider>
      <FarmerInner />
    </ToastProvider>
  );
}

function FarmerInner() {
  const { state, reload, refreshing } = useDashboard("farmer");
  const [tab, go] = useHashTab(TAB_IDS, "home");
  const toast = useToast();
  const { t } = useLocale();
  const f = useFmt();

  const tabs: ShellTab[] = useMemo(
    () => [
      { id: "home", label: t("farmer.tab.home"), icon: Sprout },
      { id: "sell", label: t("farmer.tab.sell"), icon: Scale },
      { id: "assistant", label: t("farmer.tab.assistant"), icon: HelpCircle },
      { id: "market", label: t("farmer.tab.market"), icon: BarChart3 },
    ],
    [t],
  );

  const refresh = () => reload().catch((err) => toast.push("error", t("common.refreshFailed", { error: f.error(err) })));

  if (state.phase === "loading") return <DashboardLoading />;
  if (state.phase === "error") return <DashboardError message={state.message} error={state.error} onRetry={refresh} />;
  if (state.phase === "wrong-role") return <WrongRole actualRole={state.actualRole} />;

  return (
    <AppShell
      session={state.data.session}
      tabs={tabs}
      active={tab}
      onTab={go}
      onRefresh={refresh}
      refreshing={refreshing}
      dataMode={state.data.dataMode}
    >
      <FarmerContent data={state.data} tab={tab} go={go} refresh={refresh} />
    </AppShell>
  );
}

function FarmerContent({
  data,
  tab,
  go,
  refresh,
}: {
  data: DashboardData;
  tab: string;
  go: (id: string) => void;
  refresh: () => void;
}) {
  const toast = useToast();
  const { t } = useLocale();
  const f = useFmt();
  const [invForm, setInvForm] = useState<{ open: boolean; item?: InventoryItem | null }>({ open: false });
  const [surplusForm, setSurplusForm] = useState<SurplusFormState>({ open: false });
  const [splitItem, setSplitItem] = useState<InventoryItem | null>(null);
  const [freshFilter, setFreshFilter] = useState<FreshnessFilterValue>("all");
  const [sellId, setSellId] = useState<string | null>(() => {
    const withOffers = data.inventory.find((i) => data.offers.some((o) => o.inventoryId === i.id && o.status === "open"));
    return withOffers?.id ?? data.inventory[0]?.id ?? null;
  });

  const offerCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const o of data.offers) if (o.status === "open") m[o.inventoryId] = (m[o.inventoryId] ?? 0) + 1;
    return m;
  }, [data.offers]);

  // Only stock that is still sellable (not fully reserved by rescue listings) counts as actionable.
  const urgent = sortByRisk(data.inventory).filter(
    (i) => (i.risk === "urgent" || i.risk === "high") && (i.availableQuantityKg ?? i.quantityKg) > 0,
  );
  const done = (msg: string) => {
    toast.push("success", msg);
    refresh();
  };

  const firstName = data.session.name.split(" ")[0];
  const reloadKey = data.asOf;

  return (
    <>
      {tab === "home" && (
        <div className="flex flex-col gap-5">
          <div>
            <h1 className="text-[clamp(26px,5vw,34px)] font-bold">{t("farmer.greeting", { name: firstName })}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-[15px] text-muted">
              {t("common.dataTime", { time: f.dateTime(data.asOf) })}
              {data.dataMode === "demo" && <DemoTag />}
            </p>
          </div>

          {/* Big action tiles */}
          <nav aria-label={t("farmer.quickAria")} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Tile icon={Scale} label={t("farmer.tile.sell")} onClick={() => go("sell")} primary />
            <Tile icon={Plus} label={t("farmer.tile.add")} onClick={() => setInvForm({ open: true, item: null })} />
            <Tile icon={Siren} label={t("farmer.tile.urgent")} onClick={() => setSurplusForm({ open: true, inventoryId: urgent[0]?.id })} danger />
            <Tile icon={BarChart3} label={t("farmer.tile.demand")} onClick={() => go("market")} />
            <Link
              href="/messages"
              className="ctl lift flex min-h-[96px] flex-col items-start justify-between gap-2 rounded-[18px] border border-line bg-surface p-4 font-bold hover:border-forest"
            >
              <MessagesSquare className="size-7 text-forest" aria-hidden />
              <span className="text-[17px]">{t("common.messages")}</span>
            </Link>
          </nav>

          {urgent.length > 0 && (
            <div role="status" className="flex flex-col gap-3 rounded-[18px] border border-[#F2C4BE] bg-[#FDF3F2] p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2 text-[16px]">
                <Siren className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
                <span>
                  <strong>{t("farmer.urgentBanner", { count: f.int(urgent.length) })}</strong>{" "}
                  {urgent.map((u) => f.crop(u.crop)).join(", ")}
                  {t("farmer.urgentTail")}
                </span>
              </p>
              <button
                type="button"
                onClick={() => setSurplusForm({ open: true, inventoryId: urgent[0].id })}
                className="ctl inline-flex min-h-12 shrink-0 items-center justify-center rounded-[12px] bg-danger px-4 font-semibold text-white hover:bg-[#8f1c13]"
              >
                {t("farmer.listRescue")}
              </button>
            </div>
          )}

          <FreshnessDistributionChart
            summary={data.freshnessSummary}
            inventory={data.inventory}
            active={freshFilter}
            onSelect={(c) => {
              setFreshFilter(c);
              const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              requestAnimationFrame(() =>
                document.getElementById("inv-title")?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" }),
              );
            }}
          />

          <InventoryList
            inventory={data.inventory}
            surplus={data.surplus}
            offerCounts={offerCounts}
            filter={freshFilter}
            onFilter={setFreshFilter}
            onAdd={() => setInvForm({ open: true, item: null })}
            onEdit={(item) => setInvForm({ open: true, item })}
            onSell={(item) => {
              setSellId(item.id);
              go("sell");
            }}
            onRescue={(item) => setSurplusForm({ open: true, inventoryId: item.id })}
            onSplit={(item) => setSplitItem(item)}
          />
          <OrdersPanel orders={data.orders} ratings={data.ratings} role="farmer" onChanged={done} />
        </div>
      )}

      {tab === "sell" && (
        <div className="flex flex-col gap-5">
          <h1 className="text-[clamp(26px,5vw,32px)] font-bold">{t("farmer.sellTitle")}</h1>
          <OfferComparison
            inventory={data.inventory}
            surplus={data.surplus}
            selectedId={sellId}
            onSelect={setSellId}
            onAccepted={done}
            reloadKey={reloadKey}
          />
          <SurplusList surplus={data.surplus} onNew={() => setSurplusForm({ open: true, inventoryId: sellId ?? undefined })} />
          <OrdersPanel orders={data.orders} ratings={data.ratings} role="farmer" onChanged={done} />
        </div>
      )}

      {tab === "assistant" && (
        <div className="flex flex-col gap-5">
          <h1 className="text-[clamp(26px,5vw,32px)] font-bold">{t("farmer.assistantTitle")}</h1>
          <AssistantPanel
            inventory={data.inventory}
            onApproveDraft={(draft: SurplusDraft) => setSurplusForm({ open: true, draft, fromAi: true })}
          />
        </div>
      )}

      {tab === "market" && (
        <div className="flex flex-col gap-5">
          <h1 className="text-[clamp(26px,5vw,32px)] font-bold">{t("farmer.marketTitle")}</h1>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <DemandGap insights={data.demandInsights} />
            <PricesPanel prices={data.prices} />
          </div>
          <DemandList demands={data.demands} />
          <WarehouseBoard warehouses={data.warehouses} ownUserId={data.session.userId} onCreated={done} />
          <RatingsReceived ratings={data.ratings} />
        </div>
      )}

      <InventoryForm open={invForm.open} item={invForm.item} onClose={() => setInvForm({ open: false })} onSaved={done} />
      <SurplusForm
        state={surplusForm}
        inventory={data.inventory}
        surplus={data.surplus}
        onClose={() => setSurplusForm({ open: false })}
        onSaved={done}
      />
      <SplitLotModal item={splitItem} surplus={data.surplus} onClose={() => setSplitItem(null)} onSplit={done} />
    </>
  );
}

function Tile({
  icon: Icon,
  label,
  onClick,
  primary,
  danger,
}: {
  icon: typeof Scale;
  label: string;
  onClick: () => void;
  primary?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`ctl lift flex min-h-[96px] flex-col items-start justify-between gap-2 rounded-[18px] border p-4 text-left font-bold ${
        primary
          ? "border-forest bg-forest text-white hover:bg-deep"
          : danger
            ? "border-[#F2C4BE] bg-[#FDF3F2] text-danger hover:border-danger"
            : "border-line bg-surface hover:border-forest"
      }`}
    >
      <Icon className={`size-7 ${primary ? "text-lime" : danger ? "text-danger" : "text-forest"}`} aria-hidden />
      <span className="text-[17px]">{label}</span>
    </button>
  );
}
