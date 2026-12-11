/* Moneo : pages légales (CGU, Confidentialité, Mentions légales).
   En-tête et pied de page, puis remplissage des informations de l'éditeur depuis config.js (legal). */
(function () {
  'use strict';
  const U = window.MoneoUI, S = window.MoneoStore, L = (window.MoneoConfig || {}).legal || {};
  /* Pages publiques : un visiteur voit l'en-tête de la landing, un utilisateur connecté celui de l'app */
  if (S.user()) { U.header(''); U.footer(); } else { U.header('public'); U.footer('public'); }
  document.querySelectorAll('[data-legal]').forEach(el => {
    const k = el.dataset.legal, v = (L[k] || '').trim();
    if (!v) { el.textContent = 'à compléter'; el.classList.add('todo'); return; }
    if (k === 'email') { el.innerHTML = `<a href="mailto:${U.esc(v)}">${U.esc(v)}</a>`; return; }
    el.textContent = v;
  });
  const here = location.pathname.split('/').pop();
  document.querySelectorAll('.legal-nav a').forEach(a => { if (a.getAttribute('href') === here) a.classList.add('active'); });
})();
