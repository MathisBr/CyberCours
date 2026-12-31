/* ============================================================
   Révisions Majeure Cybersécurité S9 — moteur commun
   - barre du haut : pages du cours (lues dans catalogue.js), thème, impression
   - navigation par ONGLETS (un chapitre à la fois), construite
     automatiquement à partir des <h2> de la page
   - recherche plein texte sur TOUTES les sections, y compris inactives
   - QCM en vue dédiée : une question à la fois, ordre des questions ET
     des propositions totalement aléatoire, correction immédiate expliquée,
     répétition espacée (Memoire), rejeu des erreurs, test par chapitre
   ============================================================ */
(function () {
  'use strict';

  /* ================= Thème ================= */
  /* Le thème est posé avant l'affichage par assets/theme.js ; ici, seulement la bascule. */
  var KEY_THEME = 'majcyb.theme';

  window.toggleTheme = function () {
    var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', cur);
    localStorage.setItem(KEY_THEME, cur);
  };

  /* ================= Utilitaires ================= */
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html !== undefined) n.innerHTML = html;
    return n;
  }
  function shuffle(a) {                       // Fisher-Yates
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    var x = a.slice().sort(function (p, q) { return p - q; });
    var y = b.slice().sort(function (p, q) { return p - q; });
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }
  /* Icônes au trait, dessinées ici pour ne dépendre d'aucune police d'emoji. */
  var TRACES = {
    theme: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
    imprimer: '<path d="M7 9V4h10v5M7 17H4v-8h16v8h-3M7 14h10v6H7z"/>',
    chercher: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
    plan: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    fermer: '<path d="m6 6 12 12M18 6 6 18"/>',
    livre: '<path d="M12 6c-2-1.500-4.500-2-8-2v14c3.500 0 6 .5 8 2 2-1.500 4.500-2 8-2V4c-3.500 0-6 .5-8 2zM12 6v14"/>'
  };
  function ic(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + TRACES[n] + '</svg>'; }

  var LETTERS = 'ABCDEFGH';
  /* Identifiant de page = « dossier-du-cours/page » : deux cours peuvent avoir
     chacun leur fiche.html sans que leurs progressions se mélangent. */
  var PAGE = location.pathname.split('/').slice(-2).join('/').replace(/\.html$/, '') || 'page';

  /* ================= Onglets ================= */
  var SECTIONS = [];
  var current = -1;

  function buildSections() {
    var content = document.querySelector('.content');
    if (!content) return;
    var kids = Array.prototype.slice.call(content.children);
    var groups = [];
    var cur = { id: 'presentation', title: 'Présentation', nodes: [] };

    kids.forEach(function (n) {
      if (n.tagName === 'H2') {
        if (cur.nodes.length) groups.push(cur);
        cur = {
          id: n.id || ('sec' + groups.length),
          title: (n.textContent || '').replace(/\s+/g, ' ').trim(),
          nodes: [n]
        };
      } else cur.nodes.push(n);
    });
    if (cur.nodes.length) groups.push(cur);

    while (content.firstChild) content.removeChild(content.firstChild);

    groups.forEach(function (g, i) {
      var sec = el('section', 'section-content');
      sec.id = 'sec-' + g.id;
      g.nodes.forEach(function (n) { sec.appendChild(n); });

      var nav = el('div', 'sec-nav');
      nav.innerHTML =
        (i > 0 ? '<button class="prec" data-go="' + (i - 1) + '"><small>Précédent</small><b></b></button>' : '') +
        (i + 1 < groups.length ? '<button class="suiv" data-go="' + (i + 1) + '"><small>Suivant · ' + (i + 2) + ' / ' + groups.length + '</small><b></b></button>' : '');
      nav.querySelectorAll('button').forEach(function (b) {
        var t = parseInt(b.dataset.go, 10);
        b.querySelector('b').textContent = groups[t].title;
        b.onclick = function () { showSection(t); };
      });
      sec.appendChild(nav);

      content.appendChild(sec);
      g.el = sec;
      g.raw = sec.textContent.replace(/\s+/g, ' ');
      g.text = replier(g.raw);
    });
    SECTIONS = groups;
  }

  function buildMenu() {
    var nav = document.getElementById('toc');
    if (!nav) return;
    nav.innerHTML = '';
    SECTIONS.forEach(function (g, i) {
      var a = el('a', 'tab-link');
      a.href = '#' + g.el.id;
      a.dataset.idx = i;
      var no = g.title.match(/^(\d+)\.\s*(.*)$/);
      a.innerHTML = '<span class="no"></span><span class="t"></span>';
      a.querySelector('.no').textContent = no ? no[1] : '';
      a.querySelector('.t').textContent = (no ? no[2] : g.title).replace(/^★\s*/, '');
      a.onclick = function (e) { e.preventDefault(); showSection(i); };
      nav.appendChild(a);
      var sous = el('div', 'sous');
      nav.appendChild(sous);

      g.el.querySelectorAll('h3[id]').forEach(function (h) {
        var s = el('a', 'lvl3');
        s.href = '#' + h.id;
        s.textContent = (h.textContent || '').replace(/\s+/g, ' ').trim();
        s.onclick = function (e) { e.preventDefault(); showSection(i, h.id); };
        sous.appendChild(s);
      });
    });
  }

  /* Dernière page ouverte, lue par l'accueil pour proposer « Reprendre ».
     Le chemin est relatif à la racine du site : dossier/page.html#section. */
  function rememberLast(g) {
    try {
      localStorage.setItem('majcyb.last', JSON.stringify({
        href: PAGE + '.html#' + g.el.id,
        page: PAGE,
        doc: document.title,
        section: g.title,
        sur: window.Synchro ? Synchro.appareil : '',
        t: Date.now()
      }));
    } catch (e) { /* stockage indisponible : l'accueil n'affichera simplement pas de reprise */ }
  }

  /* progression de lecture */
  function visited() {
    try { return JSON.parse(localStorage.getItem('majcyb.seen.' + PAGE)) || []; }
    catch (e) { return []; }
  }
  function markVisited(id) {
    var v = visited();
    if (v.indexOf(id) === -1) { v.push(id); localStorage.setItem('majcyb.seen.' + PAGE, JSON.stringify(v)); }
    paintProgress();
  }
  function paintProgress() {
    var bar = document.getElementById('read-bar');
    var lab = document.getElementById('read-lab');
    if (!bar || !SECTIONS.length) return;
    var n = visited().length;
    bar.style.width = Math.round(n / SECTIONS.length * 100) + '%';
    if (lab) lab.textContent = n + ' / ' + SECTIONS.length + ' chapitres vus';
    document.querySelectorAll('#toc a.tab-link').forEach(function (a) {
      var g = SECTIONS[parseInt(a.dataset.idx, 10)];
      a.classList.toggle('seen', g && visited().indexOf(g.el.id) !== -1);
    });
  }

  function showSection(i, anchorId) {
    if (i < 0 || i >= SECTIONS.length) return;
    current = i;
    SECTIONS.forEach(function (g, k) { g.el.classList.toggle('active', k === i); });
    document.querySelectorAll('#toc a').forEach(function (a) { a.classList.remove('active'); });
    var link = document.querySelector('#toc a.tab-link[data-idx="' + i + '"]');
    document.querySelectorAll('#toc a[aria-current]').forEach(function (a) { a.removeAttribute('aria-current'); });
    document.querySelectorAll('#toc .sous').forEach(function (d, k) { d.classList.toggle('ouvert', k === i); });
    if (link) {
      link.classList.add('active');
      link.setAttribute('aria-current', 'true');
      var plan = document.querySelector('.sidebar');
      if (plan && plan.offsetParent) {
        var y = link.offsetTop - plan.scrollTop;
        if (y < 60 || y > plan.clientHeight - 160) plan.scrollTop = link.offsetTop - 90;
      }
    }
    marquerNav();
    document.body.classList.toggle('qcm-joue', !!SECTIONS[i].el.querySelector('#qcm-run:not(.hidden)'));

    document.body.classList.remove('toc-open');
    var bq = document.getElementById('back-qcm');
    if (bq && SECTIONS[i].el.querySelector('#qcm')) bq.remove();
    markVisited(SECTIONS[i].el.id);
    localStorage.setItem('majcyb.tab.' + PAGE, SECTIONS[i].el.id);
    rememberLast(SECTIONS[i]);

    if (history.replaceState) history.replaceState(null, '', '#' + (anchorId || SECTIONS[i].el.id));

    revealAllSteps(SECTIONS[i].el);
    /* Un tableau plus large que l'écran doit pouvoir défiler au clavier. */
    SECTIONS[i].el.querySelectorAll('.tw, pre').forEach(function (t) { if (t.scrollWidth > t.clientWidth) t.tabIndex = 0; });
    watchViz(SECTIONS[i].el);
    setupCards(SECTIONS[i].el);
    setupPicks(SECTIONS[i].el);
    setupMaps(SECTIONS[i].el);
    setupRecite(SECTIONS[i].el);

    if (anchorId) {
      var t = document.getElementById(anchorId);
      /* Le titre du chapitre lui-même : on reste en haut de page, rien ne passe sous la barre. */
      if (t && t.tagName !== 'H2' && t.id !== 'qcm') { t.scrollIntoView({ block: 'start' }); return; }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  window.showSection = showSection;

  function openFromHash() {
    var h = (location.hash || '').replace('#', '');
    if (h) {
      for (var i = 0; i < SECTIONS.length; i++) {
        if (SECTIONS[i].el.id === h) { showSection(i); return; }
        if (SECTIONS[i].el.querySelector('#' + (window.CSS && CSS.escape ? CSS.escape(h) : h))) { showSection(i, h); return; }
      }
    }
    var last = localStorage.getItem('majcyb.tab.' + PAGE);
    if (last) {
      for (var k = 0; k < SECTIONS.length; k++) if (SECTIONS[k].el.id === last) { showSection(k); return; }
    }
    showSection(0);
  }

  /* ================= Recherche (toutes sections) ================= */
  /* Recherche insensible à la casse ET aux accents (« securite » trouve « sécurité »).
     Le repli se fait caractère par caractère : la chaîne repliée garde la même
     longueur que l'originale, ce qui permet de surligner aux bonnes positions. */
  var REPLI = {};
  function replierCar(c) {
    if (REPLI[c] === undefined) {
      var f = c.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      REPLI[c] = f.length === 1 ? f : c.toLowerCase();
    }
    return REPLI[c];
  }
  function replier(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) out += replierCar(s[i]);
    return out;
  }
  window.replier = replier;

  function clearMarks() {
    document.querySelectorAll('.content mark').forEach(function (m) {
      var p = m.parentNode;
      p.replaceChild(document.createTextNode(m.textContent), m);
      p.normalize();
    });
  }

  /* Surligne toutes les occurrences de tous les termes ; renvoie les <mark> dans l'ordre. */
  function highlight(root, termes) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) {
      if (n.parentNode && /SCRIPT|STYLE|MARK/.test(n.parentNode.tagName)) continue;
      nodes.push(n);
    }
    var marks = [];
    nodes.forEach(function (t) {
      var s = t.nodeValue, f = replier(s), hits = [];
      termes.forEach(function (q) {
        var p = 0;
        while ((p = f.indexOf(q, p)) !== -1) { hits.push([p, p + q.length]); p += q.length; }
      });
      if (!hits.length) return;
      hits.sort(function (a, b) { return a[0] - b[0]; });
      var frag = document.createDocumentFragment(), idx = 0;
      hits.forEach(function (h) {
        if (h[0] < idx) return;                          // chevauchement : on garde le premier
        if (h[0] > idx) frag.appendChild(document.createTextNode(s.slice(idx, h[0])));
        var m = el('mark'); m.textContent = s.slice(h[0], h[1]);
        frag.appendChild(m); marks.push(m);
        idx = h[1];
      });
      if (idx < s.length) frag.appendChild(document.createTextNode(s.slice(idx)));
      t.parentNode.replaceChild(frag, t);
    });
    return marks;
  }

  /* Barre « précédent / suivant » entre les occurrences surlignées (F3, Maj+F3). */
  var FIND = { marks: [], i: 0 };
  function findBar(marks) {
    var bar = document.getElementById('find-bar');
    if (!bar) {
      bar = el('div', 'find-bar');
      bar.id = 'find-bar';
      bar.innerHTML = '<button class="btn" data-f="-1" title="Précédente (Maj+F3)">◀</button>' +
        '<span id="find-pos"></span>' +
        '<button class="btn" data-f="1" title="Suivante (F3)">▶</button>' +
        '<button class="btn ghost" data-f="0" title="Fermer (Échap)">✕</button>';
      bar.onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var d = parseInt(b.getAttribute('data-f'), 10);
        if (d) findGo(FIND.i + d); else findClose();
      };
      document.body.appendChild(bar);
    }
    FIND.marks = marks;
    bar.classList.toggle('hidden', !marks.length);
    findGo(0);
  }
  function findGo(i) {
    var m = FIND.marks;
    if (!m.length) return;
    FIND.i = (i + m.length) % m.length;
    m.forEach(function (x, k) { x.classList.toggle('cur', k === FIND.i); });
    m[FIND.i].scrollIntoView({ block: 'center' });
    document.getElementById('find-pos').textContent = (FIND.i + 1) + ' / ' + m.length;
  }
  function findClose() {
    clearMarks();
    FIND.marks = [];
    var bar = document.getElementById('find-bar');
    if (bar) bar.classList.add('hidden');
  }

  function setupSearch() {
    var input = document.getElementById('search');
    if (!input) return;
    var panel = el('div', 'search-panel hidden');
    panel.id = 'search-panel';
    document.body.appendChild(panel);

    function close() { panel.classList.add('hidden'); }
    function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

    function run() {
      /* Tous les mots doivent figurer dans le chapitre, dans n'importe quel ordre. */
      var termes = replier(input.value.trim()).split(/\s+/).filter(function (t) { return t.length >= 2; });
      if (!termes.length) { close(); return; }
      var hits = [];
      SECTIONS.forEach(function (g, i) {
        var n = 0;
        for (var k = 0; k < termes.length; k++) {
          var c = g.text.split(termes[k]).length - 1;
          if (!c) return;
          n += c;
        }
        var pos = g.text.indexOf(termes[0]);
        hits.push({ i: i, n: n, extrait: g.raw.slice(Math.max(0, pos - 45), pos + 75) });
      });
      if (!hits.length) {
        panel.innerHTML = '<div class="search-empty">Aucun chapitre ne contient « ' + esc(input.value.trim()) + ' »</div>';
        panel.classList.remove('hidden');
        return;
      }
      hits.sort(function (a, b) { return b.n - a.n; });
      panel.innerHTML = '<div class="search-head">' + hits.reduce(function (s, h) { return s + h.n; }, 0) +
        ' occurrence(s) dans ' + hits.length + ' chapitre(s)' +
        (termes.length > 1 ? ' — tous les mots, dans n\'importe quel ordre' : '') + '</div>';
      hits.forEach(function (h) {
        var r = el('button', 'search-hit');
        r.innerHTML = '<b>' + esc(SECTIONS[h.i].title) + '</b> <span class="badge">' + h.n + '</span>' +
          '<div class="search-x">…' + esc(h.extrait) + '…</div>';
        r.onclick = function () {
          clearMarks();
          showSection(h.i);
          findBar(highlight(SECTIONS[h.i].el, termes));
          close(); document.body.classList.remove('cherche');
        };
        panel.appendChild(r);
      });
      panel.classList.remove('hidden');
    }

    var t;
    input.addEventListener('input', function () { clearTimeout(t); t = setTimeout(run, 160); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { var f = panel.querySelector('.search-hit'); if (f) f.click(); }
    });
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); document.body.classList.add('cherche'); input.focus(); input.select(); }
      if (e.key === 'F3' && FIND.marks.length) { e.preventDefault(); findGo(FIND.i + (e.shiftKey ? -1 : 1)); }
      if (e.key === 'Escape') { close(); input.blur(); findClose(); document.body.classList.remove('cherche'); }
    });
    document.addEventListener('click', function (e) {
      if (panel.contains(e.target) || e.target === input || e.target.closest('.search-toggle')) return;
      close(); document.body.classList.remove('cherche');
    });
  }

  /* ================= Animations pédagogiques ================= */
  /* Révèle les .step d'un conteneur une à une. La version statique reste
     intégralement lisible : on ne masque rien de façon définitive, et
     prefers-reduced-motion affiche tout d'emblée (voir core.css). */
  var timers = {};
  window.playSteps = function (id) {
    var box = document.getElementById(id);
    if (!box) return;
    var steps = box.querySelectorAll('.step');
    (timers[id] || []).forEach(clearTimeout);
    timers[id] = [];
    steps.forEach(function (s) { s.classList.remove('visible'); });
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    steps.forEach(function (s, i) {
      if (reduce) { s.classList.add('visible'); return; }
      timers[id].push(setTimeout(function () { s.classList.add('visible'); }, 350 + i * 900));
    });
  };
  window.resetSteps = function (id) {
    var box = document.getElementById(id);
    if (!box) return;
    (timers[id] || []).forEach(clearTimeout);
    timers[id] = [];
    box.querySelectorAll('.step').forEach(function (s) { s.classList.add('visible'); });
  };
  /* À l'ouverture d'un onglet, toutes les étapes sont visibles : l'animation
     est un plus, jamais un prérequis pour lire le contenu. */
  function revealAllSteps(scope) {
    (scope || document).querySelectorAll('.step').forEach(function (s) { s.classList.add('visible'); });
  }

  /* Schémas animés (.viz de viz.css) : on pose .seen quand le schéma entre
     dans le viewport. Sans IntersectionObserver — ou si l'utilisateur a
     demandé moins d'animations — tout est affiché immédiatement, le contenu
     restant lisible en toutes circonstances. */
  var vizObs = null;
  if (window.IntersectionObserver && document.querySelector('.viz')) {
    /* On ne masque les schémas que si on est effectivement capable de les
       révéler : le marqueur porte l'état initial en CSS (html.viz-anim). */
    document.documentElement.classList.add('viz-anim');
  }
  if (window.IntersectionObserver) {
    vizObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('seen'); vizObs.unobserve(e.target); }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  }
  function watchViz(scope) {
    var list = (scope || document).querySelectorAll('.viz:not(.seen)');
    if (!vizObs) { list.forEach(function (v) { v.classList.add('seen'); }); return; }
    list.forEach(function (v) { vizObs.observe(v); });
    /* Filet de sécurité : si l'observateur n'a rien déclenché au bout de
       2,5 s (viewport de hauteur nulle, impression, contexte exotique…),
       on affiche tout. Un schéma ne doit JAMAIS rester invisible. */
    setTimeout(function () {
      list.forEach(function (v) {
        if (!v.classList.contains('seen')) { v.classList.add('seen'); if (vizObs) vizObs.unobserve(v); }
      });
    }, 2500);
  }
  window.watchViz = watchViz;

  /* ================= Cartes de concepts interactives =================
     Délégation : un clic sur .vz-c bascule son détail. Le repli initial est
     posé ici et non dans le HTML, pour que le contenu reste intégralement
     lisible si ce script ne tourne pas. */
  /* Sélecteur à jauges (.pick) : chaque bouton porte data-m="v1,v2,…" (largeurs des
     jauges en %) et correspond, dans l'ordre, à un .pick-out. Sans JS, tous les
     textes restent visibles ; avec, seul celui de l'option choisie s'affiche. */
  function choosePick(box, k) {
    var btns = box.querySelectorAll('.pick-btns button');
    var outs = box.querySelectorAll('.pick-out');
    var bars = box.querySelectorAll('.meter .bar i');
    var vals = (btns[k].getAttribute('data-m') || '').split(',');
    btns.forEach(function (b, i) { b.setAttribute('aria-pressed', i === k ? 'true' : 'false'); });
    outs.forEach(function (o, i) { o.classList.toggle('hidden', i !== k); });
    bars.forEach(function (b, i) { b.style.width = (parseFloat(vals[i]) || 0) + '%'; });
  }
  function setupPicks(scope) {
    (scope || document).querySelectorAll('.pick:not([data-ready])').forEach(function (box) {
      box.setAttribute('data-ready', '1');
      choosePick(box, 0);
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.pick-btns button');
    if (!b) return;
    var box = b.closest('.pick');
    choosePick(box, Array.prototype.indexOf.call(box.querySelectorAll('.pick-btns button'), b));
  });

  function setupCards(scope) {
    var cards = (scope || document).querySelectorAll('.vz-c:not([data-open])');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      c.setAttribute('data-open', '0');
      if (!c.getAttribute('type')) c.setAttribute('type', 'button');
      c.setAttribute('aria-expanded', 'false');
      if (!c.querySelector('.hint')) {
        var h = document.createElement('span');
        h.className = 'hint';
        h.textContent = c.getAttribute('data-hint') || 'En savoir plus';
        c.appendChild(h);
      }
    }
    var bars = (scope || document).querySelectorAll('.vz-bar:not([data-ready])');
    for (var j = 0; j < bars.length; j++) { bars[j].setAttribute('data-ready', '1'); }
    refreshCardCounts(scope);
  }
  function cardsOf(el) {
    var viz = el.closest ? el.closest('.viz') : null;
    return (viz || document).querySelectorAll('.vz-c');
  }
  function refreshCardCounts(scope) {
    var vizs = (scope || document).querySelectorAll('.viz');
    for (var i = 0; i < vizs.length; i++) {
      var cnt = vizs[i].querySelector('.vz-bar .cnt');
      if (!cnt) continue;
      var all = vizs[i].querySelectorAll('.vz-c');
      var open = vizs[i].querySelectorAll('.vz-c[data-open="1"]');
      cnt.textContent = open.length + ' / ' + all.length + ' ouvertes';
    }
  }
  function toggleCard(c, force) {
    var open = force === undefined ? c.getAttribute('data-open') !== '1' : force;
    c.setAttribute('data-open', open ? '1' : '0');
    c.setAttribute('aria-expanded', open ? 'true' : 'false');
    var h = c.querySelector('.hint');
    if (h) h.textContent = open ? 'Replier' : (c.getAttribute('data-hint') || 'En savoir plus');
  }
  document.addEventListener('click', function (e) {
    var all = e.target.closest && e.target.closest('.vz-bar [data-cards]');
    if (all) {
      var want = all.getAttribute('data-cards') === 'open';
      var list = cardsOf(all);
      for (var i = 0; i < list.length; i++) toggleCard(list[i], want);
      refreshCardCounts();
      return;
    }
    var c = e.target.closest && e.target.closest('.vz-c');
    if (!c) return;
    toggleCard(c);
    refreshCardCounts();
  });
  window.setupCards = setupCards;

  /* ================= Schéma interactif (.vz-map) =================
     Modes : explore (clic sur brique), steps (construction pas à pas),
     quiz (schéma muet). Sans JS, .vzm-data reste lisible tel quel. */
  function setupMaps(scope) {
    (scope || document).querySelectorAll('.vz-map:not([data-ready])').forEach(function (box) {
      box.setAttribute('data-ready', '1');
      var svg = box.querySelector('svg');
      var dataBox = box.querySelector('.vzm-data');
      if (!svg || !dataBox) return;

      var articles = Array.prototype.slice.call(dataBox.querySelectorAll('article[data-node]'));
      svg.setAttribute('role', 'group');   // il contient des briques cliquables : ce n'est plus une simple image
      var nodes = Array.prototype.slice.call(svg.querySelectorAll('.vz-node[data-node]'));
      var flows = Array.prototype.slice.call(svg.querySelectorAll('.vz-flow'));
      var flbls = Array.prototype.slice.call(svg.querySelectorAll('.vz-flbl'));
      var steps = Array.prototype.slice.call(dataBox.querySelectorAll('.vzm-steps li[data-step-info]'));
      var infoById = {};
      articles.forEach(function (a, idx) {
        infoById[a.getAttribute('data-node')] = {
          id: a.getAttribute('data-node'),
          title: a.getAttribute('data-title') || a.getAttribute('data-node'),
          tag: a.getAttribute('data-tag') || '',
          step: parseInt(a.getAttribute('data-step') || '1', 10),
          quiz: a.getAttribute('data-quiz') || '',
          html: a.innerHTML,
          idx: idx
        };
      });

      var bar = el('div', 'vzm-bar');
      bar.innerHTML =
        '<div class="vzm-seg" role="group">' +
          '<button type="button" data-mode="explore" class="active">Explorer</button>' +
          '<button type="button" data-mode="steps">Pas à pas</button>' +
          '<button type="button" data-mode="quiz">Quiz schéma muet</button>' +
        '</div>' +
        '<button type="button" class="btn vzm-blind" aria-pressed="false">Masquer les textes</button>' +
        '<span class="vzm-stat"></span>';
      var panel = el('div', 'vzm-panel');
      box.insertBefore(bar, svg.closest('.vz-defile') || svg);
      box.insertBefore(panel, dataBox);

      var mode = 'explore', activeId = null, stepCur = 1, autoTimer = null;
      var quizQueue = [], quizIdx = 0, quizScore = 0, quizSolved = false;
      var stat = bar.querySelector('.vzm-stat');
      var blindBtn = bar.querySelector('.vzm-blind');

      function stopAuto() { if (autoTimer) { clearInterval(autoTimer); autoTimer = null; } }

      function clearHighlights() {
        svg.classList.remove('has-active');
        nodes.forEach(function (n) { n.classList.remove('is-active', 'is-dim', 'is-found', 'is-wrong'); });
        flows.forEach(function (f) { f.classList.remove('is-hl', 'is-dim'); });
        flbls.forEach(function (l) { l.classList.remove('is-hl', 'is-dim'); });
      }

      function selectNode(id) {
        activeId = id;
        clearHighlights();
        if (!id || !infoById[id]) {
          stat.textContent = articles.length + ' briques cliquables';
          panel.innerHTML =
            '<div class="vzm-phead"><h4>Clique sur une brique du schéma</h4></div>' +
            '<div class="vzm-pbody"><p>Chaque boîte te donne le discours exact attendu à l\'examen : <b>ce que c\'est</b>, <b>pourquoi elle est là</b>, et le <b>piège à éviter</b>. Active « Masquer les textes » pour t\'entraîner de mémoire.</p></div>';
          return;
        }
        var d = infoById[id];
        svg.classList.add('has-active');
        nodes.forEach(function (n) { if (n.getAttribute('data-node') === id) n.classList.add('is-active'); });
        flows.forEach(function (f) {
          var from = f.getAttribute('data-from'), to = f.getAttribute('data-to');
          if (from === id || to === id) f.classList.add('is-hl');
        });
        flbls.forEach(function (l) {
          var from = l.getAttribute('data-from'), to = l.getAttribute('data-to');
          if (from === id || to === id) l.classList.add('is-hl');
        });
        stat.textContent = (d.idx + 1) + ' / ' + articles.length;
        panel.innerHTML =
          '<div class="vzm-phead"><h4>' + d.title + '</h4>' + (d.tag ? '<span class="vzm-tag">' + d.tag + '</span>' : '') + '</div>' +
          '<div class="vzm-pbody">' + d.html + '</div>' +
          '<div class="vzm-pfoot">' +
            '<button type="button" class="btn" data-nav="-1">Précédente</button>' +
            '<button type="button" class="btn" data-nav="1">Suivante</button>' +
            '<button type="button" class="btn ghost" data-nav="0">Tout afficher</button>' +
          '</div>';
      }

      function renderStep() {
        clearHighlights();
        nodes.forEach(function (n) {
          var st = parseInt(n.getAttribute('data-step') || '1', 10);
          if (st > stepCur) n.classList.add('is-dim');
          else if (st === stepCur) n.classList.add('is-active');
        });
        flows.forEach(function (f) {
          var st = parseInt(f.getAttribute('data-step') || '1', 10);
          if (st > stepCur) f.classList.add('is-dim');
          else if (st === stepCur) f.classList.add('is-hl');
        });
        flbls.forEach(function (l) {
          var st = parseInt(l.getAttribute('data-step') || '1', 10);
          if (st > stepCur) l.classList.add('is-dim');
          else if (st === stepCur) l.classList.add('is-hl');
        });
        var sEl = steps[stepCur - 1];
        stat.textContent = 'Étape ' + stepCur + ' / ' + steps.length;
        panel.innerHTML =
          '<div class="vzm-phead"><h4>Construction du schéma — Étape ' + stepCur + ' / ' + steps.length + '</h4></div>' +
          '<div class="vzm-pbody">' + (sEl ? sEl.innerHTML : '') + '</div>' +
          '<div class="vzm-pfoot">' +
            '<button type="button" class="btn" data-step-go="-1"' + (stepCur <= 1 ? ' disabled' : '') + '>Précédente</button>' +
            '<button type="button" class="btn primary" data-step-go="1"' + (stepCur >= steps.length ? ' disabled' : '') + '>Suivante</button>' +
            '<button type="button" class="btn" data-auto="1">' + (autoTimer ? 'Pause' : 'Lecture auto') + '</button>' +
          '</div>';
      }

      function startQuiz() {
        quizQueue = shuffle(articles.filter(function (a) { return a.getAttribute('data-quiz'); }).map(function (a) { return a.getAttribute('data-node'); }));
        quizIdx = 0; quizScore = 0; quizSolved = false;
        clearHighlights();
        renderQuiz();
      }

      function renderQuiz() {
        if (quizIdx >= quizQueue.length) {
          stat.textContent = 'Score : ' + quizScore + ' / ' + quizQueue.length;
          panel.innerHTML =
            '<div class="vzm-phead"><h4>Quiz terminé : ' + quizScore + ' / ' + quizQueue.length + '</h4></div>' +
            '<div class="vzm-pbody"><p>' + (quizScore === quizQueue.length ? 'Sans faute ! Tu maîtrises chaque brique du schéma.' : 'Quelques hésitations : recommence ou repasse en mode Explorer sur les briques manquées.') + '</p></div>' +
            '<div class="vzm-pfoot"><button type="button" class="btn primary" data-quiz-replay="1">Rejouer le quiz</button></div>';
          return;
        }
        quizSolved = false;
        var target = infoById[quizQueue[quizIdx]];
        stat.textContent = 'Question ' + (quizIdx + 1) + ' / ' + quizQueue.length + ' · Score ' + quizScore;
        panel.innerHTML =
          '<div class="vzm-phead"><h4>Retrouve la brique sur le schéma muet</h4><span class="vzm-tag">Question ' + (quizIdx + 1) + ' / ' + quizQueue.length + '</span></div>' +
          '<div class="vzm-qprompt">' + target.quiz + '</div>' +
          '<div class="vzm-qfb" id="vzm-qfb-' + box.getAttribute('data-map') + '">Clique directement sur la brique correspondante dans le schéma ci-dessus.</div>';
      }

      function setMode(nextMode) {
        stopAuto();
        mode = nextMode;
        bar.querySelectorAll('[data-mode]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-mode') === mode); });
        svg.classList.toggle('is-quiz', mode === 'quiz');
        blindBtn.classList.toggle('hidden', mode === 'quiz');
        if (mode === 'explore') selectNode(null);
        else if (mode === 'steps') { stepCur = 1; renderStep(); }
        else if (mode === 'quiz') startQuiz();
      }

      nodes.forEach(function (n) {
        n.setAttribute('tabindex', '0');
        n.setAttribute('role', 'button');
        function activate(e) {
          e.stopPropagation();
          var id = n.getAttribute('data-node');
          if (mode === 'explore') selectNode(activeId === id ? null : id);
          else if (mode === 'steps') {
            var d = infoById[id];
            if (d) {
              panel.innerHTML =
                '<div class="vzm-phead"><h4>' + d.title + '</h4>' + (d.tag ? '<span class="vzm-tag">' + d.tag + '</span>' : '') + '</div>' +
                '<div class="vzm-pbody">' + d.html + '</div>' +
                '<div class="vzm-pfoot"><button type="button" class="btn" data-step-go="0">Revenir à l\'étape ' + stepCur + '</button></div>';
            }
          } else if (mode === 'quiz') {
            if (quizSolved || quizIdx >= quizQueue.length) return;
            var expected = quizQueue[quizIdx];
            var fb = panel.querySelector('.vzm-qfb');
            if (id === expected) {
              quizSolved = true;
              quizScore++;
              n.classList.add('is-found');
              stat.textContent = 'Question ' + (quizIdx + 1) + ' / ' + quizQueue.length + ' · Score ' + quizScore;
              if (fb) { fb.className = 'vzm-qfb ok'; fb.innerHTML = 'Exact : <b>' + infoById[id].title + '</b>.'; }
              var foot = el('div', 'vzm-pfoot');
              foot.innerHTML = '<button type="button" class="btn primary" data-quiz-next="1">' + (quizIdx + 1 < quizQueue.length ? 'Question suivante ▶' : 'Voir le résultat') + '</button>';
              panel.appendChild(foot);
            } else {
              n.classList.remove('is-wrong');
              void n.offsetWidth;
              n.classList.add('is-wrong');
              if (fb) { fb.className = 'vzm-qfb bad'; fb.innerHTML = 'Tu as cliqué sur <b>' + (infoById[id] ? infoById[id].title : id) + '</b>. Réessaie !'; }
            }
          }
        }
        n.addEventListener('click', activate);
        n.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(e); } });
      });

      svg.addEventListener('click', function (e) {
        if (mode === 'explore' && !e.target.closest('.vz-node')) selectNode(null);
      });

      bar.addEventListener('click', function (e) {
        var mb = e.target.closest('[data-mode]');
        if (mb) { setMode(mb.getAttribute('data-mode')); return; }
        if (e.target.closest('.vzm-blind')) {
          var on = svg.classList.toggle('is-blind');
          blindBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
          blindBtn.textContent = on ? 'Afficher les textes' : 'Masquer les textes';
        }
      });

      panel.addEventListener('click', function (e) {
        var nb = e.target.closest('[data-nav]');
        if (nb) {
          var dir = parseInt(nb.getAttribute('data-nav'), 10);
          if (dir === 0) selectNode(null);
          else {
            var cur = activeId && infoById[activeId] ? infoById[activeId].idx : 0;
            var nxt = (cur + dir + articles.length) % articles.length;
            selectNode(articles[nxt].getAttribute('data-node'));
          }
          return;
        }
        var sb = e.target.closest('[data-step-go]');
        if (sb) {
          stopAuto();
          stepCur = Math.max(1, Math.min(steps.length, stepCur + parseInt(sb.getAttribute('data-step-go'), 10)));
          renderStep();
          return;
        }
        if (e.target.closest('[data-auto]')) {
          if (autoTimer) { stopAuto(); renderStep(); }
          else {
            if (stepCur >= steps.length) stepCur = 1;
            renderStep();
            autoTimer = setInterval(function () {
              if (stepCur >= steps.length) { stopAuto(); renderStep(); return; }
              stepCur++;
              renderStep();
            }, 2800);
          }
          return;
        }
        if (e.target.closest('[data-quiz-next]')) { quizIdx++; renderQuiz(); return; }
        if (e.target.closest('[data-quiz-replay]')) { startQuiz(); }
      });

      setMode('explore');
    });
  }
  window.setupMaps = setupMaps;

  /* ================= Mode récitation de tableaux (.vz-recite) ================= */
  function setupRecite(scope) {
    (scope || document).querySelectorAll('.vz-recite:not([data-ready])').forEach(function (box) {
      box.setAttribute('data-ready', '1');
      var rows = Array.prototype.slice.call(box.querySelectorAll('tbody tr'));
      if (!rows.length) return;
      var bar = el('div', 'vzr-bar');
      bar.innerHTML =
        '<button type="button" class="btn primary" data-recite-toggle="1">Masquer les définitions (mode récitation)</button>' +
        '<button type="button" class="btn hidden" data-recite-all="1">Tout révéler</button>' +
        '<button type="button" class="btn hidden" data-recite-all="0">Tout masquer</button>' +
        '<span class="vzr-cnt"></span>';
      box.insertBefore(bar, box.firstChild);

      var btnToggle = bar.querySelector('[data-recite-toggle]');
      var btnShow = bar.querySelector('[data-recite-all="1"]');
      var btnHide = bar.querySelector('[data-recite-all="0"]');
      var cnt = bar.querySelector('.vzr-cnt');

      function refresh() {
        var on = box.classList.contains('is-reciting');
        var rev = box.querySelectorAll('tbody tr.is-rev').length;
        cnt.textContent = on ? (rev + ' / ' + rows.length + ' révélés · cliquer sur une ligne') : (rows.length + ' sigles');
        btnToggle.textContent = on ? 'Quitter le mode récitation' : 'Masquer les définitions (mode récitation)';
        btnToggle.classList.toggle('primary', !on);
        btnShow.classList.toggle('hidden', !on);
        btnHide.classList.toggle('hidden', !on);
      }

      rows.forEach(function (tr) {
        tr.setAttribute('tabindex', '0');
        function flip() {
          if (!box.classList.contains('is-reciting')) return;
          tr.classList.toggle('is-rev');
          refresh();
        }
        tr.addEventListener('click', flip);
        tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
      });

      bar.addEventListener('click', function (e) {
        if (e.target.closest('[data-recite-toggle]')) {
          var next = !box.classList.contains('is-reciting');
          box.classList.toggle('is-reciting', next);
          if (!next) rows.forEach(function (r) { r.classList.remove('is-rev'); });
          refresh();
        } else if (e.target.closest('[data-recite-all="1"]')) {
          rows.forEach(function (r) { r.classList.add('is-rev'); });
          refresh();
        } else if (e.target.closest('[data-recite-all="0"]')) {
          rows.forEach(function (r) { r.classList.remove('is-rev'); });
          refresh();
        }
      });
      refresh();
    });
  }
  window.setupRecite = setupRecite;

  /* ================= Retour en haut ================= */
  function setupTop() {
    var b = document.getElementById('top');
    if (!b) return;
    b.onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); };
    window.addEventListener('scroll', function () { b.classList.toggle('show', window.scrollY > 700); });
  }

  /* ============================================================
     MÉMOIRE — quand revoir quoi (répétition espacée)
     Partagée par le QCM des fiches, la séance du jour (seance.js) et l'accueil.
     Historique par QCM dans localStorage (clé majcyb.<clé>) :
       a, c        premières réponses données / justes
       wrong, seen identifiants à revoir / déjà vus
       res         { id: { b: palier 1-5, t: date, o: 1 si dernière réponse juste,
                           h: 1 si donnée en hésitant, r: 1 si erreur reprise dans la série } }
     Règles :
       - faux : palier 1 ; la question revient dans la série, puis le lendemain ;
       - juste en hésitant : palier 1, revient le lendemain ;
       - juste du premier coup : palier 2 ; ensuite un palier de plus à chaque réussite,
         mais SEULEMENT si la question était due : répéter dans l'heure ne fait pas monter ;
       - une date de partiel resserre les délais pour que tout repasse avant.
     ============================================================ */
  var DELAIS = [0, 1, 3, 7, 16, 35];          // jours avant de revoir, par palier
  var ECART_MIN = 8 * 3600000;                // en deçà, une réussite ne prouve pas la mémoire
  function lireJSON(cle, defaut) {
    try { var v = JSON.parse(localStorage.getItem(cle)); return v === null ? defaut : v; } catch (e) { return defaut; }
  }
  function ecrireJSON(cle, v) {
    try { localStorage.setItem(cle, JSON.stringify(v)); return true; } catch (e) { return false; }
  }
  function minuit(t, plus) { var d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + (plus || 0)); return d.getTime(); }
  function joursEntre(a, b) { return Math.round((minuit(b) - minuit(a)) / 86400000); }
  function pl(n, mot, pluriel) { return n + ' ' + (n > 1 ? (pluriel || mot + 's') : mot); }

  var Memoire = window.Memoire = {
    lire: function (cle) {
      var h = lireJSON('majcyb.' + cle, {});
      if (!h || typeof h !== 'object') h = {};
      if (typeof h.a !== 'number') h.a = 0;
      if (typeof h.c !== 'number') h.c = 0;
      if (!Array.isArray(h.wrong)) h.wrong = [];
      if (!Array.isArray(h.seen)) h.seen = [];
      if (!h.res || typeof h.res !== 'object') h.res = {};
      return h;
    },
    ecrire: function (cle, h) { return ecrireJSON('majcyb.' + cle, h); },
    /* État d'une question, ou reconstitution à partir des anciennes listes. */
    etat: function (h, id) {
      if (h.res[id]) return h.res[id];
      if (h.wrong.indexOf(id) !== -1) return { b: 1, t: 0, o: 0 };
      if (h.seen.indexOf(id) !== -1) return { b: 2, t: 0, o: 1 };
      return null;
    },
    /* « Sue » : juste, sans hésiter. */
    sue: function (s) { return !!s && !!s.o && !s.h && (s.b || 1) >= 2; },
    partiel: function (cle) {
      var d = lireJSON('majcyb.partiels', {})[cle];
      return /^\d{4}-\d\d-\d\d$/.test(d || '') ? d : '';
    },
    fixerPartiel: function (cle, date) {
      var p = lireJSON('majcyb.partiels', {});
      if (date) p[cle] = date; else delete p[cle];
      ecrireJSON('majcyb.partiels', p);
    },
    /* Jours avant le partiel : 0 le jour même, négatif s'il est passé, null sans date. */
    joursAvant: function (cle, t) {
      var d = Memoire.partiel(cle);
      return d ? joursEntre(t === undefined ? Date.now() : t, new Date(d + 'T12:00:00').getTime()) : null;
    },
    /* Date à partir de laquelle la question est à revoir. */
    echeance: function (s, cle) {
      if (!s.o && !s.r) return 0;
      var n = DELAIS[Math.min(s.b || 1, 5)], reste = Memoire.joursAvant(cle, s.t || 0);
      if (s.t && reste !== null && reste > 0) n = Math.min(n, Math.max(1, Math.round(reste * 0.3)));
      return minuit(s.t || 0, n);
    },
    /* verdict : 'su' | 'doute' | 'faux' | 'reprise' (réussie après une erreur dans la même série) */
    noter: function (cle, id, verdict) {
      var h = Memoire.lire(cle), s = Memoire.etat(h, id), now = Date.now(), n;
      if (verdict === 'reprise') {
        if (s && !s.o) { h.res[id] = { b: 1, t: now, o: 0, r: 1 }; Memoire.ecrire(cle, h); }
        return h.res[id];
      }
      var ok = verdict !== 'faux', w = h.wrong.indexOf(id);
      h.a++; if (ok) h.c++;
      if (h.seen.indexOf(id) === -1) h.seen.push(id);
      if (!ok && w === -1) h.wrong.push(id);
      if (verdict === 'su' && w !== -1) h.wrong.splice(w, 1);
      if (!ok) n = { b: 1, t: now, o: 0 };
      else if (verdict === 'doute') n = { b: 1, t: now, o: 1, h: 1 };
      else if (!s) n = { b: 2, t: now, o: 1 };
      else {
        var gagne = now - (s.t || 0) >= ECART_MIN && now >= Memoire.echeance(s, cle);
        n = { b: Math.min(5, (s.b || 1) + (gagne ? 1 : 0)), t: now, o: 1 };
      }
      h.res[id] = n;
      Memoire.ecrire(cle, h);
      return n;
    },
    /* Compte sans charger les questions : sert à l'accueil et à la séance du jour. */
    bilan: function (cle, total) {
      var h = Memoire.lire(cle), ids = {}, r = { vues: 0, sues: 0, dues: 0, demain: 0, reponses: h.a };
      h.seen.concat(h.wrong, Object.keys(h.res)).forEach(function (id) { ids[id] = 1; });
      var now = Date.now(), dem = minuit(now, 1);
      Object.keys(ids).forEach(function (id) {
        var s = Memoire.etat(h, id), e = Memoire.echeance(s, cle);
        r.vues++;
        if (Memoire.sue(s)) r.sues++;
        if (e <= now) r.dues++;
        if (e <= dem) r.demain++;
      });
      if (total) { r.vues = Math.min(r.vues, total); r.sues = Math.min(r.sues, total); }
      r.neuves = Math.max(0, (total || 0) - r.vues);
      return r;
    }
  };

  /* Compose une série de n questions : ce qui est à revoir d'abord, avec toujours une part de
     nouvelles (sinon l'un des deux étouffe l'autre), en alternant les chapitres et les cours. */
  function composer(pool, n) {
    var hs = {}, now = Date.now(), dues = [], neuves = [], plusTard = [], textes = {};
    var lus = {};
    shuffle(pool.slice()).forEach(function (q) {
      /* La fiche fusionnée reprend des questions d'autres cours : jamais deux fois la même. */
      if (textes[q.q]) return;
      textes[q.q] = 1;
      var S = q._s, h = hs[S.cle] || (hs[S.cle] = Memoire.lire(S.cle));
      var s = Memoire.etat(h, q.id);
      if (!s) {
        var l = lus[S.page] || (lus[S.page] = lireJSON('majcyb.seen.' + S.page, []));
        neuves.push({ q: q, p: l.indexOf('sec-ch' + q.ch) === -1 ? 1 : 0 });    // chapitres déjà lus d'abord
        return;
      }
      var e = Memoire.echeance(s, S.cle);
      /* Le plus fragile d'abord : erreurs, puis petits paliers, puis les plus en retard. */
      if (e <= now) dues.push({ q: q, p: (s.o ? s.b || 1 : 0) - Math.min(0.9, (now - e) / 8640000000) });
      else plusTard.push({ q: q, p: e });
    });
    function prendre(l, k) { return l.sort(function (a, b) { return a.p - b.p; }).slice(0, k).map(function (x) { return x.q; }); }
    var nn = Math.min(neuves.length, Math.max(n - dues.length, Math.round(n * 0.3)));
    var revoir = prendre(dues, n - nn), nouv = repartir(neuves, nn);
    var serie = revoir.concat(nouv);
    if (!serie.length) serie = prendre(plusTard, n);
    return { serie: alterner(shuffle(serie)), dues: revoir.length, neuves: nouv.length, attente: dues.length };
  }
  /* Les nouvelles sont prises à tour de rôle dans chaque cours, deux par tour si son partiel
     est à moins de 15 jours : aucun cours choisi n'est étouffé par un autre. */
  function repartir(l, n) {
    var par = {}, out = [];
    l.sort(function (a, b) { return a.p - b.p; }).forEach(function (x) { (par[x.q._s.cle] || (par[x.q._s.cle] = [])).push(x.q); });
    var cles = shuffle(Object.keys(par));
    while (out.length < n && cles.length) {
      cles = cles.filter(function (c) {
        var j = Memoire.joursAvant(c);
        out = out.concat(par[c].splice(0, j !== null && j >= 0 && j < 15 ? 2 : 1));
        return par[c].length;
      });
    }
    return out.slice(0, n);
  }
  /* Évite deux questions de suite sur le même chapitre quand c'est possible. */
  function alterner(l) {
    var out = [], prec = '';
    while (l.length) {
      var k = 0;
      for (var i = 0; i < l.length; i++) if (l[i]._s.cle + l[i].ch !== prec) { k = i; break; }
      var q = l.splice(k, 1)[0];
      prec = q._s.cle + q.ch;
      out.push(q);
    }
    return out;
  }
  function quand(t) {
    var j = joursEntre(Date.now(), t);
    return j <= 0 ? 'aujourd’hui' : j === 1 ? 'demain' : 'dans ' + j + ' jours';
  }

  /* ============================================================
     QCM — vue dédiée, une question à la fois
     Façons de jouer la même banque de questions :
       - révision conseillée : composer() choisit ; ce qui est déjà su est demandé de tête,
         sans propositions (retrouver ancre mieux que reconnaître) ;
       - au hasard, cartes mémoire, rejouer les erreurs, tout enchaîner ;
       - examen blanc : chronométré, correction seulement à la fin.
     Hors examen, une question ratée revient quelques questions plus loin.
     ============================================================ */
  var Q = {
    src: null,        // source de la page : { cle, all, chapters, mono, opts, page, fiche, code }
    all: [], chapters: {}, opts: {},
    mode: 'train',    // train | cards | exam
    vue: 'train',     // affichage de la question en cours : train | cards
    conseil: false,   // série composée par la répétition espacée
    serie: [], idx: 0, total: 0, finies: 0, order: [], reprises: {}, enReprise: false,
    answered: 0, correct: 0, rates: [], validated: false,
    exam: null,       // { fin: horodatage, timer, reponses: [{ q, sel, ok, pts }] }
    retour: -1,       // chapitre d'où vient un « Me tester »
    fin: null         // séance du jour : appelée en quittant la série
  };
  /* Questions qui n'ont pas de sens sans leurs propositions (« Lequel de ces… »). */
  var AVEC_PROPS = /\b(parmi|ces|suivante?s?|affirmations?|propositions?|lesquel(?:le)?s|exacte?s?|associez|plusieurs réponses)\b|\blequel|\blaquelle/i;

  /* opts (facultatif), pour imiter un examen précis :
       nombre, minutes   valeurs proposées par défaut (sinon 20 et 20)
       partiel           true : une question à plusieurs réponses rapporte une fraction de point,
                         (cases justes cochées − cases fausses cochées) / nombre de bonnes réponses,
                         jamais moins de 0 ; sinon tout ou rien
       seuil             pourcentage de réussite affiché comme verdict en fin de série
       fiche             page de la fiche pour le lien « Revoir ce chapitre » quand le QCM est ailleurs */
  function creerSource(data, chapters, cle, opts) {
    var S = { cle: cle || 'qcm', all: data || [], chapters: chapters || {}, opts: opts || {}, page: PAGE, code: '' };
    S.fiche = S.opts.fiche || '';
    /* Un QCM dont TOUTES les questions ont une seule bonne réponse se joue au
       bouton radio, comme sur Moodle. Le drapeau est global et non calculé
       question par question : sinon la forme du contrôle trahirait le nombre
       de bonnes réponses attendues dans les QCM mixtes. */
    S.mono = S.all.length > 0 && S.all.every(function (q) { return q.a && q.a.length === 1; });
    S.all.forEach(function (q) { q._s = S; });
    return S;
  }
  function poserHote(host) {
    host.innerHTML =
      '<div id="qcm-setup"></div>' +
      '<div id="qcm-run" class="hidden"></div>' +
      '<div id="qcm-end" class="hidden"></div>';
  }
  window.initQCM = function (data, chapters, storageKey, opts) {
    var S = creerSource(data, chapters, storageKey, opts);
    Q.src = S; Q.opts = S.opts; Q.all = S.all; Q.chapters = S.chapters;
    var host = document.getElementById('qcm');
    if (!host) return;
    poserHote(host);
    renderSetup();
    var badge = document.getElementById('count-badge');
    if (badge) badge.textContent = Q.all.length + ' questions';
  };
  /* Utilisé par la séance du jour, qui mélange plusieurs QCM. */
  window.QCM = {
    source: creerSource, composer: composer, poser: poserHote,
    jouer: function (serie, fin) { Q.fin = fin; Q.conseil = true; lancer(serie, 'train'); }
  };

  /* Préférences, pas historique. */
  function cleSkip() { return 'majcyb.' + Q.src.cle + '.skipseen'; }
  function skipSeenOn() { return localStorage.getItem(cleSkip()) === '1'; }
  function deTete() { return localStorage.getItem('majcyb.tete') !== '0'; }

  /* ---------- Écran de réglage ---------- */
  function filtered(raw) {
    var cs = document.getElementById('q-chap'), ds = document.getElementById('q-diff');
    var chap = cs ? cs.value : 'all', diff = ds ? ds.value : '0';
    var pool = Q.all.filter(function (q) {
      return (chap === 'all' || String(q.ch) === chap) && (diff === '0' || String(q.d) === diff);
    });
    if (raw || !skipSeenOn()) return pool;
    var seen = Memoire.lire(Q.src.cle).seen;
    return pool.filter(function (q) { return seen.indexOf(q.id) === -1; });
  }

  function etatChapitre(h, c) {
    var r = { n: 0, vues: 0, sues: 0, dues: 0 }, now = Date.now();
    Q.all.forEach(function (q) {
      if (String(q.ch) !== String(c)) return;
      r.n++;
      var s = Memoire.etat(h, q.id);
      if (!s) return;
      r.vues++;
      if (Memoire.sue(s)) r.sues++;
      if (Memoire.echeance(s, Q.src.cle) <= now) r.dues++;
    });
    r.p = r.n ? Math.round(r.sues / r.n * 100) : 0;
    return r;
  }
  function maitrise(h) {
    var lignes = '';
    Object.keys(Q.chapters).forEach(function (c) {
      var e = etatChapitre(h, c);
      if (!e.n) return;
      var cls = e.p >= 80 ? 'good' : (e.p >= 50 ? 'mid' : 'bad');
      lignes += '<li><span class="ma-t">' + c + '. ' + Q.chapters[c] + '</span>' +
        '<span class="mbar ' + cls + '"><i style="width:' + e.p + '%"></i></span>' +
        '<small>' + (e.vues ? pl(e.sues, 'sue') + ' sur ' + e.n + (e.dues ? ' · ' + e.dues + ' à revoir' : '') : 'pas commencé · ' + pl(e.n, 'question')) + '</small>' +
        '<button class="btn" data-travail="' + c + '" aria-label="Travailler le chapitre ' + c + '">Travailler</button></li>';
    });
    return '<details class="maitrise"><summary>Où j’en suis, chapitre par chapitre</summary>' +
      '<p class="m-note">Une question est « sue » quand ta dernière réponse était juste et sans hésiter.</p>' +
      '<ul class="ma-l">' + lignes + '</ul></details>';
  }

  function renderSetup() {
    var h = Memoire.lire(Q.src.cle), b = Memoire.bilan(Q.src.cle, Q.all.length);
    var opts = '<option value="all">Tous les chapitres (' + Q.all.length + ')</option>';
    Object.keys(Q.chapters).forEach(function (c) {
      var n = Q.all.filter(function (q) { return String(q.ch) === String(c); }).length;
      opts += '<option value="' + c + '">' + c + '. ' + Q.chapters[c] + ' (' + n + ')</option>';
    });
    var pc = function (n) { return n / Math.max(1, Q.all.length) * 100; };

    document.getElementById('qcm-setup').innerHTML =
      '<div class="qcm-panel">' +
        '<div class="qcm-bilan"><p>' + (b.vues
          ? '<b>' + pl(b.sues, 'question sue', 'questions sues') + '</b> sur ' + Q.all.length + ' · ' + pl(b.vues, 'vue')
          : 'Tu n’as pas encore joué ce QCM.') + '</p>' +
          '<div class="progress double"><i class="vu" style="width:' + pc(b.vues) + '%"></i><i style="width:' + pc(b.sues) + '%"></i></div>' +
          '<p id="q-partiel-info" class="q-seen-info"></p></div>' +
        '<div class="qcm-modes">' +
          '<button class="mode primary" id="q-smart"><b>Révision conseillée</b><small id="q-due"></small></button>' +
          '<button class="mode" id="q-start"><b>Au hasard</b><small>Corrigées et expliquées une à une</small></button>' +
          '<button class="mode" id="q-cards"><b>Cartes mémoire</b><small>Réponds de tête, puis note-toi</small></button>' +
          '<button class="mode" id="q-exam"><b>Examen blanc</b><small>Chronométré, corrigé à la fin</small></button>' +
        '</div>' +
        '<div class="qcm-plus">' +
          '<button class="btn" id="q-wrong"' + (h.wrong.length ? '' : ' disabled') + '>Rejouer mes erreurs (' + h.wrong.length + ')</button>' +
          '<button class="btn" id="q-full">Tout enchaîner</button>' +
        '</div>' +
        '<details class="maitrise" id="q-reglages"><summary>Réglages : <span id="q-choix"></span></summary>' +
          '<div class="qcm-controls">' +
            '<label class="large">Chapitre <select id="q-chap">' + opts + '</select></label>' +
            '<label>Niveau <select id="q-diff">' +
              '<option value="0">Tous</option><option value="1">1 · Base</option>' +
              '<option value="2">2 · Intermédiaire</option><option value="3">3 · Expert</option>' +
            '</select></label>' +
            '<label>Questions <input id="q-count" type="number" inputmode="numeric" min="1" max="500" value="' + (Q.opts.nombre || 20) + '"></label>' +
            '<label>Examen blanc (min) <input id="q-minutes" type="number" inputmode="numeric" min="1" max="240" value="' + (Q.opts.minutes || 20) + '"></label>' +
            '<label>Date du partiel <input id="q-partiel" type="date" value="' + Memoire.partiel(Q.src.cle) + '"></label>' +
          '</div>' +
          '<label class="q-skip"><input type="checkbox" id="q-tete"' + (deTete() ? ' checked' : '') + '> ' +
            'En révision conseillée, demander de tête ce que je sais déjà</label>' +
          '<label class="q-skip"><input type="checkbox" id="q-skipseen"' + (skipSeenOn() ? ' checked' : '') + '> ' +
            'Hors révision conseillée, ne pas reproposer les questions déjà faites</label>' +
          '<div id="q-seen-info" class="q-seen-info" aria-live="polite"></div>' +
        '</details>' +
        maitrise(h) +
        '<details class="maitrise m-reset"><summary>Remettre à zéro</summary><div class="qcm-plus">' +
          '<button class="btn" id="q-reset">Effacer ma progression sur ce QCM</button>' +
        '</div></details>' +
      '</div>' +
      '<p class="q-help">' +
      (Q.src.mono ? 'Une seule bonne réponse par question. ' : 'Plusieurs réponses peuvent être correctes. ') +
      (Q.opts.partiel ? 'Notation partielle : chaque case juste rapporte sa part du point, chaque case fausse en retire autant. ' : '') +
      (Q.opts.seuil ? 'Seuil de réussite : ' + Q.opts.seuil + ' %. ' : '') +
      '<span class="clavier">Clavier : <kbd>1</kbd>–<kbd>4</kbd> pour répondre, <kbd>Entrée</kbd> pour valider, <kbd>H</kbd> pour valider en hésitant.</span></p>';

    var $ = function (id) { return document.getElementById(id); };
    $('q-start').onclick = function () { start('train'); };
    $('q-smart').onclick = function () { start('smart'); };
    $('q-full').onclick = function () { start('all'); };
    $('q-wrong').onclick = function () { start('wrong'); };
    $('q-cards').onclick = function () { start('cards'); };
    $('q-exam').onclick = function () { start('exam'); };
    $('q-reset').onclick = function () {
      if (confirm('Effacer toute ta progression sur ce QCM (questions vues, sues et à revoir) ?')) {
        localStorage.removeItem('majcyb.' + Q.src.cle); renderSetup(); peindreMaitrise();
      }
    };
    $('q-chap').onchange = $('q-diff').onchange = $('q-count').oninput = syncAvail;
    $('q-skipseen').onchange = function () { localStorage.setItem(cleSkip(), this.checked ? '1' : '0'); syncAvail(); };
    $('q-tete').onchange = function () { localStorage.setItem('majcyb.tete', this.checked ? '1' : '0'); };
    $('q-partiel').onchange = function () { Memoire.fixerPartiel(Q.src.cle, this.value); syncAvail(); };
    document.querySelectorAll('[data-travail]').forEach(function (b) {
      b.onclick = function () {
        $('q-chap').value = b.getAttribute('data-travail');
        $('q-diff').value = '0';
        start('smart');
      };
    });
    syncAvail();
  }

  function nombre() { return Math.max(1, parseInt((document.getElementById('q-count') || {}).value, 10) || 20); }
  function syncAvail() {
    var $ = function (id) { return document.getElementById(id); };
    var dispo = filtered().length, brut = filtered(true).length, c = composer(filtered(true), nombre());
    $('q-full').textContent = 'Tout enchaîner (' + dispo + ')';
    $('q-due').textContent = c.dues || c.neuves
      ? [c.dues ? c.dues + ' à revoir' : '', c.neuves ? pl(c.neuves, 'nouvelle') : ''].filter(Boolean).join(' et ') +
        (c.attente > c.dues ? ' (' + c.attente + ' à revoir en tout)' : '')
      : c.serie.length ? 'Tout est à jour. Tu peux prendre de l’avance.' : 'Aucune question pour ce choix';
    $('q-smart').disabled = !c.serie.length;
    var chap = $('q-chap'), diff = $('q-diff');
    $('q-choix').textContent = (chap.value === 'all' ? 'tous les chapitres' : 'chapitre ' + chap.value) +
      (diff.value === '0' ? '' : ', niveau ' + diff.value) + ', ' + pl(nombre(), 'question');
    $('q-seen-info').innerHTML = skipSeenOn()
      ? (dispo ? '<b>' + dispo + '</b> question' + (dispo > 1 ? 's restantes' : ' restante') + ' sur ' + brut + ' pour ce choix'
               : '<b class="q-done">Tu as tout vu ici.</b> Décoche la case ou change de chapitre.')
      : brut + ' question' + (brut > 1 ? 's' : '') + ' pour ce choix';
    $('q-partiel-info').textContent = conseilPartiel(Q.src.cle, Q.all.length);
  }
  /* « Partiel dans 12 jours : 8 nouvelles questions par jour pour tout voir avant. » */
  function conseilPartiel(cle, total) {
    var j = Memoire.joursAvant(cle);
    if (j === null) return '';
    if (j < 0) return 'Partiel passé.';
    if (j === 0) return 'Partiel aujourd’hui.';
    var neuves = Memoire.bilan(cle, total).neuves;
    return 'Partiel ' + (j === 1 ? 'demain' : 'dans ' + j + ' jours') + (neuves
      ? ' : ' + pl(Math.ceil(neuves / Math.max(1, j - 1)), 'nouvelle question', 'nouvelles questions') + ' par jour pour tout voir avant.'
      : ' : tout est vu, reste à revoir.');
  }
  window.conseilPartiel = conseilPartiel;

  /* ---------- Lancement ---------- */
  function start(kind) {
    var n = nombre(), pool;
    Q.retour = -1; Q.conseil = kind === 'smart';
    if (kind === 'wrong') {
      var w = Memoire.lire(Q.src.cle).wrong;
      pool = shuffle(Q.all.filter(function (q) { return w.indexOf(q.id) !== -1; }));
      if (!pool.length) return;
    } else if (kind === 'smart') {
      pool = composer(filtered(true), n).serie;
      if (!pool.length) return;
    } else {
      pool = shuffle(filtered());
      if (kind !== 'all') pool = pool.slice(0, n);
      if (!pool.length) {
        alert(skipSeenOn() && filtered(true).length
          ? 'Toutes les questions de ce choix ont déjà été faites.\n\nChange de chapitre ou de niveau, ou décoche « ne pas reproposer » dans les réglages.'
          : 'Aucune question ne correspond à ce choix.');
        return;
      }
    }
    lancer(pool, kind === 'cards' ? 'cards' : (kind === 'exam' ? 'exam' : 'train'));
  }
  function lancer(serie, mode) {
    Q.mode = mode;
    Q.serie = serie.slice(); Q.total = serie.length;
    Q.idx = 0; Q.finies = 0; Q.answered = 0; Q.correct = 0; Q.rates = []; Q.reprises = {};
    Q.forcer = false;
    stopTimer();
    Q.exam = null;
    if (mode === 'exam') {
      var minutes = parseInt((document.getElementById('q-minutes') || {}).value, 10) || 20;
      Q.exam = { fin: Date.now() + minutes * 60000, reponses: [] };
      Q.exam.timer = setInterval(tick, 1000);
    }
    document.getElementById('qcm-setup').classList.add('hidden');
    document.getElementById('qcm-end').classList.add('hidden');
    document.getElementById('qcm-run').classList.remove('hidden');
    document.body.classList.add('qcm-joue');
    renderQuestion();
  }

  /* « Me tester sur ce chapitre », en bas de chaque chapitre de la fiche. */
  var N_TEST = 6;
  function indexQcm() {
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].el.querySelector('#qcm')) return i;
    return -1;
  }
  function testerChapitre(c, depuis) {
    var k = indexQcm(), serie = composer(Q.all.filter(function (q) { return String(q.ch) === String(c); }), N_TEST).serie;
    if (k < 0 || !serie.length) return;
    showSection(k);
    Q.conseil = true;
    Q.retour = depuis; Q.chapTest = c;
    lancer(serie, 'train');
  }

  function stopTimer() { if (Q.exam && Q.exam.timer) { clearInterval(Q.exam.timer); Q.exam.timer = null; } }
  function restant() {
    var s = Math.max(0, Math.round((Q.exam.fin - Date.now()) / 1000));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function tick() {
    var t = document.getElementById('q-timer');
    if (t) t.textContent = restant();
    if (Date.now() >= Q.exam.fin) { stopTimer(); finish(true); }
  }

  function quit() {
    var ou = Q.retour;
    stopTimer();
    Q.retour = -1;
    document.body.classList.remove('qcm-joue');
    document.getElementById('qcm-run').classList.add('hidden');
    document.getElementById('qcm-end').classList.add('hidden');
    peindreMaitrise();
    if (Q.fin) return Q.fin();
    document.getElementById('qcm-setup').classList.remove('hidden');
    renderSetup();
    if (ou >= 0) showSection(ou);
  }

  /* ---------- Une question ---------- */
  function lienChapitre(q, texte) {
    /* Les chapitres du QCM sont calqués sur les <h2 id="chN"> de la fiche. */
    if (q._s === Q.src && document.getElementById('ch' + q.ch))
      return '<a href="#ch' + q.ch + '" class="q-revoir" data-revoir="ch' + q.ch + '">' + ic('livre') + texte + '</a>';
    var lien = q.lien || (q._s.fiche && q._s.fiche + '#ch' + q.ch);
    return lien ? '<a href="' + lien + '" class="q-revoir" target="_blank" rel="noopener">' + ic('livre') + texte + '</a>' : '';
  }
  function lienFiche(q) { return lienChapitre(q, 'Revoir ce chapitre dans la fiche'); }

  /* Remonter au QCM : en haut de page dans une fiche à onglets, sinon au début du bloc #qcm
     (page d'examen dont l'introduction précède le QCM). */
  function hautQcm() {
    var h = document.getElementById('qcm');
    var y = document.getElementById('toc') || !h ? 0 : Math.max(0, h.getBoundingClientRect().top + window.scrollY - 70);
    window.scrollTo({ top: y, behavior: 'auto' });
  }

  /* La correction arrive sous les réponses : si elle est hors de l'écran, on la fait venir. */
  function montrerCorrection() {
    var f = document.getElementById('q-feedback'), barre = document.querySelector('.q-actions');
    var bas = f.getBoundingClientRect().bottom + barre.offsetHeight + 24 - window.innerHeight;
    if (bas <= 0) return;
    var marge = f.getBoundingClientRect().top - 90;
    window.scrollBy({ top: Math.min(bas, marge), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  /* Points d'une réponse : 1 ou 0, ou une fraction si la notation partielle est active. */
  function points(sel, q) {
    if (sameSet(sel, q.a)) return 1;
    if (!q._s.opts.partiel || q.a.length < 2 || !sel.length) return 0;
    var justes = 0, fausses = 0;
    sel.forEach(function (i) { if (q.a.indexOf(i) !== -1) justes++; else fausses++; });
    return Math.max(0, (justes - fausses) / q.a.length);
  }
  function fmtPts(p) { return (Math.round(p * 100) / 100).toString().replace('.', ','); }

  function renderQuestion() {
    var q = Q.serie[Q.idx], S = q._s, exam = Q.mode === 'exam';
    Q.validated = false;
    Q.enReprise = !!Q.reprises[S.cle + q.id];
    Q.order = shuffle(q.o.map(function (_, i) { return i; }));
    var seule = !AVEC_PROPS.test(q.q);         // compréhensible sans ses propositions
    /* De tête : cartes mémoire, sigles, et en révision conseillée ce qui est déjà su. */
    Q.vue = S.carte || Q.mode === 'cards' ||
      (Q.conseil && !Q.enReprise && !Q.forcer && seule && deTete() && Memoire.sue(Memoire.etat(Memoire.lire(S.cle), q.id))) ? 'cards' : 'train';
    Q.forcer = false;
    var carte = Q.vue === 'cards';
    var dl = ['', 'Base', 'Intermédiaire', 'Expert'][q.d || 1];
    var droite = exam
      ? '<span class="q-score" id="q-timer" role="timer">' + restant() + '</span>'
      : '<span class="q-score">Réussite : <b id="q-pct">' + (Q.answered ? Math.round(Q.correct / Q.answered * 100) + ' %' : '—') + '</b></span>';

    var actions = carte
      ? '<button class="btn primary" id="q-reveal">Voir la réponse</button>' +
        (S.carte || Q.mode === 'cards' ? '' : '<button class="btn" id="q-props">Voir les propositions</button>') +
        '<button class="btn primary hidden" id="q-knew">Je savais</button>' +
        '<button class="btn hidden" id="q-presque">À peu près</button>' +
        '<button class="btn hidden" id="q-again">À revoir</button>' +
        '<span class="q-hint">Réponds de tête avant de regarder.</span>'
      : '<button class="btn primary" id="q-validate" disabled>' + (exam ? 'Valider et continuer' : 'Valider') + '</button>' +
        (exam ? '<button class="btn ghost" id="q-skipq">Passer</button>' : '<button class="btn" id="q-doute" disabled>J’hésite</button>') +
        '<button class="btn primary hidden" id="q-next">Continuer</button>' +
        '<span class="q-hint">' + (S.mono ? 'Une seule réponse est correcte.' : 'Plusieurs réponses peuvent être correctes.') + '</span>';

    document.getElementById('qcm-run').innerHTML =
      '<div class="qcm-panel qcm-card">' +
        '<div class="q-top">' +
          '<span class="q-count">' + (exam ? 'Examen · ' : '') +
            (Q.enReprise ? 'Reprise' : Math.min(Q.answered + 1, Q.total) + ' / ' + Q.total) + '</span>' + droite +
          '<button class="btn ghost" id="q-quit">' + (exam ? 'Terminer' : 'Quitter') + '</button>' +
        '</div>' +
        '<div class="progress"><i style="width:' + (exam ? Q.idx : Q.finies) / Q.total * 100 + '%"></i></div>' +
        '<div class="q-meta">' +
          (S.code ? '<span class="badge acc">' + S.code + '</span>' : '') +
          (S.chapters[q.ch] ? '<span class="badge acc">Ch. ' + q.ch + ' — ' + S.chapters[q.ch] + '</span>' : '') +
          (q.d ? '<span class="badge b' + q.d + '">' + dl + '</span>' : '') +
        '</div>' +
        '<div class="q-text">' + q.q + '</div>' +
        '<div class="q-opts" id="q-opts"></div>' +
        '<div id="q-feedback" aria-live="polite"></div>' +
        '<div class="q-actions">' + actions + '</div>' +
      '</div>';

    var $ = function (id) { return document.getElementById(id); };
    $('q-quit').onclick = exam ? function () {
      if (confirm('Terminer l’examen maintenant ? Les questions sans réponse comptent comme fausses.')) finish(true);
    } : quit;

    if (carte) {
      /* Une question du type « Lequel de ces… » montre quand même ses propositions. */
      if (!seule && !S.carte) $('q-opts').innerHTML = '<ul class="card-props">' + Q.order.map(function (i) { return '<li>' + q.o[i] + '</li>'; }).join('') + '</ul>';
      $('q-reveal').onclick = revealCard;
      if ($('q-props')) $('q-props').onclick = function () { Q.forcer = true; renderQuestion(); };
      $('q-knew').onclick = function () { rateCard('su'); };
      $('q-presque').onclick = function () { rateCard('doute'); };
      $('q-again').onclick = function () { rateCard('faux'); };
    } else {
      var box = $('q-opts');
      Q.order.forEach(function (orig, pos) {
        var lab = el('label', 'opt');
        lab.dataset.idx = orig;
        lab.innerHTML = '<input type="' + (S.mono ? 'radio" name="q-opt' : 'checkbox') + '" value="' + orig + '">' +
          '<span class="lt" aria-hidden="true">' + LETTERS[pos] + '</span><span class="ot">' + q.o[orig] + '</span>';
        lab.querySelector('input').addEventListener('change', syncOpts);
        box.appendChild(lab);
      });
      $('q-validate').onclick = function () { validate(false); };
      if ($('q-doute')) $('q-doute').onclick = function () { validate(true); };
      $('q-next').onclick = next;
      if ($('q-skipq')) $('q-skipq').onclick = function () { recordExam([]); };
    }
    hautQcm();
  }

  function syncOpts() {
    /* En mode radio, le navigateur décoche l'autre choix sans émettre d'événement. */
    var box = document.getElementById('q-opts');
    box.querySelectorAll('.opt').forEach(function (o) { o.classList.toggle('sel', o.querySelector('input').checked); });
    var vide = box.querySelectorAll('input:checked').length === 0;
    ['q-validate', 'q-doute'].forEach(function (id) { var b = document.getElementById(id); if (b) b.disabled = vide; });
  }

  function selection() {
    var sel = [];
    document.querySelectorAll('#q-opts input:checked').forEach(function (i) { sel.push(parseInt(i.value, 10)); });
    return sel;
  }

  /* Enregistre une réponse hors examen. Une question ratée revient trois questions plus loin
     (deux reprises au plus) ; ces reprises ne comptent pas dans le score.
     Renvoie la phrase qui annonce quand la question reviendra. */
  function enregistrer(q, verdict, pts) {
    var k = q._s.cle + q.id, s;
    if (Q.enReprise) {
      if (verdict !== 'faux') s = Memoire.noter(q._s.cle, q.id, 'reprise');
    } else {
      Q.answered++;
      Q.correct += pts;
      if (verdict === 'faux') Q.rates.push(q);
      s = Memoire.noter(q._s.cle, q.id, verdict);
    }
    if (verdict === 'faux' && (Q.reprises[k] || 0) < 2) {
      Q.reprises[k] = (Q.reprises[k] || 0) + 1;
      Q.serie.splice(Math.min(Q.idx + 4, Q.serie.length), 0, q);
      return 'Elle revient dans cette série.';
    }
    Q.finies++;
    if (verdict === 'faux') return 'Elle sera à revoir à ta prochaine séance.';
    return (verdict === 'doute' && !Q.enReprise ? 'Tu hésitais : elle revient ' : 'Elle revient ') + quand(Memoire.echeance(s, q._s.cle)) + '.';
  }

  function validate(doute) {
    if (Q.validated) return;
    var q = Q.serie[Q.idx], sel = selection();
    if (!sel.length) return;
    if (Q.mode === 'exam') return recordExam(sel);
    Q.validated = true;
    var ok = sameSet(sel, q.a), pts = points(sel, q);
    document.querySelectorAll('#q-opts .opt').forEach(function (o) {
      var idx = parseInt(o.dataset.idx, 10);
      var good = q.a.indexOf(idx) !== -1, chosen = sel.indexOf(idx) !== -1;
      o.querySelector('input').disabled = true;
      o.classList.remove('sel');
      if (good) { o.classList.add('good'); o.insertAdjacentHTML('beforeend', '<span class="mark">Bonne réponse</span>'); }
      else if (chosen) { o.classList.add('bad'); o.insertAdjacentHTML('beforeend', '<span class="mark">Ta réponse, à écarter</span>'); }
    });
    var suite = enregistrer(q, ok ? (doute ? 'doute' : 'su') : 'faux', pts);
    document.getElementById('q-feedback').innerHTML =
      '<div class="verdict ' + (ok ? 'good' : (pts > 0 ? 'mid' : 'bad')) + '">' +
        (ok ? 'Correct' : (pts > 0 ? 'Partiellement juste (' + fmtPts(pts) + ' point)' : 'Incorrect')) +
        ' <small>' + suite + '</small></div>' +
      '<div class="expl"><b>Explication.</b> ' + q.e + '</div>' + (ok ? '' : lienFiche(q));
    document.getElementById('q-pct').textContent = Math.round(Q.correct / Q.answered * 100) + ' %';
    document.getElementById('q-validate').classList.add('hidden');
    document.getElementById('q-doute').classList.add('hidden');
    document.querySelector('.q-hint').classList.add('hidden');
    var suiv = document.getElementById('q-next');
    if (Q.idx + 1 >= Q.serie.length) suiv.textContent = 'Voir mon score';
    suiv.classList.remove('hidden');
    suiv.focus({ preventScroll: true });
    montrerCorrection();
  }

  /* Examen : la réponse est enregistrée sans être corrigée, puis on enchaîne. */
  function recordExam(sel) {
    var q = Q.serie[Q.idx], ok = sel.length > 0 && sameSet(sel, q.a), pts = points(sel, q);
    Q.exam.reponses.push({ q: q, sel: sel, ok: ok, pts: pts });
    Q.answered++;
    Q.correct += pts;
    if (!ok) Q.rates.push(q);
    if (sel.length) Memoire.noter(q._s.cle, q.id, ok ? 'su' : 'faux');
    next();
  }

  function revealCard() {
    var q = Q.serie[Q.idx];
    Q.validated = true;
    document.getElementById('q-feedback').innerHTML =
      '<div class="verdict good">Réponse</div>' +
      '<ul class="card-rep">' + q.a.map(function (i) { return '<li>' + q.o[i] + '</li>'; }).join('') + '</ul>' +
      (q.e ? '<div class="expl"><b>Explication.</b> ' + q.e + '</div>' : '') + lienFiche(q);
    ['q-reveal', 'q-props'].forEach(function (id) { var b = document.getElementById(id); if (b) b.classList.add('hidden'); });
    ['q-knew', 'q-presque', 'q-again'].forEach(function (id) { document.getElementById(id).classList.remove('hidden'); });
    document.querySelector('.q-hint').textContent = 'Ta réponse disait-elle la même chose ?';
    document.getElementById('q-knew').focus({ preventScroll: true });
    montrerCorrection();
  }
  function rateCard(verdict) {
    enregistrer(Q.serie[Q.idx], verdict, verdict === 'faux' ? 0 : 1);
    next();
  }

  function next() {
    Q.idx++;
    if (Q.idx >= Q.serie.length) return finish(Q.mode === 'exam');
    renderQuestion();
  }

  /* ---------- Fin de série ---------- */
  function finish(exam) {
    stopTimer();
    var total = Q.total, S0 = Q.src || { opts: {} }, o = Q.fin ? {} : S0.opts;
    var pct = Math.round(Q.correct / total * 100);
    var cls = pct >= 80 ? 'good' : (pct >= 60 ? 'mid' : 'bad');
    /* Verdict sur le score exact : 31,8 / 40 arrondi à 80 % n'atteint pas le seuil. */
    var reussi = o.seuil && Q.correct >= total * o.seuil / 100 - 1e-9;

    var revue = '';
    if (exam && Q.exam) {
      var faites = Q.exam.reponses.length;
      /* Questions jamais atteintes (temps écoulé) : comptées fausses, sans être enregistrées. */
      Q.serie.slice(faites).forEach(function (q) { Q.exam.reponses.push({ q: q, sel: [], ok: false, pts: 0 }); Q.rates.push(q); });
      revue = '<h3 class="rev-t">Correction</h3>' + Q.exam.reponses.map(function (r, k) {
        var q = r.q;
        var votre = r.sel.length ? r.sel.map(function (i) { return q.o[i]; }).join(' · ') : '<i>sans réponse</i>';
        var partiel = !r.ok && r.pts > 0;
        return '<div class="qcm-panel rev ' + (r.ok ? 'ok' : (partiel ? 'mi' : 'ko')) + '">' +
          '<div class="rev-h"><i>' + (r.ok ? 'Juste' : (partiel ? 'En partie' : 'Faux')) + '</i> · ' + (k + 1) + '. ' + q.q +
            (partiel ? ' <span class="rev-pts">(' + fmtPts(r.pts) + ' point)</span>' : '') + '</div>' +
          (r.ok ? '' : '<div class="rev-l"><b>Ta réponse :</b> ' + votre + '</div>') +
          '<div class="rev-l"><b>Bonne réponse :</b> ' + q.a.map(function (i) { return q.o[i]; }).join(' · ') + '</div>' +
          '<div class="expl"><b>Explication.</b> ' + q.e + '</div>' + (r.ok ? '' : lienFiche(q)) +
        '</div>';
      }).join('');
    }

    /* Ce qu'il faut relire : les chapitres ratés, du plus raté au moins raté. */
    var parChap = {}, cles = {};
    Q.serie.forEach(function (q) { cles[q._s.cle] = 1; });
    Q.rates.forEach(function (q) { var k = q._s.cle + '/' + q.ch; (parChap[k] || (parChap[k] = { q: q, n: 0 })).n++; });
    var relire = Object.keys(parChap).map(function (k) { return parChap[k]; }).filter(function (x) { return x.q._s.chapters[x.q.ch]; })
      .sort(function (a, b) { return b.n - a.n; }).slice(0, 5).map(function (x) {
        var S = x.q._s, nom = (S.code ? S.code + ' · ' : '') + x.q.ch + '. ' + S.chapters[x.q.ch];
        return '<li>' + (lienChapitre(x.q, nom) || nom) + ' <small>' + pl(x.n, 'erreur') + '</small></li>';
      }).join('');
    var demain = Object.keys(cles).reduce(function (n, c) { return n + Memoire.bilan(c).demain; }, 0);

    var suivant = Q.retour >= 0 && Q.retour + 1 < indexQcm() ? Q.retour + 1 : -1;
    var boutons = Q.retour >= 0
      ? (suivant >= 0 ? '<button class="btn primary" id="e-suite">Chapitre suivant</button>' : '') +
        '<button class="btn" id="e-smart">Encore ' + N_TEST + ' questions</button><button class="btn" id="e-again">Revenir au chapitre</button>'
      : '<button class="btn primary" id="e-smart">Continuer à réviser</button><button class="btn" id="e-again">Terminer</button>';

    document.getElementById('qcm-run').classList.add('hidden');
    document.body.classList.remove('qcm-joue');
    var end = document.getElementById('qcm-end');
    end.classList.remove('hidden');
    end.innerHTML =
      '<div class="qcm-panel score-box">' +
        (exam ? '<p class="rev-mode">Examen blanc</p>' : '') +
        '<div class="big ' + cls + '">' + pct + ' %</div>' +
        '<p><b>' + fmtPts(Q.correct) + ' / ' + total + '</b> ' + (o.partiel ? 'points' : exam ? 'bonnes réponses' : 'du premier coup') + '</p>' +
        (o.seuil && Q.mode !== 'cards'
          ? '<p class="seuil ' + (reussi ? 'good' : 'bad') + '">' + (reussi
              ? 'Seuil de ' + o.seuil + ' % atteint'
              : 'Seuil de ' + o.seuil + ' % non atteint : il manque ' +
                fmtPts(total * o.seuil / 100 - Q.correct) + ' point(s)') + '</p>'
          : '') +
        (relire ? '<div class="relire"><b>À relire</b><ul>' + relire + '</ul></div>' : '<p>Aucune erreur dans cette série.</p>') +
        '<p class="demain">' + (demain ? 'Demain : ' + pl(demain, 'question') + ' à revoir.' : 'Rien à revoir demain.') + '</p>' +
        '<div class="q-actions">' + boutons + '</div>' +
      '</div>' + revue;
    var retour = Q.retour, chap = Q.chapTest;
    document.getElementById('e-smart').onclick = function () {
      if (retour >= 0) testerChapitre(chap, retour); else if (Q.fin) Q.fin(true); else start('smart');
    };
    document.getElementById('e-again').onclick = quit;
    if (suivant >= 0) document.getElementById('e-suite').onclick = function () { quit(); showSection(suivant); };
    peindreMaitrise();
    hautQcm();
  }

  /* ---------- Lire, se cacher les mots, se tester ---------- */
  /* Dans le plan : pourcentage de questions sues, à la place de la coche « chapitre ouvert ». */
  function peindreMaitrise() {
    if (!Q.src || !SECTIONS.length) return;
    var h = Memoire.lire(Q.src.cle);
    Object.keys(Q.chapters).forEach(function (c) {
      var t = document.getElementById('ch' + c), sec = t && t.closest('.section-content');
      if (!sec) return;
      var e = etatChapitre(h, c), k = SECTIONS.map(function (g) { return g.el; }).indexOf(sec);
      var a = document.querySelector('#toc a.tab-link[data-idx="' + k + '"]');
      if (a) {
        var m = a.querySelector('.su') || a.appendChild(el('span', 'su'));
        m.textContent = e.vues ? e.p + ' %' : '';
        m.title = e.vues ? pl(e.sues, 'question sue', 'questions sues') + ' sur ' + e.n : '';
        a.classList.toggle('note', !!e.vues);
      }
      var p = sec.querySelector('.tester small');
      if (p) p.textContent = e.vues ? pl(e.sues, 'sue') + ' sur ' + e.n + (e.dues ? ' · ' + e.dues + ' à revoir' : '')
                                    : pl(Math.min(N_TEST, e.n), 'question') + ' pour vérifier ce que tu as retenu';
    });
  }
  function setupChapitres() {
    SECTIONS.forEach(function (g, i) {
      var h2 = g.el.querySelector(':scope > h2');
      if (!h2 || g.el.querySelector('#qcm')) return;
      var m = h2.id.match(/^ch(\w+)$/), c = m && m[1];
      if (c && Q.src && Q.all.some(function (q) { return String(q.ch) === c; })) {
        var t = el('div', 'tester', '<div><b>Avant de passer à la suite</b><small></small></div><button class="btn primary" type="button">Me tester sur ce chapitre</button>');
        t.querySelector('button').onclick = function () { testerChapitre(c, i); };
        g.el.insertBefore(t, g.el.querySelector('.sec-nav'));
      }
      setupCaches(g.el, h2);
    });
    peindreMaitrise();
  }
  /* « Cacher les mots-clés » : les mots en gras du chapitre deviennent des barres à découvrir. */
  function setupCaches(sec, h2) {
    var mots = Array.prototype.filter.call(sec.querySelectorAll('b, strong'), function (b) {
      return b.textContent.trim().length > 1 && !b.closest('button, a, summary, label, h1, h2, h3, h4, h5, th, svg, .t, .viz, .vz-recite, .tester, .sec-nav, .scene') &&
        !b.parentElement.closest('b, strong') && !(b.parentElement.classList.contains('step') && b === b.parentElement.firstElementChild);
    });
    if (mots.length < 4) return;
    var bar = el('div', 'caches', '<button class="btn" type="button" aria-pressed="false">Cacher les mots-clés</button><small aria-live="polite"></small>');
    h2.parentNode.insertBefore(bar, h2.nextSibling);
    var bt = bar.querySelector('button'), info = bar.querySelector('small'), on = false;
    function compter() {
      var n = mots.filter(function (b) { return b.classList.contains('cache'); }).length;
      info.textContent = !on ? '' : n ? 'Retrouve chaque mot, puis touche la barre. Reste ' + n + '.' : 'Tout est découvert.';
    }
    function decouvrir(b) {
      b.classList.remove('cache'); b.classList.add('trouve');
      ['role', 'tabindex', 'aria-label'].forEach(function (a) { b.removeAttribute(a); });
      compter();
    }
    bt.onclick = function () {
      on = !on;
      bt.setAttribute('aria-pressed', on);
      bt.textContent = on ? 'Tout montrer' : 'Cacher les mots-clés';
      mots.forEach(function (b) {
        b.classList.remove('trouve');
        b.classList.toggle('cache', on);
        if (on) { b.setAttribute('role', 'button'); b.tabIndex = 0; b.setAttribute('aria-label', 'Mot caché, à découvrir'); }
        else ['role', 'tabindex', 'aria-label'].forEach(function (a) { b.removeAttribute(a); });
      });
      compter();
    };
    sec.addEventListener('click', function (e) {
      var b = e.target.closest('.cache');
      if (b) { e.preventDefault(); e.stopPropagation(); decouvrir(b); }
    }, true);
    sec.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('cache')) {
        e.preventDefault(); e.stopPropagation();
        var k = mots.indexOf(e.target);
        decouvrir(e.target);
        for (var j = k + 1; j < mots.length; j++) if (mots[j].classList.contains('cache')) { mots[j].focus(); break; }
      }
    }, true);
  }

  /* ---------- Revoir dans la fiche, puis revenir au QCM ---------- */
  var retourQcm = null;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-revoir]');
    if (!a) return;
    e.preventDefault();
    var cible = a.getAttribute('data-revoir');
    for (var i = 0; i < SECTIONS.length; i++) {
      if (SECTIONS[i].el.querySelector('#qcm')) retourQcm = i;
    }
    for (var k = 0; k < SECTIONS.length; k++) {
      if (SECTIONS[k].el.querySelector('#' + cible)) { showSection(k, cible); break; }
    }
    var b = document.getElementById('back-qcm');
    if (!b) {
      b = el('button', 'btn primary back-qcm', 'Retour au QCM');
      b.id = 'back-qcm';
      b.onclick = function () { if (retourQcm !== null) showSection(retourQcm); b.remove(); };
      document.body.appendChild(b);
    }
  });

  /* ---------- Clavier ---------- */
  document.addEventListener('keydown', function (e) {
    var run = document.getElementById('qcm-run');
    if (!run || run.classList.contains('hidden')) return;
    var act = document.activeElement;
    if (act && (act.tagName === 'INPUT' && act.type !== 'radio' && act.type !== 'checkbox' || act.tagName === 'SELECT' || act.tagName === 'TEXTAREA')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key.toLowerCase();

    if (Q.vue === 'cards') {
      /* Un autre bouton a le focus : Entrée et Espace lui reviennent. */
      if (!Q.validated && (k === 'enter' || k === ' ') && !(act && act.tagName === 'BUTTON' && act.id !== 'q-reveal')) { e.preventDefault(); revealCard(); }
      else if (Q.validated && '123'.indexOf(k) !== -1) { e.preventDefault(); rateCard(['su', 'doute', 'faux'][+k - 1]); }
      return;
    }
    if (k === 'h' && Q.mode !== 'exam' && !Q.validated) { e.preventDefault(); validate(true); return; }
    if (k === 'enter') {
      if (act && act.tagName === 'BUTTON' && act.id !== 'q-next' && act.id !== 'q-validate') return;
      e.preventDefault();
      if (!Q.validated) { var v = document.getElementById('q-validate'); if (v && !v.disabled) validate(false); }
      else next();
      return;
    }
    /* 1-4 ou A-D : coche la proposition affichée à cette position. */
    var pos = '1234'.indexOf(k) !== -1 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    if (pos === -1 || Q.validated) return;
    var opt = document.querySelectorAll('#q-opts .opt input')[pos];
    if (!opt) return;
    e.preventDefault();
    opt.checked = Q.serie[Q.idx]._s.mono ? true : !opt.checked;
    syncOpts();
  });

  /* ================= Menu des chapitres sur écran étroit =================
     Sous 1080 px, la barre latérale est masquée : un bouton « ☰ Chapitres » l'ouvre
     en tiroir, fermé par un choix, un clic à côté ou Échap. */
  function setupDrawer() {
    var side = document.querySelector('.sidebar');
    if (!side || !SECTIONS.length) return;
    var b = document.querySelector('.toc-toggle'), avant = null;
    function ouvrir(v) {
      document.body.classList.toggle('toc-open', v);
      b.setAttribute('aria-expanded', v);
      if (v) { avant = document.activeElement; side.querySelector('.fermer').focus(); }
      else if (avant) { avant.focus(); avant = null; }
    }
    var outils = el('div', 'side-outils',
      '<button class="btn" data-o="theme">' + ic('theme') + 'Thème</button>' +
      '<button class="btn" data-o="impr">' + ic('imprimer') + 'Imprimer</button>' +
      '<button class="outil fermer" aria-label="Fermer le plan">' + ic('fermer') + '</button>');
    outils.querySelector('[data-o=theme]').onclick = function () { toggleTheme(); };
    outils.querySelector('[data-o=impr]').onclick = function () { ouvrir(false); window.print(); };
    outils.querySelector('.fermer').onclick = function () { ouvrir(false); };
    side.insertBefore(outils, side.firstChild);
    b.onclick = function (e) { e.stopPropagation(); ouvrir(true); };
    var fond = el('div', 'toc-fond');
    fond.onclick = function () { ouvrir(false); };
    document.body.appendChild(fond);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.body.classList.contains('toc-open')) ouvrir(false);
    });
  }

  /* ================= Barre du haut =================
     Le HTML ne porte que la marque (lien vers l'accueil) et, s'il y a lieu, le champ de
     recherche. Le reste est construit ici : une page ajoutée au catalogue apparaît dans la
     barre de toutes les pages du cours, sans rien modifier d'autre. */
  var NOMS = { fiche: 'Fiche', atelier: 'Atelier', attestation: 'Attestation' };
  function liensCours() {
    var ici = PAGE.split('/'), cours = (window.CATALOGUE || []).filter(function (c) { return c.dossier === ici[0]; })[0];
    if (!cours) return [];
    var liens = [];
    cours.ressources.forEach(function (r) {
      var nom = NOMS[r.type] || (r.page === 'points-examen.html' ? 'Signaux d’examen' : r.titre);
      liens.push({ nom: nom, href: r.page, page: r.page.replace(/\.html$/, ''), qcm: false });
      if (r.qcm && r.type === 'fiche') liens.push({ nom: 'QCM', href: r.page + '#qcm', page: r.page.replace(/\.html$/, ''), qcm: true });
    });
    return liens.length > 1 ? liens : [];
  }
  function marquerNav() {
    var page = PAGE.split('/')[1], auQcm = current >= 0 && !!SECTIONS[current].el.querySelector('#qcm');
    document.querySelectorAll('.cours-nav a').forEach(function (a) {
      var aSonQcm = document.querySelector('.cours-nav a[data-qcm="1"][data-page="' + page + '"]');
      var oui = a.dataset.page ? a.dataset.page === page && (a.dataset.qcm === '1') === (auQcm && !!aSonQcm) : a.hasAttribute('data-ici');
      if (oui) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  function outil(cls, icone, titre, action) {
    var b = el('button', 'outil ' + cls, ic(icone));
    b.type = 'button'; b.title = titre; b.setAttribute('aria-label', titre); b.onclick = action;
    return b;
  }
  function setupBar() {
    var bar = document.querySelector('.topbar');
    if (!bar) return;
    var plan = !!document.getElementById('toc'), champ = document.getElementById('search');
    /* Pas de raccourci clavier affiché sur un écran tactile. */
    if (window.matchMedia && matchMedia('(hover: none), (max-width: 700px)').matches)
      bar.querySelectorAll('input[type=search]').forEach(function (i) { i.placeholder = i.placeholder.replace(/\s*\(.*$/, ''); });
    document.body.classList.toggle('avec-plan', plan);
    var liens = liensCours();
    var sousTitre = bar.querySelector('.brand small');
    if (sousTitre && /\/fiche$/.test(PAGE)) (window.CATALOGUE || []).forEach(function (c) {
      if (c.dossier === PAGE.split('/')[0]) sousTitre.textContent = c.titre;
    });
    if (liens.length) {
      var nav = el('nav', 'cours-nav', liens.map(function (l) {
        return '<a href="' + l.href + '" data-page="' + l.page + '" data-qcm="' + (l.qcm ? 1 : 0) + '"><span>' + l.nom + '</span></a>';
      }).join(''));
      nav.setAttribute('aria-label', 'Pages du cours');
      bar.insertBefore(nav, bar.children[1] || null);
      var bas = nav.cloneNode(true);
      bas.classList.add('bas');
      bar.parentNode.insertBefore(bas, bar.nextSibling);
      /* Dans la fiche, passer de la lecture au QCM ne recharge pas la page. */
      [nav, bas].forEach(function (n) { n.addEventListener('click', function (e) {
        var a = e.target.closest('a'), page = PAGE.split('/')[1];
        if (!a || a.dataset.page !== page || !SECTIONS.length) return;
        e.preventDefault();
        var k = -1;
        SECTIONS.forEach(function (g, i) { if (g.el.querySelector('#qcm')) k = i; });
        if (a.dataset.qcm === '1') { if (current !== k) lecture = current; showSection(k); }
        else if (current === k) showSection(lecture);
      }); });
    } else if (!bar.querySelector('.cours-nav')) bar.insertBefore(el('div', 'spacer'), bar.children[1] || null);
    if (champ) {
      champ.setAttribute('aria-label', 'Rechercher dans la fiche');
      bar.appendChild(outil('search-toggle', 'chercher', 'Rechercher dans la fiche', function () {
        document.body.classList.add('cherche'); champ.focus();
      }));
    }
    bar.appendChild(outil('theme', 'theme', 'Thème clair ou sombre', function () { toggleTheme(); }));
    if (plan) {
      bar.appendChild(outil('impr', 'imprimer', 'Imprimer ou enregistrer en PDF', function () { window.print(); }));
      var t = outil('toc-toggle', 'plan', 'Afficher les chapitres', null);
      t.setAttribute('aria-expanded', 'false');
      bar.appendChild(t);
    }
    marquerNav();
  }
  var lecture = 0;   // chapitre où revenir en quittant le QCM par « Fiche »

  /* Un grand schéma garde sa taille sur téléphone : il défile sur le côté au lieu de
     rétrécir jusqu'à devenir illisible (voir .vz-defile dans core.css). */
  function envelopperSchemas() {
    document.querySelectorAll('.viz > svg, figure > svg, .svgbox > svg').forEach(function (s) {
      if (!s.viewBox || s.viewBox.baseVal.width < 600) return;
      var d = el('div', 'vz-defile');
      d.tabIndex = 0;
      d.setAttribute('role', 'group');
      d.setAttribute('aria-label', 'Schéma, à faire défiler sur le côté si besoin');
      s.parentNode.insertBefore(d, s);
      d.appendChild(s);
    });
  }

  /* ================= Init ================= */
  /* Un autre appareil a avancé (synchro.js) : les compteurs suivent, jamais pendant une série. */
  document.addEventListener('progression', function () {
    paintProgress();
    var reglage = document.getElementById('qcm-setup');
    if (!Q.src || !reglage) return;
    if (!reglage.classList.contains('hidden') && !reglage.contains(document.activeElement)) renderSetup();
    peindreMaitrise();
  });

  document.addEventListener('DOMContentLoaded', function () {
    /* Le mode onglets ne s'applique qu'aux pages de cours, reconnaissables à leur
       conteneur de menu #toc. La page d'accueil reste une page simple et défilante. */
    if (document.getElementById('toc')) buildSections();
    setupBar();
    envelopperSchemas();
    document.querySelectorAll('div.key-points').forEach(function (d) { d.setAttribute('role', 'list'); });
    if (SECTIONS.length) {
      buildMenu();
      setupDrawer();
      var side = document.querySelector('.sidebar');
      if (side) {
        var p = el('div', 'read-progress');
        p.innerHTML = '<div class="progress"><i id="read-bar"></i></div><small id="read-lab"></small>';
        side.insertBefore(p, side.firstChild);
      }
      /* Le nombre total de chapitres permet à l'accueil d'afficher « 8 / 17 lus ». */
      localStorage.setItem('majcyb.secs.' + PAGE, String(SECTIONS.length));
      setupChapitres();
      openFromHash();
      paintProgress();
    }
    setupPicks();
    setupMaps();
    setupRecite();
    setupSearch();
    setupTop();
    window.addEventListener('hashchange', openFromHash);
    /* À l'arrivée par un lien direct, le navigateur fait défiler de lui-même jusqu'à l'ancre et
       cache le haut du chapitre : on y revient, sauf pour une sous-partie. */
    window.addEventListener('load', function () {
      var t = document.getElementById(location.hash.slice(1));
      if (SECTIONS.length && t && t.tagName !== 'H3') setTimeout(function () { window.scrollTo(0, 0); }, 0);
    });
  });
})();
