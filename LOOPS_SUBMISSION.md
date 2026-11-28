# Loops House Submission Pack: Proofdesk

**Hackathon:** Celo: Agents Open for Business  
**Submission Portal:** `https://www.loops.house/agents-open-for-business`  
**Target Tracks:**  
1. **Track 2: Agent Vault (`Online & Onchain Checkouts`)** ($1,000 prize pool)  
2. **Track 4: Altana Smart Agentic Wallets** ($1,000 + 25k XP prize pool)

## 1. Project basics

- **Project Name:** Proofdesk
- **Tagline:** Autonomous sponsor-vetting and creator ops agent with zero-password Agent Vault sign-in, live `usebuy.ai` x402 micropayments, and Altana EIP-7702 session revocation on Celo Mainnet.
- **Repository URL:** `https://github.com/akuraposo/proofdesk`
- **Live Demo URL:** `https://proofdesk-celo.netlify.app`
- **Demo Video (2:00):** `https://youtu.be/your-demo-video`
- **Builder Contact / Handle:** `@your_handle` on X / Telegram

## 2. Summary and user problem

Proofdesk is built for **Rina Kusuma**, solo publisher of *SEA SaaS Weekly* (14,000 subscribers across Southeast Asia). Every week, Rina gets 8 to 15 inbound sponsorship pitches from software companies asking for a paid slot in her newsletter.

Without automation, Rina either spends 3 to 4 hours every weekend manually checking founders, Reddit threads, and X posts, or pays $250 to $400 a month for social listening tools like Brandwatch or Meltwater.

Handing that workflow to an AI agent with raw credentials is risky. If the agent has Rina's Ghost CMS password or credit card, a prompt injection inside a sponsor pitch deck can dump her login or run up unauthorized API charges.

Proofdesk splits credential handling and on-chain spending across two boundaries:
- **Off-chain (Agent Vault):** Agent Vault manages Ghost CMS authentication and payment cards. The model never sees plaintext passwords; its context only contains redacted placeholder tokens (`{{AV_CRED_TOKEN_9F2A}}`). Agent Vault also enforces a $0.030 USD₮ per-call spend cap.
- **On-chain (Altana EIP-7702):** Payments on Celo Mainnet run through an Altana session key capped at $0.050 USD₮ per day. Rina can revoke the session key on-chain in one click, and the KeyStore contract rejects any subsequent transaction.
- **Pay-per-audit data (`usebuy.ai` + x402):** Instead of a $300 monthly subscription, Rina pays **$0.020 USD₮** per completed dossier through live `usebuy.ai` queries settled over Celo x402, sending `X-8004-Agent-Id: 10167` on each `usebuy.ai` request.

## 3. Track 2: Agent Vault integration

Proofdesk covers each requirement in the Agent Vault track rubric:

1. **Zero-exposure website sign-in (Dual-Lens X-Ray):**
   When authenticating against Rina's Ghost CMS admin portal (`seasaas.ghost.io`), the agent runtime only handles opaque vault placeholders (`{{AV_CRED_TOKEN_EMAIL_4C1D}}`, `{{AV_CRED_TOKEN_PASS_9F2A}}`, `{{AV_CRED_TOKEN_SESS_7B0E}}`). Agent Vault injects the real credentials at the edge proxy. The AI model receives zero plaintext password bytes, shown live in the Dual-Lens X-Ray view.
2. **Live x402 micropayments via Celo native facilitator:**
   Proofdesk settles three capabilities from the `usebuy.ai` catalog through `x402.celo.org`:
   - `x.posts.search`: $0.005 USD₮
   - `reddit.posts.search`: $0.005 USD₮
   - `cencori.v1.chat.completions`: $0.010 USD₮  
   Total audit cost is $0.020 USD₮. Each request sends the `X-8004-Agent-Id: 10167` header on `usebuy.ai` x402 calls.
3. **Spending limit enforcement:**
   Rina's Agent Vault policy caps individual calls at $0.030 USD₮. When Proofdesk requests `monid.linkedin.tikhub.api-v1-linkedin-web-v2-get-user-posts` ($0.103 USD₮), Agent Vault blocks the call with HTTP 403 `AGENT_VAULT_SPEND_CAP_EXCEEDED` and spends $0.000.
