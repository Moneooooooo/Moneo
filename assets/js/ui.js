/* Moneo : éléments d'interface partagés : logo, en-têtes, sélecteur de devise, pied de page, formats,
   toasts, et l'effet « bulle » (Liquid Glass façon iPhone) des boutons principaux. */
window.MoneoUI = (function () {
  'use strict';
  const S = window.MoneoStore, FX = window.MoneoFX;

  /* ---------- Logo chandeliers ---------- */
  function logo(h = 26, cls = '') {
    return `<svg class="${cls}" viewBox="0 0 40 40" style="height:${h}px" aria-hidden="true">
      <line x1="8" y1="2" x2="8" y2="38" stroke="currentColor" stroke-width="2"/><rect x="4" y="7" width="8" height="26" rx="1.5" fill="currentColor"/>
      <line x1="20" y1="10" x2="20" y2="30" stroke="var(--green)" stroke-width="2"/><rect x="16.5" y="14" width="7" height="12" rx="1.5" fill="var(--green)"/>
      <line x1="32" y1="2" x2="32" y2="38" stroke="currentColor" stroke-width="2"/><rect x="28" y="7" width="8" height="26" rx="1.5" fill="currentColor"/></svg>`;
  }
  function logoLight(h) { return logo(h).replace(/var\(--green\)/g, 'var(--green-glow)'); }
  const brand = (href = 'index.html', light = false) => `<a class="brand ${light ? 'brand-light' : ''}" href="${href}" aria-label="Moneo, accueil">${light ? logoLight(26) : logo(26)}<span>moneo</span></a>`;

  /* ---------- Formats (dans la devise de l'utilisateur) ---------- */
  const nbsp = s => s.replace(/ | /g, ' ');
  const money = (n, dec) => FX.money(n, dec);
  const price = n => FX.money(n, n >= 10000 ? 0 : undefined);
  const pct = (p, dec = 1) => (p >= 0 ? '+' : '−') + nbsp(Math.abs(p * 100).toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec })) + ' %';
  const signed = n => (Math.round(n * 100) >= 0 ? '+' : '−') + money(Math.abs(n)); // un résultat de moins d'un centime s'affiche +0,00
  const share = (p, dec = 0) => nbsp(Math.abs(p * 100).toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec })) + ' %';
  const qty = n => nbsp(n.toLocaleString('fr-FR', { maximumFractionDigits: 4 }));
  const capital = () => money(S.data() ? S.start() : FX.info().start, 0);
  const here = () => (location.pathname.split('/').pop() || 'dashboard.html') + location.search;
  /* « 1 $ = 0,92 € » (vide si l'utilisateur compte déjà en dollars) */
  const rateLabel = () => FX.current() === 'USD' ? '' : `1 $ = ${FX.perUSD().toLocaleString('fr-FR', { maximumFractionDigits: 3 })} ${FX.sym()}`;
  const initials = u => ((u.firstName || '?')[0] + (u.lastName || ' ')[0]).toUpperCase().trim();
  const fullName = u => [u.firstName, u.lastName].filter(Boolean).join(' ');
  const shortName = u => u.firstName + (u.lastName ? ' ' + u.lastName[0] + '.' : '');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- En-têtes ---------- */
  const NAV = [['dashboard', 'Dashboard', 'dashboard.html'], ['trade', 'Trade', 'trade.html'], ['cours', 'Cours', 'cours.html'], ['ia', 'Moneo IA', 'ia.html'], ['classement', 'Classement', 'classement.html']];
  /* ---------- Apparence (clair ou sombre) et langue ---------- */
  const LANGS = [['fr', 'Français'], ['en', 'English'], ['es', 'Español']];
  const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const theme = () => document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const lang = () => { const l = pref('moneo.lang'); return l === 'en' || l === 'es' ? l : 'fr'; };
  function setTheme(t) {
    if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme');
    pref('moneo.theme', t === 'dark' ? 'dark' : 'light'); paintThemeButtons();
    document.dispatchEvent(new Event('moneo:theme'));
  }
  function paintThemeButtons() { const t = theme() === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'; document.querySelectorAll('[data-theme-toggle]').forEach(b => { b.title = t; b.setAttribute('aria-label', t); b.setAttribute('aria-pressed', theme() === 'dark'); }); }
  function setLang(l) { if (l === lang()) return; pref('moneo.lang', l); location.reload(); }
  const themeButton = () => `<button type="button" class="hdr-btn icon-btn" data-theme-toggle><svg class="i-moon" viewBox="0 0 18 18" aria-hidden="true"><path d="M15 10.5A6.5 6.5 0 017.5 3a6.5 6.5 0 107.5 7.5z"/></svg><svg class="i-sun" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="3.2"/><path d="M9 1.5v2M9 14.5v2M1.5 9h2M14.5 9h2M3.700 3.700l1.400 1.400M12.900 12.900l1.400 1.400M3.700 14.300l1.400-1.400M12.900 5.100l1.400-1.400"/></svg></button>`;
  const langButton = () => `<div class="ccy"><button type="button" class="hdr-btn" data-lang-open aria-haspopup="listbox" aria-expanded="false" title="Langue" translate="no"><b>${lang().toUpperCase()}</b></button></div>`;
  let langPop;
  function closeLang() { if (langPop) { langPop.remove(); langPop = null; } }
  function openLang(btn) {
    if (langPop) { closeLang(); return; }
    langPop = document.createElement('div'); langPop.className = 'ccy-pop lang-pop glass'; langPop.setAttribute('role', 'listbox'); langPop.setAttribute('translate', 'no');
    langPop.innerHTML = LANGS.map(([k, l]) => `<button type="button" role="option" aria-selected="${k === lang()}" class="ccy-opt ${k === lang() ? 'active' : ''}" data-lang="${k}"><span class="ccy-code">${k.toUpperCase()}</span><span class="grow">${l}</span></button>`).join('');
    document.body.appendChild(langPop);
    const r = btn.getBoundingClientRect();
    langPop.style.top = (r.bottom + 8 + window.scrollY) + 'px'; langPop.style.left = Math.max(16, Math.min(window.innerWidth - 206, r.right - 190)) + 'px';
    langPop.addEventListener('click', e => { e.stopPropagation(); const o = e.target.closest('[data-lang]'); if (o) { closeLang(); setLang(o.dataset.lang); } });
  }
  document.addEventListener('click', e => {
    const tb = e.target.closest('[data-theme-toggle]'); if (tb) { setTheme(theme() === 'dark' ? 'light' : 'dark'); return; }
    const ts = e.target.closest('[data-theme-set]'); if (ts) { setTheme(ts.dataset.themeSet); return; }
    const ls = e.target.closest('[data-lang-set]'); if (ls) { setLang(ls.dataset.langSet); return; }
    const lb = e.target.closest('[data-lang-open]'); if (lb) { e.stopPropagation(); openLang(lb); return; }
    closeLang();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLang(); });
  const ccyButton = () => `<div class="ccy"><button type="button" class="ccy-btn" aria-haspopup="listbox" aria-expanded="false" title="Changer de région et de devise"><b>${FX.current()}</b><span>${esc(FX.sym())}</span></button></div>`;
  function header(active) {
    const host = document.getElementById('header'); if (!host) return;
    const u = S.user();
    /* Landing : en-tête de présentation. Aucun lien direct vers l'app : tout passe par la connexion ou l'inscription. */
    /* 'public' : même en-tête sur les pages publiques hors landing (pages légales), avec des liens vers la landing */
    if (active === 'home' || active === 'public') {
      const pre = active === 'public' ? 'index.html' : '';
      const links = [[pre + '#app', "L'app"], [pre + '#marches', 'Marchés'], [pre + '#parcours', 'Parcours'], ['cours/', 'Cours'], ['blog/', 'Blog'], [pre + '#offres', 'Offres'], [pre + '#faq', 'FAQ']];
      const right = `<a href="connexion.html">Se connecter</a><a class="btn btn-dark liquid" href="connexion.html?mode=signup">Essayer gratuitement</a>`;
      host.innerHTML = `<header class="topnav topnav-sticky"><div class="container"><div class="topnav-inner">
        ${brand()}
        <nav class="topnav-links" aria-label="Sections">${links.map(([h, l]) => `<a href="${h}">${l}</a>`).join('')}</nav>
        <div class="topnav-actions">${right}</div>
        <button class="burger" aria-label="Menu" aria-expanded="false"><span></span></button>
      </div>
      <nav class="mobile-nav" aria-label="Navigation mobile">${links.map(([h, l]) => `<a href="${h}">${l}</a>`).join('')}${right}</nav>
      </div></header>`;
      const b = host.querySelector('.burger'), m = host.querySelector('.mobile-nav');
      b.addEventListener('click', () => { const o = m.classList.toggle('open'); b.setAttribute('aria-expanded', o); });
      m.addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) { m.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); } });
      host.querySelectorAll('.ccy-btn').forEach(btn => btn.addEventListener('click', e => { e.stopPropagation(); openCcy(btn); }));
      fillDynamic();
      return;
    }
    if (u) {
      host.innerHTML = `<header class="appnav"><div class="container-app appnav-inner">
        ${brand('dashboard.html')}
        <nav class="seg nav-seg glass" aria-label="Navigation"><span class="seg-bubble" aria-hidden="true"></span>${NAV.map(([k, l, h]) => `<a href="${h}" class="${k === active ? 'active' : ''}">${l}</a>`).join('')}</nav>
        <div class="row" style="gap:8px">${premiumNav()}${themeButton()}${langButton()}${ccyButton()}<a class="user" href="compte.html"><span>${esc(fullName(u))}</span><span class="avatar">${esc(initials(u))}</span></a></div>
      </div></header>`;
      placeSegBubble(host.querySelector('.nav-seg'));
      paintThemeButtons(); syncPremium(); syncReferrals(); showFlash();
      if (S.tourPending() && !/^premium\.html/.test(here())) setTimeout(() => tour(), 450);
    } else {
      const links = [['cours', 'Cours', 'cours.html'], ['trade', 'Trade', 'trade.html'], ['ia', 'Moneo IA', 'ia.html'], ['classement', 'Classement', 'classement.html']];
      host.innerHTML = `<header class="topnav"><div class="container"><div class="topnav-inner">
        ${brand()}
        <nav class="topnav-links" aria-label="Navigation">${links.map(([k, l, h]) => `<a href="${h}" class="${k === active ? 'active' : ''}">${l}</a>`).join('')}</nav>
        <div class="topnav-actions">${ccyButton()}<a href="connexion.html">Se connecter</a><a class="btn btn-dark liquid" href="connexion.html?mode=signup">Commencer</a></div>
        <button class="burger" aria-label="Menu" aria-expanded="false"><span></span></button>
      </div>
      <nav class="mobile-nav" aria-label="Navigation mobile">${links.map(([k, l, h]) => `<a href="${h}" class="${k === active ? 'active' : ''}">${l}</a>`).join('')}<a href="connexion.html">Se connecter</a>${ccyButton()}<a class="btn btn-dark liquid" href="connexion.html?mode=signup">Commencer</a></nav>
      </div></header>`;
      const b = host.querySelector('.burger'), m = host.querySelector('.mobile-nav');
      b.addEventListener('click', () => { const o = m.classList.toggle('open'); b.setAttribute('aria-expanded', o); });
    }
    host.querySelectorAll('.ccy-btn').forEach(btn => btn.addEventListener('click', e => { e.stopPropagation(); openCcy(btn); }));
    fillDynamic();
  }
  /* Remplit les montants « capital de départ » écrits dans les pages (data-capital). */
  function fillDynamic(root = document) { root.querySelectorAll('[data-capital]').forEach(el => { el.textContent = capital(); }); }

  /* ---------- Sélecteur de région / devise ---------- */
  let ccyPop;
  function closeCcy() { if (ccyPop) { ccyPop.remove(); ccyPop = null; document.querySelectorAll('.ccy-btn').forEach(b => b.setAttribute('aria-expanded', 'false')); } }
  function openCcy(btn) {
    if (ccyPop) { closeCcy(); return; }
    const cur = FX.current(), d = S.data();
    ccyPop = document.createElement('div'); ccyPop.className = 'ccy-pop glass'; ccyPop.setAttribute('role', 'listbox');
    ccyPop.innerHTML = `<div class="ccy-head"><b>Région et devise</b><span>${d && d.trades.length ? 'Ton portefeuille sera converti au taux du jour.' : 'Prix et soldes s\'affichent dans cette devise.'}</span></div>` +
      FX.REGIONS.map(r => `<button type="button" role="option" aria-selected="${r.ccy === cur}" class="ccy-opt ${r.ccy === cur ? 'active' : ''}" data-ccy="${r.ccy}"><span class="ccy-code">${r.ccy}</span><span class="grow">${esc(r.label)}</span><span class="muted-2 small">${esc(FX.sym(r.ccy))}</span></button>`).join('') +
      '';
    document.body.appendChild(ccyPop);
    const r = btn.getBoundingClientRect(), w = Math.min(340, window.innerWidth - 32);
    ccyPop.style.width = w + 'px'; ccyPop.style.top = (r.bottom + 8 + window.scrollY) + 'px';
    ccyPop.style.left = Math.max(16, Math.min(window.innerWidth - w - 16, r.right - w)) + 'px';
    btn.setAttribute('aria-expanded', 'true');
    ccyPop.addEventListener('click', async e => {
      e.stopPropagation();
      const o = e.target.closest('[data-ccy]'); if (!o) return;
      if (o.dataset.ccy === cur) { closeCcy(); return; }
      chooseCurrency(o.dataset.ccy);
    });
  }
  /* Change de devise (avec confirmation si un portefeuille doit être converti), puis recharge la page. */
  async function chooseCurrency(c) {
    const cur = FX.current(); if (!FX.CCY[c] || c === cur) return;
    await FX.load();
    const dd = S.data();
    if (dd && dd.trades.length) {
      const rate = FX.convert(1, cur, c);
      if (!confirm(`Passer en ${FX.info(c).name.toLowerCase()} ? Ton portefeuille sera converti au taux du jour (1 ${FX.sym(cur)} = ${rate.toLocaleString('fr-FR', { maximumFractionDigits: 4 })} ${FX.sym(c)}).`)) return;
    }
    S.setCurrency(c); location.reload();
  }
  document.addEventListener('click', closeCcy);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCcy(); });

  /* Pied de page. Sur la landing, les liens restent sur la landing ou mènent à la connexion.
     Dans l'app, ils restent dans l'app. */
  function footer(kind) {
    const host = document.getElementById('footer'); if (!host) return;
    const legal = `<div class="col"><span class="brand" style="font-size:24px">moneo</span><span class="footer-legal">Moneo est une plateforme éducative. Rien sur ce site n'est un conseil en investissement. Investir comporte un risque de perte en capital.</span></div>`;
    const pre = kind === 'public' ? 'index.html' : '';
    const cols = kind === 'home' || kind === 'public'
      ? `<div class="col"><b>Découvrir</b><a href="${pre}#app">L'app</a><a href="${pre}#marches">Marchés</a><a href="${pre}#parcours">Parcours</a><a href="${pre}#offres">Offres</a><a href="${pre}#faq">FAQ</a><a href="blog/">Blog</a><a href="cours/">Les 300 cours</a></div>
      <div class="col"><b>Compte</b><a href="connexion.html?mode=signup">Créer un compte</a><a href="connexion.html">Se connecter</a></div>`
      : `<div class="col"><b>Produit</b><a href="cours.html">Cours</a><a href="trade.html">Trade</a><a href="ia.html">Moneo IA</a><a href="classement.html">Classement</a></div>
      <div class="col"><b>Compte</b><a href="compte.html">Mon compte</a><a href="compte.html#Abonnement">Mon offre</a><a href="premium.html">Premium</a></div>`;
    /* Réseaux sociaux : sur la landing et les pages publiques. Les liens se règlent dans config.js (social). */
    const soc = (window.MoneoConfig || {}).social || {};
    const NETS = [['x', 'X', '<path d="M17.8 3h3.1l-6.8 7.7 8 10.3h-6.3l-4.9-6.3L5.3 21H2.2l7.2-8.3L1.7 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.2 4.7H5.4z"/>'], ['instagram', 'Instagram', '<path d="M7.5 2h9A5.5 5.5 0 0122 7.5v9a5.5 5.5 0 01-5.500 5.5h-9A5.5 5.5 0 012 16.5v-9A5.5 5.5 0 017.5 2zm0 2A3.5 3.5 0 004 7.5v9A3.5 3.5 0 007.5 20h9a3.5 3.5 0 003.5-3.5v-9A3.5 3.5 0 0016.5 4zM12 7.2a4.8 4.8 0 110 9.600 4.8 4.8 0 010-9.6zm0 2a2.8 2.8 0 100 5.600 2.8 2.8 0 000-5.6zm5.100-3.500a1.200 1.200 0 110 2.400 1.200 1.200 0 010-2.4z"/>'], ['tiktok', 'TikTok', '<path d="M16.6 2c.3 2.4 1.700 4.100 4.200 4.400v3.200c-1.500.1-2.900-.3-4.200-1.100v6.300c0 6.200-7.300 8.800-10.800 4.400-2.300-2.800-1-8 4.700-8.700v3.400c-.5.1-1 .2-1.400.4-1.200.5-1.900 1.300-1.700 2.800.4 2.900 5.700 3.700 5.300-1.900V2z"/>'], ['linkedin', 'LinkedIn', '<path d="M4.5 2.5a2 2 0 110 4 2 2 0 010-4zM2.800 8.500h3.400V21H2.800zm5.700 0h3.200v1.700c.5-.9 1.800-2 3.800-2 4 0 4.700 2.500 4.700 5.800V21h-3.400v-6.200c0-1.500 0-3.400-2.100-3.400s-2.400 1.600-2.400 3.300V21H8.500z"/>']];
    const social = kind === 'home' || kind === 'public' ? `<div class="container"><div class="social-row" aria-label="Moneo sur les réseaux sociaux">${NETS.filter(([k]) => !NETS.some(([j]) => /^https:\/\//.test(soc[j] || '')) || /^https:\/\//.test(soc[k] || '')).map(([k, name, path]) => { const url = /^https:\/\//.test(soc[k] || '') ? soc[k] : '', inner = `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg><span><b>${name}</b><small>${url ? 'Suis Moneo' : 'Bientôt'}</small></span>`; return url ? `<a class="social-card" href="${esc(url)}" target="_blank" rel="noopener">${inner}</a>` : `<div class="social-card">${inner}</div>`; }).join('')}</div></div>` : '';
    host.innerHTML = `<footer class="site-footer">${social}<div class="container footer-grid">${legal}${cols}
      <div class="col"><b>Légal</b><a href="cgu.html">CGU</a><a href="confidentialite.html">Confidentialité</a><a href="mentions-legales.html">Mentions légales</a></div>
    </div></footer>`;
  }

  /* ---------- Fenêtre posée sur la page en cours ---------- */
  let popEl, popOnClose = null;
  const popKey = e => { if (e.key === 'Escape') closePop(); };
  function closePop() { if (popEl) { popEl.remove(); popEl = null; document.removeEventListener('keydown', popKey); } if (popOnClose) { const f = popOnClose; popOnClose = null; f(); } }
  function pop(html, cls) {
    closePop();
    popEl = document.createElement('div'); popEl.className = 'modal-backdrop';
    popEl.innerHTML = `<div class="modal pop ${cls || ''}" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(popEl);
    popEl.addEventListener('click', e => { if (e.target === popEl || e.target.closest('[data-close]')) closePop(); });
    document.addEventListener('keydown', popKey);
    const f = popEl.querySelector('[data-focus]'); if (f) f.focus();
    return popEl;
  }
  /* Message à afficher sur la page suivante (après un rechargement ou une redirection) */
  function flash(msg) { try { sessionStorage.setItem('moneo.flash', msg); } catch (e) { /* ignore */ } }
  function showFlash() { try { const m = sessionStorage.getItem('moneo.flash'); if (m) { sessionStorage.removeItem('moneo.flash'); setTimeout(() => toast(m, 4200), 350); } } catch (e) { /* ignore */ } }

  /* ---------- Paiement ----------
     Un seul clic : on part chez Stripe, ou l'achat est appliqué tout de suite tant qu'aucun lien de paiement n'est renseigné. */
  const PAY = () => (window.MoneoConfig || {}).premium || {};
  function stripeGo(link, after, kind) {
    let u = null; try { u = new URL(link); } catch (e) { /* lien mal formé */ }
    if (!u || u.protocol !== 'https:') { toast('Le paiement est indisponible pour le moment.'); return; }
    u.searchParams.set('client_reference_id', S.startCheckout(after, kind)); u.searchParams.set('locale', 'fr');
    location.href = u.href;
  }
  function goPremium(after) {
    after = after || here();
    if (PAY().checkoutUrl) { stripeGo(PAY().checkoutUrl, after, 'premium'); return; }
    S.subscribe(); location.href = 'premium.html?welcome=1&next=' + encodeURIComponent(after);
  }
  function goRecharge() {
    if (PAY().rechargeUrl) { stripeGo(PAY().rechargeUrl, here(), 'recharge'); return; }
    S.recharge(); flash(`${money(S.unit(), 0)} fictifs ajoutés à ton capital.`); location.reload();
  }

  /* ---------- Premium ----------
     Une fonction réservée à Premium ouvre une fenêtre sur la page en cours, avec un seul bouton pour s'abonner.
     from : ce que l'utilisateur voulait faire (chapitre, suite, actif, actifs, ia). extra : précisions (ex. { c: id du chapitre }).
     premium.html reste la page complète de l'offre. */
  function premiumUrl(from, extra) {
    const q = new URLSearchParams({ from: from || '', ...(extra || {}) });
    if (!/^premium\.html/.test(here()) && !q.get('next')) q.set('next', here());
    return 'premium.html?' + q.toString();
  }
  let popAfter = '';
  function premium(from, extra) {
    if (S.isPremium()) return;
    if (!S.user()) { location.href = 'connexion.html?mode=signup&next=premium.html'; return; }
    const D = window.MoneoData, ex = extra || {}, n = D ? D.COURSES.length : 15, free = D ? D.FREE_CHAPTERS : 3;
    const t = D && ex.c ? D.courseById(ex.c) : null, chap = t ? (t.lessons ? t : D.chapterOf(t)) : null;
    popAfter = chap ? 'lecon.html?c=' + chap.id : ex.a ? 'trade.html?a=' + encodeURIComponent(ex.a) : here();
    const ia = from === 'ia';
    const why = {
      chapitre: chap ? `Le chapitre ${chap.chapter}, « ${chap.title} », fait partie de Premium.` : 'Ce chapitre fait partie de Premium.',
      suite: `Tu as terminé les ${free} chapitres gratuits. La suite fait partie de Premium.`,
      actif: 'Cet actif fait partie de Premium.',
      actifs: 'Ton offre gratuite donne accès aux actifs les plus suivis. Les autres font partie de Premium.',
      ia: `L'offre gratuite donne droit à ${S.AI_FREE_PER_DAY} questions par jour à Moneo IA. Avec Premium, tu en poses autant que tu veux.`,
    }[from] || 'Tout Moneo, sans limite.';
    const perks = ['Moneo IA sans limite de questions', `Les ${n} chapitres, soit 300 cours`, 'Tous les actifs du simulateur', `${money(S.unit(), 0)} fictifs en plus sur ton portefeuille`];
    if (from === 'chapitre' || from === 'suite' || from === 'cours') perks.unshift(perks.splice(1, 1)[0]);
    if (from === 'actif' || from === 'actifs') perks.unshift(perks.splice(2, 1)[0]);
    pop(`<span class="pop-tag">Premium</span>
      <h3>${ia ? 'Tu as atteint la limite de questions pour aujourd\'hui' : 'Passe à Premium'}</h3>
      <p class="pop-why">${esc(why)}</p>
      <ul class="checks">${perks.map(p => `<li>${p}</li>`).join('')}</ul>
      <div class="pop-price"><b>${S.PREMIUM_PRICE}</b><span>par mois<br>Sans engagement</span></div>
      <button type="button" class="btn btn-green btn-lg liquid" data-premium-go data-focus>Passer à Premium</button>
      <div class="row-between"><a class="link small" data-full href="${premiumUrl(from, extra)}">Voir le détail de l'offre</a><button type="button" class="link small" data-close>${ia ? 'Revenir demain' : 'Plus tard'}</button></div>`, 'pop-premium');
  }
  /* ---------- Capital : recharge et parrainage ---------- */
  function recharge() {
    if (!S.user()) return;
    const unit = money(S.unit(), 0);
    pop(`<span class="pop-tag">Capital</span>
      <h3>Recharge ton capital</h3>
      <p class="pop-why">On crédite ${unit} fictifs sur ton portefeuille dès le paiement. Tes positions et ton historique restent en place.</p>
      <div class="pop-price"><b>${S.RECHARGE_PRICE}</b><span>paiement unique<br>${unit} fictifs</span></div>
      <button type="button" class="btn btn-green btn-lg liquid" data-recharge-go data-focus>Recharger pour ${S.RECHARGE_PRICE}</button>
      <p class="small muted">Sans payer : chaque ami inscrit avec ton lien te rapporte ${money(S.referralAmount(), 0)}, et un compte tombé à zéro est recrédité de ${unit} au début du mois suivant.${S.isPremium() ? '' : ` Premium ajoute aussi ${unit}.`}</p>
      <div class="row-between"><button type="button" class="link small" data-invite-open>Inviter un ami</button><button type="button" class="link small" data-close>Plus tard</button></div>`, 'pop-premium');
  }
  const inviteUrl = () => new URL('connexion.html?mode=signup&ref=' + S.refCode(), location.href).href;
  /* Bloc d'invitation, à poser dans une carte */
  function inviteHTML() {
    const n = S.referrals().length, amt = S.referralAmount();
    return `<div class="invite"><b class="invite-title">Joue avec tes potes</b>
      <p>Envoie ton lien. Chaque ami qui crée son compte avec te rapporte ${money(amt, 0)} fictifs, et vous vous retrouvez dans le classement entre amis.</p>
      <div class="invite-link"><input type="text" readonly value="${esc(inviteUrl())}" aria-label="Ton lien d'invitation"><button type="button" class="btn btn-green btn-sm" data-invite-copy>Copier</button></div>
      <span class="small invite-count">${n ? `${n} ami${n > 1 ? 's' : ''} inscrit${n > 1 ? 's' : ''} avec ton lien, soit ${money(n * amt, 0)} gagnés.` : 'Aucun ami inscrit avec ton lien pour le moment.'}</span></div>`;
  }
  function invite() { pop(`<span class="pop-tag">Parrainage</span>${inviteHTML()}<div class="row" style="justify-content:flex-end"><button type="button" class="link small" data-close>Fermer</button></div>`, 'pop-invite'); }
  function copyInvite(btn) {
    const url = inviteUrl(), done = () => { toast('Lien copié. Envoie-le à tes amis.'); };
    const viaInput = () => { const i = btn.parentElement.querySelector('input'); if (i) { i.select(); try { document.execCommand('copy'); } catch (e) { /* ignore */ } } done(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, viaInput); else viaInput();
  }
  /* Amis inscrits depuis un autre appareil : le Worker tient le compte, on crédite ici ce qui manque (toutes les 5 minutes au plus) */
  const refApi = () => (((window.MoneoConfig || {}).referral || {}).apiUrl || '').replace(/\/+$/, '');
  function syncReferrals() {
    const api = refApi(); if (!api || !S.data()) return;
    try { if (Date.now() - (+sessionStorage.getItem('moneo.ref.at') || 0) < 5 * 60e3) return; sessionStorage.setItem('moneo.ref.at', Date.now()); } catch (e) { /* ignore */ }
    fetch(api + '/parrainage?code=' + S.refCode()).then(r => r.ok ? r.json() : null)
      .then(j => { if (!j || typeof j.n !== 'number') return; const add = S.creditReferrals(j.n); if (add) toast(`${add} ami${add > 1 ? 's ont' : ' a'} rejoint Moneo avec ton lien : ${money(add * S.referralAmount(), 0)} fictifs crédités.`, 5000); })
      .catch(() => { /* on réessaiera plus tard */ });
  }
  /* À l'inscription avec un lien d'invitation : on prévient le Worker (rien de personnel, un code et un identifiant aléatoire) */
  function claimReferral(res) {
    const api = refApi(); if (!api || !res || !res.ref || res.local) return;
    try { fetch(api + '/parrainage', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: res.ref, id: res.id }) }).catch(() => {}); } catch (e) { /* ignore */ }
  }
  /* ---------- Didacticiel de bienvenue ----------
     Proposé une fois, à la création du compte. On peut le passer à tout moment. Il se termine sur l'offre Premium. */
  function tour(force) {
    const u = S.user(); if (!u || (!force && !S.tourPending())) return;
    const unit = money(S.unit(), 0), prem = S.isPremium(), n = (window.MoneoData || {}).COURSES ? window.MoneoData.COURSES.length : 15;
    const img = f => `<div class="tour-visual" style="background-image:url('assets/img/cours/${f}-s.jpg')"></div>`;
    const steps = [
      { v: img('14-simulateur-trade'), t: `Bienvenue sur Moneo, ${esc(u.firstName)}`, p: `Tu démarres avec ${unit} fictifs. Les prix sont ceux du marché en direct, l'argent ne l'est pas : tu peux tout tester sans rien risquer.` },
      { v: img('03-interets-composes-3d'), t: 'Apprends en 5 minutes', p: `Dans Cours, 300 leçons courtes classées en 3 niveaux, chacune avec son quiz corrigé. Les ${(window.MoneoData || {}).FREE_CHAPTERS || 3} premiers chapitres sont ouverts.` },
      { v: img('05-chandelier-3d'), t: 'Entraîne-toi sur de vrais prix', p: 'Dans Trade, achète en Spot, ou en Future avec un levier que tu règles toi-même. Tu peux dessiner sur le graphique et poser tes lignes où tu veux.' },
      { v: '<div class="tour-visual tour-chat"><span class="q">Pourquoi mon portefeuille a baissé cette semaine ?</span><span class="a">Ta position sur le Bitcoin pèse 40 % du total, et il a perdu 6 %. Le reste a peu bougé.</span></div>', t: 'Demande tout à Moneo IA', p: 'Un mot que tu ne comprends pas, une opération à analyser, une question sur la plateforme ou sur autre chose : Moneo IA connaît ton portefeuille et tes cours.' },
      { v: '<div class="tour-visual tour-podium"><i style="height:52%"><b>2</b></i><i style="height:78%"><b>1</b></i><i style="height:38%"><b>3</b></i></div>', t: 'Joue avec tes potes', p: `Chaque mois, les 3 premiers du classement gagnent une récompense. Invite tes amis depuis le Dashboard : chaque inscription avec ton lien te rapporte ${money(S.referralAmount(), 0)} fictifs.` },
      prem ? { v: img('16-protection-bouclier'), t: 'Tout est prêt', p: 'Ton offre Premium est active : tous les chapitres, tous les actifs et Moneo IA sans limite.' }
        : { v: `<div class="tour-visual tour-premium"><span class="pop-tag">Premium</span><b>${S.PREMIUM_PRICE}</b><span>par mois, sans engagement</span></div>`, t: 'Va plus loin avec Premium', p: `Les ${n} chapitres, tous les actifs du simulateur, Moneo IA sans limite de questions et ${unit} fictifs en plus sur ton portefeuille.`, premium: true },
    ];
    let i = 0;
    const draw = () => {
      const s = steps[i], last = i === steps.length - 1;
      const box = pop(`<div class="row-between tour-top"><span class="mono small muted-2">${i + 1} sur ${steps.length}</span>${last ? '' : '<button type="button" class="link small" data-close>Passer la présentation</button>'}</div>
        ${s.v}
        <h3>${s.t}</h3>
        <p class="pop-why">${s.p}</p>
        <div class="tour-dots">${steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
        ${s.premium ? `<button type="button" class="btn btn-green btn-lg liquid" data-premium-go data-focus>Passer à Premium</button><button type="button" class="btn btn-outline btn-lg" data-close>Continuer avec l'offre gratuite</button>`
          : `<div class="row tour-nav">${i ? '<button type="button" class="btn btn-outline" data-tour-prev>Retour</button>' : ''}<button type="button" class="btn btn-green liquid grow" ${last ? 'data-close' : 'data-tour-next'} data-focus>${last ? 'C\'est parti' : 'Suivant'}</button></div>`}`, 'tour');
      popOnClose = () => S.tourDone();
      box.addEventListener('click', e => {
        const next = e.target.closest('[data-tour-next]'), prev = e.target.closest('[data-tour-prev]');
        if (!next && !prev) return;
        i += next ? 1 : -1; popOnClose = null; draw();
      });
    };
    popAfter = 'dashboard.html'; draw();
  }

  document.addEventListener('click', e => {
    const el = e.target.closest ? e.target : null; if (!el) return;
    if (el.closest('[data-tour]')) { e.preventDefault(); tour(true); return; }
    const a = el.closest('a[href^="premium.html?from="]');
    if (a && !a.hasAttribute('data-full') && S.user() && !S.isPremium()) { e.preventDefault(); const q = new URLSearchParams(a.getAttribute('href').split('?')[1]); premium(q.get('from'), { c: q.get('c') || '', a: q.get('a') || '' }); return; }
    if (el.closest('[data-premium-go]')) { if (S.tourPending()) S.tourDone(); goPremium(popAfter); return; }
    if (el.closest('[data-recharge-go]')) { goRecharge(); return; }
    if (el.closest('[data-recharge]')) { e.preventDefault(); recharge(); return; }
    if (el.closest('[data-invite-open]')) { e.preventDefault(); invite(); return; }
    const c = el.closest('[data-invite-copy]'); if (c) copyInvite(c);
  });
  /* Bouton d'en-tête : l'offre Premium reste visible sur toutes les pages de l'app */
  const premiumNav = () => S.isPremium()
    ? '<a class="nav-premium is-on" href="compte.html#Abonnement" title="Ton offre">Premium</a>'
    : '<a class="btn btn-green btn-sm liquid nav-premium" href="premium.html?from=menu"><span class="np-long">Passer à Premium</span><span class="np-short">Premium</span></a>';
  /* Abonnement payé par Stripe : deux fois par jour au plus, on demande au Worker si l'abonnement est toujours actif.
     S'il a été arrêté ou n'est plus payé, le compte repasse en offre gratuite. */
  function syncPremium() {
    const cfg = (window.MoneoConfig || {}).premium || {}, u = S.user(), st = u && u.stripe;
    if (!cfg.verifyUrl || !st || !st.subscription || Date.now() - (st.checkedAt || 0) < 12 * 3600e3) return;
    fetch(cfg.verifyUrl.replace(/\/+$/, '') + '/stripe/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: st.subscription }) })
      .then(r => r.ok ? r.json() : null)
      .then(j => { if (!j) return; if (j.active) S.updateProfile(p => { if (p.stripe) p.stripe.checkedAt = Date.now(); }); else { S.cancelPremium(); location.reload(); } })
      .catch(() => { /* on réessaiera à la prochaine page */ });
  }
  /* ---------- Moneo IA : quota de l'offre gratuite ---------- */
  const aiQuotaLabel = () => { const n = S.aiLeft(); return n === Infinity ? '' : n <= 0 ? 'Limite du jour atteinte' : `${n} question${n > 1 ? 's' : ''} restante${n > 1 ? 's' : ''} aujourd'hui`; };
  const aiQuotaHTML = () => { const l = aiQuotaLabel(); return l ? `${l}. <a class="link" href="${premiumUrl('ia')}">Questions sans limite avec Premium</a>` : ''; };
  const aiLimitHTML = () => `<p>Tu as atteint la limite de questions pour aujourd'hui.</p><p><a class="link" href="${premiumUrl('ia')}">Passer à Premium pour continuer</a></p>`;
  /* ---------- Garde d'accès ---------- */
  function requireAuth() {
    if (S.user()) return true;
    const next = location.pathname.split('/').pop() + location.search;
    location.replace('connexion.html?next=' + encodeURIComponent(next));
    return false;
  }

  /* ---------- Toast ---------- */
  let toastEl, toastT;
  function toast(msg, ms = 2600) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast glass'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  /* ---------- Effet bulle (Liquid Glass) ----------
     - un reflet qui suit le doigt ou la souris (--mx, --my),
     - à l'appui la bulle gonfle et s'étire vers le doigt, au relâchement elle rebondit (ressort),
     - sur Chrome et Edge, un filtre SVG déforme légèrement ce qui est derrière le verre. */
  function initBubbles() {
    if (window.__moneoBubbles) return; window.__moneoBubbles = true;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    svg.innerHTML = '<filter id="lg-refract" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="2" seed="4" result="n"/><feGaussianBlur in="n" stdDeviation="2.5" result="b"/><feDisplacementMap in="SourceGraphic" in2="b" scale="18" xChannelSelector="R" yChannelSelector="G"/></filter>';
    const mount = () => { document.body.appendChild(svg); if (window.chrome && !/Firefox|FxiOS/.test(navigator.userAgent)) document.documentElement.classList.add('lg-refract'); };
    document.body ? mount() : document.addEventListener('DOMContentLoaded', mount);
    const find = e => e.target && e.target.closest && e.target.closest('.liquid');
    document.addEventListener('pointermove', e => {
      const b = find(e); if (!b) return;
      const r = b.getBoundingClientRect();
      b.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      b.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      if (b.classList.contains('pressed')) {
        const dx = (e.clientX - r.left - r.width / 2) / r.width, dy = (e.clientY - r.top - r.height / 2) / r.height;
        b.style.setProperty('--tx', (dx * 8).toFixed(1) + 'px'); b.style.setProperty('--ty', (dy * 5).toFixed(1) + 'px');
        b.style.setProperty('--sx', (1.07 + Math.min(.05, Math.abs(dx) * .1)).toFixed(3)); b.style.setProperty('--sy', (1.07 - Math.min(.03, Math.abs(dx) * .06)).toFixed(3));
      }
    }, { passive: true });
    document.addEventListener('pointerdown', e => { const b = find(e); if (!b || b.disabled) return; b.classList.remove('released'); b.classList.add('pressed'); }, { passive: true });
    const release = () => document.querySelectorAll('.liquid.pressed').forEach(b => {
      b.classList.remove('pressed'); ['--tx', '--ty', '--sx', '--sy'].forEach(p => b.style.removeProperty(p));
      b.classList.add('released'); setTimeout(() => b.classList.remove('released'), 700);
    });
    ['pointerup', 'pointercancel', 'dragstart'].forEach(ev => document.addEventListener(ev, release, { passive: true }));
    window.addEventListener('blur', release);
  }
  /* Indicateur de la navigation : une bulle de verre qui glisse vers l'onglet touché. */
  function placeSegBubble(nav, target) {
    if (!nav) return;
    const bub = nav.querySelector('.seg-bubble'), el = target || nav.querySelector('a.active');
    if (!bub || !el) { if (bub) bub.style.opacity = 0; return; }
    const instant = !target; // placement initial : pas d'animation depuis la gauche
    if (instant) bub.style.transition = 'none';
    bub.style.opacity = 1; bub.style.width = el.offsetWidth + 'px'; bub.style.transform = `translateX(${el.offsetLeft - 5}px)`;
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => { bub.style.transition = ''; }));
    if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = el.offsetLeft - (nav.clientWidth - el.offsetWidth) / 2;
    if (!nav.__bound) {
      nav.__bound = true;
      nav.addEventListener('pointerdown', e => { const a = e.target.closest('a'); if (a) { nav.querySelectorAll('a').forEach(x => x.classList.toggle('active', x === a)); placeSegBubble(nav, a); bub.classList.add('squish'); setTimeout(() => bub.classList.remove('squish'), 420); } });
      window.addEventListener('resize', () => placeSegBubble(nav));
      if (document.fonts) document.fonts.ready.then(() => placeSegBubble(nav));
    }
  }
  initBubbles();

  /* ---------- 3D (facultatif) ---------- */
  function mount3D(canvas, opts) {
    if (!canvas || !window.Moneo3D) return;
    window.Moneo3D.mountHero(canvas, opts).then(() => { const fb = canvas.parentElement.querySelector('.logo-fallback'); if (fb) fb.hidden = true; }).catch(() => {});
  }
  function thumbs(list, apply) {
    if (!window.Moneo3D || !list.length) return;
    window.Moneo3D.renderThumbs(list).then(apply).catch(() => {});
  }

  return { theme, setTheme, lang, setLang, LANGS, logo, logoLight, brand, money, eur: money, price, pct, share, signed, qty, capital, rateLabel, initials, fullName, shortName, esc, header, footer, fillDynamic, chooseCurrency, requireAuth, toast, pop, closePop, flash, premium, premiumUrl, goPremium, recharge, goRecharge, invite, inviteHTML, inviteUrl, claimReferral, tour, here, aiQuotaLabel, aiQuotaHTML, aiLimitHTML, mount3D, thumbs, placeSegBubble };
})();
