"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Globe,
  PlayCircle,
  ShieldAlert,
  RotateCcw,
  Eye,
  Lock,
  BadgeCheck,
  Zap,
  ShieldCheck,
  ArrowUpRight,
  Loader2,
  Ban,
  AlertTriangle,
  ExternalLink,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import type { AuditLane } from "@/types/proofdesk";
import { useProofdesk } from "./ProofdeskContext";

function formatShortHash(hash?: string) {
  if (!hash) return null;
  if (hash.length <= 14) return hash;
  return `${hash.slice(0, 6)}...${hash.slice(-4)}`;
}

function formatCapabilityLabel(capability: string): string {
  if (capability.startsWith("monid.linkedin.tikhub.")) {
    return "monid.linkedin.tikhub";
  }
  return capability;
}

function slugifyDomain(domain: string): string {
  return (
    domain
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0]
      .split(".")[0]
      .replace(/[^a-z0-9-]/g, "") || "acmecloud"
  );
}

const QUICK_DOMAINS = [
  { domain: "acmecloud.io", label: "acmecloud.io" },
  { domain: "stripe.com", label: "stripe.com" },
  { domain: "claim-airdrop-scam.io", label: "claim-airdrop-scam.io", risky: true },
];

export function CommandDeskClient() {
  const {
    policy,
    altanaSessionSpentUsdt,
    ledger,
    lastAuditRun,
    proofChecklist,
    runningLane,
    runAudit,
    setRevokeModalOpen,
  } = useProofdesk();

  const [domain, setDomain] = useState("acmecloud.io");

  const activeRun = lastAuditRun;
  const activeLane: AuditLane = activeRun?.lane ?? "COMPLIANT_AUDIT";
  const isBlocked = activeRun?.status === "blocked_over_cap";
  const isReverted = activeRun?.status === "reverted_session_revoked";
  const isCompleted = !isBlocked && !isReverted;

  const activeSlug = useMemo(() => {
    if (activeRun?.dossier?.slug) return activeRun.dossier.slug;
    return slugifyDomain(domain);
  }, [activeRun?.dossier?.slug, domain]);

  // Honest Spend Meter: 0% fill when $0.000 spent (blocked or reverted)
  const perCallMeter = useMemo(() => {
    const cap = policy.agentVaultPerCallCapUsdt;
    if (isBlocked || isReverted) {
      return {
        spentLabel: `$0.000 / $${cap.toFixed(3)} USD₮`,
        statusTag: isBlocked ? "0% SPENT · BLOCKED" : "0% SPENT · REVERTED",
        width: "0%",
        barClass: "bg-subtle",
      };
    }
    const spent = activeRun?.totalCostUsdt ?? 0.02;
    const pct = Math.min(100, Math.round((spent / Math.max(cap, 0.001)) * 100));
    return {
      spentLabel: `$${spent.toFixed(3)} / $${cap.toFixed(3)} USD₮`,
      statusTag: "COMPLIANT",
      width: `${pct}%`,
      barClass: "bg-mint",
    };
  }, [isBlocked, isReverted, activeRun?.totalCostUsdt, policy.agentVaultPerCallCapUsdt]);

  const sessionCapPct = Math.min(
    100,
    Math.round(
      (altanaSessionSpentUsdt /
        Math.max(policy.altanaSessionSpendCapUsdt, 0.001)) *
        100
    )
  );

  async function handleRun(lane: AuditLane) {
    await runAudit({
      domain: domain.trim() || "acmecloud.io",
      lane,
    });
  }

  const aiPayloadEntries = Object.entries(
    activeRun?.xray?.aiVisiblePayload ?? {
      portal: "Ghost CMS (seasaas.ghost.io)",
      auth_email_token: "{{AV_CRED_TOKEN_EMAIL_4C1D}}",
      auth_password_token: "{{AV_CRED_TOKEN_PASS_9F2A}}",
      target_sponsor_domain: domain,
      ai_context_secret_bytes: "0 bytes (REDACTED by Agent Vault)",
    }
  );

  const passToken =
    activeRun?.xray?.aiVisiblePayload?.auth_password_token ||
    activeRun?.xray?.aiVisiblePayload?.vault_token ||
    "{{AV_CRED_TOKEN_PASS_9F2A}}";

  const keystoreShort = `${ledger.altanaKeystoreAddress.slice(
    0,
    6
  )}...${ledger.altanaKeystoreAddress.slice(-4)}`;

  const rubricItems = [
    {
      num: "1",
      label: "Zero-Leak Ghost Sign-In",
      done: proofChecklist.zeroLeakGhost,
    },
    {
      num: "2",
      label: "$0.020 usebuy.ai x402",
      done: proofChecklist.x402Audit,
    },
    {
      num: "3",
      label: "$0.103 Over-Cap Block",
      done: proofChecklist.overCapBlock,
    },
    {
      num: "4",
      label: "Altana Revoke → Revert",
      done: proofChecklist.altanaRevokeRevert,
    },
  ];

  const activeDossier = activeRun?.dossier;

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {/* Compact Editorial Context Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 min-w-0">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            <span>SEA SaaS Weekly · Rina Kusuma (14k Subs)</span>
            <span>/</span>
            <span className="text-forest font-semibold">
              $0.020/audit vs $299/mo SaaS · 0 B password exposure
            </span>
          </div>
          <h1 className="font-serif text-[32px] sm:text-[36px] leading-[1.15] tracking-[-0.02em] text-ink font-normal mt-0.5">
            Ops Command Desk
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface border border-hairline font-mono text-[11px] text-ink-secondary whitespace-nowrap">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                ledger.status === "verified_live" ? "bg-verified" : "bg-warning"
              }`}
            />
            {ledger.status === "verified_live"
              ? "Celo Mainnet Verified"
              : "Preview · Ready for Faucet Spike"}
          </span>
          <Link
            href={`/dossier/${activeSlug}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-forest text-white text-[12.5px] font-semibold hover:bg-forest-hover transition-colors whitespace-nowrap"
          >
            <span>Public Dossier</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-mint" />
          </Link>
        </div>
      </div>

      {/* 4-Proof Checklist Strip */}
      <div className="bg-surface border border-hairline rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-secondary shrink-0">
          <ShieldCheck className="w-3.5 h-3.5 text-forest" />
          <span>4-Step Proof Checklist</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {rubricItems.map((item) => (
            <span
              key={item.num}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[11px] font-medium border transition-colors whitespace-nowrap ${
                item.done
                  ? "bg-verified-bg border-verified-border text-verified font-semibold"
                  : "bg-canvas border-hairline text-ink-secondary"
              }`}
            >
              {item.done ? (
                <CheckCircle2 className="w-3 h-3 text-verified shrink-0" />
              ) : (
                <span className="w-3.5 h-3.5 rounded-full bg-subtle text-ink-muted inline-flex items-center justify-center text-[9.5px] font-bold shrink-0">
                  {item.num}
                </span>
              )}
              <span>{item.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Main 3-Column Bento Grid: stacks below 1280px (xl), wide side rails at xl+ so zero labels clip */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,312px)_minmax(0,1fr)_minmax(0,316px)] gap-4 items-stretch min-w-0">
        {/* COLUMN 1: Sponsor Intake & Guardrails */}
        <section className="min-w-0 card-editorial p-4 xl:p-[18px] flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4 min-w-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    !policy.altanaSessionActive || isBlocked
                      ? "bg-danger"
                      : "bg-verified"
                  }`}
                />
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink whitespace-nowrap">
                  Sponsor Intake
                </h2>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-subtle text-ink-secondary font-mono text-[10.5px] font-medium shrink-0">
                EIP-7702
              </span>
            </div>

            {/* Sponsor Domain Input + Quick Legit/Scam Chips */}
            <div className="flex flex-col gap-2 min-w-0">
              <label
                htmlFor="sponsor-domain-input"
                className="text-[12.5px] font-medium text-ink-secondary"
              >
                Target Sponsor Domain
              </label>
              <div className="flex items-center gap-2 bg-subtle rounded-xl border border-hairline px-3 py-2 focus-within:border-hairline-strong transition-colors min-w-0">
                <Globe className="w-4 h-4 text-ink-muted shrink-0" />
                <input
                  id="sponsor-domain-input"
                  type="text"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  placeholder="acmecloud.io"
                  className="w-full min-w-0 bg-transparent font-mono text-[12px] font-medium text-ink focus:outline-none"
                />
                <span className="px-1.5 py-0.5 rounded bg-surface border border-hairline text-verified font-mono text-[10px] font-semibold shrink-0">
                  TLS
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_DOMAINS.map((item) => {
                  const selected = domain === item.domain;
                  return (
                    <button
                      key={item.domain}
                      type="button"
                      onClick={() => setDomain(item.domain)}
                      className={`px-2 py-0.5 rounded-full font-mono text-[10.5px] border transition-colors ${
                        selected
                          ? item.risky
                            ? "bg-danger-bg border-danger-border text-danger font-semibold"
                            : "bg-forest border-forest text-mint font-semibold"
                          : item.risky
                          ? "bg-surface border-danger-border/60 text-danger hover:bg-danger-bg/50"
                          : "bg-surface border-hairline text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Unmistakable 1-Click Demo Pills (inactive dimmed when another lane is active) */}
            <div className="flex flex-col gap-2 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-ink-secondary">
                  1-Click Execution Lanes
                </span>
                <span className="font-mono text-[10.5px] text-ink-muted">
                  Server-Enforced
                </span>
              </div>

              <div className="flex flex-col gap-2 min-w-0">
                {/* Lane 1: Compliant $0.02 Audit */}
                <button
                  type="button"
                  disabled={runningLane !== null}
                  onClick={() => handleRun("COMPLIANT_AUDIT")}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-full text-[12.5px] font-semibold disabled:opacity-65 transition-all text-left min-w-0 ${
                    activeLane === "COMPLIANT_AUDIT" && isCompleted
                      ? "bg-forest text-white ring-2 ring-mint ring-offset-2 ring-offset-surface"
                      : "bg-forest/85 text-white opacity-60 hover:opacity-100"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {runningLane === "COMPLIANT_AUDIT" ? (
                      <Loader2 className="w-4 h-4 animate-spin text-mint shrink-0" />
                    ) : (
                      <PlayCircle className="w-4 h-4 text-mint shrink-0" />
                    )}
                    <span className="leading-tight">Run Sponsor Audit</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-mint shrink-0">
                    $0.020
                  </span>
                </button>

                {/* Lane 2: Over-Cap Block */}
                <button
                  type="button"
                  disabled={runningLane !== null}
                  onClick={() => handleRun("OVER_CAP_BLOCK")}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-full bg-danger-bg text-danger border border-danger-border text-[12.5px] font-semibold disabled:opacity-65 transition-all text-left min-w-0 ${
                    isBlocked
                      ? "ring-2 ring-danger/45 ring-offset-2 ring-offset-surface opacity-100"
                      : isReverted
                      ? "opacity-60 hover:opacity-100"
                      : "hover:bg-[#fbdcdc]"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {runningLane === "OVER_CAP_BLOCK" ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                    )}
                    <span className="leading-tight">
                      Trigger Over-Cap Block
                    </span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums font-bold shrink-0">
                    $0.103
                  </span>
                </button>

                {/* Lane 3: Post-Revoke Revert */}
                <button
                  type="button"
                  disabled={runningLane !== null}
                  onClick={() => handleRun("POST_REVOKE_REVERT")}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-full bg-warning-bg text-warning border border-warning-border text-[12.5px] font-semibold disabled:opacity-65 transition-all text-left min-w-0 ${
                    isReverted
                      ? "ring-2 ring-warning/45 ring-offset-2 ring-offset-surface opacity-100"
                      : isBlocked
                      ? "opacity-60 hover:opacity-100"
                      : "hover:bg-[#fde9a9]"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {runningLane === "POST_REVOKE_REVERT" ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <RotateCcw className="w-4 h-4 shrink-0" />
                    )}
                    <span className="leading-tight">Test Post-Revoke Revert</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums font-bold shrink-0">
                    REVERT
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Telemetry: Honest Per-Call + Cumulative Altana Session Spend Meters */}
          <div className="flex flex-col gap-3 pt-4 border-t border-hairline min-w-0">
            {/* Meter 1: Per-Call Spend vs Cap */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11.5px] text-ink-secondary">
                  Last Run vs Per-Call Cap
                </span>
                <span
                  className={`font-mono text-[11px] font-semibold tabular-nums ${
                    isBlocked
                      ? "text-danger"
                      : isReverted
                      ? "text-warning"
                      : "text-ink"
                  }`}
                >
                  {perCallMeter.spentLabel}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-subtle overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${perCallMeter.barClass}`}
                  style={{ width: perCallMeter.width }}
                />
              </div>
              {(isBlocked || isReverted) && (
                <span className="font-mono text-[10px] font-semibold text-danger break-words leading-snug">
                  {perCallMeter.statusTag} · {activeRun?.reasonCode}
                </span>
              )}
            </div>

            {/* Meter 2: Cumulative Altana Session Spend */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11.5px] text-ink-secondary">
                  Altana Session Cumulative
                </span>
                <span className="font-mono text-[11px] font-semibold text-ink tabular-nums">
                  ${altanaSessionSpentUsdt.toFixed(3)} / $
                  {policy.altanaSessionSpendCapUsdt.toFixed(3)} USD₮
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
                <div
                  className="h-full rounded-full bg-forest transition-all duration-300"
                  style={{ width: `${sessionCapPct}%` }}
                />
              </div>
            </div>

            {/* Altana Session Status Badge */}
            <div className="flex items-center justify-between gap-2 bg-subtle rounded-xl px-3 py-2.5 border border-hairline/70 min-w-0">
              <div className="flex flex-col min-w-0">
                <span className="text-[11.5px] text-ink-secondary truncate">
                  Altana {policy.altanaSessionId}
                </span>
                <span
                  className={`font-mono text-[11px] font-medium truncate ${
                    policy.altanaSessionActive ? "text-verified" : "text-danger"
                  }`}
                >
                  {policy.altanaSessionActive
                    ? `Active · ${keystoreShort}`
                    : `REVOKED · ${keystoreShort}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRevokeModalOpen(true)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-[10.5px] font-semibold shrink-0 transition-opacity hover:opacity-85 ${
                  policy.altanaSessionActive
                    ? "bg-verified-bg text-verified"
                    : "bg-danger-bg text-danger border border-danger-border"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    policy.altanaSessionActive ? "bg-verified" : "bg-danger"
                  }`}
                />
                {policy.altanaSessionActive ? "LIVE" : "REVOKED"}
              </button>
            </div>
          </div>
        </section>

        {/* COLUMN 2: Dual-Lens X-Ray Viewport */}
        <section className="min-w-0 card-editorial p-4 xl:p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-[18px] h-[18px] text-forest shrink-0" />
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink whitespace-nowrap">
                  Dual-Lens X-Ray Viewport
                </h2>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-semibold whitespace-nowrap ${
                  isBlocked
                    ? "bg-danger-bg text-danger border border-danger-border"
                    : isReverted
                    ? "bg-warning-bg text-warning border border-warning-border"
                    : "bg-verified-bg text-verified"
                }`}
              >
                {isBlocked
                  ? "Over-Cap Policy Enforced"
                  : isReverted
                  ? "Post-Revoke Revert Verified"
                  : "Zero-Leak Proxy"}
              </span>
            </div>

            {/* Side-by-Side 14px Sub-Panes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 flex-1 min-w-0">
              {/* Left Lens: What the AI Sees */}
              <div className="min-w-0 rounded-[14px] bg-subtle/80 border border-hairline p-3.5 flex flex-col justify-between gap-3">
                <div className="flex flex-col gap-2.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-[12.5px] font-semibold text-ink leading-snug">
                      What the AI Sees (0 B Plaintext)
                    </span>
                    <Lock className="w-4 h-4 text-verified shrink-0" />
                  </div>

                  <div className="rounded-xl bg-surface border border-hairline p-3 font-mono text-[11px] text-ink overflow-x-auto leading-[1.6] min-w-0">
                    <div>{"{"}</div>
                    {aiPayloadEntries.map(([key, rawVal], idx) => {
                      const val = String(rawVal);
                      const isVaultToken =
                        val.includes("AV_CRED") || val.includes("{{");
                      const isRedacted =
                        val.toUpperCase().includes("REDACTED") ||
                        val.toUpperCase().includes("BLOCKED") ||
                        val.toUpperCase().includes("REVOKED");
                      const comma =
                        idx < aiPayloadEntries.length - 1 ? "," : "";

                      return (
                        <div key={key} className="pl-2.5 break-all">
                          <span className="text-ink-muted">
                            &quot;{key}&quot;
                          </span>
                          :{" "}
                          {isVaultToken ? (
                            <span className="inline-block px-1 py-0.5 rounded bg-verified-bg text-verified font-semibold break-all">
                              &quot;{val}&quot;
                            </span>
                          ) : isRedacted ? (
                            <span className="inline-block px-1 py-0.5 rounded bg-danger-bg text-danger font-semibold break-all">
                              &quot;{val}&quot;
                            </span>
                          ) : (
                            <span className="text-ink-secondary break-all">
                              &quot;{val}&quot;
                            </span>
                          )}
                          {comma}
                        </div>
                      );
                    })}
                    <div>{"}"}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-hairline font-mono text-[10.5px] text-ink-muted">
                  <span>LLM Context Buffer</span>
                  <span className="text-verified font-semibold tabular-nums">
                    {activeRun?.xray?.plaintextBytesExposedToAi ?? 0} B
                    Plaintext
                  </span>
                </div>
              </div>

              {/* Right Lens: Agent Vault Edge Proxy -> Ghost CMS + Vault Diff + Inline Verdict */}
              <div className="min-w-0 rounded-[14px] bg-subtle/80 border border-hairline p-3.5 flex flex-col justify-between gap-3">
                <div className="flex flex-col gap-2.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-[12.5px] font-semibold text-ink leading-snug">
                      Agent Vault Edge Proxy → Ghost CMS
                    </span>
                    {isBlocked ? (
                      <Ban className="w-4 h-4 text-danger shrink-0" />
                    ) : isReverted ? (
                      <AlertTriangle className="w-4 h-4 text-warning shrink-0" />
                    ) : (
                      <BadgeCheck className="w-4 h-4 text-forest shrink-0" />
                    )}
                  </div>

                  {/* Vault Edge Substitution Diff Box */}
                  <div className="rounded-xl bg-forest text-canvas p-2.5 font-mono text-[10.5px] flex flex-col gap-1 min-w-0">
                    <span className="text-mint/80 uppercase tracking-wider text-[9.5px] font-semibold">
                      Vault Edge Substitution Diff
                    </span>
                    <div className="flex flex-wrap items-center gap-1 break-all leading-snug">
                      <span className="text-mint font-semibold break-all">
                        {passToken}
                      </span>
                      <ArrowRight className="w-3 h-3 text-mint/75 shrink-0" />
                      <span className="text-white">
                        {isBlocked || isReverted
                          ? "[Halted · Not Injected]"
                          : "[Injected at Edge · 0 B to LLM]"}
                      </span>
                    </div>
                  </div>

                  {/* Proxy Action & Inline Sponsor Verdict Card */}
                  <div
                    className={`rounded-xl bg-surface border p-3 flex flex-col gap-2 min-w-0 ${
                      isBlocked
                        ? "border-danger-border"
                        : isReverted
                        ? "border-warning-border"
                        : "border-hairline"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full font-mono text-[10.5px] font-semibold whitespace-nowrap ${
                          isBlocked
                            ? "bg-danger-bg text-danger"
                            : isReverted
                            ? "bg-warning-bg text-warning"
                            : "bg-verified-bg text-verified"
                        }`}
                      >
                        {isBlocked
                          ? "403 BLOCKED"
                          : isReverted
                          ? "0xFD REVERTED"
                          : "201 CREATED"}
                      </span>

                      {/* Inline Sponsor Trust Score / Verdict */}
                      {isCompleted && activeDossier && (
                        <span
                          className={`px-2 py-0.5 rounded-full font-mono text-[10.5px] font-bold tabular-nums whitespace-nowrap ${
                            activeDossier.verdict === "Blocked"
                              ? "bg-danger-bg text-danger border border-danger-border"
                              : activeDossier.verdict === "Caution"
                              ? "bg-warning-bg text-warning border border-warning-border"
                              : "bg-mint-soft text-forest"
                          }`}
                        >
                          {activeDossier.trustScore}/100 · {activeDossier.verdict}
                        </span>
                      )}
                    </div>

                    <p className="text-[12px] text-ink-secondary leading-relaxed break-words">
                      {activeRun?.xray?.proxyAction ||
                        "Authenticated session published via Edge Proxy without exposing credentials to the model runtime."}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {isBlocked ? (
                        <>
                          <span className="px-2 py-0.5 rounded bg-danger-bg font-mono text-[10px] text-danger font-semibold">
                            HARDCAP_DROP
                          </span>
                          <span className="px-2 py-0.5 rounded bg-subtle font-mono text-[10px] text-ink-secondary">
                            $0.000 Spent
                          </span>
                        </>
                      ) : isReverted ? (
                        <>
                          <span className="px-2 py-0.5 rounded bg-warning-bg font-mono text-[10px] text-warning font-semibold">
                            accountHasKey === false
                          </span>
                          <span className="px-2 py-0.5 rounded bg-subtle font-mono text-[10px] text-ink-secondary">
                            EIP-7702 Guard
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="px-2 py-0.5 rounded bg-subtle font-mono text-[10px] text-ink-secondary">
                            HMAC-SHA256
                          </span>
                          <span className="px-2 py-0.5 rounded bg-subtle font-mono text-[10px] text-ink-secondary">
                            Ghost Draft Ready
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-hairline font-mono text-[10.5px] text-ink-muted">
                  <span>Ghost Admin API</span>
                  <span
                    className={
                      isBlocked
                        ? "text-danger font-semibold"
                        : isReverted
                        ? "text-warning font-semibold"
                        : "text-verified font-semibold"
                    }
                  >
                    {isBlocked
                      ? "Publish Skipped"
                      : isReverted
                      ? "Session Invalid"
                      : "Session Verified"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Outcome Proof Ribbon (break-all so long revert reasons never blow column width) */}
          <div
            className={`rounded-xl px-3.5 py-2.5 border flex flex-col gap-1 min-w-0 ${
              isBlocked
                ? "bg-danger-bg/60 border-danger-border text-danger"
                : isReverted
                ? "bg-warning-bg/70 border-warning-border text-warning"
                : "bg-canvas border-hairline text-ink"
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wide shrink-0">
                {activeRun?.reasonCode || "AGENT_VAULT_AND_ALTANA_APPROVED"}
              </span>
              <span className="text-[12px] text-ink-secondary break-words">
                {activeRun?.headline}
              </span>
            </div>
            {activeRun?.altanaRevertReason && (
              <div className="font-mono text-[10.5px] font-semibold text-danger break-all">
                Revert: {activeRun.altanaRevertReason}
              </div>
            )}
          </div>
        </section>

        {/* COLUMN 3: Live usebuy.ai x402 Stream */}
        <section className="min-w-0 card-editorial p-4 xl:p-[18px] flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <Zap className="w-4 h-4 text-forest shrink-0" />
                <h2 className="text-[14.5px] font-semibold tracking-[-0.01em] text-ink whitespace-nowrap">
                  usebuy.ai x402 Stream
                </h2>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-subtle text-ink-secondary font-mono text-[10.5px] font-medium shrink-0 whitespace-nowrap">
                Celo 42220
              </span>
            </div>

            {/* Capability Micropayment Rows */}
            <div className="flex flex-col gap-2.5 min-w-0">
              {(activeRun?.calls ?? []).map((call) => {
                const callBlocked = call.status === "blocked_over_cap";
                const callReverted = call.status === "reverted_session_revoked";
                const shortTx = formatShortHash(call.txHash);

                return (
                  <div
                    key={call.id}
                    className={`rounded-xl border px-2.5 py-2.5 flex flex-col gap-2 min-w-0 ${
                      callBlocked
                        ? "bg-danger-bg/65 border-danger-border"
                        : callReverted
                        ? "bg-warning-bg/55 border-warning-border"
                        : "bg-subtle/75 border-hairline"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5 min-w-0">
                      <span
                        title={call.capability}
                        className={`font-mono text-[11px] font-semibold break-words leading-snug min-w-0 ${
                          callBlocked
                            ? "text-danger"
                            : callReverted
                            ? "text-warning"
                            : "text-ink"
                        }`}
                      >
                        {formatCapabilityLabel(call.capability)}
                      </span>
                      <span
                        className={`font-mono text-[11px] font-bold tabular-nums shrink-0 whitespace-nowrap ${
                          callBlocked
                            ? "text-danger"
                            : callReverted
                            ? "text-warning"
                            : "text-ink"
                        }`}
                      >
                        ${call.costUsdt.toFixed(3)} USD₮
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                      <div className="flex items-center gap-1 flex-wrap min-w-0">
                        {shortTx ? (
                          call.celoscanUrl ? (
                            <a
                              href={call.celoscanUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface border border-hairline font-mono text-[10px] text-ink-secondary hover:text-forest transition-colors"
                            >
                              <span>{shortTx}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-surface border border-hairline font-mono text-[10px] text-ink-secondary">
                              {shortTx}
                            </span>
                          )
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-surface border border-hairline font-mono text-[10px] text-ink-muted whitespace-nowrap">
                            HTTP {call.httpStatus}
                          </span>
                        )}

                        {call.erc8004HeaderSent && (
                          <span className="px-1.5 py-0.5 rounded bg-surface border border-hairline font-mono text-[9.5px] text-ink-secondary whitespace-nowrap">
                            X-8004
                          </span>
                        )}
                      </div>

                      {callBlocked ? (
                        <span className="px-2 py-0.5 rounded-full bg-danger text-white font-mono text-[10px] font-semibold whitespace-nowrap">
                          BLOCKED · 403
                        </span>
                      ) : callReverted ? (
                        <span className="px-2 py-0.5 rounded-full bg-warning text-white font-mono text-[10px] font-semibold whitespace-nowrap">
                          REVERTED
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-verified-bg text-verified font-mono text-[10px] font-semibold whitespace-nowrap">
                          {call.erc8021Tagged ? "ERC-8021" : "Settled"}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Summary Pill + 1-Click Dossier Link */}
          <div className="flex flex-col gap-2.5 pt-2 min-w-0">
            <div
              className={`w-full rounded-2xl px-3 py-2.5 flex items-center justify-center gap-1.5 text-center ${
                isBlocked
                  ? "bg-danger-bg text-danger border border-danger-border"
                  : isReverted
                  ? "bg-warning-bg text-warning border border-warning-border"
                  : "bg-mint text-forest"
              }`}
            >
              {isBlocked ? (
                <ShieldAlert className="w-4 h-4 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 shrink-0" />
              )}
              <span className="font-mono text-[11px] font-semibold tabular-nums leading-snug">
                {isBlocked
                  ? "Blocked · $0.000 USD₮ Spent"
                  : isReverted
                  ? "Revoked · $0.000 USD₮ Spent"
                  : `Total: $${(activeRun?.totalCostUsdt ?? 0.02).toFixed(
                      3
                    )} USD₮ · 0 B Exposed`}
              </span>
            </div>

            <Link
              href={`/dossier/${activeSlug}`}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-full bg-surface border border-hairline-strong text-ink text-[12.5px] font-semibold hover:bg-subtle transition-colors min-w-0"
            >
              <span className="truncate">Open /dossier/{activeSlug}</span>
              <ArrowUpRight className="w-4 h-4 text-forest shrink-0" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
