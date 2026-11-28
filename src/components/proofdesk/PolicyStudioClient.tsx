"use client";

import React, { useState } from "react";
import {
  BadgeCheck,
  CheckCircle2,
  Ban,
  Plus,
  X,
  Lock,
  Shield,
  Copy,
  Check,
  Coins,
  TrendingUp,
  Fingerprint,
  ShieldAlert,
  RotateCcw,
  ArrowUpRight,
  Link2,
  Loader2,
} from "lucide-react";
import {
  formatAgentId,
  formatCeloBalance,
  formatUsdtBalance,
  useProofdesk,
} from "./ProofdeskContext";

const ENCLAVE_INVARIANTS = [
  {
    icon: Coins,
    title: "Strict USD₮ Micropayment Scope",
    detail: "Only Celo USD₮ (0x4806...83D5e) x402 facilitator calls allowed",
  },
  {
    icon: TrendingUp,
    title: "Cumulative Session & Daily Ceiling",
    detail: "Server-enforced $0.050 Altana session cap & $0.100 daily cap",
  },
  {
    icon: Fingerprint,
    title: "Mandatory ERC-8021 Attribution Suffix",
    detail: "Schema 0 builder calldata suffix appended to every transaction",
  },
];

export function PolicyStudioClient() {
  const {
    policy,
    altanaSessionSpentUsdt,
    ledger,
    updatePolicy,
    toggleAltanaSession,
    revokingSession,
    lastRevokeReceipt,
  } = useProofdesk();

  const [addingDomain, setAddingDomain] = useState(false);
  const [newDomain, setNewDomain] = useState("");
  const [copiedKeystore, setCopiedKeystore] = useState(false);

  const cap = policy.agentVaultPerCallCapUsdt;
  const sliderPct = Math.round(((cap - 0.01) / (0.03 - 0.01)) * 100);
  // Matches engine.ts per-leg check: max compliant leg is cencori.v1.chat.completions ($0.010), 3-leg audit total = $0.020
  const maxCompliantLeg = 0.01;
  const compliantPasses = maxCompliantLeg <= cap;
  const overageDelta = Math.max(0, 0.103 - cap);
  const isRevoked = !policy.altanaSessionActive;

  const filterCount = policy.allowedWeb2Domains.length;
  const auditCount = ledger.independentAuditCount;

  function handleCopyKeystore() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(ledger.altanaKeystoreAddress);
      setCopiedKeystore(true);
      setTimeout(() => setCopiedKeystore(false), 1800);
    }
  }

  function handleAddDomain(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = newDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/$/, "");
    if (!cleaned) return;
    if (!policy.allowedWeb2Domains.includes(cleaned)) {
      updatePolicy({
        allowedWeb2Domains: [...policy.allowedWeb2Domains, cleaned],
      });
    }
    setNewDomain("");
    setAddingDomain(false);
  }

  function handleRemoveDomain(domainToRemove: string) {
    if (policy.allowedWeb2Domains.length <= 1) return;
    updatePolicy({
      allowedWeb2Domains: policy.allowedWeb2Domains.filter(
        (d) => d !== domainToRemove
      ),
    });
  }

  async function handleToggleRevoke() {
    await toggleAltanaSession(isRevoked ? "restore" : "revoke", {
      mode: "preview",
    });
  }

  return (
    <div className="flex flex-col gap-6 min-w-0">
      {/* 1. Workspace Page Sub-Header Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-col gap-1 max-w-3xl">
          <div className="flex items-center gap-1.5 text-ink-muted font-mono text-[11px] uppercase tracking-wider">
            <span>Policy Controls</span>
            <span>/</span>
            <span className="text-forest font-semibold">
              Dual Guardrails
            </span>
          </div>
          <h1 className="font-serif text-[32px] sm:text-[36px] leading-[1.15] tracking-[-0.02em] text-ink font-normal">
            Policy Studio
          </h1>
          <p className="text-[13.5px] text-ink-secondary leading-relaxed">
            Configure Layer 1 Agent Vault spend caps and Web2 allowlists
            alongside Layer 2 Altana EIP-7702 session boundaries on Celo
            Mainnet.
          </p>
        </div>

        {/* Telemetry Live Indicators */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 font-mono text-[11.5px]">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface text-verified border border-hairline whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-verified" />
            <span className="font-semibold text-ink">Policy Active</span>
            <span className="text-ink-muted">· Dual Gate</span>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface text-ink-secondary border border-hairline whitespace-nowrap">
            <Link2 className="w-3.5 h-3.5 text-forest" />
            <span>
              {ledger.status === "verified_live"
                ? "Celo Mainnet Live"
                : "Celo 42220 · Ready for Spike"}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Dual-Guardrail Comparison Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch min-w-0">
        {/* LEFT CARD: Layer 1 Agent Vault */}
        <section className="min-w-0 card-editorial p-[22px] flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-5 min-w-0">
            {/* Card Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-mint border border-forest/40 shrink-0" />
                  <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                    Layer 1: Agent Vault
                  </h2>
                </div>
                <p className="text-[13px] text-ink-secondary">
                  Off-Chain Web2 Proxy &amp; x402 Micropayment Filter
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-subtle border border-hairline font-mono text-[11.5px] text-ink shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-verified" />
                <span>av_wallet_7e2a</span>
              </div>
            </div>

            {/* Intro Pill */}
            <div className="px-3.5 py-2.5 rounded-xl bg-subtle/75 border border-hairline text-ink-secondary text-[13px] flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-forest shrink-0" />
              <span>
                Client-side proxy &amp; per-call x402 budget enforcement before
                network egress.
              </span>
            </div>

            {/* Per-Call Spend Cap Slider & Engine-Aligned Per-Leg Preview */}
            <div className="flex flex-col gap-3 p-4 rounded-[14px] bg-canvas border border-hairline">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-col">
                  <span className="text-[14px] font-semibold text-ink">
                    Per-Call Hard Spend Cap
                  </span>
                  <span className="text-[11.5px] text-ink-muted">
                    Checked per x402 API leg · Hard server ceiling: $0.030 USD₮
                  </span>
                </div>
                <span className="font-mono text-[12px] px-2.5 py-1 rounded-lg bg-forest text-white font-semibold tabular-nums shrink-0">
                  ${cap.toFixed(3)} USD₮
                </span>
              </div>

              {/* Interactive Range Slider */}
              <div className="flex flex-col gap-1.5 pt-1">
                <input
                  type="range"
                  aria-label="Per-Call Hard Spend Cap in USDT"
                  min={0.01}
                  max={0.03}
                  step={0.005}
                  value={cap}
                  onChange={(e) =>
                    updatePolicy({
                      agentVaultPerCallCapUsdt: parseFloat(e.target.value),
                    })
                  }
                  className="proofdesk-slider w-full"
                  style={{
                    background: `linear-gradient(to right, #B4F469 0%, #B4F469 ${sliderPct}%, #E4E0D8 ${sliderPct}%, #E4E0D8 100%)`,
                    height: "8px",
                    borderRadius: "9999px",
                  }}
                />
                <div className="flex justify-between items-center text-ink-muted font-mono text-[11px] tabular-nums">
                  <span>$0.010 (Max Leg)</span>
                  <span>$0.020</span>
                  <span className="font-semibold text-ink">
                    $0.030 (Max Cap)
                  </span>
                </div>
              </div>

              {/* Live Budget Preview (Aligned 100% with engine.ts per-leg enforcement) */}
              <div className="flex flex-col gap-1.5 pt-2 border-t border-hairline">
                <div className="flex items-center justify-between text-ink-muted font-mono text-[11px]">
                  <span>Per-Leg Engine Preview</span>
                  <span>x402 Egress Filter</span>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
                  {/* Max Compliant Leg ($0.010 cencori leg inside $0.020 3-leg audit) */}
                  <div
                    className={`rounded-lg px-3 py-2 border flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums ${
                      compliantPasses
                        ? "bg-mint-soft border-mint-border text-forest"
                        : "bg-danger-bg border-danger-border text-danger"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold min-w-0">
                      {compliantPasses ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-verified shrink-0" />
                      ) : (
                        <Ban className="w-3.5 h-3.5 text-danger shrink-0" />
                      )}
                      <span className="whitespace-nowrap">
                        $0.010 Leg ($0.020 Audit)
                      </span>
                    </span>
                    <span className="font-bold shrink-0">
                      {compliantPasses ? "PASS" : "BLOCK"}
                    </span>
                  </div>

                  {/* $0.103 LinkedIn Leg */}
                  <div className="rounded-lg px-3 py-2 border bg-danger-bg border-danger-border text-danger flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                    <span className="inline-flex items-center gap-1.5 font-semibold min-w-0">
                      <Ban className="w-3.5 h-3.5 shrink-0" />
                      <span className="whitespace-nowrap">$0.103 LinkedIn</span>
                    </span>
                    <span className="font-bold shrink-0 whitespace-nowrap">
                      BLOCK (+${overageDelta.toFixed(3)})
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Allowed Web2 Domain Pills */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold uppercase tracking-wider text-ink-secondary">
                  Authorized Web2 &amp; Egress Domains
                </span>
                <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                  {filterCount} {filterCount === 1 ? "Active Filter" : "Active Filters"}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {policy.allowedWeb2Domains.map((dom) => (
                  <div
                    key={dom}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-subtle/85 border border-hairline text-ink font-mono text-[12px]"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-verified" />
                    <span className="font-semibold">{dom}</span>
                    {policy.allowedWeb2Domains.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveDomain(dom)}
                        className="ml-0.5 text-ink-muted hover:text-danger transition-colors"
                        aria-label={`Remove ${dom}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}

                {addingDomain ? (
                  <form
                    onSubmit={handleAddDomain}
                    className="inline-flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={newDomain}
                      onChange={(e) => setNewDomain(e.target.value)}
                      placeholder="api.example.com"
                      autoFocus
                      className="px-3 py-1 rounded-full bg-surface border border-hairline-strong font-mono text-[12px] text-ink focus:outline-none w-40"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-full bg-forest text-white text-[12px] font-semibold"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingDomain(false)}
                      className="p-1 text-ink-muted hover:text-ink"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingDomain(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-dashed border-ink-muted text-ink-secondary hover:text-ink hover:border-ink text-[12.5px] font-medium transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Target Domain</span>
                  </button>
                )}
              </div>
            </div>

            {/* Tokenized Credential Vault Status Pane */}
            <div className="rounded-[14px] bg-subtle/75 p-4 border border-hairline flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-hairline">
                <div className="flex items-center gap-1.5 text-ink font-semibold text-[14px]">
                  <Lock className="w-4 h-4 text-forest" />
                  <span>Tokenized Credential Vault</span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-verified-bg text-verified font-mono text-[11px] font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-verified" />
                  Ghost Admin Login · Tokenized
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col">
                  <span className="text-ink-muted text-[11px]">Token Ref</span>
                  <span className="font-mono text-[12px] text-ink font-medium break-all">
                    av_cred_9f2a_ghost
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-ink-muted text-[11px]">
                    Injection Protocol
                  </span>
                  <span className="font-mono text-[12px] text-ink font-medium">
                    HMAC Edge Header
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-ink-muted text-[11px]">
                    Plaintext Exposure
                  </span>
                  <span className="font-mono text-[12px] text-verified font-semibold">
                    0 B Exposed
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-hairline flex items-center justify-between text-ink-muted font-mono text-[11.5px]">
            <span>Off-Chain Egress Inspection</span>
            <span className="text-verified font-semibold">
              Server-Enforced Caps
            </span>
          </div>
        </section>

        {/* RIGHT CARD: Layer 2 Altana EIP-7702 Smart Wallet */}
        <section className="min-w-0 card-editorial p-[22px] flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-5 min-w-0">
            {/* Card Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      isRevoked ? "bg-danger" : "bg-forest"
                    }`}
                  />
                  <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                    Layer 2: Altana Smart Wallet
                  </h2>
                </div>
                <p className="text-[13px] text-ink-secondary">
                  On-Chain EIP-7702 Delegation &amp; Ephemeral Sessions
                </p>
              </div>
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[11.5px] font-semibold shrink-0 whitespace-nowrap ${
                  isRevoked
                    ? "bg-danger-bg text-danger border border-danger-border"
                    : "bg-mint-soft text-forest"
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>
                  {isRevoked ? "Session Revoked" : "EIP-7702 Delegated"}
                </span>
              </div>
            </div>

            {/* KeyStore Address Bar */}
            <div className="p-3 rounded-xl bg-subtle/75 border border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="text-ink-muted text-[11px]">
                  Celo Mainnet KeyStore Contract
                </span>
                <span className="font-mono text-[12px] font-semibold text-ink break-all">
                  {ledger.altanaKeystoreAddress}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[11px] font-medium whitespace-nowrap ${
                    isRevoked
                      ? "bg-danger-bg text-danger"
                      : "bg-verified-bg text-verified"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isRevoked ? "bg-danger" : "bg-verified"
                    }`}
                  />
                  {isRevoked ? "Revoked" : "Active"}
                </span>
                <button
                  type="button"
                  onClick={handleCopyKeystore}
                  className="p-1.5 rounded-lg bg-surface border border-hairline text-ink-muted hover:text-ink transition-colors"
                  title="Copy KeyStore Address"
                >
                  {copiedKeystore ? (
                    <Check className="w-3.5 h-3.5 text-verified" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Active Session Key #04 Card */}
            <div className="rounded-[14px] bg-subtle-light p-4 border border-hairline flex flex-col gap-3">
              <div className="flex items-center justify-between pb-2 border-b border-hairline">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold text-ink">
                    Active Session {policy.altanaSessionId}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-surface border border-hairline font-mono text-[11px] text-ink-secondary">
                    Chain 42220
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-[11px] font-semibold whitespace-nowrap ${
                    isRevoked
                      ? "bg-danger-bg text-danger"
                      : "bg-verified-bg text-verified"
                  }`}
                >
                  {isRevoked ? "Invalidated" : "Authorized"}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-0.5">
                <div className="flex flex-col">
                  <span className="text-ink-muted text-[11px]">Session Cap</span>
                  <span className="font-mono text-[12px] text-ink font-semibold tabular-nums">
                    ${policy.altanaSessionSpendCapUsdt.toFixed(3)} USD₮
                  </span>
                  <span className="font-mono text-[10.5px] text-ink-muted tabular-nums">
                    Spent: ${altanaSessionSpentUsdt.toFixed(3)}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-ink-muted text-[11px]">Time-to-Live</span>
                  <span className="font-mono text-[12px] text-ink font-semibold tabular-nums">
                    {policy.altanaSessionExpiryHours}h window
                  </span>
                  <span className="font-mono text-[10.5px] text-ink-muted">
                    Ephemeral key
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-ink-muted text-[11px]">Target Scope</span>
                  <span className="font-mono text-[12px] text-ink font-semibold truncate">
                    x402 + USD₮
                  </span>
                  <span className="font-mono text-[10.5px] text-ink-muted truncate">
                    {policy.altanaAllowedContracts.length} contracts
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-ink-muted text-[11px]">Daily Cap</span>
                  <span className="font-mono text-[12px] text-ink font-semibold tabular-nums">
                    ${policy.agentVaultDailyCapUsdt.toFixed(3)} USD₮
                  </span>
                  <span className="font-mono text-[10.5px] text-verified font-medium tabular-nums">
                    Used: ${policy.agentVaultSpentUsdt.toFixed(3)}
                  </span>
                </div>
              </div>
            </div>

            {/* Fixed Policy Invariants (read-only server-enforced boundaries) */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold uppercase tracking-wider text-ink-secondary">
                  Fixed Policy Invariants
                </span>
                <span className="font-mono text-[10.5px] text-ink-muted">
                  Non-Overridable
                </span>
              </div>

              {ENCLAVE_INVARIANTS.map((inv) => {
                const Icon = inv.icon;
                return (
                  <div
                    key={inv.title}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-canvas border border-hairline"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-forest shrink-0 mt-0.5" />
                      <div className="flex flex-col min-w-0">
                        <span className="text-[12.5px] text-ink font-semibold leading-snug">
                          {inv.title}
                        </span>
                        <span className="text-[11.5px] text-ink-muted leading-snug">
                          {inv.detail}
                        </span>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-verified-bg text-verified font-mono text-[10px] font-bold shrink-0 whitespace-nowrap">
                      <Lock className="w-2.5 h-2.5" />
                      ENFORCED
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Live revokeSession() / Restore Toggle */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={revokingSession}
                onClick={handleToggleRevoke}
                className={
                  isRevoked
                    ? "w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-verified-bg border border-verified-border text-verified hover:opacity-90 disabled:opacity-60 transition-all text-left"
                    : "w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-danger-bg border border-danger-border text-danger hover:bg-[#fbdada] disabled:opacity-60 transition-all text-left"
                }
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {revokingSession ? (
                    <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                  ) : isRevoked ? (
                    <RotateCcw className="w-5 h-5 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-5 h-5 shrink-0" />
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="text-[14px] font-semibold leading-tight">
                      {isRevoked
                        ? "Restore Session Key #04 (Preview)"
                        : "Revoke Session Key #04 (Preview)"}
                    </span>
                    <span className="text-[12px] text-ink-secondary leading-snug mt-0.5">
                      {isRevoked
                        ? "Re-enable session key & reset $0.050 preview session spend"
                        : "Invalidates Session Key #04 for this session (use top-right button for PIN-gated live revoke)"}
                    </span>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-surface border border-current/25 shrink-0 whitespace-nowrap">
                  {isRevoked ? "RESTORE" : "EIP-7702 · KILL"}
                </span>
              </button>

              {lastRevokeReceipt && (
                <div className="px-3 py-2 rounded-lg bg-canvas border border-hairline font-mono text-[11.5px] text-ink-secondary flex items-center justify-between gap-2">
                  <span className="break-words">{lastRevokeReceipt.message}</span>
                  <span className="uppercase text-[10.5px] font-semibold text-forest shrink-0">
                    {lastRevokeReceipt.mode}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-ink-muted font-mono text-[11.5px]">
            <span>
              Controller:{" "}
              <strong className="text-ink">
                {ledger.altanaControllerAddress.slice(0, 6)}...
                {ledger.altanaControllerAddress.slice(-4)}
              </strong>
            </span>
            {ledger.altanaWalletAddress && (
              <span>
                Smart Wallet:{" "}
                <strong className="text-ink">
                  {ledger.altanaWalletAddress.slice(0, 6)}...
                  {ledger.altanaWalletAddress.slice(-4)}
                </strong>
              </span>
            )}
            <span className="text-forest font-semibold">
              Non-Custodial KeyStore
            </span>
          </div>
        </section>
      </div>

      {/* 3. BOTTOM FULL-WIDTH WHITE CARD: ERC-8004 & ERC-8021 Attribution */}
      <section className="card-editorial p-[22px] flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-hairline">
          <div className="flex items-center gap-2">
            <BadgeCheck className="w-5 h-5 text-forest" />
            <h2 className="text-[15px] font-semibold text-ink">
              ERC-8004 Identity &amp; ERC-8021 Attribution
            </h2>
          </div>
          <div className="flex items-center gap-2 font-mono text-[12px] text-ink-secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-verified" />
            <span>
              Standards Active:{" "}
              <strong className="text-ink">ERC-8004 + ERC-8021</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-start">
          {/* Col 1: Registered ERC-8004 Agent */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted">
              Registered ERC-8004 Agent
            </span>
            <div className="font-mono text-[14px] font-semibold text-ink">
              {formatAgentId(ledger.erc8004AgentId)}
            </div>
            <div className="text-[12.5px] text-ink-secondary">
              Proofdesk Sponsor Auditor
            </div>
            <a
              href={ledger.erc8004ScanUrl || "https://8004scan.io"}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-forest hover:underline font-mono text-[11.5px] font-medium pt-0.5"
            >
              <span>View on 8004scan.io</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Col 2: ERC-8021 Attribution */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted">
              ERC-8021 Attribution
            </span>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-verified-bg text-verified font-mono text-[11.5px] font-medium w-fit">
              <Check className="w-3.5 h-3.5" />
              <span>Loops Builder Tag</span>
            </div>
            <div className="font-mono text-[11.5px] text-ink-secondary break-all bg-subtle px-2.5 py-1 rounded-lg border border-hairline mt-0.5">
              {ledger.erc8021AttributionTag}
            </div>
          </div>

          {/* Col 3: Remaining Faucet Balance (explicit CELO & USD₮ units) */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted">
              Celo Mainnet Wallet Balance
            </span>
            <div className="font-mono text-[14px] font-bold text-ink tabular-nums">
              {formatCeloBalance(ledger.celoBalance)}{" "}
              <span className="text-ink-muted font-normal">·</span>{" "}
              {formatUsdtBalance(ledger.usdtBalance)}
            </div>
            <span className="text-[11.5px] text-ink-secondary leading-snug">
              {ledger.status === "verified_live"
                ? "Live Celo Mainnet RPC balances via forno.celo.org."
                : "Funded via $0 modal faucets (PM2M4C & QXO4ND) via npm run celo:spike."}
            </span>
          </div>

          {/* Col 4: Policy Enforcement Health */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11.5px] font-semibold uppercase tracking-wider text-ink-muted">
              Policy Enforcement Health
            </span>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-mint-soft text-forest font-mono text-[11.5px] font-bold w-fit">
              <span className="w-2 h-2 rounded-full bg-verified" />
              <span>0 Cap Overruns</span>
            </div>
            <span className="font-mono text-[12px] text-ink font-medium tabular-nums pt-0.5">
              {auditCount}{" "}
              {auditCount === 1
                ? "Independent Audit Logged"
                : "Independent Audits Logged"}
            </span>
            <span className="text-[11.5px] text-ink-muted">
              Server-enforced per-call &amp; daily caps
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
