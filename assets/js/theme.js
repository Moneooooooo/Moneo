/* Moneo : apparence et langue, appliquées avant l'affichage de la page pour éviter tout clignotement.
   Chargé dans l'en-tête de chaque page de l'app. */
(function () {
  var root = document.documentElement;
  try {
    if (localStorage.getItem('moneo.theme') === 'dark') root.setAttribute('data-theme', 'dark');
    var l = localStorage.getItem('moneo.lang');
    if (l === 'en' || l === 'es') {
      root.lang = l;
      /* La page reste masquée le temps de la traduction, une seconde et demie au plus */
      root.classList.add('i18n-wait');
      setTimeout(function () { root.classList.remove('i18n-wait'); }, 1500);
    }
  } catch (e) { /* stockage indisponible : thème clair, français */ }
})();