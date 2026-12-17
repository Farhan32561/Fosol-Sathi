import type { Metadata } from "next";
import { FarmerDashboard } from "@/components/farmer/FarmerDashboard";
import { localizedTitle } from "../locale-server";

export function generateMetadata(): Promise<Metadata> {
  return localizedTitle("meta.title.farmer");
}

export default function FarmerPage() {
  return <FarmerDashboard />;
}
