const parts = window.location.pathname.split('/').filter(Boolean);
const mint = parts[parts.length - 1];

function fmtUsd(n) {
  const val = Number(n);
  if (!Number.isFinite(val)) return '--';
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${val.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  if (val >= 1) return `$${val.toFixed(2)}`;
  if (val > 0) return `$${val.toFixed(6)}`;
  return '$0.00';
}

async function init() {
  const symEl = document.getElementById('e-sym');
  const nameEl = document.getElementById('e-name');
  const verdEl = document.getElementById('e-verdict');
  const exitEl = document.getElementById('e-exit');
  const resEl = document.getElementById('e-res');
  const washEl = document.getElementById('e-wash');
  const secEl = document.getElementById('e-sec');
  const fullLink = document.getElementById('e-full-link');

  fullLink.href = mint ? `/?mint=${encodeURIComponent(mint)}` : '/';
  if (!mint || mint.length < 32) {
    symEl.textContent = 'Invalid Mint';
    return;
  }

  try {
    const res = await fetch(`/api/inspect/${encodeURIComponent(mint)}?sellUsd=10000`);
    const report = await res.json();
    if (!res.ok) throw new Error(report.error || 'Failed to load');

    const tenK = report.exitReality?.curve?.find((c) => c.paperUsd === 10000) || report.exitReality?.selected;
    symEl.textContent = `$${report.symbol} (${report.score}/100)`;
    nameEl.textContent = `${report.name} • ${fmtUsd(report.priceUsd)}`;
    verdEl.textContent = report.verdict;
    verdEl.className = `verdict ${report.verdictTone || ''}`;
    exitEl.textContent = `${fmtUsd(tenK?.realizedUsd)} (-${tenK?.impactPct ?? 0}%)`;
    resEl.textContent = fmtUsd(report.exitReality?.totalReserveUsd);
    washEl.textContent = `${report.washPulse?.organicScore}/100 (${report.washPulse?.washRiskLevel})`;

    const mTxt = report.solanaSecurity?.mintAuthorityRevoked ? 'Revoked' : 'ACTIVE';
    const fTxt = report.solanaSecurity?.freezeAuthorityRevoked ? 'Revoked' : 'ACTIVE';
    secEl.textContent = `${mTxt} / ${fTxt}`;
  } catch (err) {
    symEl.textContent = 'Live Fetch Error';
    nameEl.textContent = err.message;
  }
}

init();
