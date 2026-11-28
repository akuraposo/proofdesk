export type AuditLane = "COMPLIANT_AUDIT" | "OVER_CAP_BLOCK" | "POST_REVOKE_REVERT";

export interface GuardrailPolicy {
  agentVaultPerCallCapUsdt: number;   // Default: 0.03
  agentVaultDailyCapUsdt: number;     // Default: 0.10
  agentVaultSpentUsdt: number;        // Session spend tracker
  allowedWeb2Domains: string[];       // e.g. ["seasaas.ghost.io"]
  altanaSessionActive: boolean;       // Live Altana EIP-7702 session key state
  altanaSessionId: string;            // e.g. "Key #04"
  altanaSessionSpendCapUsdt: number;  // Default: 0.05
  altanaSessionExpiryHours: number;   // Default: 24
  altanaAllowedContracts: string[];   // e.g. ["x402 Facilitator", "Celo USD₮"]
}

export interface X402CallReceipt {
  id: string;
  capability: string;                 // e.g. "x.posts.search", "reddit.posts.search", "cencori.v1.chat.completions", "monid.linkedin.tikhub.api-v1-linkedin-web-v2-get-user-posts"
  provider: "usebuy.ai";
  costUsdt: number;
  status: "settled" | "blocked_over_cap" | "reverted_session_revoked";
  httpStatus: number;                 // 200, 402, 403
  txHash?: string;
  celoscanUrl?: string;
  erc8021Tagged: boolean;
  erc8004HeaderSent: boolean;
  summary: string;
  timestamp: string;
}

export interface DualLensXRayTrace {
  portalName: string;                 // e.g. "Ghost CMS (seasaas.ghost.io)"
  portalUrl: string;
  aiVisiblePayload: Record<string, string>; // Shows "{{AV_CRED_TOKEN_9F2A}}", "REDACTED", 0 plaintext bytes
  plaintextBytesExposedToAi: 0;
  proxyAction: string;                // e.g. "Injected vault secret at edge -> Authenticated -> Published Dossier Draft"
  status: "authenticated_zero_leak" | "skipped_blocked" | "aborted_revoked";
}

export interface SponsorDossier {
  slug: string;
  brandName: string;
  domain: string;
  trustScore: number;                 // 0-100
  verdict: "Recommended" | "Caution" | "Blocked";
  redFlagsCount: number;
  summaryBullets: string[];
  totalCostUsdt: number;
  calls: X402CallReceipt[];
  xray: DualLensXRayTrace;
  cmsPublishStatus: string;
  createdAt: string;
  erc8004AgentId: string;
  erc8021Tag: string;
  mode: "preview" | "live";
}

export interface AuditRunResponse {
  runId: string;
  lane: AuditLane;
  status: "completed" | "blocked_over_cap" | "reverted_session_revoked";
  totalCostUsdt: number;
  reasonCode: string;
  headline: string;
  detail: string;
  xray: DualLensXRayTrace;
  calls: X402CallReceipt[];
  dossier?: SponsorDossier;
  altanaRevertReason?: string;
  timestamp: string;
}

export interface OnChainProofLedger {
  network: "Celo Mainnet (Chain 42220)";
  status: "verified_live" | "ready_for_faucet_spike";
  agentWalletAddress: string;
  altanaWalletAddress: string;
  altanaKeystoreAddress: string;
  altanaControllerAddress: string;
  erc8004AgentId: string;
  erc8004ScanUrl: string;
  erc8021AttributionTag: string;
  celoBalance: string;
  usdtBalance: string;
  independentAuditCount: number;
  verifiedTxs: Array<{
    label: string;
    track: "Agent Vault" | "Altana" | "ERC-8004";
    txHash: string;
    celoscanUrl: string;
    amountUsdt: string;
    erc8021Verified: boolean;
    timestamp: string;
  }>;
}
