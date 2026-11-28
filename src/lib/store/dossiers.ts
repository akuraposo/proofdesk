import crypto from "node:crypto";
import type { GuardrailPolicy, SponsorDossier } from "@/types/proofdesk";

export interface SessionGuardrailState {
  sessionId: string;
  altanaSessionActive: boolean;
  altanaSessionId: string;
  agentVaultSpentUsdt: number;
  altanaSessionSpentUsdt: number;
  lastRevokeActionAt?: string;
  lastRevokeMode?: "preview" | "live";
  lastRevokeTxHash?: string;
  updatedAt: number;
}

interface ProofdeskMemoryStore {
  dossiers: Map<string, SponsorDossier>;
  sessions: Map<string, SessionGuardrailState>;
  independentAuditCount: number;
}

const MAX_SESSIONS = 500;

const DEFAULT_ALLOWED_DOMAINS = ["seasaas.ghost.io"];
const DEFAULT_ALLOWED_CONTRACTS = [
  "x402 Facilitator",
  "Celo USD₮ (0x4806...83D5e)",
  "Altana KeyStore (0x83b3...d27c)",
];

function createSeedDossier(): SponsorDossier {
  const createdAt = "2026-11-28T05:00:00.000Z";
  return {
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
        id: "seed-call-x",
        capability: "x.posts.search",
        provider: "usebuy.ai",
        costUsdt: 0.005,
        status: "settled",
        httpStatus: 200,
        erc8021Tagged: true,
        erc8004HeaderSent: true,
        summary:
          "Queried recent X mentions for acmecloud.io — 42 developer threads, positive API uptime sentiment.",
        timestamp: createdAt,
      },
      {
        id: "seed-call-reddit",
        capability: "reddit.posts.search",
        provider: "usebuy.ai",
        costUsdt: 0.005,
        status: "settled",
        httpStatus: 200,
        erc8021Tagged: true,
        erc8004HeaderSent: true,
        summary:
          "Scanned r/SaaS & r/selfhosted for acmecloud.io — 0 scam alerts, credible founder AMAs.",
        timestamp: createdAt,
      },
      {
        id: "seed-call-cencori",
        capability: "cencori.v1.chat.completions",
        provider: "usebuy.ai",
        costUsdt: 0.01,
        status: "settled",
        httpStatus: 200,
        erc8021Tagged: true,
        erc8004HeaderSent: true,
        summary:
          "Synthesized Trust Score 88/100 and Ghost CMS sponsor draft for Rina Kusuma (0 plaintext credential bytes exposed).",
        timestamp: createdAt,
      },
    ],
    xray: {
      portalName: "Ghost CMS (seasaas.ghost.io)",
      portalUrl: process.env.CMS_PORTAL_URL || "https://seasaas.ghost.io/ghost",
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
    cmsPublishStatus: "Draft queued in Ghost CMS (seasaas.ghost.io)",
    createdAt,
    erc8004AgentId: process.env.ERC8004_AGENT_ID?.trim() || "10167",
    erc8021Tag: process.env.LOOPS_ATTRIBUTION_TAG?.trim() || "celo_2473a9ea4724",
    mode: "preview",
  };
}

const globalStore = globalThis as typeof globalThis & {
  __proofdeskMemoryStore?: ProofdeskMemoryStore;
};

function getStore(): ProofdeskMemoryStore {
  if (!globalStore.__proofdeskMemoryStore) {
    const dossiers = new Map<string, SponsorDossier>();
    const seed = createSeedDossier();
    dossiers.set(seed.slug, seed);

    globalStore.__proofdeskMemoryStore = {
      dossiers,
      sessions: new Map<string, SessionGuardrailState>(),
      independentAuditCount: 0,
    };
  }
  return globalStore.__proofdeskMemoryStore;
}

export function createDefaultPolicy(
  sessionState?: SessionGuardrailState,
): GuardrailPolicy {
  return {
    agentVaultPerCallCapUsdt: 0.03,
    agentVaultDailyCapUsdt: 0.1,
    agentVaultSpentUsdt: sessionState?.agentVaultSpentUsdt ?? 0,
    allowedWeb2Domains: [...DEFAULT_ALLOWED_DOMAINS],
    altanaSessionActive: sessionState?.altanaSessionActive ?? true,
    altanaSessionId: sessionState?.altanaSessionId ?? "Key #04",
    altanaSessionSpendCapUsdt: 0.05,
    altanaSessionExpiryHours: 24,
    altanaAllowedContracts: [...DEFAULT_ALLOWED_CONTRACTS],
  };
}

/**
 * Retrieves or creates an isolated per-browser-session guardrail state so
 * concurrent judges never interfere with each other's Altana revoke state.
 */
export function getOrCreateSessionState(incomingSessionId?: string | null): {
  state: SessionGuardrailState;
  isNew: boolean;
} {
  const store = getStore();
  const cleanId =
    incomingSessionId && /^[a-zA-Z0-9_-]{8,64}$/.test(incomingSessionId)
      ? incomingSessionId
      : null;

  if (cleanId) {
    const existing = store.sessions.get(cleanId);
    if (existing) {
      existing.updatedAt = Date.now();
      return { state: existing, isNew: false };
    }
  }

  // Evict oldest session if map exceeds bound
  if (store.sessions.size >= MAX_SESSIONS) {
    let oldestKey: string | null = null;
    let oldestTs = Infinity;
    for (const [k, v] of store.sessions.entries()) {
      if (v.updatedAt < oldestTs) {
        oldestTs = v.updatedAt;
        oldestKey = k;
      }
    }
    if (oldestKey) {
      store.sessions.delete(oldestKey);
    }
  }

  const sessionId = cleanId || crypto.randomUUID();
  const created: SessionGuardrailState = {
    sessionId,
    altanaSessionActive: true,
    altanaSessionId: "Key #04",
    agentVaultSpentUsdt: 0,
    altanaSessionSpentUsdt: 0,
    updatedAt: Date.now(),
  };
  store.sessions.set(sessionId, created);
  return { state: created, isNew: !cleanId };
}

export function updateSessionState(
  sessionId: string,
  patch: Partial<Omit<SessionGuardrailState, "sessionId">>,
): SessionGuardrailState {
  const { state } = getOrCreateSessionState(sessionId);
  Object.assign(state, patch, { updatedAt: Date.now() });
  return state;
}

export function saveDossier(dossier: SponsorDossier): SponsorDossier {
  const store = getStore();
  store.dossiers.set(dossier.slug.toLowerCase(), dossier);
  return dossier;
}

export function getDossierBySlug(slug: string): SponsorDossier | null {
  const store = getStore();
  const cleanSlug = slug.trim().toLowerCase();
  return store.dossiers.get(cleanSlug) ?? null;
}

export function listRecentDossiers(limit = 10): SponsorDossier[] {
  const store = getStore();
  return Array.from(store.dossiers.values())
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, limit);
}

export function incrementIndependentAuditCount(): number {
  const store = getStore();
  store.independentAuditCount += 1;
  return store.independentAuditCount;
}

export function getIndependentAuditCount(): number {
  return getStore().independentAuditCount;
}
