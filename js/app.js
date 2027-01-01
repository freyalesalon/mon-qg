/* Mon QG — démarrage, navigation et actions globales. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui;
  QG.views = QG.views || {};
  QG.actions = QG.actions || {};

  // Une entrée par page (plus d'onglets) : sub = valeur du paramètre qui distingue la page.
  const NAV = [
    { id: 'aujourdhui', label: "Aujourd'hui", icon: 'sun' },
    { id: 'taches', label: 'Mes tâches', icon: 'list' },
    { id: 'salon', label: 'Le salon', icon: 'polish', group: 'mon travail', route: 'freya', sub: 'salon', href: '#/freya?onglet=salon' },
    { id: 'formation', label: 'La formation', icon: 'school', group: 'mon travail', route: 'freya', sub: 'formation', href: '#/freya?onglet=formation' },
    { id: 'reseaux', label: 'Les réseaux', icon: 'cam', group: 'mon travail', route: 'freya', sub: 'reseaux', href: '#/freya?onglet=reseaux' },
    { id: 'bienetre', label: 'Bien-être', icon: 'leaf', group: 'mon rythme' },
    { id: 'chantiers', label: 'Chantiers', icon: 'home', group: 'la maison', route: 'maison', sub: 'chantiers', href: '#/maison?onglet=chantiers' },
    { id: 'menage', label: 'Ménage', icon: 'broom', group: 'la maison', route: 'maison', sub: 'menage', href: '#/maison?onglet=menage' },
    { id: 'famille', label: 'Famille', icon: 'users', group: 'la maison' },
    { id: 'menus', label: 'Menus', icon: 'pot', group: 'la maison', route: 'cuisine', sub: 'menus', href: '#/cuisine?onglet=menus' },
    { id: 'recettes', label: 'Recettes', icon: 'book', group: 'la maison', route: 'cuisine', sub: 'recettes', href: '#/cuisine?onglet=recettes' },
    { id: 'batterie', label: 'Batterie', icon: 'drum', member: true },   // page du conjoint ; pour la personne principale, c'est une carte des Finances
    { id: 'finances', label: 'Finances', icon: 'wallet', group: 'la maison' },
    { id: 'objectifs', label: 'Mes objectifs', icon: 'target', group: 'mes rêves', route: 'objectifs', sub: '' },
    { id: 'vision', label: 'Vision board', icon: 'heart', group: 'mes rêves', route: 'objectifs', sub: 'vision', href: '#/objectifs?vue=vision' },
    { id: 'envies', label: 'Nos envies', icon: 'plane', group: 'mes rêves', route: 'objectifs', sub: 'envies', href: '#/objectifs?vue=envies' },
    { id: 'reglages', label: 'Réglages', icon: 'settings', group: ' ' }
  ];
  const MOBILE = ['aujourdhui', 'taches', 'salon', 'objectifs'];
  // Menu d'un membre invité : l'agenda, les repas et la maison, sans le travail ni l'espace perso de la personne principale.
  const MEMBER = ['aujourdhui', 'taches', 'menus', 'recettes', 'envies', 'famille', 'menage', 'chantiers', 'batterie', 'reglages'];
  const MEMBER_MOBILE = ['aujourdhui', 'taches', 'menus', 'recettes'];
  QG.isMember = () => !!(QG.sync && QG.sync.isMember());
  const nav = () => (QG.isMember() ? MEMBER.map((id) => { const n = NAV.find((x) => x.id === id); return Object.assign({}, n, id === 'aujourdhui' ? { label: 'Agenda', icon: 'calendar' } : id === 'envies' ? { group: 'ensemble' } : id === 'menus' || id === 'recettes' ? { group: 'la cuisine' } : id === 'batterie' ? { group: 'mon rythme' } : {}); }) : NAV.filter((n) => !n.member));
  const closed = (n, p) => QG.isMember() && (['freya', 'finances', 'bienetre', 'insta'].includes(n) || (n === 'objectifs' && p.vue !== 'envies'));
  QG.NAV = NAV;

  QG.route = { name: 'aujourdhui', params: {} };
  const parseHash = () => {
    const h = (location.hash || '').replace(/^#\/?/, '');
    const [name, qs] = h.split('?');
    const params = {};
    (qs || '').split('&').filter(Boolean).forEach((kv) => { const [k, v] = kv.split('='); params[k] = decodeURIComponent(v || ''); });
    const n = name === 'agenda' || name === 'planner' ? 'aujourdhui' : name;   // agenda fusionné dans Aujourd'hui
    if (closed(n, params)) return { name: 'aujourdhui', params: {} };
    return { name: QG.views[n] ? n : 'aujourdhui', params };
  };
  QG.go = (name, params = {}) => {
    const qs = Object.keys(params).filter((k) => params[k] != null && params[k] !== '').map((k) => `${k}=${encodeURIComponent(params[k])}`).join('&');
    const target = '#/' + name + (qs ? '?' + qs : '');
    if (location.hash === target) QG.render(); else location.hash = target;
  };

  const shell = () => {
    const S = QG.store;
    const st = S.state;
    const cur = st.settings.currentPerson;
    const navItem = (n, cls = '') => `
      <a href="${n.href || '#/' + n.id}" class="nav-item ${cls}" data-nav="${n.id}">
        ${ui.icon(n.icon)}<span>${U.esc(n.label)}</span>
      </a>`;
    document.getElementById('sidebar').innerHTML = `
      <div class="brand"><span class="brand-mark">${ui.icon('sparkle')}</span><span class="brand-name">Mon QG</span></div>
      <nav aria-label="Navigation principale">${nav().map((n, i, l) => (n.group && n.group !== (l[i - 1] || {}).group ? `<p class="nav-group">${U.esc(n.group.trim())}</p>` : '') + navItem(n)).join('')}</nav>
      <div class="sidebar-foot">
        <label class="person-switch">
          <span>Je suis</span>
          ${ui.select('person', ui.adultOptions(), cur, 'data-change="switch-person" aria-label="Personne affichée"')}
        </label>
      </div>`;
    document.getElementById('bottombar').innerHTML = `
      ${(QG.isMember() ? MEMBER_MOBILE : MOBILE).map((id) => { const n = nav().find((x) => x.id === id); return `<a href="${n.href || '#/' + id}" class="tab" data-nav="${id}">${ui.icon(n.icon)}<span>${U.esc(n.short || n.label)}</span></a>`; }).join('')}
      <button type="button" class="tab" data-action="open-more" aria-label="Autres espaces">${ui.icon('menu')}<span>Plus</span></button>`;
  };

  const highlightNav = () => {
    const r = QG.route; const navOf = (id) => NAV.find((x) => x.id === id);
    const subOf = (n) => (n.route === 'objectifs' ? r.params.vue || '' : r.params.onglet);
    const tabsOf = (route) => NAV.filter((x) => x.route === route);
    document.querySelectorAll('[data-nav]').forEach((a) => {
      const n = navOf(a.dataset.nav); if (!n) return;
      let on;
      if (n.route) { const sub = subOf(n); const sibs = tabsOf(n.route); on = r.name === n.route && (sub ? sub === n.sub : n === sibs[0] || n.sub === ''); if (r.name === n.route && sub && !sibs.some((x) => x.sub === sub)) on = n === sibs[0]; }
      else on = r.name === n.id;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  };

  QG.render = () => {
    const S = QG.store;
    QG.route = parseHash();
    const view = QG.views[QG.route.name];
    document.documentElement.dataset.theme = S.state.settings.theme === 'sombre' ? 'sombre' : 'clair';
    document.documentElement.dataset.motion = S.state.settings.motion || 'auto';
    document.documentElement.dataset.titlefont = S.state.settings.titleFont || 'playfair';
    shell();
    const main = document.getElementById('view');
    const y = window.scrollY;
    const sameView = main.dataset.view === QG.route.name;
    let banner = '';
    if (S.loadError) banner += `<div class="banner banner-error">${ui.icon('alert')}<span>${U.esc(S.loadError)}</span></div>`;
    else if (S.readOnly) banner += `<div class="banner banner-error">${ui.icon('alert')}<span>Mode lecture seule : les modifications ne sont pas enregistrées.</span></div>`;
    main.innerHTML = banner + view.render(QG.route.params);
    main.dataset.view = QG.route.name;
    if (view.mount) view.mount(main, QG.route.params);
    if (QG.visionImg) QG.visionImg.fill(main);   // images perso (vision board, humeurs)
    document.title = `${(NAV.find((n) => n.id === QG.route.name) || {}).label || 'Mon QG'} · Mon QG`;
    highlightNav();
    if (sameView) window.scrollTo(0, y); else window.scrollTo(0, 0);
  };

  // ---- Actions globales (déclenchées par data-action="…") ----
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const fn = QG.actions[el.dataset.action];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (!el) return;
    const fn = QG.actions[el.dataset.change];
    if (fn) fn(el, e);
  });

  QG.actions['switch-person'] = (el) => {
    QG.store.state.settings.currentPerson = el.value;
    QG.store.commit();
  };

  QG.actions['open-more'] = () => {
    ui.modal({
      title: 'Tous les espaces',
      body: `<div class="more-grid">${nav().map((n) => `<a href="${n.href || '#/' + n.id}" class="more-item" data-more="1">${ui.icon(n.icon)}<span>${U.esc(n.label)}</span></a>`).join('')}</div>
        <label class="field" style="margin-top:1.25rem"><span class="field-label">Je suis</span>${ui.select('person', ui.adultOptions(), QG.store.state.settings.currentPerson, 'data-change="switch-person"')}</label>`,
      onMount: (m) => m.querySelectorAll('[data-more]').forEach((a) => a.addEventListener('click', () => ui.closeModal()))
    });
  };

  // ---- Ajout rapide (bouton +) ----
  QG.actions['quick-add'] = (el) => {
    const preset = el && el.dataset ? Object.assign({}, el.dataset) : {};
    ui.modal({
      title: 'Ajout rapide',
      body: `
        <form class="quick-form" id="quick-form">
          <input class="qa-title" name="title" type="text" autocomplete="off" placeholder="Qu’as-tu en tête ?" aria-label="Qu'as-tu en tête ?" required>
          <p class="field-hint">Le titre suffit. Les bulles sont facultatives : domaine, jour, taille, étoile (dans mes 3 du jour).</p>
          <div class="tq tq-modal">${QG.quickBubbles({ domain: preset.domain || '', when: preset.today ? 'today' : '' })}</div>
        </form>`,
      actions: [
        { label: 'Plus de détails…', run: (m) => { const d = ui.formData(m); ui.closeModal(); QG.taskEditor.open(null, Object.assign({ title: d.title, domainId: d.domainId || null, size: d.size || null }, ui.readQuick(d))); return false; } },
        { label: 'Ajouter', kind: 'primary', run: (m) => submitQuick(m) }
      ],
      onMount: (m) => m.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); if (submitQuick(m) !== false) ui.closeModal(); })
    });
  };
  const submitQuick = (m) => {
    const d = ui.formData(m);
    if (!d.title.trim()) { m.querySelector('[name=title]').focus(); return false; }
    const t = QG.store.addTask(Object.assign({
      title: d.title, domainId: d.domainId || null, inbox: !d.domainId, size: d.size || null,
      ownerId: QG.store.state.settings.currentPerson
    }, ui.readQuick(d)));
    ui.toast('Tâche ajoutée', 'success', { label: 'Détails', run: () => QG.taskEditor.open(t.id) });
    return true;
  };

  // Raccourci clavier « n » pour ajouter rapidement.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey && !/input|textarea|select/i.test(document.activeElement.tagName) && !document.querySelector('#modal-root.open')) {
      e.preventDefault(); QG.actions['quick-add']();
    }
  });

  // ---- Démarrage ----
  QG.start = () => {
    const S = QG.store;
    S.load();
    S.onChange(QG.render);
    let wh = null; S.onChange(() => { clearTimeout(wh); wh = setTimeout(() => QG.workHours && QG.workHours.update(), 1500); });
    window.addEventListener('hashchange', QG.render);
    // Si l'application est ouverte dans deux onglets, on recharge les données de l'autre onglet
    // au lieu de les écraser.
    window.addEventListener('storage', (e) => {
      if (e.key !== S.KEY || !e.newValue) return;
      try { S.state = S.migrate(JSON.parse(e.newValue)); QG.render(); ui.toast('Données mises à jour depuis un autre onglet'); } catch (err) { /* ignoré */ }
    });
    // Changement de jour pendant que l'application reste ouverte.
    let day = U.today();
    let night = QG.evening.night();
    setInterval(() => {
      if (U.today() !== day) { day = U.today(); night = QG.evening.night(); QG.render(); return; }
      // La checklist du soir apparaît ou disparaît toute seule, sans interrompre une saisie.
      const f = document.activeElement; const busy = (f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) || document.querySelector('#modal-root [role=dialog]');
      if (QG.evening.night() !== night && !busy) { night = QG.evening.night(); if (QG.route.name === 'aujourdhui') QG.render(); }
    }, 60000);
    QG.render();
    // Agenda du salon : relu à chaque ouverture, puis au retour sur l'onglet après 30 min.
    const salon = () => {
      const F = QG.salonFeed; if (!F || !F.url()) return;
      F.lastTry = Date.now();
      F.refresh().then(() => { if (QG.workHours) QG.workHours.update(); if (['aujourdhui', 'agenda'].includes(QG.route.name) && !document.querySelector('.modal-backdrop, dialog[open]')) QG.render(); });
    };
    salon();
    // Synchronisation entre appareils (si un compte est connecté sur cet appareil).
    try { if (QG.sync) { QG.sync.init(); QG.sync.onStatus(() => { const f = document.activeElement; const typing = f && f.closest('#view') && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) && f.type !== 'checkbox'; if (!typing && QG.route.name === 'reglages' && !document.querySelector('.modal-backdrop, dialog[open]')) QG.render(); }); } } catch (e) { console.warn('Synchronisation indisponible', e); }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && QG.salonFeed && Date.now() - (QG.salonFeed.lastTry || 0) > 30 * 60000) salon();
    });
    if (S.state.meta.firstRun) {
      delete S.state.meta.firstRun; S.save();
      setTimeout(() => ui.modal({
        title: 'Bienvenue dans Mon QG',
        body: `<p class="lead-text">Tout ce que tu vois pour l'instant est un <strong>exemple fictif</strong> (étiquette « Exemple »), pour que tu puisses tester.</p>
          <ul class="plain-list">
            <li>Tes données restent <strong>uniquement dans ce navigateur</strong>, sur cet ordinateur. Rien n'est envoyé sur Internet.</li>
            <li>Quand tu es prête, va dans <strong>Réglages › Données fictives</strong> pour tout effacer d'un clic et commencer avec tes vraies informations.</li>
            <li>Pense à <strong>exporter une sauvegarde</strong> de temps en temps (Réglages › Sauvegarde).</li>
          </ul>`,
        actions: [{ label: "C'est parti", kind: 'primary' }]
      }), 300);
    }
  };
})(window.QG);
