const SVG_NS = 'http://www.w3.org/2000/svg';

const state = {
  pulse: null,
  activeFeed: 'trending',
  activeReport: null,
  sellUsd: 10000,
  publicBaseUrl: window.location.origin,
};

const els = {
  cgTierPill: document.getElementById('cg-tier-pill'),
  rpcPill: document.getElementById('rpc-pill'),
  banner: document.getElementById('global-banner'),
  searchForm: document.getElementById('global-search-form'),
  searchInput: document.getElementById('global-query'),
  searchResults: document.getElementById('search-results'),
  tabBtns: [...document.querySelectorAll('.tab-btn')],
  tabPanels: [...document.querySelectorAll('.tab-panel')],
  kpiSolPrice: document.getElementById('kpi-sol-price'),
  kpiSolChange: document.getElementById('kpi-sol-change'),
  kpiPoolCount: document.getElementById('kpi-pool-count'),
  kpiSurvivalRate: document.getElementById('kpi-survival-rate'),
  kpiNewReserve: document.getElementById('kpi-new-reserve'),
  scatterWrap: document.getElementById('survival-scatter-wrap'),
  cohortTbody: document.getElementById('cohort-tbody'),
  poolsTbody: document.getElementById('pools-tbody'),
  feedTrendingBtn: document.getElementById('feed-trending-btn'),
  feedNewBtn: document.getElementById('feed-new-btn'),
  refreshPulseBtn: document.getElementById('refresh-pulse-btn'),
  inspectTopBtn: document.getElementById('inspect-top-trending-btn'),
  autopsyEmpty: document.getElementById('autopsy-empty'),
  autopsyContent: document.getElementById('autopsy-content'),
  spSymbol: document.getElementById('sp-symbol'),
  spName: document.getElementById('sp-name'),
  spProgram: document.getElementById('sp-program'),
  spMint: document.getElementById('sp-mint'),
  copyMintBtn: document.getElementById('copy-mint-btn'),
  spSolscanLink: document.getElementById('sp-solscan-link'),
  spPrice: document.getElementById('sp-price'),
  spReserve: document.getElementById('sp-reserve'),
  spVol: document.getElementById('sp-vol'),
  spFdv: document.getElementById('sp-fdv'),
  spVerdictBox: document.getElementById('sp-verdict-box'),
  spScore: document.getElementById('sp-score'),
  spVerdict: document.getElementById('sp-verdict'),
  spFindings: document.getElementById('sp-findings'),
  sellSlider: document.getElementById('sell-slider'),
  sellSliderLabel: document.getElementById('sell-slider-label'),
  amtBtns: [...document.querySelectorAll('.amt-btn')],
  exitPaper: document.getElementById('exit-paper'),
  exitRealized: document.getElementById('exit-realized'),
  exitImpact: document.getElementById('exit-impact'),
  exitFrag: document.getElementById('exit-frag'),
  exitCurveSvg: document.getElementById('exit-curve-svg'),
  routingBars: document.getElementById('routing-bars'),
  washPill: document.getElementById('wash-pill'),
  washMetrics: document.getElementById('wash-metrics'),
  washSignals: document.getElementById('wash-signals'),
  tradesTbody: document.getElementById('trades-tbody'),
  safetyPill: document.getElementById('safety-pill'),
  securityGrid: document.getElementById('security-grid'),
  top10PctLabel: document.getElementById('top10-pct-label'),
  top10Bar: document.getElementById('top10-bar'),
  ohlcvDrawdown: document.getElementById('ohlcv-drawdown'),
  ohlcvSvgWrap: document.getElementById('ohlcv-svg-wrap'),
  mediaCardImg: document.getElementById('media-card-img'),
  downloadPngBtn: document.getElementById('download-png-btn'),
  downloadSvgBtn: document.getElementById('download-svg-btn'),
  embedCodeBox: document.getElementById('embed-code-box'),
  copyEmbedBtn: document.getElementById('copy-embed-btn'),
  blinkUrlBox: document.getElementById('blink-url-box'),
  copyBlinkBtn: document.getElementById('copy-blink-btn'),
  previewBlinkBtn: document.getElementById('preview-blink-btn'),
  blinkJsonPreview: document.getElementById('blink-json-preview'),
  threadBox: document.getElementById('thread-box'),
  copyThreadBtn: document.getElementById('copy-thread-btn'),
  walletForm: document.getElementById('wallet-form'),
  walletInput: document.getElementById('wallet-address-input'),
  connectPhantomBtn: document.getElementById('connect-phantom-btn'),
  sampleWalletBtn: document.getElementById('sample-wallet-btn'),
  walletResults: document.getElementById('wallet-results'),
  wPaperTotal: document.getElementById('w-paper-total'),
  wSolMeta: document.getElementById('w-sol-meta'),
  wExitTotal: document.getElementById('w-exit-total'),
  wHaircut: document.getElementById('w-haircut'),
  wLtExposure: document.getElementById('w-lt-exposure'),
  wIlliquidCount: document.getElementById('w-illiquid-count'),
  walletTbody: document.getElementById('wallet-tbody'),
};

