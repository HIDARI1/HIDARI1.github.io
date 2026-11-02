/* ============================================================
   EFFECTS — en-tête au scroll · titres en mots masqués ·
   apparition des en-têtes de section · cartes en cascade
   ============================================================ */

(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Les états « avant apparition » ne s'appliquent que si le JS tourne
     et que l'utilisateur n'a pas demandé de mouvement réduit. */
  if (!reduce) document.documentElement.classList.add('anim');

  function onVisible(nodes, threshold) {
    if (!nodes.length) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('revealed');
          io.unobserve(e.target);
        }
      });
    }, { threshold: threshold, rootMargin: '0px 0px -40px 0px' });
    nodes.forEach(function (n) { io.observe(n); });
  }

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
    var nodes = document.querySelectorAll('[data-split], .section__title');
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

    onVisible(nodes, 0.25);
  })();

  /* ─────────── 3. EN-TÊTES DE SECTION ─────────── */
  /* Le trait du libellé se trace, le sous-titre apparaît en fondu. */
  onVisible(document.querySelectorAll('.section__label, .section__subtitle'), 0.25);

  /* ─────────── 4. CARTES EN CASCADE ─────────── */
  /* Dans un bloc .reveal, les cartes sœurs apparaissent l'une après l'autre. */
  (function initCascade() {
    var CARDS = [
      '.about-card', '.hl-card', '.skill-tab-card', '.certif-card', '.portfolio-card',
      '.bts-intro__highlight', '.bts-intro__feature', '.bts-intro__why-item',
      '.stage-mission', '.stage-skill', '.stage-deliv-card', '.veille-tool',
      '.veille-trend', '.veille-card', '.domain-card', '.contact__information'
    ].join(', ');
    var MAX_STEP = 6;
    var counts = new Map();

    document.querySelectorAll('.reveal').forEach(function (block) {
      block.querySelectorAll(CARDS).forEach(function (card) {
        var parent = card.parentElement;
        var index = counts.get(parent) || 0;
        counts.set(parent, index + 1);
        card.classList.add('cascade');
        card.style.setProperty('--stagger', Math.min(index, MAX_STEP));
      });
    });
  })();

})();
