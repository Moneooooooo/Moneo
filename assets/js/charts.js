/* Moneo : tracés SVG (chandeliers, courbes) et périodes du graphique. */
window.MoneoCharts = (function () {
  'use strict';
  /* Périodes du graphique Trade : intervalle Hyperliquid, durée, format des dates. */
  const TFS = [
    { k: '1J', label: "sur 24 h", interval: '15m', ms: 864e5, fmt: { hour: '2-digit', minute: '2-digit' } },
    { k: '1S', label: 'sur 1 semaine', interval: '1h', ms: 7 * 864e5, fmt: { weekday: 'short', day: 'numeric' } },
    { k: '1M', label: 'sur 1 mois', interval: '4h', ms: 30 * 864e5, fmt: { day: 'numeric', month: 'short' } },
    { k: '1A', label: 'sur 1 an', interval: '1d', ms: 365 * 864e5, fmt: { month: 'short', year: '2-digit' } },
    { k: '5A', label: 'sur 5 ans', interval: '1w', ms: 5 * 365 * 864e5, fmt: { month: 'short', year: 'numeric' } },
  ];
  function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  /* Série d'illustration (landing, hors ligne) */
  function demoCandles(n = 44, base = 100, vol = 0.012, seed = 11) {
    const r = rng(seed); let p = base; const out = [];
    for (let i = 0; i < n; i++) { const o = p, c = o * (1 + (r() - 0.46) * 2 * vol); out.push({ o, c, h: Math.max(o, c) * (1 + r() * vol * 0.7), l: Math.min(o, c) * (1 - r() * vol * 0.7) }); p = c; }
    return out;
  }
  function geom(data, W, H, pad = 16) {
    const max = Math.max(...data.map(d => d.h)), min = Math.min(...data.map(d => d.l)), n = data.length, step = W / n, bw = Math.max(1, step * 0.62);
    const rg = Math.max(max - min, 1e-12);
    const y = p => pad + (max - p) / rg * (H - 2 * pad);
    let up = '', dn = '', upW = '', dnW = '';
    data.forEach((d, i) => {
      const cx = (i + 0.5) * step, x0 = cx - bw / 2, y0 = y(Math.max(d.o, d.c)), bh = Math.max(1.5, Math.abs(y(d.o) - y(d.c)));
      const b = `M${x0.toFixed(1)} ${y0.toFixed(1)}h${bw.toFixed(1)}v${bh.toFixed(1)}h${(-bw).toFixed(1)}z`, w = `M${cx.toFixed(1)} ${y(d.h).toFixed(1)}V${y(d.l).toFixed(1)}`;
      if (d.c >= d.o) { up += b; upW += w; } else { dn += b; dnW += w; }
    });
    return { up, dn, upW, dnW, y, step, min, max };
  }
  function linePath(vals, W, H, pad = 10) {
    if (!vals.length) return '';
    const max = Math.max(...vals), min = Math.min(...vals), rg = Math.max(max - min, 1e-9);
    return vals.map((v, i) => `${i ? 'L' : 'M'}${(i / Math.max(1, vals.length - 1) * W).toFixed(1)} ${(pad + (max - v) / rg * (H - 2 * pad)).toFixed(1)}`).join('');
  }
  function candleSVG(data, W, H, opts = {}) {
    const g = geom(data, W, H, opts.pad ?? 16);
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${g.upW}" stroke="var(--green)" stroke-width="1.5" vector-effect="non-scaling-stroke" fill="none"/><path d="${g.dnW}" stroke="var(--ink)" stroke-width="1.5" vector-effect="non-scaling-stroke" fill="none"/><path d="${g.up}" fill="var(--green)"/><path d="${g.dn}" fill="var(--ink)"/></svg>`;
  }
  /* Étiquettes d'axe X à partir des horodatages des bougies */
  function xLabels(data, fmt, n = 5) {
    if (!data.length) return [];
    return Array.from({ length: n }, (_, j) => new Date(data[Math.round(j * (data.length - 1) / (n - 1))].t).toLocaleString('fr-FR', fmt).replace(',', ''));
  }
  return { TFS, rng, demoCandles, geom, linePath, candleSVG, xLabels };
})();
