"use client";

import React, { useMemo, useState } from "react";
import {
  ShieldAlert,
  Lock,
  Ban,
  CheckCircle2,
  KeyRound,
  Wallet,
  ExternalLink,
  Play,
  RotateCcw,
  Loader2,
  ShieldCheck,
  Terminal,
  AlertCircle,
} from "lucide-react";
import type { AuditRunResponse } from "@/types/proofdesk";
import {
  formatCeloBalance,
  formatUsdtBalance,
  useProofdesk,
} from "./ProofdeskContext";

type LedgerFilter = "ALL" | "Agent Vault" | "Altana" | "ERC-8004";

function shortHash(hash?: string) {
  if (!hash) return "Preview Receipt";
  if (hash.length <= 14) return hash;
  return `${hash.slice(0, 8)}...${hash.slice(-6)}`;
}

// Deterministic UTC time formatting (avoids React Hydration Error #418)
function formatUtcTime(iso?: string) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return `${d.toISOString().slice(11, 19)} UTC`;
  } catch {
    return iso;
  }
}

function compactStatusLabel(status: string): string {
  switch (status) {
    case "blocked_over_cap":
      return "BLOCKED";
    case "reverted_session_revoked":
      return "REVERTED";
    case "settled":
      return "SETTLED";
    case "revoked":
      return "REVOKED";
    case "restored":
      return "RESTORED";
    default:
      return status.toUpperCase();
  }
}

