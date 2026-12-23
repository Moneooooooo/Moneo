/* Moneo : animations et données en direct de la landing.
   GSAP + ScrollTrigger pour les scènes liées au défilement. Pas de 3D ni de défilement simulé : la page reste légère.
   Sans ces bibliothèques (ou avec « réduire les animations »), tout reste lisible et statique. */
(function () {
  'use strict';
  const U = window.MoneoUI, M = window.MoneoMarket, S = window.MoneoStore, FX = window.MoneoFX, D = window.MoneoData, C = window.MoneoCharts;
  const $ = id => document.getElementById(id);
  const G = window.gsap, ST = window.ScrollTrigger;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktop = () => window.matchMedia('(min-width: 901px)').matches;
  const anim = !!(G && ST) && !reduced;
  const nb = s => s.replace(/ | /g, ' ');
  const eur = (n, dec = 0) => nb(n.toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec })) + ' €';
  const pct = p => (p >= 0 ? '+' : '−') + nb(Math.abs(p * 100).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })) + ' %';
  const eurPrice = coin => { const u = M.priceUSD(coin); return u == null ? null : u * FX.perUSD('EUR'); };
  const fmtEur = v => v == null ? '' : M.fmtPrice(v, '€');

  /* ---------- En-tête et pied de page ---------- */
  /* La landing ne mène jamais directement dans l'app : tout passe par la connexion ou l'inscription. */
  U.header('home'); U.footer('home');
  const nav = () => document.querySelector('.topnav-sticky');
  const darkSections = [...document.querySelectorAll('.dark')];
  let toneQueued = false;
  function headerTone() {
    const h = nav(); if (!h) return;
    const y = 40, el = darkSections.find(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom >= y; });
    h.classList.toggle('on-dark', !!el);
  }
  window.addEventListener('scroll', () => { if (toneQueued) return; toneQueued = true; requestAnimationFrame(() => { toneQueued = false; headerTone(); }); }, { passive: true });

  /* ---------- Découpe des titres en blocs animables ---------- */
  document.querySelectorAll('[data-split] .line').forEach(l => { l.innerHTML = `<span>${l.innerHTML}</span>`; });
  /* Apostrophes des grands titres : typographiques et espacées, sinon elles mordent sur les lettres voisines */
  document.querySelectorAll('.lx-title, .lx-h2, .lx-final-title').forEach(h => { h.innerHTML = h.innerHTML.replace(/['’](?=[^<>]*(<|$))/g, '<span class="apo">’</span>'); });

  /* ---------- Ancres : défilement natif du navigateur ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || a.getAttribute('href').length < 2) return;
    const t = document.querySelector(a.getAttribute('href')); if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  });

  /* ---------- Barre de progression ---------- */
  const bar = $('progress');
  let barQueued = false;
  const onScroll = () => { barQueued = false; const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`; };
  window.addEventListener('scroll', () => { if (!barQueued) { barQueued = true; requestAnimationFrame(onScroll); } }, { passive: true }); onScroll();


  /* ================= 1. Hero ================= */
  $('hero-fallback').innerHTML = U.logoLight(300);

  const hc = $('hero-chart'), hctx = hc.getContext('2d');
  function sizeCanvas(cv, cap = 1.5) { const r = cv.getBoundingClientRect(), dpr = Math.min(cap, devicePixelRatio || 1); cv.width = Math.max(1, r.width * dpr); cv.height = Math.max(1, r.height * dpr); return dpr; }
  /* Fond vivant : on part des vraies bougies du Bitcoin, puis le graphique continue de défiler.
     Une nouvelle bougie se forme à droite toutes les 1,4 s (suite simulée, purement décorative).
     Pour rester léger : 30 images par seconde, résolution simple, pause hors écran ou onglet masqué. */
  const CANDLE_MS = 1400;
  let hs = null, heroOn = true;
  function drawHero(reveal) {
    const { data, vis, W, H } = hs, n = data.length, from = Math.max(0, n - vis - 2), step = W / vis, bw = Math.max(2, step * 0.55);
    let lo = Infinity, hi = -Infinity;
    for (let i = from; i < n; i++) { if (data[i].l < lo) lo = data[i].l; if (data[i].h > hi) hi = data[i].h; }
    hs.lo += (lo - hs.lo) * 0.08; hs.hi += (hi - hs.hi) * 0.08;
    const y = p => H * 0.1 + (hs.hi - p) / (hs.hi - hs.lo || 1) * H * 0.8;
    hctx.clearRect(0, 0, W, H);
    const shown = from + Math.ceil((n - from) * reveal);
    for (let i = from; i < shown; i++) {
      const d = data[i], x = W - step * ((n - 1 - i) + hs.p + 2);
      hctx.strokeStyle = hctx.fillStyle = d.c >= d.o ? 'rgba(95,181,140,.95)' : 'rgba(243,242,238,.38)';
      hctx.lineWidth = 1; hctx.beginPath(); hctx.moveTo(x, y(d.h)); hctx.lineTo(x, y(d.l)); hctx.stroke();
      hctx.fillRect(x - bw / 2, y(Math.max(d.o, d.c)), bw, Math.max(1.5, Math.abs(y(d.o) - y(d.c))));
    }
    if (reveal >= 1) { // ligne du dernier prix et point lumineux sur la bougie en cours
      const d = data[n - 1], yy = y(d.c), x = W - step * (hs.p + 2);
      hctx.strokeStyle = 'rgba(95,181,140,.5)'; hctx.setLineDash([4, 6]); hctx.beginPath(); hctx.moveTo(0, yy); hctx.lineTo(W, yy); hctx.stroke(); hctx.setLineDash([]);
      hctx.fillStyle = 'rgba(95,181,140,.25)'; hctx.beginPath(); hctx.arc(x, yy, 9 + Math.sin(performance.now() / 300) * 3, 0, 6.3); hctx.fill();
      hctx.fillStyle = '#5FB58C'; hctx.beginPath(); hctx.arc(x, yy, 3.5, 0, 6.3); hctx.fill();
    }
  }
  function sizeHero() { sizeCanvas(hc, 1); hs.W = hc.width; hs.H = hc.height; hs.vis = innerWidth < 640 ? 38 : 90; }
  function playHero(src) {
    const data = src.map(d => ({ o: d.o, h: d.h, l: d.l, c: d.c }));
    const vol = data.reduce((s, d) => s + Math.abs(d.c - d.o) / d.o, 0) / data.length || 0.004;
    hs = { data, vol, p: 0, lo: Math.min(...data.map(d => d.l)), hi: Math.max(...data.map(d => d.h)) };
    sizeHero();
    if (reduced) { drawHero(1); return; }
    const t0 = performance.now(); let last = t0;
    (function f(t) {
      requestAnimationFrame(f);
      if (!heroOn || document.hidden || t - last < 33) return;
      const dt = Math.min(100, t - last); last = t;
      const reveal = Math.min(1, (t - t0) / 1600);
      if (reveal >= 1) {
        const d = hs.data[hs.data.length - 1];
        d.c = Math.max(d.c * (1 + (Math.random() - 0.5) * hs.vol * 0.9), 1e-9); if (d.c > d.h) d.h = d.c; if (d.c < d.l) d.l = d.c;
        hs.p += dt / CANDLE_MS;
        if (hs.p >= 1) { hs.p -= 1; hs.data.push({ o: d.c, h: d.c, l: d.c, c: d.c }); if (hs.data.length > 200) hs.data.shift(); }
      }
      drawHero(reveal);
    })(t0);
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { heroOn = es[0].isIntersecting; }).observe(hc);
  let resizeT = 0;
  window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (!hs) return; sizeHero(); if (reduced) drawHero(1); }, 200); });

  /* Apparition du titre */
  if (anim) {
    G.from('.lx-title .line > span', { yPercent: 115, rotate: 4, duration: 1.2, ease: 'expo.out', stagger: 0.12, delay: 0.1 });
    G.from('.lx-hero [data-fade]', { y: 30, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1, delay: 0.6 });
    G.to('.lx-hero-chart', { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.lx-hero', start: 'top top', end: 'bottom top', scrub: true } });
    G.to('.lx-title', { yPercent: -18, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.lx-hero', start: 'top top', end: 'bottom top', scrub: true } });
    G.to('.lx-hero-logo', { yPercent: 30, rotate: 8, ease: 'none', scrollTrigger: { trigger: '.lx-hero', start: 'top top', end: 'bottom top', scrub: true } });
  }

  /* ================= 5. L'app en défilement horizontal ================= */
  const track = $('track');
  let hTween = null;
  if (anim && desktop()) {
    hTween = G.to(track, { x: () => -(track.scrollWidth - innerWidth), ease: 'none', scrollTrigger: { trigger: '#app', pin: true, scrub: 1, end: () => '+=' + (track.scrollWidth - innerWidth), invalidateOnRefresh: true } });
  }
  /* Déclenche une animation quand un panneau devient visible (dans le défilement horizontal ou non) */
  function whenVisible(el, cb) {
    if (hTween) { ST.create({ trigger: el, containerAnimation: hTween, start: 'left 75%', once: true, onEnter: cb }); return; }
    if (reduced || !('IntersectionObserver' in window)) { cb(); return; }
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { cb(); io.disconnect(); } }), { threshold: 0.35 }); io.observe(el);
  }
  const panels = [...document.querySelectorAll('.lx-panel')];
  // 01 Cours : cartes en éventail
  const tints = ['#F0E7D3', '#DDEFE4', '#F6E3DC', '#DFE5F0', '#EFE9C9'];
  const picks = [0, 4, 6, 8, 11].map(i => D.COURSES[i]).filter(Boolean);
  $('course-cards').innerHTML = picks.map((c, i) => `<div class="c" style="z-index:${i}"><i class="img" style="background-image:url('${c.thumb}')"></i><span class="tx"><small>Chapitre ${c.chapter}, ${c.lessons.length} cours</small><b>${U.esc(c.title)}</b></span></div>`).join('');
  whenVisible(panels[0], () => { const spread = innerWidth < 640 ? 22 : 70; [...$('course-cards').children].forEach((c, i, a) => { const k = i - (a.length - 1) / 2; c.style.transform = `translateX(${k * spread}px) rotate(${k * (innerWidth < 640 ? 6 : 9)}deg)`; }); });
  // 03 Moneo IA : la discussion s'écrit toute seule
  const chat = $('ai-chat');
  const script = [['u', "C'est quoi un ETF ?"], ['a', "C'est un fonds qui regroupe des centaines d'entreprises. En achetant une part, tu investis dans toutes à la fois, ce qui répartit le risque."], ['u', 'Et je devrais en acheter ?'], ['a', "Je ne peux pas te dire quoi acheter. Pour t'aider à décider : dans combien de temps auras-tu besoin de cet argent ?"]];
  whenVisible(panels[2], async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    for (const [who, txt] of script) {
      let typing;
      if (who === 'a') { typing = document.createElement('div'); typing.className = 'm a in'; typing.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>'; chat.appendChild(typing); await wait(reduced ? 0 : 900); typing.remove(); }
      const m = document.createElement('div'); m.className = 'm ' + who; m.textContent = txt; chat.appendChild(m);
      setTimeout(() => m.classList.add('in'), 30); await wait(reduced ? 0 : 700);
    }
  });
  // 04 Classement : le podium monte
  whenVisible(panels[3], () => $('podium').classList.add('grow'));
  // 05 Dashboard : la valeur grimpe
  whenVisible(panels[4], () => { const box = document.querySelector('.lx-dash'); box.classList.add('in'); const o = { v: 10000 }; if (anim) G.to(o, { v: 10480, duration: 1.6, ease: 'power2.out', onUpdate: () => { $('dash-value').textContent = eur(Math.round(o.v)); } }); else $('dash-value').textContent = eur(10480); });

  /* ================= 6. Mur des marchés ================= */
  const TICK = ['BTC', 'ETH', 'xyz:SP500', 'xyz:AAPL', 'xyz:NVDA', 'xyz:GOLD', 'SOL', 'xyz:TSLA', 'xyz:MSFT', 'xyz:CL', 'xyz:XYZ100', 'HYPE', 'xyz:AMZN', 'xyz:SILVER', 'XRP', 'xyz:META', 'DOGE', 'xyz:GOOGL', 'xyz:JP225', 'xyz:NFLX'];
  const last = {};
  function drawTiles(first) {
    const list = TICK.filter(c => M.get(c) && M.priceUSD(c) != null);
    if (first) $('tiles').innerHTML = list.map(c => `<div class="lx-tile" data-c="${c}"><div class="row-between"><span class="row" style="gap:10px">${M.iconHTML(c, 32)}<b>${U.esc(M.get(c).name.split(' (')[0])}</b></span></div><span class="px num"></span><span class="ch num"></span></div>`).join('');
    list.forEach(c => {
      const el = document.querySelector(`.lx-tile[data-c="${CSS.escape(c)}"]`); if (!el) return;
      const p = eurPrice(c), ch = M.change24(c);
      el.querySelector('.px').textContent = fmtEur(p);
      const chEl = el.querySelector('.ch'); chEl.textContent = ch == null ? '' : pct(ch) + ' en 24 h'; chEl.style.color = ch == null ? '' : ch >= 0 ? 'var(--green)' : 'var(--red)';
      el.classList.toggle('up', ch != null && ch >= 0); el.classList.toggle('down', ch != null && ch < 0);
      last[c] = p;
    });
  }
  async function drawMini() {
    try {
      const cs = await M.candles('BTC', '4h', Date.now() - 30 * 864e5, Date.now()), r = FX.perUSD('EUR');
      if (!cs.length) return;
      const data = cs.map(c => ({ o: c.o * r, h: c.h * r, l: c.l * r, c: c.c * r }));
      $('mini-chart').innerHTML = C.candleSVG(data, 600, 260);
      $('mini-ico').innerHTML = M.iconHTML('BTC', 26); $('mini-price').textContent = fmtEur(eurPrice('BTC'));
      // repères d'illustration : un achat au plus bas de la première moitié, une vente au plus haut de la seconde
      const half = Math.floor(data.length / 2), iB = data.slice(0, half).reduce((b, d, i, a) => d.l < a[b].l ? i : b, 0), iS = half + data.slice(half).reduce((b, d, i, a) => d.h > a[b].h ? i : b, 0);
      const svg = $('mini-chart').querySelector('svg'), max = Math.max(...data.map(d => d.h)), min = Math.min(...data.map(d => d.l)), yy = p => 16 + (max - p) / (max - min) * (260 - 32), step = 600 / data.length;
      svg.insertAdjacentHTML('beforeend', `<g><rect x="${(iB + 0.5) * step - 9}" y="${Math.min(240, yy(data[iB].l) + 8)}" width="18" height="18" rx="5" fill="#1F6E52"/><text x="${(iB + 0.5) * step}" y="${Math.min(240, yy(data[iB].l) + 8) + 13}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" font-family="Instrument Sans">B</text></g><g><rect x="${(iS + 0.5) * step - 9}" y="${Math.max(2, yy(data[iS].h) - 26)}" width="18" height="18" rx="5" fill="#C2453B"/><text x="${(iS + 0.5) * step}" y="${Math.max(2, yy(data[iS].h) - 26) + 13}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" font-family="Instrument Sans">S</text></g>`);
    } catch (e) { /* le panneau garde son titre */ }
  }
  /* Le graphique du hero part tout de suite, sans attendre la liste des marchés */
  M.candles('BTC', '1h', Date.now() - 160 * 3600e3, Date.now()).then(cs => playHero(cs.length > 40 ? cs : C.demoCandles(160, 100, 0.012, 7))).catch(() => playHero(C.demoCandles(160, 100, 0.012, 7)));
  (async () => {
    try {
      await M.init(); M.loadDayChanges(['xyz']).then(() => drawTiles(false)).catch(() => {});
      drawTiles(true); drawMini();
      if (anim) { ST.batch('.lx-tile', { start: 'top 90%', once: true, onEnter: b => G.from(b, { y: 40, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.04, clearProps: 'transform,opacity' }) }); ST.refresh(); }
      /* Mise à jour des prix toutes les 10 s, seulement quand l'onglet est visible */
      setInterval(async () => { if (document.hidden) return; try { await M.refreshMids(); drawTiles(false); } catch (e) { /* on garde les derniers prix */ } }, 10000);
    } catch (e) { $('tiles').innerHTML = ''; }
  })();

  /* Cartes des marchés au survol : la carte s'incline vers la souris et un reflet suit le pointeur */
  if (!reduced && window.matchMedia('(pointer: fine)').matches) {
    const wall = $('tiles'); let hot = null;
    const cool = () => { if (hot) { hot.style.removeProperty('--rx'); hot.style.removeProperty('--ry'); hot = null; } };
    wall.addEventListener('pointermove', e => {
      const t = e.target.closest('.lx-tile'); if (t !== hot) cool(); if (!t) return; hot = t;
      const r = t.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      t.style.setProperty('--ry', ((px - 0.5) * 14).toFixed(1) + 'deg'); t.style.setProperty('--rx', ((0.5 - py) * 12).toFixed(1) + 'deg');
      t.style.setProperty('--mx', (px * 100).toFixed(0) + '%'); t.style.setProperty('--my', (py * 100).toFixed(0) + '%');
    });
    wall.addEventListener('pointerleave', cool);
  }

  /* ================= Parcours : trois niveaux à explorer ================= */
  const lvHost = $('levels'), lvPanel = $('level-panel');
  const LV = D.NIVEAUX.map(n => ({ ...n, chapters: D.COURSES.filter(c => c.niveau === n.n) }));
  const dur = min => { const h = Math.floor(min / 60), m = min % 60; return (h ? h + ' h' : '') + (h && m ? ' ' : '') + (m ? m + ' min' : ''); };
  /* Même règle que le script qui génère les pages cours/chapitre-N-titre */
  const chapSlug = t => t.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  let lvActive = -1, lvTimer = 0, lvAuto = !reduced;
  lvHost.innerHTML = LV.map((l, i) => `<button type="button" class="lx-level" role="tab" data-i="${i}" aria-selected="false"><span class="mono">Niveau ${l.n}</span><span class="lx-level-body"><b>${U.esc(l.title)}</b><small>${l.chapters.length} chapitres</small></span><i class="lx-level-timer" aria-hidden="true"></i></button>`).join('');
  const lvBtns = [...lvHost.querySelectorAll('.lx-level')];
  function setLevel(i) {
    if (i === lvActive) return; lvActive = i;
    const l = LV[i], nFree = l.chapters.filter(c => c.free).length, free = nFree > 0;
    lvBtns.forEach((b, k) => { b.classList.toggle('active', k === i); b.classList.toggle('past', k < i); b.setAttribute('aria-selected', k === i); b.classList.remove('timing'); });
    lvPanel.innerHTML = `<div class="lx-level-info"><span class="lx-level-num">0${l.n}</span><h3>${U.esc(l.title)}</h3><p>${U.esc(l.desc)}</p><div class="lx-level-tags"><span class="tag ${free ? 'free' : ''}">${nFree === l.chapters.length ? "Inclus dans l'offre gratuite" : nFree ? `${nFree} chapitres gratuits` : 'Premium'}</span><span class="tag plain">${l.chapters.reduce((s, c) => s + c.lessons.length, 0)} cours</span></div></div>
      <ol class="lx-chapters">${l.chapters.map((c, k) => `<li style="--i:${k}"><span class="n">${c.chapter}</span><span class="t"><b><a href="cours/chapitre-${c.chapter}-${chapSlug(c.title)}">${U.esc(c.title)}</a></b><small>${U.esc(c.desc)}</small></span><span class="d">${c.lessons.length} cours</span></li>`).join('')}</ol>`;
    if (lvAuto) { void lvBtns[i].offsetWidth; lvBtns[i].classList.add('timing'); }
  }
  /* Défilement automatique des niveaux tant que le visiteur n'a pas pris la main */
  function autoLevels(on) { clearInterval(lvTimer); if (on && lvAuto) lvTimer = setInterval(() => setLevel((lvActive + 1) % LV.length), 5000); }
  const takeOver = () => { if (!lvAuto) return; lvAuto = false; autoLevels(false); lvBtns.forEach(b => b.classList.remove('timing')); };
  lvHost.addEventListener('click', e => { const b = e.target.closest('.lx-level'); if (b) { takeOver(); setLevel(+b.dataset.i); } });
  lvHost.addEventListener('pointerover', e => { const b = e.target.closest('.lx-level'); if (b && e.pointerType === 'mouse') { takeOver(); setLevel(+b.dataset.i); } });
  lvHost.addEventListener('keydown', e => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; takeOver(); const n = (lvActive + (e.key === 'ArrowRight' ? 1 : LV.length - 1)) % LV.length; setLevel(n); lvBtns[n].focus(); });
  lvPanel.addEventListener('pointerenter', takeOver);
  setLevel(0);
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { const on = es[0].isIntersecting; autoLevels(on); if (on && lvAuto && lvBtns[lvActive]) lvBtns[lvActive].classList.add('timing'); }, { threshold: 0.3 }).observe(lvHost);

  /* ================= Parcours, offres, FAQ : apparitions ================= */
  if (anim) {
    document.querySelectorAll('.lx-h2[data-split], .lx-final-title').forEach(h => G.from(h.querySelectorAll('.line > span'), { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: h, start: 'top 82%' } }));
    G.utils.toArray('.lx-head .lx-kicker, .lx-sub, .plan-card, .faq details').forEach(el => G.from(el, { y: 40, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));
    G.from('.lx-level', { y: 120, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.1, clearProps: 'transform,opacity', scrollTrigger: { trigger: '.lx-levels', start: 'top 85%' } });
  }

  /* ================= 9. Final : des bougies qui montent ================= */
  const rain = $('rain'), rctx = rain.getContext('2d');
  let drops = [], running = false, rainDpr = 1;
  function seed() { rainDpr = sizeCanvas(rain); drops = Array.from({ length: Math.round(rain.width / (70 * rainDpr)) }, () => spawn(rainDpr, true)); }
  function spawn(dpr, any) { const h = (20 + Math.random() * 70) * dpr; return { x: Math.random() * rain.width, y: any ? Math.random() * rain.height : rain.height + h, h, w: (6 + Math.random() * 10) * dpr, v: (0.4 + Math.random() * 1.4) * dpr, up: Math.random() > 0.3, a: 0.15 + Math.random() * 0.5 }; }
  function frame() {
    if (!running) return;
    const dpr = rainDpr;
    rctx.clearRect(0, 0, rain.width, rain.height);
    drops.forEach((d, i) => {
      d.y -= d.v; if (d.y + d.h < -20) drops[i] = spawn(dpr, false);
      rctx.globalAlpha = d.a; rctx.fillStyle = rctx.strokeStyle = d.up ? '#5FB58C' : '#F3F2EE';
      rctx.fillRect(d.x - d.w / 2, d.y, d.w, d.h); rctx.lineWidth = dpr; rctx.beginPath(); rctx.moveTo(d.x, d.y - d.h * 0.3); rctx.lineTo(d.x, d.y + d.h * 1.3); rctx.stroke();
    });
    rctx.globalAlpha = 1; requestAnimationFrame(frame);
  }
  if (!reduced && 'IntersectionObserver' in window) {
    new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting && !running) { running = true; if (!drops.length) seed(); requestAnimationFrame(frame); } else if (!en.isIntersecting) running = false; })).observe(rain);
    /* Le fond suit la taille réelle de la section : sans cela, les bougies ne couvraient pas toute la largeur */
    if ('ResizeObserver' in window) new ResizeObserver(() => { if (drops.length) seed(); }).observe(rain); else window.addEventListener('resize', () => { if (drops.length) seed(); });
  }


  /* Premier état de l'en-tête posé sans transition, pour qu'il soit sombre dès l'affichage sur le hero */
  const hd = nav(); if (hd) { hd.classList.add('no-anim'); headerTone(); setTimeout(() => hd.classList.remove('no-anim'), 600); }
  if (anim) { window.addEventListener('load', () => ST.refresh()); if (document.fonts) document.fonts.ready.then(() => ST.refresh()); }
})();
