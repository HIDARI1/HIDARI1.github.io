/* ============================================================
   CARTES ILLUSTRATIVES — visuels des six cartes animées,
   réparties dans le site à côté du contenu qu'elles illustrent.
   Chaque visuel ne tourne que lorsque sa carte est à l'écran.
   En prefers-reduced-motion, le HTML affiche déjà l'état final :
   rien n'est animé.
   ============================================================ */

(function () {
  'use strict';

  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var EASE = 'cubic-bezier(.22,1,.36,1)';

  function card(name) {
    return document.querySelector('.domain-card[data-domain="' + name + '"]');
  }

  /* Appelle start() quand la carte entre à l'écran, stop() quand elle en sort. */
  function whenVisible(el, start, stop) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) start();
        else stop();
      });
    }, { threshold: 0.35 }).observe(el);
  }

  /* Horloge par carte : step(tick) toutes les `ms` tant que la carte est visible. */
  function ticker(el, ms, step) {
    var tick = 0;
    var id = null;
    whenVisible(el, function () {
      if (id) return;
      id = setInterval(function () {
        tick += 1;
        step(tick);
      }, ms);
    }, function () {
      clearInterval(id);
      id = null;
    });
  }

  /* Étape i d'une séquence : en cours à la phase 2i+1, validée à partir de 2i+2. */
  function stepState(i, phase) {
    if (phase < 2 * i + 1) return 'pending';
    if (phase === 2 * i + 1) return 'running';
    return 'done';
  }

  /* ─────────── 1. RÉSEAU : le switch cœur s'allume, puis ses liaisons ─────────── */
  (function network() {
    var el = card('network');
    if (!el) return;
    var core = el.querySelector('.topo__core-on');
    var links = el.querySelectorAll('.topo__link');
    var nodes = el.querySelectorAll('.topo__node-on');
    var CYCLE = 7; // 0 éteint · 1 cœur · 2 à 4 liaisons · 5-6 maintien

    function render(phase) {
      var on = Math.min(Math.max(phase - 1, 0), links.length);
      core.classList.toggle('is-on', phase >= 1);
      links.forEach(function (link, i) { link.classList.toggle('is-on', i < on); });
      nodes.forEach(function (node, i) { node.classList.toggle('is-on', i < on); });
    }

    render(0);
    ticker(el, 650, function (tick) { render(tick % CYCLE); });
  })();

  /* ─────────── 2. SUPERVISION : courbe de trafic qui défile, alerte périodique ─────────── */
  (function monitoring() {
    var el = card('monitoring');
    if (!el) return;
    var mon = el.querySelector('.mon');
    var series = el.querySelector('.mon__series');
    var line = el.querySelector('.mon__line');
    var stateText = el.querySelector('.mon__state-text');
    var latency = el.querySelector('[data-stat="latency"] .mon__stat-value');

    var STEP_MS = 700;   // une mesure
    var PERIOD = 24;     // mesures visibles, et période de la courbe
    var W = 320;
    var H = 96;
    var DX = W / PERIOD;

    /* Une alerte de latence toutes les 12 mesures, pendant 3 mesures. */
    function isAlert(t) {
      var p = ((t % 12) + 12) % 12;
      return p >= 8 && p <= 10;
    }

    /* Trafic périodique (somme de sinus) : la courbe boucle sans raccord visible. */
    function traffic(t) {
      var a = 2 * Math.PI * t / PERIOD;
      var base = 0.48 + 0.16 * Math.sin(2 * a) + 0.09 * Math.sin(5 * a + 1) + 0.05 * Math.sin(11 * a + 2);
      return isAlert(t) ? Math.min(0.95, base + 0.35) : base;
    }

    var points = [];
    for (var t = 0; t <= 2 * PERIOD; t++) {
      points.push((t * DX).toFixed(1) + ',' + (H - 6 - traffic(t) * (H - 12)).toFixed(1));
    }
    line.setAttribute('d', 'M' + points.join(' L'));

    function setState(tick) {
      var alert = isAlert(tick);
      mon.classList.toggle('is-alert', alert);
      stateText.textContent = alert ? 'Alerte' : 'OK';
      latency.textContent = (alert ? 184 : 13 + Math.round(2 * Math.sin(tick * 0.9))) + ' ms';
    }

    /* La courbe glisse d'une période ; la mesure la plus récente arrive au bord droit. */
    var anim = series.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-' + W + 'px)' }],
      { duration: PERIOD * STEP_MS, iterations: Infinity, easing: 'linear' }
    );
    anim.pause();

    var id = null;
    var last = -1;
    function sync() {
      var tick = Math.floor((anim.currentTime || 0) / STEP_MS);
      if (tick === last) return;
      last = tick;
      setState(tick);
    }

    setState(0);
    whenVisible(el, function () {
      anim.play();
      if (!id) id = setInterval(sync, 100);
    }, function () {
      anim.pause();
      clearInterval(id);
      id = null;
    });
  })();

  /* ─────────── 3. SÉCURITÉ : paquets filtrés, un sur quatre rejeté ─────────── */
  (function security() {
    var el = card('security');
    if (!el) return;
    var box = el.querySelector('.fw');
    var layer = el.querySelector('.fw__packets');
    var INSET = 16;    // marge des voies
    var SIZE = 12;     // côté d'un paquet
    var BARRIER = 0.58;
    var count = 0;

    function spawn() {
      var id = count++;
      var dropped = id % 4 === 3;
      var packet = document.createElement('span');
      packet.className = 'fw__packet fw__packet--lane' + (id % 3 + 1);
      if (dropped) {
        var label = document.createElement('span');
        label.className = 'fw__drop';
        label.textContent = 'DROP';
        packet.appendChild(label);
      }
      layer.appendChild(packet);

      var width = box.clientWidth;
      var end = dropped ? BARRIER * width - INSET - SIZE - 1 : width - INSET;
      var move = packet.animate(
        [{ transform: 'translateX(-' + (INSET + SIZE) + 'px)' }, { transform: 'translateX(' + end.toFixed(1) + 'px)' }],
        { duration: dropped ? 1600 : 3400, easing: dropped ? EASE : 'linear', fill: 'forwards' }
      );
      move.onfinish = function () {
        if (!dropped) {
          packet.remove();
          return;
        }
        packet.classList.add('is-dropped');
        packet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 900, fill: 'forwards' })
          .onfinish = function () { packet.remove(); };
      };
    }

    function eachAnimation(fn) {
      layer.querySelectorAll('.fw__packet').forEach(function (packet) {
        packet.getAnimations().forEach(fn);
      });
    }

    ticker(el, 700, spawn);
    whenVisible(el, function () {
      eachAnimation(function (a) { a.play(); });
    }, function () {
      eachAnimation(function (a) { a.pause(); });
    });
  })();

  /* ─────────── 4. CONTENEURS : les services démarrent l'un après l'autre ─────────── */
  (function containers() {
    var el = card('containers');
    if (!el) return;
    var items = el.querySelectorAll('.ctr__item');
    var count = el.querySelector('.ctr__count');
    var LABELS = { pending: 'Arrêté', running: 'Démarrage', done: 'UP' };
    var STATES = { pending: 'stopped', running: 'starting', done: 'up' };
    var CYCLE = items.length * 2 + 6;

    function render(phase) {
      var up = 0;
      items.forEach(function (item, i) {
        var state = stepState(i, phase);
        if (state === 'done') up += 1;
        item.setAttribute('data-state', STATES[state]);
        item.querySelector('.ctr__status').textContent = LABELS[state];
      });
      count.textContent = up + '/' + items.length + ' UP';
    }

    render(0);
    ticker(el, 450, function (tick) { render(tick % CYCLE); });
  })();

  /* ─────────── 5. STACK : les icônes circulent sur le câble ─────────── */
  (function stack() {
    var el = card('stack');
    if (!el) return;
    var stage = el.querySelector('.stack');
    var svg = el.querySelector('.stack__cable');
    var path = el.querySelector('.stack__path');
    var tiles = el.querySelectorAll('.stack__tile');
    if (!path.getPointAtLength || !tiles.length) return;

    var DURATION = 24000;
    var SAMPLES = 48;
    var TILE = 52;
    var anims = [];

    /* Câble à la taille de la carte, puis positions échantillonnées le long du câble. */
    function frames() {
      var w = stage.clientWidth;
      var h = stage.clientHeight;
      var low = h * 0.72;
      var high = h * 0.36;
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      path.setAttribute('d',
        'M' + (-TILE) + ' ' + low +
        ' C' + (w * 0.12) + ' ' + low + ' ' + (w * 0.2) + ' ' + high + ' ' + (w / 2) + ' ' + high +
        ' C' + (w * 0.8) + ' ' + high + ' ' + (w * 0.88) + ' ' + low + ' ' + (w + TILE) + ' ' + low);

      var length = path.getTotalLength();
      var list = [];
      for (var i = 0; i <= SAMPLES; i++) {
        var pt = path.getPointAtLength(length * i / SAMPLES);
        list.push({ transform: 'translate(' + (pt.x - TILE / 2).toFixed(1) + 'px,' + (pt.y - TILE / 2).toFixed(1) + 'px)' });
      }
      return list;
    }

    stage.classList.add('is-moving');
    var keyframes = frames();
    var waves = [];
    tiles.forEach(function (tile, i) {
      var anim = tile.animate(keyframes, { duration: DURATION, iterations: Infinity, easing: 'linear' });
      anim.currentTime = i * DURATION / tiles.length;
      anim.pause();
      anims.push(anim);

      /* Apparition en vague à la première entrée à l'écran (propriétés opacity
         et scale, qui se composent avec le déplacement le long du câble). */
      var wave = tile.animate(
        [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }],
        { duration: 500, delay: i * 70, easing: EASE, fill: 'backwards' }
      );
      wave.pause();
      waves.push(wave);
    });

    var resizeId = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeId);
      resizeId = setTimeout(function () {
        var next = frames();
        anims.forEach(function (anim) { anim.effect.setKeyframes(next); });
      }, 150);
    });

    whenVisible(el, function () {
      anims.forEach(function (anim) { anim.play(); });
      waves.forEach(function (wave) { if (wave.playState !== 'finished') wave.play(); });
    }, function () {
      anims.forEach(function (anim) { anim.pause(); });
      waves.forEach(function (wave) { if (wave.playState === 'running') wave.pause(); });
    });
  })();

  /* ─────────── 6. DÉPLOIEMENT : commit → test → build → deploy ─────────── */
  (function deploy() {
    var el = card('deploy');
    if (!el) return;
    var steps = el.querySelectorAll('.deploy__step');
    var links = el.querySelectorAll('.deploy__link');
    var CYCLE = steps.length * 2 + 4;

    function render(phase) {
      steps.forEach(function (step, i) { step.setAttribute('data-state', stepState(i, phase)); });
      links.forEach(function (link, i) { link.classList.toggle('is-done', stepState(i, phase) === 'done'); });
    }

    render(0);
    ticker(el, 500, function (tick) { render(tick % CYCLE); });
  })();

})();
