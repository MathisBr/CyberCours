/* ============================================================
   Page d'accueil — construite à partir de catalogue.js.
   - « Séance du jour » (seance.html) et « Reprendre » : la dernière page ouverte (mémorisée par app.js)
   - cours en cours d'abord, puis les cours terminés, et recherche dans les codes,
     titres et programmes
   - pour chaque ressource : progression de lecture et statistiques du QCM
   - nombre de questions compté en chargeant chaque fichier de QCM
   Toutes les lectures de localStorage sont protégées : sans stockage,
   la page s'affiche normalement, simplement sans progression.
   ============================================================ */
(function () {
  'use strict';

  var COURS = window.CATALOGUE || [];
  var NOMS = { fiche: 'Fiche', atelier: 'Atelier', attestation: 'Attestation EBIOS RM' };
  var texte = '';

  function lire(cle, defaut) {
    try { var v = localStorage.getItem(cle); return v === null ? defaut : JSON.parse(v); }
    catch (e) { return defaut; }
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function norm(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  function nomCourt(r) { return NOMS[r.type] || (r.page === 'points-examen.html' ? 'Signaux d’examen' : r.titre); }
  function idPage(c, r) { return c.dossier + '/' + r.page.replace(/\.html$/, ''); }

  /* ---------- Reprendre ---------- */
  function depuis(t) {
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return "à l'instant";
    if (m < 60) return 'il y a ' + m + ' min';
    var h = Math.round(m / 60);
    if (h < 24) return 'il y a ' + h + ' h';
    var j = Math.round(h / 24);
    return j === 1 ? 'hier' : 'il y a ' + j + ' jours';
  }
  /* La séance du jour : ce que la mémoire est en train de perdre, tous cours confondus. */
  function carteSeance() {
    var M = window.Memoire, choix = (lire('majcyb.seance', {}) || {}).cours || {}, dues = 0, codes = [];
    COURS.forEach(function (c) { c.ressources.forEach(function (r) {
      if (!r.qcm || choix[r.qcm.cle] === false || M.joursAvant(r.qcm.cle) < 0) return;
      var n = M.bilan(r.qcm.cle).dues;
      dues += n;
      if (n && codes.indexOf(c.code) === -1) codes.push(c.code);
    }); });
    if (choix.sigles) dues += M.bilan('sigles').dues;
    return '<a class="reprise du-jour" href="seance.html"><span class="txt"><small>Séance du jour</small><b>' +
      (dues ? dues + ' question' + (dues > 1 ? 's' : '') + ' à revoir' : 'Des questions choisies pour toi') + '</b><small>' +
      (codes.length ? esc(codes.slice(0, 4).join(', ')) + (codes.length > 4 ? ' et ' + (codes.length - 4) + ' de plus' : '') : 'Tous tes cours mélangés, au bon moment') +
      '</small></span><span class="btn primary">Commencer</span></a>';
  }
  function rendreReprise() {
    var host = document.getElementById('reprise');
    if (host) host.innerHTML = carteSeance();
    var last = lire('majcyb.last', null);
    if (!host || !last || !last.page) return;
    var cours = null, res = null;
    COURS.forEach(function (c) {
      c.ressources.forEach(function (r) { if (idPage(c, r) === last.page) { cours = c; res = r; } });
    });
    if (!cours || !/^[\w-]+\/[\w-]+\.html(#[\w-]*)?$/.test(last.href)) return;   // page retirée du catalogue
    var ailleurs = last.sur && last.sur !== Synchro.appareil ? ' sur ' + last.sur : '';
    host.innerHTML +=
      '<a class="reprise" href="' + esc(last.href) + '">' +
        '<span class="txt"><small>' + esc(cours.code + ' · ' + cours.titre) + '</small>' +
        '<b>' + esc(last.section || res.titre) + '</b><small>Ouvert ' + esc(depuis(last.t) + ailleurs) + '</small></span>' +
        '<span class="btn">Reprendre</span>' +
      '</a>';
  }

  /* ---------- Cartes ---------- */
  function ligneRessource(c, r) {
    var id = idPage(c, r);
    var vus = lire('majcyb.seen.' + id, []).length;
    var total = parseInt(lire('majcyb.secs.' + id, 0), 10) || 0;
    var meta = total ? vus + ' / ' + total + ' chapitres' : '';
    var pct = total ? Math.min(100, Math.round(vus / total * 100)) : 0;
    var html =
      '<a class="res" href="' + esc(c.dossier + '/' + r.page) + '">' +
        '<b>' + esc(nomCourt(r)) + '</b><small>' + meta + '</small>' +
        (pct ? '<span class="bar"><i style="width:' + pct + '%"></i></span>' : '') +
      '</a>';
    /* Une page d'examen qui n'est qu'un QCM (certification blanche) : une seule tuile. */
    var seul = r.qcm && r.type === 'examen';
    if (r.qcm) {
      html = (seul ? '' : html) +
        '<a class="res" href="' + esc(c.dossier + '/' + r.page) + (seul ? '' : '#qcm') + '" data-qcm="' + esc(c.dossier + '/' + r.qcm.src) + '" data-cle="' + esc(r.qcm.cle) + '">' +
          '<b class="qn">' + (seul ? esc(nomCourt(r)) : r.type === 'attestation' ? 'QCM de l’attestation' : 'QCM') + '</b><small class="qs"></small>' +
          '<span class="bar"><i></i></span>' +
        '</a>';
    }
    return html;
  }

  function carte(c, i) {
    return '<article class="cours k-' + esc(c.couleur) + (c.etat === 'en cours' ? ' vedette' : '') + '" data-i="' + i + '">' +
      '<div class="cours-txt"><span class="code">' + esc(c.code) + '</span>' +
      '<h3>' + esc(c.titre) + '</h3>' +
      '<p class="resume">' + esc(c.resume) + '</p></div>' +
      '<div class="ress">' + c.ressources.map(function (r) { return ligneRessource(c, r); }).join('') + '</div>' +
      '<details class="prog"><summary>Programme et contenu</summary>' +
        '<ul class="prog-l">' + c.programme.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
        '<dl>' + c.ressources.map(function (r) { return '<dt>' + esc(r.titre) + '</dt><dd>' + esc(r.desc) + '</dd>'; }).join('') + '</dl>' +
      '</details>' +
    '</article>';
  }

  function rendreCartes() {
    var host = document.getElementById('cours');
    host.innerHTML = [['en cours', 'En cours'], ['terminé', 'Terminés']].map(function (g) {
      var html = COURS.map(function (c, i) { return c.etat === g[0] ? carte(c, i) : ''; }).join('');
      return html && '<section class="groupe"><h2>' + g[1] + '</h2>' + html + '</section>';
    }).join('') +
      '<p class="vide hidden" id="vide">Aucun cours ne correspond. C’est peut-être un sigle : <a href="glossaire.html">cherche dans le glossaire</a>.</p>';
    statsQCM();
    compterQCM();
  }

  /* ---------- QCM : statistiques et nombre de questions ---------- */
  function statsQCM() {
    document.querySelectorAll('a[data-cle]').forEach(function (a) {
      a._b = window.Memoire.bilan(a.getAttribute('data-cle'));
      peindreQCM(a);
    });
  }
  function peindreQCM(a) {
    var n = a._total;
    var b = a._b;
    a.querySelector('.qs').textContent = !n ? '' : b.vues ? b.sues + ' / ' + n + ' sues' + (b.dues ? ' · ' + b.dues + ' à revoir' : '') : n + ' questions';
    var part = n ? Math.min(100, Math.round(b.sues / n * 100)) : 0;
    a.querySelector('.bar').hidden = !part;
    a.querySelector('.bar i').style.width = part + '%';
  }
  /* Les compteurs viennent de compteurs.js (généré). À défaut, chaque fichier de QCM
     définit window.QCM_DATA : on les charge un par un et on lit la longueur. */
  function compterQCM() {
    var liens = Array.prototype.slice.call(document.querySelectorAll('a[data-qcm]'));
    var cache = {};
    (function suivant(k) {
      if (k >= liens.length) return;
      var a = liens[k], src = a.getAttribute('data-qcm');
      /* Compteur pré-calculé par tools/generer.py : pas besoin de charger le QCM. */
      var pre = (window.QCM_COMPTES || {})[src];
      if (pre !== undefined) cache[src] = pre;
      if (cache[src] !== undefined) { a._total = cache[src]; peindreQCM(a); suivant(k + 1); return; }
      window.QCM_DATA = undefined;
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () {
        cache[src] = (window.QCM_DATA || []).length;
        a._total = cache[src]; peindreQCM(a);
        s.remove(); suivant(k + 1);
      };
      s.onerror = function () { s.remove(); suivant(k + 1); };
      document.body.appendChild(s);
    })(0);
  }

  /* ---------- Filtres ---------- */
  function filtrer() {
    var q = norm(texte.trim());
    var visibles = 0;
    document.querySelectorAll('.cours').forEach(function (art) {
      var c = COURS[+art.getAttribute('data-i')];
      var tete = norm([c.code, c.titre, c.resume].concat(c.ressources.map(function (r) { return r.titre + ' ' + r.desc; })).join(' '));
      var hits = 0;
      art.querySelectorAll('.prog-l li').forEach(function (li, k) {
        var h = q !== '' && norm(c.programme[k]).indexOf(q) !== -1;
        li.classList.toggle('hit', h); if (h) hits++;
      });
      var okTexte = q === '' || tete.indexOf(q) !== -1 || hits > 0;
      var show = okTexte;
      art.classList.toggle('hidden', !show);
      art.querySelector('.prog').open = q !== '' && hits > 0;
      if (show) visibles++;
    });
    document.getElementById('vide').classList.toggle('hidden', visibles > 0);
    document.querySelectorAll('.groupe').forEach(function (g) {
      g.classList.toggle('hidden', !g.querySelector('.cours:not(.hidden)'));
    });
    document.getElementById('reprise').classList.toggle('hidden', q !== '');
    document.getElementById('resultat').textContent = q && visibles ? visibles + ' cours trouvé' + (visibles > 1 ? 's' : '') : '';
  }

  /* Un autre appareil a avancé : la page suit, sans refermer ce qui est ouvert. */
  document.addEventListener('progression', function () {
    var ouverts = Array.prototype.map.call(document.querySelectorAll('.cours .prog'), function (d) { return d.open; });
    rendreReprise(); rendreCartes(); filtrer();
    document.querySelectorAll('.cours .prog').forEach(function (d, i) { if (ouverts[i]) d.open = true; });
  });

  /* ---------- Init ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    rendreReprise();
    rendreCartes();
    var f = document.getElementById('filtre');
    f.addEventListener('input', function () { texte = f.value; filtrer(); });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && document.activeElement !== f)) {
        e.preventDefault(); f.focus(); f.select();
      } else if (e.key === 'Escape' && document.activeElement === f) {
        f.value = ''; texte = ''; filtrer(); f.blur();
      }
    });
  });
})();
