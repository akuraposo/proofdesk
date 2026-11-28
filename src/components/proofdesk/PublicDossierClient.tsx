"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  AlertTriangle,
  Ban,
  PlayCircle,
  Loader2,
  Copy,
  Check,
  Download,
  ExternalLink,
  ArrowUpRight,
  Sparkles,
  ShieldCheck,
  Wallet,
  Share2,
} from "lucide-react";
import type { SponsorDossier } from "@/types/proofdesk";
import verifiedProof from "@/lib/celo/verified-proof.json";
import { formatAgentId, useProofdesk } from "./ProofdeskContext";

const SEED_CREATED_AT = "2026-11-28T05:00:00.000Z";

const FALLBACK_ACME_DOSSIER: SponsorDossier = {
  slug: "acmecloud",
  brandName: "AcmeCloud AI",
  domain: "acmecloud.io",
  trustScore: 88,
  verdict: "Recommended",
  redFlagsCount: 0,
  summaryBullets: [
    "Verified 34-month B2B developer infrastructure footprint across X and Reddit developer communities with positive organic sentiment.",
    "Zero unresolved billing, rug-pull, or deceptive trial complaints detected across r/SaaS, r/devops, and X search signals.",
    "Transparent enterprise SOC-2 documentation and public pricing tiers align with SEA SaaS Weekly's 14,000-subscriber audience.",
    "Total vetting cost: $0.020 USD₮ via usebuy.ai x402 micropayments vs $299/mo traditional enrichment SaaS.",
  ],
  totalCostUsdt: 0.02,
  calls: [
    {
      id: "acme-1",
      capability: "x.posts.search",
      provider: "usebuy.ai",
      costUsdt: 0.005,
      status: "settled",
      httpStatus: 200,
      erc8021Tagged: true,
      erc8004HeaderSent: true,
      summary: "42 developer threads, positive API uptime sentiment",
      timestamp: SEED_CREATED_AT,
    },
    {
      id: "acme-2",
      capability: "reddit.posts.search",
      provider: "usebuy.ai",
      costUsdt: 0.005,
      status: "settled",
      httpStatus: 200,
      erc8021Tagged: true,
      erc8004HeaderSent: true,
      summary: "Scanned r/SaaS & r/selfhosted — 0 scam alerts",
      timestamp: SEED_CREATED_AT,
    },
    {
      id: "acme-3",
      capability: "cencori.v1.chat.completions",
      provider: "usebuy.ai",
      costUsdt: 0.01,
      status: "settled",
      httpStatus: 200,
      erc8021Tagged: true,
      erc8004HeaderSent: true,
      summary: "Synthesized Trust Score 88/100 and Ghost CMS sponsor draft",
      timestamp: SEED_CREATED_AT,
    },
  ],
  xray: {
    portalName: "Ghost CMS (seasaas.ghost.io)",
    portalUrl: "https://seasaas.ghost.io/ghost",
    aiVisiblePayload: {
      target: "acmecloud.io",
      auth_password_token: "{{AV_CRED_TOKEN_PASS_9F2A}}",
      ai_context_secret_bytes: "0 bytes (REDACTED by Agent Vault)",
    },
    plaintextBytesExposedToAi: 0,
    proxyAction:
      "Injected vault secret at edge -> Authenticated Ghost CMS -> Published Dossier Draft",
    status: "authenticated_zero_leak",
  },
  cmsPublishStatus: "Draft queued in Ghost CMS (seasaas.ghost.io)",
  createdAt: SEED_CREATED_AT,
  erc8004AgentId: verifiedProof.erc8004AgentId || "10167",
  erc8021Tag: verifiedProof.erc8021AttributionTag || "celo_2473a9ea4724",
  mode: "preview",
};

const PRESET_DOMAINS = [
  { domain: "stripe.com", risky: false },
  { domain: "notion.so", risky: false },
  { domain: "linear.app", risky: false },
  { domain: "claim-airdrop-scam.io", risky: true },
];

// Deterministic UTC string (eliminates React Hydration Error #418)
function formatUtc(iso?: string) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toISOString().replace("T", " ").slice(0, 19) + " UTC";
  } catch {
    return iso;
  }
}

