import { NextRequest } from "next/server";
import { readVerifiedProofLedger } from "@/lib/celo/client";
import {
  createDefaultPolicy,
  getIndependentAuditCount,
  listRecentDossiers,
} from "@/lib/store/dossiers";
import {
  jsonWithSession,
  resolveRequestSession,
} from "@/lib/store/session-http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { state: sessionState, isNew } = resolveRequestSession(req);
  const ledger = await readVerifiedProofLedger(getIndependentAuditCount());
  const policy = createDefaultPolicy(sessionState);
  const recentDossiers = listRecentDossiers(12);
  const liveConfigured = Boolean(
    process.env.AGENT_OWNER_PRIVATE_KEY?.trim() &&
      process.env.PROOFDESK_LIVE_PIN?.trim(),
  );

  return jsonWithSession(
    {
      policy,
      ledger,
      recentDossiers,
      liveConfigured,
    },
    sessionState,
    isNew,
  );
}
