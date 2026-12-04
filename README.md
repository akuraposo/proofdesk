# Proofdesk

> Autonomous sponsor-vetting and creator ops agent with zero-password Agent Vault sign-in, live `usebuy.ai` x402 micropayments, and Altana EIP-7702 session revocation on Celo Mainnet.

Proofdesk is built for **Rina Kusuma**, solo publisher of *SEA SaaS Weekly* (14,000 subscribers). Rina receives 8 to 15 inbound sponsorship inquiries each week. Checking each company's social presence, community sentiment, and founders by hand takes 3 to 4 hours per week, while commercial social listening tools cost $250 to $400 a month.

Handing an autonomous agent raw company credit cards or a CMS password is a direct security risk: a prompt injection buried inside an untrusted sponsor pitch deck can leak credentials or drain a wallet. Proofdesk isolates the agent behind two independent boundaries and settles data calls per audit:

1. **Off-chain credential and spend proxy (Agent Vault):** The agent signs into Rina's Ghost CMS through Agent Vault's credential proxy (`0` plaintext password bytes exposed to the model). Agent Vault also enforces a strict $0.030 USD₮ per-call ceiling on API purchases.
2. **On-chain session bounds (Altana EIP-7702 smart wallet):** On-chain payments settle on Celo Mainnet under an Altana session key with a daily $0.050 USD₮ spend limit, contract allowlist, and one-click live revocation. Once a session key is revoked, the KeyStore contract rejects any further transaction immediately.
3. **Pay-per-audit data calls (`usebuy.ai` + x402):** Instead of a $300/month SaaS subscription, Proofdesk pays **$0.020 USD₮** per sponsor audit across three live `usebuy.ai` capabilities (`x.posts.search` at $0.005, `reddit.posts.search` at $0.005, and `cencori.v1.chat.completions` at $0.010), sending the `X-8004-Agent-Id: 10167` header on `usebuy.ai` x402 calls.

## Track qualification

Proofdesk targets two tracks in the **Celo: Agents Open for Business** hackathon:

| Track | Prize Pool | How Proofdesk Meets the Requirements |
| :--- | :--- | :--- |
| **Track 2: Agent Vault (`Online & Onchain Checkouts`)** | $1,000 ($700 1st / $300 2nd) | 1. Zero-password sign-in to a Web2 CMS (Ghost) through the Agent Vault proxy.<br>2. Live x402 micropayments on `usebuy.ai` through the Celo native facilitator.<br>3. Hard spend cap ($0.030 limit blocks a $0.103 LinkedIn call with $0 spent).<br>4. Model context log showing the agent never receives raw passwords or cards.<br>5. ERC-8004 identity registration (`#10167`) and public X post tagging `@selfxyz` and `@Celo`. |
| **Track 4: Altana Smart Agentic Wallets** | $1,000 + XP ($750 1st / $250 2nd) | 1. Operates from a non-custodial Altana EIP-7702 wallet (`0x0cf612D948db47F6E39267ee658fD607192ceCBC`) on Celo Mainnet.<br>2. Session key with a $0.050 daily cap and contract allowlist.<br>3. Live `revokeSession()` call on the Altana KeyStore that rejects subsequent execution attempts.<br>4. Shareable public dossiers with a 15-Second Brand Audit sandbox where visitors generate ERC-8021 tagged on-chain sessions. |

## Architecture

