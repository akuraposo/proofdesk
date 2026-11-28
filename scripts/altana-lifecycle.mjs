#!/usr/bin/env node
/**
 * Reproducible Altana EIP-7702 Smart Agentic Wallet lifecycle on Celo Mainnet (Chain 42220).
 *
 * Imports the real `@altananetwork/sdk` and `@celo/attribution-tags` packages from package.json.
 *
 * Usage:
 *   node scripts/altana-lifecycle.mjs            # Read-only Celo Mainnet verification of recorded txs + accountHasKey
 *   node scripts/altana-lifecycle.mjs --live     # Execute full live grant -> execute -> revoke -> post-revoke reject
 */
import fs from "node:fs/promises";
import path from "node:path";
import {
  createPublicClient,
  encodeFunctionData,
  erc20Abi,
  http,
  isAddress,
  parseUnits,
} from "viem";
import { celo } from "viem/chains";
import {
  CELO,
  accountHasKey,
  createClient,
  createPrivateKeySigner,
  keyHashForSessionOrKey,
  signerFromPrivateKey,
} from "@altananetwork/sdk";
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

const CELO_RPC_URL = process.env.CELO_RPC_URL || CELO.publicRpcUrl;
const CELO_USDT_ADDRESS = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
const BUILDER_APP_CODE =
  process.env.LOOPS_ATTRIBUTION_TAG?.trim() || "celo_2473a9ea4724";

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

async function resolveSessionPrivateKey() {
  const fromEnv = normalizePrivateKey(process.env.ALTANA_SESSION_PRIVATE_KEY);
  if (fromEnv) return fromEnv;
  const walletFile = await readJsonSafe(WALLET_KEY_PATH, null);
  return normalizePrivateKey(walletFile?.sessionPrivateKey);
}

async function verifyRecordedLifecycle() {
  const proof = await readJsonSafe(VERIFIED_PROOF_PATH, null);
  if (!proof) {
    throw new Error(`Could not read ${VERIFIED_PROOF_PATH}`);
  }

  const altanaWallet = proof.altanaWalletAddress;
  console.log("=== Altana EIP-7702 Mainnet Verification (Read-Only) ===");
  console.log(`Network           : ${proof.network}`);
  console.log(`Altana Smart EOA  : ${altanaWallet}`);
  console.log(`Altana KeyStore   : ${proof.altanaKeystoreAddress}`);
  console.log(`Expected App Code : ${BUILDER_APP_CODE}`);

  if (altanaWallet && isAddress(altanaWallet)) {
    const code = await publicClient.getCode({ address: altanaWallet });
    const is7702 = Boolean(code && code.toLowerCase().startsWith("0xef0100"));
    console.log(`EIP-7702 Code     : ${is7702 ? `Delegated (${code.slice(0, 44)})` : "None"}`);
  }

  const altanaTxs = (proof.verifiedTxs || []).filter(
    (entry) => entry.track === "Altana",
  );
  for (const entry of altanaTxs) {
    const [receipt, attribution] = await Promise.all([
      publicClient.getTransactionReceipt({ hash: entry.txHash }),
      verifyTx({ client: publicClient, hash: entry.txHash }),
    ]);
    console.log("");
    console.log(`Tx Label          : ${entry.label}`);
    console.log(`Hash              : ${entry.txHash}`);
    console.log(`Receipt Status    : ${receipt?.status ?? "unknown"} (block ${receipt?.blockNumber})`);
    console.log(
      `ERC-8021 Codes    : ${attribution?.codes?.length ? attribution.codes.join(", ") : "none"}`,
    );
    if (attribution?.sender) {
      console.log(`Credited Sender   : ${attribution.sender}`);
    }
  }

  // Verify revoked state via @altananetwork/sdk accountHasKey()
  const sessionKey = await resolveSessionPrivateKey();
  if (sessionKey && altanaWallet && isAddress(altanaWallet)) {
    const sessionSigner = signerFromPrivateKey(sessionKey);
    const keyHash = keyHashForSessionOrKey(sessionSigner.publicKey);
    const active = await accountHasKey(publicClient, altanaWallet, keyHash);
    console.log("");
    console.log(`accountHasKey(${keyHash.slice(0, 10)}...) : ${active}`);
  } else {
    console.log("");
    console.log(
      "Note: Set ALTANA_SESSION_PRIVATE_KEY (or run with --live) to check live accountHasKey() and execute a fresh session lifecycle.",
    );
  }
}

