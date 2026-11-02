/* ============================================================
   EFFECTS — en-tête au scroll · découpage des titres en mots
   (particules, curseur et boutons « magnétiques » retirés)
   ============================================================ */

(function () {
  'use strict';

  /* ─────────── 1. NAVBAR SCROLL EFFECT ─────────── */
  (function initNavbarScroll() {
    var header = document.getElementById('header');
    if (!header) return;
    function onScroll() {
      if (window.scrollY > 30) header.classList.add('scrolled');
      else header.classList.remove('scrolled');
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  })();

  /* ─────────── 2. SPLIT TEXT REVEAL ─────────── */
  /* Chaque mot est placé dans un masque ; la classe `revealed` le fait monter. */
  (function initSplit() {
    var nodes = document.querySelectorAll('[data-split]');
    if (!nodes.length) return;

    nodes.forEach(function (n) {
      var text = n.textContent.trim();
      var words = text.split(/\s+/);
      n.classList.add('split');
      n.innerHTML = '';
      words.forEach(function (w, i) {
        var span = document.createElement('span');
        span.className = 'word';
        var inner = document.createElement('span');
        inner.className = 'word__inner';
        inner.style.setProperty('--i', i);
        inner.textContent = w;
        span.appendChild(inner);
        n.appendChild(span);
        n.appendChild(document.createTextNode(' '));
      });
    });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('revealed');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.25 });

    nodes.forEach(function (n) { io.observe(n); });
  })();

})();
