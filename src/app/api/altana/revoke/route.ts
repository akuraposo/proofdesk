import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAddress, type Address, type Hex } from "viem";
import { z } from "zod";
import {
  ALTANA_CONTROLLER_ADDRESS,
  ALTANA_KEYSTORE_ADDRESS,
  ALTANA_REVOKE_ERROR,
  DEFAULT_ALTANA_WALLET_ADDRESS,
  DEFAULT_BUILDER_CODE,
  encodeAltanaRevokeKey,
  executeLiveRevokeSession,
} from "@/lib/celo/client";
import { updateSessionState } from "@/lib/store/dossiers";
import {
  jsonWithSession,
  resolveRequestSession,
} from "@/lib/store/session-http";

export const dynamic = "force-dynamic";

const RevokeSchema = z.object({
  action: z.enum(["revoke", "restore"]),
  mode: z.enum(["preview", "live"]).default("preview"),
  pin: z.string().optional(),
  sessionKeyAddress: z.string().optional(),
  sessionPublicKey: z.string().optional(),
  walletAddress: z.string().optional(),
  serializedSession: z.unknown().optional(),
});

const DEMO_SESSION_KEY_ADDRESS: Address =
  "0x7702000000000000000000000000000000000004";

function verifyPinConstantTime(provided: string, expected: string): boolean {
  const providedDigest = crypto.createHash("sha256").update(provided).digest();
  const expectedDigest = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(providedDigest, expectedDigest);
}

export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body" },
      { status: 400 },
    );
  }

  const parsed = RevokeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Invalid Altana revoke payload",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const {
    action,
    mode,
    pin,
    sessionKeyAddress,
    sessionPublicKey,
    walletAddress,
    serializedSession,
  } = parsed.data;
  const { state: sessionState, isNew } = resolveRequestSession(req);
  const now = new Date().toISOString();

  const targetSessionAddr: Address =
    sessionKeyAddress && isAddress(sessionKeyAddress)
      ? sessionKeyAddress
      : DEMO_SESSION_KEY_ADDRESS;

  const targetWalletAddr: Address =
    walletAddress && isAddress(walletAddress)
      ? walletAddress
      : DEFAULT_ALTANA_WALLET_ADDRESS;

  // Preview mode: strictly isolated per browser session cookie
  if (mode === "preview") {
    const nextActive = action === "restore";
    const updated = updateSessionState(sessionState.sessionId, {
      altanaSessionActive: nextActive,
      altanaSessionId: nextActive ? "Key #04" : sessionState.altanaSessionId,
      ...(nextActive ? { altanaSessionSpentUsdt: 0 } : {}),
      lastRevokeActionAt: now,
      lastRevokeMode: "preview",
    });

    const { rawCalldata, taggedCalldata, erc8021Suffix, keyId } =
      encodeAltanaRevokeKey(
        targetWalletAddr,
        (sessionPublicKey && /^0x[0-9a-fA-F]+$/.test(sessionPublicKey)
          ? sessionPublicKey
          : targetSessionAddr) as Hex,
        DEFAULT_BUILDER_CODE,
      );

    return jsonWithSession(
      {
        ok: true,
        mode: "preview" as const,
        action,
        altanaSessionActive: updated.altanaSessionActive,
        altanaSessionId: updated.altanaSessionId,
        altanaWalletAddress: targetWalletAddr,
        keystoreAddress: ALTANA_KEYSTORE_ADDRESS,
        controllerAddress: ALTANA_CONTROLLER_ADDRESS,
        sessionKeyAddress: targetSessionAddr,
        keyId,
        rawCalldata,
        taggedCalldata,
        erc8021Suffix,
        erc8021Tagged: true,
        revertReasonOnSpend: nextActive ? null : ALTANA_REVOKE_ERROR,
        message:
          action === "revoke"
            ? "Preview EIP-7702 session key revoked for this browser session. Subsequent spend attempts fail with Altana KeyStore: accountHasKey === false (Key hash unknown)."
            : "Preview EIP-7702 session key restored for this browser session.",
        timestamp: now,
      },
      sessionState,
      isNew,
      200,
    );
  }

  // Live mode: fail-closed PIN verification via PROOFDESK_LIVE_PIN
  const expectedPin = process.env.PROOFDESK_LIVE_PIN?.trim();
  if (!expectedPin) {
    return jsonWithSession(
      {
        ok: false,
        mode: "live" as const,
        error:
          "Live mode is disabled: PROOFDESK_LIVE_PIN is not configured on the server.",
      },
      sessionState,
      isNew,
      403,
    );
  }

  const providedPin = pin?.trim() ?? "";
  if (!providedPin || !verifyPinConstantTime(providedPin, expectedPin)) {
    return jsonWithSession(
      {
        ok: false,
        mode: "live" as const,
        error: "Invalid operator PIN for live Celo Mainnet revocation.",
      },
      sessionState,
      isNew,
      403,
    );
  }

  if (action === "restore") {
    return jsonWithSession(
      {
        ok: false,
        mode: "live" as const,
        error:
          "Altana KeyStore revocations are monotonic on Celo Mainnet; grant a fresh session key rather than restoring a revoked key.",
      },
      sessionState,
      isNew,
      400,
    );
  }

  try {
    const liveResult = await executeLiveRevokeSession({
      serializedSession,
      sessionPublicKey,
      walletAddress,
    });
    const updated = updateSessionState(sessionState.sessionId, {
      altanaSessionActive: false,
      lastRevokeActionAt: now,
      lastRevokeMode: "live",
      lastRevokeTxHash: liveResult.txHash,
    });

    return jsonWithSession(
      {
        ok: true,
        mode: "live" as const,
        action: "revoke" as const,
        altanaSessionActive: updated.altanaSessionActive,
        altanaSessionId: updated.altanaSessionId,
        altanaWalletAddress: liveResult.walletAddress,
        keystoreAddress: ALTANA_KEYSTORE_ADDRESS,
        controllerAddress: ALTANA_CONTROLLER_ADDRESS,
        sessionKeyAddress: targetSessionAddr,
        keyId: liveResult.keyId,
        txHash: liveResult.txHash,
        celoscanUrl: liveResult.celoscanUrl,
        erc8021Tagged: liveResult.erc8021Tagged,
        erc8021Codes: liveResult.erc8021Codes,
        revertReasonOnSpend: ALTANA_REVOKE_ERROR,
        message:
          "Executed live Celo Mainnet revokeSession() via @altananetwork/sdk with ERC-8021 attribution tag.",
        timestamp: now,
      },
      sessionState,
      isNew,
      200,
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Live Celo Mainnet revoke failed.";
    const isFailClosedClientErr =
      message.includes("No active Altana session metadata") ||
      message.includes("accountHasKey === false");
    return jsonWithSession(
      {
        ok: false,
        mode: "live" as const,
        error: message,
      },
      sessionState,
      isNew,
      isFailClosedClientErr ? 400 : 500,
    );
  }
}