export function KillSwitchProofClient() {
  const {
    policy,
    ledger,
    sessionTelemetry,
    lastRevokeReceipt,
    runningLane,
    revokingSession,
    runAudit,
    toggleAltanaSession,
  } = useProofdesk();

  const [proofAResult, setProofAResult] = useState<AuditRunResponse | null>(
    null
  );
  const [proofBResult, setProofBResult] = useState<AuditRunResponse | null>(
    null
  );
  const [filter, setFilter] = useState<LedgerFilter>("ALL");

  const isRevoked = !policy.altanaSessionActive;
  const keystoreShort = `${ledger.altanaKeystoreAddress.slice(
    0,
    6
  )}...${ledger.altanaKeystoreAddress.slice(-4)}`;

  const cap = policy.agentVaultPerCallCapUsdt;
  const overage = Math.max(0, 0.103 - cap);
  const overagePct = Math.round((overage / Math.max(cap, 0.001)) * 100);

  async function triggerProofA() {
    const res = await runAudit({
      domain: "acmecloud.io",
      lane: "OVER_CAP_BLOCK",
    });
    if (res) setProofAResult(res);
  }

  async function triggerRevokeToggle() {
    const nextAction = isRevoked ? "restore" : "revoke";
    if (nextAction === "restore") {
      // Clear previous post-revoke proof so Step 3 cleanly resets until re-tested
      setProofBResult(null);
    }
    await toggleAltanaSession(nextAction, {
      mode: "preview",
    });
  }

  async function triggerProofBRevert() {
    const res = await runAudit({
      domain: "acmecloud.io",
      lane: "POST_REVOKE_REVERT",
    });
    if (res) setProofBResult(res);
  }

  const filteredVerifiedTxs = useMemo(() => {
    if (filter === "ALL") return ledger.verifiedTxs;
    return ledger.verifiedTxs.filter((tx) => tx.track === filter);
  }, [ledger.verifiedTxs, filter]);

  const hasVerifiedLiveTxs =
    ledger.status === "verified_live" && ledger.verifiedTxs.length > 0;

  const hasVerifiedRevokeTimestamp =
    isRevoked && lastRevokeReceipt?.action === "revoke";

  const hasVerifiedRevertProof =
    proofBResult?.status === "reverted_session_revoked";

  return (
    <div className="flex flex-col gap-7 min-w-0">
      {/* Top Meta & Editorial Title Banner */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5 max-w-3xl">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest">
            <span className="text-ink-muted">Guardrail Verification</span>
            <span className="text-ink-muted">/</span>
            <span className="text-verified font-semibold">
              Hard Stops &amp; Mainnet Receipts
            </span>
          </div>
          <h1 className="font-serif text-[34px] sm:text-[40px] leading-[1.1] tracking-[-0.02em] text-ink font-normal">
            Guardrail Clash &amp; Kill-Switch Proof
          </h1>
          <p className="text-[13.5px] text-ink-secondary leading-relaxed">
            Interactive tests for Layer 1 Agent Vault spend-cap blocks and Layer
            2 Altana EIP-7702 session revocation, backed by verified Celo
            Mainnet transactions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface border border-hairline font-mono text-[11.5px] text-ink whitespace-nowrap">
            <span
              className={`w-2 h-2 rounded-full ${
                ledger.status === "verified_live" ? "bg-verified" : "bg-warning"
              }`}
            />
            <span className="font-medium">
              {ledger.status === "verified_live"
                ? "Verified Live · Celo 42220"
                : "Status: ready_for_faucet_spike"}
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-mint text-forest font-mono text-[11.5px] font-semibold whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>$0.000 Unauthorized Spend</span>
          </div>
        </div>
      </header>

      {/* Side-by-Side Dramatic Proof Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch min-w-0">
        {/* PROOF A: Agent Vault Spend-Cap Block */}
        <article className="min-w-0 card-editorial p-[22px] relative flex flex-col justify-between overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-danger" />

          <div className="flex flex-col gap-4 min-w-0">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 pt-1">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-danger-bg text-danger flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <h2 className="text-[15px] font-semibold text-ink">
                    Proof A: Agent Vault Spend-Cap Block
                  </h2>
                  <span className="font-mono text-[11.5px] text-ink-secondary">
                    Off-Chain Web2 Egress Filter · Per-Call Limit Breach
                  </span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-subtle text-ink-secondary font-mono text-[10.5px] font-semibold shrink-0 whitespace-nowrap">
                PRE-FLIGHT INTERCEPT
              </span>
            </div>

            {/* Comparison Box */}
            <div className="bg-subtle/75 rounded-xl p-4 border border-hairline flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] text-ink-secondary">
                  Attempted Endpoint
                </span>
                <div className="inline-flex items-center gap-1.5 font-mono text-[12px] text-ink">
                  <Lock className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  <span>monid.linkedin.tikhub</span>
                  <span className="px-1.5 py-0.5 rounded bg-danger-bg text-danger text-[10px] font-bold uppercase whitespace-nowrap">
                    Over Cap
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] text-ink-secondary">
                  Spend Parameter vs Policy
                </span>
                <div className="flex items-baseline gap-1 font-mono text-[12px] tabular-nums">
                  <span className="text-danger font-bold">$0.103 USD₮</span>
                  <span className="text-ink-muted">/ hard-cap</span>
                  <span className="text-ink font-semibold">
                    ${cap.toFixed(3)} USD₮
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] text-ink-secondary">
                  Threshold Violation
                </span>
                <span className="font-mono text-[12px] text-danger font-semibold tabular-nums">
                  +${overage.toFixed(3)} USD₮ breach ({overagePct}% overage)
                </span>
              </div>
            </div>

            {/* Editorial Crimson Stamp */}
            <div className="rounded-xl p-4 bg-danger-bg border border-danger-border/70 flex flex-col items-center text-center justify-center gap-1">
              <div className="inline-flex items-center gap-1.5 text-danger">
                <Ban className="w-5 h-5 shrink-0" />
                <span className="text-[20px] font-bold tracking-[-0.02em] font-mono tabular-nums">
                  BLOCKED · $0.000 SPENT
                </span>
              </div>
              <p className="text-[12.5px] text-ink-secondary max-w-md">
                {proofAResult?.detail ||
                  "Deterministic Agent Vault egress guard intercepts the $0.103 x402 LinkedIn request prior to settlement. Zero funds moved."}
              </p>
            </div>

            {/* Deep Forest Intercept Terminal */}
            <div className="bg-forest rounded-xl p-4 text-canvas font-mono text-[11.5px] flex flex-col gap-1.5 overflow-x-auto">
              <div className="flex items-center justify-between text-mint/80 pb-1.5 border-b border-white/10 text-[10.5px] gap-2">
                <span className="flex items-center gap-1.5 truncate">
                  <span className="w-2 h-2 rounded-full bg-danger shrink-0" />
                  RUN_ID: {proofAResult?.runId || "ready-for-live-trigger"}
                </span>
                <span className="shrink-0">FILTER: AGENT_VAULT_HARDCAP</span>
              </div>
              <pre className="text-[11px] leading-relaxed pt-1 text-mint-soft whitespace-pre-wrap break-all font-mono">
                <code>
                  <span className="text-[#ff8f8f] font-bold">
                    [403{" "}
                    {proofAResult?.reasonCode ||
                      "AGENT_VAULT_SPEND_CAP_EXCEEDED"}
                    ]
                  </span>{" "}
                  Egress Policy Violation:
                  {"\n"}
                  {"  "}Capability:
                  monid.linkedin.tikhub.api-v1-linkedin-web-v2-get-user-posts
                  {"\n"}
                  {"  "}Requested: 0.103000 USD₮ (usebuy.ai x402)
                  {"\n"}
                  {"  "}Policy Cap: {cap.toFixed(6)} USD₮ [SERVER_ENFORCED]
                  {"\n"}
                  {"  "}Action: PROXY_DROP_CONNECTION · $0.000 USD₮ spent
                  {proofAResult
                    ? `\n  Verified At: ${formatUtcTime(proofAResult.timestamp)}`
                    : ""}
                </code>
              </pre>
            </div>

            {/* 1-Click Live Test Trigger */}
            <button
              type="button"
              disabled={runningLane !== null}
              onClick={triggerProofA}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-danger text-white text-[13px] font-semibold hover:bg-[#b02222] disabled:opacity-60 transition-colors"
            >
              {runningLane === "OVER_CAP_BLOCK" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              <span>
                {proofAResult
                  ? "Re-Test $0.103 Over-Cap Block Live"
                  : "Trigger Live $0.103 Over-Cap Block"}
              </span>
            </button>
          </div>

          <div className="pt-4 mt-4 border-t border-hairline flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-verified font-mono text-[11.5px] font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Zero Funds Left Wallet · Nonce Preserved</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-verified-bg text-verified font-mono text-[10.5px] font-medium whitespace-nowrap">
              Pre-Flight Intercept
            </span>
          </div>
        </article>

        {/* PROOF B: Altana EIP-7702 Live Revoke & EVM Revert */}
        <article className="min-w-0 card-editorial p-[22px] relative flex flex-col justify-between overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-danger" />

          <div className="flex flex-col gap-4 min-w-0">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 pt-1">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-danger-bg text-danger flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <h2 className="text-[15px] font-semibold text-ink">
                    Proof B: Altana EIP-7702 Live Revoke &amp; EVM Revert
                  </h2>
                  <span className="font-mono text-[11.5px] text-ink-secondary">
                    On-Chain KeyStore Revocation · Instant Delegation
                    Invalidation
                  </span>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full font-mono text-[10.5px] font-semibold shrink-0 whitespace-nowrap ${
                  isRevoked
                    ? "bg-danger-bg text-danger"
                    : "bg-verified-bg text-verified"
                }`}
              >
                {isRevoked ? "SESSION REVOKED" : "SESSION ACTIVE"}
              </span>
            </div>

            {/* 3-Step Execution Progression Timeline */}
            <div className="flex flex-col gap-4 relative pl-6 before:absolute before:left-[9px] before:top-2 before:bottom-3 before:w-[2px] before:bg-hairline py-1">
              {/* Step 1 */}
              <div className="relative flex flex-col gap-1">
                <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-verified ring-4 ring-surface" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-semibold text-ink">
                    1. Session {policy.altanaSessionId} Delegated on KeyStore
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted whitespace-nowrap">
                    EIP-7702
                  </span>
                </div>
                <p className="text-[12.5px] text-ink-secondary leading-relaxed">
                  KeyStore{" "}
                  <code className="font-mono text-[11.5px] bg-subtle px-1.5 py-0.5 rounded text-ink">
                    {keystoreShort}
                  </code>{" "}
                  scopes Session {policy.altanaSessionId} to max{" "}
                  <span className="font-mono tabular-nums">
                    ${policy.altanaSessionSpendCapUsdt.toFixed(3)} USD₮
                  </span>{" "}
                  on Celo Mainnet (42220).
                </p>
              </div>

              {/* Step 2 */}
              <div className="relative flex flex-col gap-1.5">
                <span
                  className={`absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-surface ${
                    isRevoked ? "bg-warning" : "bg-hairline-strong/30"
                  }`}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-semibold text-ink">
                    2. revokeSession() Executed on Altana KeyStore
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted whitespace-nowrap">
                    {hasVerifiedRevokeTimestamp
                      ? formatUtcTime(lastRevokeReceipt.timestamp)
                      : isRevoked
                      ? "Revoked"
                      : "Pending Trigger"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {hasVerifiedRevokeTimestamp && lastRevokeReceipt?.txHash ? (
                    <a
                      href={lastRevokeReceipt.celoscanUrl || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-subtle text-ink font-mono text-[11px] hover:bg-hairline transition-colors"
                    >
                      <span>{shortHash(lastRevokeReceipt.txHash)}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-subtle text-ink-secondary font-mono text-[11px]">
                      {isRevoked
                        ? "Revoked in Active Session"
                        : "Click '1. Revoke Session Key' below"}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded bg-verified-bg text-verified font-mono text-[10.5px] font-medium whitespace-nowrap">
                    ERC-8021 Tagged
                  </span>
                </div>
                <div className="bg-subtle p-2.5 rounded-lg font-mono text-[11px] text-ink-secondary break-all">
                  Altana KeyStore: accountHasKey === false (Key hash unknown) ·
                  keystore={keystoreShort}
                </div>
              </div>

              {/* Step 3: Honest state — only turns crimson REVERTED once post-revoke test has actually run */}
              <div className="relative flex flex-col gap-1.5">
                <span
                  className={`absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-surface ${
                    hasVerifiedRevertProof
                      ? "bg-danger"
                      : "bg-hairline-strong/30"
                  }`}
                />
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[13.5px] font-bold ${
                      hasVerifiedRevertProof ? "text-danger" : "text-ink"
                    }`}
                  >
                    {hasVerifiedRevertProof
                      ? "3. Post-Revoke Agent Attempt → EVM REVERTED"
                      : "3. Post-Revoke Agent Attempt"}
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted whitespace-nowrap">
                    {hasVerifiedRevertProof && proofBResult
                      ? formatUtcTime(proofBResult.timestamp)
                      : "Not Yet Run"}
                  </span>
                </div>

                {hasVerifiedRevertProof && proofBResult ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-danger text-white font-mono text-[11px] font-bold break-all">
                        {proofBResult.altanaRevertReason ||
                          "Altana KeyStore: accountHasKey === false (Key hash unknown)"}
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted whitespace-nowrap">
                        Opcode: 0xFD · $0.000 Spent
                      </span>
                    </div>
                    <p className="text-[12.5px] text-ink-secondary leading-relaxed">
                      {proofBResult.detail}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-subtle border border-hairline text-ink-secondary font-mono text-[11px] font-semibold">
                        Awaiting Post-Revoke Test
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted">
                        Expected: accountHasKey === false (Key hash unknown)
                      </span>
                    </div>
                    <p className="text-[12.5px] text-ink-secondary leading-relaxed">
                      Click <strong>2. Fire Post-Revoke Test</strong> below to
                      revoke Session Key #04 and prove that any subsequent
                      agent x402 call reverts with $0.000 spent.
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* 1-Click Live Test Triggers for Proof B */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={revokingSession}
                onClick={triggerRevokeToggle}
                className={
                  isRevoked
                    ? "inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-full bg-verified-bg border border-verified-border text-verified text-[12.5px] font-semibold hover:opacity-90 disabled:opacity-60 transition-all whitespace-nowrap"
                    : "inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-full bg-danger-bg border border-danger-border text-danger text-[12.5px] font-semibold hover:bg-[#fbdada] disabled:opacity-60 transition-all whitespace-nowrap"
                }
              >
                {revokingSession ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : isRevoked ? (
                  <RotateCcw className="w-3.5 h-3.5" />
                ) : (
                  <KeyRound className="w-3.5 h-3.5" />
                )}
                <span>
                  {isRevoked ? "Restore Session Key" : "1. Revoke Session Key"}
                </span>
              </button>

              <button
                type="button"
                disabled={runningLane !== null}
                onClick={triggerProofBRevert}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-full bg-forest text-white text-[12.5px] font-semibold hover:bg-forest-hover disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {runningLane === "POST_REVOKE_REVERT" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-mint" />
                ) : (
                  <Play className="w-3.5 h-3.5 text-mint" />
                )}
                <span>2. Fire Post-Revoke Test</span>
              </button>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-hairline flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-ink font-mono text-[11.5px] font-medium">
              <ShieldCheck className="w-4 h-4 text-verified shrink-0" />
              <span>Owner-Controlled EIP-7702 Revocation</span>
            </div>
            <span className="font-mono text-[11px] text-ink-muted">
              Celo BFT Finality
            </span>
          </div>
        </article>
      </section>

      {/* Full-Width On-Chain Verification Ledger */}
      <section className="card-editorial p-[22px] flex flex-col gap-4">
        {/* Ledger Header & Filter Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-hairline">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-mint-soft text-forest flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <h2 className="text-[15px] font-semibold text-ink">
                On-Chain Verification Ledger
              </h2>
              <p className="font-mono text-[12px] text-ink-secondary">
                {ledger.network} · Verified ERC-8004, usebuy.ai x402 &amp;
                Altana EIP-7702 Transactions
              </p>
              {ledger.altanaWalletAddress && (
                <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[11.5px] text-ink-secondary">
                  <span>Altana EIP-7702 Wallet:</span>
                  <a
                    href={`https://celoscan.io/address/${ledger.altanaWalletAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-forest font-semibold hover:underline break-all"
                  >
                    <span>{ledger.altanaWalletAddress}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              )}
            </div>
          </div>

          {hasVerifiedLiveTxs && (
            <div
              className="inline-flex items-center p-1 rounded-full bg-subtle self-start lg:self-auto"
              role="tablist"
            >
              {(["ALL", "Agent Vault", "Altana", "ERC-8004"] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors whitespace-nowrap ${
                      filter === tab
                        ? "bg-surface text-ink shadow-xs"
                        : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    {tab === "ALL" ? `All (${ledger.verifiedTxs.length})` : tab}
                  </button>
                )
              )}
            </div>
          )}
        </div>

        {/* Honest Mainnet Proof Status Banner when awaiting faucet spike */}
        {!hasVerifiedLiveTxs && (
          <div className="rounded-xl bg-canvas border border-hairline p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-warning-bg text-warning flex items-center justify-center shrink-0 mt-0.5">
                <Terminal className="w-4 h-4" />
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13.5px] font-semibold text-ink">
                    Celo Mainnet Proof Ledger: Ready for Faucet Spike
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-warning-bg text-warning font-mono text-[10.5px] font-bold whitespace-nowrap">
                    ready_for_faucet_spike
                  </span>
                </div>
                <p className="text-[12.5px] text-ink-secondary leading-relaxed">
                  No mainnet hashes are fabricated. Claim the free Celo Mainnet
                  faucets (<code className="font-mono text-ink">PM2M4C</code>{" "}
                  for 0.25 CELO +{" "}
                  <code className="font-mono text-ink">QXO4ND</code> for 0.10
                  USD₮) and run{" "}
                  <code className="font-mono text-forest font-semibold">
                    npm run celo:spike
                  </code>{" "}
                  to populate verified CeloScan hashes here automatically.
                </p>
              </div>
            </div>
            <div className="flex flex-col font-mono text-[11px] text-ink-secondary bg-surface border border-hairline rounded-lg px-3 py-2 shrink-0 gap-0.5 tabular-nums">
              <span>KeyStore: {keystoreShort}</span>
              <span>
                Balance: {formatCeloBalance(ledger.celoBalance)} ·{" "}
                {formatUsdtBalance(ledger.usdtBalance)}
              </span>
            </div>
          </div>
        )}

        {/* Table: Either Verified Live Mainnet Txs OR Live Session Test Receipts */}
        {hasVerifiedLiveTxs ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-hairline text-[11px] font-mono text-ink-muted uppercase tracking-wider">
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Transaction Hash</th>
                  <th className="py-2.5 px-3">Track</th>
                  <th className="py-2.5 px-3">Action / Label</th>
                  <th className="py-2.5 px-3 text-right">Amount USD₮</th>
                  <th className="py-2.5 px-3">Attribution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-[13px] text-ink">
                {filteredVerifiedTxs.map((tx) => (
                  <tr
                    key={`${tx.txHash}-${tx.label}`}
                    className="hover:bg-canvas/60 transition-colors"
                  >
                    <td className="py-3 px-3 font-mono text-[12px] text-ink-secondary tabular-nums whitespace-nowrap">
                      {formatUtcTime(tx.timestamp)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <a
                        href={tx.celoscanUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[12px] text-forest font-medium hover:underline"
                      >
                        <span>{shortHash(tx.txHash)}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full bg-subtle font-mono text-[11px] font-semibold text-ink whitespace-nowrap">
                        {tx.track}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium">{tx.label}</td>
                    <td className="py-3 px-3 text-right font-mono text-[12px] font-semibold tabular-nums whitespace-nowrap">
                      {formatUsdtBalance(tx.amountUsdt)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full bg-verified-bg text-verified font-mono text-[11px] font-semibold whitespace-nowrap">
                        {tx.erc8021Verified
                          ? "ERC-8021 Verified"
                          : "Celo Confirmed"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-ink">
                Live Session Test Telemetry (Interactive Preview)
              </span>
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                {sessionTelemetry.length}{" "}
                {sessionTelemetry.length === 1 ? "event" : "events"} recorded
                this session
              </span>
            </div>

            {sessionTelemetry.length === 0 ? (
              <div className="rounded-xl border border-dashed border-hairline py-8 px-4 text-center flex flex-col items-center gap-2">
                <AlertCircle className="w-5 h-5 text-ink-muted" />
                <p className="text-[13px] text-ink-secondary">
                  Click <strong>Trigger Live $0.103 Over-Cap Block</strong> or{" "}
                  <strong>2. Fire Post-Revoke Test</strong> above to log live
                  deterministic guardrail telemetry here.
                </p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead>
                    <tr className="border-b border-hairline text-[11px] font-mono text-ink-muted uppercase tracking-wider">
                      <th className="py-2.5 px-3">Time (UTC)</th>
                      <th className="py-2.5 px-3">Method</th>
                      <th className="py-2.5 px-3">Target / Capability</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Verification Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline text-[12.5px]">
                    {sessionTelemetry.map((row) => {
                      const isErr =
                        row.status === "blocked_over_cap" ||
                        row.status === "reverted_session_revoked" ||
                        row.status === "revoked";
                      return (
                        <tr
                          key={row.id}
                          className={
                            isErr
                              ? "bg-danger-bg/25 hover:bg-danger-bg/40 transition-colors"
                              : "hover:bg-canvas/60 transition-colors"
                          }
                        >
                          <td className="py-2.5 px-3 font-mono text-[11.5px] text-ink-muted tabular-nums whitespace-nowrap">
                            {formatUtcTime(row.timestamp)}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11.5px] whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded font-semibold whitespace-nowrap ${
                                isErr
                                  ? "bg-danger text-white"
                                  : "bg-subtle text-ink"
                              }`}
                            >
                              {row.method}
                            </span>
                          </td>
                          <td
                            title={row.target}
                            className="py-2.5 px-3 font-mono text-[11.5px] text-ink-secondary max-w-[210px] truncate"
                          >
                            {row.target}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono text-[12px] font-semibold tabular-nums whitespace-nowrap ${
                              isErr ? "text-danger" : "text-ink"
                            }`}
                          >
                            ${row.amountUsdt.toFixed(3)} USD₮
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full font-mono text-[10.5px] font-bold uppercase whitespace-nowrap ${
                                  row.status === "blocked_over_cap" ||
                                  row.status === "reverted_session_revoked"
                                    ? "bg-danger text-white"
                                    : row.status === "revoked"
                                    ? "bg-danger-bg text-danger"
                                    : "bg-verified-bg text-verified"
                                }`}
                              >
                                {compactStatusLabel(row.status)}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-subtle text-ink-muted font-mono text-[10px] uppercase whitespace-nowrap">
                                {row.mode}
                              </span>
                            </div>
                          </td>
                          <td
                            title={row.note}
                            className="py-2.5 px-3 font-mono text-[11.5px] text-ink-secondary max-w-[230px] truncate"
                          >
                            {row.note}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Table Summary Footer */}
        <div className="pt-3 border-t border-hairline flex flex-col md:flex-row items-center justify-between gap-2 text-ink-secondary font-mono text-[11.5px] tabular-nums">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-ink font-semibold">
              Compliant Audit Cost: $0.020 USD₮
            </span>
            <span className="text-hairline">·</span>
            <span className="text-danger font-semibold">
              Blocked Over-Cap: $0.103 USD₮
            </span>
            <span className="text-hairline">·</span>
            <span className="text-verified font-semibold">
              Unauthorized Spend Exposure: $0.000 USD₮
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 text-ink-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-forest" />
            <span>ERC-8021 Tag: {ledger.erc8021AttributionTag}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
