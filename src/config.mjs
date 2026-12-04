import fs from 'node:fs';
import path from 'node:path';

/**
 * Minimal .env loader that populates process.env keys only when not already set.
 */
export function loadDotEnv(envPath = path.resolve(process.cwd(), '.env')) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

export function loadConfig(env = process.env, { loadFile = true } = {}) {
  if (loadFile && env === process.env) {
    loadDotEnv();
  }
  const port = Number(env.PORT || 5190) || 5190;
  const proApiKey = (env.COINGECKO_PRO_API_KEY || '').trim();
  const demoApiKey = (env.COINGECKO_DEMO_API_KEY || '').trim();
  const tier = proApiKey ? 'analyst-pro' : demoApiKey ? 'demo' : 'public-geckoterminal';
  const solanaRpcUrl = (env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com').trim();
  const publicBaseUrl = (env.PUBLIC_BASE_URL || `http://localhost:${port}`).trim().replace(/\/+$/, '');

  return {
    port,
    proApiKey,
    demoApiKey,
    tier,
    solanaRpcUrl,
    publicBaseUrl,
  };
}
