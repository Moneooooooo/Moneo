/* Moneo : données de marché en direct (API publique Hyperliquid, sans clé).
   - Liste de tous les instruments : perpétuels crypto, marchés HIP-3 (actions, indices, matières premières, devises), spot.
   - Prix « mid » rafraîchis en continu, convertis dans la devise de l'utilisateur (voir currency.js).
   - Bougies pour les graphiques. Logos servis par Hyperliquid.
   Dans Moneo, les achats sont simulés au prix de référence, sans levier ni frais : c'est un outil pédagogique. */
window.MoneoMarket = (function () {
  'use strict';
  const CFG = window.MoneoConfig.market;
  const post = b => fetch(CFG.api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => { if (!r.ok) throw new Error('Hyperliquid HTTP ' + r.status); return r.json(); });

  const CATS = { crypto: 'Cryptos', stock: 'Actions', preipo: 'Pré-IPO', etf: 'ETF', index: 'Indices', commodity: 'Matières premières', forex: 'Devises', rates: 'Taux', spot: 'Jetons spot' };
  const CAT_ORDER = ['crypto', 'stock', 'etf', 'index', 'commodity', 'forex', 'rates', 'preipo', 'spot'];
  /* Une phrase d'explication par catégorie, affichée en tête de section dans Trade. */
  const CAT_DESC = {
    crypto: 'Monnaies numériques, cotées 24h/24. Les actifs les plus volatils.',
    stock: "Parts d'entreprises cotées en Bourse, échangées aux heures d'ouverture.",
    preipo: "Entreprises pas encore en Bourse : prix très spéculatifs, peu d'échanges.",
    etf: "Paniers d'actions ou d'obligations achetés en une seule fois.",
    index: 'Un marché entier résumé en un seul chiffre.',
    commodity: "Or, pétrole, métaux : ils suivent l'offre et la demande mondiales.",
    forex: "Le prix d'une monnaie face au dollar américain.",
    rates: "Les taux d'intérêt des emprunts de l'État américain.",
    spot: 'Petits jetons crypto, souvent très peu échangés.',
  };
  /* Sous-groupes, pour ranger les grandes catégories. */
  const SUB = {};
  const sub = (label, list) => list.split(' ').forEach(s => { SUB[s] = label; });
  sub('Principales', 'BTC ETH SOL XRP BNB DOGE ADA HYPE LINK AVAX TRX LTC BCH DOT XLM SUI TON NEAR APT XMR ZEC HBAR ETC UNI AAVE ATOM ALGO ICP FIL PAXG');
  sub('Memecoins', 'kPEPE kSHIB kBONK kFLOKI kLUNC kNEIRO WIF POPCAT MEME TURBO BRETT GOAT MOODENG PNUT PENGU FARTCOIN TRUMP MELANIA SPX BOME HMSTR CASHCAT USELESS PUMP CHILLGUY MEW PEOPLE');
  sub('Tech et IA', 'AAPL MSFT GOOGL AMZN META NFLX ORCL PLTR TSLA IBM DELL NOW NET CRWD RDDT ZM EBAY CRWV NBIS IREN ACN TTWO RKLB');
  sub('Semi-conducteurs', 'NVDA AMD INTC MU TSM ASML AVGO QCOM AMAT LRCX MRVL ARM SKHX SKHY SMSN SNDK WDC KIOXIA UMC CAMBRICON CXMT GIGADEV DRAM LITE COHR CRDO TER AAOI GLW');
  sub('Crypto en Bourse', 'COIN MSTR HOOD CRCL BMNR CIFR');
  sub('Asie', 'BABA SOFTBANK HYUNDAI XIAOMI TCNT RELIANCE JIO UNITREE MINIMAX ZHIPU');
  sub('Matières précieuses', 'GOLD SILVER PLATINUM PALLADIUM');
  sub('Énergie et métaux', 'CL BRENTOIL NATGAS COPPER ALUMINIUM HO');
  const PREIPO = ['OAI', 'ANTH', 'SPCX', 'OURA'];
  /* Noms lisibles et catégories des marchés HIP-3 et de quelques cryptos. Inconnu : symbole brut, catégorie « Actions ». */
  const NAMES = {
    BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana', XRP: 'XRP', DOGE: 'Dogecoin', ADA: 'Cardano', AVAX: 'Avalanche', LINK: 'Chainlink', DOT: 'Polkadot', LTC: 'Litecoin', BCH: 'Bitcoin Cash', TRX: 'Tron', BNB: 'BNB', TON: 'Toncoin', HYPE: 'Hyperliquid', SUI: 'Sui', APT: 'Aptos', NEAR: 'Near', ARB: 'Arbitrum', OP: 'Optimism', UNI: 'Uniswap', AAVE: 'Aave', ATOM: 'Cosmos', XLM: 'Stellar', HBAR: 'Hedera', FIL: 'Filecoin', ETC: 'Ethereum Classic', XMR: 'Monero', ZEC: 'Zcash', ALGO: 'Algorand', ICP: 'Internet Computer', PAXG: 'PAX Gold (or tokenisé)', TAO: 'Bittensor', RENDER: 'Render', INJ: 'Injective', TIA: 'Celestia', PEPE: 'Pepe', SHIB: 'Shiba Inu', BONK: 'Bonk', FLOKI: 'Floki', WIF: 'dogwifhat', TRUMP: 'Official Trump', ENA: 'Ethena', ONDO: 'Ondo', PENDLE: 'Pendle', JUP: 'Jupiter', WLD: 'Worldcoin', FET: 'Fetch.ai', KAS: 'Kaspa', STX: 'Stacks', SEI: 'Sei', PURR: 'Purr',
    TSLA: 'Tesla', NVDA: 'Nvidia', HOOD: 'Robinhood', INTC: 'Intel', PLTR: 'Palantir', COIN: 'Coinbase', META: 'Meta', AAPL: 'Apple', MSFT: 'Microsoft', ORCL: 'Oracle', GOOGL: 'Alphabet (Google)', AMZN: 'Amazon', AMD: 'AMD', MU: 'Micron', SNDK: 'Sandisk', MSTR: 'Strategy (MicroStrategy)', CRCL: 'Circle', NFLX: 'Netflix', COST: 'Costco', LLY: 'Eli Lilly', SKHX: 'SK Hynix', TSM: 'TSMC', RIVN: 'Rivian', BABA: 'Alibaba', SMSN: 'Samsung', CRWV: 'CoreWeave', GME: 'GameStop', SOFTBANK: 'SoftBank', HYUNDAI: 'Hyundai', KIOXIA: 'Kioxia', HIMS: 'Hims & Hers', DKNG: 'DraftKings', LITE: 'Lumentum', BX: 'Blackstone', MRVL: 'Marvell', RKLB: 'Rocket Lab', ZM: 'Zoom', EBAY: 'eBay', ARM: 'Arm', ASML: 'ASML', BB: 'BlackBerry', DELL: 'Dell', IBM: 'IBM', AVGO: 'Broadcom', NOW: 'ServiceNow', NBIS: 'Nebius', WDC: 'Western Digital', NOK: 'Nokia', BE: 'Bloom Energy', QCOM: 'Qualcomm', AMAT: 'Applied Materials', GEV: 'GE Vernova', IREN: 'IREN', NET: 'Cloudflare', CRWD: 'CrowdStrike', RDDT: 'Reddit', AAOI: 'Applied Optoelectronics', MRNA: 'Moderna', BMNR: 'Bitmine', CVX: 'Chevron', LRCX: 'Lam Research', UMC: 'UMC', GLW: 'Corning', RELIANCE: 'Reliance Industries', JIO: 'Jio', TTWO: 'Take-Two', COHR: 'Coherent', CRDO: 'Credo', VST: 'Vistra', TER: 'Teradyne', CIEN: 'Ciena', MELI: 'MercadoLibre', SMCI: 'Supermicro', SOFI: 'SoFi', CIFR: 'Cipher Mining', SHEIN: 'Shein', OAI: 'OpenAI (pré-IPO)', ANTH: 'Anthropic (pré-IPO)', IONQ: 'IonQ', GPRO: 'GoPro', XIAOMI: 'Xiaomi', SPCX: 'SpaceX (pré-IPO)', USAR: 'USA Rare Earth', OURA: 'Oura (pré-IPO)', TWST: 'Twist Bioscience', ACN: 'Accenture', UNITREE: 'Unitree', MINIMAX: 'MiniMax', ZHIPU: 'Zhipu AI', CAMBRICON: 'Cambricon',
    XYZ100: 'XYZ 100 (indice tech US)', SP500: 'S&P 500', JP225: 'Nikkei 225', KR200: 'Kospi 200', NIFTY: 'Nifty 50', TOTAL2: 'Capitalisation crypto hors BTC', OTHERS: 'Capitalisation crypto hors top 10', BTCD: 'Dominance du Bitcoin', BVIV: 'Volatilité du Bitcoin',
    GOLD: 'Or', SILVER: 'Argent', HO: 'Fioul domestique', CL: 'Pétrole WTI', BRENTOIL: 'Pétrole Brent', COPPER: 'Cuivre', NATGAS: 'Gaz naturel', PLATINUM: 'Platine', PALLADIUM: 'Palladium', ALUMINIUM: 'Aluminium',
    JPY: 'Yen japonais', EUR: 'Euro', GBP: 'Livre sterling',
    EWY: 'ETF Corée du Sud', EWJ: 'ETF Japon', EWZ: 'ETF Brésil', EWT: 'ETF Taïwan', XLE: 'ETF Énergie US', SMH: 'ETF Semi-conducteurs', SOXL: 'ETF Semi-conducteurs ×3', MAGS: 'ETF Magnificent 7', XBI: 'ETF Biotech', TLT: 'ETF Obligations US 20 ans', URNM: 'ETF Uranium', GDX: 'ETF Mines d\'or', IGV: 'ETF Logiciels',
    '10Y': 'Taux US 10 ans', '30Y': 'Taux US 30 ans', '2Y': 'Taux US 2 ans',
  };
  const CAT_OF = {};
  ['XYZ100', 'SP500', 'JP225', 'KR200', 'NIFTY', 'TOTAL2', 'OTHERS', 'BTCD', 'BVIV'].forEach(s => CAT_OF[s] = 'index');
  ['GOLD', 'SILVER', 'CL', 'BRENTOIL', 'COPPER', 'NATGAS', 'PLATINUM', 'PALLADIUM', 'ALUMINIUM', 'HO'].forEach(s => CAT_OF[s] = 'commodity');
  ['JPY', 'EUR', 'GBP'].forEach(s => CAT_OF[s] = 'forex');
  ['EWY', 'EWJ', 'EWZ', 'EWT', 'XLE', 'SMH', 'SOXL', 'MAGS', 'XBI', 'TLT', 'URNM', 'GDX', 'IGV'].forEach(s => CAT_OF[s] = 'etf');
  ['10Y', '30Y', '2Y'].forEach(s => CAT_OF[s] = 'rates');

  let universe = null, byCoin = {}, mids = {}, midsAt = 0, spotKeyToPair = {};
  const FX = window.MoneoFX;

  function describe(coin, dex, kind) {
    const sym = coin.includes(':') ? coin.split(':')[1] : coin.split('/')[0];
    const k = sym.startsWith('k') && sym.length > 2 && sym[1] === sym[1].toUpperCase() ? sym.slice(1) : sym;
    let cat = kind === 'spot' ? 'spot' : dex ? (CAT_OF[k] || 'stock') : 'crypto';
    if (dex && ['TOTAL2', 'OTHERS', 'BTCD', 'BVIV'].includes(k)) cat = 'index';
    if (dex && PREIPO.includes(k)) cat = 'preipo';
    const group = kind === 'spot' ? '' : (SUB[sym] || SUB[k] || '');
    const name = (NAMES[k] || k) + (k !== sym ? ' (×1000)' : '');
    return { coin, symbol: sym, name, cat, group, dex: dex || '', kind };
  }

  async function loadUniverse() {
    if (universe) return universe;
    try { const c = JSON.parse(sessionStorage.getItem('moneo.universe.v4') || 'null'); if (c && Date.now() - c.at < 10 * 60e3) { universe = c.list; spotKeyToPair = c.spot; index(); return universe; } } catch (e) { /* ignore */ }
    const [meta, spot, ...dexMetas] = await Promise.all([post({ type: 'meta' }), post({ type: 'spotMeta' }), ...CFG.dexs.map(d => post({ type: 'meta', dex: d }).catch(() => ({ universe: [] })))]);
    const list = [];
    meta.universe.filter(u => !u.isDelisted).forEach(u => list.push({ ...describe(u.name, '', 'perp'), szDecimals: u.szDecimals }));
    dexMetas.forEach((m, i) => (m.universe || []).filter(u => !u.isDelisted).forEach(u => list.push({ ...describe(u.name, CFG.dexs[i], 'perp'), szDecimals: u.szDecimals })));
    const tok = {}; spot.tokens.forEach(t => { tok[t.index] = t; });
    spotKeyToPair = {};
    spot.universe.forEach(p => { const base = tok[p.tokens[0]], quote = tok[p.tokens[1]]; if (!base || !quote) return; const pair = base.name + '/' + quote.name; spotKeyToPair[p.name] = pair; list.push({ ...describe(pair, '', 'spot'), midKey: p.name, szDecimals: base.szDecimals }); });
    universe = list; index();
    try { sessionStorage.setItem('moneo.universe.v4', JSON.stringify({ at: Date.now(), list, spot: spotKeyToPair })); } catch (e) { /* ignore */ }
    return universe;
  }
  function index() { byCoin = {}; universe.forEach(i => { byCoin[i.coin] = i; }); }

  async function refreshMids() {
    const [main, ...dx] = await Promise.all([post({ type: 'allMids' }), ...CFG.dexs.map(d => post({ type: 'allMids', dex: d }).catch(() => ({})))]);
    const out = {};
    Object.entries(main).forEach(([k, v]) => { out[k.startsWith('@') ? (spotKeyToPair[k] || k) : k] = +v; });
    dx.forEach(m => Object.entries(m).forEach(([k, v]) => { out[k] = +v; }));
    mids = out; midsAt = Date.now();
    return mids;
  }
  /* Prix d'il y a 24 h (prevDayPx) pour afficher la variation du jour. */
  let prevDay = {};
  async function loadDayChanges(dexs = ['xyz']) {
    const res = await Promise.all([post({ type: 'metaAndAssetCtxs' }).catch(() => null), ...dexs.map(d => post({ type: 'metaAndAssetCtxs', dex: d }).catch(() => null))]);
    res.forEach(r => { if (!r) return; const [meta, ctxs] = r; meta.universe.forEach((u, i) => { const c = ctxs[i]; if (c && +c.prevDayPx) prevDay[u.name] = +c.prevDayPx; }); });
    return prevDay;
  }
  const change24 = coin => prevDay[coin] && mids[coin] != null ? mids[coin] / prevDay[coin] - 1 : null;
  async function init() { await Promise.all([loadUniverse(), FX.load()]); await refreshMids(); }

  const priceUSD = coin => mids[coin];
  /* Prix dans la devise de l'utilisateur */
  const price = coin => mids[coin] != null ? mids[coin] * FX.perUSD() : undefined;
  const get = coin => byCoin[coin];
  /* Actifs mis en avant (ordre d'affichage sans recherche) */
  const POPULAR = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'HYPE', 'LINK', 'AVAX', 'xyz:AAPL', 'xyz:NVDA', 'xyz:TSLA', 'xyz:MSFT', 'xyz:AMZN', 'xyz:GOOGL', 'xyz:META', 'xyz:NFLX', 'xyz:ASML', 'xyz:TSM', 'xyz:SP500', 'xyz:XYZ100', 'xyz:JP225', 'xyz:GOLD', 'xyz:SILVER', 'xyz:CL', 'xyz:BRENTOIL', 'xyz:COPPER', 'xyz:EUR', 'xyz:GBP', 'xyz:JPY', 'xyz:MAGS', 'xyz:SMH', 'xyz:TLT'];
  const rank = coin => { const i = POPULAR.indexOf(coin); return i < 0 ? 999 : i; };
  function search(q, cat) {
    const s = (q || '').trim().toLowerCase();
    return universe.filter(i => (!cat || i.cat === cat) && (!s || i.symbol.toLowerCase().includes(s) || i.name.toLowerCase().includes(s) || i.coin.toLowerCase().includes(s)))
      .sort((a, b) => { const exact = i => s && (i.symbol.toLowerCase() === s || i.name.toLowerCase().split(' (')[0] === s) ? 0 : 1, sa = exact(a), sb = exact(b); return sa - sb || rank(a.coin) - rank(b.coin) || CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat) || a.symbol.localeCompare(b.symbol); });
  }
  /* Résultats rangés par catégorie, puis par sous-groupe (« Les plus suivis » d'abord). */
  function groups(q, cat) {
    const list = search(q, cat), out = [];
    CAT_ORDER.forEach(c => { const items = list.filter(i => i.cat === c); if (items.length) out.push({ cat: c, label: CATS[c], desc: CAT_DESC[c], items }); });
    if (q && list.length) { const top = list[0], s = q.trim().toLowerCase(); if (top.symbol.toLowerCase() === s || top.name.toLowerCase().split(' (')[0] === s) out.sort((a, b) => (b.cat === top.cat) - (a.cat === top.cat)); }
    return out;
  }
  function subgroups(items) {
    const pop = items.filter(i => rank(i.coin) < 999), rest = items.filter(i => rank(i.coin) === 999), by = {};
    rest.forEach(i => { const g = i.group || 'Autres'; (by[g] = by[g] || []).push(i); });
    const keys = Object.keys(by).sort((a, b) => (a === 'Autres') - (b === 'Autres') || by[b].length - by[a].length);
    const out = []; if (pop.length) out.push({ label: 'Les plus suivis', items: pop });
    keys.forEach(k => out.push({ label: k === 'Autres' && keys.length === 1 && !pop.length ? 'De A à Z' : k, items: by[k] }));
    return out;
  }
  async function candles(coin, interval, startTime, endTime) {
    const inst = byCoin[coin]; const key = inst && inst.midKey ? inst.midKey : coin;
    const raw = await post({ type: 'candleSnapshot', req: { coin: key, interval, startTime, endTime } });
    return (raw || []).map(c => ({ t: c.t, T: c.T, o: +c.o, h: +c.h, l: +c.l, c: +c.c, v: +c.v }));
  }
  const icon = coin => { const i = byCoin[coin]; const key = i && i.kind === 'spot' ? i.symbol : coin; return 'https://app.hyperliquid.xyz/coins/' + encodeURIComponent(key) + '.svg'; };
  function iconHTML(coin, size = 30) { const i = byCoin[coin]; const letter = (i ? i.symbol : coin)[0]; return `<span class="coin-ico" style="width:${size}px;height:${size}px"><i>${letter}</i><img src="${icon(coin)}" alt="" loading="lazy" onerror="this.remove()"></span>`; }

  /* Formats adaptés aux prix crypto (très petits) comme aux indices (très grands). */
  const nb = s => s.replace(/ | /g, ' ');
  function fmtPrice(v, ccy = FX.sym()) {
    if (v == null || isNaN(v)) return '';
    const dec = v >= 1000 ? 0 : v >= 100 ? 2 : v >= 1 ? 2 : v >= 0.01 ? 4 : v >= 0.0001 ? 6 : 8;
    return nb(v.toLocaleString('fr-FR', { minimumFractionDigits: v >= 1000 ? 0 : 2, maximumFractionDigits: dec })) + (ccy ? ' ' + ccy : '');
  }
  const unitOf = inst => inst.cat === 'crypto' || inst.cat === 'spot' ? inst.symbol : inst.cat === 'stock' || inst.cat === 'etf' || inst.cat === 'preipo' ? 'action(s)' : 'unité(s)';

  /* Liste de base de l'offre gratuite : les actifs « les plus suivis ». Le reste est réservé à Premium. */
  const isBase = coin => rank(coin) < 999;
  return { CATS, CAT_ORDER, CAT_DESC, isBase, groups, subgroups, loadDayChanges, change24, init, loadUniverse, refreshMids, get, search, candles, icon, iconHTML, priceUSD, price, priceEUR: price, fmtPrice, unitOf, rate: () => FX.perUSD(), mids: () => mids, midsAt: () => midsAt, universe: () => universe };
})();
