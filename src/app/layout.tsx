import type { Metadata, Viewport } from "next";
import { Noto_Sans_Georgian } from "next/font/google";
import { Providers } from "@/components/providers";
import { getI18n } from "@/lib/i18n/server";
import "./globals.css";

const georgian = Noto_Sans_Georgian({ subsets: ["georgian", "latin"], variable: "--font-georgian", display: "swap" });

export const viewport: Viewport = { themeColor: "#0f766e" };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: { default: t.brand, template: `%s · ${t.brand}` }, description: t.tagline, icons: "/icon.svg" };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale } = await getI18n();
  return (
    <html lang={locale} className={georgian.variable}>
      <body className="font-sans">
        <Providers locale={locale}>{children}</Providers>
      </body>
    </html>
  );
}
