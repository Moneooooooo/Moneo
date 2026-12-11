/* Moneo : état local. Tout est stocké dans le navigateur (localStorage).
   Structure : { accounts: { [email]: { profile, pw, data } }, session: email|null }
   data : { ccy, start, trades[], credits[], referrals[], progress{}, chat[], convs[], notif{}, lastSeen }
   credit : { id, ts, type:'recharge'|'premium'|'referral'|'monthly', amount (dans la devise du compte) }
   trade : { id, ts, coin, side:'buy'|'sell', qty, price (dans la devise du compte), priceUsd }
   conv (Moneo IA) : { id, title, msgs[], updatedAt }                                                  */
window.MoneoStore = (function () {
  'use strict';
  const KEY = 'moneo.v2';
  const FX = () => window.MoneoFX;

  function freshData(ccy) {
    ccy = ccy || (FX() ? FX().pref() : 'EUR');
    const start = FX() ? FX().info(ccy).start : 10000;
    return { ccy, start, trades: [], credits: [], referrals: [], progress: {}, chat: [], convs: [], notif: { daily: true, price: true, weekly: false, news: false }, lastSeen: null };
  }
  /* Comptes créés avant l'ajout des devises : euros, 10 000 de départ. */
  function migrate(d) { if (!d) return d; if (!d.ccy) d.ccy = 'EUR'; if (!d.start) d.start = 10000; if (!d.convs) d.convs = []; if (!d.chat) d.chat = []; if (!d.credits) d.credits = []; if (!d.referrals) d.referrals = []; return d; }
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) { const db = JSON.parse(raw); db.accounts = db.accounts || {}; Object.keys(db.accounts).forEach(e => { if (db.accounts[e].profile && db.accounts[e].profile.demo) { delete db.accounts[e]; if (db.session === e) db.session = null; } }); Object.values(db.accounts).forEach(a => migrate(a.data)); return db; } } catch (e) { /* stockage indisponible */ }
    return { accounts: {}, session: null };
  }
  function save(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* ignore */ } }
  let db = load();

  async function hash(str) {
    try { const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('moneo:' + str)); return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join(''); }
    catch (e) { return 'plain:' + str; }
  }

  /* Code de parrainage : 8 caractères sans lettres ni chiffres ambigus */
  function newCode() { const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return Array.from(crypto.getRandomValues(new Uint8Array(8)), b => abc[b % abc.length]).join(''); }
  const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const api = {
    user() { const e = db.session; return e && db.accounts[e] ? { email: e, ...db.accounts[e].profile } : null; },
    data() { const e = db.session; return e && db.accounts[e] ? db.accounts[e].data : null; },
    start() { const d = api.data(); return d ? d.start : (FX() ? FX().info().start : 10000); },
    /* Tous les comptes de ce navigateur (pour le classement) : prénom, initiale, données de portefeuille. */
    allAccounts() { return Object.entries(db.accounts).map(([email, a]) => ({ email, profile: a.profile, data: a.data, me: email === db.session })); },
    update(fn) { const e = db.session; if (!e || !db.accounts[e]) return; fn(db.accounts[e].data); save(db); },
    updateProfile(fn) { const e = db.session; if (!e || !db.accounts[e]) return; fn(db.accounts[e].profile); save(db); },
    logout() { db.session = null; save(db); },
    /* ref : code de parrainage reçu dans le lien d'invitation. Renvoie { ref, local } : local vaut true quand le parrain
       a son compte dans ce navigateur et vient d'être crédité ici. */
    async signup({ firstName, lastName, email, birth, password, level, ref }) {
      email = (email || '').trim().toLowerCase();
      if (!firstName || !email || !password) throw new Error('Prénom, e-mail et mot de passe sont obligatoires.');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Vérifie ton adresse e-mail.');
      if (password.length < 8) throw new Error('Le mot de passe doit faire au moins 8 caractères.');
      if (db.accounts[email]) throw new Error('Un compte existe déjà avec cet e-mail. Connecte-toi.');
      db.accounts[email] = { profile: { firstName: firstName.trim(), lastName: (lastName || '').trim(), birth: birth || '', level: level ?? 0, createdAt: Date.now() }, pw: await hash(password), data: freshData() };
      const acc = db.accounts[email], code = /^[A-Z0-9]{6,12}$/.test(ref || '') ? ref : '';
      acc.profile.refCode = newCode(); acc.data.tour = 'todo';
      let local = false;
      if (code) {
        acc.profile.referredBy = code;
        const host = Object.values(db.accounts).find(a => a !== acc && a.profile.refCode === code);
        if (host) { migrate(host.data); host.data.credits.push({ id: newId('k'), ts: Date.now(), type: 'referral', amount: Math.round((FX() ? FX().info(host.data.ccy).start : 10000) / 10) }); host.data.referrals.push({ ts: Date.now(), name: firstName.trim() }); local = true; }
      }
      db.session = email; save(db);
      return { ref: code, local, id: newId('n') };
    },
    async login(email, password) {
      email = (email || '').trim().toLowerCase();
      const acc = db.accounts[email];
      if (!acc) throw new Error('Aucun compte avec cet e-mail. Crée un compte pour commencer.');
      if (acc.pw !== await hash(password)) throw new Error('Mot de passe incorrect.');
      db.session = email; save(db);
    },
    deleteAccount() { const e = db.session; if (!e) return; delete db.accounts[e]; db.session = null; save(db); },

    /* ----- capital fictif -----
       10 000 à la création du compte (data.start), puis des crédits datés : recharge payante, bonus Premium,
       parrainage, recrédit du début de mois pour un compte à zéro. */
    RECHARGE_PRICE: '2,99 €',
    unit() { const d = api.data(); return FX() ? FX().info(d ? d.ccy : undefined).start : 10000; },
    credits() { const d = api.data(); return d ? d.credits || [] : []; },
    capitalAt(ts = Infinity) { const d = api.data(); if (!d) return api.start(); return d.start + (d.credits || []).reduce((s, c) => s + (c.ts <= ts ? c.amount : 0), 0); },
    capital() { return api.capitalAt(Infinity); },
    addCredit(type, amount, extra) { api.update(d => { (d.credits = d.credits || []).push({ id: newId('k'), ts: Date.now(), type, amount, ...(extra || {}) }); }); },
    recharge(pay) { api.addCredit('recharge', api.unit(), pay && pay.session ? { session: pay.session } : null); },
    /* Parrainage */
    refCode() { const u = api.user(); if (!u) return ''; if (!u.refCode) api.updateProfile(p => { p.refCode = newCode(); }); return api.user().refCode; },
    referralAmount() { return Math.round(api.unit() / 10); },
    referrals() { const d = api.data(); return d ? d.referrals || [] : []; },
    /* total : nombre d'amis inscrits connu du serveur. Crédite ceux qui ne l'ont pas encore été. */
    creditReferrals(total) {
      const d = api.data(); if (!d) return 0;
      const add = Math.min(50, Math.floor(total) - (d.refRemote || 0)); if (!(add > 0)) return 0;
      const amount = api.referralAmount();
      api.update(x => { for (let i = 0; i < add; i++) { x.credits.push({ id: newId('k') + i, ts: Date.now(), type: 'referral', amount }); x.referrals.push({ ts: Date.now() }); } x.refRemote = (x.refRemote || 0) + add; });
      return add;
    },
    /* Didacticiel de bienvenue : proposé une fois aux comptes créés après son arrivée */
    tourPending() { const d = api.data(); return !!d && d.tour === 'todo'; },
    tourDone() { api.update(d => { d.tour = 'done'; }); },

    /* ----- devise : convertit tout le portefeuille au taux du jour ----- */
    setCurrency(ccy) {
      if (FX()) FX().setPref(ccy);
      const d = api.data(); if (!d || d.ccy === ccy) return;
      api.update(x => {
        if (!x.trades.length) { const k = FX().info(ccy).start / x.start; x.start = FX().info(ccy).start; (x.credits || []).forEach(c => { c.amount = Math.round(c.amount * k); }); }
        else {
          const f = FX().perUSD(ccy) / FX().perUSD(x.ccy);
          x.start = Math.round(x.start * f * 100) / 100;
          x.trades.forEach(t => { t.price = t.price * f; });
          (x.credits || []).forEach(c => { c.amount = Math.round(c.amount * f * 100) / 100; });
          Object.values(x.orders || {}).forEach(o => { if (o.tp) o.tp *= f; if (o.sl) o.sl *= f; });
          if (x.lastSeen) x.lastSeen.total *= f;
        }
        x.ccy = ccy;
      });
    },

    /* ----- offre : Gratuit (3 chapitres, actifs de base, 2 questions par jour à Moneo IA) ou Premium (tout, plus 10 000 fictifs) ----- */
    AI_FREE_PER_DAY: 2,
    plan() { const u = api.user(); return u && u.plan === 'premium' ? 'premium' : 'free'; },
    isPremium() { return api.plan() === 'premium'; },
    /* Questions restantes aujourd'hui (Infinity en Premium) */
    aiLeft() {
      if (api.isPremium()) return Infinity;
      const d = api.data(), day = new Date().toLocaleDateString('fr-CA');
      const n = d && d.ai && d.ai.day === day ? d.ai.n : 0;
      return Math.max(0, api.AI_FREE_PER_DAY - n);
    },
    countAiQuestion() { if (api.isPremium()) return; const day = new Date().toLocaleDateString('fr-CA'); api.update(d => { d.ai = d.ai && d.ai.day === day ? { day, n: d.ai.n + 1 } : { day, n: 1 }; }); },
    /* Abonnement Premium : l'offre est portée par le profil du compte */
    PREMIUM_PRICE: '4,99 €',
    /* pay : références du paiement Stripe ({ session, subscription }), absent si l'offre est activée sans paiement */
    /* Le premier passage à Premium ajoute une fois 10 000 fictifs au capital. */
    subscribe(pay) {
      api.updateProfile(p => { p.plan = 'premium'; p.premiumSince = Date.now(); if (pay) p.stripe = pay; else delete p.stripe; });
      const d = api.data(); if (d && !d.premiumBonus) { api.addCredit('premium', api.unit()); api.update(x => { x.premiumBonus = true; }); }
    },
    cancelPremium() { api.updateProfile(p => { p.plan = 'free'; delete p.premiumSince; delete p.stripe; }); },
    /* Paiement en cours : on garde une référence avant de partir chez Stripe, pour reconnaître le retour */
    startCheckout(after, kind) { const ref = 'm' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); api.update(d => { d.checkout = { ref, at: Date.now(), after: after || '', kind: kind || 'premium' }; }); return ref; },
    pendingCheckout() { const d = api.data(), c = d && d.checkout; return c && Date.now() - c.at < 6 * 3600e3 ? c : null; },
    clearCheckout() { api.update(d => { delete d.checkout; }); },

    /* ----- progression ----- */
    markViewed(courseId) { api.update(d => { d.progress[courseId] = { ...(d.progress[courseId] || {}), viewed: true, lastAt: Date.now() }; }); },
    saveQuiz(courseId, score, total) { api.update(d => { d.progress[courseId] = { ...(d.progress[courseId] || {}), viewed: true, lastAt: Date.now(), quiz: { score, total, at: Date.now() } }; }); },
    courseProgress(courseId) { const d = api.data(); const p = d && d.progress[courseId]; if (!p) return 0; return p.quiz ? 100 : 50; },
    /* Avancement d'un chapitre : un cours ouvert compte pour moitié, un cours dont le quiz est fait compte en entier */
    chapterProgress(chapter) { const d = api.data(); if (!d || !chapter.lessons.length) return 0; let s = 0; chapter.lessons.forEach(l => { const p = d.progress[l.id]; if (p) s += p.quiz ? 1 : 0.5; }); return Math.round(s / chapter.lessons.length * 100); },

    /* ----- portefeuille ----- */
    addTrade(t) { api.update(d => { d.trades.push({ id: 't' + Date.now().toString(36), ts: Date.now(), ...t }); }); },
    setLastSeen(total) { api.update(d => { d.lastSeen = { ts: Date.now(), total }; }); },

    /* ----- chat de la page Trade ----- */
    pushChat(msg) { api.update(d => { d.chat.push(msg); if (d.chat.length > 60) d.chat = d.chat.slice(-60); }); },
    clearChat() { api.update(d => { d.chat = []; }); },

    /* ----- conversations de la page Moneo IA ----- */
    convs() { const d = api.data(); return d ? [...d.convs].sort((a, b) => b.updatedAt - a.updatedAt) : []; },
    newConv() { const id = 'c' + Date.now().toString(36); api.update(d => { d.convs.push({ id, title: 'Nouvelle discussion', msgs: [], updatedAt: Date.now() }); if (d.convs.length > 30) d.convs = d.convs.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 30); }); return id; },
    pushConv(id, msg) { api.update(d => { const c = d.convs.find(x => x.id === id); if (!c) return; c.msgs.push(msg); if (c.msgs.length > 120) c.msgs = c.msgs.slice(-120); c.updatedAt = Date.now(); if (msg.role === 'user' && c.title === 'Nouvelle discussion') c.title = msg.text.length > 48 ? msg.text.slice(0, 46).trim() : msg.text; }); },
    deleteConv(id) { api.update(d => { d.convs = d.convs.filter(c => c.id !== id); }); },
  };
  return api;
})();