function fmtUsd(n) {
  const val = Number(n);
  if (!Number.isFinite(val)) return '--';
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${val.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  if (val >= 1) return `$${val.toFixed(2)}`;
  if (val > 0) return `$${val.toFixed(6)}`;
  return '$0.00';
}

function fmtPct(n) {
  const val = Number(n);
  if (!Number.isFinite(val)) return '--';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}%`;
}

function showBanner(msg, isError = false) {
  els.banner.textContent = msg;
  els.banner.classList.toggle('error', isError);
  els.banner.classList.remove('hidden');
}

function hideBanner() {
  els.banner.classList.add('hidden');
}

function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function svgEl(tag, attrs = {}, text = '') {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  if (text) el.textContent = text;
  return el;
}

function switchTab(tabId) {
  els.tabBtns.forEach((btn) => {
    const active = btn.dataset.tab === tabId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  els.tabPanels.forEach((panel) => {
    const active = panel.id === `panel-${tabId}`;
    panel.classList.toggle('active', active);
    panel.hidden = !active;
  });
}

els.tabBtns.forEach((btn, idx) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      const next = els.tabBtns[(idx + 1) % els.tabBtns.length];
      next.focus();
      switchTab(next.dataset.tab);
    } else if (e.key === 'ArrowLeft') {
      const prev = els.tabBtns[(idx - 1 + els.tabBtns.length) % els.tabBtns.length];
      prev.focus();
      switchTab(prev.dataset.tab);
    }
  });
});

async function fetchJson(url) {
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `HTTP ${res.status}`);
  }
  return data;
}

async function loadHealth() {
  try {
    const health = await fetchJson('/api/health');
    const tierMap = {
      'analyst-pro': 'CoinGecko Analyst Pro',
      demo: 'CoinGecko Demo API',
      'public-geckoterminal': 'CoinGecko / GeckoTerminal Live',
    };
    els.cgTierPill.textContent = tierMap[health.coingeckoTier] || health.coingeckoTier;
    els.rpcPill.textContent = health.solanaRpcUrl.includes('mainnet') ? 'Solana Mainnet RPC' : 'Solana Custom RPC';
  } catch {
    els.cgTierPill.textContent = 'Health Check Unavailable';
  }
}

function renderScatterPlot(points = []) {
  clearNode(els.scatterWrap);
  if (!points.length) {
    const div = document.createElement('div');
    div.className = 'loading-box';
    div.textContent = 'No live pool points returned yet.';
    els.scatterWrap.appendChild(div);
    return;
  }

  const W = 560;
  const H = 250;
  const padL = 58;
  const padR = 18;
  const padT = 16;
  const padB = 34;

  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Solana pool age vs reserve scatter plot' });
  svg.appendChild(svgEl('rect', { x: padL, y: padT, width: W - padL - padR, height: H - padT - padB, fill: '#F5F2EB', stroke: '#D8D2C5' }));

  // Horizontal $50k survival threshold line
  const minLogRes = 3; // $1k
  const maxLogRes = 7.5; // ~$31M
  const yForRes = (resUsd) => {
    const lg = Math.min(maxLogRes, Math.max(minLogRes, Math.log10(Math.max(resUsd, 1000))));
    const norm = (lg - minLogRes) / (maxLogRes - minLogRes);
    return H - padB - norm * (H - padT - padB);
  };
  const xForAge = (ageHours) => {
    const lg = Math.min(3, Math.max(-1, Math.log10(Math.max(ageHours, 0.1))));
    const norm = (lg - -1) / 4;
    return padL + norm * (W - padL - padR);
  };

  const threshY = yForRes(50000);
  svg.appendChild(svgEl('line', { x1: padL, y1: threshY, x2: W - padR, y2: threshY, stroke: '#0F766E', 'stroke-dasharray': '4 4', 'stroke-width': 1.2 }));
  svg.appendChild(svgEl('text', { x: padL + 6, y: threshY - 5, 'font-size': 10, fill: '#0F766E', 'font-family': 'monospace' }, '$50k survival threshold'));

  // Axis labels
  svg.appendChild(svgEl('text', { x: padL, y: H - 10, 'font-size': 10, fill: '#525B64', 'font-family': 'monospace' }, '<1h'));
  svg.appendChild(svgEl('text', { x: W / 2 - 20, y: H - 10, 'font-size': 10, fill: '#525B64', 'font-family': 'monospace' }, 'Pool Age (log)'));
  svg.appendChild(svgEl('text', { x: W - padR - 28, y: H - 10, 'font-size': 10, fill: '#525B64', 'font-family': 'monospace' }, '30d+'));

  for (const pt of points) {
    const cx = xForAge(pt.ageHours);
    const cy = yForRes(pt.reserveUsd);
    const r = Math.min(9, Math.max(4, Math.log10(Math.max(pt.volume24hUsd, 100)) * 1.1));
    const circle = svgEl('circle', {
      cx: cx.toFixed(1),
      cy: cy.toFixed(1),
      r: r.toFixed(1),
      fill: pt.healthy ? '#0F766E' : '#C93B2B',
      'fill-opacity': 0.78,
      class: 'scatter-dot',
      tabindex: 0,
    });
    const title = svgEl('title', {}, `${pt.symbol} (${pt.dex}) • Reserve ${fmtUsd(pt.reserveUsd)} • 24h Vol ${fmtUsd(pt.volume24hUsd)}`);
    circle.appendChild(title);
    if (pt.mint) {
      circle.addEventListener('click', () => inspectToken(pt.mint));
      circle.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inspectToken(pt.mint);
        }
      });
    }
    svg.appendChild(circle);
  }

  els.scatterWrap.appendChild(svg);
}

function renderCohortTable(cohortSummary) {
  clearNode(els.cohortTbody);
  const rows = cohortSummary?.cohorts || [];
  if (!rows.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.className = 'muted-cell';
    td.textContent = 'No cohort data available.';
    tr.appendChild(td);
    els.cohortTbody.appendChild(tr);
    return;
  }

  for (const c of rows) {
    const tr = document.createElement('tr');
    const tdLabel = document.createElement('td');
    tdLabel.textContent = c.label;
    const tdCount = document.createElement('td');
    tdCount.className = 'num';
    tdCount.textContent = String(c.count);
    const tdRes = document.createElement('td');
    tdRes.className = 'num';
    tdRes.textContent = fmtUsd(c.medianReserveUsd);
    const tdVol = document.createElement('td');
    tdVol.className = 'num';
    tdVol.textContent = fmtUsd(c.medianVol24hUsd);
    const tdSurv = document.createElement('td');
    tdSurv.className = 'num';
    const badge = document.createElement('span');
    badge.className = `badge ${c.survivalRatePct >= 60 ? 'badge-emerald' : c.survivalRatePct >= 30 ? 'badge-amber' : 'badge-crimson'}`;
    badge.textContent = `${c.survivalRatePct}%`;
    tdSurv.appendChild(badge);
    tr.append(tdLabel, tdCount, tdRes, tdVol, tdSurv);
    els.cohortTbody.appendChild(tr);
  }
}

function renderPoolsTable() {
  clearNode(els.poolsTbody);
  const pools =
    state.activeFeed === 'new'
      ? state.pulse?.newPools || []
      : state.pulse?.trendingPools || [];

  if (!pools.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 8;
    td.className = 'muted-cell';
    td.textContent = 'No live Solana pools returned.';
    tr.appendChild(td);
    els.poolsTbody.appendChild(tr);
    return;
  }

  for (const p of pools.slice(0, 20)) {
    const tr = document.createElement('tr');

    const tdName = document.createElement('td');
    const strong = document.createElement('strong');
    strong.textContent = p.baseToken?.symbol || 'TOKEN';
    const sub = document.createElement('div');
    sub.style.fontSize = '11px';
    sub.style.color = '#525b64';
    sub.textContent = p.name;
    tdName.append(strong, sub);

    const tdDex = document.createElement('td');
    tdDex.textContent = p.dex;

    const tdPrice = document.createElement('td');
    tdPrice.className = 'num';
    tdPrice.textContent = fmtUsd(p.baseToken?.priceUsd);

    const tdRes = document.createElement('td');
    tdRes.className = 'num';
    tdRes.textContent = fmtUsd(p.reserveUsd);

    const tdVol = document.createElement('td');
    tdVol.className = 'num';
    tdVol.textContent = fmtUsd(p.volumeUsd?.h24);

    const churn = p.reserveUsd > 0 ? p.volumeUsd.h24 / p.reserveUsd : 0;
    const tdChurn = document.createElement('td');
    tdChurn.className = 'num';
    tdChurn.textContent = `${churn.toFixed(1)}x`;

    const chg = p.priceChangePct?.h24 || 0;
    const tdChg = document.createElement('td');
    tdChg.className = `num ${chg >= 0 ? 'pos' : 'neg'}`;
    tdChg.textContent = fmtPct(chg);

    const tdAct = document.createElement('td');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-mini';
    btn.textContent = 'Run Autopsy';
    btn.disabled = !p.baseToken?.mint;
    btn.addEventListener('click', () => inspectToken(p.baseToken.mint));
    tdAct.appendChild(btn);

    tr.append(tdName, tdDex, tdPrice, tdRes, tdVol, tdChurn, tdChg, tdAct);
    els.poolsTbody.appendChild(tr);
  }
}

async function loadMarketPulse() {
  hideBanner();
  try {
    const pulse = await fetchJson('/api/market/pulse');
    state.pulse = pulse;

    els.kpiSolPrice.textContent = fmtUsd(pulse.solBenchmark?.priceUsd);
    const chg = Number(pulse.solBenchmark?.change24hPct || 0);
    els.kpiSolChange.textContent = `24h: ${fmtPct(chg)}`;

    const cohorts = pulse.cohortSummary?.cohorts || [];
    const under6h = cohorts.find((c) => c.id === '<6h');
    const under24 = cohorts.filter((c) => c.id === '<6h' || c.id === '6-24h');
    const totalUnder24Count = under24.reduce((a, c) => a + c.count, 0);
    const avgSurvUnder24 =
      totalUnder24Count > 0
        ? (under24.reduce((a, c) => a + c.survivalRatePct * c.count, 0) / totalUnder24Count).toFixed(1)
        : '0.0';

    els.kpiPoolCount.textContent = String(pulse.cohortSummary?.totalTrackedPools || 0);
    els.kpiSurvivalRate.textContent = `${avgSurvUnder24}%`;
    els.kpiNewReserve.textContent = fmtUsd(under6h?.medianReserveUsd || 0);

    renderScatterPlot(pulse.cohortSummary?.points || []);
    renderCohortTable(pulse.cohortSummary);
    renderPoolsTable();
  } catch (err) {
    showBanner(`Live market feed temporarily unavailable: ${err.message}. Click Refresh Live to retry.`, true);
  }
}

els.feedTrendingBtn.addEventListener('click', () => {
  state.activeFeed = 'trending';
  els.feedTrendingBtn.classList.add('active');
  els.feedNewBtn.classList.remove('active');
  renderPoolsTable();
});

els.feedNewBtn.addEventListener('click', () => {
  state.activeFeed = 'new';
  els.feedNewBtn.classList.add('active');
  els.feedTrendingBtn.classList.remove('active');
  renderPoolsTable();
});

els.refreshPulseBtn.addEventListener('click', loadMarketPulse);

els.inspectTopBtn.addEventListener('click', () => {
  const firstMint = state.pulse?.trendingPools?.[0]?.baseToken?.mint;
  if (firstMint) {
    inspectToken(firstMint);
  } else {
    showBanner('Still loading trending pools — please wait a second or paste a mint address above.');
  }
});

// Client-side exact match of backend exit simulation for instant slider responsiveness
function computeLocalExit(pools, sellUsd) {
  const active = [...(pools || [])]
    .filter((p) => Number(p.reserveUsd) > 0)
    .sort((a, b) => Number(b.reserveUsd) - Number(a.reserveUsd))
    .slice(0, 5);
  if (!active.length) {
    return { paperUsd: sellUsd, realizedUsd: 0, impactPct: 100, routingSplit: [] };
  }
  const totalDepth = active.reduce((acc, p) => acc + p.reserveUsd, 0);
  let totalRealized = 0;
  const routingSplit = [];
  for (const pool of active) {
    const share = pool.reserveUsd / totalDepth;
    const chunk = sellUsd * share;
    const side = Math.max(pool.reserveUsd * 0.5, 1);
    const slip = chunk / (side + chunk);
    const loss = Math.min(0.995, slip + 0.003 * (1 - slip));
    const realized = chunk * (1 - loss);
    totalRealized += realized;
    routingSplit.push({
      dex: pool.dex,
      name: pool.name,
      sharePct: Math.round(share * 1000) / 10,
      realizedUsd: Math.round(realized * 100) / 100,
      impactPct: Math.round(loss * 10000) / 100,
    });
  }
  const realizedUsd = Math.round(totalRealized * 100) / 100;
  const impactPct = Math.round(((sellUsd - realizedUsd) / sellUsd) * 10000) / 100;
  return { paperUsd: sellUsd, realizedUsd, impactPct, routingSplit };
}

function renderExitSimulation(report, sellUsd) {
  const sim = computeLocalExit(report.pools, sellUsd);
  els.sellSliderLabel.textContent = fmtUsd(sellUsd);
  els.exitPaper.textContent = fmtUsd(sim.paperUsd);
  els.exitRealized.textContent = fmtUsd(sim.realizedUsd);
  els.exitImpact.textContent = `-${sim.impactPct}%`;
  els.exitFrag.textContent = `${report.exitReality.fragmentationIndex}/100`;

  // Routing bars
  clearNode(els.routingBars);
  if (!sim.routingSplit.length) {
    const empty = document.createElement('div');
    empty.textContent = 'No active DEX pools to route.';
    els.routingBars.appendChild(empty);
  } else {
    for (const r of sim.routingSplit) {
      const row = document.createElement('div');
      row.className = 'route-row';
      const label = document.createElement('span');
      label.textContent = `${r.dex} (${r.sharePct}%)`;
      const track = document.createElement('div');
      track.className = 'progress-track';
      const fill = document.createElement('div');
      fill.className = 'progress-fill';
      fill.style.width = `${Math.max(4, r.sharePct)}%`;
      track.appendChild(fill);
      const val = document.createElement('span');
      val.textContent = `${fmtUsd(r.realizedUsd)} (-${r.impactPct}%)`;
      row.append(label, track, val);
      els.routingBars.appendChild(row);
    }
  }

  // Exit Curve SVG
  clearNode(els.exitCurveSvg);
  const curve = report.exitReality?.curve || [];
  if (curve.length >= 2) {
    const W = 500;
    const H = 200;
    const padL = 50;
    const padR = 28;
    const padT = 16;
    const padB = 30;
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Exit slippage curve' });
    svg.appendChild(svgEl('rect', { x: padL, y: padT, width: W - padL - padR, height: H - padT - padB, fill: '#F5F2EB', stroke: '#D8D2C5' }));

    const pts = curve.map((c, idx) => {
      const x = padL + (idx / (curve.length - 1)) * (W - padL - padR);
      const y = padT + (Math.min(100, c.impactPct) / 100) * (H - padT - padB);
      return { x, y, c };
    });

    // Slippage % curve (actually plot retention % = 100 - impactPct so higher = better)
    const polyPts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    svg.appendChild(svgEl('polyline', { fill: 'none', stroke: '#0F766E', 'stroke-width': 3, points: polyPts }));

    for (const p of pts) {
      const dot = svgEl('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: 4, fill: p.c.impactPct >= 20 ? '#C93B2B' : '#0F766E' });
      dot.appendChild(svgEl('title', {}, `Sell ${fmtUsd(p.c.paperUsd)} -> Realize ${fmtUsd(p.c.realizedUsd)} (-${p.c.impactPct}%)`));
      svg.appendChild(dot);
      svg.appendChild(svgEl('text', { x: p.x.toFixed(1), y: H - 10, 'text-anchor': 'middle', 'font-size': 9, fill: '#525B64', 'font-family': 'monospace' }, fmtUsd(p.c.paperUsd).replace('.00', '')));
    }

    svg.appendChild(svgEl('text', { x: 6, y: padT + 10, 'font-size': 9, fill: '#525B64', 'font-family': 'monospace' }, '100%'));
    svg.appendChild(svgEl('text', { x: 6, y: H - padB, 'font-size': 9, fill: '#525B64', 'font-family': 'monospace' }, '0% kept'));
    els.exitCurveSvg.appendChild(svg);
  }
}

function renderOhlcvChart(ohlcv = []) {
  clearNode(els.ohlcvSvgWrap);
  if (ohlcv.length < 2) {
    const empty = document.createElement('div');
    empty.className = 'loading-box';
    empty.textContent = 'Insufficient hourly OHLCV candles for this pool.';
    els.ohlcvSvgWrap.appendChild(empty);
    return;
  }
  const W = 500;
  const H = 150;
  const pad = 12;
  const closes = ohlcv.map((c) => Number(c.close)).filter((v) => v > 0);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || max * 0.05 || 1;
  const pts = closes
    .map((val, idx) => {
      const x = pad + (idx / (closes.length - 1)) * (W - pad * 2);
      const y = H - pad - ((val - min) / span) * (H - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '48h hourly close chart' });
  svg.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: '#F5F2EB', stroke: '#D8D2C5' }));
  svg.appendChild(svgEl('polyline', { fill: 'none', stroke: '#0F766E', 'stroke-width': 2.5, points: pts }));
  els.ohlcvSvgWrap.appendChild(svg);
}

function renderAutopsy(report) {
  state.activeReport = report;
  els.autopsyEmpty.classList.add('hidden');
  els.autopsyContent.classList.remove('hidden');

  els.spSymbol.textContent = `$${report.symbol}`;
  els.spName.textContent = report.name;
  els.spProgram.textContent = report.solanaSecurity?.tokenProgram || 'Solana';
  els.spMint.textContent = report.mint;
  els.spSolscanLink.href = `https://solscan.io/token/${encodeURIComponent(report.mint)}`;
  els.spPrice.textContent = fmtUsd(report.priceUsd);
  els.spReserve.textContent = fmtUsd(report.exitReality.totalReserveUsd);
  els.spVol.textContent = fmtUsd(report.vol24hUsd);
  els.spFdv.textContent = fmtUsd(report.fdvUsd);

  els.spScore.textContent = String(report.score);
  els.spVerdict.textContent = report.verdict;
  els.spVerdictBox.className = `verdict-box ${report.verdictTone}`;

  clearNode(els.spFindings);
  for (const item of report.findings || []) {
    const li = document.createElement('li');
    li.textContent = item;
    els.spFindings.appendChild(li);
  }

  renderExitSimulation(report, state.sellUsd);

  // Wash Pulse
  els.washPill.textContent = `${report.washPulse.organicScore}/100`;
  clearNode(els.washMetrics);
  const washPairs = [
    ['Wash Risk', report.washPulse.washRiskLevel],
    ['24h Churn (Vol/Res)', `${report.washPulse.churnRatio}x`],
    ['24h Flow', `${report.washPulse.buys24h}B / ${report.washPulse.sells24h}S`],
    [
      'Wallet Breadth',
      report.washPulse.traderBreadth != null
        ? `${Math.round(report.washPulse.traderBreadth * 100)}% unique`
        : 'N/A',
    ],
  ];
  for (const [k, v] of washPairs) {
    const box = document.createElement('div');
    box.className = 'stat-pair';
    const s = document.createElement('span');
    s.textContent = k;
    const st = document.createElement('strong');
    st.textContent = v;
    box.append(s, st);
    els.washMetrics.appendChild(box);
  }

  clearNode(els.washSignals);
  for (const sig of report.washPulse.signals || []) {
    const li = document.createElement('li');
    li.textContent = sig;
    els.washSignals.appendChild(li);
  }

  clearNode(els.tradesTbody);
  const trades = report.recentTrades || [];
  if (!trades.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 4;
    td.className = 'muted-cell';
    td.textContent = 'No recent trades returned for primary pool.';
    tr.appendChild(td);
    els.tradesTbody.appendChild(tr);
  } else {
    for (const t of trades.slice(0, 10)) {
      const tr = document.createElement('tr');
      const tdSide = document.createElement('td');
      tdSide.className = t.kind === 'buy' ? 'pos' : 'neg';
      tdSide.textContent = (t.kind || '').toUpperCase();
      const tdSize = document.createElement('td');
      tdSize.className = 'num';
      tdSize.textContent = fmtUsd(t.volumeUsd);
      const tdPrice = document.createElement('td');
      tdPrice.className = 'num';
      tdPrice.textContent = fmtUsd(t.priceUsd);
      const tdTime = document.createElement('td');
      tdTime.textContent = t.blockTimestamp ? t.blockTimestamp.slice(11, 19) : '--';
      tr.append(tdSide, tdSize, tdPrice, tdTime);
      els.tradesTbody.appendChild(tr);
    }
  }

  // Solana Security
  els.safetyPill.textContent = `${report.pillars.onchainSafetyScore}/100`;
  clearNode(els.securityGrid);
  const sec = report.solanaSecurity || {};
  const secPairs = [
    ['Mint Authority', sec.mintAuthorityRevoked === true ? 'Revoked (Safe)' : sec.mintAuthorityRevoked === false ? 'ACTIVE (Risk)' : 'Unavailable'],
    ['Freeze Authority', sec.freezeAuthorityRevoked === true ? 'Revoked (Safe)' : sec.freezeAuthorityRevoked === false ? 'ACTIVE (Risk)' : 'Unavailable'],
    ['Token Program', sec.tokenProgram || 'Unknown'],
    ['Token-2022 Risk Ext', sec.riskyExtensions?.length ? sec.riskyExtensions.join(', ') : 'None'],
  ];
  for (const [k, v] of secPairs) {
    const box = document.createElement('div');
    box.className = 'stat-pair';
    const s = document.createElement('span');
    s.textContent = k;
    const st = document.createElement('strong');
    st.textContent = v;
    box.append(s, st);
    els.securityGrid.appendChild(box);
  }

  const top10 = sec.top10ConcentrationPct;
  els.top10PctLabel.textContent = top10 != null ? `${top10}%` : 'Unavailable';
  els.top10Bar.style.width = `${top10 != null ? Math.min(100, top10) : 0}%`;
  els.top10Bar.style.background = top10 >= 70 ? '#C93B2B' : top10 >= 40 ? '#B45309' : '#0F766E';

  els.ohlcvDrawdown.textContent =
    report.cohort?.drawdownFromPeriodHighPct != null
      ? `-${report.cohort.drawdownFromPeriodHighPct}% from 48h high`
      : '48h live close';
  renderOhlcvChart(report.ohlcv || []);

  // Media Dispatch Studio
  const svgUrl = `/api/card/${encodeURIComponent(report.mint)}.svg?t=${Date.now()}`;
  els.mediaCardImg.src = svgUrl;

  const origin = window.location.origin;
  els.embedCodeBox.value = `<iframe src="${origin}/embed/token/${report.mint}" width="520" height="330" style="border:0;border-radius:6px;" loading="lazy" title="TailLens ${report.symbol} Forensic Card"></iframe>`;
  els.blinkUrlBox.value = `${origin}/api/actions/inspect?mint=${report.mint}`;
  els.blinkJsonPreview.classList.add('hidden');
  els.threadBox.value = (report.mediaBrief?.xThread || []).join('\n\n---\n\n');
}

