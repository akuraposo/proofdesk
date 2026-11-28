# Proofdesk: 2-Minute Demo Video Script

**Target Duration:** 2:00 (120 seconds)  
**Presenter:** Builder voice (calm, direct, technical)  
**Target Tracks:** Agent Vault (`Online & Onchain Checkouts`) + Altana Smart Agentic Wallets  
**Test Subject:** Rina Kusuma, solo publisher of *SEA SaaS Weekly* (14k subscribers)

## Storyboard overview

| Segment | Timestamp | Screen / Visual Focus | Core Message |
| :--- | :--- | :--- | :--- |
| **1. The Problem** | 0:00 - 0:18 | Ghost CMS inbox + Proofdesk Command Desk (`/`) | Rina needs to vet 10 weekly newsletter sponsors without leaking her CMS password or handing an AI her credit card. |
| **2. Zero-Password Sign-In & X-Ray** | 0:18 - 0:42 | Dual-Lens Split X-Ray on Command Desk | Agent Vault injects credentials at the edge. The model sees zero plaintext password bytes (`{{AV_CRED_TOKEN_...}}`). |
| **3. Live $0.020 Audit via usebuy.ai** | 0:42 - 1:05 | Live x402 feed + generated dossier | Three `usebuy.ai` queries settle via Celo x402 with `X-8004-Agent-Id: 10167` (`celo_2473a9ea4724`), backed by live `reddit.posts.search` proof `0x67ac...4094`. Total cost: $0.020 USD₮. |
| **4. Agent Vault Spend-Cap Block** | 1:05 - 1:25 | Policy Studio (`/policy`) & Kill-Switch (`/proof`) | A $0.103 LinkedIn data request hits Agent Vault's $0.030 cap, blocking the call with $0.00 spent. |
| **5. Altana Live Revoke & EVM Revert** | 1:25 - 1:45 | Kill-Switch Proof (`/proof`) | Live `revokeSession` on Altana EIP-7702 wallet `0x0cf6...eCBC` (`0x336e...d725`). Subsequent calls fail with unknown key hash `0x9a74...fd5a`. |
| **6. Public Dossier & 15s Brand Audit** | 1:45 - 2:00 | Public Dossier (`/dossier/acmecloud`) | Shareable brand scorecard and sandbox for judges and creators to test live. |

## Spoken script

### 0:00 - 0:18: The problem and user setup

**Visual:**  
Camera starts on Rina Kusuma's Ghost CMS dashboard showing inbound sponsorship inquiries, then switches to Proofdesk's Ops Command Desk (`/`).

**Audio (Voiceover):**  
"This is Rina Kusuma. She publishes *SEA SaaS Weekly* for 14,000 subscribers. Every week, she gets around ten pitches from B2B software companies asking to sponsor her newsletter. Checking a sponsor's claims takes three hours a week by hand, or $300 a month in social listening tools.

Giving an agent raw access to her CMS or credit card is risky because one prompt injection in a pitch deck can leak her login or drain her account. Proofdesk runs Rina's sponsor audits behind two boundaries: Agent Vault off-chain, and an Altana EIP-7702 smart wallet on Celo Mainnet."

### 0:18 - 0:42: Zero-password sign-in and Dual-Lens X-Ray

**Visual:**  
Zoom in on the **Dual-Lens Split X-Ray Viewport** on the Command Desk. Left pane shows the AI payload with green placeholder tags. Right pane shows Ghost CMS drafts updating in real time.

**Audio (Voiceover):**  
"Look at the Dual-Lens X-Ray in the center of the desk. When Proofdesk takes an inbound sponsor domain like `acmecloud.io`, it signs into Rina's Ghost CMS to save a draft vetting report.

On the left pane, you can see what the AI model receives: zero plaintext password bytes. Sensitive values are replaced with Agent Vault placeholders like `{{AV_CRED_TOKEN_9F2A}}`. On the right pane, Agent Vault's edge proxy authenticates against Ghost and writes the draft. The model never sees the password, so a prompt injection has nothing to steal."

### 0:42 - 1:05: Live $0.020 audit via usebuy.ai and Celo x402

**Visual:**  
Click the green **Run $0.020 Sponsor Audit** button. The live `usebuy.ai` x402 stream populates with three settlement rows.

