# Proofdesk — Build Contract (Backend ↔ Frontend ↔ Docs)

## Product Identity
- **Name:** **Proofdesk**
- **Tagline:** *Autonomous sponsor-vetting & creator-ops agent with zero-password Agent Vault sign-in, live `usebuy.ai` x402 micropayments, and Altana EIP-7702 session revocation on Celo Mainnet.*
- **Named Real User (25% judging weight):** **Rina Kusuma**, solo operator of *SEA SaaS Weekly* (14,000 subscribers), vetting weekly B2B SaaS sponsors before publishing to her Ghost CMS.
- **Target Double-Track:**
  1. **Agent Vault (`Online & Onchain Checkouts` — $700/$300, ONLY 2 competitors!)**
  2. **Altana Smart Agentic Wallets ($750/$250 + XP)**
- **Location:** `F:\hackaton\celo-agents\proofdesk`
- **Design Reference (MUST MATCH):**
  - `F:\hackaton\celo-agents\design\design.md` (Editorial Warm Alabaster `#F7F5F0`, White `#FFFFFF` 20px cards, `#E4E0D8` hairlines, Deep Forest `#143625`, Celo Mint `#B4F469`, Crimson `#C92A2A`, Instrument Serif + Plus Jakarta Sans + JetBrains Mono `tabular-nums`)
  - Downloaded Google Stitch HTML & PNG screens in `F:\hackaton\celo-agents\design\stitch-export\`:
    1. `01-ops-command-desk/`
    2. `02-dual-guardrail-policy-studio/`
    3. `03-guardrail-clash-kill-switch/`
    4. `04-public-sponsor-dossier/`

## Strict File Ownership (Zero Merge Conflicts)
- **`celo-backend` (`Gemini 4 Hydrogen High`):** owns `src/lib/**`, `src/app/api/**`, `scripts/celo-spike.mjs`
- **`celo-frontend` (`Gemini 4 Neon High`):** owns `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/app/policy/page.tsx`, `src/app/proof/page.tsx`, `src/app/dossier/[slug]/page.tsx`, `src/components/**`
- **`celo-docs` (`Gemini 3.8 Flash Medium`):** owns `README.md`, `DEMO_SCRIPT.md`, `LOOPS_SUBMISSION.md`, `X_POST_DRAFT.md`

## API Endpoints Contract (Backend implements, Frontend consumes)

1. **`GET /api/status`**
   - Returns `{ policy: GuardrailPolicy, ledger: OnChainProofLedger, recentDossiers: SponsorDossier[], liveConfigured: boolean }`.
   - Reads live Celo Mainnet (`https://forno.celo.org`) balances if `AGENT_OWNER_PRIVATE_KEY` or wallet address is configured, plus reads `src/lib/celo/verified-proof.json`.

2. **`POST /api/audit/run`**
   - Body: `{ domain: string, lane: AuditLane, policy: GuardrailPolicy, independentMode?: boolean }`
   - **3 Deterministic Lanes (Server-Enforced — never trust tampered client caps!):**
     - **`COMPLIANT_AUDIT`** (`$0.020 USD₮`): Runs 3 real `usebuy.ai` capabilities (`x.posts.search` `$0.005`, `reddit.posts.search` `$0.005`, `cencori.v1.chat.completions` `$0.010`), attaches `X-8004-Agent-Id`, verifies Agent Vault `$0.030` per-call cap + active Altana session key, produces Dual-Lens X-Ray trace (`0` plaintext bytes exposed to AI; `{{AV_CRED_TOKEN_...}}` substituted at Agent Vault edge proxy for Ghost CMS), creates & stores a `SponsorDossier` accessible at `/dossier/<slug>`.
     - **`OVER_CAP_BLOCK`** (`$0.103 USD₮ > $0.030 cap`): Attempts the real `$0.103 USD₮` `monid.linkedin.tikhub.api-v1-linkedin-web-v2-get-user-posts` endpoint -> hard-blocked by Agent Vault `$0.030` cap with HTTP 403 (`AGENT_VAULT_SPEND_CAP_EXCEEDED`), `$0.000 USD₮` spent!
     - **`POST_REVOKE_REVERT`**: If Altana session key is revoked (or explicitly simulating post-revoke), returns `reverted_session_revoked` with EVM revert reason `KeyStore(0x83b3...d27c): SessionRevoked` and `$0.000 USD₮` spent!
   - Returns `AuditRunResponse`.

3. **`POST /api/altana/revoke`**
   - Body: `{ action: "revoke" | "restore", mode: "preview" | "live", pin?: string }`
   - In `preview`: toggles session key state cleanly for the UI session and returns a realistic EIP-7702 KeyStore `revokeSession()` receipt.
   - In `live`: fail-closed PIN check (`PROOFDESK_LIVE_PIN`), executes real Celo Mainnet `revokeSession` on `0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c` with ERC-8021 attribution tag appended!

4. **`GET /api/dossier/[slug]`**
   - Returns the `SponsorDossier` for `[slug]` (pre-seeded with `acmecloud` plus any newly audited brand slugs in memory!).

5. **`POST /api/sandbox/audit`**
   - Body: `{ domain: string, userSessionKeyAddress?: string }`
   - Powers the **"15-Second Brand Audit"** on `/dossier/[slug]` — mints/accepts a disposable browser-side EIP-7702 demo session key, runs a compliant `$0.020` sponsor audit for any domain the judge enters (`stripe.com`, `notion.so`, etc.), increments `independentAuditCount`, and returns the new `SponsorDossier`!

6. **`scripts/celo-spike.mjs`**
   - Standalone Node.js CLI for `$0 Modal` Celo Mainnet execution:
     - `node scripts/celo-spike.mjs init` -> generates/loads wallet + prints Celo address & faucet claim instructions (`PM2M4C` for 0.25 CELO + `QXO4ND` for 0.10 USD₮).
     - `node scripts/celo-spike.mjs balance` -> queries real Celo Mainnet (`forno.celo.org`) CELO + USD₮ balances.
     - `node scripts/celo-spike.mjs record-proof` -> records verified ERC-8004, x402, and Altana `revokeSession()` tx hashes into `src/lib/celo/verified-proof.json`!
