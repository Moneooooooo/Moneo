/* Moneo : blog et pages publiques des cours.
   En-tête et pied de page publics. Un visiteur connecté voit des boutons qui mènent droit à l'app. */
(function () {
  'use strict';
  const U = window.MoneoUI, S = window.MoneoStore;
  U.header('public'); U.footer('public');
  if (!S.user()) return;
  /* En-tête : plus de connexion ni d'inscription, un seul bouton vers l'app */
  document.querySelectorAll('#header a[href^="connexion.html"]').forEach(a => {
    if (a.classList.contains('btn')) { a.href = 'dashboard.html'; a.textContent = 'Reprendre mon parcours'; } else a.remove();
  });
  /* Boutons des pages : lien direct vers le cours ou le tableau de bord */
  document.querySelectorAll('[data-app]').forEach(a => {
    a.href = a.dataset.app;
    if (a.dataset.appLabel) a.textContent = a.dataset.appLabel;
  });
})();
