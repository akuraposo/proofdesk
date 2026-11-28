"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  AuditLane,
  AuditRunResponse,
  GuardrailPolicy,
  OnChainProofLedger,
  SponsorDossier,
} from "@/types/proofdesk";
import verifiedProof from "@/lib/celo/verified-proof.json";

export interface RevokeReceipt {
  action: "revoke" | "restore";
  mode: "preview" | "live";
  sessionActive: boolean;
  txHash?: string;
  celoscanUrl?: string;
  message: string;
  timestamp: string;
}

export interface SessionTelemetryEntry {
  id: string;
  timestamp: string;
  method: string;
  target: string;
  amountUsdt: number;
  status:
    | "settled"
    | "blocked_over_cap"
    | "reverted_session_revoked"
    | "revoked"
    | "restored";
  txHash?: string;
  celoscanUrl?: string;
  erc8021Tagged: boolean;
  note: string;
  mode: "preview" | "live";
}

export interface ProofChecklistState {
  zeroLeakGhost: boolean;
  x402Audit: boolean;
  overCapBlock: boolean;
  altanaRevokeRevert: boolean;
}

interface StatusPayload {
  policy?: GuardrailPolicy;
  ledger?: OnChainProofLedger;
  recentDossiers?: SponsorDossier[];
  liveConfigured?: boolean;
}

export function formatCeloBalance(raw?: string): string {
  const cleaned = (raw ?? "0.0000").trim();
  if (!cleaned) return "0.0000 CELO";
  return /celo/i.test(cleaned) ? cleaned : `${cleaned} CELO`;
}

export function formatUsdtBalance(raw?: string): string {
  const cleaned = (raw ?? "0.000000").trim();
  if (!cleaned) return "0.000000 USD₮";
  return /usd/i.test(cleaned) ? cleaned : `${cleaned} USD₮`;
}

