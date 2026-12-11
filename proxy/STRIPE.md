# Brancher le paiement Stripe sur Moneo Premium

Le site est prêt. Il reste à créer l'abonnement dans Stripe et à coller trois valeurs dans `assets/js/config.js`, rubrique `premium`.

Fais d'abord tout le parcours en **mode test** de Stripe (carte `4242 4242 4242 4242`, date future, code au choix), puis recommence en mode réel.

## 1. Créer l'abonnement et le lien de paiement

1. Dans le tableau de bord Stripe, ouvre **Catalogue de produits** puis **Ajouter un produit**.
   Nom : Moneo Premium. Prix : 4,99 EUR, récurrent, mensuel.
2. Ouvre **Liens de paiement** puis **Nouveau**, et choisis ce produit.
3. Dans l'onglet **Après le paiement**, choisis « Ne pas afficher la page de confirmation » et saisis l'adresse de retour, en remplaçant le domaine par le tien :

   ```
   https://ton-site/premium.html?paid=1&session_id={CHECKOUT_SESSION_ID}
   ```

   En local, l'adresse est `http://localhost:8765/premium.html?paid=1&session_id={CHECKOUT_SESSION_ID}`.
4. Crée le lien et copie son adresse (`https://buy.stripe.com/...`) dans `premium.checkoutUrl`.

## 2. Laisser l'abonné gérer son abonnement

1. Dans Stripe, ouvre **Paramètres**, **Facturation**, **Portail client**.
2. Active le lien de connexion au portail et autorise l'annulation de l'abonnement.
3. Copie le lien (`https://billing.stripe.com/p/login/...`) dans `premium.portalUrl`.

Le bouton « Gérer » de Mon compte, rubrique Abonnement, ouvre ce portail.

## 3. Vérifier le paiement (recommandé)

Sans cette étape, le site fait confiance à la page de retour : il n'active Premium que si le compte a lancé un paiement et si Stripe renvoie un identifiant de session, mais il ne demande pas à Stripe si la session est réellement payée.

1. Déploie `proxy/cloudflare-worker.js` sur Cloudflare Workers (les étapes sont en tête du fichier).
2. Dans les secrets du Worker, ajoute `STRIPE_SECRET_KEY` avec ta clé secrète Stripe. Cette clé ne doit jamais apparaître dans le site.
3. Copie l'adresse du Worker dans `premium.verifyUrl`.

Le Worker confirme alors chaque paiement auprès de Stripe, et le site vérifie deux fois par jour que l'abonnement est toujours actif. Un abonnement arrêté ou impayé repasse le compte en offre gratuite.

## Limite à connaître

Les comptes Moneo sont enregistrés dans le navigateur. L'abonnement est donc rattaché au navigateur où le paiement a été fait : un abonné qui se connecte depuis un autre appareil n'y retrouve pas Premium. Pour lever cette limite, il faut une base de comptes côté serveur.
