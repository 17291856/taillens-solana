/**
 * Dual-tier live CoinGecko + GeckoTerminal Solana API client.
 * Supports free public GeckoTerminal + CoinGecko Demo API, and auto-upgrades
 * to CoinGecko Analyst/Pro API when COINGECKO_PRO_API_KEY is configured.
 */

export class UpstreamApiError extends Error {
  constructor(message, { status = 502, endpoint = '', isTransient = false } = {}) {
    super(message);
    this.name = 'UpstreamApiError';
    this.status = status;
    this.endpoint = endpoint;
    this.isTransient = isTransient;
  }
}

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function stripNetworkPrefix(id) {
  if (!id || typeof id !== 'string') return '';
  const idx = id.indexOf('_');
  return idx > -1 ? id.slice(idx + 1) : id;
}

function indexIncluded(included = []) {
  const map = new Map();
  for (const item of included) {
    if (item && item.type && item.id) {
      map.set(`${item.type}:${item.id}`, item);
    }
  }
  return map;
}

function resolveRef(includedMap, rel) {
  const ref = rel?.data;
  if (!ref || !ref.type || !ref.id) return null;
  return includedMap.get(`${ref.type}:${ref.id}`) || { id: ref.id, type: ref.type, attributes: {} };
}

export function normalizePool(poolItem, includedMap = new Map()) {
  const attr = poolItem?.attributes || {};
  const rels = poolItem?.relationships || {};

  const baseTokenObj = resolveRef(includedMap, rels.base_token);
  const quoteTokenObj = resolveRef(includedMap, rels.quote_token);
  const dexObj = resolveRef(includedMap, rels.dex);

  const baseAttr = baseTokenObj?.attributes || {};
  const quoteAttr = quoteTokenObj?.attributes || {};
  const dexAttr = dexObj?.attributes || {};

  const poolName = attr.name || '';
  const [nameBase, nameQuote] = poolName.split('/').map((s) => s.trim());

  const tx24 = attr.transactions?.h24 || {};
  const tx1 = attr.transactions?.h1 || {};

  return {
    poolAddress: attr.address || stripNetworkPrefix(poolItem?.id || ''),
    name: poolName || `${baseAttr.symbol || 'TOKEN'} / ${quoteAttr.symbol || 'SOL'}`,
    dex: dexAttr.name || stripNetworkPrefix(rels.dex?.data?.id || 'Solana DEX'),
    poolCreatedAt: attr.pool_created_at || null,
    baseToken: {
      mint: baseAttr.address || stripNetworkPrefix(rels.base_token?.data?.id || ''),
      symbol: baseAttr.symbol || nameBase || 'UNKNOWN',
      name: baseAttr.name || baseAttr.symbol || nameBase || 'Unknown Token',
      imageUrl: baseAttr.image_url || null,
      priceUsd: num(attr.base_token_price_usd, 0),
    },
    quoteToken: {
      mint: quoteAttr.address || stripNetworkPrefix(rels.quote_token?.data?.id || ''),
      symbol: quoteAttr.symbol || nameQuote || 'SOL',
      priceUsd: num(attr.quote_token_price_usd, 0),
    },
    reserveUsd: num(attr.reserve_in_usd, 0),
    fdvUsd: num(attr.fdv_usd, 0),
    marketCapUsd: num(attr.market_cap_usd, 0),
    priceChangePct: {
      m5: num(attr.price_change_percentage?.m5, 0),
      h1: num(attr.price_change_percentage?.h1, 0),
      h6: num(attr.price_change_percentage?.h6, 0),
      h24: num(attr.price_change_percentage?.h24, 0),
    },
    volumeUsd: {
      m5: num(attr.volume_usd?.m5, 0),
      h1: num(attr.volume_usd?.h1, 0),
      h6: num(attr.volume_usd?.h6, 0),
      h24: num(attr.volume_usd?.h24, 0),
    },
    transactions: {
      h1: {
        buys: num(tx1.buys, 0),
        sells: num(tx1.sells, 0),
        buyers: num(tx1.buyers, 0),
        sellers: num(tx1.sellers, 0),
      },
      h24: {
        buys: num(tx24.buys, 0),
        sells: num(tx24.sells, 0),
        buyers: num(tx24.buyers, 0),
        sellers: num(tx24.sellers, 0),
      },
    },
  };
}

