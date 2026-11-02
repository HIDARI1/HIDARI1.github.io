/* ============================================================
   FOND D'AMBIANCE — crée le calque de taches (voir ambient.css)
   et applique une parallaxe douce selon le scroll et la souris
   (40 px au plus). Rien ne bouge en prefers-reduced-motion.
   ============================================================ */

(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* Profondeur de chaque tache : sens et amplitude de la parallaxe */
  var BLOBS = [
    { name: 'peach', depth: 1 },
    { name: 'terracotta', depth: -0.7 },
    { name: 'plum', depth: 0.55 }
  ];
  var MAX = 40;

  var layer = document.createElement('div');
  layer.className = 'ambient';
  layer.setAttribute('aria-hidden', 'true');

  var layers = BLOBS.map(function (blob) {
    var parallax = document.createElement('div');
    parallax.className = 'ambient__parallax';
    var drift = document.createElement('div');
    drift.className = 'ambient__drift ambient__drift--' + blob.name;
    var shape = document.createElement('div');
    shape.className = 'ambient__blob';
    drift.appendChild(shape);
    parallax.appendChild(drift);
    layer.appendChild(parallax);
    return { el: parallax, depth: blob.depth };
  });

  document.body.insertBefore(layer, document.body.firstChild);
  requestAnimationFrame(function () { layer.classList.add('is-ready'); });

  if (reduce) return;

  var target = { x: 0, y: 0 };   // souris, de -1 à 1
  var current = { x: 0, y: 0, s: 0 };
  var frame = null;

  function scrollShift() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var progress = max > 0 ? window.scrollY / max : 0;
    return (progress - 0.5) * 2; // -1 en haut, 1 en bas
  }

  function clamp(v) {
    return Math.max(-MAX, Math.min(MAX, v));
  }

  /* Lissage : la boucle s'arrête dès que les valeurs ont rejoint leur cible. */
  function tick() {
    var s = scrollShift();
    current.x += (target.x - current.x) * 0.06;
    current.y += (target.y - current.y) * 0.06;
    current.s += (s - current.s) * 0.08;

    layers.forEach(function (l) {
      var x = clamp(current.x * 22 * l.depth);
      var y = clamp((current.y * 22 - current.s * 26) * l.depth);
      l.el.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
    });

    var settled = Math.abs(target.x - current.x) < 0.002 &&
      Math.abs(target.y - current.y) < 0.002 &&
      Math.abs(s - current.s) < 0.002;
    frame = settled ? null : requestAnimationFrame(tick);
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  window.addEventListener('scroll', wake, { passive: true });

  if (finePointer) {
    window.addEventListener('pointermove', function (e) {
      target.x = e.clientX / window.innerWidth * 2 - 1;
      target.y = e.clientY / window.innerHeight * 2 - 1;
      wake();
    }, { passive: true });
  }

  wake();
})();
