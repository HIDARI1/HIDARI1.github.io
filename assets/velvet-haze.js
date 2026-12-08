/* ============================================================
   VELVET HAZE — fond fixe de tout le site
   Conversion en JavaScript du composant React « Velvet Haze » :
   un voile de lumière flou sur un film sombre, des plis de soie qui
   respirent et un grain argentique. Mêmes shaders WebGL2, mêmes
   paramètres et presets que l'original ; le site le règle ici en
   gris anthracite presque uni (exposition et bloom bas).
   La souris promène une lumière douce, un clic envoie une onde.

   · calque position:fixed sous tout le contenu (z-index -1)
   · pause dès que l'onglet est caché
   · prefers-reduced-motion : une seule image fixe
   · sans WebGL2 : dégradé CSS de secours, même gris
   ============================================================ */

(function () {
  'use strict';

  /* ▼ Preset du fond (velvet, chrome, rose, aqua ou ember) — à changer ici. */
  var PRESET = 'chrome';

  /* Réglages propres au site, appliqués par-dessus le preset :
     un gris anthracite presque uni, sans violet ni orange. */
  var SITE = {
    inkColor: '#1c1c1c',     // le fond lui-même (même valeur que --bg dans le CSS)
    shadowColor: '#171717',
    exposure: 0.06,          // voile argenté à peine visible
    bloom: 0.03,             // pas de couleur en haut à droite
    ember: 0.05,
    shadow: 0.8,
    vignette: 0.3,
    grain: 0.035,
    lens: 0.45,
    reach: 0.4
  };

  var MAX_DPR = 1.5;        // le grain est par pixel : inutile d'aller au-delà
  var MAX_DPR_MOBILE = 1;   // petits écrans et écrans tactiles
  var MAX_FPS = 30;         // la soie bouge lentement : 30 images/s suffisent
  var INTERACTIVE = true;   // la souris promène la lumière, un clic envoie une onde

  if (!document.body) return;

  /* ─────────── Paramètres (identiques au composant d'origine) ─────────── */
  var HAZE_DEFAULTS = {
    // la lumière
    lightX: 0.34,        // où le voile argenté est le plus fort, 0..1 (y vers le bas)
    lightY: 0.2,
    exposure: 1,         // exposition générale du voile
    bloom: 1,            // violet qui déborde en haut à droite
    ember: 0.7,          // bande chaude entre le violet et l'ombre

    // les ombres
    shadow: 1,           // ombre qui s'enroule depuis la droite
    fold: 0.5,           // hauteur du pli de soie qui coupe la lumière (y vers le bas)
    softness: 1,         // douceur du bord du pli : bas = tissu, haut = brouillard

    // le mouvement
    flow: 1,             // amplitude du lent fbm qui déplace les plis
    speed: 1,

    // le film
    grain: 0.085,        // amplitude du grain
    grainSize: 1,        // taille du grain en px CSS
    grainFps: 24,        // renouvellements du grain par seconde
    jitter: 0.6,         // tremblement de l'image par image de grain, en px CSS
    vignette: 0.5,

    // le pointeur
    lens: 0.6,           // force avec laquelle le voile se rassemble sous le pointeur
    drag: 1,             // traînée d'un geste rapide
    reach: 0.42,         // portée du pointeur, en fraction du petit côté

    // palette, du plus sombre au plus clair
    inkColor: '#111112',
    shadowColor: '#060506',
    emberColor: '#86705f',
    violetColor: '#9a4fb0',
    lavenderColor: '#b6acd6',
    silverColor: '#d2d1d6'
  };

  /* Surcouches des valeurs par défaut, nommées d'après la lumière. */
  var HAZE_PRESETS = {
    velvet: {},
    chrome: {
      bloom: 0.15, ember: 0.2, lavenderColor: '#c4c7cf', violetColor: '#7d8796',
      emberColor: '#6f6f72', grain: 0.07
    },
    rose: {
      violetColor: '#c4507e', lavenderColor: '#d8b4c4', emberColor: '#8a5a4a',
      silverColor: '#ddd3d3', lightX: 0.42
    },
    aqua: {
      violetColor: '#2f8fa8', lavenderColor: '#a8c6d4', emberColor: '#4f6a64',
      silverColor: '#cfd8da', inkColor: '#0b0e10', shadowColor: '#040607'
    },
    ember: {
      violetColor: '#c8582a', lavenderColor: '#d6b9a0', emberColor: '#8a4a2a',
      silverColor: '#dcd4cb', inkColor: '#100c0a', bloom: 1.2, ember: 1
    }
  };

  var P = Object.assign({}, HAZE_DEFAULTS, HAZE_PRESETS[PRESET] || {}, SITE);

  var MAX_RIPPLES = 4;

  /* Paramètres envoyés au shader : f = nombre, c = couleur hexadécimale. */
  var UNIFORMS = [
    ['lightX', 'f'], ['lightY', 'f'], ['exposure', 'f'], ['bloom', 'f'], ['ember', 'f'],
    ['shadow', 'f'], ['fold', 'f'], ['softness', 'f'],
    ['flow', 'f'],
    ['grain', 'f'], ['grainSize', 'f'], ['jitter', 'f'], ['vignette', 'f'],
    ['lens', 'f'], ['drag', 'f'], ['reach', 'f'],
    ['inkColor', 'c'], ['shadowColor', 'c'], ['emberColor', 'c'],
    ['violetColor', 'c'], ['lavenderColor', 'c'], ['silverColor', 'c']
  ];

  function uName(k) { return 'u' + k[0].toUpperCase() + k.slice(1); }
  function declare(slots) {
    return slots.map(function (s) {
      return 'uniform ' + (s[1] === 'c' ? 'vec3' : 'float') + ' ' + uName(s[0]) + ';';
    }).join('\n');
  }

  /* ─────────── Shaders (repris tels quels) ─────────── */
  var VERT = `#version 300 es
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  var FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform float uFrame;
uniform vec2 uLamp;
uniform float uLampOn;
uniform vec2 uSmear;
uniform vec4 uRipple[${MAX_RIPPLES}];
${declare(UNIFORMS)}
out vec4 frag;

float hash12(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0;
  float a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++){
    v += a * noise(p);
    p = r * p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v;
}
// An axis-aligned gaussian lobe: 1 at c, falling off over s.
float lobe(vec2 q, vec2 c, vec2 s){
  vec2 d = (q - c) / s;
  return exp(-dot(d, d));
}

void main(){
  vec2 px = gl_FragCoord.xy / max(uDpr, 1.0);
  vec2 cssRes = uRes / max(uDpr, 1.0);
  float aspect = uRes.x / uRes.y;
  vec2 asp = vec2(aspect, 1.0);
  float t = uTime;

  // Gate weave: the whole frame shivers a fraction of a pixel per grain frame.
  vec2 weave = (vec2(hash12(vec2(uFrame, 3.1)), hash12(vec2(7.7, uFrame))) - 0.5) * uJitter / cssRes;
  vec2 uv = gl_FragCoord.xy / uRes + weave;
  uv.y = 1.0 - uv.y;

  // ---- the pointer drags the silk ------------------------------------------
  vec2 q = uv;
  vec2 dm = (q - uLamp) * asp;
  float reach = max(uReach, 0.02);
  float fall = exp(-dot(dm, dm) / (reach * reach));
  q += (uLamp - q) * fall * uLens * 0.32 * uLampOn;
  q -= uSmear * fall * uDrag;

  // A click: a refractive ring, gone in a second and a half.
  float ring = 0.0;
  for (int i = 0; i < ${MAX_RIPPLES}; i++){
    vec4 r = uRipple[i];
    if (r.w <= 0.0) continue;
    float age = t - r.z;
    if (age < 0.0 || age > 2.0) continue;
    vec2 rd = (q - r.xy) * asp;
    float dist = length(rd);
    float w = exp(-pow((dist - age * 0.55) / 0.06, 2.0)) * exp(-age * 1.8) * r.w;
    q += (rd / max(dist, 1e-4)) / asp * w * 0.03;
    ring += w;
  }

  // ---- slow silk flow ------------------------------------------------------
  float ts = t * 0.06;
  vec2 warp = vec2(fbm(q * 1.4 + vec2(0.0, ts)), fbm(q * 1.4 + vec2(5.2, 1.3 - ts * 0.8))) - 0.5;
  q += warp * 0.2 * uFlow;
  float sway = sin(q.x * 3.3 + t * 0.21) * 0.025 + sin(q.x * 7.1 - t * 0.13) * 0.01;

  // ---- light ---------------------------------------------------------------
  vec2 lc = vec2(uLightX, uLightY);
  // The fold: where the silk turns away from the light. Low on the left, dips
  // under the light, rides back up into the shadow on the right.
  float edge = uFold - 0.05 + 0.2 * smoothstep(0.02, 0.5, q.x) - 0.1 * smoothstep(0.45, 1.0, q.x) + sway;
  float soft = mix(0.03, 0.12, smoothstep(0.0, 0.8, q.x)) * uSoftness + 0.004;
  float folded = smoothstep(edge + soft, edge - soft, q.y);

  float haze = lobe(q, lc, vec2(0.75, 0.52));
  // The silk underneath the fold catches a little light of its own.
  float under = lobe(q, lc + vec2(0.1, 0.36), vec2(0.24, 0.1)) * 0.34;
  float silver = (min(haze * 1.18, 1.0) * folded + under) * uExposure;

  float violet = lobe(q, vec2(0.7, 0.0), vec2(0.27, 0.24)) * uBloom;
  float lavender = lobe(q, vec2(0.5, 0.02), vec2(0.3, 0.24));
  float ember = lobe(q, vec2(0.66, 0.28), vec2(0.18, 0.09)) * uEmber;

  vec3 col = uInkColor;
  vec3 lightCol = mix(uSilverColor, uLavenderColor, lavender * 0.8);
  col = mix(col, lightCol, clamp(silver, 0.0, 1.0));
  col = mix(col, uVioletColor, clamp(violet, 0.0, 1.0) * 0.72);
  col = mix(col, uEmberColor, clamp(ember, 0.0, 1.0) * 0.75);

  // ---- shadow --------------------------------------------------------------
  // A dark mass curls in from the right along a diagonal that climbs toward
  // the violet; the lamp pushes it back.
  float push = 1.0 - fall * 0.55 * uLampOn;
  vec2 sn = vec2(0.874, 0.486);
  float sd = dot(q - vec2(0.6, 0.37), sn) + sway * 0.8;
  float mass = smoothstep(-0.14, 0.26, sd);
  float shade = clamp(mass * uShadow * push, 0.0, 1.0);
  col = mix(col, uShadowColor, shade * 0.97);
  // Where the silk turns back into the shadow it catches a thin sheen.
  col += uSilverColor * lobe(q, vec2(0.67, 0.53), vec2(0.13, 0.05)) * 0.14 * uExposure;

  // The bottom of the frame is unlit film.
  col = mix(col, uInkColor, smoothstep(0.62, 0.92, uv.y) * 0.8);

  // ---- lamp, ring, vignette ------------------------------------------------
  col += uSilverColor * (fall * 0.08 * uLampOn + ring * 0.07);
  vec2 v = (uv - vec2(0.36, 0.3)) * vec2(1.0, 1.1);
  col = mix(col, uInkColor * 0.85, uVignette * smoothstep(0.45, 1.1, length(v)));

  // ---- film grain: re-rolled at its own rate, not the display's --------------
  vec2 gp = floor(px / max(uGrainSize, 0.5));
  float g = hash12(gp + uFrame * vec2(17.13, 31.71)) - 0.5;
  float g2 = hash12(floor(gp * 0.5) + uFrame * vec2(5.3, 9.7)) - 0.5;
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col += (g * 0.8 + g2 * 0.35) * uGrain * (0.55 + 0.9 * sqrt(lum));

  frag = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

  /* ─────────── Outils ─────────── */
  /* "#f0a" / "#ff00aa" → [r, g, b] entre 0 et 1. Illisible = noir. */
  function hexToRgb(hex) {
    var h = String(hex).trim().replace(/^#/, '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return [0, 0, 0];
    var v = parseInt(h, 16);
    return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  }

  /* Image de grain correspondant à une heure : le grain change à `fps`,
     pas à la fréquence de l'écran (24 = film, même sur un écran 120 Hz). */
  function grainFrame(seconds, fps) {
    if (!(fps > 0) || !isFinite(seconds)) return 0;
    return Math.floor(seconds * Math.min(fps, 120)) % 4096;
  }

  /* Sans pointeur, la « lampe » dérive autour de la lumière sur des sinus
     incommensurables : la soie ne reste jamais figée. */
  function driftPos(t) {
    var x = 0.42 + 0.22 * Math.sin(t * 0.19) + 0.08 * Math.sin(t * 0.071 + 1.3);
    var y = 0.38 + 0.16 * Math.cos(t * 0.15) + 0.06 * Math.cos(t * 0.047 + 4.2);
    return [Math.min(Math.max(x, 0.08), 0.92), Math.min(Math.max(y, 0.08), 0.92)];
  }

  /* ─────────── Calque fixe, sous tout le contenu ─────────── */
  var layer = document.createElement('div');
  layer.className = 'velvet-haze';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none;background-color:' + P.inkColor;
  var canvas = document.createElement('canvas');
  canvas.className = 'velvet-haze__canvas';
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  layer.appendChild(canvas);
  document.body.insertBefore(layer, document.body.firstChild);

  var failed = false;

  /* Sans WebGL2 : la même lumière douce, figée, en dégradé CSS. */
  function fallback() {
    failed = true;
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    layer.classList.add('velvet-haze--still');
    var s = hexToRgb(P.silverColor).map(function (c) { return Math.round(c * 255); }).join(',');
    var a = Math.min(Math.max(P.exposure, 0), 0.12).toFixed(3);
    layer.style.background =
      'radial-gradient(60% 50% at ' + P.lightX * 100 + '% ' + P.lightY * 100 + '%, rgba(' + s + ',' + a + ') 0%, transparent 72%),' +
      'linear-gradient(160deg, transparent 50%, ' + P.shadowColor + ' 85%),' +
      P.inkColor;
  }

  var small = window.matchMedia('(max-width: 768px), (pointer: coarse)');

  /* Monte WebGL et la boucle ; renvoie la fonction qui libère tout. */
  function setup(reduced) {
    var gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      powerPreference: 'low-power'
    });
    if (!gl) { fallback(); return null; }

    function compile(type, src) {
      var sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        if (!gl.isContextLost()) console.error('velvet-haze:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }
    var vs = compile(gl.VERTEX_SHADER, VERT);
    var fs = compile(gl.FRAGMENT_SHADER, FRAG);
    var program = vs && fs ? gl.createProgram() : null;
    if (!program || !vs || !fs) {
      if (gl.isContextLost()) return null; // il reviendra avec webglcontextrestored
      fallback();
      return null;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('velvet-haze:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      fallback();
      return null;
    }

    function loc(n) { return gl.getUniformLocation(program, n); }
    var tuned = UNIFORMS.map(function (s) { return [loc(uName(s[0])), s[0], s[1]]; });
    var U = {
      res: loc('uRes'), dpr: loc('uDpr'), time: loc('uTime'), frame: loc('uFrame'),
      lamp: loc('uLamp'), lampOn: loc('uLampOn'), smear: loc('uSmear'), ripple: loc('uRipple')
    };
    var vao = gl.createVertexArray();

    /* ── taille : celle de la fenêtre ── */
    var cssW = 1;
    var cssH = 1;
    function resize() {
      var cap = small.matches ? MAX_DPR_MOBILE : MAX_DPR;
      var dpr = Math.min(window.devicePixelRatio || 1, Math.max(cap, 0.5));
      cssW = Math.max(canvas.clientWidth, 1);
      cssH = Math.max(canvas.clientHeight, 1);
      var w = Math.floor(cssW * dpr);
      var h = Math.floor(cssH * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (reduced) paint();
    }

    /* Mouvement réduit : l'horloge — et le grain — restent sur une image. */
    var FROZEN = 9;
    var t0 = performance.now();
    function clock() { return reduced ? FROZEN : ((performance.now() - t0) / 1000) * P.speed; }
    function wall() { return reduced ? FROZEN : (performance.now() - t0) / 1000; }
    var lastClock = 0;

    /* ── le pointeur ── */
    var targetX = 0.5;
    var targetY = 0.4;
    var lampX = 0.5;
    var lampY = 0.4;
    var smearX = 0;
    var smearY = 0;
    var lampOn = 0;
    var inside = false;
    var lastTouched = -1e9;
    var ripples = new Float32Array(MAX_RIPPLES * 4);
    var rippleNext = 0;

    function toUv(e) {
      return [
        Math.min(Math.max(e.clientX / Math.max(cssW, 1), 0), 1),
        Math.min(Math.max(e.clientY / Math.max(cssH, 1), 0), 1)
      ];
    }
    function onMove(e) {
      if (!INTERACTIVE) return;
      var p = toUv(e);
      targetX = p[0];
      targetY = p[1];
      inside = true;
      lastTouched = performance.now() / 1000;
    }
    function onLeave() { inside = false; }
    function onDown(e) {
      if (!INTERACTIVE || e.button > 0) return;
      // Les liens, boutons et champs gardent leurs clics pour eux.
      if (e.target && e.target.closest && e.target.closest('a,button,input,textarea,select,label,[role=button]')) return;
      var p = toUv(e);
      targetX = p[0];
      targetY = p[1];
      inside = true;
      lastTouched = performance.now() / 1000;
      if (reduced) return;
      ripples.set([p[0], p[1], clock(), 1], rippleNext * 4);
      rippleNext = (rippleNext + 1) % MAX_RIPPLES;
    }

    var html = document.documentElement;
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    html.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);

    var raf = 0;
    function onLost(e) {
      e.preventDefault();
      cancelAnimationFrame(raf);
      raf = 0;
    }
    canvas.addEventListener('webglcontextlost', onLost);

    /* ── une image ── */
    function paint() {
      if (gl.isContextLost()) return;
      var t = clock();
      var dt = Math.min(Math.max(t - lastClock, 0), 0.1);
      lastClock = t;

      // Sans main dessus, la lampe dérive seule : la soie ne reste jamais inerte.
      var idle = !inside || performance.now() / 1000 - lastTouched > 5;
      var g = driftPos(t);
      var wantX = idle ? g[0] : targetX;
      var wantY = idle ? g[1] : targetY;
      var k = reduced ? 1 : 1 - Math.exp(-dt * (idle ? 1.2 : 6));
      var nx = lampX + (wantX - lampX) * k;
      var ny = lampY + (wantY - lampY) * k;
      // La traînée suit la vitesse de la lampe puis se relâche.
      if (!reduced && dt > 0) {
        var vx = Math.max(Math.min((nx - lampX) / dt, 3), -3);
        var vy = Math.max(Math.min((ny - lampY) / dt, 3), -3);
        var ks = 1 - Math.exp(-dt * 5);
        smearX += (vx * 0.06 - smearX) * ks;
        smearY += (vy * 0.06 - smearY) * ks;
      }
      lampX = nx;
      lampY = ny;
      var onTarget = INTERACTIVE && !reduced ? (idle ? 0.5 : 1) : 0;
      lampOn += (onTarget - lampOn) * (reduced ? 1 : 1 - Math.exp(-dt * 3));

      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      for (var i = 0; i < tuned.length; i++) {
        var l = tuned[i][0];
        var v = P[tuned[i][1]];
        if (tuned[i][2] === 'c') gl.uniform3fv(l, hexToRgb(v));
        else gl.uniform1f(l, v);
      }
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform1f(U.dpr, canvas.width / cssW);
      gl.uniform1f(U.time, t);
      gl.uniform1f(U.frame, grainFrame(wall(), P.grainFps));
      gl.uniform2f(U.lamp, lampX, lampY);
      gl.uniform1f(U.lampOn, lampOn);
      gl.uniform2f(U.smear, smearX, smearY);
      gl.uniform4fv(U.ripple, ripples);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /* ── boucle à 30 images/s, en pause quand l'onglet est caché ── */
    var lastPaint = 0;
    function frame(now) {
      raf = 0;
      if (now - lastPaint >= 1000 / MAX_FPS - 2) {
        lastPaint = now;
        paint();
      }
      if (!document.hidden) raf = requestAnimationFrame(frame);
    }
    function wake() {
      if (!reduced && !raf && !document.hidden) raf = requestAnimationFrame(frame);
    }
    document.addEventListener('visibilitychange', wake);

    resize();
    window.addEventListener('resize', resize);
    if (small.addEventListener) small.addEventListener('change', resize);

    // Une image avant le premier rAF : jamais de canvas vide à l'affichage.
    paint();
    if (!reduced) wake();

    return function teardown() {
      cancelAnimationFrame(raf);
      raf = 0;
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('resize', resize);
      if (small.removeEventListener) small.removeEventListener('change', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      html.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    };
  }

  /* ─────────── Démarrage, et redémarrage si la préférence de mouvement change ─────────── */
  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var teardown = null;

  function start() {
    if (teardown) { teardown(); teardown = null; }
    if (failed) return;
    teardown = setup(motion.matches);
  }

  // Contexte WebGL rendu par le navigateur (après une perte) : on remonte tout.
  canvas.addEventListener('webglcontextrestored', start);
  if (motion.addEventListener) motion.addEventListener('change', start);
  else if (motion.addListener) motion.addListener(start);

  start();
})();
