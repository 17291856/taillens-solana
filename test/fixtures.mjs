// Test fixtures strictly confined to test/ (zero mock data in production src/)

export const SAMPLE_MINT = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';
export const SAMPLE_WALLET = 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg';
export const SAMPLE_BLOCKHASH = '11111111111111111111111111111111';

export const HEALTHY_POOLS = [
  {
    poolAddress: 'PoolRaydiumHealthy11111111111111111111111111',
    name: 'TAIL / SOL',
    dex: 'Raydium',
    poolCreatedAt: new Date(Date.now() - 10 * 24 * 3600_000).toISOString(),
    baseToken: { mint: SAMPLE_MINT, symbol: 'TAIL', name: 'TailToken', priceUsd: 1.25, imageUrl: null },
    quoteToken: { mint: 'So11111111111111111111111111111111111111112', symbol: 'SOL', priceUsd: 180 },
    reserveUsd: 420_000,
    fdvUsd: 12_500_000,
    marketCapUsd: 10_000_000,
    priceChangePct: { m5: 0.2, h1: 1.1, h6: 3.4, h24: 8.5 },
    volumeUsd: { m5: 1200, h1: 18_000, h6: 90_000, h24: 540_000 },
    transactions: {
      h1: { buys: 42, sells: 31, buyers: 35, sellers: 25 },
      h24: { buys: 780, sells: 640, buyers: 520, sellers: 430 },
    },
  },
  {
    poolAddress: 'PoolOrcaSecondary111111111111111111111111111',
    name: 'TAIL / USDC',
    dex: 'Orca',
    poolCreatedAt: new Date(Date.now() - 8 * 24 * 3600_000).toISOString(),
    baseToken: { mint: SAMPLE_MINT, symbol: 'TAIL', name: 'TailToken', priceUsd: 1.25, imageUrl: null },
    quoteToken: { mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', symbol: 'USDC', priceUsd: 1 },
    reserveUsd: 180_000,
    fdvUsd: 12_500_000,
    marketCapUsd: 10_000_000,
    priceChangePct: { m5: 0.1, h1: 0.9, h6: 3.0, h24: 8.1 },
    volumeUsd: { m5: 400, h1: 6000, h6: 30_000, h24: 210_000 },
    transactions: {
      h1: { buys: 15, sells: 11, buyers: 14, sellers: 10 },
      h24: { buys: 260, sells: 210, buyers: 200, sellers: 170 },
    },
  },
];

export const WASH_HEAVY_POOL = {
  poolAddress: 'PoolWashHeavy11111111111111111111111111111111',
  name: 'WASH / SOL',
  dex: 'PumpSwap',
  poolCreatedAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
  baseToken: { mint: SAMPLE_MINT, symbol: 'WASH', name: 'WashCoin', priceUsd: 0.01, imageUrl: null },
  quoteToken: { mint: 'So11111111111111111111111111111111111111112', symbol: 'SOL', priceUsd: 180 },
  reserveUsd: 12_000,
  fdvUsd: 900_000,
  marketCapUsd: 900_000,
  priceChangePct: { m5: 0, h1: 12, h6: 40, h24: 180 },
  volumeUsd: { m5: 9000, h1: 45_000, h6: 180_000, h24: 360_000 }, // 30x churn
  transactions: {
    h1: { buys: 95, sells: 5, buyers: 4, sellers: 3 },
    h24: { buys: 1900, sells: 100, buyers: 25, sellers: 15 }, // very low wallet breadth + one-sided
  },
};

export const REPEATED_BOT_TRADES = Array.from({ length: 12 }, (_, idx) => ({
  txHash: `sig${idx}`,
  kind: idx % 2 === 0 ? 'buy' : 'sell',
  volumeUsd: 250.0,
  priceUsd: 0.01,
  blockTimestamp: new Date(1_765_000_000_000 + idx * 1000).toISOString(),
  fromAddress: SAMPLE_WALLET,
}));

export const SAMPLE_OHLCV = Array.from({ length: 12 }, (_, idx) => ({
  timestamp: 1_765_000_000 + idx * 3600,
  open: 1.0 + idx * 0.02,
  high: 1.1 + idx * 0.02,
  low: 0.95 + idx * 0.02,
  close: 1.05 + idx * 0.02,
  volumeUsd: 10_000 + idx * 500,
}));

export const SAFE_SOLANA_SECURITY = {
  mint: SAMPLE_MINT,
  rpcAvailable: true,
  tokenProgram: 'SPL Token',
  decimals: 6,
  totalSupplyUi: 1_000_000,
  mintAuthority: null,
  mintAuthorityRevoked: true,
  freezeAuthority: null,
  freezeAuthorityRevoked: true,
  extensions: [],
  riskyExtensions: [],
  top10ConcentrationPct: 18.4,
  topHolders: [],
};

export const RISKY_SOLANA_SECURITY = {
  ...SAFE_SOLANA_SECURITY,
  mintAuthority: SAMPLE_WALLET,
  mintAuthorityRevoked: false,
  freezeAuthority: SAMPLE_WALLET,
  freezeAuthorityRevoked: false,
  riskyExtensions: ['permanentDelegate'],
  top10ConcentrationPct: 84.2,
};
