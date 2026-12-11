/* Moneo : graphique de trading interactif.
   Moteur : TradingView Lightweight Charts 4.2 (open source, licence Apache 2.0), chargé depuis unpkg.
   - Déplacement à la souris ou au doigt, zoom à la molette ou en pinçant, étirement des axes (prix et temps).
   - Indicateurs : volume, moyennes mobiles, Bollinger, RSI, MACD.
   - Dessins : trait libre, ligne de tendance, ligne horizontale, retracement de Fibonacci, posés librement (enregistrés par actif).
   - Repères « B » (achat) et « S » (vente) sur les bougies, ligne de prix moyen de la position. */
window.MoneoTradeChart = (function () {
  'use strict';
  const G = '#1F6E52', RED = '#C2453B', INK = '#121212';

  /* Temporalités. sec = durée d'une bougie ; agg = regroupement fait par Moneo (Hyperliquid n'a pas de bougie annuelle). */
  const TFS = [
    { k: '1m', label: '1 min', group: 'Minutes', sec: 60, iv: '1m' },
    { k: '3m', label: '3 min', group: 'Minutes', sec: 180, iv: '3m' },
    { k: '5m', label: '5 min', group: 'Minutes', sec: 300, iv: '5m' },
    { k: '15m', label: '15 min', group: 'Minutes', sec: 900, iv: '15m' },
    { k: '30m', label: '30 min', group: 'Minutes', sec: 1800, iv: '30m' },
    { k: '1h', label: '1 h', group: 'Heures', sec: 3600, iv: '1h' },
    { k: '2h', label: '2 h', group: 'Heures', sec: 7200, iv: '2h' },
    { k: '4h', label: '4 h', group: 'Heures', sec: 14400, iv: '4h' },
    { k: '8h', label: '8 h', group: 'Heures', sec: 28800, iv: '8h' },
    { k: '12h', label: '12 h', group: 'Heures', sec: 43200, iv: '12h' },
    { k: '1d', label: '1 J', group: 'Jours', sec: 86400, iv: '1d' },
    { k: '3d', label: '3 J', group: 'Jours', sec: 259200, iv: '3d' },
    { k: '1w', label: '1 S', group: 'Semaine', sec: 604800, iv: '1w' },
    { k: '1M', label: '1 M', group: 'Mois', sec: 2629800, iv: '1M' },
    { k: '1y', label: '1 A', group: 'Année', sec: 31557600, iv: '1M', agg: 'year' },
  ];
  const QUICK = ['1m', '5m', '15m', '1h', '4h', '1d', '1w', '1M', '1y'];
  const tfByKey = k => TFS.find(t => t.k === k) || TFS[10];

  const INDICATORS = [
    { id: 'vol', label: 'Volume', desc: 'Quantité échangée pendant chaque bougie.' },
    { id: 'sma20', label: 'Moyenne mobile 20', color: '#E08A2E', desc: 'Prix moyen des 20 dernières bougies : lisse les variations.' },
    { id: 'sma50', label: 'Moyenne mobile 50', color: '#3B6FD8', desc: 'Tendance de fond sur 50 bougies.' },
    { id: 'ema20', label: 'Moyenne exponentielle 20', color: '#8E5BD6', desc: 'Comme la moyenne mobile, mais réagit plus vite aux derniers prix.' },
    { id: 'ema200', label: 'Moyenne exponentielle 200', color: '#B8860B', desc: 'Tendance de très long terme.' },
    { id: 'bb', label: 'Bandes de Bollinger (20, 2)', color: '#6BA88A', desc: "Enveloppe autour de la moyenne : plus elle s'écarte, plus ça bouge." },
    { id: 'rsi', label: 'RSI 14', color: '#8E5BD6', pane: true, desc: 'De 0 à 100 : au-dessus de 70 le prix a beaucoup monté, sous 30 il a beaucoup baissé.' },
    { id: 'macd', label: 'MACD (12, 26, 9)', color: '#3B6FD8', pane: true, desc: "Écart entre deux moyennes : aide à repérer les changements d'élan." },
  ];
  const TOOLS = [
    { id: 'free', label: 'Dessin libre' },
    { id: 'trend', label: 'Ligne de tendance', clicks: 2 },
    { id: 'hline', label: 'Ligne horizontale', clicks: 1 },
    { id: 'fib', label: 'Retracement de Fibonacci', clicks: 2 },
  ];
  const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

  /* ---------- Calculs ---------- */
  function sma(v, n) { const out = new Array(v.length).fill(null); let s = 0; for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; if (i >= n - 1) out[i] = s / n; } return out; }
  function ema(v, n) { const out = new Array(v.length).fill(null), k = 2 / (n + 1); let e = null; for (let i = 0; i < v.length; i++) { if (i === n - 1) { let s = 0; for (let j = 0; j < n; j++) s += v[j]; e = s / n; } else if (i >= n) e = v[i] * k + e * (1 - k); if (e != null) out[i] = e; } return out; }
  function bollinger(v, n = 20, m = 2) { const mid = sma(v, n), up = [], dn = []; for (let i = 0; i < v.length; i++) { if (mid[i] == null) { up.push(null); dn.push(null); continue; } let s = 0; for (let j = i - n + 1; j <= i; j++) s += (v[j] - mid[i]) ** 2; const sd = Math.sqrt(s / n); up.push(mid[i] + m * sd); dn.push(mid[i] - m * sd); } return { mid, up, dn }; }
  function rsi(v, n = 14) { const out = new Array(v.length).fill(null); let g = 0, l = 0; for (let i = 1; i < v.length; i++) { const d = v[i] - v[i - 1], gg = Math.max(d, 0), ll = Math.max(-d, 0); if (i <= n) { g += gg; l += ll; if (i === n) { g /= n; l /= n; out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } } else { g = (g * (n - 1) + gg) / n; l = (l * (n - 1) + ll) / n; out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } } return out; }
  function macd(v) { const a = ema(v, 12), b = ema(v, 26), line = v.map((_, i) => a[i] != null && b[i] != null ? a[i] - b[i] : null); const idx = line.findIndex(x => x != null), sig = new Array(v.length).fill(null); if (idx >= 0) { const s = ema(line.slice(idx), 9); s.forEach((x, j) => { sig[idx + j] = x; }); } return { line, sig, hist: line.map((x, i) => x != null && sig[i] != null ? x - sig[i] : null) }; }

  /* ---------- Graphique ---------- */
  function create(el, opts) {
    const L = window.LightweightCharts;
    if (!L) throw new Error('Lightweight Charts non chargé');
    const fmt = opts.format || (p => String(p));
    const LOCALE = (window.MoneoI18N && window.MoneoI18N.locale) || 'fr-FR'; // langue des dates et des nombres
    const tz = -new Date().getTimezoneOffset() * 60; // heure locale (le moteur affiche l'UTC)
    let bars = [], tf = tfByKey('1d'), downColor = opts.downColor || INK, enabled = new Set(opts.indicators || ['vol']);
    let drawings = [], tool = null, pending = null, onTool = opts.onTool || (() => {}), lastRange = null;
    let trades = [], posLines = [], lineObjs = [], lineSig = '', volDown = opts.dark ? 'rgba(255,255,255,.2)' : 'rgba(18,18,18,.22)';
    const theme = dark => ({ text: dark ? '#A9A79F' : '#6B6A64', grid: dark ? 'rgba(255,255,255,.06)' : 'rgba(18,18,18,.05)', cross: dark ? 'rgba(255,255,255,.4)' : 'rgba(18,18,18,.35)', label: dark ? '#3A3A36' : INK });
    const th = theme(!!opts.dark);
    const ind = {};
    let values = {}; // id -> Map(time -> valeur) pour la légende

    const chart = L.createChart(el, {
      autoSize: true,
      layout: { background: { type: 'solid', color: 'transparent' }, textColor: th.text, fontFamily: "'Instrument Sans', system-ui, sans-serif", fontSize: 12 },
      grid: { vertLines: { color: th.grid }, horzLines: { color: th.grid } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.2 } },
      timeScale: { borderVisible: false, rightOffset: 8, barSpacing: 9, minBarSpacing: 1.5, timeVisible: true, secondsVisible: false },
      crosshair: { mode: L.CrosshairMode.Normal, vertLine: { color: th.cross, labelBackgroundColor: th.label }, horzLine: { color: th.cross, labelBackgroundColor: th.label } },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
      handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: { time: true, price: true }, axisDoubleClickReset: { time: true, price: true } },
      kineticScroll: { mouse: true, touch: true },
      localization: { locale: LOCALE, priceFormatter: p => fmt(p), timeFormatter: t => new Date(t * 1000).toLocaleString(LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'short', year: tf.sec >= 86400 ? 'numeric' : undefined, hour: tf.sec < 86400 ? '2-digit' : undefined, minute: tf.sec < 86400 ? '2-digit' : undefined }) },
    });
    const candle = chart.addCandlestickSeries({ upColor: G, downColor, borderVisible: false, wickUpColor: G, wickDownColor: downColor, priceFormat: { type: 'custom', formatter: p => fmt(p), minMove: 1e-8 } });

    /* --- style du graphique : bougies (mode Expert) ou courbe (mode Simple) ---
       En courbe, les bougies restent en place mais deviennent transparentes : les lignes de prix, les repères
       et les étiquettes de position continuent de s'appuyer sur elles. */
    let style = opts.style === 'line' ? 'line' : 'candles', area = null;
    const CLEAR = 'rgba(0,0,0,0)';
    function areaData() { return bars.map(b => ({ time: b.time, value: b.close })); }
    function areaColors() {
      const up = !bars.length || bars[bars.length - 1].close >= bars[0].close, c = up ? '31,110,82' : '194,69,59';
      return { lineColor: `rgb(${c})`, topColor: `rgba(${c},.26)`, bottomColor: `rgba(${c},0)` };
    }
    function applyStyle() {
      const ln = style === 'line';
      if (ln && !area) area = chart.addAreaSeries({ lineWidth: 2.5, crosshairMarkerRadius: 5, priceFormat: { type: 'custom', formatter: p => fmt(p), minMove: 1e-8 } });
      if (area) { area.applyOptions({ visible: ln, ...areaColors() }); if (ln) area.setData(areaData()); }
      candle.applyOptions(ln
        ? { upColor: CLEAR, downColor: CLEAR, wickUpColor: CLEAR, wickDownColor: CLEAR, priceLineVisible: false, lastValueVisible: false }
        : { upColor: G, downColor, wickUpColor: G, wickDownColor: downColor, priceLineVisible: true, lastValueVisible: true });
    }
    if (style === 'line') applyStyle();
    /* Après fit(), la période entière reste cadrée quand le graphique change de taille */
    let autoFit = false;
    chart.timeScale().subscribeSizeChange(() => { if (autoFit) chart.timeScale().fitContent(); });

    /* --- indicateurs --- */
    function line(color, extra = {}) { return chart.addLineSeries({ color, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, priceFormat: { type: 'custom', formatter: p => fmt(p), minMove: 1e-8 }, ...extra }); }
    const toData = arr => arr.map((v, i) => v == null ? { time: bars[i].time } : { time: bars[i].time, value: v });
    const remember = (id, arr) => { const m = new Map(); arr.forEach((v, i) => { if (v != null) m.set(bars[i].time, v); }); values[id] = m; };
    function drop(id) { (ind[id] || []).forEach(s => chart.removeSeries(s)); delete ind[id]; delete values[id]; }
    function layout() {
      const panes = INDICATORS.filter(i => i.pane && enabled.has(i.id)).map(i => i.id), base = panes.length * 0.2;
      candle.priceScale().applyOptions({ scaleMargins: { top: 0.06, bottom: base + (enabled.has('vol') ? 0.12 : 0.05) } });
      if (ind.vol) ind.vol[0].priceScale().applyOptions({ scaleMargins: { top: 1 - base - 0.14, bottom: base } });
      panes.forEach((id, k) => { const top = 1 - (k + 1) * 0.2 + 0.03, bottom = k * 0.2 + 0.01; (ind[id] || []).forEach(s => s.priceScale().applyOptions({ scaleMargins: { top, bottom } })); });
    }
    function computeIndicators() {
      values = {};
      if (!bars.length) return;
      const c = bars.map(b => b.close);
      INDICATORS.forEach(def => {
        const on = enabled.has(def.id);
        if (!on) { if (ind[def.id]) drop(def.id); return; }
        if (def.id === 'vol') {
          if (!ind.vol) ind.vol = [chart.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false })];
          ind.vol[0].setData(bars.map(b => ({ time: b.time, value: b.volume || 0, color: b.close >= b.open ? 'rgba(31,110,82,.35)' : volDown })));
          values.vol = new Map(bars.map(b => [b.time, b.volume || 0]));
        } else if (def.id.startsWith('sma') || def.id.startsWith('ema')) {
          const n = +def.id.slice(3), arr = def.id.startsWith('sma') ? sma(c, n) : ema(c, n);
          if (!ind[def.id]) ind[def.id] = [line(def.color)];
          ind[def.id][0].setData(toData(arr)); remember(def.id, arr);
        } else if (def.id === 'bb') {
          const b = bollinger(c);
          if (!ind.bb) ind.bb = [line('rgba(107,168,138,.9)', { lineWidth: 1 }), line('rgba(107,168,138,.55)', { lineWidth: 1, lineStyle: 2 }), line('rgba(107,168,138,.9)', { lineWidth: 1 })];
          ind.bb[0].setData(toData(b.up)); ind.bb[1].setData(toData(b.mid)); ind.bb[2].setData(toData(b.dn));
          remember('bb', b.mid); remember('bbu', b.up); remember('bbd', b.dn);
        } else if (def.id === 'rsi') {
          const r = rsi(c);
          if (!ind.rsi) { const s = line(def.color, { priceScaleId: 'rsi', lineWidth: 1.5, priceFormat: { type: 'price', precision: 1, minMove: 0.1 } }); s.createPriceLine({ price: 70, color: 'rgba(194,69,59,.5)', lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: '70' }); s.createPriceLine({ price: 30, color: 'rgba(31,110,82,.6)', lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: '30' }); ind.rsi = [s]; }
          ind.rsi[0].setData(toData(r)); remember('rsi', r);
        } else if (def.id === 'macd') {
          const m = macd(c);
          if (!ind.macd) ind.macd = [chart.addHistogramSeries({ priceScaleId: 'macd', lastValueVisible: false, priceLineVisible: false, priceFormat: { type: 'custom', formatter: p => fmt(p), minMove: 1e-8 } }), line('#3B6FD8', { priceScaleId: 'macd', lineWidth: 1.5 }), line('#E08A2E', { priceScaleId: 'macd', lineWidth: 1.5 })];
          ind.macd[0].setData(m.hist.map((v, i) => v == null ? { time: bars[i].time } : { time: bars[i].time, value: v, color: v >= 0 ? 'rgba(31,110,82,.5)' : 'rgba(194,69,59,.45)' }));
          ind.macd[1].setData(toData(m.line)); ind.macd[2].setData(toData(m.sig)); remember('macd', m.line); remember('macds', m.sig);
        }
      });
      layout();
    }

    /* --- légende (valeurs sous le curseur) --- */
    const legend = opts.legend;
    function drawLegend(time) {
      if (!legend || !bars.length) return;
      const i = time == null ? bars.length - 1 : bars.findIndex(b => b.time === time), b = bars[i < 0 ? bars.length - 1 : i];
      const prev = bars[Math.max(0, (i < 0 ? bars.length - 1 : i) - 1)], ch = prev ? b.close / prev.close - 1 : 0, col = b.close >= b.open ? G : RED;
      const v = (id, t) => values[id] && values[id].get(t);
      let html = `<span><i>Ouv.</i>${fmt(b.open)}</span><span><i>Haut</i>${fmt(b.high)}</span><span><i>Bas</i>${fmt(b.low)}</span><span><i>Clôt.</i>${fmt(b.close)}</span><span style="color:${col}">${ch >= 0 ? '+' : '−'}${Math.abs(ch * 100).toLocaleString(LOCALE, { maximumFractionDigits: 2 })} %</span>`;
      const rows = INDICATORS.filter(d => enabled.has(d.id) && d.id !== 'vol').map(d => {
        let val = '';
        if (d.id === 'bb') val = [v('bbu', b.time), v('bb', b.time), v('bbd', b.time)].map(x => x != null ? fmt(x) : '').join(' / ');
        else if (d.id === 'rsi') val = v('rsi', b.time) != null ? v('rsi', b.time).toLocaleString(LOCALE, { maximumFractionDigits: 1 }) : '';
        else if (d.id === 'macd') val = [v('macd', b.time), v('macds', b.time)].map(x => x != null ? x.toLocaleString(LOCALE, { maximumSignificantDigits: 4 }) : '').join(' / ');
        else val = v(d.id, b.time) != null ? fmt(v(d.id, b.time)) : '';
        return `<span class="lg-ind"><b style="background:${d.color || '#999'}"></b>${d.label.replace(/ \(.*\)/, '')} ${val}</span>`;
      });
      legend.innerHTML = `<div class="lg-ohlc">${html}</div>${rows.length ? `<div class="lg-inds">${rows.join('')}</div>` : ''}`;
    }
    chart.subscribeCrosshairMove(p => { drawLegend(p && p.time != null ? p.time : null); });

    /* --- dessins ---
       Les dessins vivent sur un calque SVG posé au-dessus du graphique. Chaque point est enregistré en
       (heure UTC, prix en dollars) : il se place n'importe où, même loin des bougies, et suit le zoom. */
    const NS = 'http://www.w3.org/2000/svg', FIBC = ['#C2453B', '#E08A2E', '#B8860B', '#1F6E52', '#3B6FD8', '#8E5BD6', '#6B6A64'];
    const layer = document.createElementNS(NS, 'svg'); layer.setAttribute('class', 'draw-layer'); el.style.position = 'relative'; el.appendChild(layer);
    const ts = chart.timeScale();
    let preview = null, stroke = null, downAt = null, lastXY = null, sig = '';
    const stepSec = () => bars.length > 1 ? Math.max(1, bars[bars.length - 1].time - bars[bars.length - 2].time) : (tf.sec || 86400);
    /* position horizontale : indice de bougie décimal, prolongé avant la première et après la dernière bougie */
    function logicalToTime(l) {
      const n = bars.length; if (!n) return null;
      if (l <= 0) return bars[0].time + l * stepSec();
      if (l >= n - 1) return bars[n - 1].time + (l - (n - 1)) * stepSec();
      const k = Math.floor(l); return bars[k].time + (l - k) * (bars[k + 1].time - bars[k].time);
    }
    function timeToLogical(t) {
      const n = bars.length; if (!n) return null;
      if (t <= bars[0].time) return (t - bars[0].time) / stepSec();
      if (t >= bars[n - 1].time) return n - 1 + (t - bars[n - 1].time) / stepSec();
      let lo = 0, hi = n - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (bars[mid].time <= t) lo = mid; else hi = mid - 1; }
      return lo + (t - bars[lo].time) / (bars[lo + 1].time - bars[lo].time);
    }
    function axis() { const x0 = ts.logicalToCoordinate(0), x1 = ts.logicalToCoordinate(1); return x0 == null || x1 == null || x1 === x0 ? null : { x0, k: x1 - x0 }; }
    function toPoint(x, y) {
      const a = axis(), price = candle.coordinateToPrice(y); if (!a || price == null) return null;
      const t = logicalToTime((x - a.x0) / a.k); return t == null ? null : { t: Math.round(t - tz), p: +(price / opts.rate()).toPrecision(8) };
    }
    function shape(d, w, a) {
      const X = t => a.x0 + timeToLogical(t + tz) * a.k, Y = p => candle.priceToCoordinate(p * opts.rate());
      if (d.type === 'hline') { const y = Y(d.p1); return y == null ? '' : `<line class="dl" x1="0" x2="${w}" y1="${y}" y2="${y}"/><text class="dt" x="${w - 8}" y="${y - 6}" text-anchor="end">${fmt(d.p1 * opts.rate())}</text>`; }
      if (d.type === 'fib') return FIB.map((lv, k) => { const p = d.p1 + (d.p2 - d.p1) * lv, y = Y(p); return y == null ? '' : `<line x1="0" x2="${w}" y1="${y}" y2="${y}" stroke="${FIBC[k]}" stroke-width="${lv === 0 || lv === 1 ? 1.6 : 1}" ${lv === 0 || lv === 1 ? '' : 'stroke-dasharray="5 4"'}/><text class="dt" x="8" y="${y - 5}" style="fill:${FIBC[k]}">${(lv * 100).toLocaleString(LOCALE, { maximumFractionDigits: 1 })} %, ${fmt(p * opts.rate())}</text>`; }).join('');
      if (d.type === 'trend') { const y1 = Y(d.p1), y2 = Y(d.p2); if (y1 == null || y2 == null) return ''; const x1 = X(d.t1), x2 = X(d.t2); return `<line class="dl" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><circle cx="${x1}" cy="${y1}" r="3.5"/><circle cx="${x2}" cy="${y2}" r="3.5"/>`; }
      if (d.type === 'free') { const pts = d.pts.map(([t, p]) => { const y = Y(p); return y == null ? '' : X(t).toFixed(1) + ',' + y.toFixed(1); }).filter(Boolean); return pts.length > 1 ? `<polyline class="dl" points="${pts.join(' ')}"/>` : ''; }
      return '';
    }
    /* Repères des opérations : un badge B sous la bougie d'achat, un badge S au-dessus de la bougie de vente.
       Pour un short, l'ouverture est une vente (S) et la clôture un rachat (B). */
    function marksSVG(a) {
      if (!trades.length) return '';
      const used = {}; let out = '';
      trades.forEach(t => {
        const sec = t.ts / 1000 + tz; if (sec < bars[0].time) return;
        let lo = 0, hi = bars.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (bars[mid].time <= sec) lo = mid; else hi = mid - 1; }
        const b = bars[lo], isB = t.lev && t.dir === 'short' ? t.side !== 'buy' : t.side === 'buy';
        const y0 = candle.priceToCoordinate(isB ? b.low : b.high); if (y0 == null) return;
        const k = lo + (isB ? 'b' : 's'), n = used[k] = (used[k] || 0) + 1, x = a.x0 + lo * a.k, y = isB ? y0 + 8 + (n - 1) * 23 : y0 - 28 - (n - 1) * 23;
        out += `<g class="mk ${isB ? 'b' : 's'}"><rect x="${x - 10}" y="${y}" width="20" height="20" rx="6"/><text x="${x}" y="${y + 14.5}" text-anchor="middle">${isB ? 'B' : 'S'}</text></g>`;
      });
      return out;
    }
    /* Étiquette d'une position sur sa ligne de prix d'entrée : résultat en cours, puis quantité */
    const escX = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    function tagsSVG() {
      const placed = []; // deux étiquettes au même niveau de prix se rangent côte à côte
      return posLines.filter(l => l.tag).map(l => {
        const y = candle.priceToCoordinate(l.price); if (y == null) return '';
        const tw = 16 + l.tag.length * 6.7, sw = l.sub ? 14 + l.sub.length * 6.7 : 0;
        let x = 70; placed.forEach(q => { if (Math.abs(q.y - y) < 24) x = Math.max(x, q.end + 10); });
        placed.push({ y, end: x + tw + (sw ? sw + 3 : 0) });
        return `<g class="ptag"><rect x="${x}" y="${y - 11}" width="${tw}" height="22" rx="6" style="fill:${l.color}"/><text class="pt" x="${x + tw / 2}" y="${y + 4}" text-anchor="middle">${escX(l.tag)}</text>${l.sub ? `<rect class="ps" x="${x + tw + 3}" y="${y - 11}" width="${sw}" height="22" rx="6" style="stroke:${l.color}"/><text class="pst" x="${x + tw + 3 + sw / 2}" y="${y + 4}" text-anchor="middle">${escX(l.sub)}</text>` : ''}</g>`;
      }).join('');
    }
    function renderDrawings() {
      const w = Math.max(0, el.clientWidth - chart.priceScale('right').width()), h = Math.max(0, el.clientHeight - ts.height()), a = axis();
      layer.setAttribute('width', w); layer.setAttribute('height', h); layer.setAttribute('viewBox', `0 0 ${w} ${h}`);
      const list = preview ? drawings.concat([preview]) : drawings;
      layer.innerHTML = a && bars.length ? list.map(d => shape(d, w, a)).join('') + marksSVG(a) + tagsSVG() : '';
    }
    /* Le calque suit le zoom, le défilement et l'échelle des prix : on le redessine dès que le repère change */
    (function follow() {
      if (!el.isConnected) return;
      const a = axis(), ref = bars.length ? bars[0].close : 0;
      const s = a ? [a.x0.toFixed(1), a.k.toFixed(3), candle.priceToCoordinate(ref), candle.priceToCoordinate(ref * 1.01), el.clientWidth, el.clientHeight, bars.length].join('|') : '';
      if (s !== sig) { sig = s; renderDrawings(); }
      requestAnimationFrame(follow);
    })();
    function setTool(id) {
      tool = id || null; pending = null; preview = null; stroke = null; downAt = null;
      layer.classList.toggle('active', !!tool); renderDrawings(); onTool(tool, null);
    }
    const at = e => { const r = layer.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function finish(pt) { drawings.push(tool === 'trend' ? { type: 'trend', t1: pending.t, p1: pending.p, t2: pt.t, p2: pt.p } : { type: 'fib', p1: pending.p, p2: pt.p }); setTool(null); save(); }
    layer.addEventListener('pointerdown', e => {
      if (!tool || e.button > 0) return; e.preventDefault();
      const [x, y] = at(e), pt = toPoint(x, y); if (!pt) return;
      try { layer.setPointerCapture(e.pointerId); } catch (err) { /* pointeur déjà relâché */ }
      if (tool === 'hline') { drawings.push({ type: 'hline', p1: pt.p }); setTool(null); save(); return; }
      if (tool === 'free') { stroke = { type: 'free', pts: [[pt.t, pt.p]] }; preview = stroke; lastXY = [x, y]; return; }
      if (pending) { finish(pt); return; }
      pending = pt; downAt = [x, y]; preview = { type: tool, t1: pt.t, p1: pt.p, t2: pt.t, p2: pt.p };
      onTool(tool, tool === 'fib' ? 'Glisse ou clique jusqu\'à l\'autre extrémité du mouvement.' : 'Glisse ou clique jusqu\'au second point.');
    });
    layer.addEventListener('pointermove', e => {
      if (!tool || (!stroke && !pending)) return;
      const [x, y] = at(e), pt = toPoint(x, y); if (!pt) return;
      if (stroke) { if (stroke.pts.length < 2000 && Math.hypot(x - lastXY[0], y - lastXY[1]) >= 2) { stroke.pts.push([pt.t, pt.p]); lastXY = [x, y]; renderDrawings(); } return; }
      preview.t2 = pt.t; preview.p2 = pt.p; renderDrawings();
    });
    const release = e => {
      if (stroke) { if (stroke.pts.length > 1) drawings.push(stroke); stroke = null; preview = null; save(); return; } // le crayon reste actif pour le trait suivant
      if (pending && downAt) { const [x, y] = at(e), far = Math.hypot(x - downAt[0], y - downAt[1]) > 6, pt = far ? toPoint(x, y) : null; downAt = null; if (pt) finish(pt); }
    };
    layer.addEventListener('pointerup', release); layer.addEventListener('pointercancel', () => { stroke = null; preview = null; renderDrawings(); });
    function save() { renderDrawings(); if (opts.saveDrawings) opts.saveDrawings(drawings); }
    const renderMarkers = renderDrawings; // les repères B et S sont dessinés sur le calque

    /* --- chargement de l'historique plus ancien quand on fait défiler vers la gauche --- */
    chart.timeScale().subscribeVisibleLogicalRangeChange(r => {
      lastRange = r;
      if (r && r.from < 12 && opts.onNeedMore) opts.onNeedMore();
      if (opts.onRange) opts.onRange(visibleBars());
    });
    function visibleBars() { if (!bars.length) return []; const r = lastRange || { from: 0, to: bars.length - 1 }; return bars.slice(Math.max(0, Math.floor(r.from)), Math.min(bars.length, Math.ceil(r.to) + 1)); }

    return {
      chart, candle,
      setTimeframe(t) { tf = t; chart.applyOptions({ timeScale: { timeVisible: t.sec < 86400 } }); },
      setBars(list, { keepView = false } = {}) {
        autoFit = false; bars = list; candle.setData(bars); if (style === 'line') applyStyle(); computeIndicators(); renderDrawings(); renderMarkers(); drawLegend(null);
        if (!keepView) { candle.priceScale().applyOptions({ autoScale: true }); chart.timeScale().resetTimeScale(); }
      },
      prepend(older) {
        if (!older.length) return 0;
        const first = bars[0] ? bars[0].time : Infinity, add = older.filter(b => b.time < first);
        if (!add.length) return 0;
        const r = chart.timeScale().getVisibleLogicalRange();
        bars = add.concat(bars); candle.setData(bars); if (style === 'line') applyStyle(); computeIndicators(); renderDrawings(); renderMarkers();
        if (r) chart.timeScale().setVisibleLogicalRange({ from: r.from + add.length, to: r.to + add.length });
        return add.length;
      },
      /* Prix en direct : met à jour la dernière bougie, ou en ouvre une nouvelle si la période est écoulée. */
      live(price) {
        if (!bars.length || price == null) return;
        const last = bars[bars.length - 1], nowLocal = Date.now() / 1000 + tz;
        if (tf.sec <= 86400 && !tf.agg && nowLocal >= last.time + tf.sec) {
          const start = Math.floor((Date.now() / 1000) / tf.sec) * tf.sec + tz;
          const nb = { time: start, open: last.close, high: Math.max(last.close, price), low: Math.min(last.close, price), close: price, volume: 0 };
          bars.push(nb); candle.update(nb);
        } else { last.close = price; last.high = Math.max(last.high, price); last.low = Math.min(last.low, price); candle.update(last); }
        if (style === 'line' && area) { const b = bars[bars.length - 1]; area.update({ time: b.time, value: b.close }); area.applyOptions(areaColors()); }
        computeIndicators(); drawLegend(null);
      },
      setIndicators(list) { enabled = new Set(list); computeIndicators(); drawLegend(null); },
      setDownColor(c) { downColor = c; if (style !== 'line') candle.applyOptions({ downColor: c, wickDownColor: c }); },
      /* 'line' : courbe pleine, 'candles' : bougies */
      setStyle(s) { s = s === 'line' ? 'line' : 'candles'; if (s === style) return; style = s; applyStyle(); renderDrawings(); },
      style: () => style,
      /* Affiche toute la période chargée, d'un bord à l'autre */
      fit() { autoFit = true; candle.priceScale().applyOptions({ autoScale: true }); chart.timeScale().fitContent(); },
      setDrawings(list) { drawings = (list || []).slice(); renderDrawings(); },
      undoDrawing() { drawings.pop(); save(); },
      clearDrawings() { drawings = []; save(); },
      setTool, tool: () => tool,
      setTrades(list) { trades = list || []; renderDrawings(); },
      /* Lignes de prix : entrée d'une position (avec son étiquette tag / sub), liquidation, TP, SL.
         list : [{ price, color, title, tag, sub }]. Rien n'est refait si la liste n'a pas changé. */
      setLines(list) {
        const s = JSON.stringify(list || []); if (s === lineSig) return; lineSig = s;
        lineObjs.splice(0).forEach(l => candle.removePriceLine(l)); posLines = list || [];
        posLines.forEach(l => lineObjs.push(candle.createPriceLine({ price: l.price, color: l.color, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: l.title || '' })));
        renderDrawings();
      },
      setTheme(dark) {
        const t = theme(dark); volDown = dark ? 'rgba(255,255,255,.2)' : 'rgba(18,18,18,.22)';
        chart.applyOptions({ layout: { textColor: t.text }, grid: { vertLines: { color: t.grid }, horzLines: { color: t.grid } }, crosshair: { vertLine: { color: t.cross, labelBackgroundColor: t.label }, horzLine: { color: t.cross, labelBackgroundColor: t.label } } });
        computeIndicators();
      },

      reset() { candle.priceScale().applyOptions({ autoScale: true }); chart.timeScale().resetTimeScale(); chart.timeScale().scrollToRealTime(); },
      visibleBars, bars: () => bars,
      remove() { chart.remove(); },
    };
  }

  /* Regroupe des bougies mensuelles en bougies annuelles. */
  function toYears(monthly) {
    const by = new Map();
    monthly.forEach(b => { const y = new Date(b.t).getUTCFullYear(), x = by.get(y); if (!x) by.set(y, { t: Date.UTC(y, 0, 1), o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }); else { x.h = Math.max(x.h, b.h); x.l = Math.min(x.l, b.l); x.c = b.c; x.v += b.v; } });
    return [...by.values()];
  }

  return { TFS, QUICK, INDICATORS, TOOLS, tfByKey, create, toYears };
})();
