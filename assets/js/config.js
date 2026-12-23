/* Moneo : configuration. À adapter avant la mise en ligne. */
window.MoneoConfig = {
  /* Moneo IA. Trois modes possibles, essayés dans cet ordre :
     1. proxyUrl  : URL d'un petit serveur (ex. Cloudflare Worker, voir proxy/cloudflare-worker.js) qui garde la clé API
                    et relaie vers un modèle open source (Groq, Mistral, OpenRouter). Recommandé pour un site en ligne.
     2. ollamaUrl : un Ollama local (http://localhost:11434) avec un modèle open source. Gratuit, pour tester sur son PC.
                    Lancer Ollama avec la variable OLLAMA_ORIGINS="*" pour autoriser le navigateur.
     3. sinon     : réponses pré-écrites (toujours disponibles, hors ligne). */
  ai: {
    proxyUrl: 'https://moneo-ia.roger-samuel398.workers.dev',
    ollamaUrl: 'http://localhost:11434',
    ollamaModel: 'llama3.2:3b',
    timeoutMs: 20000,
  },
  /* Paiement de l'abonnement Premium avec Stripe. Marche à suivre dans proxy/STRIPE.md.
     checkoutUrl : lien de paiement Stripe (Payment Link) de l'abonnement à 4,99 € par mois, du type
                   https://buy.stripe.com/xxxx. Le bouton « Passer à Premium » y envoie l'utilisateur.
                   Dans Stripe, la page de retour après paiement doit être :
                   https://ton-site/premium.html?paid=1&session_id={CHECKOUT_SESSION_ID}
     portalUrl   : lien de connexion au portail client Stripe (https://billing.stripe.com/p/login/xxxx),
                   pour que l'abonné gère ou arrête son abonnement.
     verifyUrl   : URL du Worker (proxy/cloudflare-worker.js) qui vérifie le paiement auprès de Stripe.
                   Sans lui, le site fait confiance à la page de retour.
     Si checkoutUrl est vide, l'abonnement est activé directement sur le compte, sans encaissement.
     rechargeUrl : lien de paiement Stripe (Payment Link, paiement unique) de la recharge de capital à 2,99 €.
                   Même page de retour que l'abonnement. S'il est vide, la recharge est créditée sans encaissement. */
  premium: {
    checkoutUrl: '',
    rechargeUrl: '',
    portalUrl: '',
    verifyUrl: '',
  },
  /* Parrainage : URL du Worker (proxy/cloudflare-worker.js) qui compte les amis inscrits avec un lien d'invitation.
     Il doit être redéployé avec l'espace KV LIMITS. Sans réponse du Worker, seul un ami inscrit dans le même navigateur est compté. */
  referral: {
    apiUrl: 'https://moneo-ia.roger-samuel398.workers.dev',
  },
  /* Compétition du mois : récompenses du 1er, du 2e et du 3e du classement mensuel, affichées dans la page Classement.
     À adapter : ce texte t'engage auprès des joueurs. */
  competition: {
    rewards: ['3 mois de Premium offerts', '2 mois de Premium offerts', '1 mois de Premium offert'],
  },
  /* Réseaux sociaux affichés en bas de la landing. Colle ici l'adresse complète de chaque compte (https://...).
     Tant qu'une adresse est vide, l'encart s'affiche avec la mention Bientôt, sans lien. */
  social: {
    x: 'https://x.com/Moneoxyz',
    instagram: 'https://www.instagram.com/moneo.lab/',
    tiktok: 'https://www.tiktok.com/@moneo.app',
    linkedin: '',
  },
  /* Informations légales affichées dans les pages CGU, Confidentialité et Mentions légales.
     Une valeur vide s'affiche « à compléter » dans la page, sauf siret et mediator : vides, leur ligne n'est pas affichée.
     Tant que email est vide, le contact affiché est contactLabel, avec un lien vers contactUrl.
     À revoir le jour où une société est créée ou qu'un paiement est encaissé : nom, adresse, SIRET, e-mail et médiateur deviennent alors obligatoires. */
  legal: {
    editor: "l'équipe du projet Moneo",   // nom de la personne ou de la société qui édite le site
    status: 'projet étudiant, édité à titre non professionnel',   // forme juridique et capital, ou « particulier », « projet étudiant »
    siret: '',         // numéro SIRET ou RCS, s'il y en a un
    address: 'adresse non publiée (éditeur non professionnel)',   // adresse postale de l'éditeur
    director: "l'équipe du projet Moneo", // directeur ou directrice de la publication
    email: '',         // adresse de contact (questions, données personnelles, résiliation)
    contactLabel: '@moneo.lab sur Instagram',
    contactUrl: 'https://www.instagram.com/moneo.lab/',
    host: 'GitHub Pages (GitHub, Inc.)',          // nom de l'hébergeur du site
    hostAddress: '88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis',   // adresse et téléphone de l'hébergeur
    mediator: '',      // médiateur de la consommation, obligatoire si l'abonnement est vendu à des particuliers
  },
  market: {
    api: 'https://api.hyperliquid.xyz/info',
    dexs: ['xyz', 'para', 'io', 'mkts'],   // marchés HIP-3 (actions, indices, matières premières)
    pollMs: 5000,                          // rafraîchissement des prix sur la page Trade
    rateFallback: 0.92,                    // USD vers EUR si l'API de change est injoignable
  },
};
