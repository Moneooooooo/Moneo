/* Moneo : devises et régions.
   Les prix de marché sont en dollars (Hyperliquid). Chaque compte a une devise d'affichage et de comptabilité ;
   les taux viennent d'open.er-api.com (repli : frankfurter.dev, puis une table fixe), mis en cache 6 h.
   Les visiteurs non connectés choisissent leur devise dans l'en-tête (préférence du navigateur). */
window.MoneoFX = (function () {
  'use strict';
  /* Devises proposées : symbole et décimales. Le capital de départ vaut 10 000 € partout :
     dans une autre devise, c'est ce montant converti au taux du jour puis arrondi (voir startFor).
     La valeur start ci-dessous ne sert que de repli si aucun taux n'est connu. */
  const START_EUR = 10000;
  const CCY = {
    EUR: { sym: '€', name: 'Euro', dec: 2, start: 10000 },
    USD: { sym: '$', name: 'Dollar américain', dec: 2, start: 10000 },
    GBP: { sym: '£', name: 'Livre sterling', dec: 2, start: 10000 },
    CHF: { sym: 'CHF', name: 'Franc suisse', dec: 2, start: 10000 },
    CAD: { sym: '$ CA', name: 'Dollar canadien', dec: 2, start: 15000 },
    XOF: { sym: 'FCFA', name: 'Franc CFA (UEMOA)', dec: 0, start: 6500000 },
    XAF: { sym: 'FCFA', name: 'Franc CFA (CEMAC)', dec: 0, start: 6500000 },
    MAD: { sym: 'DH', name: 'Dirham marocain', dec: 2, start: 100000 },
    TND: { sym: 'DT', name: 'Dinar tunisien', dec: 2, start: 30000 },
    JPY: { sym: '¥', name: 'Yen japonais', dec: 0, start: 1500000 },
  };
  /* Régions : une même devise peut couvrir plusieurs pays. */
  const REGIONS = [
    { code: 'FR', label: 'France, Belgique, Luxembourg', ccy: 'EUR' },
    { code: 'CH', label: 'Suisse', ccy: 'CHF' },
    { code: 'CA', label: 'Canada, Québec', ccy: 'CAD' },
    { code: 'US', label: 'États-Unis', ccy: 'USD' },
    { code: 'GB', label: 'Royaume-Uni', ccy: 'GBP' },
    { code: 'UEMOA', label: "Afrique de l'Ouest (Sénégal, Côte d'Ivoire)", ccy: 'XOF' },
    { code: 'CEMAC', label: 'Afrique centrale (Cameroun, Gabon)', ccy: 'XAF' },
    { code: 'MA', label: 'Maroc', ccy: 'MAD' },
    { code: 'TN', label: 'Tunisie', ccy: 'TND' },
    { code: 'JP', label: 'Japon', ccy: 'JPY' },
  ];
  /* Taux de repli (unités de devise pour 1 $), utilisés seulement si les API sont injoignables. */
  const FALLBACK = { USD: 1, EUR: 0.92, GBP: 0.77, CHF: 0.85, CAD: 1.42, XOF: 603.5, XAF: 603.5, MAD: 9.2, TND: 2.95, JPY: 160 };
  const CFA_PER_EUR = 655.957; // parité fixe du franc CFA

  let rates = { ...FALLBACK }, ratesAt = 0, source = 'table de repli';
  try { const c = JSON.parse(localStorage.getItem('moneo.fx') || 'null'); if (c && c.rates) { rates = { ...FALLBACK, ...c.rates }; ratesAt = c.at; source = c.source || source; } } catch (e) { /* ignore */ }

  async function load() {
    if (Date.now() - ratesAt < 6 * 3600e3) return rates;
    const keep = r => Object.fromEntries(Object.keys(CCY).filter(k => r[k] > 0).map(k => [k, +r[k]]));
    try {
      const j = await fetch('https://open.er-api.com/v6/latest/USD').then(r => r.json());
      if (j && j.rates && j.rates.EUR) { rates = { ...FALLBACK, ...keep(j.rates) }; source = 'ExchangeRate-API'; }
      else throw new Error('réponse vide');
    } catch (e) {
      try {
        const j = await fetch('https://api.frankfurter.dev/v1/latest?base=USD').then(r => r.json());
        if (j && j.rates && j.rates.EUR) { rates = { ...FALLBACK, ...keep(j.rates), XOF: j.rates.EUR * CFA_PER_EUR, XAF: j.rates.EUR * CFA_PER_EUR }; source = 'BCE via Frankfurter'; }
      } catch (e2) { return rates; }
    }
    ratesAt = Date.now();
    try { localStorage.setItem('moneo.fx', JSON.stringify({ at: ratesAt, rates, source })); } catch (e) { /* ignore */ }
    return rates;
  }

  /* Devise courante : celle du compte connecté, sinon la préférence du navigateur. */
  function pref() { try { const c = localStorage.getItem('moneo.ccy'); if (c && CCY[c]) return c; } catch (e) { /* ignore */ } return 'EUR'; }
  function setPref(c) { if (!CCY[c]) return; try { localStorage.setItem('moneo.ccy', c); } catch (e) { /* ignore */ } }
  function current() { const S = window.MoneoStore, d = S && S.data && S.data(); return d && d.ccy && CCY[d.ccy] ? d.ccy : pref(); }
  const perUSD = (c = current()) => rates[c] || FALLBACK[c] || 1;
  /* 10 000 € dans la devise c, arrondi à trois chiffres significatifs (11 739 $ devient 11 700 $) */
  function round3(n) { if (!(n > 0)) return 0; const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 2)); return Math.round(n / p) * p; }
  function startFor(c) { if (c === 'EUR' || !CCY[c]) return START_EUR; const v = START_EUR / perUSD('EUR') * perUSD(c); return v > 0 ? round3(v) : CCY[c].start; }
  const info = (c = current()) => { const k = CCY[c] ? c : 'EUR'; return { ...CCY[k], start: startFor(k) }; };
  const sym = (c = current()) => info(c).sym;
  /* Conversion entre deux devises au taux du jour */
  const convert = (amount, from, to) => amount / perUSD(from) * perUSD(to);

  const nb = s => s.replace(/ | /g, ' ');
  function money(n, dec, c = current()) {
    if (n == null || isNaN(n)) return '';
    const d = dec ?? info(c).dec;
    return nb(n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d })) + ' ' + sym(c);
  }
  /* Capital de départ du simulateur dans la devise courante */
  function startCapital(c = current()) { const S = window.MoneoStore, d = S && S.data && S.data(); return d && d.start ? d.start : info(c).start; }

  return { CCY, REGIONS, START_EUR, round3, startFor, load, pref, setPref, current, perUSD, info, sym, convert, money, startCapital, rates: () => rates, source: () => source, ratesAt: () => ratesAt };
})();
