/* Moneo : pages légales (CGU, Confidentialité, Mentions légales).
   En-tête et pied de page, puis remplissage des informations de l'éditeur depuis config.js (legal). */
(function () {
  'use strict';
  const U = window.MoneoUI, S = window.MoneoStore, L = (window.MoneoConfig || {}).legal || {};
  /* Pages publiques : un visiteur voit l'en-tête de la landing, un utilisateur connecté celui de l'app */
  if (S.user()) { U.header(''); U.footer(); } else { U.header('public'); U.footer('public'); }
  /* Lignes facultatives (immatriculation, médiateur) : retirées tant que la valeur est vide */
  document.querySelectorAll('[data-legal-if]').forEach(el => { if (!(L[el.dataset.legalIf] || '').trim()) el.remove(); });
  document.querySelectorAll('[data-legal]').forEach(el => {
    const k = el.dataset.legal, v = (L[k] || '').trim();
    /* Sans adresse e-mail, le contact passe par le compte indiqué dans contactUrl */
    if (k === 'email' && !v && /^https:\/\//.test(L.contactUrl || '')) { el.innerHTML = `<a href="${U.esc(L.contactUrl)}" target="_blank" rel="noopener">${U.esc(L.contactLabel || L.contactUrl)}</a>`; return; }
    if (!v) { el.textContent = 'à compléter'; el.classList.add('todo'); return; }
    if (k === 'email') { el.innerHTML = `<a href="mailto:${U.esc(v)}">${U.esc(v)}</a>`; return; }
    el.textContent = el.tagName === 'DD' ? v.charAt(0).toUpperCase() + v.slice(1) : v;
  });
  const here = location.pathname.split('/').pop();
  document.querySelectorAll('.legal-nav a').forEach(a => { if (a.getAttribute('href') === here) a.classList.add('active'); });
})();
