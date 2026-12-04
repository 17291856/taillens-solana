import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createAppServer } from '../server.mjs';
import { loadConfig } from '../src/config.mjs';

const execFileAsync = promisify(execFile);

const CHROME_PATHS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

function findBrowser() {
  for (const p of CHROME_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function capture(browser, url, outPath, width = 1440, height = 1000) {
  await execFileAsync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    `--window-size=${width},${height}`,
    '--virtual-time-budget=9000',
    `--screenshot=${outPath}`,
    url,
  ]);
}

async function main() {
  const browser = findBrowser();
  if (!browser) {
    console.log('No local Chrome/Edge found; skipping screenshot capture.');
    return;
  }
  const outDir = path.resolve(process.cwd(), 'docs', 'screenshots');
  fs.mkdirSync(outDir, { recursive: true });

  const config = loadConfig();
  const server = createAppServer({ config });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const pulse = await (await fetch(`${base}/api/market/pulse`)).json();
    const mint =
      pulse.trendingPools?.find((p) => p.baseToken?.mint && p.baseToken.mint.length >= 32)?.baseToken?.mint ||
      'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';

    // Warm server caches before headless screenshots so renders are instant
    await fetch(`${base}/api/inspect/${encodeURIComponent(mint)}?sellUsd=10000`);

    await capture(browser, `${base}/`, path.join(outDir, '01-radar.png'), 1440, 1020);
    await capture(browser, `${base}/?mint=${encodeURIComponent(mint)}`, path.join(outDir, '02-autopsy.png'), 1440, 1250);
    await capture(browser, `${base}/embed/token/${encodeURIComponent(mint)}`, path.join(outDir, '03-media-embed.png'), 560, 360);

    // Public GeckoTerminal allows ~30 calls/min: let the quota recover, then warm the wallet cache once.
    const waitMs = Number(process.env.WALLET_COOLDOWN_MS ?? 65000);
    console.log(`Cooling down ${waitMs / 1000}s before the wallet capture to avoid 429...`);
    await new Promise((r) => setTimeout(r, waitMs));
    const warm = await (await fetch(`${base}/api/wallet/vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg`)).json();
    console.log('Wallet warnings:', warm.warnings?.length ? warm.warnings : 'none');
    await capture(
      browser,
      `${base}/?wallet=vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg`,
      path.join(outDir, '04-wallet-exit.png'),
      1440,
      960,
    );

    console.log('Screenshots saved to', outDir);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error('Screenshot capture failed:', err);
  process.exit(1);
});
