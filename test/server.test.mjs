import test from 'node:test';
import assert from 'node:assert/strict';

import { createAppServer } from '../server.mjs';
import { TtlCache } from '../src/utils/cache.mjs';
import {
  HEALTHY_POOLS,
  SAFE_SOLANA_SECURITY,
  SAMPLE_BLOCKHASH,
  SAMPLE_MINT,
  SAMPLE_OHLCV,
  SAMPLE_WALLET,
} from './fixtures.mjs';

function makeStubDeps() {
  const coingecko = {
    getTrendingSolanaPools: async () => ({ data: HEALTHY_POOLS, meta: { source: 'test' } }),
    getNewSolanaPools: async () => ({ data: [], meta: { source: 'test' } }),
    searchSolanaPools: async () => ({ data: HEALTHY_POOLS, meta: { source: 'test' } }),
    getSolanaTokenInfo: async (mint) => ({
      data: { mint, symbol: 'TAIL', name: 'TailToken', priceUsd: 1.25, fdvUsd: 12_500_000, volume24hUsd: 750_000 },
      meta: { source: 'test' },
    }),
    getSolanaTokenPools: async () => ({ data: HEALTHY_POOLS, meta: { source: 'test' } }),
    getPoolOhlcv: async () => ({ data: SAMPLE_OHLCV, meta: { source: 'test' } }),
    getPoolTrades: async () => ({ data: [], meta: { source: 'test' } }),
    getTokenPricesBatch: async () => ({ data: { [SAMPLE_MINT]: '1.25' }, meta: { source: 'test' } }),
    getSolBenchmark: async () => ({ data: { priceUsd: 180, change24hPct: 4.2 }, meta: { source: 'test' } }),
  };

  const solana = {
    getMintSecurityProfile: async () => ({ data: SAFE_SOLANA_SECURITY, meta: { source: 'test-rpc' } }),
    getWalletSplHoldings: async (addr) => ({
      data: {
        walletAddress: addr,
        solBalance: 1.5,
        tokens: [{ mint: SAMPLE_MINT, uiAmount: 100, decimals: 6, program: 'SPL Token' }],
      },
      meta: { source: 'test-rpc' },
    }),
    getLatestBlockhash: async () => SAMPLE_BLOCKHASH,
  };

  return {
    config: {
      port: 0,
      tier: 'public-geckoterminal',
      solanaRpcUrl: 'https://api.mainnet-beta.solana.com',
      publicBaseUrl: 'http://localhost:5190',
    },
    cache: new TtlCache(),
    coingecko,
    solana,
  };
}

test('HTTP server routes, validation, SVG card, and Solana Actions Blinks work end-to-end', async () => {
  const server = createAppServer(makeStubDeps());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.attribution, 'Data by CoinGecko API');

    const badMintRes = await fetch(`${base}/api/inspect/invalid-mint`);
    assert.equal(badMintRes.status, 400);

    const inspectRes = await fetch(`${base}/api/inspect/${SAMPLE_MINT}?sellUsd=10000`);
    assert.equal(inspectRes.status, 200);
    const report = await inspectRes.json();
    assert.equal(report.symbol, 'TAIL');
    assert.equal(report.attribution.text, 'Data by CoinGecko API');

    const svgRes = await fetch(`${base}/api/card/${SAMPLE_MINT}.svg`);
    assert.equal(svgRes.status, 200);
    assert.ok(svgRes.headers.get('content-type').includes('image/svg+xml'));
    const svgBody = await svgRes.text();
    assert.ok(svgBody.includes('Data by CoinGecko API'));

    const actionsDiscovery = await fetch(`${base}/actions.json`);
    assert.equal(actionsDiscovery.status, 200);
    assert.equal(actionsDiscovery.headers.get('access-control-allow-origin'), '*');
    assert.equal(actionsDiscovery.headers.get('x-action-version'), '2.1.3');

    const blinkGet = await fetch(`${base}/api/actions/inspect?mint=${SAMPLE_MINT}`);
    assert.equal(blinkGet.status, 200);
    const blinkPayload = await blinkGet.json();
    assert.equal(blinkPayload.type, 'action');
    assert.ok(blinkPayload.icon.endsWith(`/api/card/${SAMPLE_MINT}.svg`));

    const blinkPost = await fetch(`${base}/api/actions/inspect?mint=${SAMPLE_MINT}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account: SAMPLE_WALLET }),
    });
    assert.equal(blinkPost.status, 200);
    const txPayload = await blinkPost.json();
    assert.equal(txPayload.type, 'transaction');
    assert.ok(typeof txPayload.transaction === 'string' && txPayload.transaction.length > 80);

    const walletRes = await fetch(`${base}/api/wallet/${SAMPLE_WALLET}`);
    assert.equal(walletRes.status, 200);
    const walletData = await walletRes.json();
    assert.equal(walletData.solBalance, 1.5);
    assert.equal(walletData.positions.length, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
