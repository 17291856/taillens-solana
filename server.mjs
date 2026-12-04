import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadConfig } from './src/config.mjs';
import { TtlCache } from './src/utils/cache.mjs';
import { createCoinGeckoClient, UpstreamApiError } from './src/services/coingecko.mjs';
import {
  buildMemoAttestationTx,
  createSolanaClient,
  isValidSolanaAddress,
} from './src/services/solana.mjs';
import {
  analyzeWalletExposure,
  buildForensicReport,
  buildMarketCohortSummary,
} from './src/engine/forensics.mjs';
import { renderForensicCardSvg } from './src/services/mediaCard.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
};

const ACTIONS_CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids',
  'Access-Control-Expose-Headers': 'X-Action-Version, X-Blockchain-Ids',
  'X-Action-Version': '2.1.3',
  'X-Blockchain-Ids': 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
};

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function sendText(res, statusCode, text, contentType = 'text/plain; charset=utf-8', extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': contentType,
    ...extraHeaders,
  });
  res.end(text);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 64 * 1024) {
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      if (!body.trim()) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(res, relativePath) {
  const cleanRel = relativePath.replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC_DIR, cleanRel);
  if (resolved !== PUBLIC_DIR && !resolved.startsWith(PUBLIC_DIR + path.sep)) {
    return sendJson(res, 403, { error: 'Forbidden' });
  }
  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    return sendJson(res, 404, { error: 'Not found' });
  }
  const ext = path.extname(resolved).toLowerCase();
  const content = fs.readFileSync(resolved);
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
  });
  res.end(content);
}

function getBaseUrl(req, config) {
  const host = req.headers.host;
  if (host) {
    const proto = req.headers['x-forwarded-proto'] || 'http';
    return `${proto}://${host}`;
  }
  return config.publicBaseUrl;
}

