#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import {
  createPublicClient,
  erc20Abi,
  formatEther,
  formatUnits,
  http,
  isAddress,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { celo } from "viem/chains";
import { verifyTx } from "@celo/attribution-tags";

const ROOT_DIR = process.cwd();
const WALLET_KEY_PATH = path.join(ROOT_DIR, "wallet-key.json");
const VERIFIED_PROOF_PATH = path.join(
  ROOT_DIR,
  "src",
  "lib",
  "celo",
  "verified-proof.json",
);

const CELO_RPC_URL = process.env.CELO_RPC_URL || "https://forno.celo.org";
const CELO_USDT_ADDRESS = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
const CELO_USDT_DECIMALS = 6;
const ALTANA_KEYSTORE_ADDRESS = "0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c";
const ALTANA_CONTROLLER_ADDRESS = "0x47bA5fc2A5b0Cc24BA3fAC9D4B59400eE9fd1D6";

const publicClient = createPublicClient({
  chain: celo,
  transport: http(CELO_RPC_URL, { timeout: 10_000 }),
});

function parseFlags(args) {
  const flags = {};
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = "true";
      }
    }
  }
  return flags;
}

async function readJsonSafe(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function writeJsonPretty(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function defaultProofLedger() {
  return {
    network: "Celo Mainnet (Chain 42220)",
    status: "ready_for_faucet_spike",
    agentWalletAddress: "",
    altanaWalletAddress: "",
    altanaKeystoreAddress: ALTANA_KEYSTORE_ADDRESS,
    altanaControllerAddress: ALTANA_CONTROLLER_ADDRESS,
    erc8004AgentId: "",
    erc8004ScanUrl: "https://8004scan.io/",
    erc8021AttributionTag: "",
    celoBalance: "0.0000",
    usdtBalance: "0.000000",
    independentAuditCount: 0,
    verifiedTxs: [],
  };
}

async function loadWalletAddress(explicitAddress) {
  if (explicitAddress && isAddress(explicitAddress)) {
    return explicitAddress;
  }

  const envKey = process.env.AGENT_OWNER_PRIVATE_KEY?.trim();
  if (envKey) {
    const normalized = envKey.startsWith("0x") ? envKey : `0x${envKey}`;
    if (/^0x[0-9a-fA-F]{64}$/.test(normalized)) {
      return privateKeyToAccount(normalized).address;
    }
  }

  const walletFile = await readJsonSafe(WALLET_KEY_PATH, null);
  if (walletFile?.ownerAddress && isAddress(walletFile.ownerAddress)) {
    return walletFile.ownerAddress;
  }

  return null;
}

async function cmdInit() {
  let walletData = await readJsonSafe(WALLET_KEY_PATH, null);
  let created = false;

  if (!walletData?.ownerAddress || !walletData?.ownerPrivateKey) {
    const ownerPrivateKey = generatePrivateKey();
    const ownerAccount = privateKeyToAccount(ownerPrivateKey);
    const sessionPrivateKey = generatePrivateKey();
    const sessionAccount = privateKeyToAccount(sessionPrivateKey);

    walletData = {
      network: "Celo Mainnet (Chain 42220)",
      ownerAddress: ownerAccount.address,
      ownerPrivateKey,
      sessionAddress: sessionAccount.address,
      sessionPrivateKey,
      altanaKeystoreAddress: ALTANA_KEYSTORE_ADDRESS,
      altanaControllerAddress: ALTANA_CONTROLLER_ADDRESS,
      createdAt: new Date().toISOString(),
    };

    await writeJsonPretty(WALLET_KEY_PATH, walletData);
    created = true;
  }

  const proof = await readJsonSafe(VERIFIED_PROOF_PATH, defaultProofLedger());
  if (!proof.agentWalletAddress) {
    proof.agentWalletAddress = walletData.ownerAddress;
    await writeJsonPretty(VERIFIED_PROOF_PATH, proof);
  }

  console.log("");
  console.log(
    created
      ? "Created new Proofdesk wallet in wallet-key.json (gitignored)."
      : "Loaded existing Proofdesk wallet from wallet-key.json.",
  );
  console.log(`  Celo Mainnet Owner Address : ${walletData.ownerAddress}`);
  console.log(`  Altana Session Key Address : ${walletData.sessionAddress}`);
  console.log(`  Altana KeyStore (42220)    : ${ALTANA_KEYSTORE_ADDRESS}`);
  console.log(`  Altana Controller (42220)  : ${ALTANA_CONTROLLER_ADDRESS}`);
  console.log("");
  console.log("Free Builder Faucet Instructions ($0 Modal on Celo Mainnet):");
  console.log(
    "  1. Claim 0.25 CELO (gas): https://app.faucetdrops.io/faucet/celo-agentic-hackathons-celo-3585",
  );
  console.log("     Faucet Code: PM2M4C");
  console.log(
    "  2. Claim 0.10 USDt (x402): https://app.faucetdrops.io/faucet/celo-agentic-hackathons-usdt-c654",
  );
  console.log("     Faucet Code: QXO4ND");
  console.log("");
  console.log("Next step after claiming faucets:");
  console.log("  npm run celo:spike -- balance");
  console.log("");
}

async function readWalletBalances(address) {
  const [nativeWei, usdtRaw] = await Promise.all([
    publicClient.getBalance({ address }),
    publicClient.readContract({
      address: CELO_USDT_ADDRESS,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [address],
    }),
  ]);
  return {
    address,
    celo: Number(formatEther(nativeWei)),
    usdt: Number(formatUnits(usdtRaw, CELO_USDT_DECIMALS)),
  };
}

async function cmdBalance(flags) {
  const proof = await readJsonSafe(VERIFIED_PROOF_PATH, defaultProofLedger());
  const explicitAddress =
    flags.address && isAddress(flags.address) ? flags.address : null;

  const isForeignAddress = Boolean(
    explicitAddress &&
      (!proof.agentWalletAddress ||
        proof.agentWalletAddress.toLowerCase() !==
          explicitAddress.toLowerCase()) &&
      (!proof.altanaWalletAddress ||
        proof.altanaWalletAddress.toLowerCase() !==
          explicitAddress.toLowerCase()),
  );

  if (isForeignAddress) {
    console.log(
      `Querying Celo Mainnet (${CELO_RPC_URL}) for ${explicitAddress}...`,
    );
    const [blockNumber, bal] = await Promise.all([
      publicClient.getBlockNumber(),
      readWalletBalances(explicitAddress),
    ]);
    console.log(`  Block Number : ${blockNumber.toString()}`);
    console.log(`  CELO Balance : ${bal.celo.toFixed(4)} CELO`);
    console.log(
      `  USDt Balance : ${bal.usdt.toFixed(6)} USDt (${CELO_USDT_ADDRESS})`,
    );
    return;
  }

  const agentAddr =
    (await loadWalletAddress(flags.address)) || proof.agentWalletAddress || "";
  const altanaAddr =
    (flags["altana-address"] && isAddress(flags["altana-address"])
      ? flags["altana-address"]
      : "") ||
    (process.env.ALTANA_WALLET_ADDRESS &&
    isAddress(process.env.ALTANA_WALLET_ADDRESS)
      ? process.env.ALTANA_WALLET_ADDRESS
      : "") ||
    proof.altanaWalletAddress ||
    "";

  const addrsToRead = [agentAddr, altanaAddr].filter(
    (addr, idx, arr) =>
      addr &&
      isAddress(addr) &&
      arr.findIndex((a) => a.toLowerCase() === addr.toLowerCase()) === idx,
  );

  if (addrsToRead.length === 0) {
    console.error(
      "No wallet found. Run `npm run celo:spike -- init` first or pass `--address 0x...`.",
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `Querying Celo Mainnet (${CELO_RPC_URL}) across ${addrsToRead.length} wallet(s)...`,
  );
  const [blockNumber, ...balances] = await Promise.all([
    publicClient.getBlockNumber(),
    ...addrsToRead.map((addr) => readWalletBalances(addr)),
  ]);

  console.log(`  Block Number : ${blockNumber.toString()}`);
  for (const b of balances) {
    const role =
      altanaAddr && b.address.toLowerCase() === altanaAddr.toLowerCase()
        ? "Altana EIP-7702"
        : "Agent Owner EOA";
    console.log(
      `  ${role} (${b.address}) : ${b.celo.toFixed(4)} CELO · ${b.usdt.toFixed(6)} USDt`,
    );
  }

  const celoBalance = balances
    .reduce((sum, b) => sum + b.celo, 0)
    .toFixed(4);
  const usdtTotal = balances.reduce((sum, b) => sum + b.usdt, 0);
  const usdtBalance = usdtTotal.toFixed(6);

  console.log(`  Combined CELO : ${celoBalance} CELO`);
  console.log(`  Combined USDt : ${usdtBalance} USDt (${CELO_USDT_ADDRESS})`);

  if (agentAddr && isAddress(agentAddr)) {
    proof.agentWalletAddress = agentAddr;
  }
  if (altanaAddr && isAddress(altanaAddr)) {
    proof.altanaWalletAddress = altanaAddr;
  }
  proof.celoBalance = celoBalance;
  // Guard against clobbering Altana wallet USDt balance when altanaWalletAddress is absent
  const existingUsdt = Number.parseFloat(proof.usdtBalance || "0") || 0;
  if (altanaAddr || usdtTotal > 0 || existingUsdt === 0) {
    proof.usdtBalance = usdtBalance;
  }
  await writeJsonPretty(VERIFIED_PROOF_PATH, proof);
  console.log("Updated combined balances in src/lib/celo/verified-proof.json.");
}

async function cmdRecordProof(flags) {
  const txHash = flags.tx?.trim();
  if (!txHash || !/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    console.error(
      "Invalid or missing `--tx 0x...` (must be a 66-character Celo Mainnet tx hash).",
    );
    process.exitCode = 1;
    return;
  }

  const allowedTracks = new Set(["Agent Vault", "Altana", "ERC-8004"]);
  const track = allowedTracks.has(flags.track) ? flags.track : "Altana";
  const label = flags.label?.trim() || `${track} Mainnet Execution`;
  const amountUsdt = flags.amount?.trim() || "0.000000";

  console.log(`Verifying tx ${txHash} on Celo Mainnet (${CELO_RPC_URL})...`);
  const [receipt, attribution] = await Promise.all([
    publicClient.getTransactionReceipt({ hash: txHash }),
    verifyTx({ client: publicClient, hash: txHash }),
  ]);

  if (!receipt || receipt.status !== "success") {
    console.error(
      `Transaction ${txHash} did not succeed on Celo Mainnet (status: ${receipt?.status ?? "unknown"}).`,
    );
    process.exitCode = 1;
    return;
  }

  const erc8021Verified = Boolean(
    attribution && attribution.codes.length > 0,
  );
  const decodedCodes = attribution?.codes ?? [];

  const proof = await readJsonSafe(VERIFIED_PROOF_PATH, defaultProofLedger());
  const walletAddr = await loadWalletAddress();
  if (walletAddr && !proof.agentWalletAddress) {
    proof.agentWalletAddress = walletAddr;
  }
  if (flags["agent-id"]?.trim()) {
    proof.erc8004AgentId = flags["agent-id"].trim();
    proof.erc8004ScanUrl = `https://8004scan.io/agent/${proof.erc8004AgentId}`;
  }
  if (flags.tag?.trim()) {
    proof.erc8021AttributionTag = flags.tag.trim();
  }

  const celoscanUrl = `https://celoscan.io/tx/${txHash}`;
  const existingIdx = (proof.verifiedTxs || []).findIndex(
    (entry) => entry.txHash?.toLowerCase() === txHash.toLowerCase(),
  );

  const newEntry = {
    label,
    track,
    txHash,
    celoscanUrl,
    amountUsdt,
    erc8021Verified,
    timestamp: new Date().toISOString(),
  };

  if (!Array.isArray(proof.verifiedTxs)) {
    proof.verifiedTxs = [];
  }
  if (existingIdx >= 0) {
    proof.verifiedTxs[existingIdx] = newEntry;
  } else {
    proof.verifiedTxs.push(newEntry);
  }

  proof.status = "verified_live";
  await writeJsonPretty(VERIFIED_PROOF_PATH, proof);

  console.log("Recorded verified Celo Mainnet proof:");
  console.log(`  Track           : ${track}`);
  console.log(`  Label           : ${label}`);
  console.log(`  Block           : ${receipt.blockNumber.toString()}`);
  console.log(`  ERC-8021 Tagged : ${erc8021Verified}${decodedCodes.length ? ` (${decodedCodes.join(", ")})` : ""}`);
  console.log(`  Celoscan        : ${celoscanUrl}`);
}

function printHelp() {
  console.log(`
Proofdesk Celo Mainnet CLI (Chain 42220)

Usage:
  node scripts/celo-spike.mjs init
      Generate or load wallet-key.json and print official faucet codes (PM2M4C & QXO4ND).

  node scripts/celo-spike.mjs balance [--address 0x...]
      Query live Celo Mainnet CELO & USDt (0x4806...83D5e) balances via forno.celo.org.

  node scripts/celo-spike.mjs record-proof --tx 0x... [--track "Agent Vault|Altana|ERC-8004"] [--label "..."] [--amount "0.005000"] [--agent-id "..."] [--tag "..."]
      Verify a real Celo Mainnet transaction receipt and record it into src/lib/celo/verified-proof.json.
`);
}

async function main() {
  const [, , command = "help", ...rest] = process.argv;
  const flags = parseFlags(rest);

  switch (command) {
    case "init":
      await cmdInit();
      break;
    case "balance":
      await cmdBalance(flags);
      break;
    case "record-proof":
      await cmdRecordProof(flags);
      break;
    default:
      printHelp();
      break;
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
