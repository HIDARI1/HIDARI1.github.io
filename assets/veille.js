/* ============================================================
   VEILLE — articles collectés, lus depuis assets/veille.json
   Pour ajouter un article : voir assets/veille-LISEZMOI.txt.
   Les cartes reprennent le gabarit des anciennes cartes HTML
   (source · date, titre, résumé, lien « Lire l'article »).
   ============================================================ */

(function () {
  'use strict';

  var grid = document.querySelector('[data-veille-articles]');
  if (!grid) return;
  var majEl = document.querySelector('[data-veille-maj]');

  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
    'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  /* "2026-06-14" → "14 juin 2026" (sans passer par le fuseau horaire). */
  function dateFr(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
    if (!m) return String(iso || '');
    return parseInt(m[3], 10) + ' ' + MOIS[parseInt(m[2], 10) - 1] + ' ' + m[1];
  }

  /* Seuls les liens http(s) sont acceptés. */
  function lienSur(url) {
    return /^https?:\/\//i.test(String(url || '').trim()) ? String(url).trim() : null;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function carte(a, i, cascade) {
    var card = el('article', 'veille-card');
    if (cascade) {
      card.classList.add('cascade');
      card.style.setProperty('--stagger', Math.min(i, 6));
    }

    var source = el('span', 'veille-card-source', (a.source || '') + ' · ');
    var time = el('time', null, dateFr(a.date));
    if (a.date) time.setAttribute('datetime', a.date);
    source.appendChild(time);
    card.appendChild(source);

    card.appendChild(el('h3', 'veille-card-title', a.titre || ''));
    if (a.resume) card.appendChild(el('p', 'veille-card-excerpt', a.resume));

    var url = lienSur(a.lien);
    if (url) {
      var link = el('a', 'veille-btn', "Lire l'article ");
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener';
      var icon = el('i', 'uil uil-external-link-alt');
      icon.setAttribute('aria-hidden', 'true');
      link.appendChild(icon);
      card.appendChild(link);
    }
    return card;
  }

  function message(texte) {
    grid.textContent = '';
    grid.appendChild(el('p', 'veille-cards-status', texte));
  }

  fetch('assets/veille.json', { cache: 'no-cache' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (data) {
      var articles = (data && Array.isArray(data.articles) ? data.articles : []).slice();
      // Du plus récent au plus ancien (dates au format AAAA-MM-JJ).
      articles.sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });

      if (!articles.length) {
        message('Aucun article pour le moment.');
        return;
      }

      // Même apparition en cascade que les autres cartes du site.
      var cascade = !!grid.closest('.reveal');
      grid.textContent = '';
      articles.forEach(function (a, i) { grid.appendChild(carte(a, i, cascade)); });

      var maj = data.miseAJour || (articles[0] && articles[0].date);
      if (majEl && maj) {
        majEl.textContent = '(Dernière mise à jour : ' + dateFr(maj) + ')';
        majEl.hidden = false;
      }
    })
    .catch(function () {
      message("Les articles n'ont pas pu être chargés. Ils restent consultables sur mon Pearltrees, plus bas.");
    });
})();
