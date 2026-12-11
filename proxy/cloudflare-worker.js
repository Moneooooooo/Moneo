/* Moneo IA — relais vers un modèle de langage open source.
   À déployer sur Cloudflare Workers (offre gratuite : 100 000 requêtes par jour).
   Le site n'a jamais la clé API : elle reste ici, dans un secret du Worker.

   Déploiement (5 minutes) :
   1. Créer un compte sur https://dash.cloudflare.com → Workers & Pages → Create → Hello World.
   2. Coller ce fichier à la place du code par défaut, puis Deploy.
   3. Settings → Variables and Secrets : ajouter
        AI_API_KEY   (secret)  = ta clé Groq (https://console.groq.com, offre gratuite) ou Mistral (https://console.mistral.ai)
        AI_BASE_URL  (texte)   = https://api.groq.com/openai/v1      (ou https://api.mistral.ai/v1)
        AI_MODEL     (texte)   = openai/gpt-oss-20b                   (ou mistral-small-latest, ministral-8b-latest…)
                                 Liste des modèles Groq disponibles : https://console.groq.com/docs/models
        ALLOWED_ORIGIN (texte) = https://ton-site.exemple  (ou * pendant les tests)
   4. Copier l'URL du Worker (https://moneo-ia.xxx.workers.dev) dans assets/js/config.js → ai.proxyUrl.

   Tous ces fournisseurs exposent une API compatible OpenAI (chat/completions) : seul AI_BASE_URL change.

   Paiement Stripe (facultatif, voir STRIPE.md) : ajouter le secret
        STRIPE_SECRET_KEY (secret) = clé secrète Stripe (sk_test_... pour les essais, sk_live_... en production)
   puis copier l'URL du Worker dans assets/js/config.js, premium.verifyUrl. Deux routes s'ajoutent :
        POST /stripe/verify  { session_id, ref }   confirme qu'une session de paiement est payée
        POST /stripe/status  { subscription }      dit si un abonnement est toujours actif
   La clé secrète ne quitte jamais le Worker.

   Limite par adresse IP (non-abonnés) :
        Storage & Databases → KV → Create : créer un espace, par exemple « moneo-limites ».
        Worker → Bindings → Add binding → KV namespace : nom de variable LIMITS, espace « moneo-limites ».
        FREE_DAILY_LIMIT (texte, facultatif) = questions par jour et par adresse IP sans abonnement (20 par défaut).
   Un abonné Premium dont l'abonnement Stripe est actif n'a aucune limite. Tant que STRIPE_SECRET_KEY n'est pas
   renseigné, le Worker fait confiance au statut Premium envoyé par le site, avec un plafond de sécurité
   PREMIUM_DAILY_CEILING (300 par défaut).

   Parrainage : le même espace KV LIMITS compte les amis inscrits avec un lien d'invitation (routes /parrainage). */

/* Moneo IA répond sur tous les sujets. Seul rappel ajouté ici, côté serveur : pas de gain promis, pas de markdown. */
const RULES = "Rappel : tu es Moneo IA. Tu réponds à toutes les questions, sur tous les sujets, en français sauf si l'utilisateur écrit dans une autre langue, sans markdown. Ne promets jamais un gain. Quand il s'agit d'argent réel, rappelle en une phrase que la décision revient à l'utilisateur.";