async function inspectToken(mint) {
  if (!mint) return;
  hideBanner();
  switchTab('autopsy');
  els.searchResults.classList.add('hidden');
  showBanner(`Running live CoinGecko + Solana Mainnet forensics for ${mint}...`);
  try {
    const report = await fetchJson(`/api/inspect/${encodeURIComponent(mint)}?sellUsd=${state.sellUsd}`);
    hideBanner();
    renderAutopsy(report);
  } catch (err) {
    showBanner(`Inspection failed: ${err.message}`, true);
  }
}

// Slider & quick sell amounts
els.sellSlider.addEventListener('input', (e) => {
  state.sellUsd = Number(e.target.value);
  els.amtBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.amt) === state.sellUsd));
  if (state.activeReport) {
    renderExitSimulation(state.activeReport, state.sellUsd);
  }
});

els.amtBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.sellUsd = Number(btn.dataset.amt);
    els.sellSlider.value = String(state.sellUsd);
    els.amtBtns.forEach((b) => b.classList.toggle('active', b === btn));
    if (state.activeReport) {
      renderExitSimulation(state.activeReport, state.sellUsd);
    }
  });
});

// Search handler
els.searchForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = els.searchInput.value.trim();
  if (!q) return;

  // Direct Solana Base58 mint detection
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q)) {
    return inspectToken(q);
  }

  hideBanner();
  try {
    const data = await fetchJson(`/api/search?q=${encodeURIComponent(q)}`);
    clearNode(els.searchResults);
    if (!data.pools || data.pools.length === 0) {
      const div = document.createElement('div');
      div.className = 'search-item';
      div.textContent = `No Solana pools found for "${q}".`;
      els.searchResults.appendChild(div);
    } else {
      for (const p of data.pools.slice(0, 8)) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-item';
        const left = document.createElement('span');
        left.textContent = `${p.baseToken?.symbol || 'TOKEN'} (${p.name}) • ${p.dex}`;
        const right = document.createElement('strong');
        right.textContent = `Reserve ${fmtUsd(p.reserveUsd)}`;
        btn.append(left, right);
        btn.addEventListener('click', () => {
          if (p.baseToken?.mint) inspectToken(p.baseToken.mint);
        });
        els.searchResults.appendChild(btn);
      }
    }
    els.searchResults.classList.remove('hidden');
  } catch (err) {
    showBanner(`Search error: ${err.message}`, true);
  }
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.search-bar-wrap')) {
    els.searchResults.classList.add('hidden');
  }
});