export function normalizePoolsResponse(json) {
  const includedMap = indexIncluded(json?.included || []);
  const rows = Array.isArray(json?.data) ? json.data : json?.data ? [json.data] : [];
  return rows.map((item) => normalizePool(item, includedMap));
}

export function normalizeTokenInfo(json) {
  const item = json?.data || {};
  const attr = item.attributes || {};
  return {
    mint: attr.address || stripNetworkPrefix(item.id || ''),
    name: attr.name || 'Unknown Token',
    symbol: attr.symbol || 'UNKNOWN',
    decimals: Number.isFinite(Number(attr.decimals)) ? Number(attr.decimals) : null,
    imageUrl: attr.image_url || null,
    coingeckoCoinId: attr.coingecko_coin_id || null,
    priceUsd: num(attr.price_usd, 0),
    fdvUsd: num(attr.fdv_usd, 0),
    marketCapUsd: num(attr.market_cap_usd, 0),
    totalReserveUsd: num(attr.total_reserve_in_usd, 0),
    volume24hUsd: num(attr.volume_usd?.h24, 0),
    totalSupply: attr.total_supply || null,
  };
}

export function normalizeOhlcv(json) {
  const list = json?.data?.attributes?.ohlcv_list || [];
  return list
    .map((row) => ({
      timestamp: num(row[0], 0),
      open: num(row[1], 0),
      high: num(row[2], 0),
      low: num(row[3], 0),
      close: num(row[4], 0),
      volumeUsd: num(row[5], 0),
    }))
    .filter((c) => c.timestamp > 0)
    .sort((a, b) => a.timestamp - b.timestamp);
}

export function normalizeTrades(json) {
  const rows = Array.isArray(json?.data) ? json.data : [];
  return rows.map((item) => {
    const attr = item?.attributes || {};
    return {
      txHash: attr.tx_hash || '',
      kind: attr.kind || 'unknown',
      volumeUsd: num(attr.volume_in_usd, 0),
      priceUsd: num(attr.price_from_in_usd || attr.price_to_in_usd, 0),
      blockTimestamp: attr.block_timestamp || null,
      fromAddress: attr.tx_from_address || '',
    };
  });
}

