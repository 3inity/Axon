# Axon — On-Chain AI Agent Marketplace

*Project 4 of 5 for the BOT Chain Builder Challenge #2 (AI × RWA). AI Native track.*

An on-chain marketplace for AI agents, referencing Virtuals Protocol /
Autonolas: operators register an agent (name, price/period, attestor),
subscribers pay into escrow, the attestor confirms delivery to release
payment, and unconfirmed subscriptions are refundable after a grace window.
Every listed agent can also answer questions live through a real AI call
(Gemini, via a shared serverless function) — a genuine "Ask this agent" demo,
with the interaction logged publicly, not a cosmetic chatbot bolted on.

## What's here

- `contracts/AxonUSD.sol` — freely-mintable demo stablecoin, the escrow
  settlement token.
- `contracts/AxonMarketplace.sol` — agent registration, escrowed
  subscriptions, attestor-gated delivery confirmation, refund-after-grace-
  window logic, operator-only pause/attestor management.
- `scripts/deploy.js` — deploys both and wires them together. Works against
  any configured network (`--network botchainTestnet` or
  `--network botchainMainnet`).
- `test/Axon.test.js` — registration, escrow, payout, refund-timing,
  double-spend-prevention, and pause scenarios.
- `frontend/` — React/TS/Vite/Tailwind marketplace UI (Virtuals-inspired dark
  terminal aesthetic for the in-app dashboard, light marketing landing page).
  See `frontend/.env.example` and `frontend/supabase/schema.sql`.
- `frontend/supabase/functions/ai-respond/` — the shared, reusable AI-calling
  Edge Function. Generic `{system, prompt} -> {answer}` contract, callable by
  any project (also used by Veris) with a different prompt — the API key
  lives only as a Supabase secret, never in frontend code.

## Status

Deployed and verified end-to-end on **BOT Chain Testnet** (chain 968):

| Contract        | Address |
|-----------------|---------|
| AxonUSD          | `0xdE1a6C31657C8D323De345E5AD65ED37C84C3182` |
| AxonMarketplace  | `0x304741DAbCA6881De2a37f2F83088539F7c73a70` |

Not yet deployed to **BOT Chain Mainnet** (chain 677) — see the checklist
below.

## Setup

```bash
npm install
cp .env.example .env
# fill in PRIVATE_KEY — a dedicated deployer key, funded via the faucet for
# testnet, or with real BOT for mainnet
npx hardhat compile
npx hardhat test
```

## Mainnet deploy checklist

1. **Fund a deployer wallet with real BOT** (mainnet gas isn't free — get
   BOT via `bridge.botchain.ai` or `dex.botchain.ai`, not the testnet
   faucet). Set as `PRIVATE_KEY` in `.env` — never share this key with
   anyone, including in chat.
2. **Deploy:**
   ```bash
   npx hardhat run scripts/deploy.js --network botchainMainnet
   ```
   Save the two printed addresses.
3. **Verify contracts on `scan.botchain.ai`** (optional but strengthens the
   "publicly verifiable product" requirement).
4. **Point the frontend at mainnet** — set `VITE_AXON_MARKETPLACE_ADDRESS` /
   `VITE_AXON_ASSET_ADDRESS` in `frontend/.env` to the new addresses, and
   `VITE_CHAIN_ID=677` (or leave unset — 677 is now the default).
5. **Redeploy the `ai-respond` function** if you haven't already:
   ```bash
   cd frontend
   supabase functions deploy ai-respond
   supabase secrets set GEMINI_API_KEY=your_key
   supabase secrets set GEMINI_MODEL=gemini-3.6-flash
   ```
   (If this Supabase project already has these secrets set from an earlier
   deploy, you don't need to reset them — just redeploy the function to pick
   up any code changes.)

## Challenge deadlines

- Build period: Aug 10 – Aug 24
- Submission deadline: **Aug 22, 23:59 UTC+8**
- Demo Day: Aug 24
- Winners announced: Aug 30
