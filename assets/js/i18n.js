/* Moneo : interface en anglais et en espagnol.
   Le site est écrit en français. Quand une autre langue est choisie (clé moneo.lang), ce script traduit
   le texte affiché : chaque nœud de texte et quelques attributs (placeholder, title, aria-label, alt, data-q).
   Les traductions sont dans assets/i18n/part-*.js, sous la forme
     MoneoI18N.add({ "Texte français": ["English text", "Texto español"] });
   Dans une clé, {n} remplace un nombre, un montant ou un pourcentage, et {} remplace un texte libre (nom, date).
   Dans la traduction, {0}, {1}… reprennent ces valeurs dans l'ordre de la clé.
   Ce qui porte translate="no" n'est pas traduit, comme le contenu des cours et des quiz, qui reste en français. */
(function () {
  var root = document.documentElement, lang = 'fr';
  try { var l = localStorage.getItem('moneo.lang'); if (l === 'en' || l === 'es') lang = l; } catch (e) { /* français */ }
  var PARTS = ['commun', 'trade', 'tableau', 'cours', 'extra'];
  var IDX = lang === 'en' ? 0 : 1;
  var exact = new Map(), patterns = [], cache = new Map(), outputs = new Set(), missing = new Set(), sorted = true;
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'data-q'];
  /* SKIP : contenus jamais traduits. Un champ de saisie garde son texte, mais son placeholder est traduit. */
  var SKIP_ATTR = '[translate="no"], .prose, .quiz-q, .quiz-opt, script, style', SKIP = SKIP_ATTR + ', textarea';
  var sources = new Map(); // texte traduit -> texte français d'origine

  var norm = function (s) { return String(s).replace(/[   ]/g, ' ').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(); };
  var escRe = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };

  /* ---------- Nombres et dates dans la langue choisie ---------- */
  var MONTHS = [
    ['janvier', 'January', 'enero'], ['février', 'February', 'febrero'], ['mars', 'March', 'marzo'], ['avril', 'April', 'abril'],
    ['mai', 'May', 'mayo'], ['juin', 'June', 'junio'], ['juillet', 'July', 'julio'], ['août', 'August', 'agosto'],
    ['septembre', 'September', 'septiembre'], ['octobre', 'October', 'octubre'], ['novembre', 'November', 'noviembre'], ['décembre', 'December', 'diciembre'],
    ['janv.', 'Jan', 'ene'], ['févr.', 'Feb', 'feb'], ['avr.', 'Apr', 'abr'], ['juil.', 'Jul', 'jul'], ['sept.', 'Sep', 'sept'], ['oct.', 'Oct', 'oct'], ['nov.', 'Nov', 'nov'], ['déc.', 'Dec', 'dic'],
  ];
  var MONTH_RE = new RegExp('(^|[\\s(])(' + MONTHS.map(function (m) { return escRe(m[0]); }).join('|') + ')(?=$|[\\s,.)])', 'g');
  var MONTH_MAP = {}; MONTHS.forEach(function (m) { MONTH_MAP[m[0]] = m[IDX + 1]; });
  var NUMERIC = /^(?:x|[+\-−]\s?|[$£€]\s?)*\d[\d .,]*(?:\s?(?:%|\$ CA|[^\s\d.,;:!?()]{1,5}))?$/;
  var DATE = /^\d{1,2} \S+\.?(?: \d{4})?$/;
  function numbers(s) {
    if (lang === 'en') return s.replace(/(\d{1,3}(?: \d{3})+|\d+)(?:,(\d+))?/g, function (m, a, d) { return a.replace(/ /g, ',') + (d != null ? '.' + d : ''); });
    return s.replace(/\d{1,3}(?: \d{3})+/g, function (m) { return m.replace(/ /g, '.'); });
  }
  var months = function (s) { return s.replace(MONTH_RE, function (m, pre, name) { return pre + MONTH_MAP[name]; }); };
  /* Espace insécable entre un nombre et son unité, comme dans le texte d'origine */
  var glue = function (s) { return s.replace(/(\d) (?=[%€$£]|[A-Z]{2,4}\b)/g, '$1 '); };
  /* Une date courte (« 7 mai ») ressemble à un nombre suivi d'une unité : on cherche d'abord un mois */
  function value(v, numeric) { v = v.trim(); if (!numeric) { var d = months(v); if (d !== v) return d; } return numeric || NUMERIC.test(v) ? glue(numbers(v)) : v; }

  /* ---------- Dictionnaire ---------- */
  var NUM = '((?:x|[+\\-\\u2212]\\s?|[$£€]\\s?)*\\d[\\d .,]*(?:\\s?(?:%|\\$ CA|[^\\s\\d.,;:!?()]{1,5}))?)';
  function add(dict) {
    Object.keys(dict).forEach(function (key) {
      var to = dict[key] && dict[key][IDX]; if (to == null || to === '') return;
      var k = norm(key);
      if (k.indexOf('{') < 0) { exact.set(k, to); return; }
      var types = [], literal = 0;
      var src = k.split(/(\{n\}|\{\})/).map(function (part) {
        if (part === '{n}') { types.push(true); return NUM; }
        if (part === '{}') { types.push(false); return '(.+?)'; }
        literal += part.length; return escRe(part);
      }).join('');
      if (literal < 3) return;
      patterns.push({ re: new RegExp('^' + src + '$'), to: to, types: types, weight: literal }); sorted = false;
    });
  }
  /* Traduit un texte. Renvoie null s'il n'y a rien à changer. */
  function tr(text) {
    var k = norm(text); if (!k || outputs.has(k)) return null;
    if (cache.has(k)) return cache.get(k);
    var out = null, e = exact.get(k);
    if (e != null) out = e;
    else if (k.length <= 600) {
      if (!sorted) { patterns.sort(function (a, b) { return b.weight - a.weight; }); sorted = true; }
      for (var i = 0; i < patterns.length; i++) {
        var p = patterns[i], m = p.re.exec(k);
        if (m) { out = p.to.replace(/\{(\d)\}/g, function (_, n) { return m[+n + 1] == null ? '' : value(m[+n + 1], p.types[+n]); }); break; }
      }
    }
    /* Aucune clé : un nombre seul ou une date sont quand même écrits dans la langue choisie */
    if (out == null && e == null) { var d = DATE.test(k) ? months(k) : k; if (d !== k) out = d; else if (NUMERIC.test(k)) out = glue(numbers(k)); }
    if (out === k) out = null;
    if (out == null && e == null && /[A-Za-zÀ-ÿ]{3}/.test(k) && !NUMERIC.test(k)) missing.add(k);
    cache.set(k, out); if (out != null) { outputs.add(norm(out)); sources.set(norm(out), k); }
    return out;
  }

  /* ---------- Application à la page ---------- */
  var skipped = function (el, sel) { return !el || (el.closest && el.closest(sel || SKIP)); };
  function textNode(n) {
    var v = n.nodeValue; if (!v || !/\S/.test(v) || skipped(n.parentElement)) return;
    var t = tr(v); if (t == null) return;
    n.nodeValue = v.match(/^\s*/)[0] + t + v.match(/\s*$/)[0];
  }
  function attrs(el) {
    if (skipped(el, SKIP_ATTR)) return;
    for (var i = 0; i < ATTRS.length; i++) { var a = ATTRS[i], v = el.getAttribute(a); if (v) { var t = tr(v); if (t != null) el.setAttribute(a, t); } }
  }
  function walk(node) {
    if (node.nodeType === 3) { textNode(node); return; }
    if (node.nodeType !== 1 || skipped(node, SKIP_ATTR)) return;
    attrs(node);
    var w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), list = [], n;
    while ((n = w.nextNode())) list.push(n);
    list.forEach(textNode);
    node.querySelectorAll('[placeholder],[title],[aria-label],[alt],[data-q]').forEach(attrs);
  }
  function start() {
    var t = tr(document.title); if (t != null) document.title = t;
    walk(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'characterData') textNode(m.target);
        else if (m.type === 'attributes') attrs(m.target);
        else m.addedNodes.forEach(walk);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    root.classList.remove('i18n-wait');
  }

  var plain = function (s) { var t = tr(s); return t == null ? s : t; };
  /* source(texte) : le texte français d'origine d'un texte déjà traduit, ou le texte lui-même */
  var source = function (s) { return sources.get(norm(s)) || s; };
  window.MoneoI18N = { lang: lang, add: add, t: lang === 'fr' ? function (s) { return s; } : plain, source: source, missing: missing, locale: { fr: 'fr-FR', en: 'en-GB', es: 'es-ES' }[lang] };
  if (lang === 'fr') return;

  /* Fenêtres du navigateur (confirmation, alerte) */
  ['confirm', 'alert'].forEach(function (fn) { var native = window[fn]; window[fn] = function (msg) { return native.call(window, plain(msg)); }; });

  /* Chargement des traductions, puis traduction de la page dès qu'elle existe */
  var left = PARTS.length, ready = false;
  function done() {
    if (--left > 0 || ready) return; ready = true;
    if (document.body && document.readyState !== 'loading') start(); else document.addEventListener('DOMContentLoaded', start);
  }
  PARTS.forEach(function (name) {
    var s = document.createElement('script'); s.src = 'assets/i18n/part-' + name + '.js'; s.async = false;
    s.onload = done; s.onerror = done; document.head.appendChild(s);
  });
})();
