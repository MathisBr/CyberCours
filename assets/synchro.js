/* ============================================================
   Une seule progression sur tous mes appareils.

   Sans lien, ce fichier ne contacte personne : la progression reste dans le navigateur.
   Un appareil se relie en ouvrant une fois l'adresse du serveur personnel, qui renvoie ici
   avec #lier=<serveur>~<jeton>. L'adresse et le jeton ne sont jamais écrits dans le dépôt.

     majcyb.synchro.lien   { url, jeton }
     majcyb.synchro.base   { rev, h: { <clé>: empreinte de la valeur au dernier échange } }

   Fusion à trois : pour chaque clé, on sait si elle a changé ici, là-bas ou des deux côtés.
     - d'un seul côté : ce côté gagne, effacement compris ;
     - des deux côtés : les deux se fusionnent, rien ne se perd.
   ============================================================ */
(function () {
  'use strict';

  var LIEN = 'majcyb.synchro.lien', BASE = 'majcyb.synchro.base';
  /* Propre à l'appareil : thème, onglet ouvert, synchro. */
  var LOCALE = /^majcyb\.(theme$|tab\.|synchro\.)|\.tab$/;
  var ATTENTE = 1200, RYTHME = 30000, DELAI = 8000, acces = null;

  function suivie(k) { return k.indexOf('majcyb.') === 0 && !LOCALE.test(k); }
  function json(txt, d) { try { var v = JSON.parse(txt); return v === null || v === undefined ? d : v; } catch (e) { return d; } }
  function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function poser(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function objet(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function union(a, b) { return a.concat(b.filter(function (x) { return a.indexOf(x) === -1; })); }
  function textes(v) { return Array.isArray(v) ? v.map(String) : []; }

  function empreinte(s) {                     // cyrb53 : court, et sans collision à cette échelle
    var a = 0xdeadbeef, b = 0x41c6ce57;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }

  function tout() {
    var d = {};
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (suivie(k)) d[k] = localStorage.getItem(k); }
    return d;
  }

  /* ---------- Fusion ---------- */
  /* Historique d'un QCM : pour chaque question, la réponse la plus récente gagne. */
  function fusionQcm(ici, la) {
    function net(h) {
      h = objet(h) ? h : {};
      return { a: +h.a || 0, c: +h.c || 0, wrong: textes(h.wrong), seen: textes(h.seen), res: objet(h.res) ? h.res : {} };
    }
    ici = net(ici); la = net(la);
    var n = { a: Math.max(ici.a, la.a), c: Math.max(ici.c, la.c), wrong: [], seen: union(ici.seen, la.seen), res: {} };
    union(union(n.seen, Object.keys(ici.res)), Object.keys(la.res)).forEach(function (id) {
      var x = Memoire.etat(ici, id), y = Memoire.etat(la, id);
      var g = !y || (x && (+x.t || 0) >= (+y.t || 0)) ? { s: x, h: ici } : { s: y, h: la };
      if (!g.s) return;
      var s = n.res[id] = { b: Math.min(5, Math.max(1, +g.s.b || 1)), t: Math.min(Date.now(), +g.s.t || 0), o: g.s.o ? 1 : 0 };
      if (g.s.h) s.h = 1;
      if (g.s.r) s.r = 1;
      if (g.h.wrong.indexOf(id) !== -1) n.wrong.push(id);
    });
    return n;
  }
  /* Objets quelconques (réglages, dates de partiel, atelier) : tout est gardé, ici l'emporte. */
  function fusionObjet(ici, la) {
    if (objet(ici) && objet(la)) {
      var n = {};
      union(Object.keys(la), Object.keys(ici)).forEach(function (k) {
        n[k] = !(k in ici) ? la[k] : !(k in la) ? ici[k] : fusionObjet(ici[k], la[k]);
      });
      return n;
    }
    return ici;
  }
  function fusionner(k, ici, la) {
    var a = json(ici), b = json(la);
    if (a === undefined) return la;
    if (b === undefined) return ici;
    if (k === 'majcyb.last') return (+b.t || 0) > (+a.t || 0) ? la : ici;
    if (Array.isArray(a) && Array.isArray(b)) return JSON.stringify(union(a, b));
    if (objet(a) && objet(b)) return JSON.stringify(objet(a.res) || objet(b.res) ? fusionQcm(a, b) : fusionObjet(a, b));
    return ici;
  }

  /* Ce que doivent contenir les deux côtés, à partir d'ici, de là-bas et du dernier échange. */
  function trois(ici, la, h) {
    var n = {};
    union(Object.keys(ici), Object.keys(la)).forEach(function (k) {
      if (!suivie(k)) return;
      var a = ici[k], b = la[k], ea = a === undefined ? undefined : empreinte(a), eb = b === undefined ? undefined : empreinte(b);
      var bougeIci = ea !== h[k], bougeLa = eb !== h[k], v;
      if (ea === eb) v = a;
      else if (!bougeLa) v = a;
      else if (!bougeIci) v = b;
      else v = a === undefined ? b : b === undefined ? a : fusionner(k, a, b);
      if (v !== undefined) n[k] = v;
    });
    return n;
  }

  /* ---------- Échange ---------- */
  var lien = json(lire(LIEN), null), etat = lien ? 'attente' : '', vu = 0;
  var enCours = false, encore = false, minuterie = 0, applique = false;

  function base() { var b = json(lire(BASE), {}); return { rev: +b.rev || 0, h: objet(b.h) ? b.h : {} }; }
  function retenir(rev, d) {
    var h = {};
    Object.keys(d).forEach(function (k) { h[k] = empreinte(d[k]); });
    poser(BASE, JSON.stringify({ rev: rev, h: h }));
  }
  function enRetard() {
    var b = base().h, d = tout();
    return union(Object.keys(d), Object.keys(b)).some(function (k) { return (k in d ? empreinte(d[k]) : undefined) !== b[k]; });
  }
  function appel(methode, corps, rev) {
    var stop = new AbortController(), m = setTimeout(function () { stop.abort(); }, acces && acces.state === 'prompt' ? 60000 : DELAI);
    var o = { method: methode, signal: stop.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Authorization: 'Bearer ' + lien.jeton } };
    if (corps) {
      o.body = corps; o.headers['Content-Type'] = 'application/json'; o.headers['If-Match'] = String(rev);
      o.keepalive = corps.length < 20000;     // au-delà, le navigateur refuse l'envoi à la fermeture
    } else if (rev) o.headers['If-None-Match'] = String(rev);
    return fetch(lien.url + '/progression', o).finally(function () { clearTimeout(m); });
  }
  function appliquer(d) {
    var ici = tout(), change = false;
    applique = true;
    try {
      Object.keys(d).forEach(function (k) { if (ici[k] !== d[k]) { localStorage.setItem(k, d[k]); change = true; } });
      Object.keys(ici).forEach(function (k) { if (!(k in d)) { localStorage.removeItem(k); change = true; } });
    } finally { applique = false; }
    return change;
  }

  function tour(essais) {
    var b = base();
    return appel('GET', null, b.rev).then(function (r) {
      if (r.status === 401) throw 'refus';
      if (r.status === 304) return null;
      if (!r.ok) throw 'hors';
      return r.json();
    }).then(function (la) {
      var rev = la ? +la.rev || 0 : b.rev, donnees = la && objet(la.donnees) ? la.donnees : {}, change = false, sortie;
      if (la) {
        /* Serveur vide ou revenu en arrière (restauration) : ce qui manque là-bas n'a pas été
           effacé par un appareil. On oublie le dernier échange, tout se fusionne. */
        sortie = trois(tout(), donnees, rev < b.rev || !rev ? {} : b.h);
        change = appliquer(sortie);
        if (change) document.dispatchEvent(new Event('progression'));
        if (memes(sortie, donnees)) { retenir(rev, sortie); return; }
      } else {
        if (!enRetard()) return;
        sortie = tout();
      }
      return appel('PUT', JSON.stringify({ cybercours: 1, donnees: sortie }), rev).then(function (r) {
        if (r.status === 412 && essais > 0) return tour(essais - 1);      // un autre appareil est passé entre-temps
        if (r.status === 401) throw 'refus';
        if (!r.ok) throw 'hors';
        return r.json().then(function (x) { retenir(x.rev, sortie); });
      });
    });
  }
  function memes(a, b) {
    var ka = Object.keys(a);
    return ka.length === Object.keys(b).length && ka.every(function (k) { return a[k] === b[k]; });
  }
  function echanger() {
    clearTimeout(minuterie); minuterie = 0;
    if (!lien) return Promise.resolve();
    if (enCours) { encore = true; return Promise.resolve(); }
    enCours = true;
    return tour(4).then(function () { etat = 'ok'; vu = Date.now(); }, function (e) { etat = e === 'refus' ? 'refus' : acces && acces.state === 'denied' ? 'bloque' : 'hors'; })
      .then(function () {
        enCours = false; peindre();
        if (encore) { encore = false; return echanger(); }
      });
  }
  function bientot() { if (lien && !applique) { clearTimeout(minuterie); minuterie = setTimeout(echanger, ATTENTE); } }

  /* ---------- Affichage ---------- */
  var PHRASES = {
    attente: 'Synchronisation…',
    ok: 'Progression synchronisée',
    hors: 'Serveur injoignable : ta progression est gardée ici et partira toute seule',
    bloque: 'Ton navigateur bloque la synchronisation : autorise « Réseau local » dans les réglages de ce site',
    refus: 'Lien expiré : rouvre CyberCours depuis ton tableau de bord'
  };
  function peindre() {
    document.querySelectorAll('[data-synchro]').forEach(function (e) {
      e.hidden = !lien;
      if (e.getAttribute('data-synchro') === 'etat') { e.className = 'synchro ' + etat; if (e.textContent !== (PHRASES[etat] || '')) e.textContent = PHRASES[etat] || ''; }
    });
    document.querySelectorAll('[data-sans-synchro]').forEach(function (e) { e.hidden = !!lien; });
  }

  /* ---------- Lien de l'appareil ---------- */
  function relier() {
    var m = location.hash.match(/^#lier=([^~]+)~([\w-]{20,200})$/), u;
    if (!m) return;
    /* Le jeton ne reste ni dans la barre d'adresse ni dans l'historique. */
    history.replaceState(null, '', location.pathname + location.search);
    try { u = new URL(decodeURIComponent(m[1])); } catch (e) { return; }
    if (u.protocol !== 'https:' && u.hostname !== '127.0.0.1') return;
    var neuf = !lien || lien.url !== u.origin;
    if (neuf && !confirm('Relier cet appareil à ' + u.host + ' ?\n\nTa progression sera la même sur tous tes appareils reliés.')) return;
    if (neuf) try { localStorage.removeItem(BASE); } catch (e) { /* stockage bloqué */ }
    lien = { url: u.origin, jeton: m[2] };
    poser(LIEN, JSON.stringify(lien));
    etat = 'attente';
  }

  var ua = navigator.userAgent;
  window.Synchro = {
    suivie: suivie, fusionner: fusionner, peindre: peindre, echanger: echanger,
    appareil: /iPhone/.test(ua) ? 'l’iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'l’iPad'
      : /Android/.test(ua) ? 'le téléphone' : /Macintosh/.test(ua) ? 'le Mac' : 'le PC',
    delier: function () {
      lien = null; etat = '';
      try { localStorage.removeItem(LIEN); localStorage.removeItem(BASE); } catch (e) { /* stockage bloqué */ }
      peindre();
    }
  };

  relier();
  document.addEventListener('DOMContentLoaded', peindre);
  if (!lien && !window.Storage) return;
  /* Toute écriture de la progression, où qu'elle soit faite, déclenche un envoi peu après. */
  ['setItem', 'removeItem'].forEach(function (nom) {
    var origine = Storage.prototype[nom];
    Storage.prototype[nom] = function (k) {
      var r = origine.apply(this, arguments);
      if (this === window.localStorage && suivie(String(k))) bientot();
      return r;
    };
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden || minuterie) echanger();     // au retour : reprendre ; au départ : envoyer ce qui attend
  });
  window.addEventListener('online', echanger);
  /* Page rendue telle quelle par le bouton « retour » de Safari. */
  window.addEventListener('pageshow', function (e) { if (e.persisted) echanger(); });
  setInterval(function () { if (!document.hidden) echanger(); }, RYTHME);
  /* Chrome et Edge demandent une fois l'accès au réseau local, où se trouve le serveur :
     on laisse le temps de répondre, et on repart dès que c'est accordé. Safari ne demande rien. */
  function commencer() { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', echanger); else echanger(); }
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'local-network-access' }).then(function (p) { acces = p; p.onchange = echanger; }, function () { /* inconnu ici */ }).then(commencer);
  } else commencer();
})();