// Copy & download buttons
async function copyText(text, label) {
  await navigator.clipboard.writeText(text);
  showBanner(`Copied ${label} to clipboard.`);
}

els.copyMintBtn.addEventListener('click', () => {
  if (state.activeReport?.mint) copyText(state.activeReport.mint, 'mint address');
});
els.copyEmbedBtn.addEventListener('click', () => copyText(els.embedCodeBox.value, 'embed <iframe> snippet'));
els.copyBlinkBtn.addEventListener('click', () => copyText(els.blinkUrlBox.value, 'Solana Action URL'));
els.copyThreadBtn.addEventListener('click', () => copyText(els.threadBox.value, 'X forensic thread'));

els.previewBlinkBtn.addEventListener('click', async () => {
  if (!state.activeReport?.mint) return;
  try {
    const json = await fetchJson(`/api/actions/inspect?mint=${encodeURIComponent(state.activeReport.mint)}`);
    els.blinkJsonPreview.textContent = JSON.stringify(json, null, 2);
    els.blinkJsonPreview.classList.remove('hidden');
  } catch (err) {
    showBanner(`Blink preview failed: ${err.message}`, true);
  }
});

els.downloadSvgBtn.addEventListener('click', () => {
  if (!state.activeReport?.mint) return;
  const a = document.createElement('a');
  a.href = `/api/card/${encodeURIComponent(state.activeReport.mint)}.svg`;
  a.download = `taillens-${state.activeReport.symbol.toLowerCase()}.svg`;
  a.click();
});

