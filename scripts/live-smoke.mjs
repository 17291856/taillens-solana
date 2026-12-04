import assert from 'node:assert/strict';
import { createAppServer } from '../server.mjs';
import { loadConfig } from '../src/config.mjs';

async function main() {
  const config = loadConfig();
  const server = createAppServer({ config });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const health = await (await fetch(`${base}/api/health`)).json();
    assert.equal(health.ok, true);
    console.log('[1/6] /api/health OK — tier:', health.coingeckoTier);

    const pulseRes = await fetch(`${base}/api/market/pulse`);
    assert.equal(pulseRes.status, 200, `Pulse failed: ${pulseRes.status}`);
    const pulse = await pulseRes.json();
    assert.ok(pulse.trendingPools.length > 0, 'Expected >=1 trending Solana pool');
    assert.ok(pulse.newPools.length > 0, 'Expected >=1 new Solana pool');
    console.log(
      `[2/6] /api/market/pulse OK — SOL=$${pulse.solBenchmark?.priceUsd}, trending=${pulse.trendingPools.length}, new=${pulse.newPools.length}, tracked=${pulse.cohortSummary.totalTrackedPools}`,
    );

    const candidate = pulse.trendingPools.find((p) => p.baseToken?.mint && p.baseToken.mint.length >= 32);
    assert.ok(candidate, 'Expected a trending pool with valid baseToken mint');
    const mint = candidate.baseToken.mint;

    const inspectRes = await fetch(`${base}/api/inspect/${encodeURIComponent(mint)}?sellUsd=10000`);
    assert.equal(inspectRes.status, 200, `Inspect failed: ${inspectRes.status}`);
    const report = await inspectRes.json();
    assert.equal(report.attribution.text, 'Data by CoinGecko API');
    const tenK = report.exitReality.curve.find((c) => c.paperUsd === 10000);
    console.log(
      `[3/6] /api/inspect/${mint} OK — $${report.symbol} score=${report.score}/100 verdict="${report.verdict}" $10k_exit=$${tenK?.realizedUsd} (-${tenK?.impactPct}%) MintRevoked=${report.solanaSecurity?.mintAuthorityRevoked} FreezeRevoked=${report.solanaSecurity?.freezeAuthorityRevoked}`,
    );

    const svgRes = await fetch(`${base}/api/card/${encodeURIComponent(mint)}.svg`);
    assert.equal(svgRes.status, 200);
    const svg = await svgRes.text();
    assert.ok(svg.includes('Data by CoinGecko API'));
    console.log(`[4/6] /api/card/${mint}.svg OK — ${svg.length} bytes, attribution verified`);

    const actionsJson = await (await fetch(`${base}/actions.json`)).json();
    assert.ok(Array.isArray(actionsJson.rules));
    const blinkRes = await fetch(`${base}/api/actions/inspect?mint=${encodeURIComponent(mint)}`);
    assert.equal(blinkRes.status, 200);
    const blink = await blinkRes.json();
    assert.equal(blink.type, 'action');
    console.log(`[5/6] Solana Actions / Blink OK — "${blink.title}"`);

    const traderAddr =
      report.recentTrades?.find((t) => t.fromAddress && t.fromAddress.length >= 32)?.fromAddress ||
      'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg';
    const walletRes = await fetch(`${base}/api/wallet/${encodeURIComponent(traderAddr)}`);
    assert.equal(walletRes.status, 200, `Wallet scan failed: ${walletRes.status}`);
    const w = await walletRes.json();
    console.log(
      `[6/6] /api/wallet/${traderAddr} OK — SOL=${w.solBalance}, tokens=${w.totalTokenAccounts}, paper=$${w.paperTotalUsd}, instantExit=$${w.instantExitUsd}`,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error('LIVE SMOKE FAILED:', err);
  process.exit(1);
});