export function createAppServer({
  config = loadConfig(),
  cache = new TtlCache(),
  coingecko = null,
  solana = null,
} = {}) {
  const cg = coingecko || createCoinGeckoClient(config, cache);
  const sol = solana || createSolanaClient(config, cache);

  async function buildPulseData() {
    const [trendingRes, newRes, solRes] = await Promise.all([
      cg.getTrendingSolanaPools(),
      cg.getNewSolanaPools(),
      cg.getSolBenchmark().catch(() => ({ data: { priceUsd: 0, change24hPct: 0 }, meta: null })),
    ]);

    const cohortSummary = buildMarketCohortSummary(trendingRes.data, newRes.data);
    return {
      solBenchmark: solRes.data,
      trendingPools: trendingRes.data,
      newPools: newRes.data,
      cohortSummary,
      attribution: {
        text: 'Data by CoinGecko API',
        url: 'https://www.coingecko.com/en/api',
      },
      sources: {
        trending: trendingRes.meta,
        newPools: newRes.meta,
        solPrice: solRes.meta,
      },
    };
  }

  async function inspectMint(mint, sellUsd = 10000) {
    const [tokenInfoRes, poolsRes, solanaSecRes, pulseRes] = await Promise.all([
      cg.getSolanaTokenInfo(mint).catch(() => ({ data: null, meta: null })),
      cg.getSolanaTokenPools(mint).catch((err) => ({ data: null, meta: { error: err.message }, error: err })),
      sol.getMintSecurityProfile(mint).catch((err) => ({
        data: { mint, rpcAvailable: false, error: err.message },
        meta: { source: 'Solana Mainnet JSON-RPC', error: err.message },
      })),
      buildPulseData().catch(() => null),
    ]);

    let rawPools = poolsRes.data;
    if (!rawPools && pulseRes) {
      const fromPulse = [...(pulseRes.trendingPools || []), ...(pulseRes.newPools || [])].filter(
        (p) => p.baseToken?.mint === mint,
      );
      if (fromPulse.length > 0) {
        rawPools = fromPulse;
      }
    }
    if (!rawPools && poolsRes.error) {
      throw poolsRes.error;
    }

    const pools = [...(rawPools || [])].sort((a, b) => Number(b.reserveUsd || 0) - Number(a.reserveUsd || 0));
    if (pools.length === 0 && !tokenInfoRes.data) {
      throw new UpstreamApiError(`No live Solana liquidity pools or token metadata found for ${mint}`, {
        status: 404,
      });
    }

    const primaryPool = pools[0];
    let ohlcvRes = { data: [], meta: null };
    let tradesRes = { data: [], meta: null };
    if (primaryPool?.poolAddress) {
      [ohlcvRes, tradesRes] = await Promise.all([
        cg.getPoolOhlcv(primaryPool.poolAddress, 'hour').catch(() => ({ data: [], meta: null })),
        cg.getPoolTrades(primaryPool.poolAddress).catch(() => ({ data: [], meta: null })),
      ]);
    }

    return buildForensicReport({
      mint,
      tokenInfo: tokenInfoRes.data,
      pools,
      ohlcv: ohlcvRes.data,
      trades: tradesRes.data,
      solanaSecurity: solanaSecRes.data,
      cohortSummary: pulseRes?.cohortSummary || { totalTrackedPools: 0, cohorts: [], points: [] },
      customSellUsd: sellUsd,
      sources: {
        tokenInfo: tokenInfoRes.meta,
        pools: poolsRes.meta,
        ohlcv: ohlcvRes.meta,
        trades: tradesRes.meta,
        solanaRpc: solanaSecRes.meta,
      },
    });
  }

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;

    try {
      // Static frontend & embed pages
      if (req.method === 'GET' && pathname === '/') {
        return serveStaticFile(res, 'index.html');
      }
      if (req.method === 'GET' && ['/styles.css', '/app.js', '/embed.html', '/embed.js'].includes(pathname)) {
        return serveStaticFile(res, pathname.slice(1));
      }
      if (req.method === 'GET' && pathname.startsWith('/embed/token/')) {
        const mint = pathname.slice('/embed/token/'.length).trim();
        if (!isValidSolanaAddress(mint)) {
          return sendJson(res, 400, { error: 'Invalid Solana mint address in embed URL' });
        }
        return serveStaticFile(res, 'embed.html');
      }

      // Health
      if (req.method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, {
          ok: true,
          service: 'TailLens',
          version: '1.0.0',
          coingeckoTier: config.tier,
          solanaRpcUrl: config.solanaRpcUrl,
          cacheStats: cache.stats(),
          attribution: 'Data by CoinGecko API',
          timestamp: new Date().toISOString(),
        });
      }

      // Live Market Pulse
      if (req.method === 'GET' && pathname === '/api/market/pulse') {
        const pulse = await buildPulseData();
        return sendJson(res, 200, pulse);
      }

      // Live Solana Pool Search
      if (req.method === 'GET' && pathname === '/api/search') {
        const q = (reqUrl.searchParams.get('q') || '').trim();
        if (q.length < 2) {
          return sendJson(res, 400, { error: 'Query parameter q must be at least 2 characters' });
        }
        const searchRes = await cg.searchSolanaPools(q);
        return sendJson(res, 200, {
          query: q,
          pools: searchRes.data,
          attribution: { text: 'Data by CoinGecko API', url: 'https://www.coingecko.com/en/api' },
          source: searchRes.meta,
        });
      }

      // Token Forensic Autopsy
      if (req.method === 'GET' && pathname.startsWith('/api/inspect/')) {
        const mint = decodeURIComponent(pathname.slice('/api/inspect/'.length)).trim();
        if (!isValidSolanaAddress(mint)) {
          return sendJson(res, 400, { error: 'Invalid Solana token mint address' });
        }
        const sellUsd = Number(reqUrl.searchParams.get('sellUsd') || 10000);
        const report = await inspectMint(mint, sellUsd);
        return sendJson(res, 200, report);
      }

      // Wallet Long-Tail Exit Reality
      if (req.method === 'GET' && pathname.startsWith('/api/wallet/')) {
        const address = decodeURIComponent(pathname.slice('/api/wallet/'.length)).trim();
        if (!isValidSolanaAddress(address)) {
          return sendJson(res, 400, { error: 'Invalid Solana wallet address' });
        }

        const [holdingsRes, solRes] = await Promise.all([
          sol.getWalletSplHoldings(address),
          cg.getSolBenchmark().catch(() => ({ data: { priceUsd: 0 }, meta: null })),
        ]);

        const holdings = holdingsRes.data.tokens || [];
        const mints = holdings.map((t) => t.mint);
        const warnings = [];
        let pricesRes = { data: {}, meta: null };
        try {
          pricesRes = await cg.getTokenPricesBatch(mints);
        } catch (err) {
          warnings.push(
            err?.status === 429
              ? 'CoinGecko public rate limit hit while pricing SPL tokens; retry in ~30s or configure COINGECKO_PRO_API_KEY.'
              : `SPL token price lookup failed: ${err.message}`,
          );
        }

        // Rank holdings by rough paper value (or uiAmount if unpriced) and inspect pool depth sequentially for top 5
        const ranked = [...holdings].sort((a, b) => {
          const valA = Number(pricesRes.data[a.mint] || 0) * a.uiAmount;
          const valB = Number(pricesRes.data[b.mint] || 0) * b.uiAmount;
          return valB - valA || b.uiAmount - a.uiAmount;
        });

        const topToInspect = ranked.slice(0, 5);
        const tokenPoolsMap = new Map();
        for (const h of topToInspect) {
          try {
            const resPool = await cg.getSolanaTokenPools(h.mint);
            tokenPoolsMap.set(h.mint, resPool.data || []);
          } catch (err) {
            if (err?.status === 429) {
              warnings.push('CoinGecko public rate limit hit while checking DEX pool depths; some positions show quote-only estimates.');
              break;
            }
          }
        }

        const exposure = analyzeWalletExposure({
          walletAddress: address,
          solBalance: holdingsRes.data.solBalance,
          solPriceUsd: solRes.data.priceUsd,
          holdings: ranked.slice(0, 25),
          tokenPoolsMap,
          tokenPricesMap: pricesRes.data,
        });

        return sendJson(res, 200, {
          ...exposure,
          totalTokenAccounts: holdings.length,
          warnings,
          sources: {
            solanaRpc: holdingsRes.meta,
            tokenPrices: pricesRes.meta,
            solPrice: solRes.meta,
          },
        });
      }

      // Live SVG Forensic Media Dispatch Card
      if (req.method === 'GET' && pathname.startsWith('/api/card/') && pathname.endsWith('.svg')) {
        const mint = decodeURIComponent(pathname.slice('/api/card/'.length, -'.svg'.length)).trim();
        if (!isValidSolanaAddress(mint)) {
          return sendJson(res, 400, { error: 'Invalid Solana mint address for card' });
        }
        const sellUsd = Number(reqUrl.searchParams.get('sellUsd') || 10000);
        const report = await inspectMint(mint, sellUsd);
        const svg = renderForensicCardSvg(report);
        return sendText(res, 200, svg, 'image/svg+xml; charset=utf-8', {
          'Cache-Control': 'public, max-age=60',
          'Access-Control-Allow-Origin': '*',
        });
      }

      // Solana Actions / Blinks Discovery & Endpoints
      if (req.method === 'OPTIONS' && (pathname === '/actions.json' || pathname.startsWith('/api/actions/'))) {
        res.writeHead(204, ACTIONS_CORS_HEADERS);
        return res.end();
      }

      if (req.method === 'GET' && pathname === '/actions.json') {
        return sendJson(
          res,
          200,
          {
            rules: [
              { pathPattern: '/inspect/**', apiPath: '/api/actions/inspect?mint=**' },
              { pathPattern: '/api/actions/**', apiPath: '/api/actions/**' },
            ],
          },
          ACTIONS_CORS_HEADERS,
        );
      }

      if (pathname === '/api/actions/inspect') {
        const mint = (reqUrl.searchParams.get('mint') || '').trim();
        if (!isValidSolanaAddress(mint)) {
          return sendJson(res, 400, { message: 'Valid Solana token mint query parameter is required.' }, ACTIONS_CORS_HEADERS);
        }

        if (req.method === 'GET') {
          const report = await inspectMint(mint, 10000);
          const baseUrl = getBaseUrl(req, config);
          const tenK = report.exitReality.curve.find((c) => c.paperUsd === 10000) || report.exitReality.selected;
          const mintStatus = report.solanaSecurity?.mintAuthorityRevoked ? 'Revoked' : 'ACTIVE/Unknown';
          const freezeStatus = report.solanaSecurity?.freezeAuthorityRevoked ? 'Revoked' : 'ACTIVE/Unknown';

          return sendJson(
            res,
            200,
            {
              type: 'action',
              icon: `${baseUrl}/api/card/${mint}.svg`,
              title: `TailLens: $${report.symbol} (${report.verdict} ${report.score}/100)`,
              description: `$10k sell exits at $${tenK.realizedUsd.toLocaleString()} (-${tenK.impactPct}% haircut). Mint: ${mintStatus} | Freeze: ${freezeStatus}. Data by CoinGecko API.`,
              label: `Attest $${report.symbol} Forensic Snapshot`,
              links: {
                actions: [
                  {
                    label: `Attest $${report.symbol} (${report.score}/100) On-Chain`,
                    href: `/api/actions/inspect?mint=${encodeURIComponent(mint)}`,
                  },
                ],
              },
            },
            ACTIONS_CORS_HEADERS,
          );
        }

        if (req.method === 'POST') {
          const body = await readJsonBody(req);
          const account = (body?.account || '').trim();
          if (!isValidSolanaAddress(account)) {
            return sendJson(res, 400, { message: 'Invalid Solana account in Blink POST body.' }, ACTIONS_CORS_HEADERS);
          }
          const [report, recentBlockhash] = await Promise.all([
            inspectMint(mint, 10000),
            sol.getLatestBlockhash(),
          ]);
          if (!recentBlockhash) {
            return sendJson(
              res,
              502,
              { message: 'Unable to fetch recent blockhash from Solana RPC.' },
              ACTIONS_CORS_HEADERS,
            );
          }
          const tenK = report.exitReality.curve.find((c) => c.paperUsd === 10000) || report.exitReality.selected;
          const memoText = `TailLens|${report.symbol}|${mint}|score=${report.score}|exit10k=$${tenK.realizedUsd}|impact=${tenK.impactPct}%|${report.generatedAt}|Data by CoinGecko API`;
          const transaction = buildMemoAttestationTx({
            payerPubkey: account,
            memoText,
            recentBlockhash,
          });

          return sendJson(
            res,
            200,
            {
              type: 'transaction',
              transaction,
              message: `Attesting TailLens forensic report for $${report.symbol} (${report.score}/100) via Solana Memo.`,
            },
            ACTIONS_CORS_HEADERS,
          );
        }
      }

      return sendJson(res, 404, { error: 'Route not found' });
    } catch (err) {
      const status = err?.status && Number.isInteger(err.status) ? err.status : 500;
      const headers = pathname.startsWith('/api/actions/') ? ACTIONS_CORS_HEADERS : {};
      return sendJson(
        res,
        status,
        {
          error: err.message || 'Internal server error',
          endpoint: err.endpoint || pathname,
          isTransient: Boolean(err.isTransient),
        },
        headers,
      );
    }
  });

  return server;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const config = loadConfig();
  const server = createAppServer({ config });
  server.listen(config.port, () => {
    console.log(`TailLens server listening on http://localhost:${config.port} (CoinGecko tier: ${config.tier})`);
  });
}