4. **Zero password and card exposure:**
   Agent Vault edge substitution is demonstrated via the Dual-Lens X-Ray boundary (`0` plaintext bytes exposed to the AI context; only redacted `{{AV_CRED_TOKEN_*}}` placeholders appear in model-visible payloads).
5. **ERC-8004 identity and public announcement:**
   Registered on the Celo Mainnet ERC-8004 registry as Agent `#10167` (`https://8004scan.io/agent/10167`), paired with a public launch post on X tagging `@selfxyz` and `@Celo`.

## 4. Track 4: Altana Smart Agentic Wallets integration

Proofdesk uses `@altananetwork/sdk` (v1.2.0) on Celo Mainnet (Chain ID `42220`):

1. **Non-custodial EIP-7702 agent wallet:**
   Proofdesk runs from an Altana EIP-7702 wallet (`0x0cf612D948db47F6E39267ee658fD607192ceCBC`) on Celo Mainnet, calling the official KeyStore contract (`0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c`) and KeyStoreController (`0x47bA5fc2A5b0CcB24BA3fAC9D4B59400eE9fd1D6`).
2. **Bounded session key guardrails:**
   The active session key is configured with a daily cap of $0.050 USD₮ (50,000 units in 6-decimal token representation), a 24-hour expiration window, and an allowlist limited to the x402 Facilitator and Celo USD₮ contracts.
3. **Live on-chain revocation and reject:**
   The UI and backend wire up a live kill-switch. Calling `client.revokeSession({ wallet, signer, session })` via `@altananetwork/sdk` submits an on-chain revocation transaction to the Altana KeyStore. Any subsequent payment attempt from that session key is rejected (`Altana KeyStore: accountHasKey === false (Key hash unknown)`, key hash `0x9a7491c0...fd5a`).
4. **Public sandbox for tagged user sessions (Altana 25% weight):**
   The public `/dossier/[slug]` route includes a **15-Second Brand Audit Sandbox**. Judges, sponsors, and creators can connect a session key, claim the free Celo faucets, and run a micro-audit on any domain. Each transaction appends the Loops House ERC-8021 builder attribution tag (`celo_2473a9ea4724`).

## 5. Celo Mainnet contracts and verified transactions

- **Chain ID:** `42220` (Celo Mainnet)
- **RPC:** `https://forno.celo.org`
- **Altana KeyStore:** `0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c`
- **Altana KeyStoreController:** `0x47bA5fc2A5b0CcB24BA3fAC9D4B59400eE9fd1D6`
- **Altana Relay:** `https://relay.altana.network`
- **ERC-8004 Registry:** `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63`
- **x402 Facilitator:** `https://x402.celo.org`
- **`usebuy.ai` Gateway:** `https://gateway.usebuy.ai`

### Verified transaction ledger (`status: "verified_live"`, Chain `42220`)

- **Owner Wallet:** `0x7b9170FcB23e7CdE90F36B0d378a898734FD3a70`
- **Altana EIP-7702 Smart Agentic Wallet:** `0x0cf612D948db47F6E39267ee658fD607192ceCBC`
- **ERC-8004 Identity:** Agent `#10167` (`https://8004scan.io/agent/10167`)
- **ERC-8021 Attribution Tag:** `celo_2473a9ea4724` (verified on-chain via `@celo/attribution-tags`)

