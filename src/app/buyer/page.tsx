import type { Metadata } from "next";
import { BuyerDashboard } from "@/components/buyer/BuyerDashboard";
import { localizedTitle } from "../locale-server";

export function generateMetadata(): Promise<Metadata> {
  return localizedTitle("meta.title.buyer");
}

export default function BuyerPage() {
  return <BuyerDashboard />;
}