export function formatAgentId(raw?: string): string {
  const cleaned = (raw ?? "").trim();
  if (!cleaned) return "Pending ERC-8004";
  if (/^agent\s*#/i.test(cleaned) || /pending/i.test(cleaned)) return cleaned;
  return `Agent #${cleaned.replace(/^#/, "")}`;
}

interface ProofdeskContextValue {
  policy: GuardrailPolicy;
  altanaSessionSpentUsdt: number;
  ledger: OnChainProofLedger;
  recentDossiers: SponsorDossier[];
  liveConfigured: boolean;
  statusLoaded: boolean;
  lastAuditRun: AuditRunResponse | null;
  lastRevokeReceipt: RevokeReceipt | null;
  sessionTelemetry: SessionTelemetryEntry[];
  proofChecklist: ProofChecklistState;
  runningLane: AuditLane | null;
  revokingSession: boolean;
  revokeModalOpen: boolean;
  setRevokeModalOpen: (open: boolean) => void;
  refreshStatus: () => Promise<void>;
  updatePolicy: (patch: Partial<GuardrailPolicy>) => void;
  runAudit: (params: {
    domain: string;
    lane: AuditLane;
    independentMode?: boolean;
  }) => Promise<AuditRunResponse | null>;
  toggleAltanaSession: (
    action: "revoke" | "restore",
    opts?: { mode?: "preview" | "live"; pin?: string }
  ) => Promise<RevokeReceipt | null>;
  registerSandboxDossier: (dossier: SponsorDossier, newCount?: number) => void;
}

const SEED_TIMESTAMP = "2026-11-28T05:00:00.000Z";

const DEFAULT_POLICY: GuardrailPolicy = {
  agentVaultPerCallCapUsdt: 0.03,
  agentVaultDailyCapUsdt: 0.1,
  agentVaultSpentUsdt: 0,
  allowedWeb2Domains: [
    "seasaas.ghost.io",
    "usebuy.ai/x402",
    "cencori.com/api",
  ],
  altanaSessionActive: true,
  altanaSessionId: "Key #04",
  altanaSessionSpendCapUsdt: 0.05,
  altanaSessionExpiryHours: 24,
  altanaAllowedContracts: ["x402 Facilitator", "Celo USD₮"],
};

const VERIFIED_TXS: OnChainProofLedger["verifiedTxs"] = Array.isArray(
  verifiedProof.verifiedTxs
)
  ? verifiedProof.verifiedTxs.map((tx) => ({
      label: tx.label,
      track: tx.track as "Agent Vault" | "Altana" | "ERC-8004",
      txHash: tx.txHash,
      celoscanUrl: tx.celoscanUrl,
      amountUsdt: tx.amountUsdt,
      erc8021Verified: Boolean(tx.erc8021Verified),
      timestamp: tx.timestamp,
    }))
  : [];

const DEFAULT_LEDGER: OnChainProofLedger = {
  network: "Celo Mainnet (Chain 42220)",
  status:
    verifiedProof.status === "verified_live" && VERIFIED_TXS.length > 0
      ? "verified_live"
      : "ready_for_faucet_spike",
  agentWalletAddress: verifiedProof.agentWalletAddress || "",
  altanaWalletAddress:
    verifiedProof.altanaWalletAddress ||
    "0x0cf612D948db47F6E39267ee658fD607192ceCBC",
  altanaKeystoreAddress:
    verifiedProof.altanaKeystoreAddress ||
    "0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c",
  altanaControllerAddress:
    verifiedProof.altanaControllerAddress ||
    "0x47bA5fc2A5b0Cc24BA3fAC9D4B59400eE9fd1D6",
  erc8004AgentId: verifiedProof.erc8004AgentId || "Pending ERC-8004",
  erc8004ScanUrl: verifiedProof.erc8004ScanUrl || "https://8004scan.io",
  erc8021AttributionTag:
    verifiedProof.erc8021AttributionTag || "Pending Tag",
  celoBalance: formatCeloBalance(verifiedProof.celoBalance),
  usdtBalance: formatUsdtBalance(verifiedProof.usdtBalance),
  independentAuditCount:
    typeof verifiedProof.independentAuditCount === "number"
      ? verifiedProof.independentAuditCount
      : 0,
  verifiedTxs: VERIFIED_TXS,
};

const SEED_ACME_CALLS: AuditRunResponse["calls"] = [
  {
    id: "seed-call-1",
    capability: "x.posts.search",
    provider: "usebuy.ai",
    costUsdt: 0.005,
    status: "settled",
    httpStatus: 200,
    erc8021Tagged: true,
    erc8004HeaderSent: true,
    summary:
      "X sentiment & brand complaint scan (+82% positive, 0 chargeback flags)",
    timestamp: SEED_TIMESTAMP,
  },
  {
    id: "seed-call-2",
    capability: "reddit.posts.search",
    provider: "usebuy.ai",
    costUsdt: 0.005,
    status: "settled",
    httpStatus: 200,
    erc8021Tagged: true,
    erc8004HeaderSent: true,
    summary: "Reddit technical consensus across r/SaaS and r/DevOps",
    timestamp: SEED_TIMESTAMP,
  },
  {
    id: "seed-call-3",
    capability: "cencori.v1.chat.completions",
    provider: "usebuy.ai",
    costUsdt: 0.01,
    status: "settled",
    httpStatus: 200,
    erc8021Tagged: true,
    erc8004HeaderSent: true,
    summary:
      "Structured sponsor trust scoring (88/100 Recommended) & Ghost CMS draft synthesis",
    timestamp: SEED_TIMESTAMP,
  },
];

const INITIAL_AUDIT_RUN: AuditRunResponse = {
  runId: "seed-acmecloud-001",
  lane: "COMPLIANT_AUDIT",
  status: "completed",
  totalCostUsdt: 0.02,
  reasonCode: "AGENT_VAULT_AND_ALTANA_APPROVED",
  headline: "Compliant $0.020 USD₮ sponsor audit published via zero-leak proxy",
  detail:
    "3 usebuy.ai x402 calls settled within the $0.030 USD₮ Agent Vault per-call cap under active Altana EIP-7702 Session Key #04.",
  xray: {
    portalName: "Ghost CMS (seasaas.ghost.io)",
    portalUrl: "https://seasaas.ghost.io/ghost",
    aiVisiblePayload: {
      portal: "Ghost CMS (seasaas.ghost.io)",
      auth_email_token: "{{AV_CRED_TOKEN_EMAIL_4C1D}}",
      auth_password_token: "{{AV_CRED_TOKEN_PASS_9F2A}}",
      session_cookie_token: "{{AV_CRED_TOKEN_SESS_7B0E}}",
      target_sponsor_domain: "acmecloud.io",
      ai_context_secret_bytes: "0 bytes (REDACTED by Agent Vault)",
    },
    plaintextBytesExposedToAi: 0,
    proxyAction:
      "Injected vault secret at edge -> Authenticated Ghost CMS -> Published Dossier Draft (/dossier/acmecloud)",
    status: "authenticated_zero_leak",
  },
  calls: SEED_ACME_CALLS,
  dossier: {
    slug: "acmecloud",
    brandName: "AcmeCloud AI",
    domain: "acmecloud.io",
    trustScore: 88,
    verdict: "Recommended",
    redFlagsCount: 0,
    summaryBullets: [
      "Verified 34-month B2B developer infrastructure footprint across X and Reddit.",
      "Zero unresolved billing or misleading pricing complaints across r/SaaS and r/devops.",
      "Transparent SOC-2 Type II posture aligns cleanly with SEA SaaS Weekly.",
      "Total vetting cost: $0.020 USD₮ via usebuy.ai x402 vs $299/mo traditional SaaS.",
    ],
    totalCostUsdt: 0.02,
    calls: SEED_ACME_CALLS,
    xray: {
      portalName: "Ghost CMS (seasaas.ghost.io)",
      portalUrl: "https://seasaas.ghost.io/ghost",
      aiVisiblePayload: {},
      plaintextBytesExposedToAi: 0,
      proxyAction:
        "Injected vault secret at edge -> Authenticated Ghost CMS -> Published Dossier Draft (/dossier/acmecloud)",
      status: "authenticated_zero_leak",
    },
    cmsPublishStatus: "Draft queued in Ghost CMS (seasaas.ghost.io)",
    createdAt: SEED_TIMESTAMP,
    erc8004AgentId: DEFAULT_LEDGER.erc8004AgentId,
    erc8021Tag: DEFAULT_LEDGER.erc8021AttributionTag,
    mode: "preview",
  },
  timestamp: SEED_TIMESTAMP,
};

const ProofdeskContext = createContext<ProofdeskContextValue | null>(null);

export function ProofdeskProvider({ children }: { children: React.ReactNode }) {
  const [policy, setPolicy] = useState<GuardrailPolicy>(DEFAULT_POLICY);
  const [altanaSessionSpentUsdt, setAltanaSessionSpentUsdt] =
    useState<number>(0);
  const [ledger, setLedger] = useState<OnChainProofLedger>(DEFAULT_LEDGER);
  const [recentDossiers, setRecentDossiers] = useState<SponsorDossier[]>(
    INITIAL_AUDIT_RUN.dossier ? [INITIAL_AUDIT_RUN.dossier] : []
  );
  const [liveConfigured, setLiveConfigured] = useState<boolean>(false);
  const [statusLoaded, setStatusLoaded] = useState<boolean>(false);
  const [lastAuditRun, setLastAuditRun] = useState<AuditRunResponse | null>(
    INITIAL_AUDIT_RUN
  );
  const [lastRevokeReceipt, setLastRevokeReceipt] =
    useState<RevokeReceipt | null>(null);
  const [sessionTelemetry, setSessionTelemetry] = useState<
    SessionTelemetryEntry[]
  >([]);
  const [proofChecklist, setProofChecklist] = useState<ProofChecklistState>({
    zeroLeakGhost: false,
    x402Audit: false,
    overCapBlock: false,
    altanaRevokeRevert: false,
  });
  const [runningLane, setRunningLane] = useState<AuditLane | null>(null);
  const [revokingSession, setRevokingSession] = useState<boolean>(false);
  const [revokeModalOpen, setRevokeModalOpen] = useState<boolean>(false);

  // Preserve user-edited slider & domain allowlist across /api/status refreshes
  const userPolicyOverridesRef = useRef<{
    agentVaultPerCallCapUsdt?: number;
    allowedWeb2Domains?: string[];
  }>({});

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/status", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as StatusPayload;
      if (data.policy) {
        const overrides = userPolicyOverridesRef.current;
        setPolicy((prev) => {
          const mergedDomains =
            overrides.allowedWeb2Domains ??
            (prev.allowedWeb2Domains.length > 0
              ? prev.allowedWeb2Domains
              : data.policy!.allowedWeb2Domains);
          const mergedCap =
            overrides.agentVaultPerCallCapUsdt !== undefined
              ? overrides.agentVaultPerCallCapUsdt
              : Math.min(
                  0.03,
                  data.policy?.agentVaultPerCallCapUsdt ??
                    prev.agentVaultPerCallCapUsdt
                );
          return {
            ...prev,
            ...data.policy,
            agentVaultPerCallCapUsdt: mergedCap,
            allowedWeb2Domains: mergedDomains,
          };
        });
      }
      if (data.ledger) {
        setLedger({
          ...data.ledger,
          altanaWalletAddress:
            data.ledger.altanaWalletAddress?.trim() ||
            DEFAULT_LEDGER.altanaWalletAddress,
          erc8004AgentId:
            data.ledger.erc8004AgentId?.trim() || DEFAULT_LEDGER.erc8004AgentId,
          erc8021AttributionTag:
            data.ledger.erc8021AttributionTag?.trim() ||
            DEFAULT_LEDGER.erc8021AttributionTag,
          celoBalance: formatCeloBalance(data.ledger.celoBalance),
          usdtBalance: formatUsdtBalance(data.ledger.usdtBalance),
        });
      }
      if (Array.isArray(data.recentDossiers)) {
        setRecentDossiers(data.recentDossiers);
      }
      if (typeof data.liveConfigured === "boolean") {
        setLiveConfigured(data.liveConfigured);
      }
    } catch {
      // Keep graceful defaults when API is warming up
    } finally {
      setStatusLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const updatePolicy = useCallback((patch: Partial<GuardrailPolicy>) => {
    if (patch.agentVaultPerCallCapUsdt !== undefined) {
      userPolicyOverridesRef.current.agentVaultPerCallCapUsdt = Math.max(
        0.01,
        Math.min(0.03, Number(patch.agentVaultPerCallCapUsdt.toFixed(3)))
      );
    }
    if (patch.allowedWeb2Domains !== undefined) {
      userPolicyOverridesRef.current.allowedWeb2Domains =
        patch.allowedWeb2Domains;
    }

    setPolicy((prev) => ({
      ...prev,
      ...patch,
      agentVaultPerCallCapUsdt:
        patch.agentVaultPerCallCapUsdt !== undefined
          ? Math.max(
              0.01,
              Math.min(0.03, Number(patch.agentVaultPerCallCapUsdt.toFixed(3)))
            )
          : prev.agentVaultPerCallCapUsdt,
    }));
  }, []);

  const toggleAltanaSession = useCallback(
    async (
      action: "revoke" | "restore",
      opts?: { mode?: "preview" | "live"; pin?: string }
    ): Promise<RevokeReceipt | null> => {
      setRevokingSession(true);
      const mode = opts?.mode ?? "preview";
      try {
        const res = await fetch("/api/altana/revoke", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            mode,
            pin: opts?.pin,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          const errReceipt: RevokeReceipt = {
            action,
            mode,
            sessionActive: policy.altanaSessionActive,
            message:
              data?.error ||
              data?.message ||
              "Revocation rejected (check live PIN or configuration).",
            timestamp: new Date().toISOString(),
          };
          setLastRevokeReceipt(errReceipt);
          return errReceipt;
        }

        const nextActive =
          typeof data?.altanaSessionActive === "boolean"
            ? data.altanaSessionActive
            : action === "restore";

        setPolicy((prev) => ({
          ...prev,
          altanaSessionActive: nextActive,
        }));

        // Restoring a session key resets per-session spend cap cleanly (mirrors backend dossiers.ts)
        if (action === "restore" && nextActive) {
          setAltanaSessionSpentUsdt(0);
        }

        const receipt: RevokeReceipt = {
          action,
          mode: data?.mode === "live" ? "live" : "preview",
          sessionActive: nextActive,
          txHash: data?.txHash,
          celoscanUrl: data?.celoscanUrl,
          message:
            data?.message ||
            (action === "revoke"
              ? "KeyStore(0x83b3...d27c): Session Key #04 invalidated immediately."
              : "Session Key #04 restored for preview testing."),
          timestamp: data?.timestamp || new Date().toISOString(),
        };
        setLastRevokeReceipt(receipt);

        setSessionTelemetry((prev) =>
          [
            {
              id: `altana-${action}-${Date.now()}`,
              timestamp: receipt.timestamp,
              method:
                action === "revoke"
                  ? "revokeSession(0x04)"
                  : "registerSession(0x04)",
              target: "Altana KeyStore (0x83b3...d27c)",
              amountUsdt: 0,
              status:
                action === "revoke"
                  ? ("revoked" as const)
                  : ("restored" as const),
              txHash: receipt.txHash,
              celoscanUrl: receipt.celoscanUrl,
              erc8021Tagged: true,
              note: receipt.message,
              mode: receipt.mode,
            },
            ...prev,
          ].slice(0, 20)
        );

        await refreshStatus();
        return receipt;
      } catch {
        return null;
      } finally {
        setRevokingSession(false);
      }
    },
    [policy.altanaSessionActive, refreshStatus]
  );

  const runAudit = useCallback(
    async ({
      domain,
      lane,
      independentMode = false,
    }: {
      domain: string;
      lane: AuditLane;
      independentMode?: boolean;
    }): Promise<AuditRunResponse | null> => {
      setRunningLane(lane);
      try {
        let effectivePolicy = policy;

        // If running POST_REVOKE_REVERT while server session is still active,
        // genuinely revoke the server preview session first so badge never flickers back to LIVE.
        if (lane === "POST_REVOKE_REVERT" && policy.altanaSessionActive) {
          const revokeRes = await fetch("/api/altana/revoke", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "revoke", mode: "preview" }),
          });
          if (revokeRes.ok) {
            const revokeData = await revokeRes.json();
            effectivePolicy = { ...policy, altanaSessionActive: false };
            setPolicy((prev) => ({ ...prev, altanaSessionActive: false }));
            setLastRevokeReceipt({
              action: "revoke",
              mode: "preview",
              sessionActive: false,
              message:
                revokeData?.message ||
                "Preview EIP-7702 session key revoked before post-revoke test.",
              timestamp: revokeData?.timestamp || new Date().toISOString(),
            });
          }
        }

        const res = await fetch("/api/audit/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            domain: domain.trim() || "acmecloud.io",
            lane,
            policy: effectivePolicy,
            independentMode,
          }),
        });
        const data = (await res.json()) as AuditRunResponse & { error?: string };
        if (!res.ok && !data.runId) {
          throw new Error(data.error || "Audit run failed");
        }
        setLastAuditRun(data);

        if (data.status === "completed") {
          setPolicy((prev) => ({
            ...prev,
            agentVaultSpentUsdt: Number(
              Math.min(
                prev.agentVaultDailyCapUsdt,
                prev.agentVaultSpentUsdt + data.totalCostUsdt
              ).toFixed(3)
            ),
          }));
          setAltanaSessionSpentUsdt((prev) =>
            Number((prev + data.totalCostUsdt).toFixed(3))
          );
          setProofChecklist((prev) => ({
            ...prev,
            zeroLeakGhost: true,
            x402Audit: true,
          }));
        } else if (data.status === "blocked_over_cap") {
          setProofChecklist((prev) => ({
            ...prev,
            overCapBlock: true,
          }));
        } else if (data.status === "reverted_session_revoked") {
          setPolicy((prev) => ({ ...prev, altanaSessionActive: false }));
          setProofChecklist((prev) => ({
            ...prev,
            altanaRevokeRevert: true,
          }));
        }

        if (data.dossier) {
          setRecentDossiers((prev) => {
            const without = prev.filter((d) => d.slug !== data.dossier!.slug);
            return [data.dossier!, ...without];
          });
        }

        const newEntries: SessionTelemetryEntry[] = (data.calls ?? []).map(
          (call) => ({
            id: `${data.runId}-${call.id}`,
            timestamp: call.timestamp || data.timestamp,
            method:
              call.status === "reverted_session_revoked"
                ? "transferWithAuth()"
                : call.status === "blocked_over_cap"
                ? "x402_preflight_block()"
                : `x402_pay(${call.capability.split(".")[0]})`,
            target: call.capability,
            amountUsdt: call.costUsdt,
            status: call.status,
            txHash: call.txHash,
            celoscanUrl: call.celoscanUrl,
            erc8021Tagged: call.erc8021Tagged,
            note:
              call.status === "blocked_over_cap"
                ? data.reasonCode || "AGENT_VAULT_SPEND_CAP_EXCEEDED"
                : call.status === "reverted_session_revoked"
                ? data.altanaRevertReason ||
                  "Altana KeyStore: accountHasKey === false (Key hash unknown)"
                : call.summary,
            mode: data.dossier?.mode ?? (liveConfigured ? "live" : "preview"),
          })
        );
        if (newEntries.length > 0) {
          setSessionTelemetry((prev) => [...newEntries, ...prev].slice(0, 20));
        }

        await refreshStatus();
        return data;
      } catch {
        return null;
      } finally {
        setRunningLane(null);
      }
    },
    [policy, liveConfigured, refreshStatus]
  );

  const registerSandboxDossier = useCallback(
    (dossier: SponsorDossier, newCount?: number) => {
      setRecentDossiers((prev) => {
        const filtered = prev.filter((d) => d.slug !== dossier.slug);
        return [dossier, ...filtered];
      });
      setLedger((prev) => ({
        ...prev,
        independentAuditCount:
          typeof newCount === "number"
            ? newCount
            : prev.independentAuditCount + 1,
      }));
    },
    []
  );

  return (
    <ProofdeskContext.Provider
      value={{
        policy,
        altanaSessionSpentUsdt,
        ledger,
        recentDossiers,
        liveConfigured,
        statusLoaded,
        lastAuditRun,
        lastRevokeReceipt,
        sessionTelemetry,
        proofChecklist,
        runningLane,
        revokingSession,
        revokeModalOpen,
        setRevokeModalOpen,
        refreshStatus,
        updatePolicy,
        runAudit,
        toggleAltanaSession,
        registerSandboxDossier,
      }}
    >
      {children}
    </ProofdeskContext.Provider>
  );
}

export function useProofdesk() {
  const ctx = useContext(ProofdeskContext);
  if (!ctx) {
    throw new Error("useProofdesk must be used within ProofdeskProvider");
  }
  return ctx;
}