els.downloadPngBtn.addEventListener('click', async () => {
  if (!state.activeReport?.mint) return;
  try {
    const svgText = await (await fetch(`/api/card/${encodeURIComponent(state.activeReport.mint)}.svg`)).text();
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 630;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 1200, 630);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const dl = document.createElement('a');
        dl.href = URL.createObjectURL(pngBlob);
        dl.download = `taillens-${state.activeReport.symbol.toLowerCase()}.png`;
        dl.click();
      }, 'image/png');
    };
    img.src = url;
  } catch (err) {
    showBanner(`PNG export failed: ${err.message}`, true);
  }
});

// Wallet Exit Scanner
async function scanWallet(address) {
  if (!address) return;
  hideBanner();
  showBanner(`Scanning live Solana RPC token accounts & CoinGecko pool depths for ${address}...`);
  try {
    const res = await fetchJson(`/api/wallet/${encodeURIComponent(address)}`);
    if (Array.isArray(res.warnings) && res.warnings.length > 0) {
      showBanner(res.warnings.join(' '));
    } else {
      hideBanner();
    }
    els.walletResults.classList.remove('hidden');
    els.wPaperTotal.textContent = fmtUsd(res.paperTotalUsd);
    els.wSolMeta.textContent = `${res.solBalance} SOL (${fmtUsd(res.solPaperUsd)}) + ${res.totalTokenAccounts} SPL accounts`;
    els.wExitTotal.textContent = fmtUsd(res.instantExitUsd);
    els.wHaircut.textContent = `-${Number(res.totalHaircutUsd) >= 1 ? fmtUsd(res.totalHaircutUsd) : `$${Number(res.totalHaircutUsd).toFixed(2)}`} (-${res.overallHaircutPct}%)`;
    els.wLtExposure.textContent = `${res.longTailExposurePct}% in <$250k pools`;
    els.wIlliquidCount.textContent = String(res.illiquidCount);

    clearNode(els.walletTbody);
    if (!res.positions || res.positions.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 7;
      td.className = 'muted-cell';
      td.textContent = 'No non-zero SPL token accounts found in this wallet.';
      tr.appendChild(td);
      els.walletTbody.appendChild(tr);
      return;
    }

    for (const pos of res.positions) {
      const tr = document.createElement('tr');
      const tdTok = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-mini';
      btn.textContent = `${pos.symbol}`;
      btn.addEventListener('click', () => inspectToken(pos.mint));
      tdTok.appendChild(btn);

      const tdProg = document.createElement('td');
      tdProg.textContent = pos.program;

      const tdBal = document.createElement('td');
      tdBal.className = 'num';
      tdBal.textContent = pos.uiAmount.toLocaleString('en-US', { maximumFractionDigits: 4 });

      const tdPaper = document.createElement('td');
      tdPaper.className = 'num';
      tdPaper.textContent = fmtUsd(pos.paperUsd);

      const tdExit = document.createElement('td');
      tdExit.className = 'num';
      tdExit.textContent = fmtUsd(pos.realizedUsd);

      const tdSlip = document.createElement('td');
      tdSlip.className = `num ${pos.impactPct >= 20 ? 'neg' : ''}`;
      tdSlip.textContent = `${pos.impactPct}%`;

      const tdStatus = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `badge ${pos.status === 'Liquid' ? 'badge-emerald' : pos.status === 'Thin Exit' ? 'badge-amber' : 'badge-crimson'}`;
      badge.textContent = pos.status;
      tdStatus.appendChild(badge);

      tr.append(tdTok, tdProg, tdBal, tdPaper, tdExit, tdSlip, tdStatus);
      els.walletTbody.appendChild(tr);
    }
  } catch (err) {
    showBanner(`Wallet scan failed: ${err.message}`, true);
  }
}

