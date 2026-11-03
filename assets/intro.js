/* ============================================================
   PAGE D'INTRODUCTION — le sous-titre apparaît lettre par lettre
   (10 ms d'écart, 200 ms par lettre, à partir de 1,3 s).
   Sans JS ou en mouvement réduit, le texte reste affiché tel quel.
   ============================================================ */

(function () {
  'use strict';

  var title = document.querySelector('h2[data-letters]');
  if (!title || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var text = title.textContent.trim();
  title.textContent = '';

  // Le texte complet reste lisible par les lecteurs d'écran ; les lettres sont décoratives.
  var full = document.createElement('span');
  full.className = 'sr';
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

  title.appendChild(full);
  title.appendChild(letters);
  title.classList.add('is-split');
})();
