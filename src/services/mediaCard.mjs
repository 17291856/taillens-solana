/**
 * Generates a self-contained 1200x630 editorial SVG Media Dispatch Card
 * for newsletters, X threads, and Solana Blinks.
 */

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtUsd(n) {
  const num = Number(n || 0);
  if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `$${(num / 1_000).toFixed(1)}k`;
  if (num >= 1) return `$${num.toFixed(2)}`;
  if (num > 0) return `$${num.toFixed(6)}`;
  return '$0.00';
}

function toneColors(tone) {
  if (tone === 'emerald') return { fg: '#0F766E', bg: '#E4F3EF', border: '#0F766E' };
  if (tone === 'crimson') return { fg: '#B92B1C', bg: '#FCEAE8', border: '#C93B2B' };
  return { fg: '#92400E', bg: '#FEF3D7', border: '#B45309' };
}

function buildSparklinePoints(ohlcv = [], x = 760, y = 265, width = 370, height = 105) {
  const closes = ohlcv.map((c) => Number(c.close)).filter((v) => Number.isFinite(v) && v > 0);
  if (closes.length < 2) return null;
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || max * 0.05 || 1;
  return closes
    .map((val, idx) => {
      const px = x + (idx / (closes.length - 1)) * width;
      const py = y + height - ((val - min) / span) * height;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');
}

export function renderForensicCardSvg(report) {
  const symbol = escapeXml(String(report.symbol || 'TOKEN').slice(0, 20));
  const name = escapeXml(String(report.name || 'Solana Token').slice(0, 32));
  const mintShort = escapeXml(`${(report.mint || '').slice(0, 6)}...${(report.mint || '').slice(-6)}`);
  const verdict = escapeXml(report.verdict || 'Report');
  const tone = toneColors(report.verdictTone);
  const score = Number(report.score || 0);

  const tenK = report.exitReality?.curve?.find((c) => c.paperUsd === 10000) || report.exitReality?.selected || {
    paperUsd: 10000,
    realizedUsd: 0,
    impactPct: 100,
  };

  const pillars = [
    { label: 'EXIT DEPTH', value: Number(report.pillars?.exitDepthScore || 0) },
    { label: 'ORGANIC PULSE', value: Number(report.pillars?.organicPulseScore || 0) },
    { label: 'COHORT SURVIVAL', value: Number(report.pillars?.cohortSurvivalScore || 0) },
    { label: 'ON-CHAIN SAFETY', value: Number(report.pillars?.onchainSafetyScore || 0) },
  ];

  const mintAuthText = report.solanaSecurity?.mintAuthorityRevoked === true
    ? 'REVOKED'
    : report.solanaSecurity?.mintAuthorityRevoked === false
      ? 'ACTIVE'
      : 'UNKNOWN';
  const freezeAuthText = report.solanaSecurity?.freezeAuthorityRevoked === true
    ? 'REVOKED'
    : report.solanaSecurity?.freezeAuthorityRevoked === false
      ? 'ACTIVE'
      : 'UNKNOWN';
  const top10Text = report.solanaSecurity?.top10ConcentrationPct != null
    ? `${report.solanaSecurity.top10ConcentrationPct}%`
    : 'N/A';

  const sparkPoints = buildSparklinePoints(report.ohlcv || []);
  const timestamp = escapeXml((report.generatedAt || new Date().toISOString()).replace('T', ' ').slice(0, 19) + ' UTC');

  const pillarBarsSvg = pillars
    .map((p, idx) => {
      const rowY = 398 + idx * 36;
      const barWidth = Math.max(8, Math.round((p.value / 100) * 280));
      const barColor = p.value >= 70 ? '#0F766E' : p.value >= 45 ? '#B45309' : '#C93B2B';
      return `
    <text x="64" y="${rowY}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" fill="#4A525A" letter-spacing="0.8">${escapeXml(p.label)}</text>
    <rect x="220" y="${rowY - 13}" width="280" height="14" rx="2" fill="#E6E0D3" />
    <rect x="220" y="${rowY - 13}" width="${barWidth}" height="14" rx="2" fill="${barColor}" />
    <text x="515" y="${rowY}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700" fill="#121619">${p.value}/100</text>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="TailLens Forensic Dispatch for ${symbol}">
  <rect width="1200" height="630" fill="#F5F2EB" />
  <rect x="24" y="24" width="1152" height="582" fill="#FAF8F4" stroke="#121619" stroke-width="2" />

  <!-- Top Masthead -->
  <line x1="24" y1="86" x2="1176" y2="86" stroke="#D8D2C5" stroke-width="1.5" />
  <text x="64" y="64" font-family="Georgia, 'Times New Roman', serif" font-size="24" font-weight="700" fill="#121619">TAILLENS // SOLANA FORENSIC DISPATCH</text>
  <rect x="890" y="39" width="246" height="32" rx="4" fill="#121619" />
  <text x="1013" y="60" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" fill="#F5F2EB">Data by CoinGecko API</text>

  <!-- Specimen Identity -->
  <text x="64" y="148" font-family="Georgia, 'Times New Roman', serif" font-size="48" font-weight="700" fill="#121619">$${symbol}</text>
  <text x="64" y="178" font-family="system-ui, -apple-system, sans-serif" font-size="18" fill="#525B64">${name}  •  Mint: ${mintShort}  •  ${escapeXml(report.solanaSecurity?.tokenProgram || 'Solana')}</text>

  <!-- Verdict Stamp -->
  <rect x="760" y="108" width="376" height="74" rx="6" fill="${tone.bg}" stroke="${tone.border}" stroke-width="2" />
  <text x="784" y="136" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="700" fill="${tone.fg}" letter-spacing="1">TAILLENS VERDICT (${score}/100)</text>
  <text x="784" y="166" font-family="Georgia, 'Times New Roman', serif" font-size="24" font-weight="700" fill="${tone.fg}">${verdict}</text>

  <!-- Exit Reality Callout -->
  <rect x="64" y="206" width="656" height="148" rx="4" fill="#EFEAE0" stroke="#D8D2C5" stroke-width="1.5" />
  <text x="88" y="236" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" fill="#525B64" letter-spacing="0.8">EXIT REALITY: SIMULATED $10,000 MARKET SELL</text>
  <text x="88" y="294" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="46" font-weight="700" fill="#121619">${escapeXml(fmtUsd(tenK.realizedUsd))}</text>
  <text x="390" y="276" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" font-weight="700" fill="${tenK.impactPct >= 20 ? '#B92B1C' : '#0F766E'}">-${tenK.impactPct}% Haircut</text>
  <text x="390" y="302" font-family="system-ui, -apple-system, sans-serif" font-size="15" fill="#525B64">Across ${Number(report.exitReality?.poolCount || 0)} live Solana DEX pool(s)</text>
  <text x="88" y="334" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" fill="#374151">Reserve: ${escapeXml(fmtUsd(report.exitReality?.totalReserveUsd || 0))}   |   24h Vol: ${escapeXml(fmtUsd(report.vol24hUsd || 0))}   |   Price: ${escapeXml(fmtUsd(report.priceUsd || 0))}</text>

  <!-- OHLCV Sparkline Box -->
  <rect x="760" y="206" width="376" height="190" rx="4" fill="#FAF8F4" stroke="#D8D2C5" stroke-width="1.5" />
  <text x="780" y="232" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="700" fill="#525B64" letter-spacing="0.8">48H LIVE PRICE ACTION (OHLCV)</text>
  ${
    sparkPoints
      ? `<polyline fill="none" stroke="#0F766E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${sparkPoints}" />`
      : `<text x="948" y="310" text-anchor="middle" font-family="ui-monospace, monospace" font-size="14" fill="#6B7280">Insufficient OHLCV candles</text>`
  }
  <text x="780" y="382" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" fill="#525B64">Wash Risk: ${escapeXml(report.washPulse?.washRiskLevel || 'N/A')} (${Number(report.washPulse?.churnRatio || 0)}x churn)</text>

  <!-- Four Pillars -->
  ${pillarBarsSvg}

  <!-- Solana On-Chain Security Badges -->
  <rect x="760" y="416" width="376" height="122" rx="4" fill="#FAF8F4" stroke="#D8D2C5" stroke-width="1.5" />
  <text x="780" y="442" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="700" fill="#525B64" letter-spacing="0.8">SOLANA MAINNET ON-CHAIN CHECK</text>
  <text x="780" y="472" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="15" font-weight="700" fill="#121619">Mint Auth: ${mintAuthText}</text>
  <text x="780" y="498" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="15" font-weight="700" fill="#121619">Freeze Auth: ${freezeAuthText}</text>
  <text x="780" y="524" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="15" font-weight="700" fill="#121619">Top-10 Holders: ${escapeXml(top10Text)}</text>

  <!-- Footer -->
  <line x1="24" y1="558" x2="1176" y2="558" stroke="#D8D2C5" stroke-width="1.5" />
  <text x="64" y="588" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" fill="#525B64">Generated ${timestamp}  •  Solana Blinks &amp; Embed Ready</text>
  <text x="1136" y="588" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" fill="#0F766E">Data by CoinGecko API • coingecko.com/en/api</text>
</svg>
`;
}