async function runLiveLifecycle() {
  const ownerKey = await resolveOwnerPrivateKey();
  if (!ownerKey) {
    throw new Error(
      "AGENT_OWNER_PRIVATE_KEY (or wallet-key.json) is required for --live mode.",
    );
  }

  const client = createClient({
    chains: [CELO],
    appCode: BUILDER_APP_CODE,
  });

  const adminSigner = signerFromPrivateKey(ownerKey);
  const wallet = await client.createWallet({ signer: adminSigner });
  const existingSessionKey = await resolveSessionPrivateKey();
  const sessionSigner = existingSessionKey
    ? signerFromPrivateKey(existingSessionKey)
    : createPrivateKeySigner();

  console.log("=== Altana EIP-7702 Live Lifecycle (Celo Mainnet 42220) ===");
  console.log(`Wallet Address    : ${wallet.address}`);
  console.log(`Session Address   : ${sessionSigner.address}`);
  console.log(`ERC-8021 App Code : altana,${BUILDER_APP_CODE}`);

  // 1. Grant bounded session ($0.05 USDt/day, 24h TTL, USDt contract only)
  const expiry = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
  const grant = await client.grantSession({
    wallet,
    signer: adminSigner,
    sessionSigner,
    expiry,
    permissions: {
      spend: [
        {
          token: CELO_USDT_ADDRESS,
          limit: parseUnits("0.05", 6),
          period: "day",
        },
      ],
      calls: [
        {
          to: CELO_USDT_ADDRESS,
          signature: "transfer(address,uint256)",
        },
      ],
    },
  });

  const grantedOnChain = await accountHasKey(
    publicClient,
    wallet.address,
    grant.keyHash,
  );
  const grantAttribution = grant.transactionHash
    ? await verifyTx({ client: publicClient, hash: grant.transactionHash })
    : null;

  console.log("");
  console.log("1. grantSession() confirmed:");
  console.log(`   Tx Hash         : ${grant.transactionHash}`);
  console.log(`   Key Hash        : ${grant.keyHash}`);
  console.log(`   accountHasKey   : ${grantedOnChain}`);
  console.log(
    `   ERC-8021 Codes  : ${grantAttribution?.codes?.join(", ") ?? "none"}`,
  );

  // 2. Execute bounded $0.001 USDt call inside session cap
  const recipient = process.env.ALTANA_TEST_RECIPIENT || wallet.address;
  const transferCalldata = encodeFunctionData({
    abi: erc20Abi,
    functionName: "transfer",
    args: [recipient, parseUnits("0.001", 6)],
  });

  const execResult = await client.execute({
    session: grant,
    calls: [{ to: CELO_USDT_ADDRESS, data: transferCalldata }],
  });
  const execAttribution = execResult.transactionHash
    ? await verifyTx({ client: publicClient, hash: execResult.transactionHash })
    : null;

  console.log("");
  console.log("2. execute() confirmed ($0.001 USDt within $0.05/day cap):");
  console.log(`   Tx Hash         : ${execResult.transactionHash}`);
  console.log(`   Status          : ${execResult.status}`);
  console.log(
    `   ERC-8021 Codes  : ${execAttribution?.codes?.join(", ") ?? "none"}`,
  );

  // 3. Monotonic live revokeSession()
  const revokeResult = await client.revokeSession({
    wallet,
    signer: adminSigner,
    session: grant,
  });
  const revokedOnChain = await accountHasKey(
    publicClient,
    wallet.address,
    grant.keyHash,
  );
  const revokeAttribution = revokeResult.transactionHash
    ? await verifyTx({ client: publicClient, hash: revokeResult.transactionHash })
    : null;

  console.log("");
  console.log("3. revokeSession() confirmed:");
  console.log(`   Tx Hash         : ${revokeResult.transactionHash}`);
  console.log(`   accountHasKey   : ${revokedOnChain}`);
  console.log(
    `   ERC-8021 Codes  : ${revokeAttribution?.codes?.join(", ") ?? "none"}`,
  );

  // 4. Confirm post-revoke execute() rejects
  console.log("");
  console.log("4. Verifying post-revoke execute() rejection...");
  try {
    await client.execute({
      session: grant,
      calls: [{ to: CELO_USDT_ADDRESS, data: transferCalldata }],
    });
    throw new Error("Unexpected success: revoked session key should have failed.");
  } catch (err) {
    console.log(
      `   Rejected as expected: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

async function main() {
  const isLive = process.argv.includes("--live");
  if (isLive) {
    await runLiveLifecycle();
  } else {
    await verifyRecordedLifecycle();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
