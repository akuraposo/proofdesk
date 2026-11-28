import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAddress } from "viem";
import { z } from "zod";
import { executeAuditLane } from "@/lib/guardrails/engine";
import {
  getIndependentAuditCount,
  type SessionGuardrailState,
} from "@/lib/store/dossiers";
import {
  jsonWithSession,
  resolveRequestSession,
} from "@/lib/store/session-http";

export const dynamic = "force-dynamic";

const SandboxAuditSchema = z.object({
  domain: z.string().trim().min(1, "Domain is required").max(200),
  userSessionKeyAddress: z.string().trim().optional(),
});

function mintDemoSessionAddress(): string {
  return `0x${crypto.randomBytes(20).toString("hex")}`;
}

export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      { status: 400 },
    );
  }

  const parsed = SandboxAuditSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid sandbox audit request",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const { state: browserSession, isNew } = resolveRequestSession(req);
  const { domain, userSessionKeyAddress } = parsed.data;

  const sessionKeyAddress =
    userSessionKeyAddress && isAddress(userSessionKeyAddress)
      ? userSessionKeyAddress
      : mintDemoSessionAddress();

  // Isolated disposable EIP-7702 sandbox session (always active for new 15s brand audit)
  const disposableSandboxSession: SessionGuardrailState = {
    sessionId: `sandbox-${crypto.randomUUID().slice(0, 8)}`,
    altanaSessionActive: true,
    altanaSessionId: `Sandbox-${sessionKeyAddress.slice(2, 6).toUpperCase()}`,
    agentVaultSpentUsdt: 0,
    altanaSessionSpentUsdt: 0,
    updatedAt: Date.now(),
  };

  const auditRun = executeAuditLane({
    domain,
    lane: "COMPLIANT_AUDIT",
    sessionState: disposableSandboxSession,
    independentMode: true,
    mode: "preview",
  });

  if (!auditRun.dossier) {
    return jsonWithSession(
      {
        error: auditRun.detail || "Sandbox audit did not produce a dossier",
        auditRun,
      },
      browserSession,
      isNew,
      500,
    );
  }

  const independentAuditCount = getIndependentAuditCount();

  return jsonWithSession(
    {
      ...auditRun.dossier,
      dossier: auditRun.dossier,
      independentAuditCount,
      sessionKeyAddress,
      auditRun,
    },
    browserSession,
    isNew,
    200,
  );
}
