import type { Metadata } from "next";
import { LandingContent } from "@/components/landing/LandingContent";
import { localizedTitle } from "./locale-server";

export function generateMetadata(): Promise<Metadata> {
  return localizedTitle("meta.title.home");
}

export default function LandingPage() {
  return <LandingContent />;
}
