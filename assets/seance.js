/* ============================================================
   Séance du jour : une seule série qui mélange tous les cours choisis.
   Memoire et QCM viennent de app.js ; ici, le choix des cours, le chargement
   de leurs questions et la sauvegarde de la progression.
     majcyb.seance    { n: nombre de questions, cours: { <clé>: true|false } }
     majcyb.partiels  { <clé>: 'AAAA-MM-JJ' }
   ============================================================ */
(function () {
  'use strict';

  var TAILLES = [10, 20, 40];
  var SIGLES = 'sigles';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function lire(cle, d) { try { var v = JSON.parse(localStorage.getItem(cle)); return v === null ? d : v; } catch (e) { return d; } }
  function ecrire(cle, v) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (e) { /* stockage bloqué */ } }
  function pl(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }

  /* Tous les QCM du catalogue, plus les sigles du glossaire. */
  var LISTE = [];
  (window.CATALOGUE || []).forEach(function (c) {
    c.ressources.forEach(function (r) {
      if (!r.qcm) return;
      LISTE.push({
        cle: r.qcm.cle, code: c.code, src: c.dossier + '/' + r.qcm.src,
        titre: r.type === 'fiche' ? c.titre : r.titre, enCours: c.etat === 'en cours' && r.type === 'fiche',
        fiche: c.dossier + '/' + (r.type === 'examen' ? 'fiche.html' : r.page),
        total: (window.QCM_COMPTES || {})[c.dossier + '/' + r.qcm.src] || 0
      });
    });
  });

  function prefs() { var p = lire('majcyb.seance', {}); if (!p.cours) p.cours = {}; if (TAILLES.indexOf(p.n) === -1) p.n = 20; return p; }
  var commences = LISTE.some(function (x) { return Memoire.lire(x.cle).seen.length; });
  /* Par défaut : les cours déjà commencés (à défaut, celui en cours), sauf partiel passé. */
  function choisi(x, p) {
    var j = Memoire.joursAvant(x.cle);
    if (j !== null && j < 0) return false;
    if (typeof p.cours[x.cle] === 'boolean') return p.cours[x.cle];
    return x.cle !== SIGLES && (commences ? Memoire.lire(x.cle).seen.length > 0 : !!x.enCours);
  }
  function sigles(p) {
    var codes = {};
    LISTE.forEach(function (x) { if (choisi(x, p)) codes[x.code] = 1; });
    return (window.GLOSSAIRE || []).filter(function (g) { return g.c.some(function (c) { return codes[c]; }); });
  }

  /* ---------- Écran ---------- */
  var hote = document.getElementById('seance');
  function ligne(x, p) {
    var b = Memoire.bilan(x.cle, x.total), oui = choisi(x, p), j = Memoire.joursAvant(x.cle), passe = j !== null && j < 0;
    var etat = b.vues ? [b.dues ? '<b>' + b.dues + ' à revoir</b>' : 'à jour', pl(b.sues, 'sue') + ' sur ' + x.total].join(' · ') : 'pas commencé · ' + pl(x.total, 'question');
    return '<li><label><input type="checkbox" data-cours="' + esc(x.cle) + '"' + (oui ? ' checked' : '') + (passe ? ' disabled' : '') + '>' +
      '<span><b>' + (x.code ? '<i>' + esc(x.code) + '</i> ' : '') + esc(x.titre) + '</b><small>' + etat + '</small></span></label>' +
      (x.cle === SIGLES || !(oui || passe) ? '' : '<label class="date"><small>Partiel</small><input type="date" data-partiel="' + esc(x.cle) + '" value="' + Memoire.partiel(x.cle) + '" aria-label="Date du partiel, ' + esc(x.code + ' ' + x.titre) + '"></label>') +
      '</li>';
  }
  function rendre(message) {
    var p = prefs(), sg = sigles(p), actifs = LISTE.filter(function (x) { return choisi(x, p); });
    var lsg = { cle: SIGLES, code: '', titre: 'Sigles de ces cours', total: sg.length };
    var tous = actifs.concat(sg.length && choisi(lsg, p) ? [lsg] : []);
    var dues = 0, neuves = 0, demain = 0;
    tous.forEach(function (x) { var b = Memoire.bilan(x.cle, x.total); dues += b.dues; neuves += b.neuves; demain += b.demain; });
    var conseils = actifs.map(function (x) {
      var t = Memoire.joursAvant(x.cle) >= 0 ? conseilPartiel(x.cle, x.total) : '';
      return t && '<li><b>' + esc(x.code) + '</b> ' + t + '</li>';
    }).join('');

    hote.innerHTML =
      '<h1>Séance du jour</h1>' +
      '<section class="lancer"><p class="gros">' + (tous.length
        ? (dues ? pl(dues, 'question') + ' à revoir' : neuves ? 'Rien à revoir : place aux nouvelles' : 'Tout est à jour')
        : 'Choisis au moins un cours') + '</p>' +
        '<p>' + (tous.length ? tous.map(function (x) { return esc(x.code || 'Sigles'); }).filter(function (c, i, l) { return l.indexOf(c) === i; }).join(', ') + ', mélangés.' : 'Coche-le dans la liste ci-dessous.') +
          (!dues && demain ? ' Demain : ' + demain + ' à revoir.' : '') + '</p>' +
        '<div class="taille" role="group" aria-label="Nombre de questions">' + TAILLES.map(function (n) {
          return '<button type="button" data-n="' + n + '" aria-pressed="' + (n === p.n) + '">' + n + '</button>';
        }).join('') + '<span>questions</span></div>' +
        '<button class="btn primary" id="go" type="button"' + (tous.length ? '' : ' disabled') + '>Commencer</button>' +
        '<p id="msg" role="status">' + (message || '') + '</p>' +
      '</section>' +
      (conseils ? '<ul class="conseils">' + conseils + '</ul>' : '') +
      '<h2>Cours de la séance</h2>' +
      '<p class="lead">Indique la date du partiel : les rappels se resserrent pour que tout repasse avant, puis le cours sort de la séance.</p>' +
      '<ul class="choix">' + LISTE.map(function (x) { return ligne(x, p); }).join('') + (sg.length ? ligne(lsg, p) : '') + '</ul>' +
      '<label class="q-skip"><input type="checkbox" id="tete"' + (localStorage.getItem('majcyb.tete') !== '0' ? ' checked' : '') + '> Demander de tête, sans propositions, ce que je sais déjà</label>' +
      '<details class="prog sauve"><summary>Sauvegarder ou transférer ma progression</summary>' +
        '<p data-synchro hidden>Cet appareil est relié : ta progression te suit toute seule. Le fichier ci-dessous n’est qu’une copie en plus.</p>' +
        '<p data-sans-synchro>Ta progression reste dans ce navigateur. Le fichier permet de la garder, ou de la reprendre sur un autre appareil : elle se fusionne avec celle qui s’y trouve.</p>' +
        '<div class="qcm-plus"><button class="btn" id="exporter" type="button">Enregistrer un fichier</button>' +
        '<label class="btn">Reprendre un fichier<input type="file" id="importer" accept="application/json,.json"></label>' +
        '<button class="btn" id="delier" type="button" data-synchro hidden>Ne plus synchroniser cet appareil</button></div></details>' +
      '<p class="home-foot"><span data-synchro="etat" role="status" hidden></span></p>';
    Synchro.peindre();

    document.getElementById('go').onclick = commencer;
    document.getElementById('exporter').onclick = exporter;
    document.getElementById('delier').onclick = function () {
      if (confirm('Ne plus synchroniser cet appareil ? Ta progression y reste, mais n’avancera plus avec les autres.')) Synchro.delier();
    };
    document.getElementById('importer').onchange = function () { if (this.files[0]) importer(this.files[0]); };
    document.getElementById('tete').onchange = function () { localStorage.setItem('majcyb.tete', this.checked ? '1' : '0'); };
  }
  function garderFocus(sel) { var e = document.querySelector(sel); if (e) e.focus({ preventScroll: true }); }
  hote.addEventListener('click', function (e) {
    var b = e.target.closest('[data-n]');
    if (!b) return;
    var p = prefs(); p.n = +b.dataset.n; ecrire('majcyb.seance', p); rendre(); garderFocus('[data-n="' + p.n + '"]');
  });
  hote.addEventListener('change', function (e) {
    var t = e.target, p = prefs();
    if (t.dataset.cours) { p.cours[t.dataset.cours] = t.checked; ecrire('majcyb.seance', p); rendre(); garderFocus('[data-cours="' + t.dataset.cours + '"]'); }
  });
  /* Sur « focusout » et non « change » : taper une date au clavier émet un changement par chiffre. */
  hote.addEventListener('focusout', function (e) {
    var t = e.target;
    if (!t.dataset || !t.dataset.partiel || t.value === Memoire.partiel(t.dataset.partiel)) return;
    Memoire.fixerPartiel(t.dataset.partiel, t.value);
    setTimeout(function () {
      var a = document.activeElement, s = a && a.dataset && (a.dataset.partiel ? '[data-partiel="' + a.dataset.partiel + '"]' : a.dataset.cours ? '[data-cours="' + a.dataset.cours + '"]' : a.id ? '#' + a.id : '');
      rendre(); if (s) garderFocus(s);
    }, 150);
  });

  /* ---------- Lancement ---------- */
  var charges = {};
  function charger(x, suite) {
    if (charges[x.cle]) return suite(charges[x.cle]);
    window.QCM_DATA = window.QCM_CHAPTERS = undefined;
    var s = document.createElement('script');
    s.src = x.src;
    s.onload = function () {
      var S = charges[x.cle] = QCM.source(window.QCM_DATA, window.QCM_CHAPTERS, x.cle, {});
      S.code = x.code; S.fiche = x.fiche; S.page = x.fiche.replace(/\.html$/, '');
      s.remove(); suite(S);
    };
    s.onerror = function () { s.remove(); suite(null); };
    document.body.appendChild(s);
  }
  function sourceSigles(liste) {
    var S = QCM.source(liste.map(function (g) {
      return { id: g.s, ch: '', q: 'Que signifie ' + esc(g.s) + ' ?', o: [esc(g.d)], a: [0], e: '', lien: g.u[0] };
    }), {}, SIGLES, {});
    S.carte = true; S.code = 'Sigle';
    return S;
  }
  var occupe = false;
  function commencer() {
    if (occupe) return;
    occupe = true;
    var p = prefs(), actifs = LISTE.filter(function (x) { return choisi(x, p); }), pool = [], rates = [];
    if (choisi({ cle: SIGLES }, p)) pool = sourceSigles(sigles(p)).all.slice();
    (function suivant(k) {
      if (k < actifs.length) return charger(actifs[k], function (S) {
        if (S) pool = pool.concat(S.all); else rates.push(actifs[k].code);
        suivant(k + 1);
      });
      occupe = false;
      var serie = QCM.composer(pool, p.n).serie;
      if (!serie.length) return rendre(rates.length ? 'Impossible de charger les questions (' + esc(rates.join(', ')) + '). Recharge la page.' : '');
      hote.hidden = true;
      QCM.jouer(serie, function (encore) {
        commences = true;
        if (encore) return commencer();
        hote.hidden = false; rendre(); window.scrollTo(0, 0);
      });
    })(0);
  }

  /* ---------- Sauvegarde ---------- */
  function exporter() {
    var d = {};
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (Synchro.suivie(k)) d[k] = localStorage.getItem(k); }
    var a = document.createElement('a'), j = new Date();
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ cybercours: 1, donnees: d })], { type: 'application/json' }));
    a.download = 'cybercours-' + j.getFullYear() + '-' + ('0' + (j.getMonth() + 1)).slice(-2) + '-' + ('0' + j.getDate()).slice(-2) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  }
  /* Rien n'est effacé : ce qui existe des deux côtés se fusionne (synchro.js). */
  function fusionner(k, recu) { var ici = localStorage.getItem(k); localStorage.setItem(k, ici === null ? recu : Synchro.fusionner(k, ici, recu)); }
  function importer(f) {
    f.text().then(function (txt) {
      var d = JSON.parse(txt);
      if (!d || d.cybercours !== 1 || !d.donnees) throw 0;
      var cles = LISTE.map(function (x) { return 'majcyb.' + x.cle; }).concat('majcyb.' + SIGLES), n = 0;
      Object.keys(d.donnees).forEach(function (k) {
        if (k.indexOf('majcyb.') !== 0) return;
        var v; try { v = JSON.parse(d.donnees[k]); } catch (e) { v = undefined; }
        if (cles.indexOf(k) !== -1) { if (v && typeof v === 'object') { fusionner(k, d.donnees[k]); n++; } }
        else if (k.indexOf('majcyb.seen.') === 0 && Array.isArray(v)) fusionner(k, JSON.stringify(v.map(String)));
        else if (k === 'majcyb.partiels' && v && typeof v === 'object') { var ici = lire(k, {}); Object.keys(v).forEach(function (c) { if (!ici[c]) ici[c] = String(v[c]); }); ecrire(k, ici); }
        else if (/^majcyb\.secs\./.test(k) && localStorage.getItem(k) === null && +v) localStorage.setItem(k, String(+v));
      });
      commences = LISTE.some(function (x) { return Memoire.lire(x.cle).seen.length; });
      rendre('Progression reprise pour ' + pl(n, 'QCM').replace('QCMs', 'QCM') + '.');
      window.scrollTo(0, 0);
    }).catch(function () { rendre('Ce fichier n’est pas une sauvegarde CyberCours : rien n’a été modifié.'); window.scrollTo(0, 0); });
  }

  /* Un autre appareil a avancé : l'écran suit, sauf pendant une série ou une saisie. */
  document.addEventListener('progression', function () {
    var a = document.activeElement;
    if (hote.hidden || occupe || (a && a.dataset && a.dataset.partiel)) return;
    commences = LISTE.some(function (x) { return Memoire.lire(x.cle).seen.length; });
    var d = hote.querySelector('.sauve'), ouvert = d && d.open, sel = a && a.id && hote.contains(a) ? '#' + a.id : '';
    rendre();
    if (ouvert) hote.querySelector('.sauve').open = true;
    if (sel) garderFocus(sel);
  });

  QCM.poser(document.getElementById('qcm'));
  document.addEventListener('DOMContentLoaded', function () {
    rendre();
    /* Depuis le glossaire : seance.html#sigles ajoute les sigles et les cours où ils figurent. */
    if (location.hash === '#sigles') {
      var p = prefs(); p.cours[SIGLES] = true; ecrire('majcyb.seance', p); rendre();
      garderFocus('#go');
    }
  });
})();
