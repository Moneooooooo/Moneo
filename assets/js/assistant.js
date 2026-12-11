/* Moneo IA : l'assistant de la plateforme.
   Deux moteurs : un modèle de langage open source (via proxy ou Ollama local, voir config.js), et sinon des
   réponses pré-écrites choisies selon la question et le contexte.
   Avec un modèle, Moneo IA répond sur tous les sujets et connaît la plateforme et le compte de l'utilisateur.
   Seule consigne gardée : ne jamais promettre un gain, et rappeler en une phrase, quand il s'agit d'argent réel,
   que la décision revient à l'utilisateur. */
window.MoneoAssistant = (function () {
  'use strict';
  const D = window.MoneoData, U = window.MoneoUI, M = window.MoneoMarket, CFG = window.MoneoConfig.ai;
  const strip = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const link = (id, label) => { const c = D.courseById(id); return c ? `<a href="${c.href}">${label || c.title}</a>` : ''; };
  const ALIASES = { etf: ['etf', 'tracker', 'msci'], action: ['action', 'actions'], obligation: ['obligation', 'obligations', 'bond'], cryptomonnaie: ['crypto', 'bitcoin', 'btc', 'ethereum'], pea: ['pea'], 'compte-titres': ['compte-titres', 'compte titres', 'cto'], volatilite: ['volatil'], diversification: ['diversif'], dividende: ['dividende'], 'flat-tax': ['flat tax', 'impot', 'imposition', 'fiscal'], 'interets-composes': ['interets composes', 'interet compose'], dca: ['dca', 'chaque mois', 'regulier'], risque: ['risque'], rendement: ['rendement'], inflation: ['inflation'], 'livret-a': ['livret'], indice: ['indice'], 'frais-gestion': ['frais'], 'plus-value': ['plus-value', 'plus value'], horizon: ['horizon', 'long terme'], chandelier: ['bougie', 'chandelier'] };
  const CAT_TXT = {
    crypto: "une crypto n'a pas d'entreprise derrière elle. Son prix dépend surtout de la confiance et des effets de mode, donc il peut bouger très fort",
    spot: "une crypto n'a pas d'entreprise derrière elle. Son prix dépend surtout de la confiance et des effets de mode, donc il peut bouger très fort",
    stock: "une action dépend d'une seule entreprise, de ses résultats et de son actualité",
    etf: "un ETF suit tout un panier d'entreprises, il bouge donc avec son marché",
    index: "un indice suit tout un marché, il réagit à l'économie et aux taux d'intérêt",
    commodity: "une matière première suit l'offre, la demande et les tensions entre pays",
    forex: "une devise réagit aux décisions des banques centrales et à l'économie du pays",
    rates: "un taux d'intérêt dépend des banques centrales et de l'inflation",
  };

  function greeting(user) { return `Salut ${U.esc(user.firstName)} ! Une question sur ce graphique, un mot ou ton portefeuille ?`; }

  /* ---------- Réponses pré-écrites ---------- */
  function scripted(q, ctx) {
    const s = strip(q), P = M.fmtPrice;
    if (!ctx.asset) return general(s, ctx);
    const a = ctx.asset, up = ctx.change >= 0, pct = U.pct(ctx.change), typeTxt = CAT_TXT[a.cat] || CAT_TXT.stock;
    if (/plus haut|plus bas|ouverture|cloture|bougie|chandelier|meche|vert|noir/.test(s)) return `Sur la période affichée, ${a.name} a ouvert à ${P(ctx.open)}, est monté jusqu'à ${P(ctx.high)} et descendu jusqu'à ${P(ctx.low)}. Il vaut maintenant ${P(ctx.last)}. Chaque bougie montre le prix d'ouverture, de clôture, le plus haut et le plus bas d'une période. Elle est verte si le prix a monté. Le cours ${link('lire-un-graphique')} explique tout ça.`;
    if (/inquiet|peur|dois-je|je devrais|je dois|faut-il|faut il|c'est le moment|bon moment|acheter \?|vendre \?|conseil|tu me conseilles|quoi acheter|que faire|je fais quoi/.test(s)) return `Ça, c'est à toi de décider. ${a.name} a fait ${pct} ${ctx.tfLabel}, et ${typeTxt}. Demande-toi dans combien de temps tu auras besoin de cet argent, et quelle part de ton portefeuille tu es prêt à y mettre. Pour t'aider : ${link('risque-et-rendement')} et ${link('diversifier')}.`;
    if (/pourquoi|comment ca se fait|explique/.test(s) && /baiss|mont|boug|chut|vari|perd|gagn|hausse|prix/.test(s) || /pourquoi le prix/.test(s)) return `${a.name} a ${up ? 'pris' : 'perdu'} ${pct.replace(/[+−]/, '')} ${ctx.tfLabel}. Un prix monte quand il y a plus d'acheteurs que de vendeurs, et baisse dans le cas inverse. Ici, ${typeTxt}. Je ne suis pas l'actualité au jour le jour, donc pour la raison exacte, regarde les dernières nouvelles. Sur plusieurs années, ces mouvements comptent moins que le temps passé investi (${link('interets-composes', 'intérêts composés')}).`;
    if (/risqu|volatil|dangereu|securis|sur \?|fiable/.test(s) && a.name) { const amp = ctx.high && ctx.low ? (ctx.high - ctx.low) / ctx.low : 0; return `Sur la période affichée, ${a.name} est allé de ${P(ctx.low)} à ${P(ctx.high)}, soit ${U.share(amp)} d'écart. Plus cet écart est grand, plus le risque est grand, car tu peux devoir vendre au mauvais moment. Ici, ${typeTxt}. À lire : ${link('risque-et-rendement')}.`; }
    if (/difference|différence| ou |versus| vs /.test(s)) {
      if (/etf/.test(s) && /action/.test(s)) return `Une action, c'est une seule entreprise. Si elle va mal, ta ligne va mal. Un ETF regroupe des centaines d'entreprises, donc une mauvaise nouvelle isolée pèse peu. Il reste quand même exposé aux baisses du marché. À lire : ${link('comprendre-les-etf')} et ${link('quest-ce-quune-action')}.`;
      if (/pea/.test(s) && /compte/.test(s)) return `Ce sont deux comptes pour ranger tes placements. Dans un PEA, tu paies moins d'impôts sur tes gains après 5 ans (17,2 %), mais tu ne peux acheter que des actions et ETF européens ou éligibles. Dans un compte-titres, tu achètes ce que tu veux, mais tes gains sont taxés à 30 %. À lire : ${link('pea-ou-compte-titres')}.`;
      if (/obligation/.test(s)) return `Avec une action, tu possèdes un bout d'entreprise et tu gagnes si elle grandit. Avec une obligation, tu prêtes de l'argent : tu touches des intérêts et tu es remboursé à la fin. L'obligation bouge moins et sert souvent à amortir les baisses des actions. À lire : ${link('les-obligations')}.`;
      if (/crypto/.test(s)) return `Une action ou un ETF peut perdre 10 % sur un mauvais mois. Une crypto peut perdre autant en une journée. Et derrière une crypto, il n'y a pas de bénéfices d'entreprise, le prix dépend de la confiance. À lire : ${link('crypto-bases-risques')}.`;
      if (/epargn|investi/.test(s)) return `Épargner, c'est mettre de côté sans risque, sur un livret, pour les imprévus et les projets proches. Investir, c'est accepter que la valeur bouge pour espérer gagner plus, avec de l'argent dont tu n'as pas besoin avant plusieurs années. On commence par épargner. À lire : ${link('epargner-avant-investir')}.`;
    }
    const common = shared(s, ctx); if (common) return common;
    return `${a.name} a fait ${pct} ${ctx.tfLabel}. ${typeTxt[0].toUpperCase() + typeTxt.slice(1)}. Tu peux me demander pourquoi le prix a bougé, ce qu'est un ETF ou d'analyser ton portefeuille.`;
  }
  /* Réponses qui ne dépendent pas d'un actif : portefeuille, lexique, classement. */
  function shared(s, ctx) {
    if (/portefeuille|position|solde|liquidit|combien j'ai|ma perf|analyse/.test(s) && ctx.snap) return window.MoneoPortfolio.debriefNow(ctx.snap);
    if (/classement|competition|score moneo|concours/.test(s)) return `Tout le monde part du même capital et on compare en pourcentage. Ton score, c'est ta performance moins la moitié de ta plus grosse chute sur la période. Tout miser sur un actif très risqué ne suffit donc pas pour finir premier. <a href="classement.html">Voir le classement</a>.`;
    for (const [id, als] of Object.entries(ALIASES)) { if (als.some(al => s.includes(al))) { const g = D.termById(id); if (g) return `${g.def} ${g.courses[0] ? 'À lire : ' + link(g.courses[0]) + '.' : ''}`; } }
    /* Lexique : le terme le plus long cité dans la question l'emporte */
    const g = D.GLOSSARY.filter(x => { const t = strip(x.term.split(' (')[0]); return t.length > 3 && s.includes(t); }).sort((a, b) => b.term.length - a.term.length)[0];
    if (g) return `${g.def} ${g.courses[0] ? 'À lire : ' + link(g.courses[0]) + '.' : ''}`;
    if (/prix reel|vrai prix|donnees|d'ou vien|source|levier|perp/.test(s)) return `Ce sont les vrais prix du marché, mis à jour en continu. Ton argent, lui, est fictif : tu peux tester sans rien risquer.`;
    if (/budget|epargn|economis|mettre de cote/.test(s)) return `Avant d'investir, fais ton budget et mets de côté un à trois mois de dépenses sur un livret. Le plus simple : un virement automatique le jour de la paie. Tout est dans ${link('epargner-avant-investir')}.`;
    if (/commencer|debut|par ou|par quoi/.test(s)) return `Commence par ton budget et ton épargne, puis le lien entre risque et rendement. Les placements viennent après. Premier cours : ${link('epargner-avant-investir')}.`;
    return '';
  }
  function general(s, ctx) {
    if (/inquiet|peur|dois-je|je devrais|je dois|faut-il|faut il|c'est le moment|bon moment|conseil|tu me conseilles|quoi acheter|que faire|je fais quoi|meilleur placement/.test(s)) return `Ça, c'est à toi de décider. Demande-toi dans combien de temps tu auras besoin de cet argent, et quelle baisse tu peux encaisser sans paniquer. Pour t'aider : ${link('risque-et-rendement')} et ${link('diversifier')}.`;
    if (/difference|différence| ou |versus| vs /.test(s)) { const r = scripted(s, { ...ctx, asset: { name: '', cat: 'stock', symbol: '' }, tf: '', tfLabel: '', change: 0 }); if (r && !/^ a fait/.test(r)) return r; }
    const common = shared(s, ctx); if (common) return common;
    return `Je n'ai pas de réponse toute prête à ça. Essaie avec un mot précis (« c'est quoi un ETF ? »), un actif (« pourquoi le Bitcoin a bougé ? ») ou « analyse mon portefeuille ».`;
  }
  /* ---------- Modèle de langage ----------
     Le message système décrit Moneo, le compte de l'utilisateur (offre, capital, portefeuille, opérations,
     progression, classement, parrainage) et les cours liés à la question. L'essentiel est placé en premier. */
  const STOP = new Set('comment pourquoi quand quoi quel quelle quels quelles faire fait avec dans pour plus moins veux peux dois cest cette cela sont entre comme aussi alors donc moneo tout tous bien etre avoir vraiment parle explique expliquer dire sais est-ce estce quelque chose'.split(' '));
  function accountContext(ctx, text) {
    const S = window.MoneoStore, u = S.user(), d = S.data(); if (!u || !d) return '';
    const sn = ctx.snap, out = [], n = t => S.credits().filter(c => c.type === t).length, nameOf = c => (M.get(c) || { name: c }).name;
    out.push(`Utilisateur : ${u.firstName}. Offre ${S.isPremium() ? 'Premium' : `Gratuite (${S.AI_FREE_PER_DAY} questions par jour à Moneo IA, ${D.FREE_CHAPTERS} chapitres ouverts sur ${D.COURSES.length})`}. Devise du compte : ${d.ccy}.`);
    out.push(`Capital fictif reçu : ${U.money(S.capital(), 0)}, dont ${U.money(S.start(), 0)} à la création du compte, ${n('recharge')} recharge(s) payante(s), ${n('referral')} parrainage(s), ${n('premium') ? 'le bonus Premium' : 'pas de bonus Premium'}, ${n('monthly')} recrédit(s) de début de mois.`);
    if (sn) {
      out.push(`Portefeuille : valeur ${U.money(sn.total)}, résultat ${U.signed(sn.pnlTotal)} (${U.pct(sn.pnlPct)}) par rapport au capital reçu, liquidités ${U.money(sn.cash)}. Positions : ${sn.positions.length ? sn.positions.map(p => `${p.inst.name} ${p.lev ? 'en Future levier x' + Math.round(p.lev) + ', liquidation à ' + M.fmtPrice(p.liq) : 'en Spot'}, ${U.share(p.weight)} du total, prix moyen ${M.fmtPrice(p.avg)}, résultat ${U.signed(p.pnl)}`).join(' ; ') : 'aucune'}.`);
      out.push(`Opérations (${d.trades.length} au total), les dernières : ${d.trades.slice(-8).map(t => `${new Date(t.ts).toLocaleDateString('fr-FR')} ${t.liquidated ? 'liquidation' : t.side === 'buy' ? 'achat' : 'vente'} ${nameOf(t.coin)} ${U.money(t.qty * t.price, 0)}${t.lev ? ' levier x' + Math.round(t.lev) : ''}`).join(' ; ') || 'aucune'}.`);
    } else out.push("L'utilisateur a choisi de ne pas partager son portefeuille dans cette discussion.");
    const seen = D.LESSONS.filter(l => (d.progress[l.id] || {}).viewed), quiz = seen.filter(l => d.progress[l.id].quiz);
    const avg = quiz.length ? Math.round(quiz.reduce((s, l) => s + d.progress[l.id].quiz.score / d.progress[l.id].quiz.total, 0) / quiz.length * 100) : null;
    const last = seen.slice().sort((a, b) => (d.progress[b.id].lastAt || 0) - (d.progress[a.id].lastAt || 0))[0];
    out.push(`Cours : ${seen.length} ouverts sur ${D.LESSONS.length}, ${quiz.length} quiz faits${avg != null ? `, ${avg} % de bonnes réponses en moyenne` : ''}${last ? `, dernier cours ouvert « ${last.title} »` : ''}.`);
    if (ctx.rank) out.push(ctx.rank.active ? `Compétition du mois : ${ctx.rank.rank}e sur ${ctx.rank.of}, performance ${U.pct(ctx.rank.perf)}, pire baisse ${U.share(ctx.rank.dd, 1)}, Score Moneo ${ctx.rank.score.toFixed(1)}.` : "Compétition du mois : pas encore classé, aucune opération passée.");
    out.push(`Parrainage : ${S.referrals().length} ami(s) inscrit(s) avec son lien.`);
    return out.join('\n');
  }
  function platformContext() {
    const S = window.MoneoStore, unit = U.money(S.unit(), 0), rw = ((window.MoneoConfig.competition || {}).rewards || []).filter(Boolean);
    return `Moneo en bref : plateforme pour apprendre à gérer son argent et s'entraîner à investir sans risque, pensée pour les 18-25 ans. Les prix sont ceux du marché en direct, l'argent est fictif.
Pages : Dashboard (valeur du portefeuille, positions, capital, progression). Trade (plus de 700 actifs : actions, ETF, indices, cryptos, matières premières, devises ; achat en Spot, ou en Future avec un levier réglé au curseur, jusqu'à x50 sur les cryptos et x20 ailleurs, la position est liquidée quand la perte atteint la marge ; graphique en chandeliers avec indicateurs, dessin libre, lignes et Fibonacci). Cours (${D.COURSES.length} chapitres, ${D.LESSONS.length} cours de moins de 5 minutes avec quiz, 3 niveaux). Moneo IA (toi). Classement (compétition du mois : les 3 premiers gagnent une récompense${rw.length ? ', soit ' + rw.join(', ') : ''} ; Score Moneo = performance moins la moitié de la pire baisse ; classement entre amis).
Capital : ${unit} fictifs à la création du compte. Recharge de ${unit} pour ${S.RECHARGE_PRICE}. Premium à ${S.PREMIUM_PRICE} par mois : tous les chapitres, tous les actifs, Moneo IA sans limite et ${unit} fictifs en plus. Chaque ami inscrit avec le lien de parrainage rapporte ${U.money(S.referralAmount(), 0)}. Un compte tombé à zéro est recrédité de ${unit} au début du mois suivant.
Chapitres : ${D.COURSES.map(c => `${c.chapter}. ${c.title}${c.free ? '' : ' (Premium)'}`).join(' ; ')}.`;
  }
  function relatedContext(text) {
    const s = strip(text), words = s.split(/[^a-z0-9]+/).filter(w => w.length > 3 && !STOP.has(w)), out = [];
    if (!words.length) return '';
    const hits = D.LESSONS.map(l => ({ l, n: words.filter(w => strip(l.title).includes(w)).length })).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 5);
    if (hits.length) out.push('Cours Moneo liés à la question : ' + hits.map(x => `« ${x.l.title} » (chapitre ${D.chapterOf(x.l).chapter})`).join(' ; ') + '.');
    const terms = (D.GLOSSARY || []).filter(g => { const t = strip(g.term.split(' (')[0]); return t.length > 3 && s.includes(t); }).slice(0, 3);
    if (terms.length) out.push('Lexique Moneo : ' + terms.map(g => `${g.term} : ${g.def}`).join(' | '));
    return out.join('\n');
  }
  function systemPrompt(ctx, text) {
    const a = ctx.asset;
    return `Tu es Moneo IA, l'assistant intégré à Moneo. Tu réponds à toutes les questions, quel que soit le sujet : argent, investissement, fonctionnement de la plateforme, compte de l'utilisateur, mais aussi études, travail, culture, code ou vie quotidienne. Aucun sujet n'est hors cadre. Tu tutoies et tu réponds en français, ou dans la langue de l'utilisateur, comme un ami qui s'y connaît : direct, concret, avec des chiffres quand ils aident. Adapte la longueur : deux phrases pour une question simple, plusieurs paragraphes courts quand le sujet le demande. Pas de markdown (ni titres, ni gras, ni tableaux), pas d'emoji, pas de tiret cadratin.
Sur les placements, tu peux donner ton avis, analyser un actif, comparer des stratégies, commenter le portefeuille et les opérations de l'utilisateur et dire ce que tu ferais à sa place dans le simulateur. S'il parle d'argent réel, réponds aussi franchement et ajoute une seule phrase pour rappeler que c'est une analyse générale et que la décision lui revient. Ne promets jamais un gain. Tu n'as pas l'actualité en direct : si on te demande la cause exacte d'un mouvement récent, dis-le et donne les causes probables.
Tu connais la plateforme et le compte de l'utilisateur grâce aux informations ci-dessous. Sers-t'en dès que c'est utile.
${accountContext(ctx, text)}
${a ? `Écran en cours : l'utilisateur regarde ${a.name} (${M.CATS[a.cat] || a.cat}, symbole ${a.symbol}) sur la période ${ctx.tf} : dernier prix ${M.fmtPrice(ctx.last)}, variation ${U.pct(ctx.change)} ${ctx.tfLabel}, plus haut ${M.fmtPrice(ctx.high)}, plus bas ${M.fmtPrice(ctx.low)}.` : 'Écran en cours : page de discussion Moneo IA, aucun actif affiché.'}
${relatedContext(text)}
${platformContext()}`;
  }
  const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  const plain = html => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent; };
  function messages(text, ctx, history) {
    /* Interface en anglais ou en espagnol : le modèle répond dans cette langue */
    const L = (window.MoneoI18N || {}).lang, langRule = L === 'en' ? '\n\nLangue : l\'utilisateur utilise Moneo en anglais. Réponds toujours en anglais, sauf s\'il t\'écrit dans une autre langue.' : L === 'es' ? '\n\nLangue : l\'utilisateur utilise Moneo en espagnol. Réponds toujours en espagnol, en le tutoyant, sauf s\'il t\'écrit dans une autre langue.' : '';
    return [{ role: 'system', content: systemPrompt(ctx, text) + langRule }, ...history.slice(-8).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.role === 'user' ? m.text : plain(m.html) })), { role: 'user', content: text }];
  }
  async function viaProxy(msgs) {
    /* Le relais limite les questions par adresse IP, sauf pour un abonné Premium : on lui envoie le statut du compte */
    const S = window.MoneoStore, u = S && S.user ? S.user() : null;
    const body = { messages: msgs, premium: !!(S && S.isPremium && S.isPremium()), subscription: (u && u.stripe && u.stripe.subscription) || '' };
    const r = await withTimeout(fetch(CFG.proxyUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), CFG.timeoutMs);
    if (!r.ok) throw new Error(r.status === 429 ? 'limite quotidienne atteinte pour cette connexion' : 'proxy ' + r.status);
    const j = await r.json(); const t = j.reply || (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content);
    if (!t) throw new Error('réponse vide'); return t;
  }
  async function viaOllama(msgs) {
    const r = await withTimeout(fetch(CFG.ollamaUrl.replace(/\/$/, '') + '/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: CFG.ollamaModel, messages: msgs, stream: false, options: { temperature: 0.5, num_predict: 700 } }) }), CFG.timeoutMs);
    if (!r.ok) throw new Error('ollama ' + r.status);
    const j = await r.json(); if (!j.message || !j.message.content) throw new Error('réponse vide'); return j.message.content;
  }
  /* Nettoie la réponse d'un modèle : pas de tiret cadratin, pas de markdown. */
  const LONG_DASHES = new RegExp('\\s*[' + String.fromCharCode(8212, 8211) + ']\\s*', 'g'); // tirets cadratin et demi-cadratin
  const clean = t => t.trim().replace(LONG_DASHES, ', ').replace(/\*\*|__|^#+\s*/gm, '');
  /* Réponse d'un modèle : texte échappé, les retours à la ligne deviennent des paragraphes */
  const render = t => U.esc(clean(t)).replace(/\n{2,}/g, '<br><br>').replace(/\n/g, '<br>');
  /* Rang dans la compétition du mois, quand le classement est chargé sur la page */
  async function withRank(ctx) {
    if (ctx.rank || !window.MoneoLeaderboard) return;
    try { const r = await withTimeout(window.MoneoLeaderboard.compute('month'), 3000); if (r && r.me) ctx.rank = { active: r.me.active, rank: r.me.rank, of: r.rows.filter(x => x.active).length, perf: r.me.perf, dd: r.me.dd, score: r.me.score }; } catch (e) { /* classement indisponible */ }
  }
  let engine = null, failedAt = 0; // 'proxy' | 'ollama' | 'script' (détecté au premier appel, retenté toutes les 60 s)
  async function ask(text, ctx, history) {
    await withRank(ctx);
    const msgs = messages(text, ctx, history), retry = engine !== 'script' || Date.now() - failedAt > 60e3;
    if (CFG.proxyUrl && retry) { try { const t = await viaProxy(msgs); engine = 'proxy'; return { html: render(t), engine }; } catch (e) { console.warn('Moneo IA proxy :', e.message); } }
    /* Ollama absent : on ne le redemande qu'après 10 min (sessionStorage), pour éviter des erreurs réseau à chaque message. */
    let ollamaOff = 0; try { ollamaOff = +sessionStorage.getItem('moneo.ollama.off') || 0; } catch (e) { /* ignore */ }
    if (CFG.ollamaUrl && retry && Date.now() - ollamaOff > 600e3) { try { const t = await viaOllama(msgs); engine = 'ollama'; return { html: render(t), engine }; } catch (e) { console.warn('Moneo IA Ollama :', e.message); try { sessionStorage.setItem('moneo.ollama.off', Date.now()); } catch (e2) { /* ignore */ } } }
    engine = 'script'; failedAt = Date.now();
    await new Promise(r => setTimeout(r, 500));
    /* Les réponses pré-écrites reconnaissent des mots français : une suggestion traduite est ramenée à son texte d'origine */
    return { html: scripted(window.MoneoI18N ? window.MoneoI18N.source(text) : text, ctx), engine: 'script' };
  }
  const engineLabel = () => engine === 'proxy' ? 'modèle en ligne' : engine === 'ollama' ? `modèle local (${CFG.ollamaModel})` : 'réponses pré-écrites';

  function suggestions(asset) {
    const isC = asset.cat === 'crypto' || asset.cat === 'spot';
    return ['Pourquoi le prix a bougé ?', 'Que veut dire « plus haut » ?', isC ? 'Crypto ou ETF, quelle différence ?' : 'ETF ou action, quelle différence ?', 'Analyse mon portefeuille'];
  }
  /* Repère un actif cité dans la question (« le Bitcoin », « Apple », « NVDA »). */
  const NOT_NAMES = new Set(['or', 'argent', 'euro', 'meta', 'sei', 'near', 'pump', 'people', 'not', 'one', 'link', 'cc', 'mon', 'me', 'io', 'w', 's', 'gas', 'super', 'meme']);
  function detectAsset(text) {
    if (!M.universe()) return null;
    const raw = String(text), s = ' ' + strip(raw).replace(/[^a-z0-9& ]/g, ' ') + ' ';
    const list = M.search('', '').filter(i => i.kind !== 'spot');
    for (const i of list) { const sym = i.symbol.replace(/^k(?=[A-Z])/, ''); if (sym.length >= 2 && new RegExp('(^|[^A-Za-z0-9])' + sym.replace(/[^A-Za-z0-9]/g, '') + '([^A-Za-z0-9]|$)').test(raw) && sym === sym.toUpperCase() && !NOT_NAMES.has(sym.toLowerCase())) return i; }
    for (const i of list) { const n = strip(i.name.split(' (')[0]); if (n.length >= 4 && !NOT_NAMES.has(n) && s.includes(' ' + n + ' ')) return i; }
    if (/\bl'or\b|\bde l'or\b|\bdu l'or\b/i.test(raw)) return M.get('xyz:GOLD') || null;
    return null;
  }
  /* Contexte complet pour la page Moneo IA : actif cité (variation sur 1 mois) et portefeuille si autorisé. */
  async function contextFor(text, opts = {}) {
    const asset = detectAsset(text), ctx = { asset, long: true, snap: opts.portfolio && window.MoneoPortfolio ? window.MoneoPortfolio.snapshot() : null };
    if (asset) {
      ctx.tf = '1M'; ctx.tfLabel = 'sur 1 mois'; ctx.last = M.price(asset.coin);
      try { const cs = await M.candles(asset.coin, '4h', Date.now() - 30 * 864e5, Date.now()); const r = M.rate(); if (cs.length) { ctx.open = cs[0].o * r; ctx.high = Math.max(...cs.map(c => c.h)) * r; ctx.low = Math.min(...cs.map(c => c.l)) * r; ctx.change = (ctx.last ?? cs[cs.length - 1].c * r) / ctx.open - 1; } } catch (e) { /* sans bougies */ }
      if (ctx.change == null) { ctx.change = 0; ctx.open = ctx.high = ctx.low = ctx.last; }
    }
    return ctx;
  }
  const engineState = () => engine;
  return { greeting, ask, scripted, suggestions, engineLabel, engineState, detectAsset, contextFor };
})();
