/**
 * Réalisations — navigation par niveaux dans un seul bloc
 *   niveau 1 : les trois ensembles (BTS 1re année, BTS 2e année, TP et projets)
 *   niveau 2 : les trois réalisations d'un ensemble
 *   niveau 3 : le détail d'une réalisation
 * Fil d'Ariane et bouton « Retour » en haut ; Échap remonte d'un niveau ;
 * flèches du clavier entre les cases. L'adresse suit le niveau affiché
 * (#realisations/bts2/mission1) : on peut ouvrir une mission directement.
 */
(function () {
  "use strict";

  var root = document.querySelector("[data-rx]");
  if (!root) return;

  var stage = root.querySelector("[data-rx-stage]");
  var crumbs = root.querySelector("[data-rx-crumbs]");
  var back = root.querySelector("[data-rx-back]");
  var hint = root.querySelector("[data-rx-hint]");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  var PREFIX = "#realisations";
  var DURATION = 300; // même durée que les animations rx-in / rx-out du CSS
  var HINTS = [
    hint ? hint.textContent : "",
    "Choisissez une réalisation · Échap pour revenir",
    "Échap ou « Retour » pour revenir"
  ];

  var views = {};
  Array.prototype.forEach.call(root.querySelectorAll("[data-rx-view]"), function (v) {
    views[v.getAttribute("data-rx-view")] = v;
  });
  if (!views.hasOwnProperty("")) return;

  var current = "";
  var leaving = null;
  var leaveTimer = 0;
  var enterTimer = 0;

  function depth(route) { return route ? route.split("/").length : 0; }
  function parent(route) { return route.split("/").slice(0, -1).join("/"); }
  function hashFor(route) { return route ? PREFIX + "/" + route : PREFIX; }

  /* "#realisations/bts2/mission1" → "bts2/mission1" ; null si l'ancre vise autre chose.
     Une adresse inconnue retombe sur le niveau existant le plus proche. */
  function routeFromHash(hash) {
    var h;
    try { h = decodeURIComponent(hash || ""); } catch (_) { h = hash || ""; }
    h = h.toLowerCase().replace(/\/+$/, "");
    if (h === PREFIX) return "";
    if (h.indexOf(PREFIX + "/") !== 0) return null;
    var route = h.slice(PREFIX.length + 1);
    while (route && !views.hasOwnProperty(route)) route = parent(route);
    return route;
  }

  /* ── Fil d'Ariane : les niveaux parents sont des boutons ── */
  function renderBar(route) {
    var chain = [""];
    if (route) {
      chain.push(route.split("/")[0]);
      if (depth(route) > 1) chain.push(route);
    }
    crumbs.textContent = "";
    chain.forEach(function (r, i) {
      var li = document.createElement("li");
      var label = views[r].getAttribute("data-rx-crumb");
      var el;
      if (i === chain.length - 1) {
        el = document.createElement("span");
        el.setAttribute("aria-current", "location");
      } else {
        el = document.createElement("button");
        el.type = "button";
        el.setAttribute("data-rx-to", r);
      }
      el.textContent = label;
      li.appendChild(el);
      crumbs.appendChild(li);
    });
    back.hidden = !route;
    if (hint) hint.textContent = HINTS[depth(route)];
  }

  function endLeaving() {
    clearTimeout(leaveTimer);
    if (!leaving) return;
    leaving.classList.remove("is-leaving");
    if (leaving !== views[current]) leaving.hidden = true;
    leaving = null;
  }

  function endEntering(view) {
    clearTimeout(enterTimer);
    view.classList.remove("is-entering");
  }

  /* ── Affiche un niveau ──
     opts.push : ajoute l'adresse à l'historique · opts.focus : déplace le focus
     opts.animate : fondu + glissement (sauf mouvement réduit) */
  function show(route, opts) {
    opts = opts || {};
    if (!views.hasOwnProperty(route)) route = "";
    var prev = current;
    var oldView = views[prev];
    var newView = views[route];

    endLeaving();
    Array.prototype.forEach.call(stage.querySelectorAll(".is-entering"), endEntering);

    if (oldView !== newView) {
      var animate = opts.animate !== false && !reduce.matches;
      if (animate) {
        stage.style.setProperty("--rx-shift", depth(route) >= depth(prev) ? "16px" : "-16px");
        leaving = oldView;
        oldView.classList.add("is-leaving");
        leaveTimer = setTimeout(endLeaving, DURATION);
        newView.hidden = false;
        newView.classList.add("is-entering");
        enterTimer = setTimeout(function () { endEntering(newView); }, DURATION + 50);
      } else {
        oldView.hidden = true;
        newView.hidden = false;
      }
    }

    current = route;
    renderBar(route);

    if (opts.push) {
      var hash = hashFor(route);
      if (location.hash !== hash) history.pushState({ rx: route }, "", hash);
    }

    if (opts.focus) {
      var target = null;
      if (depth(route) < depth(prev)) {
        // En remontant : on retrouve la case d'où l'on venait.
        var from = prev;
        while (depth(from) > depth(route) + 1) from = parent(from);
        target = newView.querySelector('[data-rx-to="' + from + '"]');
      }
      if (!target) target = newView.querySelector("[tabindex='-1']");
      if (target) target.focus({ preventScroll: true });
    }

    // Le haut du bloc reste visible quand on change de niveau.
    if (opts.keepInView && root.getBoundingClientRect().top < 0) {
      root.scrollIntoView({ block: "start", behavior: reduce.matches ? "auto" : "smooth" });
    }
  }

  function goUp() {
    if (current) show(parent(current), { push: true, focus: true, keepInView: true });
  }

  /* ── Clics : cases, fil d'Ariane, Retour ── */
  root.addEventListener("click", function (e) {
    var to = e.target.closest("[data-rx-to]");
    if (to && root.contains(to)) {
      show(to.getAttribute("data-rx-to"), { push: true, focus: true, keepInView: true });
      return;
    }
    if (e.target.closest("[data-rx-back]")) goUp();
  });

  /* ── Clavier : flèches entre les cases d'un même niveau ── */
  root.addEventListener("keydown", function (e) {
    var card = e.target.closest(".rx-tile, .rx-card");
    if (!card) return;
    var list = Array.prototype.slice.call(card.parentElement.children);
    var i = list.indexOf(card);
    var next = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = list[(i + 1) % list.length];
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = list[(i - 1 + list.length) % list.length];
    else if (e.key === "Home") next = list[0];
    else if (e.key === "End") next = list[list.length - 1];
    if (next) {
      e.preventDefault();
      next.focus();
    }
  });

  /* ── Échap : remonte d'un niveau, si aucune fenêtre n'est ouverte
     et que le bloc a le focus ou occupe l'écran ── */
  function overlayOpen() {
    return !!document.querySelector(
      ".certif-modal--open, .certification-lightbox--open, .cv-lightbox--open, .active-modal, body.nav-open"
    );
  }
  function inScope() {
    var active = document.activeElement;
    if (active && root.contains(active)) return true;
    if (active && active !== document.body && active !== document.documentElement) return false;
    var r = root.getBoundingClientRect();
    var h = window.innerHeight || document.documentElement.clientHeight;
    return r.top < h * 0.5 && r.bottom > h * 0.5;
  }
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || e.defaultPrevented || !current) return;
    if (overlayOpen() || !inScope()) return;
    e.preventDefault();
    goUp();
  });

  /* ── Historique : précédent / suivant du navigateur ── */
  window.addEventListener("popstate", function () {
    var route = routeFromHash(location.hash);
    if (route !== null && route !== current) show(route, { focus: false });
  });

  /* ── Ouverture directe : #realisations/bts2/mission1 ── */
  var initial = routeFromHash(location.hash);
  if (initial !== null) {
    show(initial, { animate: false });
    if (location.hash.toLowerCase().replace(/\/+$/, "") !== hashFor(initial)) {
      history.replaceState(null, "", hashFor(initial));
    }
    var jump = function () {
      try { root.scrollIntoView({ block: "start", behavior: "instant" }); }
      catch (_) { root.scrollIntoView(true); }
    };
    requestAnimationFrame(jump);
    window.addEventListener("load", jump, { once: true });
  }
})();
