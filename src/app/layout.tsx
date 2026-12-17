import type { Metadata, Viewport } from "next";
import { LocaleProvider } from "@/lib/client/i18n";
import { translate } from "@/lib/client/messages";
import { getServerLocale } from "./locale-server";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: translate(locale, "meta.title.home"),
    description: translate(locale, "meta.description"),
    icons: { icon: "/icon.svg" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#214C32",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Bengali is the default; the fs_locale cookie (set by the language toggle) selects English.
  const locale = await getServerLocale();
  return (
    <html lang={locale}>
      <body className="min-h-dvh antialiased">
        <LocaleProvider initialLocale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
