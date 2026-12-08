/**
 * Hubs de réalisations — section Projets
 * Un hub par groupe (BTS 1re année, BTS 2e année, TP et projets) :
 * chaque hub a ses propres onglets, indépendants des autres.
 */
(function () {
  "use strict";

  var hubs = document.querySelectorAll(".portfolio-hub");
  if (!hubs.length) return;

  Array.prototype.forEach.call(hubs, function (hub) {
    var tabs = hub.querySelectorAll(".portfolio-hub__tab");
    var panels = hub.querySelectorAll(".portfolio-mission");

    function showMission(id) {
      tabs.forEach(function (tab) {
        var active = tab.getAttribute("data-mission") === String(id);
        tab.classList.toggle("portfolio-hub__tab--active", active);
        tab.setAttribute("aria-selected", active ? "true" : "false");
      });

      panels.forEach(function (panel) {
        var active = panel.getAttribute("data-mission-panel") === String(id);
        panel.hidden = !active;
        panel.classList.toggle("portfolio-mission--active", active);
      });
    }

    hub.addEventListener("click", function (e) {
      var tab = e.target.closest(".portfolio-hub__tab");
      if (!tab || !hub.contains(tab)) return;
      showMission(tab.getAttribute("data-mission"));
    });
  });
})();