```mermaid
flowchart TD
    subgraph User["Creator: Rina Kusuma (SEA SaaS Weekly)"]
        UI["Ops Command Desk (/)\nPolicy Studio (/policy)\nKill-Switch Proof (/proof)"]
        RevokeBtn["1-Click Emergency Revoke Button"]
    end

    subgraph Agent["Proofdesk Autonomous Core"]
        Engine["Agent Vetting Engine\n(Evaluates sponsor pitch & domain)"]
        XRay["Dual-Lens X-Ray Logger\n(0 plaintext bytes visible)"]
    end

    subgraph Guardrail1["Layer 1: Agent Vault (Off-Chain Guardrail)"]
        AVProxy["Agent Vault Edge Proxy"]
        GhostCMS["Rina's Ghost CMS\n(seasaas.ghost.io)"]
        AVLimit["Spend Policy Engine\nPer-call ceiling: $0.030 USDt"]
    end

    subgraph Guardrail2["Layer 2: Altana EIP-7702 (On-Chain Guardrail)"]
        KeyStore["Altana KeyStore (0x83b3...d27c)\nCelo Mainnet 42220"]
        Controller["KeyStoreController (0x47bA...1D6)"]
        SessionKey["EIP-7702 Wallet (0x0cf6...eCBC)\nLimit: $0.050 USDt/day\nTTL: 24 Hours"]
    end

    subgraph Web3APIs["Micro-APIs & Facilitator"]
        Facilitator["x402 Facilitator\n(x402.celo.org)"]
        UseBuy["usebuy.ai Live Catalog\n- x.posts.search ($0.005)\n- reddit.posts.search ($0.005)\n- cencori LLM ($0.010)\n- monid.linkedin ($0.103 > $0.030 cap)"]
        ERC8004["ERC-8004 Registry\n(0x8004...9b63)"]
        ERC8021["ERC-8021 Attribution\n(@celo/attribution-tags)"]
    end

    UI -->|"Submits sponsor: acmecloud.io"| Engine
    Engine -->|"Requests CMS Draft token"| AVProxy
    AVProxy -->|"Injects credentials at edge"| GhostCMS
    AVProxy -.->|"Returns sanitized placeholder: {{AV_CRED_TOKEN_...}}"| XRay

    Engine -->|"Dispatches research calls"| AVLimit
    AVLimit -->|"Check: call cost <= $0.030?"| Facilitator
    AVLimit --"Call cost $0.103 > $0.030"-->|"HARD BLOCK (HTTP 403)\n$0.000 spent"| Engine

    Facilitator -->|"Validates session key & spend"| KeyStore
    KeyStore -->|"Relays transaction"| SessionKey
    SessionKey -->|"Executes micro-settlement"| UseBuy
    UseBuy -.->|"X-8004-Agent-Id: 10167 header"| ERC8004
    UseBuy -->|"Calldata builder tag"| ERC8021

    RevokeBtn -->|"Calls client.revokeSession()"| KeyStore
    KeyStore --"Monotonic revocation"--> SessionKey
    SessionKey -.->|"accountHasKey === false (Key hash unknown)"| Engine
```

## Celo Mainnet contracts and endpoints

Proofdesk runs on Celo Mainnet (Chain ID `42220`):

| Component | Target / Value | Notes |
| :--- | :--- | :--- |
| **Network** | Celo Mainnet (Chain ID `42220`) | Production EVM |
| **RPC Endpoint** | `https://forno.celo.org` | Official Celo public RPC |
| **Altana KeyStore** | `0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c` | Mainnet EIP-7702 KeyStore contract |
| **Altana KeyStoreController** | `0x47bA5fc2A5b0CcB24BA3fAC9D4B59400eE9fd1D6` | Mainnet controller contract |
| **Altana Relay** | `https://relay.altana.network` | Gasless session execution relay |
| **ERC-8004 Identity & Registry** | `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63` | Registered Agent `#10167` (`X-8004-Agent-Id` header sent on x402 calls) |
| **Celo Explorer** | `https://celoscan.io` | Mainnet block explorer |
| **ERC-8004 Explorer** | `https://8004scan.io` | Agent identity explorer |
| **x402 Facilitator** | `https://x402.celo.org` | Celo native micropayment facilitator |
| **`usebuy.ai` Gateway** | `https://gateway.usebuy.ai/v1/catalog` | 171 live capabilities catalog |

## Free Mainnet faucets ($0 setup)

You can test Proofdesk on Celo Mainnet with zero out-of-pocket funds using the builder faucets open through December 7, 2026:

1. **CELO Gas Faucet:**  
   URL: `https://app.faucetdrops.io/faucet/celo-agentic-hackathons-celo-3585`  
   Claim Code: `PM2M4C`  
   Grant: `0.25 CELO` per claim.
