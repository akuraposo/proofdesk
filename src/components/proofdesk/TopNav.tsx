"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShieldCheck,
  ShieldAlert,
  RotateCcw,
  X,
  Lock,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { useProofdesk } from "./ProofdeskContext";

const NAV_ITEMS = [
  { label: "Command Desk", href: "/", match: (p: string) => p === "/" },
  {
    label: "Policy Studio",
    href: "/policy",
    match: (p: string) => p.startsWith("/policy"),
  },
  {
    label: "Kill-Switch Proof",
    href: "/proof",
    match: (p: string) => p.startsWith("/proof"),
  },
  {
    label: "Public Dossier",
    href: "/dossier/acmecloud",
    match: (p: string) => p.startsWith("/dossier"),
  },
];

export function TopNav() {
  const pathname = usePathname();
  const {
    policy,
    ledger,
    liveConfigured,
    revokingSession,
    revokeModalOpen,
    setRevokeModalOpen,
    toggleAltanaSession,
    lastRevokeReceipt,
  } = useProofdesk();

  const [mode, setMode] = useState<"preview" | "live">("preview");
  const [pin, setPin] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const isRevoked = !policy.altanaSessionActive;

  async function handleConfirmToggle() {
    setFeedback(null);
    const action = isRevoked ? "restore" : "revoke";
    const receipt = await toggleAltanaSession(action, {
      mode,
      pin: mode === "live" ? pin : undefined,
    });
    if (receipt) {
      setFeedback(receipt.message);
      if (mode === "preview") {
        setPin("");
      }
    }
  }

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 bg-canvas/95 backdrop-blur-md border-b border-hairline">
        <div className="h-14 max-w-[1320px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-2 lg:gap-3">
          {/* Left: Wordmark + ERC-8004 Badge (subtitle only on 2xl so 1024px/1280px never overlap) */}
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <Link
              href="/"
              className="flex items-center gap-2 shrink-0 group focus:outline-none"
            >
              <span className="w-7 h-7 rounded-lg bg-forest text-mint flex items-center justify-center shadow-xs group-hover:bg-forest-hover transition-colors">
                <ShieldCheck className="w-4 h-4" strokeWidth={2.2} />
              </span>
              <span className="font-semibold text-[15px] tracking-[-0.01em] text-ink">
                Proofdesk
              </span>
            </Link>

            <span className="hidden 2xl:inline-block text-ink-muted">·</span>
            <span className="hidden 2xl:inline-block text-[12.5px] text-ink-secondary whitespace-nowrap">
              SEA SaaS Weekly
            </span>

            <a
              href={ledger.erc8004ScanUrl || "https://8004scan.io"}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-verified-bg border border-verified-border/60 text-verified font-mono text-[11px] font-medium whitespace-nowrap hover:opacity-90 transition-opacity shrink-0"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-verified" />
              <span>
                ERC-8004
                {/^\d+$/.test(ledger.erc8004AgentId.trim())
                  ? ` #${ledger.erc8004AgentId.trim()}`
                  : ""}
              </span>
            </a>
          </div>

          {/* Center: Horizontal Pill Nav */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-0.5 lg:gap-1 bg-subtle/85 p-1 rounded-full border border-hairline shrink-0"
          >
            {NAV_ITEMS.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "px-2.5 lg:px-3.5 py-1 rounded-full bg-mint text-forest text-[12.5px] lg:text-[13px] font-semibold whitespace-nowrap transition-colors"
                      : "px-2.5 lg:px-3.5 py-1 rounded-full text-ink-secondary hover:text-ink text-[12.5px] lg:text-[13px] font-medium whitespace-nowrap transition-colors"
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Celo Mainnet Pill (xl+) + Crimson Kill Switch */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface text-ink-secondary border border-hairline font-mono text-[11px] whitespace-nowrap">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  ledger.status === "verified_live"
                    ? "bg-verified"
                    : "bg-forest"
                }`}
              />
              <span>Celo 42220</span>
            </span>

            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setRevokeModalOpen(true);
              }}
              className={
                isRevoked
                  ? "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-warning-bg text-warning border border-warning-border text-[12.5px] font-semibold whitespace-nowrap hover:opacity-90 transition-all"
                  : "inline-flex items-center gap-1.5 px-3 lg:px-3.5 py-1.5 rounded-full bg-danger text-white text-[12.5px] font-semibold whitespace-nowrap hover:bg-[#b02222] transition-colors shadow-xs"
              }
            >
              {isRevoked ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>Session Revoked</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>Revoke Session</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Compact Pill Nav */}
        <div className="md:hidden border-t border-hairline bg-canvas px-4 py-2 overflow-x-auto">
          <nav className="flex items-center gap-1.5 min-w-max">
            {NAV_ITEMS.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    active
                      ? "px-3 py-1 rounded-full bg-mint text-forest text-[12.5px] font-semibold whitespace-nowrap"
                      : "px-3 py-1 rounded-full bg-surface border border-hairline text-ink-secondary text-[12.5px] font-medium whitespace-nowrap"
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Emergency Altana EIP-7702 Session Revocation Modal */}
      {revokeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/35 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="altana-kill-modal-title"
        >
          <div className="w-full max-w-md bg-surface rounded-[20px] border border-hairline shadow-lg overflow-hidden">
            <div
              className={`h-1.5 w-full ${
                isRevoked ? "bg-verified" : "bg-danger"
              }`}
            />
            <div className="p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isRevoked
                        ? "bg-verified-bg text-verified"
                        : "bg-danger-bg text-danger"
                    }`}
                  >
                    {isRevoked ? (
                      <RotateCcw className="w-4 h-4" />
                    ) : (
                      <ShieldAlert className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="altana-kill-modal-title"
                      className="text-[16px] font-semibold text-ink leading-tight"
                    >
                      {isRevoked
                        ? "Restore Altana Session Key #04"
                        : "Altana EIP-7702 Emergency Kill-Switch"}
                    </h2>
                    <p className="font-mono text-[11.5px] text-ink-secondary mt-0.5 truncate">
                      KeyStore ·{" "}
                      {ledger.altanaKeystoreAddress.slice(0, 6)}...
                      {ledger.altanaKeystoreAddress.slice(-4)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRevokeModalOpen(false)}
                  className="p-1 rounded-full text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-[13.5px] text-ink-secondary leading-relaxed">
                {isRevoked
                  ? "Session Key #04 is currently invalidated. Any agent x402 payment attempt fails with Altana KeyStore: accountHasKey === false (Key hash unknown). Restore it to resume compliant $0.020 sponsor audits."
                  : "Calling revokeSession() immediately invalidates Session Key #04. Any subsequent agent spend attempt will fail on-chain with Altana KeyStore: accountHasKey === false (Key hash unknown) ($0.000 spent)."}
              </p>

              {/* Mode Selector */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-subtle border border-hairline">
                <button
                  type="button"
                  onClick={() => setMode("preview")}
                  className={`py-1.5 px-3 rounded-lg text-[12.5px] font-semibold transition-colors ${
                    mode === "preview"
                      ? "bg-surface text-ink shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  Instant Preview
                </button>
                <button
                  type="button"
                  onClick={() => setMode("live")}
                  className={`py-1.5 px-3 rounded-lg text-[12.5px] font-semibold transition-colors ${
                    mode === "live"
                      ? "bg-surface text-ink shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  Celo Mainnet Live
                </button>
              </div>

              {mode === "live" && (
                <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-canvas border border-hairline">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="live-pin-input"
                      className="text-[12px] font-semibold text-ink flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5 text-forest" />
                      Operator Live PIN
                    </label>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {liveConfigured ? "Signer Configured" : "Server Signer Disabled"}
                    </span>
                  </div>
                  <input
                    id="live-pin-input"
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Enter PROOFDESK_LIVE_PIN"
                    className="w-full px-3 py-2 rounded-lg bg-surface border border-hairline font-mono text-[12.5px] text-ink focus:outline-none focus:border-ink"
                  />
                  <p className="text-[11.5px] text-ink-muted">
                    Fail-closed server gate prevents unauthorized live gas spend.
                  </p>
                </div>
              )}

              {(feedback || lastRevokeReceipt) && (
                <div
                  className={`p-3 rounded-xl border text-[12.5px] flex items-start gap-2 ${
                    !policy.altanaSessionActive
                      ? "bg-danger-bg border-danger-border text-danger"
                      : "bg-verified-bg border-verified-border text-verified"
                  }`}
                >
                  {!policy.altanaSessionActive ? (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="font-medium break-words">
                      {feedback || lastRevokeReceipt?.message}
                    </span>
                    {lastRevokeReceipt?.txHash && (
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="truncate">
                          {lastRevokeReceipt.txHash.slice(0, 10)}...
                          {lastRevokeReceipt.txHash.slice(-6)}
                        </span>
                        {lastRevokeReceipt.celoscanUrl && (
                          <a
                            href={lastRevokeReceipt.celoscanUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 underline shrink-0"
                          >
                            CeloScan <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-hairline">
                <button
                  type="button"
                  onClick={() => setRevokeModalOpen(false)}
                  className="px-4 py-2 rounded-full border border-hairline text-[13px] font-medium text-ink-secondary hover:text-ink hover:bg-subtle transition-colors"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={revokingSession}
                  onClick={handleConfirmToggle}
                  className={
                    isRevoked
                      ? "px-4 py-2 rounded-full bg-forest text-white text-[13px] font-semibold hover:bg-forest-hover disabled:opacity-60 transition-colors"
                      : "px-4 py-2 rounded-full bg-danger text-white text-[13px] font-semibold hover:bg-[#b02222] disabled:opacity-60 transition-colors"
                  }
                >
                  {revokingSession
                    ? "Broadcasting..."
                    : isRevoked
                    ? "Restore Session Key #04"
                    : "Execute revokeSession()"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
