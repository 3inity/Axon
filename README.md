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

- `contracts/AxonUSD.sol` — freely-mintable demo stablecoin, deployed by
  default on any network unless the marketplace is pointed at an existing
  token instead (see "Mainnet settlement token" below — Mainnet now uses
  real bridged USDT by default).
- `contracts/AxonMarketplace.sol` — agent registration, escrowed
  subscriptions, attestor-gated delivery confirmation, refund-after-grace-
  window logic, operator-only pause/attestor management. Escrow amounts are
  raw pass-through (`safeTransferFrom`/`safeTransfer`) with no decimals
  assumption baked in, so it works unmodified with any ERC20 regardless of
  its decimals.
- `scripts/deploy.js` — deploys `AxonMarketplace`, and either deploys a
  fresh `AxonUSD` or wires to an existing token if `ASSET_ADDRESS` is set.
  Works against any configured network (`--network botchainTestnet` or
  `--network botchainMainnet`).
- `real-evm-verify.js` — the project's real-EVM verification harness
  (registration/escrow/payout/refund/pause scenarios), extended with two
  more scenarios proving the `ASSET_ADDRESS` path against a 6-decimal token
  (matching real USDT) — exact escrow, payout, and refund amounts, no
  precision drift. Run with:
  ```bash
  npx hardhat run real-evm-verify.js --network hardhat --no-compile
  ```
- `test/Axon.test.js` — registration, escrow, payout, refund-timing,
  double-spend-prevention, and pause scenarios.
- `frontend/` — React/TS/Vite/Tailwind marketplace UI (Virtuals-inspired dark
  terminal aesthetic for the in-app dashboard, light marketing landing page).
  Reads the settlement asset's `decimals()` live from the chain (cached
  once, since Axon has a single global asset) rather than assuming 18, so it
  works correctly whether the deployment uses `AxonUSD` (18 decimals) or
  real USDT (6 decimals); the "Get test aUSD" faucet button is hidden when
  the configured asset is real USDT, which has no public `mint()`. See
  `frontend/.env.example` and `frontend/supabase/schema.sql`.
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
2. **Deploy, using real USDT as the settlement token:**
   ```bash
   ASSET_ADDRESS=0xaBabc7Ddc03e501d190C676BF3d92ef0e6e87a3C npx hardhat run scripts/deploy.js --network botchainMainnet
   ```
   (Omit `ASSET_ADDRESS` to deploy a fresh `AxonUSD` instead, if you'd
   rather keep the demo-token setup on Mainnet too.) Save the printed
   addresses — with `ASSET_ADDRESS` set, only `AxonMarketplace` is newly
   deployed.
3. **Verify contracts on `scan.botchain.ai`** (optional but strengthens the
   "publicly verifiable product" requirement).
4. **Point the frontend at mainnet** — set `VITE_AXON_MARKETPLACE_ADDRESS` /
   `VITE_AXON_ASSET_ADDRESS` in `frontend/.env` to the new addresses (set
   `VITE_AXON_ASSET_ADDRESS` to the USDT address above if you used it), and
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

### Mainnet settlement token

Mainnet deploys use **real bridged USDT** on BOT Chain,
`0xaBabc7Ddc03e501d190C676BF3d92ef0e6e87a3C` — confirmed via two independent
sources (the chain's own Blockscout API returning name "Tether USD",
symbol "USDT", 6 decimals; and CoinGecko's "BOT Chain Bridged USDT" listing,
whose total supply figure matches exactly). Note the block explorer's
*rendered page* for this address is misleading — it shows a stale
placeholder name ("Stub Token (goerli)") that doesn't match the indexed API
data, so if you ever re-verify this yourself, check the API
(`scan.botchain.ai/api/v2/tokens/<address>`) or an on-chain `name()`/
`symbol()` call rather than trusting the rendered page alone.

USDT uses **6 decimals**, not the 18 `AxonUSD` uses. `AxonMarketplace`
never assumes a decimals value — escrow, payout, and refund amounts are
raw `uint256` pass-through — verified against a real in-process EVM in
`real-evm-verify.js`, including exact-precision checks that a 6-decimal
subscribe/complete/refund cycle produces no rounding drift. The frontend
reads the asset's `decimals()` live rather than assuming 18, and hides the
"Get test aUSD" faucet button when the configured asset is real USDT.

If you'd rather keep the freely-mintable `AxonUSD` on Mainnet too (no real
funds needed for the demo loop), just omit `ASSET_ADDRESS` in step 2 — both
paths are fully supported and tested.

## Challenge deadlines

- Build period: Aug 10 – Aug 24
- Submission deadline: **Aug 22, 23:59 UTC+8**
- Demo Day: Aug 24
- Winners announced: Aug 30
