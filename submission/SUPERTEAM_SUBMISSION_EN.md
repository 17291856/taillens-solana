# Superteam Earn Submission Copy — TailLens (Analytics, Data & Media Track)

## Project Name
TailLens — Solana Long-Tail Liquidity Forensics & Media Dispatch Studio

## Track
Long Tail: Analytics, Data & Media with CoinGecko Data

## One-Line Pitch
Quote prices lie on thin Solana DEX pools. TailLens turns live CoinGecko Onchain & Solana Mainnet RPC data into real exit-slippage forensics, wash-volume detection, and embeddable media cards + Solana Blinks.

## Project Description
Long-tail Solana tokens frequently advertise flattering FDVs and 24-hour volume spikes while hiding thin DEX reserves, wash-traded bursts, or active Mint/Freeze authorities. Analysts, traders, and crypto media writers lack a fast, transparent forensic workbench that quantifies **what happens when you actually try to sell**.

**TailLens** solves this in 10 seconds across three integrated workbenches:

1. **Live Long-Tail Survival Radar**: Pulls live trending and newly launched Solana pools from the CoinGecko/GeckoTerminal Onchain API, grouping pools into empirical age cohorts (`<6h`, `6–24h`, `1–7d`, `7d+`) and plotting an interactive Survival Map (`Reserve >= $50k` & `24h Vol >= $10k`).
2. **Token Autopsy & Exit Reality Simulator**:
   - **Multi-Pool Exit Reality**: Simulates instant market sells from `$500` to `$100,000` across up to 5 real Solana DEX pools (Raydium, Orca, Meteora, PumpSwap) using constant-product depth math + 0.30% pool fees, showing exact USD haircut and optimal multi-pool routing.
   - **Wash-Volume & Trade Pulse**: Evaluates 24h volume-to-reserve churn, unique trader breadth (`buyers+sellers / txs`), repeated identical clip sizes, and rapid <=3s burst trades from live CoinGecko `/trades` data.
   - **48h OHLCV & Cohort Percentile**: Charts live hourly closes and computes reserve/volume percentiles and drawdown from period high.
   - **Solana Mainnet On-Chain Security**: Queries live Solana RPC (`getAccountInfo`, `getTokenSupply`, `getTokenLargestAccounts`) to verify SPL vs. Token-2022, Mint Authority, Freeze Authority, risky Token-2022 extensions, and Top-10 holder concentration.
3. **Media Dispatch Studio & Solana Blinks**: Generates live `1200×630` SVG/PNG editorial cards, embeddable `<iframe>` newsletter widgets (`/embed/token/:mint`), data-cited X threads, and a spec-compliant **Solana Action / Blink** (`/api/actions/inspect`) that constructs an unsigned SPL Memo transaction so anyone can attest a forensic snapshot on-chain.
4. **Wallet Long-Tail Exit Reality Scanner**: Connects Phantom or scans any Solana address via `getTokenAccountsByOwner` + CoinGecko batch prices to show total paper portfolio value vs. realistic instant exit USDC.

Every single screen, embed, and exported card uses **100% live data** (zero mocked numbers) and visibly displays **Data by CoinGecko API**.

## How CoinGecko API is Used
- Automatic dual-tier support for CoinGecko Analyst/Pro (`pro-api.coingecko.com/api/v3/onchain`) and public GeckoTerminal (`api.geckoterminal.com/api/v2`) + CoinGecko Market API.
- Uses `/networks/solana/trending_pools`, `/networks/solana/new_pools`, `/search/pools`, `/networks/solana/tokens/{mint}`, `/tokens/{mint}/pools`, `/pools/{pool}/ohlcv/hour`, `/pools/{pool}/trades`, `/simple/networks/solana/token_price/{addresses}`, and `/simple/price?ids=solana`.

## How Solana is Used
- Live Solana Mainnet JSON-RPC inspection of Mint/Freeze authorities, Token-2022 extensions, Top-10 holder concentration, and full wallet SPL + Token-2022 balances.
- Browser Phantom wallet connection + native **Solana Actions / Blinks** (`/actions.json`, `GET/POST /api/actions/inspect`) building valid unsigned SPL Memo attestation transactions with live blockhashes.


## Links
- Live demo: https://taillens-solana.onrender.com
- GitHub: https://github.com/17291856/taillens-solana
- Demo video: (add public YouTube / Loom link here)