**Audio (Voiceover):**  
"Next, Proofdesk queries the `usebuy.ai` catalog per call on Celo Mainnet instead of relying on a monthly SaaS subscription.

It runs three queries: `x.posts.search` for half a cent, `reddit.posts.search` for half a cent, and `cencori` LLM synthesis for one cent, totaling two cents in USD₮. Every call passes `X-8004-Agent-Id: 10167`, registered on Celo Mainnet at `https://8004scan.io/agent/10167` (`0x7ab3...eb48`), and settles over x402 (`0x67ac...4094`). The full dossier finishes in under ten seconds."

### 1:05 - 1:25: Guardrail 1: Agent Vault $0.030 spend-cap block

**Visual:**  
Switch to the **Kill-Switch Proof** page (`/proof`). Click the red **Trigger $0.103 Over-Cap Block** pill. An alert card appears showing HTTP 403.

**Audio (Voiceover):**  
"Now we test the Agent Vault spend cap against an expensive query.

We trigger a request for the LinkedIn user post endpoint on `usebuy.ai`, which costs $0.103 USD₮. Rina set her Agent Vault ceiling to $0.030 USD₮ per call.

Agent Vault's spend policy blocks the request immediately with HTTP 403 `AGENT_VAULT_SPEND_CAP_EXCEEDED`. The transaction never hits the network, and zero dollars are spent."

### 1:25 - 1:45: Guardrail 2: Altana live revoke and on-chain reject

**Visual:**  
Stay on `/proof`. Point to the Altana KeyStore card (`0x83b3...d27c`). Click the crimson **Revoke Session Key** button. The status switches to `REVOKED`. Then click **Re-Attempt $0.005 Call**. The red revert badge flashes.

**Audio (Voiceover):**  
"On Celo Mainnet, Proofdesk runs from an Altana EIP-7702 smart wallet (`0x0cf612D948db47F6E39267ee658fD607192ceCBC`, owner wallet `0x7b9170FcB23e7CdE90F36B0d378a898734FD3a70`).

We granted a session key with a five-cent daily limit (`0x9524...d08c`) and executed a bounded payment (`0xa41b...b308`). If Rina spots unexpected activity, she clicks Revoke Session (`0x336e...d725`), tagged on-chain with `celo_2473a9ea4724`.

When the agent tries another half-cent call, the Altana KeyStore rejects it: `accountHasKey` returns `false`, and execution fails because key hash `0x9a7491c0...fd5a` is no longer active on-chain."

### 1:45 - 2:00: Public dossier and 15-second brand audit

**Visual:**  
Navigate to `/dossier/acmecloud`. Scroll through the Trust Score badge (`88/100`), audit findings, and the **15-Second Brand Audit** sandbox card at the bottom. Enter `notion.so` and click **Run Audit**.

**Audio (Voiceover):**  
"Each completed audit publishes a shareable scorecard at `/dossier/[slug]` with the Trust Score, social evidence, and x402 cost breakdown.

Judges and creators can also run the 15-Second Brand Audit sandbox at the bottom of the page. Claim the free Celo faucets, test any brand domain, and verify the `celo_2473a9ea4724` attribution tag directly on Celoscan."

## Production notes for recording

- **Browser Zoom:** 100% or 110% on 1920x1080 resolution.
- **Audio Quality:** Clear directional microphone, no background music or ambient hum.
- **Mouse Movement:** Smooth and deliberate. Hover on the main UI elements (the `0 Bytes Plaintext` badge, the `$0.020 USD₮` price pill, and the `0x83b3...d27c` KeyStore address) for 1 second each.
- **Verification Links:** Keep the verified live Celoscan links (`0x7ab3ea70d046d344374e47c7cddf08375dd53f8e90c5a26ba5a8acb4bdafeb48`, `0x67acfbf659896d0b3b7b592345a7fda927ee7686296b4fd2ee9464f758824094`, `0x95248ef8524f56797f60b01e966df4f399e8a4163336fecae4dac3c1751cd08c`, `0xa41ba57e662260079ffe528056fcb68db72d0ca945c061131a8a25824a36b308`, `0x336e0ed6fb9274a374367ec1e17a69dbe5bff8b53b56b2e07061830b2277d725`), ERC-8021 tag `celo_2473a9ea4724`, and `https://8004scan.io/agent/10167` visible on screen during the walkthrough.