export default {
  async fetch(request, env) {
    const origin = env.ALLOWED_ORIGIN || '*';
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (path.endsWith('/parrainage') && (request.method === 'GET' || request.method === 'POST')) {
      try { return await referralRoute(request, env, cors); } catch (e) { return json({ error: String(e.message || e) }, 500, cors); }
    }
    if (request.method !== 'POST') return new Response('Moneo IA proxy', { status: 405, headers: cors });
    if (path.endsWith('/stripe/verify') || path.endsWith('/stripe/status')) {
      try { return await stripeRoute(path, await request.json(), env, cors); } catch (e) { return json({ error: String(e.message || e) }, 500, cors); }
    }
    try {
      const body = await request.json(), messages = body.messages;
      if (!Array.isArray(messages) || !messages.length) return json({ error: 'messages manquants' }, 400, cors);
      // Limite quotidienne par adresse IP pour les non-abonnés. Un abonné Premium vérifié n'a aucune limite.
      const quota = await checkQuota(request, body, env);
      if (!quota.ok) return json({ error: 'limite', limit: quota.limit, message: 'Limite quotidienne atteinte pour cette connexion.' }, 429, cors);
      // Taille bornée, et un court rappel ajouté côté serveur (non modifiable par le site).
      const safe = messages.slice(-12).map(m => ({ role: m.role === 'assistant' ? 'assistant' : m.role === 'system' ? 'system' : 'user', content: String(m.content || '').slice(0, m.role === 'system' ? 12000 : 4000) }));
      safe.push({ role: 'system', content: RULES });
      const model = env.AI_MODEL || 'openai/gpt-oss-20b';
      const payload = { model, messages: safe, temperature: 0.5 };
      // Les modèles GPT-OSS réfléchissent avant de répondre : cette réflexion compte dans le budget de jetons.
      // On la règle au minimum, on ne la renvoie pas, et on laisse assez de place pour la réponse.
      if (/gpt-oss/.test(model)) { payload.reasoning_effort = 'low'; payload.include_reasoning = false; payload.max_completion_tokens = 1800; }
      else payload.max_tokens = 900;
      const r = await fetch((env.AI_BASE_URL || 'https://api.groq.com/openai/v1') + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.AI_API_KEY },
        body: JSON.stringify(payload),
      });
      if (!r.ok) return json({ error: 'fournisseur IA : HTTP ' + r.status, detail: (await r.text()).slice(0, 300) }, 502, cors);
      const data = await r.json();
      const reply = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      return json({ reply: (reply || '').trim(), model: data.model, usage: data.usage }, 200, cors);
    } catch (e) {
      return json({ error: String(e.message || e) }, 500, cors);
    }
  },
};
/* ---------- Limite par adresse IP ----------
   Les compteurs vivent dans l'espace KV lié sous le nom LIMITS. Sans cet espace, ils restent dans la mémoire
   du Worker : la limite marche encore, mais elle repart de zéro à chaque redémarrage du Worker. */
const memo = new Map();
async function storeGet(env, key) {
  if (env.LIMITS) return env.LIMITS.get(key);
  const m = memo.get(key); return m && m.exp > Date.now() ? m.v : null;
}
async function storePut(env, key, value, ttl) {
  if (env.LIMITS) return env.LIMITS.put(key, value, { expirationTtl: Math.max(60, ttl) });
  if (memo.size > 5000) memo.clear();
  memo.set(key, { v: value, exp: Date.now() + ttl * 1000 });
}
const intVar = (v, d) => { const n = parseInt(v, 10); return n > 0 ? n : d; };
async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}
/* Abonné Premium : l'abonnement Stripe envoyé par le site est actif. Le résultat est gardé 6 heures
   (10 minutes s'il est négatif) pour ne pas interroger Stripe à chaque question. */
async function isSubscriber(env, sub) {
  if (!env.STRIPE_SECRET_KEY || !/^sub_\w{8,200}$/.test(sub)) return false;
  const key = 'sub:' + sub, cached = await storeGet(env, key);
  if (cached === '1' || cached === '0') return cached === '1';
  const s = await stripeGet(env, 'subscriptions/' + sub);
  if (!s.ok && s.status !== 404) return false; // Stripe injoignable : on ne retient rien, on réessaiera
  const active = s.ok && ['active', 'trialing', 'past_due'].includes(s.data.status);
  await storePut(env, key, active ? '1' : '0', active ? 6 * 3600 : 600);
  return active;
}
async function checkQuota(request, body, env) {
  if (await isSubscriber(env, String(body.subscription || ''))) return { ok: true, plan: 'premium' };
  /* Tant que Stripe n'est pas branché, Premium s'active sans paiement et ne peut pas être vérifié ici.
     On fait alors confiance au site, avec un plafond de sécurité qu'aucun usage normal n'atteint. */
  const trusted = !env.STRIPE_SECRET_KEY && body.premium === true;
  const limit = trusted ? intVar(env.PREMIUM_DAILY_CEILING, 300) : intVar(env.FREE_DAILY_LIMIT, 20);
  const ip = request.headers.get('CF-Connecting-IP') || 'inconnue', day = new Date().toISOString().slice(0, 10);
  const key = 'ip:' + await sha(ip + '|' + day); // l'adresse IP n'est pas conservée en clair
  const used = parseInt(await storeGet(env, key), 10) || 0;
  if (used >= limit) return { ok: false, limit };
  await storePut(env, key, String(used + 1), 2 * 86400);
  return { ok: true, limit, left: limit - used - 1 };
}
/* ---------- Parrainage ----------
   GET  /parrainage?code=CODE       nombre d'amis inscrits avec ce code
   POST /parrainage { code, id }    enregistre une inscription (id : identifiant aléatoire du nouveau compte)
   Aucune donnée personnelle ne passe ici : seulement le code du parrain et un identifiant aléatoire.
   Les compteurs vivent dans l'espace KV LIMITS. Une même connexion valide au plus 3 inscriptions par jour. */
