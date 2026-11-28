import type { Metadata } from "next";
import {
  Instrument_Serif,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import { ProofdeskProvider } from "@/components/proofdesk/ProofdeskContext";
import { TopNav } from "@/components/proofdesk/TopNav";
import { Footer } from "@/components/proofdesk/Footer";

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Proofdesk — Sponsor-Vetting Ops & Dual-Guardrail Telemetry",
  description:
    "Sponsor-vetting agent for SEA SaaS Weekly with Agent Vault zero-password sign-in, usebuy.ai x402 micropayments, and Altana EIP-7702 session revocation on Celo Mainnet.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable}`}
    >
      <body className="min-h-screen bg-canvas text-ink font-sans antialiased flex flex-col">
        <ProofdeskProvider>
          <TopNav />
          <main className="flex-1 w-full pt-14">
            <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-6">
              {children}
            </div>
          </main>
          <Footer />
        </ProofdeskProvider>
      </body>
    </html>
  );
}
