# Moneo

Plateforme d'éducation financière pour les 18-25 ans : 300 cours courts avec quiz et lexique, un simulateur de trading avec 10 000 € fictifs aux prix réels du marché, l'assistant Moneo IA et un classement mensuel entre amis.

## Technique

Site statique : HTML, CSS et JavaScript, sans framework ni étape de build. Le compte, la progression et le portefeuille sont enregistrés dans le navigateur (`localStorage`). Le dossier se publie tel quel sur GitHub Pages ou sur tout hébergement statique.

Pour le lancer sur son PC (Windows, sans rien installer) :

```
powershell -ExecutionPolicy Bypass -File .\serveur.ps1
```

puis ouvrir http://localhost:8765/

## Organisation

| Dossier ou fichier | Contenu |
|---|---|
| `index.html` | Page d'accueil |
| `connexion.html` | Connexion et création de compte |
| `dashboard.html`, `trade.html`, `cours.html`, `lecon.html`, `ia.html`, `classement.html`, `compte.html`, `premium.html` | Pages de l'application |
| `assets/css` | Styles |
| `assets/js` | Scripts (`config.js` regroupe les réglages) |
| `assets/data` | Cours et lexique |
| `assets/i18n` | Traductions anglaise et espagnole |
| `assets/img` | Images |
| `blog/` | Articles du blog et leur page d'index |
| `cours/` | Page publique de chacun des 300 cours et catalogue |
| `sitemap.xml`, `robots.txt` | Plan du site pour les moteurs de recherche |
| `proxy/` | Relais Cloudflare Worker de Moneo IA et marche à suivre Stripe |

Les dossiers `blog/` et `cours/`, ainsi que `sitemap.xml` et `robots.txt`, sont générés par un script. Ils ne se modifient pas à la main.

## Réglages

Tout se règle dans `assets/js/config.js` : adresse du relais Moneo IA, liens de paiement Stripe, récompenses de la compétition, réseaux sociaux et informations légales.

## Crédits

Prix de marché : API publique Hyperliquid. Graphique : TradingView Lightweight Charts (Apache 2.0). Taux de change : ExchangeRate-API et Frankfurter.
