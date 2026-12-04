# TailLens — Solana Long-Tail Liquidity Forensics & Media Dispatch Studio

> **Built for the Superteam × CoinGecko "The Long Tail" Hackathon (Solana) — `Analytics, Data & Media` Track**  
> **Data by CoinGecko API** (<https://www.coingecko.com/en/api>) • Live Solana Mainnet JSON-RPC • Zero Mocked Data

**Live demo:** <https://taillens-solana.onrender.com> • **Source:** <https://github.com/17291856/taillens-solana> • **Demo video:** <https://youtu.be/vOKIjCk33Bw>  
*(Render free tier: the first load after idle may take ~30s to wake up.)*

**TailLens** solves the biggest blind spot in Solana long-tail asset reporting and media: **quote prices lie on thin DEX pools.** A token showing a $1.00 price or $2M FDV can lose 40–80% of its value on a single $10,000 market sell, mask fake wash turnover, or retain active Mint/Freeze authorities.

TailLens transforms live **CoinGecko Onchain / GeckoTerminal** and **Solana Mainnet RPC** telemetry into:
1. **Live Long-Tail Survival Radar**: Tracks real-time Solana trending and newly launched DEX pools, plotting empirical survival rates across `<6h`, `6–24h`, `1–7d`, and `7d+` age cohorts.
2. **Exit Reality Simulator & 4-Pillar Token Autopsy**: Simulates constant-product multi-pool slippage + 0.30% fees across up to 5 Solana pools (`$500` to `$100,000`), scores wash-volume churn & burst cadence, charts 48h live OHLCV candles, and inspects live Solana Mainnet Mint/Freeze authorities and Top-10 holder concentration.
3. **Media Dispatch Studio**: Exports self-contained `1200×630` editorial SVG/PNG cards, live embeddable `<iframe>` widgets (`/embed/token/:mint`), data-cited X threads, and a spec-compliant **Solana Action / Blink** (`/api/actions/inspect`) for on-chain Memo attestation.
4. **Wallet Long-Tail Exit Reality Scanner**: Connects Phantom or scans any public Solana wallet via live `getTokenAccountsByOwner` RPC + CoinGecko batch pricing to expose paper value vs. realistic instant exit USDC.

---

## What Was Built During the Hackathon

This is a brand-new project: the entire codebase (backend, UI, forensics engine, Solana RPC/Actions integration, tests, media cards and demo assets) was built from scratch within the hackathon window (from 1 Dec 2026). No pre-existing code was reused.

---

## How CoinGecko API is Used

All market data in TailLens is fetched live from CoinGecko / GeckoTerminal APIs (proxied by the Node.js backend so API keys never reach the browser):

- **Dual-Tier Automatic Switching**:
  - **Analyst / Pro Mode** (`COINGECKO_PRO_API_KEY` set): Calls `https://pro-api.coingecko.com/api/v3/onchain/...` and `https://pro-api.coingecko.com/api/v3/...` with `x-cg-pro-api-key`.
  - **Zero-Key Public / Demo Mode** (default): Calls `https://api.geckoterminal.com/api/v2/...` and `https://api.coingecko.com/api/v3/...` (optionally with `x-cg-demo-api-key`).
- **Live Endpoints Used**:
  - `GET /networks/solana/trending_pools?include=base_token,quote_token,dex` — Live trending Solana pool discovery & 24h flow telemetry.
  - `GET /networks/solana/new_pools?include=base_token,quote_token,dex` — Freshly launched Solana pools for `<6h` and `6–24h` cohort survival analytics.
  - `GET /search/pools?query=...&network=solana` — Live token & pool search.
  - `GET /networks/solana/tokens/{mint}` & `/tokens/{mint}/pools` — Multi-pool liquidity aggregation across Raydium, Orca, Meteora, PumpSwap, etc.
  - `GET /networks/solana/pools/{pool}/ohlcv/hour?aggregate=1&limit=48` — 48-hour price action & drawdown from period high.
  - `GET /networks/solana/pools/{pool}/trades` — Recent trade tape used for repeated-clip and rapid-burst wash detection.
  - `GET /simple/networks/solana/token_price/{addresses}` — Batch SPL token pricing for the Wallet Exit Reality scanner.
  - `GET /simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true` — Live SOL benchmark pricing.
- **Strict Attribution**: Every UI view, live `<iframe>` embed, exported SVG/PNG media card, and X thread displays **`Data by CoinGecko API`** linked to `https://www.coingecko.com/en/api`.

---

## How Solana is Used

TailLens integrates directly with **Solana Mainnet** (without relying on mocked stubs):

1. **Live On-Chain Mint Security Inspection (`src/services/solana.mjs`)**:
   - Queries `getAccountInfo` (`encoding: "jsonParsed"`), `getTokenSupply`, and `getTokenLargestAccounts` against Solana Mainnet JSON-RPC.
   - Identifies **SPL Token** vs **Token-2022**, verifies whether `mintAuthority` and `freezeAuthority` are revoked, flags risky Token-2022 extensions (`permanentDelegate`, `transferHook`, `transferFeeConfig`, `nonTransferable`), and calculates Top-10 holder concentration.
2. **Live Wallet SPL + Token-2022 Scanner**:
   - Queries `getBalance` and `getTokenAccountsByOwner` for both `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA` and `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`, plus native `window.solana` (Phantom) wallet connection in the browser.
3. **Solana Actions / Blinks (`/actions.json` & `/api/actions/inspect`)**:
   - Exposes standard Solana Actions CORS headers (`X-Action-Version: 2.1.3`, `X-Blockchain-Ids: solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`).
   - `GET /api/actions/inspect?mint=...` returns a live Action card with dynamic `/api/card/:mint.svg` preview and Exit Reality summary.
   - `POST /api/actions/inspect?mint=...` constructs a real unsigned legacy Solana wire transaction calling `MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr` with live `getLatestBlockhash` so users can attest a TailLens forensic snapshot on-chain.

---

## Setup & Running Locally

Requires **Node.js >= 20** (tested on Node `v24.21.0`). Zero external npm dependencies are required.

```bash
# 1. Clone and enter project
git clone <your-repo-url>
cd coingecko-longtail

# 2. Optional: configure CoinGecko Analyst Pro key or custom Solana RPC
cp .env.example .env

# 3. Start the server
npm start
# Opens http://localhost:5190
```

### Environment Variables (`.env.example`)

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Server port (default `5190`; Render injects automatically) |
| `COINGECKO_PRO_API_KEY` | No | Optional CoinGecko Analyst/Pro API key (auto-upgrades to `pro-api.coingecko.com`) |
| `COINGECKO_DEMO_API_KEY` | No | Optional CoinGecko Demo API key |
| `SOLANA_RPC_URL` | No | Solana Mainnet JSON-RPC URL (default `https://api.mainnet-beta.solana.com`) |
| `PUBLIC_BASE_URL` | No | Public URL used in Blink icon URLs and `<iframe>` embed snippets |

### Automated Verification

```bash
# Run deterministic unit & HTTP contract tests (uses isolated test fixtures only)
npm test

# Run end-to-end live smoke verification against CoinGecko & Solana Mainnet RPC
npm run smoke
```

---

## Architecture & API Endpoints

- `GET /` — TailLens Workbench (Long-Tail Radar, Token Autopsy & Media Studio, Wallet Exit Reality)
- `GET /embed/token/:mint` — Lightweight embeddable live media card (`<iframe>` target)
- `GET /api/health` — Service health, active CoinGecko tier, and cache stats
- `GET /api/market/pulse` — Live Solana trending/new pools + age cohort survival analytics
- `GET /api/search?q=...` — Live Solana pool search
- `GET /api/inspect/:mint?sellUsd=10000` — Full 4-pillar forensic report + Exit Reality curve
- `GET /api/wallet/:address` — Live wallet SPL holdings vs. instant DEX exit value
- `GET /api/card/:mint.svg` — Dynamic `1200×630` editorial SVG Forensic Dispatch Card
- `GET /actions.json` & `GET/POST /api/actions/inspect?mint=...` — Solana Actions / Blinks endpoints

---

## Screenshots

*(Captured from the live server with live CoinGecko / Solana data.)*

### 1. Long-Tail Radar — Live Survival Map & Solana Pool Feed
![Long-Tail Radar](docs/screenshots/01-radar.png)

### 2. Token Autopsy — Exit Reality Simulator, Wash Pulse & Solana On-Chain Security
![Token Autopsy](docs/screenshots/02-autopsy.png)

### 3. Media Dispatch Studio — Live Embeddable Forensic Card (`<iframe>` widget)
![Media Embed Card](docs/screenshots/03-media-embed.png)

### 4. Wallet Exit Reality — Paper Value vs. Realistic Instant Exit
![Wallet Exit Reality](docs/screenshots/04-wallet-exit.png)
