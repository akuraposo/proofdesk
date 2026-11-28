import fs from "node:fs/promises";
import path from "node:path";
import {
  createPublicClient,
  encodeFunctionData,
  erc20Abi,
  formatEther,
  formatUnits,
  http,
  isAddress,
  isHex,
  keccak256,
  parseAbi,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import {
  CELO,
  accountHasKey,
  createClient,
  deserializeSession,
  keyHashForSessionOrKey,
  signerFromPrivateKey,
  type SerializedSession,
  type Session,
} from "@altananetwork/sdk";
import {
  fromDataSuffix,
  toDataSuffix,
  verifyTx,
  type DecodedSuffix,
} from "@celo/attribution-tags";
import type { OnChainProofLedger } from "@/types/proofdesk";

export const CELO_CHAIN_ID = 42220;
export const CELO_RPC_URL = process.env.CELO_RPC_URL || "https://forno.celo.org";
export const CELO_EXPLORER_BASE = "https://celoscan.io";

export const CELO_USDT_ADDRESS: Address =
  "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
export const CELO_USDT_DECIMALS = 6;

export const ALTANA_KEYSTORE_ADDRESS: Address = (
  process.env.ALTANA_KEYSTORE_ADDRESS &&
  isAddress(process.env.ALTANA_KEYSTORE_ADDRESS)
    ? process.env.ALTANA_KEYSTORE_ADDRESS
    : "0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c"
) as Address;

export const ALTANA_CONTROLLER_ADDRESS: Address = (
  process.env.ALTANA_CONTROLLER_ADDRESS &&
  isAddress(process.env.ALTANA_CONTROLLER_ADDRESS)
    ? process.env.ALTANA_CONTROLLER_ADDRESS
    : "0x47bA5fc2A5b0Cc24BA3fAC9D4B59400eE9fd1D6"
) as Address;

export const DEFAULT_ALTANA_WALLET_ADDRESS: Address =
  "0x0cf612D948db47F6E39267ee658fD607192ceCBC";

export const ALTANA_RELAY_URL =
  process.env.ALTANA_RELAY_URL || "https://relay.altana.network";

export const ALTANA_REVOKE_ERROR =
  "Altana KeyStore: accountHasKey === false (Key hash unknown)";

export const ERC8004_REPUTATION_REGISTRY: Address =
  "0x8004BAa17C55a88189AE136b182e5fdA19dE9b63";

export const DEFAULT_BUILDER_CODE =
  process.env.LOOPS_ATTRIBUTION_TAG?.trim() || "celo_2473a9ea4724";

export const ALTANA_KEYSTORE_ABI = parseAbi([
  "function revokeKey(address user, bytes32 keyId) external",
  "function isValidKey(address user, bytes32 keyId) external view returns (bool)",
]);

export const celoPublicClient = createPublicClient({
  chain: celo,
  transport: http(CELO_RPC_URL, { timeout: 6_000 }),
});

interface BalanceCacheEntry {
  celoBalance: string;
  usdtBalance: string;
  rpcReachable: boolean;
  fetchedAt: number;
}

const BALANCE_CACHE_TTL_MS = 15_000;
const globalBalanceCache = globalThis as typeof globalThis & {
  __proofdeskBalanceCache?: Map<string, BalanceCacheEntry>;
};

function getBalanceCache(): Map<string, BalanceCacheEntry> {
  if (!globalBalanceCache.__proofdeskBalanceCache) {
    globalBalanceCache.__proofdeskBalanceCache = new Map();
  }
  return globalBalanceCache.__proofdeskBalanceCache;
}

/**
 * Encodes an ERC-8021 Schema 0 attribution suffix via `@celo/attribution-tags`,
 * or passes through an already-encoded valid ERC-8021 hex suffix.
 */
export function buildErc8021DataSuffix(
  builderCode: string = DEFAULT_BUILDER_CODE,
): Hex {
  const trimmed = builderCode.trim() || "celo_2473a9ea4724";
  if (isHex(trimmed) && fromDataSuffix(trimmed)) {
    return trimmed;
  }

  const normalized = trimmed.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 32) ||
    "celo_2473a9ea4724";
  return toDataSuffix(normalized) as Hex;
}

/**
 * Appends an ERC-8021 attribution suffix to ABI-encoded calldata.
 */
export function appendErc8021Attribution(
  calldata: Hex,
  builderCode: string = DEFAULT_BUILDER_CODE,
): Hex {
  const suffix = buildErc8021DataSuffix(builderCode);
  return `${calldata}${suffix.slice(2)}` as Hex;
}