export function createCoinGeckoClient(config, cache, fetchImpl = fetch) {
  const isPro = Boolean(config.proApiKey);
  const onchainBase = isPro
    ? 'https://pro-api.coingecko.com/api/v3/onchain'
    : 'https://api.geckoterminal.com/api/v2';
  const marketBase = isPro
    ? 'https://pro-api.coingecko.com/api/v3'
    : 'https://api.coingecko.com/api/v3';

  async function fetchJson(url, headers = {}, attempt = 0) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetchImpl(url, {
        headers: {
          Accept: isPro ? 'application/json' : 'application/json;version=20230302',
          'User-Agent': 'TailLens-Solana-Hackathon/1.0',
          ...headers,
        },
        signal: controller.signal,
      });
      if (res.status === 429 && attempt < 1) {
        const retryAfterSec = Number(res.headers.get('retry-after') || 0);
        const waitMs = Math.min(2500, Math.max(800, retryAfterSec * 1000));
        await new Promise((r) => setTimeout(r, waitMs));
        return fetchJson(url, headers, attempt + 1);
      }
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new UpstreamApiError(
          `CoinGecko/GeckoTerminal API returned ${res.status} for ${url}: ${text.slice(0, 180)}`,
          {
            status: res.status,
            endpoint: url,
            isTransient: res.status === 429 || res.status >= 500,
          },
        );
      }
      return await res.json();
    } catch (err) {
      if (err instanceof UpstreamApiError) throw err;
      throw new UpstreamApiError(`CoinGecko/GeckoTerminal request failed: ${err.message}`, {
        status: 502,
        endpoint: url,
        isTransient: true,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  function onchainHeaders() {
    return isPro ? { 'x-cg-pro-api-key': config.proApiKey } : {};
  }

  function marketHeaders() {
    if (isPro) return { 'x-cg-pro-api-key': config.proApiKey };
    if (config.demoApiKey) return { 'x-cg-demo-api-key': config.demoApiKey };
    return {};
  }

  async function getOnchain(pathAndQuery, ttlMs, transform) {
    const url = `${onchainBase}${pathAndQuery}`;
    const result = await cache.getOrFetch(`cg:onchain:${url}`, ttlMs, async () => {
      const raw = await fetchJson(url, onchainHeaders());
      return transform(raw);
    });
    return {
      data: result.value,
      meta: {
        source: isPro ? 'CoinGecko Pro Onchain API' : 'CoinGecko / GeckoTerminal Onchain API',
        tier: config.tier,
        endpoint: pathAndQuery,
        fetchedAt: result.fetchedAt,
        cached: result.cached,
        stale: result.stale,
      },
    };
  }

  return {
    getTrendingSolanaPools() {
      return getOnchain(
        '/networks/solana/trending_pools?include=base_token,quote_token,dex',
        45_000,
        normalizePoolsResponse,
      );
    },

    getNewSolanaPools() {
      return getOnchain(
        '/networks/solana/new_pools?include=base_token,quote_token,dex',
        45_000,
        normalizePoolsResponse,
      );
    },

    searchSolanaPools(query) {
      const q = encodeURIComponent(query.trim());
      return getOnchain(
        `/search/pools?query=${q}&network=solana&include=base_token,quote_token,dex`,
        30_000,
        normalizePoolsResponse,
      );
    },

    getSolanaTokenInfo(mint) {
      return getOnchain(`/networks/solana/tokens/${encodeURIComponent(mint)}`, 60_000, normalizeTokenInfo);
    },

    getSolanaTokenPools(mint) {
      return getOnchain(
        `/networks/solana/tokens/${encodeURIComponent(mint)}/pools?include=base_token,quote_token,dex`,
        30_000,
        normalizePoolsResponse,
      );
    },

    getPoolOhlcv(poolAddress, timeframe = 'hour') {
      const safeTf = ['minute', 'hour', 'day'].includes(timeframe) ? timeframe : 'hour';
      return getOnchain(
        `/networks/solana/pools/${encodeURIComponent(poolAddress)}/ohlcv/${safeTf}?aggregate=1&limit=48`,
        120_000,
        normalizeOhlcv,
      );
    },

    getPoolTrades(poolAddress) {
      return getOnchain(
        `/networks/solana/pools/${encodeURIComponent(poolAddress)}/trades`,
        30_000,
        normalizeTrades,
      );
    },

    async getTokenPricesBatch(mints) {
      const unique = [...new Set(mints.filter(Boolean))];
      if (unique.length === 0) {
        return { data: {}, meta: { source: 'CoinGecko Onchain API', tier: config.tier, fetchedAt: new Date().toISOString() } };
      }
      const merged = {};
      let lastMeta = null;
      for (let i = 0; i < unique.length; i += 30) {
        const slice = unique.slice(i, i + 30);
        const res = await getOnchain(
          `/simple/networks/solana/token_price/${slice.join(',')}`,
          45_000,
          (json) => json?.data?.attributes?.token_prices || {},
        );
        Object.assign(merged, res.data);
        lastMeta = res.meta;
      }
      return { data: merged, meta: lastMeta };
    },

    async getSolBenchmark() {
      const pathAndQuery = '/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true';
      const url = `${marketBase}${pathAndQuery}`;
      const result = await cache.getOrFetch(`cg:market:${url}`, 60_000, async () => {
        const raw = await fetchJson(url, marketHeaders());
        return {
          priceUsd: num(raw?.solana?.usd, 0),
          change24hPct: num(raw?.solana?.usd_24h_change, 0),
        };
      });
      return {
        data: result.value,
        meta: {
          source: isPro ? 'CoinGecko Pro API' : 'CoinGecko API',
          tier: config.tier,
          endpoint: pathAndQuery,
          fetchedAt: result.fetchedAt,
          cached: result.cached,
          stale: result.stale,
        },
      };
    },
  };
}