els.walletForm.addEventListener('submit', (e) => {
  e.preventDefault();
  scanWallet(els.walletInput.value.trim());
});

els.connectPhantomBtn.addEventListener('click', async () => {
  if (!window.solana?.isPhantom) {
    showBanner('Phantom browser extension not detected. You can still paste any public Solana wallet address below.');
    return;
  }
  try {
    const resp = await window.solana.connect();
    const addr = resp.publicKey.toString();
    els.walletInput.value = addr;
    scanWallet(addr);
  } catch (err) {
    showBanner(`Phantom connection cancelled: ${err.message}`);
  }
});

els.sampleWalletBtn.addEventListener('click', async () => {
  // Prefer a live recent trader address from the inspected report, or a well-known public Solana treasury
  let addr = state.activeReport?.recentTrades?.find((t) => t.fromAddress)?.fromAddress;
  if (!addr && state.pulse?.trendingPools?.[0]?.baseToken?.mint) {
    try {
      const rep = await fetchJson(`/api/inspect/${encodeURIComponent(state.pulse.trendingPools[0].baseToken.mint)}`);
      addr = rep.recentTrades?.find((t) => t.fromAddress)?.fromAddress;
    } catch {
      // ignore and fall back
    }
  }
  const target = addr || 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg';
  els.walletInput.value = target;
  scanWallet(target);
});

loadHealth();
loadMarketPulse().then(() => {
  const params = new URLSearchParams(window.location.search);
  const mintParam = params.get('mint');
  const walletParam = params.get('wallet');
  if (mintParam && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mintParam)) {
    inspectToken(mintParam);
  } else if (walletParam && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(walletParam)) {
    switchTab('wallet');
    els.walletInput.value = walletParam;
    scanWallet(walletParam);
  }
});