| Action | Target / Wallet | Verified Celo Mainnet Link / Result |
| :--- | :--- | :--- |
| ERC-8004 Agent Registration (`#10167`) | `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63` | [`0x7ab3...eb48`](https://celoscan.io/tx/0x7ab3ea70d046d344374e47c7cddf08375dd53f8e90c5a26ba5a8acb4bdafeb48) (`celo_2473a9ea4724` verified) |
| Live `usebuy.ai` x402 (`reddit.posts.search`, `$0.005 USD₮`) | `x402.celo.org` / `usebuy.ai` (`X-8004-Agent-Id: 10167`) | [`0x67ac...4094`](https://celoscan.io/tx/0x67acfbf659896d0b3b7b592345a7fda927ee7686296b4fd2ee9464f758824094) |
| Altana EIP-7702 Session Grant (`$0.05 USD₮/day`) | `0x0cf612D948db47F6E39267ee658fD607192ceCBC` | [`0x9524...d08c`](https://celoscan.io/tx/0x95248ef8524f56797f60b01e966df4f399e8a4163336fecae4dac3c1751cd08c) (`altana,celo_2473a9ea4724` verified) |
| Altana EIP-7702 Session Execution (`$0.001 USD₮`) | `0x0cf612D948db47F6E39267ee658fD607192ceCBC` | [`0xa41b...b308`](https://celoscan.io/tx/0xa41ba57e662260079ffe528056fcb68db72d0ca945c061131a8a25824a36b308) (`altana,celo_2473a9ea4724` verified) |
| Altana Live `revokeSession` | `0x0cf612D948db47F6E39267ee658fD607192ceCBC` | [`0x336e...d725`](https://celoscan.io/tx/0x336e0ed6fb9274a374367ec1e17a69dbe5bff8b53b56b2e07061830b2277d725) (`altana,celo_2473a9ea4724` verified) |
| Post-Revoke Reject Check | `@altananetwork/sdk` v1.2.0 | `accountHasKey === false` & `client.execute()` rejected (`Key hash 0x9a74...fd5a is unknown`) |

Direct verification URLs:
- **ERC-8004 Agent Identity:** Agent `#10167` at https://8004scan.io/agent/10167 (Tx: https://celoscan.io/tx/0x7ab3ea70d046d344374e47c7cddf08375dd53f8e90c5a26ba5a8acb4bdafeb48)
- **ERC-8021 Attribution Tag:** `celo_2473a9ea4724` (verified on-chain via `@celo/attribution-tags`)
- **Live `usebuy.ai` x402 Micropayment (`reddit.posts.search`, `$0.005 USD₮`, `X-8004-Agent-Id: 10167`):** https://celoscan.io/tx/0x67acfbf659896d0b3b7b592345a7fda927ee7686296b4fd2ee9464f758824094
- **Altana EIP-7702 Smart Agentic Wallet (`0x0cf612D948db47F6E39267ee658fD607192ceCBC`):**
  - Grant Session Key (`0.05 USD₮/day`): https://celoscan.io/tx/0x95248ef8524f56797f60b01e966df4f399e8a4163336fecae4dac3c1751cd08c
  - Session Execution (`$0.001 USD₮`): https://celoscan.io/tx/0xa41ba57e662260079ffe528056fcb68db72d0ca945c061131a8a25824a36b308
  - Live `revokeSession` + Post-Revoke Reject: https://celoscan.io/tx/0x336e0ed6fb9274a374367ec1e17a69dbe5bff8b53b56b2e07061830b2277d725

## 6. Free Mainnet faucet setup ($0 capital)

Proofdesk runs on Celo Mainnet using the official hackathon faucets:
- **CELO Gas:** `https://app.faucetdrops.io/faucet/celo-agentic-hackathons-celo-3585` (Claim code: `PM2M4C`, grants 0.25 CELO)
- **USD₮ Micro-Payments:** `https://app.faucetdrops.io/faucet/celo-agentic-hackathons-usdt-c654` (Claim code: `QXO4ND`, grants 0.10 USD₮)
- **x402 Settlement Credits:** Up to 100 free developer credits from `x402.celo.org`.

To check balances or record on-chain receipts on Celo Mainnet:
```bash
npm run celo:spike -- balance
npm run celo:spike -- record-proof --tx <txHash> --track "Agent Vault"
```

## 7. Submission checklist

- [x] Code written during the hackathon window (November 20 - December 7, 2026).
- [x] Public GitHub repository with documentation.
- [x] Named user (Rina Kusuma / *SEA SaaS Weekly*) and concrete operational workflow.
- [x] Zero password or card data exposed to the agent model (verified by Dual-Lens X-Ray).
- [x] Real x402 payment executed on `usebuy.ai` (`reddit.posts.search`, `$0.005 USD₮`, `X-8004-Agent-Id: 10167`) via Celo native facilitator (`0x67ac...4094`, recorded in `verified-proof.json`).
- [x] Spending cap enforcement tested with a $0.103 capability ($0.00 spent).
- [x] Altana EIP-7702 session key lifecycle executed on Celo Mainnet (`0x0cf612D948db47F6E39267ee658fD607192ceCBC`) with grant (`0x9524...d08c`), execute (`0xa41b...b308`), live `revokeSession` (`0x336e...d725`), and verified post-revoke reject (`verified-proof.json`).
- [x] Loops House ERC-8021 attribution tag (`celo_2473a9ea4724`) verified on-chain.
- [x] X announcement drafted tagging `@selfxyz` and `@Celo`.
