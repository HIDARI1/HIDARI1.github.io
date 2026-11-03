/* ============================================================
   PAGE D'INTRODUCTION — le sous-titre apparaît lettre par lettre.
   Sans JS (ou en mouvement réduit), le texte reste affiché tel quel.
   ============================================================ */

(function () {
  'use strict';

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  document.querySelectorAll('[data-letters]').forEach(function (el) {
    var text = el.textContent.trim();
    el.textContent = '';

    // Le texte complet reste lisible par les lecteurs d'écran ; les lettres sont décoratives.
    var full = document.createElement('span');
    full.className = 'intro__sr';
    full.textContent = text;
    var letters = document.createElement('span');
    letters.setAttribute('aria-hidden', 'true');

    Array.prototype.forEach.call(text, function (char, i) {
      var span = document.createElement('span');
      span.className = 'ch';
      span.style.setProperty('--i', i);
      span.textContent = char;
      letters.appendChild(span);
    });

    el.appendChild(full);
    el.appendChild(letters);
    el.classList.add('is-split');
  });
})();
