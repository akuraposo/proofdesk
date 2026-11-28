import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { executeAuditLane } from "@/lib/guardrails/engine";
import {
  jsonWithSession,
  resolveRequestSession,
} from "@/lib/store/session-http";

export const dynamic = "force-dynamic";

const AuditRunSchema = z.object({
  domain: z.string().trim().min(1, "Sponsor domain is required").max(200),
  lane: z.enum(["COMPLIANT_AUDIT", "OVER_CAP_BLOCK", "POST_REVOKE_REVERT"]),
  policy: z
    .object({
      agentVaultPerCallCapUsdt: z.number().optional(),
      agentVaultDailyCapUsdt: z.number().optional(),
      agentVaultSpentUsdt: z.number().optional(),
      allowedWeb2Domains: z.array(z.string()).optional(),
      altanaSessionActive: z.boolean().optional(),
      altanaSessionId: z.string().optional(),
      altanaSessionSpendCapUsdt: z.number().optional(),
      altanaSessionExpiryHours: z.number().optional(),
      altanaAllowedContracts: z.array(z.string()).optional(),
    })
    .optional(),
  independentMode: z.boolean().optional(),
});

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

  const parsed = AuditRunSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid audit run payload",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const { state: sessionState, isNew } = resolveRequestSession(req);
  const result = executeAuditLane({
    domain: parsed.data.domain,
    lane: parsed.data.lane,
    policy: parsed.data.policy,
    sessionState,
    independentMode: parsed.data.independentMode,
    mode: "preview",
  });

  return jsonWithSession(result, sessionState, isNew, 200);
}