2. **USD₮ Micro-Payment Faucet:**  
   URL: `https://app.faucetdrops.io/faucet/celo-agentic-hackathons-usdt-c654`  
   Claim Code: `QXO4ND`  
   Grant: `0.10 USD₮` per claim (covers 5 full $0.020 sponsor dossiers).
3. **x402 Facilitator Credits:**  
   New developer accounts at `https://x402.celo.org` receive up to 100 free settlement credits.

## Getting started

### 1. Installation

```bash
git clone https://github.com/akuraposo/proofdesk.git
cd proofdesk
npm install
```

### 2. Environment configuration

Copy the sample environment file:

```bash
cp .env.example .env.local
```

Populate `.env.local`:

```bash
# Celo Mainnet
CELO_RPC_URL=https://forno.celo.org
CELO_CHAIN_ID=42220

# Altana Contracts & Relay
ALTANA_KEYSTORE_ADDRESS=0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c
ALTANA_CONTROLLER_ADDRESS=0x47bA5fc2A5b0CcB24BA3fAC9D4B59400eE9fd1D6
ALTANA_RELAY_URL=https://relay.altana.network

# Your Funded Agent Wallet Private Key (from faucet claim)
AGENT_OWNER_PRIVATE_KEY=your_private_key_here
ALTANA_SESSION_PRIVATE_KEY=your_session_key_here

# Agent Vault & usebuy.ai Credentials
AGENT_VAULT_API_KEY=your_agent_vault_api_key
AGENT_VAULT_WALLET_ID=your_agent_vault_wallet_id
USEBUY_API_BASE=https://usebuy.ai
X402_FACILITATOR_URL=https://x402.celo.org
```

### 3. Verification CLI (`scripts/celo-spike.mjs`)

Proofdesk includes a Node.js CLI script to initialize wallets, query on-chain balances, and record verified Celo Mainnet receipts:

```bash
# Generate or load a wallet and print the faucet claim address:
node scripts/celo-spike.mjs init

# Query live CELO and USDt balances on Celo Mainnet:
node scripts/celo-spike.mjs balance

# Verify a Celo Mainnet transaction receipt and write it to src/lib/celo/verified-proof.json:
node scripts/celo-spike.mjs record-proof --tx 0x... --track "Agent Vault" --label "x402 usebuy.ai micropayment" --amount "0.005000"
```

### 4. Running tests and the web app

Run the automated test suite (no secrets or live RPC keys required), linter, and production server:

```bash
npm test
npm run lint
npm run typecheck
npm run dev
```

Open `http://localhost:3000` in your browser.

## Application routes

The UI uses Warm Alabaster (`#F7F5F0`), Deep Forest (`#143625`), and Celo Mint (`#B4F469`) with `Instrument Serif`, `Plus Jakarta Sans`, and `JetBrains Mono` across four routes:

1. **Ops Command Desk (`/`):**
   - Telemetry bar showing ERC-8004 agent status, ERC-8021 attribution tag, and active Altana session spend.
   - Sponsor domain intake with three test triggers:
     - **Run $0.020 Sponsor Audit** (compliant lane).
     - **Trigger $0.103 Over-Cap Block** (Agent Vault hard limit lane).
     - **Test Post-Revoke Revert** (Altana revoked session key lane).
   - **Dual-Lens Split X-Ray Viewport:** Left pane shows the sanitized payload visible to the AI model (`0` plaintext password bytes, `{{AV_CRED_TOKEN_...}}` placeholders). Right pane shows the authenticated Ghost CMS proxy draft write-back.
   - Live stream of `usebuy.ai` x402 settlement calls with cost tags, ERC-8004 headers, and Celoscan links.
2. **Dual-Guardrail Policy Studio (`/policy`):**
   - Side-by-side policy cards comparing Layer 1 (Agent Vault $0.030 per-call cap and approved CMS domains) with Layer 2 (Altana EIP-7702 KeyStore $0.050 daily cap, contract allowlist, and 24-hour expiration).
   - Live budget bar showing why a $0.020 audit passes while a $0.103 crawl is denied.
