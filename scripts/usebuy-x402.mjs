#!/usr/bin/env node
/**
 * Reproducible usebuy.ai x402 payment + @celo/attribution-tags verification script.
 *
 * Sends `X-8004-Agent-Id: 10167` to the usebuy.ai gateway and verifies settlement on Celo Mainnet
 * using `@celo/attribution-tags` `verifyTx()`.
 *
 * Usage:
 *   node scripts/usebuy-x402.mjs            # Read-only verification of recorded x402 tx + unpaid 402 quote probe
 *   node scripts/usebuy-x402.mjs --live     # Sign EIP-3009 TransferWithAuthorization and settle a live x402 call
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { createPublicClient, formatUnits, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import { verifyTx } from "@celo/attribution-tags";

const ROOT_DIR = process.cwd();
const VERIFIED_PROOF_PATH = path.join(
  ROOT_DIR,
  "src",
  "lib",
  "celo",
  "verified-proof.json",
);
const WALLET_KEY_PATH = path.join(ROOT_DIR, "wallet-key.json");

const CELO_RPC_URL = process.env.CELO_RPC_URL || "https://forno.celo.org";
const DEFAULT_USEBUY_URL =
  process.env.USEBUY_ENDPOINT_URL ||
  "https://gateway.usebuy.ai/v1/social/reddit/posts/search";
const DEFAULT_USEBUY_BODY = JSON.stringify({ query: "celo" });
const ERC8004_AGENT_ID = process.env.ERC8004_AGENT_ID?.trim() || "10167";
const MAX_PER_CALL_MICRO_USDT = 30_000n; // $0.030 USDt Proofdesk per-call hard cap

const TRANSFER_WITH_AUTHORIZATION_TYPES = {
  TransferWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
};

const publicClient = createPublicClient({
  chain: celo,
  transport: http(CELO_RPC_URL, { timeout: 15_000 }),
});

async function readJsonSafe(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function normalizePrivateKey(raw) {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const normalized = trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`;
  return /^0x[0-9a-fA-F]{64}$/.test(normalized) ? normalized : null;
}

async function resolveOwnerPrivateKey() {
  const fromEnv = normalizePrivateKey(process.env.AGENT_OWNER_PRIVATE_KEY);
  if (fromEnv) return fromEnv;
  const walletFile = await readJsonSafe(WALLET_KEY_PATH, null);
  return normalizePrivateKey(walletFile?.ownerPrivateKey);
}

function parsePaymentChallenge(response, bodyText) {
  const v2Header = response.headers.get("payment-required");
  if (v2Header) {
    try {
      const decoded = JSON.parse(
        Buffer.from(v2Header, "base64").toString("utf8"),
      );
      if (Array.isArray(decoded?.accepts)) {
        return { version: 2, envelope: decoded };
      }
    } catch {
      // Fall back to JSON body
    }
  }

  try {
    const parsed = JSON.parse(bodyText);
    if (Array.isArray(parsed?.accepts)) {
      return { version: parsed.x402Version ?? 1, envelope: parsed };
    }
  } catch {
    // Non-JSON response
  }

  return null;
}

function selectCeloRequirement(accepts) {
  const celoOffers = accepts.filter(
    (req) => req?.network === "celo" || req?.network === "eip155:42220",
  );
  return (
    celoOffers.find(
      (req) =>
        req?.asset?.toLowerCase() ===
        "0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e",
    ) ||
    celoOffers[0] ||
    accepts[0]
  );
}

async function verifyRecordedX402Tx() {
  const proof = await readJsonSafe(VERIFIED_PROOF_PATH, null);
  const x402Entry = (proof?.verifiedTxs || []).find(
    (entry) => entry.track === "Agent Vault",
  );

  console.log("=== usebuy.ai x402 + ERC-8004 Verification (Read-Only) ===");
  console.log(`X-8004-Agent-Id   : ${ERC8004_AGENT_ID}`);
  console.log(`Gateway Target    : ${DEFAULT_USEBUY_URL}`);

  if (x402Entry?.txHash) {
    const [receipt, attribution] = await Promise.all([
      publicClient.getTransactionReceipt({ hash: x402Entry.txHash }),
      verifyTx({ client: publicClient, hash: x402Entry.txHash }),
    ]);
    console.log("");
    console.log(`Recorded Proof    : ${x402Entry.label}`);
    console.log(`Tx Hash           : ${x402Entry.txHash}`);
    console.log(
      `Receipt Status    : ${receipt?.status ?? "unknown"} (block ${receipt?.blockNumber})`,
    );
    console.log(
      `ERC-8021 Codes    : ${attribution?.codes?.length ? attribution.codes.join(", ") : "none (facilitator-submitted EIP-3009 tx)"}`,
    );
  }

  // Unpaid 402 probe ($0.000 spent) to inspect live gateway challenge
  try {
    const probeRes = await fetch(DEFAULT_USEBUY_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-8004-Agent-Id": ERC8004_AGENT_ID,
      },
      body: DEFAULT_USEBUY_BODY,
    });
    const bodyText = await probeRes.text();
    const challenge = parsePaymentChallenge(probeRes, bodyText);
    console.log("");
    console.log(`Live 402 Probe    : HTTP ${probeRes.status}`);
    if (challenge) {
      const req = selectCeloRequirement(challenge.envelope.accepts);
      if (req) {
        const rawAmount = BigInt(req.maxAmountRequired ?? req.amount ?? 0);
        console.log(`Network           : ${req.network}`);
        console.log(`Asset             : ${req.asset}`);
        console.log(`Quoted Cost       : ${formatUnits(rawAmount, 6)} USDt`);
        console.log(`PayTo             : ${req.payTo}`);
      }
    }
  } catch (err) {
    console.log(
      `Live 402 Probe    : skipped (${err instanceof Error ? err.message : String(err)})`,
    );
  }
}

async function runLiveX402Payment() {
  const ownerKey = await resolveOwnerPrivateKey();
  if (!ownerKey) {
    throw new Error(
      "AGENT_OWNER_PRIVATE_KEY (or wallet-key.json) is required for --live mode.",
    );
  }

  const account = privateKeyToAccount(ownerKey);
  console.log("=== usebuy.ai Live x402 Settlement (Celo Mainnet 42220) ===");
  console.log(`Payer EOA         : ${account.address}`);
  console.log(`X-8004-Agent-Id   : ${ERC8004_AGENT_ID}`);
  console.log(`Endpoint          : ${DEFAULT_USEBUY_URL}`);

  const initialRes = await fetch(DEFAULT_USEBUY_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-8004-Agent-Id": ERC8004_AGENT_ID,
    },
    body: DEFAULT_USEBUY_BODY,
  });

  if (initialRes.status !== 402) {
    console.log(`Endpoint returned HTTP ${initialRes.status} (no 402 challenge).`);
    return;
  }

  const challengeBody = await initialRes.text();
  const challenge = parsePaymentChallenge(initialRes, challengeBody);
  if (!challenge) {
    throw new Error("Received HTTP 402 without a valid x402 payment envelope.");
  }

  const req = selectCeloRequirement(challenge.envelope.accepts);
  if (!req) {
    throw new Error("No payment requirements offered in x402 402 response.");
  }

  const amountMicro = BigInt(req.maxAmountRequired ?? req.amount ?? 0);
  if (amountMicro > MAX_PER_CALL_MICRO_USDT) {
    throw new Error(
      `AGENT_VAULT_SPEND_CAP_EXCEEDED: ${formatUnits(amountMicro, 6)} USDt exceeds $0.030 USDt per-call cap.`,
    );
  }

  const name = req.extra?.name;
  const version = req.extra?.version;
  if (!name || !version) {
    throw new Error("x402 requirement is missing EIP-712 domain extra.name/extra.version.");
  }

  const now = Math.floor(Date.now() / 1000);
  const authorization = {
    from: account.address,
    to: req.payTo,
    value: amountMicro.toString(),
    validAfter: "0",
    validBefore: String(now + Math.max(Number(req.maxTimeoutSeconds ?? 60), 30)),
    nonce: `0x${crypto.randomBytes(32).toString("hex")}`,
  };

  const signature = await account.signTypedData({
    domain: {
      name,
      version,
      chainId: celo.id,
      verifyingContract: req.asset,
    },
    types: TRANSFER_WITH_AUTHORIZATION_TYPES,
    primaryType: "TransferWithAuthorization",
    message: {
      from: authorization.from,
      to: authorization.to,
      value: BigInt(authorization.value),
      validAfter: BigInt(authorization.validAfter),
      validBefore: BigInt(authorization.validBefore),
      nonce: authorization.nonce,
    },
  });

  const paymentPayload = {
    x402Version: challenge.version,
    scheme: req.scheme ?? "exact",
    network: req.network,
    ...(challenge.version >= 2 ? { accepted: req } : {}),
    payload: { signature, authorization },
  };
  const encodedHeader = Buffer.from(
    JSON.stringify(paymentPayload),
    "utf8",
  ).toString("base64");

  const headerName =
    challenge.version >= 2 ? "PAYMENT-SIGNATURE" : "X-PAYMENT";
  const paidRes = await fetch(DEFAULT_USEBUY_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-8004-Agent-Id": ERC8004_AGENT_ID,
      [headerName]: encodedHeader,
    },
    body: DEFAULT_USEBUY_BODY,
  });

  const paidBody = await paidRes.text();
  console.log(`Paid Response     : HTTP ${paidRes.status}`);

  const receiptHeader =
    paidRes.headers.get("payment-response") ||
    paidRes.headers.get("x-payment-response");
  if (receiptHeader) {
    const receipt = JSON.parse(
      Buffer.from(receiptHeader, "base64").toString("utf8"),
    );
    const txHash = receipt?.transaction || receipt?.txHash;
    console.log(`Settlement Receipt: ${JSON.stringify(receipt)}`);
    if (txHash && /^0x[0-9a-fA-F]{64}$/.test(txHash)) {
      const attribution = await verifyTx({ client: publicClient, hash: txHash });
      console.log(
        `ERC-8021 Codes    : ${attribution?.codes?.length ? attribution.codes.join(", ") : "none"}`,
      );
    }
  } else {
    console.log(`Body Preview      : ${paidBody.slice(0, 300)}`);
  }
}

async function main() {
  const isLive = process.argv.includes("--live");
  if (isLive) {
    await runLiveX402Payment();
  } else {
    await verifyRecordedX402Tx();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