async function referralRoute(request, env, cors) {
  const valid = c => /^[A-Z0-9]{6,12}$/.test(c), count = async c => parseInt(await storeGet(env, 'ref:' + c), 10) || 0;
  if (request.method === 'GET') {
    const code = new URL(request.url).searchParams.get('code') || '';
    return valid(code) ? json({ n: await count(code) }, 200, cors) : json({ error: 'code invalide' }, 400, cors);
  }
  const body = await request.json(), code = String(body.code || ''), id = String(body.id || '');
  if (!valid(code) || !/^[a-z0-9]{8,40}$/.test(id)) return json({ error: 'requête invalide' }, 400, cors);
  if (await storeGet(env, 'refid:' + id)) return json({ ok: true, n: await count(code) }, 200, cors); // déjà compté
  const ip = request.headers.get('CF-Connecting-IP') || 'inconnue', day = new Date().toISOString().slice(0, 10);
  const ipKey = 'refip:' + await sha(ip + '|' + day), used = parseInt(await storeGet(env, ipKey), 10) || 0;
  if (used >= 3) return json({ error: 'limite' }, 429, cors);
  const n = await count(code) + 1, keep = 5 * 365 * 86400;
  await storePut(env, 'ref:' + code, String(n), keep); await storePut(env, 'refid:' + id, '1', keep); await storePut(env, ipKey, String(used + 1), 2 * 86400);
  return json({ ok: true, n }, 200, cors);
}
/* ---------- Stripe ---------- */
async function stripeGet(env, resource) {
  const r = await fetch('https://api.stripe.com/v1/' + resource, { headers: { Authorization: 'Bearer ' + env.STRIPE_SECRET_KEY } });
  return { ok: r.ok, status: r.status, data: await r.json() };
}
async function stripeRoute(path, body, env, cors) {
  if (!env.STRIPE_SECRET_KEY) return json({ error: 'STRIPE_SECRET_KEY manquant' }, 501, cors);
  if (path.endsWith('/stripe/verify')) {
    const id = String(body.session_id || ''), ref = String(body.ref || '');
    if (!/^cs_(test|live)_\w{8,200}$/.test(id) || !/^m[0-9a-f]{24}$/.test(ref)) return json({ paid: false, error: 'requête invalide' }, 400, cors);
    const s = await stripeGet(env, 'checkout/sessions/' + id);
    if (!s.ok) return json({ paid: false, error: 'session introuvable' }, 404, cors);
    // Payée, terminée, et bien lancée par ce compte (client_reference_id posé par le site avant le paiement)
    const paid = s.data.status === 'complete' && (s.data.payment_status === 'paid' || s.data.payment_status === 'no_payment_required') && s.data.client_reference_id === ref;
    return json({ paid, subscription: paid && typeof s.data.subscription === 'string' ? s.data.subscription : '' }, 200, cors);
  }
  const sub = String(body.subscription || '');
  if (!/^sub_\w{8,200}$/.test(sub)) return json({ error: 'requête invalide' }, 400, cors);
  const s = await stripeGet(env, 'subscriptions/' + sub);
  if (!s.ok) return json({ active: false, status: 'introuvable' }, 200, cors);
  return json({ active: ['active', 'trialing', 'past_due'].includes(s.data.status), status: s.data.status, ends: !!s.data.cancel_at_period_end }, 200, cors);
}
function json(obj, status, headers) { return new Response(JSON.stringify(obj), { status, headers: { ...headers, 'Content-Type': 'application/json' } }); }