3. **Guardrail Clash & Kill-Switch Proof (`/proof`):**
   - **Proof A (Agent Vault spend-cap block):** Dispatches a `$0.103 USD₮` request (`monid.linkedin.tikhub.api-v1-linkedin-web-v2-get-user-posts`). Agent Vault stops the call with HTTP `403 AGENT_VAULT_SPEND_CAP_EXCEEDED`, spending `$0.000 USD₮`.
   - **Proof B (Altana live revoke and reject):** Shows the live `revokeSession()` receipt and a re-attempt trigger confirming that subsequent transactions fail with `Altana KeyStore: accountHasKey === false (Key hash unknown)`.
   - On-chain proof ledger table with verified Celo Mainnet transaction hashes.
4. **Public Sponsor Dossier & 15-Second Brand Audit (`/dossier/[slug]`):**
   - Shareable brand evaluation report with overall Trust Score (e.g. `88/100`), risk flags, social metrics, and a cost breakdown ($0.020 USD₮ vs $300/month SaaS).
   - **15-Second Brand Audit Sandbox:** Lets judges and builders enter any domain (e.g., `stripe.com`, `notion.so`), run a live micro-audit, and generate ERC-8021 tagged on-chain sessions.

## On-chain verification ledger (Celo Mainnet 42220)

All protocol actions below settled on **Celo Mainnet (Chain ID `42220`)** and are recorded in [`src/lib/celo/verified-proof.json`](src/lib/celo/verified-proof.json) (`status: "verified_live"`):

