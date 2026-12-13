import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { getLang } from "@/lib/lang";
import { langDir } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "Paradise VoteRoll — Voter Management System",
  description:
    "Professional bilingual (English/Urdu) voter registry with CNIC/NADRA verification, biometrics, constituency transfers, granular role security, audit trail and A4 reporting (Screen, PDF, CSV, Excel).",
  icons: { icon: "/logo.svg" },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Server-render the document direction so Urdu users never see an LTR flash.
  const lang = await getLang();
  return (
    <html lang={lang} dir={langDir(lang)}>
      <body className="bg-slate-100 font-sans text-slate-900 antialiased">{children}</body>
    </html>
  );
}
