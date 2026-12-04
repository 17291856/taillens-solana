import test from 'node:test';
import assert from 'node:assert/strict';

import {
  analyzeWalletExposure,
  analyzeWashPulse,
  buildForensicReport,
  buildMarketCohortSummary,
  simulateExitReality,
} from '../src/engine/forensics.mjs';
import { renderForensicCardSvg } from '../src/services/mediaCard.mjs';
import {
  HEALTHY_POOLS,
  REPEATED_BOT_TRADES,
  RISKY_SOLANA_SECURITY,
  SAFE_SOLANA_SECURITY,
  SAMPLE_MINT,
  SAMPLE_OHLCV,
  SAMPLE_WALLET,
  WASH_HEAVY_POOL,
} from './fixtures.mjs';

test('simulateExitReality computes slippage curve and multi-pool split accurately', () => {
  const res = simulateExitReality(HEALTHY_POOLS, 10000);
  assert.equal(res.poolCount, 2);
  assert.equal(res.totalReserveUsd, 600000);
  assert.ok(res.fragmentationIndex > 0, 'multiple pools should have positive fragmentation index');
  assert.equal(res.selected.paperUsd, 10000);
  assert.ok(res.selected.realizedUsd < 10000 && res.selected.realizedUsd > 9000);
  assert.equal(res.selected.routingSplit.length, 2);
  assert.equal(res.curve.length, 7);

  // Empty pools should yield 100% haircut
  const empty = simulateExitReality([], 5000);
  assert.equal(empty.selected.realizedUsd, 0);
  assert.equal(empty.selected.impactPct, 100);
});

test('analyzeWashPulse flags high-churn low-breadth bot tape', () => {
  const organic = analyzeWashPulse(HEALTHY_POOLS[0], []);
  assert.equal(organic.washRiskLevel, 'Low');
  assert.ok(organic.organicScore >= 75);

  const wash = analyzeWashPulse(WASH_HEAVY_POOL, REPEATED_BOT_TRADES);
  assert.equal(wash.washRiskLevel, 'High');
  assert.ok(wash.organicScore < 35);
  assert.ok(wash.signals.length >= 3);
});

test('buildForensicReport enforces active authority risk verdict & CoinGecko attribution', () => {
  const cohortSummary = buildMarketCohortSummary(HEALTHY_POOLS, [WASH_HEAVY_POOL]);
  assert.equal(cohortSummary.totalTrackedPools, 3);

  const safeReport = buildForensicReport({
    mint: SAMPLE_MINT,
    tokenInfo: { symbol: 'TAIL', name: 'TailToken', priceUsd: 1.25, fdvUsd: 12_500_000, volume24hUsd: 750_000 },
    pools: HEALTHY_POOLS,
    ohlcv: SAMPLE_OHLCV,
    trades: [],
    solanaSecurity: SAFE_SOLANA_SECURITY,
    cohortSummary,
  });

  assert.equal(safeReport.verdict, 'Battle-Tested');
  assert.equal(safeReport.attribution.text, 'Data by CoinGecko API');
  assert.ok(safeReport.mediaBrief.xThread[0].includes('Data by CoinGecko API'));

  const riskyReport = buildForensicReport({
    mint: SAMPLE_MINT,
    tokenInfo: { symbol: '<script>RUG</script>', name: 'Bad & Token', priceUsd: 0.01 },
    pools: [WASH_HEAVY_POOL],
    ohlcv: SAMPLE_OHLCV,
    trades: REPEATED_BOT_TRADES,
    solanaSecurity: RISKY_SOLANA_SECURITY,
    cohortSummary,
  });

  assert.equal(riskyReport.verdict, 'High Risk: Active Authority');
  assert.equal(riskyReport.verdictTone, 'crimson');

  // Verify SVG escapes untrusted XML characters and carries Data by CoinGecko API
  const svg = renderForensicCardSvg(riskyReport);
  assert.ok(svg.includes('Data by CoinGecko API'));
  assert.ok(!svg.includes('<script>'));
  assert.ok(svg.includes('&lt;script&gt;RUG'));
});

test('analyzeWalletExposure separates paper balance from illiquid exit reality', () => {
  const tokenPoolsMap = new Map([[SAMPLE_MINT, [WASH_HEAVY_POOL]]]);
  const res = analyzeWalletExposure({
    walletAddress: SAMPLE_WALLET,
    solBalance: 2,
    solPriceUsd: 150,
    holdings: [
      { mint: SAMPLE_MINT, uiAmount: 2_000_000, program: 'SPL Token' }, // $20,000 paper into $12k pool!
      { mint: 'NoPoolMint1111111111111111111111111111111111', uiAmount: 500, program: 'Token-2022' },
    ],
    tokenPoolsMap,
    tokenPricesMap: {
      [SAMPLE_MINT]: 0.01,
      NoPoolMint1111111111111111111111111111111111: 4, // $2,000 paper with 0 pools
    },
  });

  assert.equal(res.solPaperUsd, 300);
  assert.equal(res.paperTotalUsd, 22300);
  assert.ok(res.instantExitUsd < 7000, 'illiquid exit must sharply haircut paper value');
  assert.equal(res.illiquidCount, 2);
});
