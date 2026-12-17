"use client";

import { useMemo, useState } from "react";
import { BarChart3, LifeBuoy, PackageCheck, ShoppingBasket } from "lucide-react";
import type { DashboardData, InventoryItem } from "@/lib/contracts";
import { useFmt, useLocale } from "@/lib/client/i18n";
import { useDashboard } from "@/lib/client/useDashboard";
import { AppShell, useHashTab, type ShellTab } from "@/components/shell/AppShell";
import { DashboardError, DashboardLoading, WrongRole } from "@/components/shell/DashboardStates";
import { ToastProvider, useToast } from "@/components/ui/Toast";
import { DemoTag } from "@/components/ui/Badges";
import { InventoryBrowse } from "./InventoryBrowse";
import { OfferForm } from "./OfferForm";
import { SurplusBoard } from "./SurplusBoard";
import { MyOffers } from "./MyOffers";
import { OrdersPanel } from "@/components/market/OrdersPanel";
import { DemandList } from "@/components/market/DemandPanel";
import { PricesPanel } from "@/components/market/PricesPanel";
import { WarehouseBoard } from "@/components/market/WarehouseBoard";

const TAB_IDS = ["market", "rescue", "orders", "plan"];

export function BuyerDashboard() {
  return (
    <ToastProvider>
      <BuyerInner />
    </ToastProvider>
  );
}

function BuyerInner() {
  const { t } = useLocale();
  const f = useFmt();
  const { state, reload, refreshing } = useDashboard("buyer");
  const [tab, go] = useHashTab(TAB_IDS, "market");
  const toast = useToast();
  const refresh = () => reload().catch((err) => toast.push("error", t("common.refreshFailed", { error: f.error(err) })));

  const tabs: ShellTab[] = useMemo(
    () => [
      { id: "market", label: t("buyer.tab.market"), icon: ShoppingBasket },
      { id: "rescue", label: t("buyer.tab.rescue"), icon: LifeBuoy },
      { id: "orders", label: t("buyer.tab.orders"), icon: PackageCheck },
      { id: "plan", label: t("buyer.tab.plan"), icon: BarChart3 },
    ],
    [t],
  );

  if (state.phase === "loading") return <DashboardLoading />;
  if (state.phase === "error") return <DashboardError message={state.message} onRetry={refresh} />;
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
      <BuyerContent data={state.data} tab={tab} refresh={refresh} />
    </AppShell>
  );
}

function BuyerContent({ data, tab, refresh }: { data: DashboardData; tab: string; refresh: () => void }) {
  const { t } = useLocale();
  const f = useFmt();
  const toast = useToast();
  const [offerItem, setOfferItem] = useState<InventoryItem | null>(null);
  const done = (msg: string) => {
    toast.push("success", msg);
    refresh();
  };
  const openOrders = data.orders.filter((o) => o.status === "accepted").length;

  return (
    <>
      <div className="mb-5">
        <h1 className="text-[clamp(24px,4.6vw,32px)] font-bold">
          {tab === "market" && t("buyer.h.market")}
          {tab === "rescue" && t("buyer.h.rescue")}
          {tab === "orders" && t("buyer.h.orders")}
          {tab === "plan" && t("buyer.h.plan")}
        </h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-[15px] text-muted">
          {data.session.name} · {f.buyerType(data.session.buyerType) || t("common.buyer")} · {t("common.dataTime", { time: f.dateTime(data.asOf) })}
          {data.dataMode === "demo" && <DemoTag />}
          {tab !== "orders" && openOrders > 0 && (
            <span className="font-semibold text-info">{t("buyer.pendingOrders", { n: f.int(openOrders) })}</span>
          )}
        </p>
      </div>

      {tab === "market" && (
        <div className="flex flex-col gap-5">
          <InventoryBrowse inventory={data.inventory} onOffer={setOfferItem} />
          <PricesPanel prices={data.prices} canQuote onCreated={done} />
        </div>
      )}
      {tab === "rescue" && <SurplusBoard surplus={data.surplus} session={data.session} onReserved={done} />}
      {tab === "orders" && (
        <div className="flex flex-col gap-5">
          <OrdersPanel orders={data.orders} ratings={data.ratings} role="buyer" onChanged={done} />
          <MyOffers offers={data.offers} />
        </div>
      )}
      {tab === "plan" && (
        <div className="flex flex-col gap-5">
          <DemandList demands={data.demands} ownUserId={data.session.userId} canCreate onCreated={done} />
          <PricesPanel prices={data.prices} canQuote onCreated={done} />
          <WarehouseBoard warehouses={data.warehouses} ownUserId={data.session.userId} onCreated={done} />
        </div>
      )}

      <OfferForm item={offerItem} onClose={() => setOfferItem(null)} onCreated={done} />
    </>
  );
}