function shortTx(txHash?: string) {
  if (!txHash) return null;
  if (txHash.length <= 14) return txHash;
  return `${txHash.slice(0, 6)}...${txHash.slice(-4)}`;
}

// 4 distinct signal slots matching backend 4 summaryBullets (never wraps bullet #4 back to X!)
const SIGNAL_SLOTS = [
  {
    glyph: "𝕏",
    color: "text-ink",
    defaultTitle: "X / Twitter Brand Signal",
    capFallback: "x.posts.search",
    costFallback: "$0.005",
  },
  {
    glyph: "r/",
    color: "text-[#EA580C]",
    defaultTitle: "Reddit Community Consensus",
    capFallback: "reddit.posts.search",
    costFallback: "$0.005",
  },
  {
    glyph: "AI",
    color: "text-forest",
    defaultTitle: "AI Trust & Compliance Synthesis",
    capFallback: "cencori.v1.chat.completions",
    costFallback: "$0.010",
  },
  {
    glyph: "$",
    color: "text-verified",
    defaultTitle: "Total x402 Spend & ROI",
    capFallback: "x402 Settlement Summary",
    costFallback: "$0.020 total",
  },
];

interface EthereumProvider {
  request: (args: { method: string }) => Promise<string[]>;
}

export function PublicDossierClient({ slug }: { slug: string }) {
  const router = useRouter();
  const { ledger, recentDossiers, registerSandboxDossier, refreshStatus } =
    useProofdesk();

  const cachedMatch = useMemo(
    () => recentDossiers.find((d) => d.slug === slug),
    [recentDossiers, slug]
  );

  const [dossier, setDossier] = useState<SponsorDossier | null>(
    cachedMatch ?? (slug === "acmecloud" ? FALLBACK_ACME_DOSSIER : null)
  );
  const [loadingDossier, setLoadingDossier] = useState<boolean>(!cachedMatch);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);

  // Sandbox state (honest Preview default + optional Connect Celo Wallet / Paste Address)
  const [sandboxDomain, setSandboxDomain] = useState("stripe.com");
  const [useCustomWallet, setUseCustomWallet] = useState(false);
  const [customWalletAddress, setCustomWalletAddress] = useState("");
  const [walletStatusMsg, setWalletStatusMsg] = useState<string | null>(null);
  const [runningSandbox, setRunningSandbox] = useState(false);
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const [sandboxJustRan, setSandboxJustRan] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    let active = true;
    async function fetchDossier() {
      setLoadingDossier(true);
      setNotFoundError(null);
      try {
        const res = await fetch(`/api/dossier/${encodeURIComponent(slug)}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          if (active) {
            if (cachedMatch) {
              setDossier(cachedMatch);
            } else if (slug === "acmecloud") {
              setDossier(FALLBACK_ACME_DOSSIER);
            } else {
              setDossier(null);
              setNotFoundError(
                `No cached dossier found yet for "${slug}". Run a 15-second audit on the right to generate one immediately.`
              );
            }
          }
          return;
        }
        const data = await res.json();
        const loaded: SponsorDossier | undefined = data?.dossier ?? data;
        if (active && loaded?.slug) {
          setDossier(loaded);
        }
      } catch {
        if (active && slug === "acmecloud") {
          setDossier(FALLBACK_ACME_DOSSIER);
        }
      } finally {
        if (active) setLoadingDossier(false);
      }
    }

    void fetchDossier();
    return () => {
      active = false;
    };
  }, [slug, cachedMatch]);

  async function handleConnectWallet() {
    setWalletStatusMsg(null);
    const eth = (
      window as unknown as { ethereum?: EthereumProvider }
    ).ethereum;
    if (!eth?.request) {
      setWalletStatusMsg(
        "No injected Celo/EVM wallet detected — paste any 0x address below."
      );
      return;
    }
    try {
      const accounts = await eth.request({ method: "eth_requestAccounts" });
      if (accounts?.[0]) {
        setCustomWalletAddress(accounts[0]);
        setWalletStatusMsg("Wallet connected for independent attribution.");
      }
    } catch {
      setWalletStatusMsg("Wallet connection cancelled — you can paste a 0x address.");
    }
  }

  async function handleRunSandbox(
    e?: React.FormEvent,
    overrideDomain?: string
  ) {
    if (e) e.preventDefault();
    const target = (overrideDomain ?? sandboxDomain)
      .trim()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");
    if (!target) return;

    setRunningSandbox(true);
    setSandboxError(null);
    setSandboxJustRan(false);

    try {
      const payload: { domain: string; userSessionKeyAddress?: string } = {
        domain: target,
      };
      if (useCustomWallet && customWalletAddress.trim()) {
        payload.userSessionKeyAddress = customWalletAddress.trim();
      }

      const res = await fetch("/api/sandbox/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Sandbox audit failed");
      }

      const newDossier: SponsorDossier | undefined = data?.dossier ?? data;
      const newCount: number | undefined =
        typeof data?.independentAuditCount === "number"
          ? data.independentAuditCount
          : undefined;

      if (newDossier?.slug) {
        setDossier(newDossier);
        setNotFoundError(null);
        registerSandboxDossier(newDossier, newCount);
        setSandboxJustRan(true);
        void refreshStatus();
        if (newDossier.slug !== slug) {
          router.push(`/dossier/${encodeURIComponent(newDossier.slug)}`);
        }
      }
    } catch (err) {
      setSandboxError(
        err instanceof Error ? err.message : "Could not complete sandbox audit."
      );
    } finally {
      setRunningSandbox(false);
    }
  }

  function handleCopyShareLink() {
    if (typeof window !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    }
  }

  function handleShareOnX() {
    if (!dossier || typeof window === "undefined") return;
    const shareUrl = window.location.href;
    const text = `Audited ${dossier.brandName} (${dossier.domain}) with Proofdesk: Trust Score ${dossier.trustScore}/100 (${dossier.verdict}) for $${dossier.totalCostUsdt.toFixed(
      3
    )} USD₮ via usebuy.ai x402 + Agent Vault zero-password sign-in & Altana EIP-7702 session keys on Celo. @selfxyz @Celo`;
    const intentUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(
      text
    )}&url=${encodeURIComponent(shareUrl)}`;
    window.open(intentUrl, "_blank", "noopener,noreferrer");
  }

  function handlePrintPdf() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }

  const verdictStyle = useMemo(() => {
    if (!dossier) {
      return {
        box: "bg-verified-bg border-verified-border",
        text: "text-verified",
        icon: CheckCircle2,
      };
    }
    if (dossier.verdict === "Blocked") {
      return {
        box: "bg-danger-bg border-danger-border",
        text: "text-danger",
        icon: Ban,
      };
    }
    if (dossier.verdict === "Caution") {
      return {
        box: "bg-warning-bg border-warning-border",
        text: "text-warning",
        icon: AlertTriangle,
      };
    }
    return {
      box: "bg-verified-bg border-verified-border",
      text: "text-verified",
      icon: CheckCircle2,
    };
  }, [dossier]);

  const VerdictIcon = verdictStyle.icon;
  const auditCount = ledger.independentAuditCount;

  return (
    <div className="flex flex-col gap-5 min-w-0">
      {/* Page Context Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted font-semibold mb-1 flex flex-wrap items-center gap-2">
            <span>SPONSOR VETTING DOSSIER</span>
            <span className="text-hairline">·</span>
            <span className="text-forest font-semibold">
              PUBLIC AUDIT ON CELO 42220
            </span>
          </div>
          <h1 className="font-serif text-[32px] sm:text-[38px] leading-[1.1] text-ink tracking-[-0.02em] font-normal">
            Public Sponsor Dossier &amp; Brand Audit
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint/45 border border-mint-border text-forest text-[11.5px] font-mono font-semibold whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-forest" />
            {dossier?.mode === "live" || ledger.status === "verified_live"
              ? "Verified on Celo Mainnet"
              : "Preview Sandbox · Celo 42220"}
          </span>
        </div>
      </div>

      {/* Recent Dossier Quick Switcher */}
      {recentDossiers.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap no-print">
          <span className="font-mono text-[11px] text-ink-muted uppercase tracking-wider">
            Audited Brands:
          </span>
          {recentDossiers.slice(0, 6).map((item) => {
            const active = item.slug === (dossier?.slug ?? slug);
            return (
              <Link
                key={item.slug}
                href={`/dossier/${item.slug}`}
                className={`px-3 py-1 rounded-full font-mono text-[11.5px] transition-colors ${
                  active
                    ? "bg-forest text-white font-semibold"
                    : "bg-surface border border-hairline text-ink-secondary hover:text-ink"
                }`}
              >
                {item.brandName} ({item.trustScore})
              </Link>
            );
          })}
        </div>
      )}

      {/* Row 1 Bento Layout: 7 cols Left Dossier / 5 cols Right Celo-Mint Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch min-w-0">
        {/* LEFT COLUMN (7 cols): Editorial Sponsor Dossier Card */}
        <section className="lg:col-span-7 min-w-0 card-editorial p-6 sm:p-7 flex flex-col justify-between">
          {loadingDossier && !dossier ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-ink-secondary">
              <Loader2 className="w-6 h-6 animate-spin text-forest" />
              <span className="font-mono text-[12px]">
                Loading Sponsor Dossier for &ldquo;{slug}&rdquo;...
              </span>
            </div>
          ) : !dossier ? (
            <div className="flex flex-col items-center justify-center py-16 text-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-subtle flex items-center justify-center text-forest">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="max-w-md space-y-1.5">
                <h2 className="font-serif text-[26px] text-ink font-normal">
                  Dossier Not Generated Yet
                </h2>
                <p className="text-[13.5px] text-ink-secondary">
                  {notFoundError}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const guessed = slug.includes(".") ? slug : `${slug}.com`;
                  setSandboxDomain(guessed);
                  void handleRunSandbox(undefined, guessed);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-forest text-white text-[13px] font-semibold hover:bg-forest-hover transition-colors"
              >
                <PlayCircle className="w-4 h-4 text-mint" />
                <span>Audit &ldquo;{slug}&rdquo; Now ($0.020 USD₮)</span>
              </button>
            </div>
          ) : (
            <>
              <div>
                {/* Dossier Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-hairline">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded font-mono text-[11px] font-semibold bg-subtle text-forest uppercase">
                        DOSSIER #{dossier.slug.toUpperCase()}
                      </span>
                      <span className="text-[12px] font-mono text-ink-muted">
                        {dossier.domain}
                      </span>
                      {sandboxJustRan && (
                        <span className="px-2 py-0.5 rounded-full bg-mint text-forest font-mono text-[10.5px] font-bold">
                          JUST AUDITED
                        </span>
                      )}
                    </div>
                    <h2 className="font-serif text-[28px] sm:text-[32px] leading-[1.15] text-ink tracking-[-0.02em] font-normal">
                      {dossier.brandName}{" "}
                      <span className="text-ink-secondary">
                        (Sponsor Vetting Report)
                      </span>
                    </h2>
                    <p className="text-[13px] text-ink-secondary">
                      Sponsor vetting report published for{" "}
                      <strong className="text-ink font-semibold">
                        SEA SaaS Weekly
                      </strong>{" "}
                      via Agent Vault zero-leak proxy
                    </p>
                  </div>

                  {/* Trust Score Badge */}
                  <div
                    className={`border px-4 py-2.5 rounded-xl text-right flex flex-col items-end shrink-0 ${verdictStyle.box}`}
                  >
                    <span
                      className={`text-[10.5px] font-mono uppercase font-bold tracking-wide ${verdictStyle.text}`}
                    >
                      Trust Score
                    </span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className="font-serif text-[34px] font-normal text-forest leading-none tabular-nums">
                        {dossier.trustScore}
                      </span>
                      <span className="text-[13px] font-mono text-ink-muted">
                        / 100
                      </span>
                    </div>
                    <span
                      className={`text-[11.5px] font-semibold flex items-center gap-1 mt-1 ${verdictStyle.text}`}
                    >
                      <VerdictIcon className="w-3.5 h-3.5" />
                      {dossier.verdict}
                    </span>
                  </div>
                </div>

                {/* Real-Time Cross-Channel Signals (4 distinct icons/labels — Signal #4 = Total x402 Spend) */}
                <div className="py-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold uppercase tracking-wider font-mono text-ink-muted text-[11px]">
                      Cross-Channel Verification Signals
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold font-mono border ${
                        dossier.redFlagsCount === 0
                          ? "bg-verified-bg text-verified border-verified-border"
                          : "bg-danger-bg text-danger border-danger-border"
                      }`}
                    >
                      {dossier.redFlagsCount === 0
                        ? "0 Red Flags Detected"
                        : `${dossier.redFlagsCount} ${
                            dossier.redFlagsCount === 1
                              ? "Red Flag"
                              : "Red Flags"
                          } Flagged`}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {dossier.summaryBullets.map((bullet, idx) => {
                      const slot =
                        SIGNAL_SLOTS[Math.min(idx, SIGNAL_SLOTS.length - 1)];
                      const isSummaryRow = idx >= 3;
                      const callMatch = !isSummaryRow
                        ? dossier.calls[idx]
                        : undefined;
                      const splitIdx = bullet.indexOf(":");
                      const title =
                        splitIdx > 0 && splitIdx < 48
                          ? bullet.slice(0, splitIdx)
                          : slot.defaultTitle;
                      const body =
                        splitIdx > 0 && splitIdx < 48
                          ? bullet.slice(splitIdx + 1).trim()
                          : bullet;

                      return (
                        <div
                          key={`${dossier.slug}-bullet-${idx}`}
                          className="p-3.5 rounded-[14px] bg-subtle-light border border-hairline flex items-start gap-3"
                        >
                          <div
                            className={`w-7 h-7 rounded-full bg-surface border border-hairline flex items-center justify-center shrink-0 mt-0.5 text-[11px] font-mono font-bold ${slot.color}`}
                          >
                            {slot.glyph}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[13px] font-semibold text-ink">
                                {title}
                              </span>
                              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                                {isSummaryRow
                                  ? `${slot.capFallback} · $${dossier.totalCostUsdt.toFixed(
                                      3
                                    )} USD₮`
                                  : `${
                                      callMatch?.capability || slot.capFallback
                                    } · $${(
                                      callMatch?.costUsdt ?? 0.005
                                    ).toFixed(3)}`}
                              </span>
                            </div>
                            <p className="text-ink-secondary text-[12.5px] mt-1 leading-relaxed">
                              {body}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Clickable Source Receipts */}
              <div className="pt-4 border-t border-hairline">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-ink-muted mb-2.5">
                  <span>SOURCE x402 RECEIPTS (USEBUY.AI)</span>
                  <span className="text-forest font-semibold">
                    Zero Plaintext Bytes Exposed · $
                    {dossier.totalCostUsdt.toFixed(3)} USD₮
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11.5px]">
                  {dossier.calls.map((call) => {
                    const formattedHash = shortTx(call.txHash);
                    const href = call.celoscanUrl || "#";
                    const isExternal = Boolean(call.celoscanUrl);

                    const content = (
                      <>
                        <div className="flex flex-col min-w-0">
                          <span className="text-ink font-semibold truncate text-[11px]">
                            {call.capability.split(".").slice(0, 2).join(".")}
                          </span>
                          <span className="text-ink-muted truncate text-[10.5px]">
                            {formattedHash || "Preview Receipt"}
                          </span>
                        </div>
                        <span className="text-forest font-semibold tabular-nums flex items-center gap-0.5 shrink-0">
                          ${call.costUsdt.toFixed(3)}
                          {isExternal && <ArrowUpRight className="w-3 h-3" />}
                        </span>
                      </>
                    );

                    return isExternal ? (
                      <a
                        key={call.id}
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2.5 rounded-xl border border-hairline bg-surface hover:border-forest transition-colors flex items-center justify-between gap-2"
                      >
                        {content}
                      </a>
                    ) : (
                      <div
                        key={call.id}
                        className="p-2.5 rounded-xl border border-hairline bg-surface flex items-center justify-between gap-2"
                      >
                        {content}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </section>

        {/* RIGHT COLUMN (5 cols): Celo-Mint Hero Card "15-Second Brand Audit Sandbox" */}
        <section className="lg:col-span-5 min-w-0 bg-mint border-2 border-mint-border rounded-[20px] p-6 sm:p-7 flex flex-col justify-between text-[#142307] relative overflow-hidden">
          <div className="flex flex-col gap-4 relative z-10">
            {/* Top Tag Row */}
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-forest text-mint uppercase tracking-wider">
                Preview Sandbox Session
              </span>
              <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#1D3B07] font-semibold">
                <span className="w-2 h-2 rounded-full bg-forest" />
                1-Click Demo
              </div>
            </div>

            <div>
              <h2 className="font-serif text-[32px] sm:text-[36px] font-normal tracking-[-0.02em] text-[#0F2305] leading-[1.1]">
                15-Second Brand Audit Sandbox
              </h2>
              <p className="text-[13px] text-[#243E0F] mt-2 leading-relaxed font-medium">
                Judges &amp; creators: test any legit or risky sponsor domain.
                Run an isolated preview audit—or connect your Celo address for
                independent attribution.
              </p>
            </div>

            {/* Interactive Domain Form */}
            <form
              onSubmit={(e) => void handleRunSandbox(e)}
              className="space-y-3"
            >
              <div>
                <label
                  htmlFor="sandbox-domain-input"
                  className="block text-[11px] font-mono font-semibold uppercase text-[#234208] mb-1.5"
                >
                  Target Sponsor Web Domain
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 font-mono text-[12.5px] text-[#557833] pointer-events-none">
                    https://
                  </span>
                  <input
                    id="sandbox-domain-input"
                    type="text"
                    value={sandboxDomain}
                    onChange={(e) => setSandboxDomain(e.target.value)}
                    placeholder="stripe.com"
                    className="w-full bg-surface border border-[#7DC42F] rounded-xl pl-[74px] pr-[64px] py-2.5 text-[13.5px] font-mono text-ink font-semibold focus:outline-none focus:ring-2 focus:ring-forest"
                  />
                  <span className="absolute right-2.5 px-1.5 py-0.5 bg-mint-soft border border-mint-border rounded text-[10px] font-mono text-forest font-semibold">
                    TLS 1.3
                  </span>
                </div>
              </div>

              {/* Quick Preset Pills (includes risky claim-airdrop-scam.io!) */}
              <div className="flex items-center flex-wrap gap-1.5">
                <span className="text-[11px] font-mono text-[#2C4B10]">
                  Presets:
                </span>
                {PRESET_DOMAINS.map((preset) => (
                  <button
                    key={preset.domain}
                    type="button"
                    onClick={() => setSandboxDomain(preset.domain)}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium border transition-colors ${
                      sandboxDomain === preset.domain
                        ? preset.risky
                          ? "bg-danger text-white border-danger"
                          : "bg-forest text-mint border-forest"
                        : preset.risky
                        ? "bg-danger-bg text-danger border-danger-border hover:bg-[#fad6d6]"
                        : "bg-surface/85 hover:bg-surface text-[#1A3807] border-[#88CE39]"
                    }`}
                  >
                    {preset.domain}
                  </button>
                ))}
              </div>

              {/* Honest Session Mode & Optional Celo Wallet Attribution */}
              <div className="bg-surface/90 border border-[#8BD13C] rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11.5px] font-mono">
                  <span className="text-[#40562C]">Execution Mode:</span>
                  <span className="font-semibold text-forest">
                    {useCustomWallet && customWalletAddress.trim()
                      ? "Custom Celo Address"
                      : "Preview Sandbox Session"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11.5px] font-mono tabular-nums">
                  <span className="text-[#40562C]">x402 Audit Cost:</span>
                  <span className="font-semibold text-forest">
                    $0.020 USD₮ (Cap $0.030)
                  </span>
                </div>

                {/* Optional Connect Wallet / Paste Address Toggle */}
                <div className="pt-2 border-t border-mint-soft flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setUseCustomWallet((v) => !v)}
                    className="inline-flex items-center justify-between w-full text-[11px] font-mono font-semibold text-forest hover:underline"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5" />
                      <span>
                        Connect Celo Wallet / Paste Address (Optional)
                      </span>
                    </span>
                    <span>{useCustomWallet ? "Hide" : "Expand"}</span>
                  </button>

                  {useCustomWallet && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={customWalletAddress}
                          onChange={(e) =>
                            setCustomWalletAddress(e.target.value)
                          }
                          placeholder="0x... (optional Celo address)"
                          className="flex-1 min-w-0 bg-canvas border border-hairline rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-ink focus:outline-none focus:border-forest"
                        />
                        <button
                          type="button"
                          onClick={() => void handleConnectWallet()}
                          className="px-2.5 py-1.5 rounded-lg bg-forest text-mint font-mono text-[10.5px] font-semibold shrink-0 hover:bg-forest-hover transition-colors"
                        >
                          Connect
                        </button>
                      </div>
                      {walletStatusMsg && (
                        <span className="text-[10.5px] text-ink-secondary font-sans">
                          {walletStatusMsg}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {sandboxError && (
                <div className="p-2.5 rounded-xl bg-danger-bg border border-danger-border text-danger text-[12px] font-medium">
                  {sandboxError}
                </div>
              )}

              {/* Primary 1-Click Action Button */}
              <button
                type="submit"
                disabled={runningSandbox}
                className="w-full bg-forest hover:bg-forest-hover text-white py-3 px-4 rounded-full text-[13.5px] font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-65 shadow-xs"
              >
                {runningSandbox ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-mint" />
                    <span>Running 3 usebuy.ai x402 Checks...</span>
                  </>
                ) : (
                  <>
                    <PlayCircle className="w-4 h-4 text-mint" />
                    <span>Run Brand Audit ($0.020)</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Live Independent Audit Counter (Proper Pluralization) */}
          <div className="mt-5 pt-3.5 border-t border-[#84C936] flex items-center justify-between gap-2 text-[12px] font-mono relative z-10">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-forest shrink-0" />
              <span className="text-[#142B05] font-bold tabular-nums">
                {auditCount}{" "}
                {auditCount === 1
                  ? "Independent Creator Audit"
                  : "Independent Creator Audits"}
              </span>
            </div>
            <span className="text-[11px] font-medium text-[#2F4F13] shrink-0">
              Preview Counter
            </span>
          </div>
        </section>
      </div>

      {/* Row 2: Full-Width Cryptographic Provenance Footer Card */}
      {dossier && (
        <section className="card-editorial p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3.5 text-[12px] font-mono">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-verified" />
                <span className="font-semibold text-ink">Ghost CMS:</span>
                <span className="text-ink-secondary bg-canvas px-2.5 py-1 rounded-md border border-hairline">
                  {formatUtc(dossier.createdAt)}
                </span>
              </div>

              <div className="h-4 w-[1px] bg-hairline hidden sm:block" />

              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-ink">ERC-8004:</span>
                <span className="bg-mint-soft text-forest font-semibold px-2 py-0.5 rounded border border-mint-border/70">
                  {formatAgentId(
                    dossier.erc8004AgentId?.trim() || ledger.erc8004AgentId
                  )}
                </span>
              </div>

              <div className="h-4 w-[1px] bg-hairline hidden sm:block" />

              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-ink">x402 Settled:</span>
                <span className="bg-forest text-mint font-semibold px-2 py-0.5 rounded tabular-nums">
                  ${dossier.totalCostUsdt.toFixed(3)} USD₮
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0 no-print">
              <button
                type="button"
                onClick={handleShareOnX}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-forest hover:bg-forest-hover text-white text-[12.5px] font-semibold transition-colors"
              >
                <Share2 className="w-3.5 h-3.5 text-mint" />
                <span>Share Proof on X</span>
              </button>

              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-hairline-strong hover:bg-subtle text-[12.5px] font-semibold text-ink transition-colors"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-verified" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-ink-muted" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-hairline-strong hover:bg-subtle text-[12.5px] font-semibold text-ink transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-ink-muted" />
                <span>Export PDF</span>
              </button>

              <a
                href={ledger.erc8004ScanUrl || "https://8004scan.io"}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-subtle hover:bg-hairline text-[12px] font-mono font-medium text-forest transition-colors"
              >
                <span>8004scan</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