/**
 * Checks whether calldata carries a valid ERC-8021 attribution suffix via `@celo/attribution-tags`.
 */
export function hasErc8021Marker(calldata: Hex): boolean {
  return Boolean(fromDataSuffix(calldata));
}

/**
 * Verifies on-chain ERC-8021 attribution (direct calldata, ERC-4337 bundle, or Altana Orchestrator intent).
 */
export async function verifyErc8021Tx(
  hash: Hex,
): Promise<DecodedSuffix | null> {
  return verifyTx({ client: celoPublicClient, hash });
}

/**
 * Encodes Altana KeyStore `revokeKey(address user, bytes32 keyId)` calldata
 * with `@celo/attribution-tags` ERC-8021 suffix appended.
 */
export function encodeAltanaRevokeKey(
  walletAddress: Address,
  keyOrAddress: Hex,
  builderCode: string = DEFAULT_BUILDER_CODE,
): { rawCalldata: Hex; taggedCalldata: Hex; erc8021Suffix: Hex; keyId: Hex } {
  const keyId: Hex = /^0x[0-9a-fA-F]{64}$/.test(keyOrAddress)
    ? (keyOrAddress as Hex)
    : keccak256(keyOrAddress);

  const rawCalldata = encodeFunctionData({
    abi: ALTANA_KEYSTORE_ABI,
    functionName: "revokeKey",
    args: [walletAddress, keyId],
  });
  const erc8021Suffix = buildErc8021DataSuffix(builderCode);
  const taggedCalldata = appendErc8021Attribution(rawCalldata, builderCode);
  return { rawCalldata, taggedCalldata, erc8021Suffix, keyId };
}

/**
 * Resolves the configured agent wallet address from env vars without exposing keys.
 */
