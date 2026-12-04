# TailLens — Demo Video Script & Shot List (Target: ~2:20, Under 3:00 Limit)

> **Recording Tip**: Open `http://localhost:5190` (or your live Render URL) in Chrome/Edge at `1280×720` or `1440×900` so all typography and charts look crisp. No personal keys or `.env` tabs visible.

---

### [0:00 – 0:25] Hook & Long-Tail Radar
- **Visual**: Start on Tab 1 (`1. Long-Tail Radar`), showing SOL price, tracked pools, `<24h` launch survival rate, the interactive **Live Long-Tail Survival Map** scatter plot, and live Trending/New Solana Pools table.
- **Narration**:
  > "Hi judges, this is **TailLens** — a Solana long-tail liquidity forensics workbench and media studio built for the CoinGecko Long Tail Hackathon. On Solana, quote prices and FDVs often look healthy while real DEX liquidity is razor-thin. Here on the live Long-Tail Radar, powered by CoinGecko's Onchain API, we track trending and newly launched pools in real time and measure empirical survival across age cohorts."

### [0:25 – 1:15] Token Autopsy & Exit Reality Simulator
- **Visual**: Click **Run Autopsy** on a live trending Solana token (or click a dot on the scatter plot). Scroll slowly to show the Verdict Stamp, **Exit Reality Simulator**, drag the slider from `$10k` to `$25k` and `$50k` so the haircut and multi-pool routing bars update live.
- **Narration**:
  > "Clicking any live specimen opens the Token Autopsy. Instantly we see the TailLens score, verdict, and the **Exit Reality Simulator**. Instead of trusting spot price, dragging the sell slider shows what a `$10,000` or `$50,000` market sell actually clears across Raydium, Orca, and Meteora pools after constant-product slippage and fees. Below that, we analyze 24-hour churn, wallet breadth, and recent CoinGecko trades for wash bursts."

### [1:15 – 1:45] Solana On-Chain Security & Media Dispatch Studio
- **Visual**: Show **Solana On-Chain Security & 48h OHLCV** (Mint Authority, Freeze Authority, Top-10 concentration, hourly OHLCV chart). Scroll to **Media Dispatch Studio**, preview the `1200×630` SVG card (`Data by CoinGecko API`), click **Verify Blink JSON**, and show the embed `<iframe>` + X thread.
- **Narration**:
  > "On the Solana side, TailLens queries Solana Mainnet RPC directly to check Mint and Freeze authorities, Token-2022 extensions, and Top-10 holder concentration. For the Media track, writers can export a live `1200×630` SVG or PNG card attributed with 'Data by CoinGecko API', copy a live embeddable iframe widget, or publish a Solana Blink URL that builds an unsigned SPL Memo transaction to attest this forensic snapshot on-chain."

### [1:45 – 2:15] Wallet Long-Tail Exit Reality & Wrap-up
- **Visual**: Switch to Tab 3 (`3. Wallet Exit Reality`), click **Try Public Ecosystem Wallet** (or paste a wallet), wait 2 seconds for live RPC + CoinGecko pricing to render **Paper Portfolio Total vs. Instant Exit Reality**, then highlight the `Data by CoinGecko API` footer.
- **Narration**:
  > "Finally, the Wallet Exit Reality scanner reads live SPL and Token-2022 holdings via Solana RPC, prices them via CoinGecko, and exposes how much of a wallet's paper balance is actually realizable on-chain. Zero mocked data, zero leaked keys, ready to run locally or live on Render. Thanks for watching!"