- **Owner / Agent Wallet:** `0x7b9170FcB23e7CdE90F36B0d378a898734FD3a70`
- **Altana EIP-7702 Smart Agentic Wallet:** `0x0cf612D948db47F6E39267ee658fD607192ceCBC`
- **ERC-8004 Identity:** Agent `#10167` ([8004scan.io/agent/10167](https://8004scan.io/agent/10167))
- **Loops House ERC-8021 Builder Tag:** `celo_2473a9ea4724` (verified on-chain via `@celo/attribution-tags` `verifyTx()`)

| Operation | Target / Endpoint | Parameter / Value | Verified Mainnet Transaction | Status |
| :--- | :--- | :--- | :--- | :--- |
| **ERC-8004 Agent Registration** | `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63` | Agent `#10167` (`celo_2473a9ea4724`) | [`0x7ab3...eb48`](https://celoscan.io/tx/0x7ab3ea70d046d344374e47c7cddf08375dd53f8e90c5a26ba5a8acb4bdafeb48) | Settled (ERC-8021) |
| **Live x402 Micro-Settlement** | `x402.celo.org` / `usebuy.ai` | `reddit.posts.search` (`$0.005 USD₮`, `X-8004-Agent-Id: 10167`) | [`0x67ac...4094`](https://celoscan.io/tx/0x67acfbf659896d0b3b7b592345a7fda927ee7686296b4fd2ee9464f758824094) | Settled |
| **Altana EIP-7702 Session Grant** | `0x0cf612D948db47F6E39267ee658fD607192ceCBC` | `$0.050 USD₮/day` cap (`altana,celo_2473a9ea4724`) | [`0x9524...d08c`](https://celoscan.io/tx/0x95248ef8524f56797f60b01e966df4f399e8a4163336fecae4dac3c1751cd08c) | Settled (ERC-8021) |
| **Altana Session Execution** | `0x0cf612D948db47F6E39267ee658fD607192ceCBC` | `$0.001 USD₮` within cap (`altana,celo_2473a9ea4724`) | [`0xa41b...b308`](https://celoscan.io/tx/0xa41ba57e662260079ffe528056fcb68db72d0ca945c061131a8a25824a36b308) | Settled (ERC-8021) |
| **Altana Live Session Revoke** | `0x0cf612D948db47F6E39267ee658fD607192ceCBC` | Monotonic kill-switch (`altana,celo_2473a9ea4724`) | [`0x336e...d725`](https://celoscan.io/tx/0x336e0ed6fb9274a374367ec1e17a69dbe5bff8b53b56b2e07061830b2277d725) | Settled (ERC-8021) |
| **Post-Revoke Reject Verification** | `@altananetwork/sdk` Key Hash | `accountHasKey === false` / `client.execute()` rejected | Key hash `0x9a7491c0...fd5a` unknown | Confirmed |

Direct links for verification:
- **ERC-8004 Agent Identity:** Agent `#10167` at https://8004scan.io/agent/10167 (Tx: https://celoscan.io/tx/0x7ab3ea70d046d344374e47c7cddf08375dd53f8e90c5a26ba5a8acb4bdafeb48)
- **ERC-8021 Attribution Tag:** `celo_2473a9ea4724` (verified on-chain via `@celo/attribution-tags`)
- **Live `usebuy.ai` x402 Micropayment (`reddit.posts.search`, `$0.005 USD₮`, `X-8004-Agent-Id: 10167`):** https://celoscan.io/tx/0x67acfbf659896d0b3b7b592345a7fda927ee7686296b4fd2ee9464f758824094
- **Altana EIP-7702 Smart Agentic Wallet (`0x0cf612D948db47F6E39267ee658fD607192ceCBC`):**
  - Grant Session Key (`0.05 USD₮/day`): https://celoscan.io/tx/0x95248ef8524f56797f60b01e966df4f399e8a4163336fecae4dac3c1751cd08c
  - Session Execution (`$0.001 USD₮`): https://celoscan.io/tx/0xa41ba57e662260079ffe528056fcb68db72d0ca945c061131a8a25824a36b308
  - Live `revokeSession` + Post-Revoke Reject: https://celoscan.io/tx/0x336e0ed6fb9274a374367ec1e17a69dbe5bff8b53b56b2e07061830b2277d725

To inspect live balances or append additional verified mainnet receipts:
```bash
npm run celo:spike -- balance
npm run celo:spike -- record-proof --tx <txHash> --track "Agent Vault" --label "x402 usebuy.ai micropayment" --amount "0.005000"
```

## Repository structure

```
proofdesk/
├── README.md               # Project documentation and architecture guide
├── DEMO_SCRIPT.md          # 2:00 video walkthrough script for judges
├── LOOPS_SUBMISSION.md     # Copy-paste Loops House submission pack
├── X_POST_DRAFT.md         # Launch post tagging @selfxyz and @Celo
├── CONTRACT.md             # Architecture and module boundary specifications
├── package.json            # Dependencies and npm scripts
├── next.config.ts          # Next.js configuration
├── tsconfig.json           # TypeScript configuration
├── scripts/
│   ├── altana-lifecycle.mjs # Reproducible Altana EIP-7702 grant/execute/revoke script
│   ├── usebuy-x402.mjs      # Reproducible usebuy.ai x402 + ERC-8004 script
│   └── celo-spike.mjs       # Mainnet balance query and faucet verification CLI
└── src/
    ├── app/
    │   ├── layout.tsx      # Root layout with Google Fonts and metadata
    │   ├── globals.css     # Global styles and tailwind config
    │   ├── page.tsx        # Ops Command Desk (Route /)
    │   ├── policy/         # Dual-Guardrail Policy Studio (Route /policy)
    │   ├── proof/          # Guardrail Clash & Kill-Switch Proof (Route /proof)
    │   ├── dossier/[slug]/ # Public Sponsor Dossier & Sandbox (Route /dossier/[slug])
    │   └── api/            # API routes for audit, status, revoke, and sandbox
    ├── components/         # Reusable UI components (TopNav, XRayView, Telemetry)
    ├── lib/                # Core logic (Agent Vault, Altana SDK, usebuy client)
    └── types/
        └── proofdesk.ts    # TypeScript interfaces and shared types
```

## License

MIT License. Built for the **Celo: Agents Open for Business** hackathon (November - December 2026).
