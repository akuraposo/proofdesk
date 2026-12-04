import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { decodeFunctionData } from "viem";
import { describe, expect, it } from "vitest";
import { POST as revokeRoute } from "@/app/api/altana/revoke/route";
import { POST as runAuditRoute } from "@/app/api/audit/run/route";
import { GET as dossierRoute } from "@/app/api/dossier/[slug]/route";
import { POST as sandboxAuditRoute } from "@/app/api/sandbox/audit/route";
import { GET as statusRoute } from "@/app/api/status/route";
import {
  ALTANA_KEYSTORE_ABI,
  ALTANA_REVOKE_ERROR,
  DEFAULT_ALTANA_WALLET_ADDRESS,
  DEFAULT_BUILDER_CODE,
  buildErc8021DataSuffix,
  encodeAltanaRevokeKey,
  hasErc8021Marker,
} from "@/lib/celo/client";
import {
  HARD_AGENT_VAULT_PER_CALL_CAP_USDT,
  HARD_ALTANA_SESSION_CAP_USDT,
  executeAuditLane,
} from "@/lib/guardrails/engine";
import {
  getDossierBySlug,
  getOrCreateSessionState,
} from "@/lib/store/dossiers";

function makeJsonRequest(
  url: string,
  method: "GET" | "POST",
  body?: unknown,
  cookie?: string,
): NextRequest {
  const headers = new Headers();
  if (body !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (cookie) {
    headers.set("cookie", cookie);
  }
  return new NextRequest(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function extractSessionCookie(res: Response): string {
  const raw = res.headers.get("set-cookie") || "";
  const first = raw.split(";")[0]?.trim() || "";
  expect(first.startsWith("proofdesk_session_id=")).toBe(true);
  return first;
}

describe("Proofdesk Celo Agent & Payment Flow", () => {
  it("encodes ERC-8021 attribution suffix and Altana KeyStore revokeKey calldata", () => {
    const suffix = buildErc8021DataSuffix("celo_2473a9ea4724");
    expect(hasErc8021Marker(suffix)).toBe(true);

    const sessionKey = "0x7702000000000000000000000000000000000004";
    const encoded = encodeAltanaRevokeKey(
      DEFAULT_ALTANA_WALLET_ADDRESS,
      sessionKey,
      DEFAULT_BUILDER_CODE,
    );

    expect(hasErc8021Marker(encoded.taggedCalldata)).toBe(true);
    expect(
      encoded.taggedCalldata.endsWith(encoded.erc8021Suffix.slice(2)),
    ).toBe(true);

    const decoded = decodeFunctionData({
      abi: ALTANA_KEYSTORE_ABI,
      data: encoded.rawCalldata,
    });
    expect(decoded.functionName).toBe("revokeKey");
    expect(decoded.args[0].toLowerCase()).toBe(
      DEFAULT_ALTANA_WALLET_ADDRESS.toLowerCase(),
    );
    expect(decoded.args[1]).toBe(encoded.keyId);
  });

  it("runs Agent Vault zero-plaintext Ghost CMS X-Ray + $0.020 3-leg usebuy.ai x402 payment flow", () => {
    const { state: session } = getOrCreateSessionState("test-flow-compliant");

    const result = executeAuditLane({
      domain: "acmecloud.io",
      lane: "COMPLIANT_AUDIT",
      sessionState: session,
      mode: "preview",
    });

    expect(result.status).toBe("completed");
    expect(result.reasonCode).toBe("OK_ZERO_LEAK_SETTLED");
    expect(result.totalCostUsdt).toBe(0.02);
    expect(result.calls).toHaveLength(3);

    expect(result.calls.map((c) => c.capability)).toEqual([
      "x.posts.search",
      "reddit.posts.search",
      "cencori.v1.chat.completions",
    ]);
    for (const call of result.calls) {
      expect(call.status).toBe("settled");
      expect(call.httpStatus).toBe(200);
      expect(call.erc8021Tagged).toBe(true);
      expect(call.erc8004HeaderSent).toBe(true);
    }

    // Zero plaintext password bytes leaked to AI context
    expect(result.xray.plaintextBytesExposedToAi).toBe(0);
    const aiPayloadStr = JSON.stringify(result.xray.aiVisiblePayload);
    expect(aiPayloadStr).toContain("{{AV_CRED_TOKEN_EMAIL_");
    expect(aiPayloadStr).toContain("{{AV_CRED_TOKEN_PASS_");

    expect(result.dossier).toBeDefined();
    expect(result.dossier?.erc8004AgentId).toBe("10167");
    expect(result.dossier?.erc8021Tag).toBe("celo_2473a9ea4724");
    expect(session.agentVaultSpentUsdt).toBe(0.02);
    expect(session.altanaSessionSpentUsdt).toBe(0.02);
    expect(getDossierBySlug("acmecloud")).not.toBeNull();
  });

  it("blocks $0.103 LinkedIn query at HTTP 403 under Agent Vault $0.030 per-call cap", () => {
    const { state: session } = getOrCreateSessionState("test-flow-overcap");

    const result = executeAuditLane({
      domain: "acmecloud.io",
      lane: "OVER_CAP_BLOCK",
      policy: {
        agentVaultPerCallCapUsdt: 999,
      },
      sessionState: session,
      mode: "preview",
    });

    expect(HARD_AGENT_VAULT_PER_CALL_CAP_USDT).toBe(0.03);
    expect(result.status).toBe("blocked_over_cap");
    expect(result.reasonCode).toBe("AGENT_VAULT_SPEND_CAP_EXCEEDED");
    expect(result.totalCostUsdt).toBe(0);
    expect(result.calls[0]?.httpStatus).toBe(403);
    expect(session.agentVaultSpentUsdt).toBe(0);
  });

  it("enforces cumulative Altana $0.050 daily session cap across consecutive audits", () => {
    const { state: session } = getOrCreateSessionState(
      "test-flow-cumulative-cap",
    );
    expect(HARD_ALTANA_SESSION_CAP_USDT).toBe(0.05);

    const run1 = executeAuditLane({
      domain: "linear.app",
      lane: "COMPLIANT_AUDIT",
      sessionState: session,
    });
    expect(run1.status).toBe("completed");
    expect(session.altanaSessionSpentUsdt).toBe(0.02);

    const run2 = executeAuditLane({
      domain: "vercel.com",
      lane: "COMPLIANT_AUDIT",
      sessionState: session,
    });
    expect(run2.status).toBe("completed");
    expect(session.altanaSessionSpentUsdt).toBe(0.04);

    // 3rd run projects $0.060 > $0.050 Altana session cap
    const run3 = executeAuditLane({
      domain: "stripe.com",
      lane: "COMPLIANT_AUDIT",
      sessionState: session,
    });
    expect(run3.status).toBe("blocked_over_cap");
    expect(run3.reasonCode).toBe("ALTANA_SESSION_CAP_EXCEEDED");
    expect(run3.totalCostUsdt).toBe(0);
    expect(session.altanaSessionSpentUsdt).toBe(0.04);
  });

  it("handles API lifecycle: status -> audit run -> live PIN guard -> revoke -> post-revoke reject -> sandbox", async () => {
    const statusRes = await statusRoute(
      makeJsonRequest("http://localhost/api/status", "GET"),
    );
    expect(statusRes.status).toBe(200);
    const cookie = extractSessionCookie(statusRes);
    const statusBody = await statusRes.json();
    expect(statusBody.ledger.erc8004AgentId).toBe("10167");
    expect(statusBody.ledger.erc8021AttributionTag).toBe("celo_2473a9ea4724");

    const auditRes = await runAuditRoute(
      makeJsonRequest(
        "http://localhost/api/audit/run",
        "POST",
        { domain: "notion.so", lane: "COMPLIANT_AUDIT" },
        cookie,
      ),
    );
    expect(auditRes.status).toBe(200);
    const auditBody = await auditRes.json();
    expect(auditBody.status).toBe("completed");
    expect(auditBody.totalCostUsdt).toBe(0.02);

    const dossierRes = await dossierRoute(
      makeJsonRequest("http://localhost/api/dossier/notion", "GET"),
      { params: Promise.resolve({ slug: "notion" }) },
    );
    expect(dossierRes.status).toBe(200);

    // Fail-closed live mode check when PIN is invalid or live signer is absent
    const badLiveRes = await revokeRoute(
      makeJsonRequest(
        "http://localhost/api/altana/revoke",
        "POST",
        { action: "revoke", mode: "live", pin: "wrong-pin" },
        cookie,
      ),
    );
    expect(badLiveRes.status).toBe(403);

    const revokeRes = await revokeRoute(
      makeJsonRequest(
        "http://localhost/api/altana/revoke",
        "POST",
        { action: "revoke", mode: "preview" },
        cookie,
      ),
    );
    expect(revokeRes.status).toBe(200);
    const revokeBody = await revokeRes.json();
    expect(revokeBody.altanaSessionActive).toBe(false);
    expect(hasErc8021Marker(revokeBody.taggedCalldata)).toBe(true);

    // Post-revoke x402 payment must reject monotonically at KeyStore
    const postRevokeRes = await runAuditRoute(
      makeJsonRequest(
        "http://localhost/api/audit/run",
        "POST",
        { domain: "figma.com", lane: "COMPLIANT_AUDIT" },
        cookie,
      ),
    );
    expect(postRevokeRes.status).toBe(200);
    const postRevokeBody = await postRevokeRes.json();
    expect(postRevokeBody.status).toBe("reverted_session_revoked");
    expect(postRevokeBody.calls[0]?.httpStatus).toBe(402);
    expect(postRevokeBody.altanaRevertReason).toBe(ALTANA_REVOKE_ERROR);
    expect(postRevokeBody.totalCostUsdt).toBe(0);

    // Independent 15s sandbox runs in an isolated disposable session
    const sandboxRes = await sandboxAuditRoute(
      makeJsonRequest(
        "http://localhost/api/sandbox/audit",
        "POST",
        { domain: "claim-airdrop-scam.io" },
        cookie,
      ),
    );
    expect(sandboxRes.status).toBe(200);
    const sandboxBody = await sandboxRes.json();
    expect(sandboxBody.auditRun.status).toBe("completed");
    expect(sandboxBody.dossier.verdict).toBe("Blocked");
    expect(sandboxBody.independentAuditCount).toBeGreaterThanOrEqual(1);

    const sessionId = cookie.split("=")[1];
    const { state } = getOrCreateSessionState(sessionId);
    expect(state.altanaSessionActive).toBe(false);
  });

  it("maintains verified Celo Mainnet proof manifest & public ERC-8004 agent.json", () => {
    const proofPath = path.resolve(
      process.cwd(),
      "src/lib/celo/verified-proof.json",
    );
    const agentJsonPath = path.resolve(process.cwd(), "public/agent.json");

    const proof = JSON.parse(fs.readFileSync(proofPath, "utf8"));
    const agentJson = JSON.parse(fs.readFileSync(agentJsonPath, "utf8"));

    expect(proof.status).toBe("verified_live");
    expect(proof.network).toContain("42220");
    expect(proof.erc8004AgentId).toBe("10167");
    expect(proof.erc8021AttributionTag).toBe("celo_2473a9ea4724");
    expect(Array.isArray(proof.verifiedTxs)).toBe(true);
    expect(proof.verifiedTxs.length).toBeGreaterThanOrEqual(5);

    expect(agentJson.agentId).toBe(10167);
    expect(agentJson.chainId).toBe(42220);
    expect(agentJson.erc8021Tag).toBe("celo_2473a9ea4724");
    expect(agentJson.altanaWallet.toLowerCase()).toBe(
      DEFAULT_ALTANA_WALLET_ADDRESS.toLowerCase(),
    );
  });
});
