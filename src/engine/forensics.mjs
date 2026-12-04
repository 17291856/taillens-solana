/**
 * Deterministic forensic & media analytics engine for Solana long-tail tokens.
 * Pure functions — zero network I/O, zero fabricated data.
 */

const EXIT_TIERS_USD = [500, 1000, 5000, 10000, 25000, 50000, 100000];
const DEX_FEE_RATE = 0.003;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function round(val, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function formatUsdCompact(n) {
  if (!Number.isFinite(n)) return '$0';
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  return `$${n.toFixed(2)}`;
}

/**
 * Simulates realistic instant market-sell proceeds across one or multiple Solana DEX pools
 * using constant-product side-depth impact + 0.30% DEX fee.
 */
function simulateTradeAmount(sortedPools, sellUsd) {
  if (sellUsd <= 0) {
    return {
      paperUsd: 0,
      realizedUsd: 0,
      haircutUsd: 0,
      impactPct: 0,
      routingSplit: [],
    };
  }
  const activePools = sortedPools.filter((p) => Number(p.reserveUsd) > 0);
  if (activePools.length === 0) {
    return {
      paperUsd: round(sellUsd, 2),
      realizedUsd: 0,
      haircutUsd: round(sellUsd, 2),
      impactPct: 100,
      routingSplit: [],
    };
  }

  const topPools = activePools.slice(0, 5);
  const totalDepth = topPools.reduce((acc, p) => acc + p.reserveUsd, 0);

  // Allocate proportionally to pool reserve depth to minimize marginal slippage across pools
  let totalRealized = 0;
  const routingSplit = [];
  for (const pool of topPools) {
    const share = totalDepth > 0 ? pool.reserveUsd / totalDepth : 0;
    const chunkUsd = sellUsd * share;
    if (chunkUsd <= 0.01) continue;
    const poolSideUsd = Math.max(pool.reserveUsd * 0.5, 1);
    const slippageFraction = chunkUsd / (poolSideUsd + chunkUsd);
    const effectiveLoss = Math.min(0.995, slippageFraction + DEX_FEE_RATE * (1 - slippageFraction));
    const realized = chunkUsd * (1 - effectiveLoss);
    totalRealized += realized;
    routingSplit.push({
      poolAddress: pool.poolAddress,
      dex: pool.dex,
      name: pool.name,
      reserveUsd: round(pool.reserveUsd, 2),
      sharePct: round(share * 100, 1),
      allocatedUsd: round(chunkUsd, 2),
      realizedUsd: round(realized, 2),
      impactPct: round(effectiveLoss * 100, 2),
    });
  }

  const realizedUsd = round(totalRealized, 2);
  const haircutUsd = round(Math.max(0, sellUsd - realizedUsd), 2);
  const impactPct = round(clamp(((sellUsd - realizedUsd) / sellUsd) * 100, 0, 100), 2);

  return {
    paperUsd: round(sellUsd, 2),
    realizedUsd,
    haircutUsd,
    impactPct,
    routingSplit,
  };
}

export function simulateExitReality(pools = [], customSellUsd = 10000) {
  const validPools = [...pools]
    .filter((p) => p && Number(p.reserveUsd) >= 0)
    .sort((a, b) => Number(b.reserveUsd) - Number(a.reserveUsd));

  const totalReserveUsd = validPools.reduce((acc, p) => acc + Number(p.reserveUsd || 0), 0);

  // Herfindahl concentration across pools (0 = very fragmented across many equal pools, 100 = single pool)
  let hhi = 0;
  if (totalReserveUsd > 0) {
    for (const p of validPools) {
      const share = Number(p.reserveUsd || 0) / totalReserveUsd;
      hhi += share * share;
    }
  }
  const fragmentationIndex = validPools.length <= 1 ? 0 : round((1 - hhi) * 100, 1);

  // Aggregate by DEX
  const byDex = new Map();
  for (const p of validPools) {
    const dex = p.dex || 'Solana DEX';
    byDex.set(dex, (byDex.get(dex) || 0) + Number(p.reserveUsd || 0));
  }
  const dexBreakdown = [...byDex.entries()]
    .map(([dex, reserveUsd]) => ({
      dex,
      reserveUsd: round(reserveUsd, 2),
      sharePct: totalReserveUsd > 0 ? round((reserveUsd / totalReserveUsd) * 100, 1) : 0,
    }))
    .sort((a, b) => b.reserveUsd - a.reserveUsd);

  const curve = EXIT_TIERS_USD.map((amount) => simulateTradeAmount(validPools, amount));
  const safeCustom = clamp(Number(customSellUsd) || 10000, 100, 1_000_000);
  const selected = simulateTradeAmount(validPools, safeCustom);

  return {
    totalReserveUsd: round(totalReserveUsd, 2),
    poolCount: validPools.length,
    fragmentationIndex,
    dexBreakdown,
    curve,
    selected,
  };
}

export function analyzeWashPulse(primaryPool, trades = []) {
  const reserveUsd = Math.max(Number(primaryPool?.reserveUsd || 0), 0);
  const vol24h = Math.max(Number(primaryPool?.volumeUsd?.h24 || 0), 0);
  const churnRatio = reserveUsd > 0 ? round(vol24h / reserveUsd, 2) : 0;

  const h24 = primaryPool?.transactions?.h24 || {};
  const buys24h = Number(h24.buys || 0);
  const sells24h = Number(h24.sells || 0);
  const buyers24h = Number(h24.buyers || 0);
  const sellers24h = Number(h24.sellers || 0);
  const totalTx24h = buys24h + sells24h;
  const uniqueActors24h = buyers24h + sellers24h;
  const traderBreadth = totalTx24h > 0 && uniqueActors24h > 0
    ? round(clamp(uniqueActors24h / totalTx24h, 0, 1), 2)
    : null;

  const buyRatioPct = totalTx24h > 0 ? round((buys24h / totalTx24h) * 100, 1) : 50;

  // Analyze recent trade tape from CoinGecko /trades endpoint
  const validTrades = trades.filter((t) => Number(t.volumeUsd) > 0);
  const sizeBuckets = new Map();
  for (const t of validTrades) {
    // Group trade sizes into ~3% buckets to detect bot ping-pong identical clips
    const bucket = Math.round(Math.log10(Math.max(t.volumeUsd, 1)) * 70);
    sizeBuckets.set(bucket, (sizeBuckets.get(bucket) || 0) + 1);
  }
  const maxRepeatedBucket = Math.max(0, ...sizeBuckets.values());
  const repeatedSizeRatioPct = validTrades.length > 0
    ? round((maxRepeatedBucket / validTrades.length) * 100, 1)
    : 0;

  // Burst cadence: trades within 3 seconds of previous trade
  let burstCount = 0;
  const timestamps = validTrades
    .map((t) => (t.blockTimestamp ? Date.parse(t.blockTimestamp) : NaN))
    .filter((ms) => Number.isFinite(ms))
    .sort((a, b) => a - b);
  for (let i = 1; i < timestamps.length; i += 1) {
    if (timestamps[i] - timestamps[i - 1] <= 3000) burstCount += 1;
  }

  let penalty = 0;
  const signals = [];

  if (reserveUsd === 0) {
    penalty += 60;
    signals.push('Primary pool has near-zero recorded USD reserve.');
  } else if (churnRatio > 18) {
    penalty += 34;
    signals.push(`Extreme 24h volume/liquidity churn (${churnRatio}x) suggests automated wash cycling.`);
  } else if (churnRatio > 8) {
    penalty += 18;
    signals.push(`Elevated 24h turnover (${churnRatio}x reserve); verify organic demand.`);
  } else if (churnRatio >= 0.4) {
    signals.push(`Balanced 24h turnover (${churnRatio}x reserve).`);
  } else {
    penalty += 12;
    signals.push(`Thin 24h turnover (${churnRatio}x reserve) — slow exit discovery.`);
  }

  if (traderBreadth !== null) {
    if (traderBreadth < 0.25 && totalTx24h >= 40) {
      penalty += 26;
      signals.push(`Low wallet breadth (${Math.round(traderBreadth * 100)}% unique traders per tx) points to repeat wallets.`);
    } else if (traderBreadth < 0.45 && totalTx24h >= 40) {
      penalty += 10;
      signals.push(`Moderate wallet breadth (${Math.round(traderBreadth * 100)}% unique actors per tx).`);
    } else {
      signals.push(`Healthy wallet breadth (${Math.round(traderBreadth * 100)}% unique actors per tx).`);
    }
  }

  if (validTrades.length >= 10 && repeatedSizeRatioPct >= 30) {
    penalty += 16;
    signals.push(`Recent tape shows ${repeatedSizeRatioPct}% clustered identical-size clips.`);
  }

  if (validTrades.length >= 10 && burstCount >= Math.floor(validTrades.length * 0.45)) {
    penalty += 12;
    signals.push(`${burstCount} rapid-fire <=3s trade bursts in recent tape.`);
  }

  if (totalTx24h >= 30 && (buyRatioPct >= 88 || buyRatioPct <= 12)) {
    penalty += 14;
    signals.push(`One-sided 24h orderflow (${buyRatioPct}% buys vs ${round(100 - buyRatioPct, 1)}% sells).`);
  }

  const organicScore = Math.round(clamp(100 - penalty, 5, 98));
  const washRiskLevel =
    organicScore >= 75 ? 'Low' : organicScore >= 55 ? 'Moderate' : organicScore >= 35 ? 'Elevated' : 'High';

  return {
    organicScore,
    washRiskLevel,
    churnRatio,
    traderBreadth,
    totalTx24h,
    buys24h,
    sells24h,
    buyRatioPct,
    recentTradeCount: validTrades.length,
    repeatedSizeRatioPct,
    burstCount,
    signals,
  };
}

export function buildMarketCohortSummary(trendingPools = [], newPools = [], nowMs = Date.now()) {
  const byAddr = new Map();
  for (const p of [...trendingPools, ...newPools]) {
    if (!p?.poolAddress) continue;
    const prev = byAddr.get(p.poolAddress);
    if (!prev || Number(p.reserveUsd) > Number(prev.reserveUsd)) {
      byAddr.set(p.poolAddress, p);
    }
  }
  const uniquePools = [...byAddr.values()];

  const buckets = [
    { id: '<6h', label: '< 6 hours', minH: 0, maxH: 6, pools: [] },
    { id: '6-24h', label: '6 – 24 hours', minH: 6, maxH: 24, pools: [] },
    { id: '1-7d', label: '1 – 7 days', minH: 24, maxH: 168, pools: [] },
    { id: '7d+', label: '7+ days', minH: 168, maxH: Infinity, pools: [] },
  ];

  const points = [];
  for (const p of uniquePools) {
    const createdMs = p.poolCreatedAt ? Date.parse(p.poolCreatedAt) : NaN;
    const ageHours = Number.isFinite(createdMs) ? Math.max(0.05, (nowMs - createdMs) / 3_600_000) : null;
    const bucket =
      ageHours === null
        ? buckets[3]
        : buckets.find((b) => ageHours >= b.minH && ageHours < b.maxH) || buckets[3];
    bucket.pools.push(p);

    const healthy = Number(p.reserveUsd) >= 50_000 && Number(p.volumeUsd?.h24 || 0) >= 10_000;
    points.push({
      poolAddress: p.poolAddress,
      mint: p.baseToken?.mint || '',
      symbol: p.baseToken?.symbol || 'TOKEN',
      dex: p.dex,
      ageHours: ageHours === null ? 240 : round(ageHours, 1),
      reserveUsd: round(Number(p.reserveUsd || 0), 2),
      volume24hUsd: round(Number(p.volumeUsd?.h24 || 0), 2),
      healthy,
    });
  }

  const cohorts = buckets.map((b) => {
    const reserves = b.pools.map((p) => Number(p.reserveUsd || 0));
    const volumes = b.pools.map((p) => Number(p.volumeUsd?.h24 || 0));
    const survivors = b.pools.filter(
      (p) => Number(p.reserveUsd || 0) >= 50_000 && Number(p.volumeUsd?.h24 || 0) >= 10_000,
    ).length;
    return {
      id: b.id,
      label: b.label,
      count: b.pools.length,
      medianReserveUsd: round(median(reserves), 2),
      medianVol24hUsd: round(median(volumes), 2),
      survivalRatePct: b.pools.length > 0 ? round((survivors / b.pools.length) * 100, 1) : 0,
    };
  });

  return {
    totalTrackedPools: uniquePools.length,
    cohorts,
    points,
    survivalDefinition: 'Reserve >= $50,000 USD and 24h Volume >= $10,000 USD',
  };
}

export function computeCohortBenchmark(primaryPool, cohortSummary, ohlcv = [], nowMs = Date.now()) {
  const targetReserve = Number(primaryPool?.reserveUsd || 0);
  const targetVol = Number(primaryPool?.volumeUsd?.h24 || 0);
  const createdMs = primaryPool?.poolCreatedAt ? Date.parse(primaryPool.poolCreatedAt) : NaN;
  const ageHours = Number.isFinite(createdMs) ? Math.max(0.05, (nowMs - createdMs) / 3_600_000) : null;

  const points = cohortSummary?.points || [];
  const reservePercentile =
    points.length > 0
      ? round((points.filter((pt) => pt.reserveUsd <= targetReserve).length / points.length) * 100, 0)
      : 50;
  const volumePercentile =
    points.length > 0
      ? round((points.filter((pt) => pt.volume24hUsd <= targetVol).length / points.length) * 100, 0)
      : 50;

  let periodHigh = 0;
  let periodLow = Infinity;
  let latestClose = 0;
  for (const candle of ohlcv) {
    if (candle.high > periodHigh) periodHigh = candle.high;
    if (candle.low > 0 && candle.low < periodLow) periodLow = candle.low;
    latestClose = candle.close || latestClose;
  }
  const drawdownFromPeriodHighPct =
    periodHigh > 0 && latestClose > 0
      ? round(clamp(((periodHigh - latestClose) / periodHigh) * 100, 0, 100), 1)
      : null;

  const cohortScoreRaw =
    reservePercentile * 0.55 +
    volumePercentile * 0.25 +
    (ageHours === null ? 15 : ageHours >= 168 ? 20 : ageHours >= 24 ? 14 : ageHours >= 6 ? 8 : 4);

  return {
    ageHours: ageHours === null ? null : round(ageHours, 1),
    reservePercentile,
    volumePercentile,
    periodHigh: periodHigh || null,
    periodLow: Number.isFinite(periodLow) ? periodLow : null,
    drawdownFromPeriodHighPct,
    cohortSurvivalScore: Math.round(clamp(cohortScoreRaw, 8, 98)),
  };
}

export function scoreOnchainSafety(solanaSecurity) {
  if (!solanaSecurity || !solanaSecurity.rpcAvailable) {
    return {
      onchainSafetyScore: 50,
      flags: ['Solana RPC metadata unavailable during query; verify authorities manually.'],
    };
  }
  let score = 100;
  const flags = [];

  if (solanaSecurity.mintAuthorityRevoked === false) {
    score -= 38;
    flags.push('Mint Authority is ACTIVE — deployer can mint additional supply.');
  } else if (solanaSecurity.mintAuthorityRevoked === true) {
    flags.push('Mint Authority revoked (fixed supply).');
  }

  if (solanaSecurity.freezeAuthorityRevoked === false) {
    score -= 32;
    flags.push('Freeze Authority is ACTIVE — holder accounts can be frozen.');
  } else if (solanaSecurity.freezeAuthorityRevoked === true) {
    flags.push('Freeze Authority revoked.');
  }

  if (Array.isArray(solanaSecurity.riskyExtensions) && solanaSecurity.riskyExtensions.length > 0) {
    score -= 20;
    flags.push(`Token-2022 risky extensions detected: ${solanaSecurity.riskyExtensions.join(', ')}.`);
  }

  const top10 = solanaSecurity.top10ConcentrationPct;
  if (typeof top10 === 'number') {
    if (top10 >= 70) {
      score -= 22;
      flags.push(`High Top-10 concentration (${top10}% of total supply).`);
    } else if (top10 >= 40) {
      score -= 10;
      flags.push(`Moderate Top-10 concentration (${top10}% of total supply).`);
    } else {
      flags.push(`Distributed Top-10 ownership (${top10}% of total supply).`);
    }
  }

  return {
    onchainSafetyScore: Math.round(clamp(score, 5, 100)),
    flags,
  };
}

export function buildForensicReport({
  mint,
  tokenInfo,
  pools = [],
  ohlcv = [],
  trades = [],
  solanaSecurity,
  cohortSummary,
  customSellUsd = 10000,
  sources = {},
  nowMs = Date.now(),
}) {
  const sortedPools = [...pools].sort((a, b) => Number(b.reserveUsd || 0) - Number(a.reserveUsd || 0));
  const primaryPool = sortedPools[0] || null;
  const exitReality = simulateExitReality(sortedPools, customSellUsd);
  const washPulse = analyzeWashPulse(primaryPool, trades);
  const cohort = computeCohortBenchmark(primaryPool, cohortSummary, ohlcv, nowMs);
  const safety = scoreOnchainSafety(solanaSecurity);

  // Exit depth score based on $10k exit impact and total reserve
  const tenK = exitReality.curve.find((c) => c.paperUsd === 10000) || exitReality.selected;
  const exitDepthScore = Math.round(
    clamp(
      (100 - tenK.impactPct * 1.65) * 0.75 +
        Math.min(25, Math.log10(Math.max(exitReality.totalReserveUsd, 100)) * 4.5),
      4,
      99,
    ),
  );

  const score = Math.round(
    exitDepthScore * 0.35 +
      washPulse.organicScore * 0.25 +
      safety.onchainSafetyScore * 0.25 +
      cohort.cohortSurvivalScore * 0.15,
  );

  let verdict = 'Healthy Long-Tail';
  let verdictTone = 'emerald';
  if (solanaSecurity?.mintAuthorityRevoked === false || solanaSecurity?.freezeAuthorityRevoked === false) {
    verdict = 'High Risk: Active Authority';
    verdictTone = 'crimson';
  } else if (score >= 78 && exitReality.totalReserveUsd >= 250_000) {
    verdict = 'Battle-Tested';
    verdictTone = 'emerald';
  } else if (score >= 64) {
    verdict = 'Healthy Long-Tail';
    verdictTone = 'emerald';
  } else if (washPulse.washRiskLevel === 'High') {
    verdict = 'Wash-Heavy';
    verdictTone = 'amber';
  } else if (tenK.impactPct >= 25 || exitReality.totalReserveUsd < 25_000) {
    verdict = 'Fragile Launch';
    verdictTone = 'crimson';
  } else {
    verdict = 'Thin Ice';
    verdictTone = 'amber';
  }

  const symbol = tokenInfo?.symbol && tokenInfo.symbol !== 'UNKNOWN'
    ? tokenInfo.symbol
    : primaryPool?.baseToken?.symbol || 'TOKEN';
  const name = tokenInfo?.name && tokenInfo.name !== 'Unknown Token'
    ? tokenInfo.name
    : primaryPool?.baseToken?.name || symbol;
  const priceUsd = Number(tokenInfo?.priceUsd || primaryPool?.baseToken?.priceUsd || 0);
  const fdvUsd = Number(tokenInfo?.fdvUsd || primaryPool?.fdvUsd || 0);
  const vol24hUsd = Number(tokenInfo?.volume24hUsd || primaryPool?.volumeUsd?.h24 || 0);
  const generatedAt = new Date(nowMs).toISOString();

  const findings = [
    `Selling ${formatUsdCompact(exitReality.selected.paperUsd)} clears an estimated ${formatUsdCompact(exitReality.selected.realizedUsd)} (${exitReality.selected.impactPct}% slippage+fee haircut across ${Math.min(5, Math.max(1, exitReality.poolCount))} pool(s)).`,
    `Combined tracked Solana DEX reserve is ${formatUsdCompact(exitReality.totalReserveUsd)} across ${exitReality.poolCount} pool(s) (Fragmentation Index: ${exitReality.fragmentationIndex}/100).`,
    ...washPulse.signals.slice(0, 2),
    ...safety.flags.slice(0, 2),
  ];

  const markdownBrief = [
    `### TailLens Forensic Dispatch: ${symbol} (${name})`,
    `- **Verdict**: ${verdict} (${score}/100)`,
    `- **Mint**: \`${mint}\``,
    `- **Exit Reality (${formatUsdCompact(exitReality.selected.paperUsd)} sell)**: ${formatUsdCompact(exitReality.selected.realizedUsd)} realized (${exitReality.selected.impactPct}% haircut)`,
    `- **Solana Security**: Mint ${solanaSecurity?.mintAuthorityRevoked ? 'Revoked' : solanaSecurity?.mintAuthorityRevoked === false ? 'ACTIVE' : 'Unknown'} | Freeze ${solanaSecurity?.freezeAuthorityRevoked ? 'Revoked' : solanaSecurity?.freezeAuthorityRevoked === false ? 'ACTIVE' : 'Unknown'} | Top-10: ${solanaSecurity?.top10ConcentrationPct ?? 'N/A'}%`,
    `- **Organic Pulse**: ${washPulse.organicScore}/100 (${washPulse.washRiskLevel} wash risk, ${washPulse.churnRatio}x 24h turnover)`,
    `- **Timestamp**: ${generatedAt}`,
    `- _Data by CoinGecko API & Solana Mainnet RPC_`,
  ].join('\n');

  const xThread = [
    `1/ TailLens Forensic Check on $${symbol} (Solana)\nVerdict: ${verdict} (${score}/100)\n\nA ${formatUsdCompact(tenK.paperUsd)} market sell actually exits at ~${formatUsdCompact(tenK.realizedUsd)} (${tenK.impactPct}% impact) across ${exitReality.poolCount} DEX pools.\n\nData by CoinGecko API`,
    `2/ Wash & Volume Pulse:\n- 24h Volume: ${formatUsdCompact(vol24hUsd)} vs ${formatUsdCompact(exitReality.totalReserveUsd)} Reserve (${washPulse.churnRatio}x turnover)\n- Organic Score: ${washPulse.organicScore}/100 (${washPulse.washRiskLevel} wash risk)\n- 24h Flow: ${washPulse.buys24h} buys / ${washPulse.sells24h} sells`,
    `3/ Solana On-Chain Security:\n- Program: ${solanaSecurity?.tokenProgram || 'Unknown'}\n- Mint Authority: ${solanaSecurity?.mintAuthorityRevoked ? 'Revoked' : solanaSecurity?.mintAuthorityRevoked === false ? 'ACTIVE' : 'N/A'}\n- Freeze Authority: ${solanaSecurity?.freezeAuthorityRevoked ? 'Revoked' : solanaSecurity?.freezeAuthorityRevoked === false ? 'ACTIVE' : 'N/A'}\n- Top-10 Concentration: ${solanaSecurity?.top10ConcentrationPct ?? 'N/A'}%`,
  ];

  return {
    mint,
    symbol,
    name,
    imageUrl: tokenInfo?.imageUrl || primaryPool?.baseToken?.imageUrl || null,
    priceUsd,
    fdvUsd,
    vol24hUsd,
    generatedAt,
    score,
    verdict,
    verdictTone,
    pillars: {
      exitDepthScore,
      organicPulseScore: washPulse.organicScore,
      cohortSurvivalScore: cohort.cohortSurvivalScore,
      onchainSafetyScore: safety.onchainSafetyScore,
    },
    primaryPool,
    pools: sortedPools.slice(0, 8),
    exitReality,
    washPulse,
    cohort,
    solanaSecurity,
    ohlcv: ohlcv.slice(-48),
    recentTrades: trades.slice(0, 15),
    findings,
    mediaBrief: {
      markdown: markdownBrief,
      xThread,
    },
    attribution: {
      text: 'Data by CoinGecko API',
      url: 'https://www.coingecko.com/en/api',
    },
    sources,
  };
}

export function analyzeWalletExposure({
  walletAddress,
  solBalance = 0,
  solPriceUsd = 0,
  holdings = [],
  tokenPoolsMap = new Map(),
  tokenPricesMap = {},
}) {
  const solPaperUsd = round(solBalance * solPriceUsd, 2);
  let paperTotalUsd = solPaperUsd;
  let instantExitUsd = solPaperUsd;
  let longTailPaperUsd = 0;

  const positions = [];
  for (const h of holdings) {
    const pools = tokenPoolsMap.get(h.mint) || [];
    const primaryPool = [...pools].sort((a, b) => Number(b.reserveUsd || 0) - Number(a.reserveUsd || 0))[0];
    const priceUsd = Number(tokenPricesMap[h.mint] || primaryPool?.baseToken?.priceUsd || 0);
    const paperUsd = round(h.uiAmount * priceUsd, 2);
    const symbol = primaryPool?.baseToken?.symbol || h.mint.slice(0, 6);

    let realizedUsd = paperUsd;
    let impactPct = 0;
    let status = 'Liquid';

    if (paperUsd > 0) {
      if (pools.length === 0) {
        realizedUsd = 0;
        impactPct = 100;
        status = 'No Active Pool';
      } else {
        const sim = simulateTradeAmount(
          [...pools].sort((a, b) => Number(b.reserveUsd || 0) - Number(a.reserveUsd || 0)),
          paperUsd,
        );
        realizedUsd = sim.realizedUsd;
        impactPct = sim.impactPct;
        if (impactPct >= 35) status = 'Trapped / Illiquid';
        else if (impactPct >= 10) status = 'Thin Exit';
      }
      paperTotalUsd += paperUsd;
      instantExitUsd += realizedUsd;
      if (pools.reduce((acc, p) => acc + Number(p.reserveUsd || 0), 0) < 250_000) {
        longTailPaperUsd += paperUsd;
      }
    } else {
      status = 'Unpriced';
    }

    positions.push({
      mint: h.mint,
      symbol,
      program: h.program,
      uiAmount: round(h.uiAmount, 4),
      priceUsd,
      paperUsd,
      realizedUsd: round(realizedUsd, 2),
      haircutUsd: round(Math.max(0, paperUsd - realizedUsd), 2),
      impactPct,
      totalReserveUsd: round(pools.reduce((acc, p) => acc + Number(p.reserveUsd || 0), 0), 2),
      status,
    });
  }

  positions.sort((a, b) => b.paperUsd - a.paperUsd);

  const totalHaircutUsd = round(Math.max(0, paperTotalUsd - instantExitUsd), 2);
  const overallHaircutPct = paperTotalUsd > 0 ? round((totalHaircutUsd / paperTotalUsd) * 100, 2) : 0;
  const longTailExposurePct = paperTotalUsd > 0 ? round((longTailPaperUsd / paperTotalUsd) * 100, 1) : 0;

  return {
    walletAddress,
    solBalance: round(solBalance, 4),
    solPriceUsd: round(solPriceUsd, 2),
    solPaperUsd,
    paperTotalUsd: round(paperTotalUsd, 2),
    instantExitUsd: round(instantExitUsd, 2),
    totalHaircutUsd,
    overallHaircutPct,
    longTailExposurePct,
    illiquidCount: positions.filter((p) => p.status === 'Trapped / Illiquid' || p.status === 'No Active Pool').length,
    positions,
    attribution: {
      text: 'Data by CoinGecko API',
      url: 'https://www.coingecko.com/en/api',
    },
  };
}
