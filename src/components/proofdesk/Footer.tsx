"use client";

import React from "react";
import { formatAgentId, useProofdesk } from "./ProofdeskContext";

export function Footer() {
  const { ledger } = useProofdesk();

  return (
    <footer className="w-full bg-canvas border-t border-hairline py-5 mt-8">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-ink-muted font-mono text-[11.5px]">
        <span>
          Proofdesk · Sponsor-Vetting Ops &amp; Dual-Guardrail Telemetry
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <span>{formatAgentId(ledger.erc8004AgentId)}</span>
          <span>·</span>
          <span>ERC-8021 · {ledger.erc8021AttributionTag}</span>
          <span>·</span>
          <span>Celo Mainnet 42220</span>
        </div>
      </div>
    </footer>
  );
}
