/* ============================================================
   EFFECTS — en-tête au scroll · titres en mots masqués ·
   paragraphes ligne par ligne · cartes en cascade · séparateurs ·
   compteurs · soulignement de navbar · inclinaison 3D · boutons
   magnétiques · pause des boucles hors écran
   ============================================================ */

(function () {
  'use strict';

  if (!('IntersectionObserver' in window)) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* Inclinaison et aimantation : souris uniquement, jamais sur écran tactile. */
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* Les états « avant apparition » ne s'appliquent que si ce script tourne.
     En mouvement réduit, le CSS les ramène à un simple fondu. */
  document.documentElement.classList.add('anim');

  /* Courbe unique du site : cubic-bezier(.22, 1, .36, 1) */
  var ease = (function (x1, y1, x2, y2) {
    function bez(t, a, b) { return 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t; }
    return function (x) {
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 20; i++) {
        t = (lo + hi) / 2;
        if (bez(t, x1, x2) < x) lo = t; else hi = t;
      }
      return bez(t, y1, y2);
    };
  })(0.22, 1, 0.36, 1);

  function onVisible(nodes, threshold, callback) {
    if (!nodes.length) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        if (callback) callback(e.target);
        e.target.classList.add('revealed');
        io.unobserve(e.target);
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

  /* ─────────── 2. TITRES MOT PAR MOT ─────────── */
  /* Chaque mot monte derrière un masque ; dans les titres de section,
     un mot clé passe en couleur d'accent (fondu entre deux calques). */
  (function initSplit() {
    var KEYWORDS = {
      about: 'suis-je', skills: 'compétence', qualification: 'parcours',
      certification: 'Certifications', portfolio: 'Réalisations', bts: 'SIO', stages: 'Stages',
      veille: 'technologique', contact: 'Contactez-moi'
    };
    var nodes = document.querySelectorAll('[data-split], .section__title');
    if (!nodes.length) return;

    nodes.forEach(function (n) {
      var section = n.closest('section[id]');
      var keyword = section && n.classList.contains('section__title') ? KEYWORDS[section.id] : null;
      var words = n.textContent.trim().split(/\s+/);
      n.classList.add('split');
      n.innerHTML = '';
      words.forEach(function (w, i) {
        var span = document.createElement('span');
        span.className = 'word';
        var inner = document.createElement('span');
        inner.className = 'word__inner';
        inner.style.setProperty('--i', i);
        if (w === keyword) {
          inner.classList.add('is-key');
          var base = document.createElement('span');
          base.className = 'key-base';
          base.textContent = w;
          var accent = document.createElement('span');
          accent.className = 'key-accent';
          accent.setAttribute('aria-hidden', 'true');
          accent.textContent = w;
          inner.appendChild(base);
          inner.appendChild(accent);
        } else {
          inner.textContent = w;
        }
        span.appendChild(inner);
        n.appendChild(span);
        n.appendChild(document.createTextNode(' '));
      });
    });

    onVisible(nodes, 0.25);
  })();

  /* ─────────── 3. LIBELLÉS DE SECTION ─────────── */
  /* Le trait du libellé se trace de gauche à droite. */
  onVisible(document.querySelectorAll('.section__label'), 0.25);

  /* ─────────── 4. PARAGRAPHES LIGNE PAR LIGNE ─────────── */
  /* Les mots sont enveloppés (texte inchangé) ; à l'apparition, chaque mot
     reçoit l'indice de sa ligne pour un fondu ligne après ligne. */
  (function initLines() {
    var nodes = document.querySelectorAll(
      '.section__subtitle, .section-lead, .about-intro__text, .bts-intro__desc, .bts-tabs__description, ' +
      '.panel-body > p, .stage-panel__lead p, .stage-panel__intro, .veille-block__body > p, .veille-intro__text > p'
    );
    if (!nodes.length) return;
    var MAX_LINE = 6;

    nodes.forEach(function (p) {
      var walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      var texts = [];
      while (walker.nextNode()) texts.push(walker.currentNode);
      texts.forEach(function (node) {
        if (!node.nodeValue.trim()) return;
        var frag = document.createDocumentFragment();
        node.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part));
          } else {
            var w = document.createElement('span');
            w.className = 'lw';
            w.textContent = part;
            frag.appendChild(w);
          }
        });
        node.parentNode.replaceChild(frag, node);
      });
      p.classList.add('lines');
    });

    onVisible(nodes, 0.2, function (p) {
      var line = 0;
      var lastTop = null;
      p.querySelectorAll('.lw').forEach(function (w) {
        var r = w.getBoundingClientRect();
        if (lastTop !== null && r.top - lastTop > r.height * 0.6) line += 1;
        lastTop = r.top;
        w.style.setProperty('--l', Math.min(line, MAX_LINE));
      });
    });
  })();

  /* ─────────── 5. CARTES EN CASCADE ─────────── */
  /* Dans un bloc .reveal, les cartes sœurs apparaissent l'une après l'autre. */
  (function initCascade() {
    var CARDS = [
      '.about-card', '.hl-card', '.skill-tab-card', '.certif-card', '.portfolio-card',
      '.bts-intro__highlight', '.bts-intro__feature', '.bts-intro__why-item',
      '.stage-mission', '.stage-skill', '.stage-deliv-card', '.veille-tool',
      '.veille-trend', '.veille-card', '.contact__information'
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

  /* ─────────── 5 bis. ÉTIQUETTES EN CASCADE ─────────── */
  /* Tags, puces et listes courtes apparaissent l'un après l'autre (40 ms d'écart). */
  (function initTagCascade() {
    var groups = document.querySelectorAll(
      '.about-facts__list, .interest-list, .hl-flyerfx__tags, .portfolio-tech, .portfolio-chips, ' +
      '.portfolio-done, .steps, .stage-chips, .veille-focus-tags, .bts-tabs__skills'
    );
    var MAX_STEP = 8;
    groups.forEach(function (group) {
      group.classList.add('tag-cascade');
      Array.prototype.forEach.call(group.children, function (child, i) {
        child.style.setProperty('--t', Math.min(i, MAX_STEP));
      });
    });
    onVisible(groups, 0.2);
  })();

  /* ─────────── 5 ter. CARTES ILLUSTRATIVES ─────────── */
  /* Chaque carte glisse depuis le côté où elle est placée (voir le CSS). */
  onVisible(document.querySelectorAll('.domain-figure'), 0.2);

  /* ─────────── 6. SÉPARATEURS ─────────── */
  /* Les lignes de séparation se dessinent de gauche à droite. */
  onVisible(document.querySelectorAll('.footer, .marquee, .stage1__head'), 0.1);

  /* ─────────── 7. COMPTEURS ─────────── */
  /* Les chiffres défilent jusqu'à leur valeur ; même nombre de chiffres
     au départ pour que la largeur ne bouge pas. */
  (function initCounters() {
    if (reduce) return;
    var items = [];
    document.querySelectorAll('.home__stat-value, .hl-card__num, .bts-intro__highlight-number').forEach(function (el) {
      var node = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
      var m = node && node.nodeValue.match(/^(\s*)(\d+)/);
      if (!m) return;
      var value = parseInt(m[2], 10);
      var from = m[2].length > 1 ? Math.pow(10, m[2].length - 1) : 0;
      var item = { el: el, node: node, before: m[1], after: node.nodeValue.slice(m[0].length), from: from, to: value };
      node.nodeValue = item.before + from + item.after;
      items.push(item);
    });

    function run(item) {
      var start = null;
      var DURATION = 700;
      function frame(t) {
        if (start === null) start = t;
        var p = Math.min((t - start) / DURATION, 1);
        var v = Math.round(item.from + (item.to - item.from) * ease(p));
        item.node.nodeValue = item.before + v + item.after;
        if (p < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }

    var byEl = new Map(items.map(function (it) { return [it.el, it]; }));
    onVisible(items.map(function (it) { return it.el; }), 0.6, function (el) { run(byEl.get(el)); });
  })();

  /* ─────────── 8. SOULIGNEMENT DE LA NAVBAR ─────────── */
  /* Un seul trait d'accent glisse d'un lien à l'autre (desktop). */
  (function initNavIndicator() {
    var nav = document.querySelector('.nav');
    var links = document.querySelectorAll('.nav__link');
    if (!nav || !links.length) return;

    var bar = document.createElement('span');
    bar.className = 'nav__indicator';
    bar.setAttribute('aria-hidden', 'true');
    nav.appendChild(bar);
    nav.classList.add('has-indicator');

    var BASE = 100; // largeur de référence du trait, mise à l'échelle par scaleX
    var current = null;

    function place(force) {
      var active = nav.querySelector('.nav__link.active-link');
      if (active === current && !force) return;
      current = active;
      if (!active) {
        bar.classList.remove('is-visible');
        return;
      }
      var navRect = nav.getBoundingClientRect();
      var r = active.getBoundingClientRect();
      var x = r.left - navRect.left + 12;
      var y = r.bottom - navRect.top - 7;
      var w = Math.max(r.width - 24, 8);
      bar.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scaleX(' + (w / BASE).toFixed(3) + ')';
      bar.classList.add('is-visible');
    }

    new MutationObserver(function () { place(false); })
      .observe(nav, { attributes: true, attributeFilter: ['class'], subtree: true });
    window.addEventListener('resize', function () { place(true); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { place(true); });
    place(true);
  })();

  /* ─────────── 9. INCLINAISON 3D + REFLET ─────────── */
  /* Cartes projet et Domaines : 6° au plus ; certifications : 4° (elles sont
     dans un défilement horizontal qui rognerait une inclinaison plus forte). */
  (function initTilt() {
    if (reduce || !finePointer) return;

    document.querySelectorAll('.portfolio-card, .domain-card, .certif-card').forEach(function (card) {
      var MAX = card.classList.contains('certif-card') ? 4 : 6;
      var frame = null;
      var point = null;
      card.classList.add('tilt');

      function apply() {
        frame = null;
        if (!point) return;
        var r = card.getBoundingClientRect();
        var x = (point.x - r.left) / r.width;
        var y = (point.y - r.top) / r.height;
        card.style.transform = 'perspective(900px) rotateX(' + ((0.5 - y) * 2 * MAX).toFixed(2) +
          'deg) rotateY(' + ((x - 0.5) * 2 * MAX).toFixed(2) + 'deg)';
        card.style.setProperty('--gx', (x * r.width).toFixed(1) + 'px');
        card.style.setProperty('--gy', (y * r.height).toFixed(1) + 'px');
      }

      card.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        card.classList.add('is-tilting');
      });
      card.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        point = { x: e.clientX, y: e.clientY };
        if (!frame) frame = requestAnimationFrame(apply);
      });
      card.addEventListener('pointerleave', function () {
        point = null;
        card.classList.remove('is-tilting');
        card.style.transform = '';
      });
    });
  })();

  /* ─────────── 10. BOUTONS MAGNÉTIQUES ─────────── */
  /* Dans un rayon de 60 px, le bouton suit légèrement le curseur
     (propriété `translate`, qui se compose avec le survol). */
  (function initMagnetic() {
    if (reduce || !finePointer) return;
    var RADIUS = 60;
    var PULL = 0.25;
    var MAX = 8;
    var visible = new Set();
    var pointer = null;
    var frame = null;

    var buttons = document.querySelectorAll('.btn, .button:not(.button--link), .hl-flyerfx__cta, .stage-deliv-file');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) visible.add(e.target);
        else { visible.delete(e.target); release(e.target); }
      });
    });
    buttons.forEach(function (b) { b._mx = 0; b._my = 0; io.observe(b); });

    function release(b) {
      if (!b._mx && !b._my) return;
      b._mx = 0; b._my = 0;
      b.style.translate = '';
    }

    function update() {
      frame = null;
      if (!pointer) return;
      // Lectures d'abord, écritures ensuite : pas de recalcul forcé en boucle.
      var moves = [];
      visible.forEach(function (b) {
        var r = b.getBoundingClientRect();
        var cx = r.left + r.width / 2 - b._mx;
        var cy = r.top + r.height / 2 - b._my;
        var dx = pointer.x - cx;
        var dy = pointer.y - cy;
        var ex = Math.max(Math.abs(dx) - r.width / 2, 0);
        var ey = Math.max(Math.abs(dy) - r.height / 2, 0);
        moves.push([b, Math.hypot(ex, ey) <= RADIUS, dx, dy]);
      });
      moves.forEach(function (m) {
        var b = m[0];
        if (!m[1]) { release(b); return; }
        b._mx = Math.max(-MAX, Math.min(MAX, m[2] * PULL));
        b._my = Math.max(-MAX, Math.min(MAX, m[3] * PULL));
        b.style.translate = b._mx.toFixed(1) + 'px ' + b._my.toFixed(1) + 'px';
      });
    }

    function schedule() { if (!frame) frame = requestAnimationFrame(update); }

    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      pointer = { x: e.clientX, y: e.clientY };
      schedule();
    }, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true });
    document.addEventListener('pointerleave', function () {
      pointer = null;
      visible.forEach(release);
    });
  })();

  /* ─────────── 11. BOUCLES EN PAUSE HORS ÉCRAN ─────────── */
  (function pauseOffscreen() {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-offscreen', !e.isIntersecting); });
    });
    document.querySelectorAll(
      '.marquee, .home__subtitle, .domain-card, .availability, .home__eyebrow, .qualification__badge, .portfolio-status--wip'
    ).forEach(function (el) { io.observe(el); });
  })();

})();