export function resolveConfiguredAgentAddress(): Address | null {
  const privateKey = process.env.AGENT_OWNER_PRIVATE_KEY?.trim();
  if (privateKey) {
    try {
      const normalized = (
        privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`
      ) as Hex;
      if (/^0x[0-9a-fA-F]{64}$/.test(normalized)) {
        return privateKeyToAccount(normalized).address;
      }
    } catch {
      // Ignore malformed env key and fall back safely
    }
  }
  return null;
}

/**
 * Reads live CELO and USD₮ (6 decimals) balances from Celo Mainnet RPC.
 */
export async function readCeloBalances(address: string): Promise<{
  celoBalance: string;
  usdtBalance: string;
  rpcReachable: boolean;
}> {
  if (!isAddress(address)) {
    return {
      celoBalance: "0.0000",
      usdtBalance: "0.000000",
      rpcReachable: false,
    };
  }

  const key = address.toLowerCase();
  const cache = getBalanceCache();
  const cached = cache.get(key);
  if (cached && Date.now() - cached.fetchedAt < BALANCE_CACHE_TTL_MS) {
    return {
      celoBalance: cached.celoBalance,
      usdtBalance: cached.usdtBalance,
      rpcReachable: cached.rpcReachable,
    };
  }

  try {
    const [nativeWei, usdtRaw] = await Promise.all([
      celoPublicClient.getBalance({ address }),
      celoPublicClient.readContract({
        address: CELO_USDT_ADDRESS,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [address],
      }),
    ]);

    const result = {
      celoBalance: Number(formatEther(nativeWei)).toFixed(4),
      usdtBalance: Number(formatUnits(usdtRaw, CELO_USDT_DECIMALS)).toFixed(6),
      rpcReachable: true,
      fetchedAt: Date.now(),
    };
    cache.set(key, result);
    return {
      celoBalance: result.celoBalance,
      usdtBalance: result.usdtBalance,
      rpcReachable: true,
    };
  } catch {
    return {
      celoBalance: cached?.celoBalance ?? "0.0000",
      usdtBalance: cached?.usdtBalance ?? "0.000000",
      rpcReachable: false,
    };
  }
}

const VERIFIED_PROOF_PATH = path.join(
  process.cwd(),
  "src",
  "lib",
  "celo",
  "verified-proof.json",
);

const ALTANA_SESSION_FILE_PATH = path.join(
  process.cwd(),
  "altana-session.json",
);

/**
 * Loads `src/lib/celo/verified-proof.json` merged with configured env and live Celo balances.
 */
export async function readVerifiedProofLedger(
  independentAuditCountOverride?: number,
): Promise<OnChainProofLedger> {
  let fileData: Partial<OnChainProofLedger> = {};
  try {
    const raw = await fs.readFile(VERIFIED_PROOF_PATH, "utf8");
    fileData = JSON.parse(raw) as Partial<OnChainProofLedger>;
  } catch {
    fileData = {};
  }

  const envAddress = resolveConfiguredAgentAddress();
  const agentWalletAddress =
    envAddress || fileData.agentWalletAddress || "";
  const envAltanaAddress = process.env.ALTANA_WALLET_ADDRESS?.trim();
  const altanaWalletAddress =
    (envAltanaAddress && isAddress(envAltanaAddress)
      ? envAltanaAddress
      : fileData.altanaWalletAddress) || DEFAULT_ALTANA_WALLET_ADDRESS;
  const erc8004AgentId =
    process.env.ERC8004_AGENT_ID?.trim() || fileData.erc8004AgentId || "";
  const erc8021AttributionTag =
    process.env.LOOPS_ATTRIBUTION_TAG?.trim() ||
    fileData.erc8021AttributionTag ||
    "";

  let celoBalance = fileData.celoBalance || "0.0000";
  let usdtBalance = fileData.usdtBalance || "0.000000";

  const addrsToRead = [agentWalletAddress, altanaWalletAddress].filter(
    (addr, idx, arr) =>
      addr &&
      isAddress(addr) &&
      arr.findIndex((a) => a.toLowerCase() === addr.toLowerCase()) === idx,
  );

  if (addrsToRead.length > 0) {
    const results = await Promise.all(addrsToRead.map((a) => readCeloBalances(a)));
    if (results.some((r) => r.rpcReachable)) {
      const totalCelo = results.reduce(
        (sum, r) => sum + (Number.parseFloat(r.celoBalance) || 0),
        0,
      );
      const totalUsdt = results.reduce(
        (sum, r) => sum + (Number.parseFloat(r.usdtBalance) || 0),
        0,
      );
      celoBalance = totalCelo.toFixed(4);
      usdtBalance = totalUsdt.toFixed(6);
    }
  }

  const verifiedTxs = Array.isArray(fileData.verifiedTxs)
    ? fileData.verifiedTxs
    : [];
  const status: OnChainProofLedger["status"] =
    fileData.status === "verified_live" && verifiedTxs.length > 0
      ? "verified_live"
      : "ready_for_faucet_spike";

  const baseCount =
    typeof fileData.independentAuditCount === "number"
      ? fileData.independentAuditCount
      : 0;

  return {
    network: "Celo Mainnet (Chain 42220)",
    status,
    agentWalletAddress,
    altanaWalletAddress,
    altanaKeystoreAddress:
      fileData.altanaKeystoreAddress || ALTANA_KEYSTORE_ADDRESS,
    altanaControllerAddress:
      fileData.altanaControllerAddress || ALTANA_CONTROLLER_ADDRESS,
    erc8004AgentId,
    erc8004ScanUrl: erc8004AgentId
      ? `https://8004scan.io/agent/${erc8004AgentId}`
      : fileData.erc8004ScanUrl || "https://8004scan.io/",
    erc8021AttributionTag,
    celoBalance,
    usdtBalance,
    independentAuditCount: Math.max(
      baseCount,
      independentAuditCountOverride ?? 0,
    ),
    verifiedTxs,
  };
}

function isSerializedSession(value: unknown): value is SerializedSession {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.walletAddress === "string" &&
    isAddress(candidate.walletAddress) &&
    typeof candidate.publicKey === "string" &&
    isHex(candidate.publicKey) &&
    typeof candidate.expiry === "number"
  );
}

async function resolveActiveAltanaSessionMetadata(opts?: {
  serializedSession?: unknown;
  sessionPublicKey?: string;
  walletAddress?: string;
}): Promise<{
  walletAddress: Address;
  sessionOrPublicKey: Session | Hex;
}> {
  let stored: SerializedSession | null = null;

  if (isSerializedSession(opts?.serializedSession)) {
    stored = opts.serializedSession;
  } else if (process.env.ALTANA_SESSION_METADATA?.trim()) {
    try {
      const parsed = JSON.parse(process.env.ALTANA_SESSION_METADATA.trim());
      if (isSerializedSession(parsed)) {
        stored = parsed;
      }
    } catch {
      throw new Error(
        "ALTANA_SESSION_METADATA is malformed JSON; expected a serialized Altana Session from serializeSession().",
      );
    }
  } else {
    try {
      const raw = await fs.readFile(ALTANA_SESSION_FILE_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (isSerializedSession(parsed)) {
        stored = parsed;
      }
    } catch {
      // No local altana-session.json present
    }
  }

  if (stored) {
    const rawSessionKey = process.env.ALTANA_SESSION_PRIVATE_KEY?.trim();
    if (rawSessionKey) {
      const normSess = (
        rawSessionKey.startsWith("0x") ? rawSessionKey : `0x${rawSessionKey}`
      ) as Hex;
      if (/^0x[0-9a-fA-F]{64}$/.test(normSess)) {
        const sessionSigner = signerFromPrivateKey(normSess);
        if (
          sessionSigner.publicKey.toLowerCase() ===
          stored.publicKey.toLowerCase()
        ) {
          return {
            walletAddress: stored.walletAddress,
            sessionOrPublicKey: deserializeSession(stored, sessionSigner),
          };
        }
      }
    }
    return {
      walletAddress: stored.walletAddress,
      sessionOrPublicKey: stored.publicKey,
    };
  }

  const pubKey = opts?.sessionPublicKey?.trim();
  const walletAddr =
    opts?.walletAddress?.trim() || process.env.ALTANA_WALLET_ADDRESS?.trim();
  if (
    pubKey &&
    isHex(pubKey) &&
    pubKey.length === 132 &&
    walletAddr &&
    isAddress(walletAddr)
  ) {
    return {
      walletAddress: walletAddr,
      sessionOrPublicKey: pubKey,
    };
  }

  throw new Error(
    "No active Altana session metadata is present (provide serializedSession, set ALTANA_SESSION_METADATA, or supply a 65-byte secp256k1 sessionPublicKey + walletAddress). Fail-closed: refusing to send an unverified KeyStore transaction.",
  );
}

/**
 * Executes a real Celo Mainnet Altana `revokeSession` call via `@altananetwork/sdk`
 * and verifies ERC-8021 attribution via `@celo/attribution-tags`.
 * Fails closed when no active session metadata is present or when `accountHasKey === false`.
 */
export async function executeLiveRevokeSession(opts?: {
  serializedSession?: unknown;
  sessionPublicKey?: string;
  walletAddress?: string;
}): Promise<{
  txHash?: Hex;
  celoscanUrl?: string;
  erc8021Tagged: boolean;
  erc8021Codes: string[];
  keyId: Hex;
  walletAddress: Address;
  signerAddress: Address;
}> {
  const rawPrivateKey = process.env.AGENT_OWNER_PRIVATE_KEY?.trim();
  if (!rawPrivateKey) {
    throw new Error("AGENT_OWNER_PRIVATE_KEY is not configured.");
  }

  const normalizedKey = (
    rawPrivateKey.startsWith("0x") ? rawPrivateKey : `0x${rawPrivateKey}`
  ) as Hex;
  if (!/^0x[0-9a-fA-F]{64}$/.test(normalizedKey)) {
    throw new Error("AGENT_OWNER_PRIVATE_KEY is invalid.");
  }

  const { walletAddress, sessionOrPublicKey } =
    await resolveActiveAltanaSessionMetadata(opts);

  const keyHash = keyHashForSessionOrKey(sessionOrPublicKey);
  const isActiveOnChain = await accountHasKey(
    celoPublicClient as unknown as Parameters<typeof accountHasKey>[0],
    walletAddress,
    keyHash,
  );
  if (!isActiveOnChain) {
    throw new Error(ALTANA_REVOKE_ERROR);
  }

  const adminSigner = signerFromPrivateKey(normalizedKey);
  const altanaClient = createClient({
    chains: [CELO],
    appCode: DEFAULT_BUILDER_CODE,
  });

  const revokeResult = await altanaClient.revokeSession({
    wallet: { address: walletAddress },
    signer: adminSigner,
    session: sessionOrPublicKey,
    chainId: CELO.chainId,
  });

  const txHash = revokeResult.transactionHash;
  const attribution = txHash ? await verifyErc8021Tx(txHash) : null;
  const erc8021Codes = attribution?.codes ?? [];

  return {
    txHash,
    celoscanUrl: txHash ? `${CELO_EXPLORER_BASE}/tx/${txHash}` : undefined,
    erc8021Tagged: erc8021Codes.length > 0,
    erc8021Codes,
    keyId: revokeResult.keyId,
    walletAddress,
    signerAddress: adminSigner.address,
  };
}
