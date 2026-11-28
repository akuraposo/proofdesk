# Launch Tweet Drafts: Proofdesk

**Hackathon Requirement:** Must tag `@selfxyz` and `@Celo` for the Agent Vault track qualification (`RUBRIC.md §3`).

## Option A: Single launch post (under 280 characters)

```
Built Proofdesk: sponsor-vetting agent on @Celo + @selfxyz Agent Vault.

- Agent #10167 (8004scan.io/agent/10167) | celo_2473a9ea4724
- 0B plaintext Ghost CMS login + $0.030 cap
- Live @usebuy_ai x402 & @altananetwork EIP-7702 revoke

github.com/akuraposo/proofdesk
```

## Option B: 4-post launch thread

### Post 1 (Problem and setup)
```
Newsletter publishers get 10+ inbound sponsor pitches a week. Checking them by hand takes hours, and enterprise social listening tools cost $300/mo.

We built Proofdesk on @Celo to run sponsor audits for $0.020 USD₮ using @selfxyz Agent Vault and @altananetwork session keys.
```

### Post 2 (Agent Vault zero-password login and spend cap)
```
Giving an agent raw CMS passwords or a credit card exposes you to prompt injections hidden in sponsor pitch decks.

Proofdesk routes logins and API spend through @selfxyz Agent Vault:
1. Signs into Ghost CMS with 0 plaintext password bytes in model context.
2. Enforces a $0.030 USD₮ per-call ceiling (blocks a $0.103 LinkedIn call with $0 spent).
```

### Post 3 (Live usebuy.ai micropayments and Altana on-chain revoke)
```
Proofdesk is registered on @Celo Mainnet as ERC-8004 Agent #10167 (https://8004scan.io/agent/10167, builder tag celo_2473a9ea4724, tx 0x7ab3...eb48) and settles @usebuy_ai x402 calls live (tx: celoscan.io/tx/0x67acfbf659896d0b3b7b592345a7fda927ee7686296b4fd2ee9464f758824094).

On-chain calls run from @altananetwork EIP-7702 wallet 0x0cf612D948db47F6E39267ee658fD607192ceCBC (owner 0x7b9170FcB23e7CdE90F36B0d378a898734FD3a70, grant 0x9524...d08c, execute 0xa41b...b308) with live revokeSession (0x336e...d725).
```

### Post 4 (Public dossier and 15-second brand audit sandbox)
```
Each audit outputs a public scorecard with a Trust Score, risk flags, and x402 settlement receipts.

You can run a 15-second brand audit on any domain in our sandbox using the free Celo Mainnet faucets:
https://github.com/akuraposo/proofdesk

Built for Celo: Agents Open for Business.
```
