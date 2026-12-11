/* Moneo : portefeuille virtuel valorisé aux prix du marché : positions, historique, répartition, débriefs pédagogiques. */
window.MoneoPortfolio = (function () {
  'use strict';
  const D = window.MoneoData, S = window.MoneoStore, M = window.MoneoMarket, U = window.MoneoUI;

  const CLASS_LABEL = { crypto: 'Crypto', spot: 'Crypto (spot)', stock: 'Actions', etf: 'ETF', index: 'Indices', commodity: 'Matières premières', forex: 'Devises', rates: 'Taux', cash: 'Liquidités' };
  const CLASS_COLOR = { stock: 'var(--ink)', etf: 'var(--green)', index: 'var(--green-light)', crypto: 'var(--gold)', spot: '#E8D28A', commodity: '#C9A27E', forex: '#9FB7D9', rates: '#B9A8D6', cash: 'var(--line-2)' };

  /* Rejoue les opérations jusqu'à l'instant `ts`. */
  /* Une opération Future (t.lev) ne bloque que la marge : taille de la position divisée par le levier.
     t.dir vaut 'long' (on gagne si le prix monte) ou 'short' (on gagne s'il baisse). side 'buy' ouvre ou renforce
     la position, side 'sell' la clôture. À la clôture, on récupère la marge plus le gain ou moins la perte, jamais moins que zéro. */
  function replay(trades, ts = Infinity) {
    let cash = S.capitalAt(ts); const pos = {}, lev = {}; // capital de départ et crédits reçus jusqu'à cet instant
    [...trades].sort((a, b) => a.ts - b.ts).filter(t => t.ts <= ts).forEach(t => {
      if (t.lev) {
        const p = lev[t.coin] || (lev[t.coin] = { qty: 0, cost: 0, margin: 0, dir: 1 });
        if (t.side === 'buy') { if (!p.qty) p.dir = t.dir === 'short' ? -1 : 1; const m = t.qty * t.price / t.lev; p.qty += t.qty; p.cost += t.qty * t.price; p.margin += m; cash -= m; }
        else { const q = Math.min(t.qty, p.qty), avg = p.qty ? p.cost / p.qty : 0, m = p.qty ? p.margin * q / p.qty : 0; cash += Math.max(0, m + p.dir * q * (t.price - avg)); p.qty -= q; p.cost -= q * avg; p.margin -= m; if (p.qty < 1e-9) { p.qty = 0; p.cost = 0; p.margin = 0; } }
        return;
      }
      const p = pos[t.coin] || (pos[t.coin] = { qty: 0, cost: 0 });
      if (t.side === 'buy') { p.qty += t.qty; p.cost += t.qty * t.price; cash -= t.qty * t.price; }
      else { const avg = p.qty ? p.cost / p.qty : 0; p.qty -= t.qty; p.cost -= t.qty * avg; cash += t.qty * t.price; if (p.qty < 1e-9) { p.qty = 0; p.cost = 0; } }
    });
    return { cash, pos, lev };
  }
  /* Valeur d'une position avec levier à un prix donné : la marge plus le gain ou moins la perte, au minimum zéro */
  const levValue = (p, price) => Math.max(0, p.margin + p.dir * p.qty * (price - p.cost / p.qty));
  /* Photo du portefeuille aux prix actuels (M.mids()). Une position avec levier porte lev, margin, liq et notional. */
  function snapshot() {
    const d = S.data(); if (!d) return null;
    const { cash, pos, lev } = replay(d.trades);
    const instOf = coin => M.get(coin) || { coin, symbol: coin, name: coin, cat: 'crypto', kind: 'perp' };
    const positions = Object.entries(pos).filter(([, p]) => p.qty > 0).map(([coin, p]) => {
      const inst = instOf(coin);
      const price = M.price(coin), known = price != null, value = known ? p.qty * price : p.cost, avg = p.cost / p.qty;
      return { coin, inst, qty: p.qty, avg, price: known ? price : avg, value, pnl: value - p.cost, pnlPct: value / p.cost - 1, known };
    });
    Object.entries(lev).filter(([, p]) => p.qty > 0).forEach(([coin, p]) => {
      const price = M.price(coin), known = price != null, avg = p.cost / p.qty, cur = known ? price : avg, value = levValue(p, cur);
      const o = (d.orders || {})[coin] || {};
      /* Seuil de liquidation : sous le prix d'entrée pour un long, au-dessus pour un short */
      positions.push({ coin, inst: instOf(coin), qty: p.qty, avg, price: cur, value, pnl: value - p.margin, pnlPct: value / p.margin - 1, known, lev: p.cost / p.margin, dir: p.dir < 0 ? 'short' : 'long', margin: p.margin, notional: p.qty * cur, liq: p.dir < 0 ? avg + p.margin / p.qty : Math.max(0, avg - p.margin / p.qty), tp: o.tp != null ? o.tp : null, sl: o.sl != null ? o.sl : null });
    });
    const invested = positions.reduce((s, p) => s + p.value, 0), total = cash + invested;
    positions.forEach(p => { p.weight = total ? p.value / total : 0; });
    positions.sort((a, b) => b.value - a.value);
    return { cash, positions, invested, total, pnlTotal: total - S.capital(), pnlPct: total / S.capital() - 1 };
  }
  /* Historique de la valeur sur `days` jours (asynchrone). Par défaut un point par jour à partir des bougies
     quotidiennes. Pour une échelle courte, on passe un pas plus fin : history(1, 15 * 60e3, '15m'). */
  async function history(days, step = 864e5, interval = '1d') {
    const d = S.data(), now = Date.now(), start = now - days * 864e5, rate = M.rate();
    const coins = [...new Set(d.trades.map(t => t.coin))];
    const closes = {};
    await Promise.all(coins.map(async c => { try { closes[c] = await M.candles(c, interval, start - Math.max(3 * 864e5, 48 * step), now); } catch (e) { closes[c] = []; } }));
    const closeAt = (c, ts) => { let v = null; for (const k of (closes[c] || [])) { if (k.t <= ts) v = k.c; else break; } if (v == null) { const mid = M.priceUSD(c); v = mid != null ? mid : null; } return v; };
    const out = [];
    for (let ts = start; ts < now; ts += step) {
      const { cash, pos, lev } = replay(d.trades, ts);
      let v = cash;
      Object.entries(pos).forEach(([c, p]) => { if (p.qty > 0) { const cl = closeAt(c, ts); v += p.qty * (cl != null ? cl * rate : p.cost / p.qty); } });
      Object.entries(lev).forEach(([c, p]) => { if (p.qty > 0) { const cl = closeAt(c, ts); v += cl != null ? levValue(p, cl * rate) : p.margin; } });
      out.push({ ts, value: v });
    }
    out.push({ ts: now, value: snapshot().total });
    return out;
  }
  /* Ordres de sortie d'une position Future : take profit (tp) et stop loss (sl), en prix dans la devise du compte */
  function setOrders(coin, o) { S.update(d => { d.orders = d.orders || {}; const tp = o && o.tp > 0 ? +o.tp : null, sl = o && o.sl > 0 ? +o.sl : null; if (tp == null && sl == null) delete d.orders[coin]; else d.orders[coin] = { tp, sl }; }); }
  /* Retire les ordres des actifs qui n'ont plus de position Future */
  function cleanOrders() { const d = S.data(); if (!d || !d.orders) return; const { lev } = replay(d.trades); const gone = Object.keys(d.orders).filter(c => !(lev[c] && lev[c].qty > 0)); if (gone.length) S.update(x => { gone.forEach(c => delete x.orders[c]); }); }
  /* Sorties automatiques des positions Future : liquidation quand la perte atteint la marge, stop loss, take profit.
     Renvoie les positions fermées, avec why ('liq', 'sl' ou 'tp') et at (prix de sortie), pour prévenir l'utilisateur. */
  function settle() {
    const snap = snapshot(); if (!snap) return [];
    const out = [];
    snap.positions.filter(p => p.lev && p.known).forEach(p => {
      const long = p.dir !== 'short'; let why = null, at = null;
      if (long ? (p.liq > 0 && p.price <= p.liq) : p.price >= p.liq) { why = 'liq'; at = p.liq; }
      else if (p.sl != null && (long ? p.price <= p.sl : p.price >= p.sl)) { why = 'sl'; at = p.sl; }
      else if (p.tp != null && (long ? p.price >= p.tp : p.price <= p.tp)) { why = 'tp'; at = p.tp; }
      if (!why) return;
      S.addTrade({ coin: p.coin, side: 'sell', qty: p.qty, price: Math.round(at * 1e6) / 1e6, priceUsd: M.priceUSD(p.coin), lev: Math.round(p.lev * 100) / 100, dir: p.dir, ...(why === 'liq' ? { liquidated: true } : { auto: why }) });
      out.push({ ...p, why, at, result: why === 'liq' ? -p.margin : (long ? 1 : -1) * p.qty * (at - p.avg) });
    });
    if (out.length) cleanOrders();
    return out;
  }  /* Début de mois : un compte qui a tout perdu (moins de 1 % du capital de départ) est recrédité.
     Vérifié une fois par mois, jamais le mois de création du compte. Renvoie le montant crédité, ou 0. */
  function monthlyRefill() {
    const d = S.data(), u = S.user(), snap = snapshot(); if (!d || !u || !snap || snap.positions.some(p => !p.known)) return 0;
    const now = new Date(), month = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    if (d.refillCheck === month) return 0;
    S.update(x => { x.refillCheck = month; });
    if ((u.createdAt || 0) >= +new Date(now.getFullYear(), now.getMonth(), 1) || snap.total > S.unit() * 0.01) return 0;
    S.addCredit('monthly', S.unit()); return S.unit();
  }
  const levLabel = l => 'x' + (Math.round(l * 10) / 10).toString().replace('.', ',');
  const dirLabel = p => p.dir === 'short' ? 'Short' : 'Long';
  const debriefAuto = p => `Ton ${p.why === 'tp' ? 'take profit' : 'stop loss'} sur ${p.inst.name} a été atteint à ${M.fmtPrice(p.at)}. Ta position ${dirLabel(p)} ${levLabel(p.lev)} est clôturée, avec ${p.result >= 0 ? 'un gain' : 'une perte'} de ${U.money(Math.abs(p.result))}, soit ${U.pct(p.margin ? p.result / p.margin : 0)} sur ta marge. ${p.why === 'sl' ? (p.result >= 0 ? 'Le stop loss a mis une partie de ton gain à l\'abri.' : 'Le stop loss a limité la perte avant la liquidation.') : 'Le take profit a encaissé le gain sans que tu aies à surveiller le prix.'} À lire : ${link('effet-de-levier')}.`;
  const debriefLiquidation = p => `Ta position ${dirLabel(p)} ${levLabel(p.lev)} sur ${p.inst.name} a été liquidée. Le prix est ${p.dir === 'short' ? 'monté' : 'descendu'} jusqu'à ${M.fmtPrice(p.liq)}, le seuil où la perte atteint toute la marge. Tu perds les ${U.money(p.margin)} que tu avais bloqués. Sans levier, le même mouvement t'aurait coûté ${U.share(1 / p.lev)} de ta mise. À lire : ${link('effet-de-levier')}.`;
  function firstTradeTs() { const d = S.data(); return d.trades.length ? Math.min(...d.trades.map(t => t.ts)) : Date.now(); }
  function allocation(snap) {
    const by = { cash: snap.cash };
    snap.positions.forEach(p => { by[p.inst.cat] = (by[p.inst.cat] || 0) + p.value; });
    return Object.keys(by).filter(k => by[k] > 0 || k === 'cash').map(k => ({ cls: k, label: CLASS_LABEL[k] || k, color: CLASS_COLOR[k] || 'var(--line-2)', value: by[k], pct: snap.total ? by[k] / snap.total : 0 }));
  }

  /* ---------- Débriefs pédagogiques ---------- */
  const link = (id, label) => { const c = D.courseById(id); return c ? `<a href="${c.href}">${label || c.title}</a>` : ''; };
  const isCrypto = inst => inst.cat === 'crypto' || inst.cat === 'spot';
  function debriefTrade(trade, before, after) {
    const inst = M.get(trade.coin) || { name: trade.coin, cat: 'crypto', symbol: trade.coin }, p = after.positions.find(x => x.coin === trade.coin && !x.lev), name = inst.name;
    const amount = U.money(trade.qty * trade.price), unit = M.unitOf(inst);
    if (trade.lev) {
      const lp = after.positions.find(x => x.coin === trade.coin && x.lev), bl = before.positions.find(x => x.coin === trade.coin && x.lev);
      const short = trade.dir === 'short';
      if (trade.side === 'buy' && short) return `Tu as ouvert un short de ${amount} sur ${name} avec un levier ${levLabel(trade.lev)}. Tu gagnes si le prix baisse et tu perds s'il monte. Tu as bloqué ${U.money(trade.qty * trade.price / trade.lev)} de marge. Si le prix monte à ${M.fmtPrice(lp ? lp.liq : trade.price * (1 + 1 / trade.lev))}, la position est liquidée et la marge est perdue. À lire : ${link('effet-de-levier')}.`;
      if (trade.side === 'buy') return `Tu as ouvert une position de ${amount} sur ${name} avec un levier ${levLabel(trade.lev)}. Tu n'as bloqué que ${U.money(trade.qty * trade.price / trade.lev)} de marge. Chaque variation de 1 % du prix fait bouger ta mise de ${U.share(trade.lev / 100)}. Si le prix descend à ${M.fmtPrice(lp ? lp.liq : trade.price * (1 - 1 / trade.lev))}, la position est liquidée et la marge est perdue. À lire : ${link('effet-de-levier')}.`;
      const res = bl ? (short ? -1 : 1) * (trade.price - bl.avg) * trade.qty : 0, mg = bl ? bl.margin * trade.qty / bl.qty : 0, move = bl ? trade.price / bl.avg - 1 : 0;
      return `Tu as clôturé ${U.qty(trade.qty)} ${unit} ${name} en ${short ? 'short' : 'long'}, pour ${res >= 0 ? 'un gain' : 'une perte'} de ${U.money(Math.abs(res))}, soit ${U.pct(mg ? res / mg : 0)} sur ta marge. Le prix n'a bougé que de ${U.pct(move)} : le levier a multiplié le résultat. À lire : ${link('effet-de-levier')}.`;
    }
    if (trade.side === 'buy') {
      if (!before.positions.length && before.cash === S.capital()) return `Ton premier achat : ${U.qty(trade.qty)} ${unit} ${name} pour ${amount}. Il te reste ${U.money(after.cash)}. Reviens dans quelques jours pour voir comment ça a bougé. À lire : ${link('investir-chaque-mois')}.`;
      if (p && p.weight > 0.5) return `${name} représente maintenant ${U.share(p.weight)} de ton portefeuille. S'il baisse de 10 %, tout ton portefeuille perd environ ${U.share(p.weight * 0.1, 1)}. À lire : ${link('diversifier')}.`;
      if (isCrypto(inst)) return `Tu as acheté du ${name} pour ${amount}. Une crypto peut bouger de 10 % en une journée. Si celle-ci chutait de 30 %, tu perdrais ${U.money(p.value * 0.3)}. À lire : ${link('crypto-bases-risques')}.`;
      if (inst.cat === 'commodity') return `Tu as acheté du ${name} pour ${amount}. Une matière première ne rapporte ni dividende ni intérêt, tu gagnes seulement si son prix monte. Elle bouge souvent différemment des actions. À lire : ${link('diversifier')}.`;
      if (inst.cat === 'index' || inst.cat === 'etf') return `Avec ${name}, tu achètes d'un coup un panier d'entreprises. Une mauvaise nouvelle sur l'une d'elles pèse peu. À lire : ${link('comprendre-les-etf')}.`;
      if (inst.cat === 'forex' || inst.cat === 'rates') return `Tu as acheté ${name} pour ${amount}. Les devises et les taux bougent avec les banques centrales et l'économie, pas avec les résultats d'une entreprise. À lire : ${link('risque-et-rendement')}.`;
      return `Tu as acheté ${U.qty(trade.qty)} action(s) ${name} pour ${amount}. Son prix va suivre les résultats et l'actualité de l'entreprise. À lire : ${link('quest-ce-quune-action')}.`;
    }
    const bp = before.positions.find(x => x.coin === trade.coin && !x.lev), realized = bp ? (trade.price - bp.avg) * trade.qty : 0;
    if (realized < 0) return `Tu as vendu ${U.qty(trade.qty)} ${name} à ${M.fmtPrice(trade.price)}, en dessous de ton prix d'achat moyen (${M.fmtPrice(bp.avg)}). Tu encaisses donc une perte de ${U.money(Math.abs(realized))}. Tant que tu ne vendais pas, cette perte n'était que sur le papier. À lire : ${link('risque-et-rendement')}.`;
    return `Tu as vendu ${U.qty(trade.qty)} ${name} à ${M.fmtPrice(trade.price)}, avec un gain de ${U.money(realized)}. Dans la vraie vie, c'est au moment de la vente que tu paies l'impôt : 30 % sur un compte-titres, 17,2 % dans un PEA de plus de 5 ans. À lire : ${link('fiscalite-des-placements')}.`;
  }
  /* Point sur le portefeuille (question « Analyse mon portefeuille » et retour après une absence). */
  function debriefNow(snap, since) {
    if (!snap.positions.length) return `Tu n'as encore rien acheté, ton portefeuille vaut ${U.money(snap.total)}. Choisis un actif et lance-toi avec une petite somme.`;
    const top = [...snap.positions].sort((a, b) => Math.abs(b.pnl) - Math.abs(a.pnl))[0], heavy = snap.positions[0];
    let txt = '';
    if (since) { const diff = snap.total - since.total, days = Math.max(1, Math.round((Date.now() - since.ts) / 864e5)); txt += `Depuis ta dernière visite il y a ${days} jour${days > 1 ? 's' : ''}, ton portefeuille a ${diff >= 0 ? 'gagné' : 'perdu'} ${U.money(Math.abs(diff))} (${U.pct(diff / since.total)}). `; }
    txt += `Il vaut ${U.money(snap.total)}, soit ${U.signed(snap.pnlTotal)} (${U.pct(snap.pnlPct)}) depuis le départ. `;
    const up = snap.positions.filter(p => p.pnl > 0).length, dn = snap.positions.length - up;
    if (snap.positions.length === 1) txt += `Tu n'as que ${heavy.inst.name}, donc ton portefeuille suit exactement son prix. ${isCrypto(heavy.inst) ? 'Avec une crypto, ça peut bouger fort.' : 'Ajouter un autre type d\'actif lisserait les variations.'} À lire : ${link('diversifier')}.`;
    else if (heavy.weight > 0.4) txt += `${heavy.inst.name} pèse ${U.share(heavy.weight)} du total, c'est lui qui fait bouger ton portefeuille. Ta plus grosse variation vient de ${top.inst.name} (${U.signed(top.pnl)}). À lire : ${link('diversifier')}.`;
    else txt += `${up} ligne${up > 1 ? 's sont' : ' est'} en gain et ${dn} en perte, elles se compensent en partie. Ta plus grosse variation vient de ${top.inst.name} (${U.signed(top.pnl)}).`;
    if (snap.pnlTotal < 0) txt += ` Une baisse ne devient une perte que si tu vends.`;
    return txt;
  }
  return { snapshot, history, allocation, firstTradeTs, settle, setOrders, cleanOrders, monthlyRefill, levLabel, dirLabel, debriefTrade, debriefLiquidation, debriefAuto, debriefNow, LEVERAGES: [2, 3, 5, 10], CLASS_LABEL, CLASS_COLOR };
})();
