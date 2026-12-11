/* Moneo : classement entre utilisateurs.
   Tout le monde part du même capital ; on compare donc des pourcentages, quelle que soit la devise.
   - Performance : évolution de la valeur du portefeuille sur la période.
   - Pire baisse : plus forte chute entre un sommet et un creux sur la période (valeurs quotidiennes).
   - Score Moneo = performance − ½ × pire baisse : on récompense le rendement, mais pas les montagnes russes.
   Compétition : chaque mois, les trois premiers du classement mensuel gagnent une récompense.
   Participants : les comptes créés dans ce navigateur, plus des profils de démonstration
   dont les portefeuilles sont valorisés aux vrais cours Hyperliquid. Une version en ligne demandera un serveur. */
window.MoneoLeaderboard = (function () {
  'use strict';
  const M = window.MoneoMarket, S = window.MoneoStore, FX = window.MoneoFX;
  const DAY = 864e5;

  /* Profils de démonstration (fictifs). Lina, Adam, Camille et Yanis reprennent les personas du projet. */
  const BOTS = [
    { id: 'lina', first: 'Lina', last: 'D', tag: 'Prudente', color: '#DDEFE4', days: 230, alloc: [['xyz:SP500', .35], ['xyz:GOLD', .15], ['xyz:TLT', .25]] },
    { id: 'adam', first: 'Adam', last: 'K', tag: 'ETF et un peu de Bitcoin', color: '#DFE5F0', days: 200, alloc: [['xyz:SP500', .5], ['xyz:XYZ100', .2], ['BTC', .1]] },
    { id: 'camille', first: 'Camille', last: 'R', tag: 'Très diversifiée', color: '#F0E7D3', days: 180, alloc: [['xyz:SP500', .3], ['xyz:GOLD', .15], ['ETH', .1], ['xyz:AAPL', .1], ['xyz:NVDA', .1], ['xyz:TLT', .1]] },
    { id: 'yanis', first: 'Yanis', last: 'B', tag: '100 % crypto', color: '#EFE9C9', days: 150, alloc: [['SOL', .4], ['DOGE', .3], ['kPEPE', .3]] },
    { id: 'ines', first: 'Inès', last: 'T', tag: 'Tech américaine', color: '#F6E3DC', days: 170, alloc: [['xyz:NVDA', .35], ['xyz:TSLA', .25], ['xyz:MSFT', .25]] },
    { id: 'hugo', first: 'Hugo', last: 'M', tag: 'Matières premières', color: '#EADCCB', days: 140, alloc: [['xyz:GOLD', .4], ['xyz:SILVER', .3], ['xyz:CL', .2]] },
    { id: 'sarah', first: 'Sarah', last: 'L', tag: 'Bitcoin et Ethereum', color: '#E8E0F0', days: 220, alloc: [['BTC', .5], ['ETH', .3]] },
    { id: 'mehdi', first: 'Mehdi', last: 'A', tag: 'Investit chaque mois', color: '#D9E9EC', days: 240, dca: { coin: 'xyz:SP500', every: 30, amount: 1200 } },
    { id: 'chloe', first: 'Chloé', last: 'P', tag: 'Cap sur l\'Asie', color: '#F4E1E8', days: 160, alloc: [['xyz:JP225', .4], ['xyz:TSM', .3], ['xyz:SMSN', .1]] },
    { id: 'tom', first: 'Tom', last: 'V', tag: 'Presque tout sur un jeton', color: '#E3E9D6', days: 100, alloc: [['HYPE', .6], ['BTC', .2]] },
    { id: 'jade', first: 'Jade', last: 'N', tag: 'Garde surtout du cash', color: '#E7E5DF', days: 200, alloc: [['xyz:SP500', .2], ['xyz:TLT', .2]] },
    { id: 'nathan', first: 'Nathan', last: 'G', tag: 'Memecoins', color: '#F2E8C6', days: 90, alloc: [['FARTCOIN', .5], ['WIF', .5]] },
  ];

  /* ---------- Périodes ---------- */
  function bounds(key, now = new Date()) {
    const y = now.getFullYear(), m = now.getMonth();
    if (key === 'week') { const d = new Date(y, m, now.getDate()); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); const e = new Date(d); e.setDate(d.getDate() + 7); return { start: +d, end: +e, label: 'Semaine du ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) }; }
    if (key === 'month') { const s = new Date(y, m, 1), e = new Date(y, m + 1, 1); return { start: +s, end: +e, label: s.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) }; }
    if (key === 'season') { const q = Math.floor(m / 3), s = new Date(y, q * 3, 1), e = new Date(y, q * 3 + 3, 1), last = new Date(y, q * 3 + 2, 1); const mo = d => d.toLocaleDateString('fr-FR', { month: 'long' }); return { start: +s, end: +e, label: `Saison ${q + 1}, de ${mo(s)} à ${mo(last)} ${y}` }; }
    return { start: 0, end: null, label: 'Depuis le début' };
  }
  const PERIODS = [['week', 'Semaine'], ['month', 'Mois'], ['season', 'Saison'], ['all', 'Depuis le début']];

  /* ---------- Cours quotidiens (cache 20 min) ---------- */
  const mem = {};
  async function closes(coin, from) {
    const key = 'moneo.lb.' + coin;
    if (mem[coin] && mem[coin].from <= from && Date.now() - mem[coin].at < 20 * 60e3) return mem[coin].data;
    try { const c = JSON.parse(sessionStorage.getItem(key) || 'null'); if (c && c.from <= from && Date.now() - c.at < 20 * 60e3) { mem[coin] = c; return c.data; } } catch (e) { /* ignore */ }
    let data = [];
    try { data = (await M.candles(coin, '1d', from, Date.now())).map(k => ({ t: k.t, c: k.c })); } catch (e) { data = []; }
    const rec = { at: Date.now(), from, data }; mem[coin] = rec;
    try { sessionStorage.setItem(key, JSON.stringify(rec)); } catch (e) { /* ignore */ }
    return data;
  }
  function closeAt(series, ts) { let v = null; for (const k of series) { if (k.t <= ts) v = k.c; else break; } return v ?? (series[0] ? series[0].c : null); }

  /* ---------- Participants ---------- */
  function botTrades(b, cs, now) {
    const trades = [], startTs = now - b.days * DAY, cap = 10000;
    if (b.dca) {
      for (let ts = startTs; ts < now; ts += b.dca.every * DAY) { const p = closeAt(cs[b.dca.coin] || [], ts); if (p) trades.push({ ts, coin: b.dca.coin, side: 'buy', qty: b.dca.amount / p, price: p }); }
    } else {
      b.alloc.forEach(([coin, w]) => { const p = closeAt(cs[coin] || [], startTs); if (p) trades.push({ ts: startTs, coin, side: 'buy', qty: cap * w / p, price: p }); });
    }
    return trades;
  }
  async function participants() {
    await M.init();
    const now = Date.now(), accounts = S.allAccounts(), mine = (accounts.find(a => a.me) || {}).profile || {};
    /* Amis : les comptes liés au mien par un lien de parrainage */
    const isFriend = p => !!((p.referredBy && p.referredBy === mine.refCode) || (mine.referredBy && mine.referredBy === p.refCode) || (mine.referredBy && mine.referredBy === p.referredBy));
    const earliest = Math.min(now - 245 * DAY, bounds('season').start - 5 * DAY, ...accounts.flatMap(a => (a.data.trades || []).map(t => t.ts - 3 * DAY)));
    const coins = new Set();
    BOTS.forEach(b => (b.dca ? [[b.dca.coin]] : b.alloc).forEach(([c]) => { if (M.get(c)) coins.add(c); }));
    accounts.forEach(a => (a.data.trades || []).forEach(t => coins.add(t.coin)));
    const cs = {}; await Promise.all([...coins].map(async c => { cs[c] = await closes(c, earliest); }));
    const list = BOTS.map(b => ({ id: 'bot:' + b.id, name: b.first + ' ' + b.last + '.', initials: b.first[0] + b.last, color: b.color, tag: b.tag, demo: true, start: 10000, unit: 1, trades: botTrades(b, cs, now) }));
    accounts.forEach(a => {
      const p = a.profile, friend = !a.me && isFriend(p);
      if (!a.me && !friend && !(a.data.trades || []).length) return;
      list.push({ friend, credits: a.data.credits || [], id: 'acc:' + a.email, name: p.firstName + (p.lastName ? ' ' + p.lastName[0] + '.' : ''), initials: (p.firstName[0] + (p.lastName || ' ')[0]).trim().toUpperCase(), color: '#CFE8D8', tag: friend ? 'Ami' : 'Ce navigateur', demo: false, me: a.me, start: a.data.start || 10000, unit: FX.perUSD(a.data.ccy || 'EUR'), trades: a.data.trades || [] });
    });
    return { list, cs, now };
  }

  /* Valeur d'un participant à l'instant ts (prix de clôture) ou maintenant (prix en direct). */
  function valueAt(p, ts, cs, live) {
    let cash = p.start + (p.credits || []).reduce((s, c) => s + (c.ts <= ts ? c.amount : 0), 0); const pos = {};
    const fut = {}; // positions Future : marge bloquée, sens long ou short
    p.trades.filter(t => t.ts <= ts).sort((a, b) => a.ts - b.ts).forEach(t => {
      if (t.lev) {
        const x = fut[t.coin] || (fut[t.coin] = { qty: 0, cost: 0, margin: 0, dir: 1 });
        if (t.side === 'buy') { if (!x.qty) x.dir = t.dir === 'short' ? -1 : 1; const m = t.qty * t.price / t.lev; x.qty += t.qty; x.cost += t.qty * t.price; x.margin += m; cash -= m; }
        else { const q = Math.min(t.qty, x.qty), avg = x.qty ? x.cost / x.qty : 0, m = x.qty ? x.margin * q / x.qty : 0; cash += Math.max(0, m + x.dir * q * (t.price - avg)); x.qty -= q; x.cost -= q * avg; x.margin -= m; }
        return;
      }
      const x = pos[t.coin] || (pos[t.coin] = { qty: 0, cost: 0 });
      if (t.side === 'buy') { x.qty += t.qty; x.cost += t.qty * t.price; cash -= t.qty * t.price; }
      else { const avg = x.qty ? x.cost / x.qty : 0; x.qty -= t.qty; x.cost -= t.qty * avg; cash += t.qty * t.price; }
    });
    let v = cash; const parts = [];
    Object.entries(pos).forEach(([coin, x]) => {
      if (x.qty <= 1e-12) return;
      const usd = live ? (M.priceUSD(coin) ?? closeAt(cs[coin] || [], ts)) : closeAt(cs[coin] || [], ts);
      const val = usd != null ? x.qty * usd * p.unit : x.cost; v += val; parts.push({ coin, val });
    });
    Object.entries(fut).forEach(([coin, x]) => {
      if (x.qty <= 1e-12) return;
      const usd = live ? (M.priceUSD(coin) ?? closeAt(cs[coin] || [], ts)) : closeAt(cs[coin] || [], ts);
      const val = usd != null ? Math.max(0, x.margin + x.dir * (x.qty * usd * p.unit - x.cost)) : x.margin; v += val; parts.push({ coin, val });
    });
    return { v, parts: parts.sort((a, b) => b.val - a.val) };
  }

  /* ---------- Classement d'une période ---------- */
  async function compute(periodKey, metric = 'score') {
    const { list, cs, now } = await participants();
    const b = bounds(periodKey);
    const rows = list.map(p => {
      const first = p.trades.length ? Math.min(...p.trades.map(t => t.ts)) : now;
      const from = periodKey === 'all' ? 0 : b.start;
      const vStart = periodKey === 'all' ? p.start : valueAt(p, from, cs, false).v;
      const pts = [vStart];
      for (let ts = Math.max(from, first - DAY) + DAY; ts < now; ts += DAY) pts.push(valueAt(p, ts, cs, false).v);
      const live = valueAt(p, now, cs, true); pts.push(live.v);
      let peak = pts[0], dd = 0; pts.forEach(v => { peak = Math.max(peak, v); dd = Math.max(dd, peak ? (peak - v) / peak : 0); });
      /* Les crédits reçus pendant la période (recharge, parrainage, bonus) ne comptent pas comme un gain */
      const flows = (p.credits || []).reduce((s, c) => s + (c.ts > from && c.ts <= now ? c.amount : 0), 0), base = vStart + flows;
      const perf = base > 0 ? (live.v - base) / base : 0;
      return { ...p, perf, dd, score: perf * 100 - 50 * dd, value: live.v, top: live.parts.slice(0, 3).map(x => x.coin), active: p.trades.some(t => t.ts <= now) };
    });
    const key = metric === 'perf' ? 'perf' : 'score';
    rows.sort((a, b2) => (b2.active - a.active) || b2[key] - a[key]);
    rows.forEach((r, i) => { r.rank = i + 1; });
    return { rows, me: rows.find(r => r.me), bounds: b, period: periodKey, metric: key };
  }

  /* Compte à rebours jusqu'à la fin de la période */
  function remaining(b) { if (!b.end) return null; const ms = Math.max(0, b.end - Date.now()); return { d: Math.floor(ms / DAY), h: Math.floor(ms % DAY / 36e5), m: Math.floor(ms % 36e5 / 6e4) }; }

  /* Compétition du mois : les trois premiers du classement mensuel sont récompensés (lots réglés dans config.js) */
  function rewards() { const r = ((window.MoneoConfig || {}).competition || {}).rewards; return Array.isArray(r) ? r.slice(0, 3).map(x => String(x || '')) : []; }

  return { PERIODS, bounds, compute, remaining, rewards, BOTS };
})();
