/* Mon QG — espaces thématiques. En phase 1, ils regroupent déjà les tâches, rendez-vous et objectifs
   de leur domaine. Leurs outils spécifiques arriveront dans les phases suivantes. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store;

  const SPACES = {
    freya: { title: 'Freya', eyebrow: 'Professionnel', icon: 'sparkle', domains: ['freya-salon', 'freya-formation'], phase: 2,
      tabs: [
        { id: 'salon', label: 'Le salon', domains: ['freya-salon'], extras: true, coming: [] },
        { id: 'formation', label: 'La formation', domains: ['freya-formation'], coming: ['Sessions de formation, inscriptions, objectifs commerciaux', 'Supports pédagogiques et projets de développement'] },
        { id: 'reseaux', label: 'Les réseaux', domains: ['freya-reseaux'], extras: 'freya-reseaux', coming: [] }
      ],
      coming: [] },
    maison: { title: 'Maison et travaux', eyebrow: 'Foyer', icon: 'home', domains: ['maison'], phase: 2,
      tabs: [
        { id: 'chantiers', label: 'Chantiers', domains: [], extras: 'maison-chantiers', coming: [] },
        { id: 'menage', label: 'Ménage et tâches', domains: ['maison'], extras: 'maison', goals: false, coming: [] }
      ],
      coming: [] },
    famille: { title: 'Famille', eyebrow: 'Foyer', icon: 'users', domains: ['famille'], phase: 2,
      coming: ['Démarches des enfants, événements importants', 'Partage réel avec ton conjoint (comptes séparés) en phase 4'] },
    cuisine: { title: 'Cuisine', eyebrow: 'Foyer', icon: 'pot', domains: ['cuisine'], phase: 3,
      tabs: [
        { id: 'menus', label: 'Menus', domains: [], extras: 'cuisine-menus', coming: [] },
        { id: 'recettes', label: 'Recettes', domains: [], extras: 'cuisine-recettes', coming: [] }
      ],
      coming: [] },
    finances: { title: 'Finances', eyebrow: 'Budget', icon: 'wallet', domains: [], phase: 3,
      coming: [] },
    bienetre: { title: 'Bien-être', eyebrow: 'Pour toi', icon: 'leaf', domains: ['bienetre'], phase: 2,
      coming: ['Routines de renforcement musculaire, marche facultative', 'Équitation reprise depuis l’agenda'] }
  };

  Object.keys(SPACES).forEach((key) => {
    const sp = SPACES[key];
    QG.views[key] = {
      render(params) {
        const st = S.state; const today = U.today();
        params = params || {};
        const tab = sp.tabs ? (sp.tabs.find((t) => t.id === params.onglet) || sp.tabs[0]) : null;
        const domains = tab ? tab.domains : sp.domains;
        const coming = tab ? tab.coming : sp.coming;
        const inDom = (x) => domains.includes(x.domainId);
        const tasks = st.tasks.filter((t) => inDom(t) && t.status !== 'terminee' && !S.isWorksTask(t, st))
          .sort((a, b) => ([a.dueDate, a.plannedDate].filter(Boolean).sort()[0] || '9999').localeCompare([b.dueDate, b.plannedDate].filter(Boolean).sort()[0] || '9999'));
        const upcoming = [];
        for (let i = 0; i < 14; i++) {
          const d = U.addDays(today, i);
          QG.recur.eventsOn(st, d).filter(inDom).forEach((e) => upcoming.push({ d, e }));
        }
        const withGoals = !(tab && tab.goals === false);
        const projects = S.goals(st).filter((p) => inDom(p) && p.status !== 'termine');
        const taskBlock = (domId) => {
          const list = tasks.filter((t) => t.domainId === domId);
          const dom = S.domain(domId);
          return `<section class="card">
            <header class="card-head"><h2>${ui.icon('list')}${domains.length > 1 ? U.esc(dom ? dom.name : domId) : 'Tâches'}</h2>
              <button type="button" class="btn btn-soft btn-sm" data-action="new-task" data-domain="${domId}">${ui.icon('plus')}Tâche</button></header>
            ${list.length ? `<ul class="tcards tcards-grid">${list.map((t) => QG.taskCard(t)).join('')}</ul>` : '<p class="muted">Aucune tâche en cours.</p>'}
          </section>`;
        };
        return `
          ${ui.pageHead({ eyebrow: tab ? sp.title : sp.eyebrow, title: U.esc(tab ? tab.label : sp.title), stats: domains.length ? [
            { n: tasks.length, label: tasks.length > 1 ? 'tâches' : 'tâche', tone: 'today', href: '#/taches' + (domains.length === 1 ? '?domaine=' + domains[0] : '') },
            { n: upcoming.length, label: 'rdv 14 j.', tone: 'sort', href: '#/agenda' }].concat(!withGoals ? [] : [
            { n: projects.length, label: projects.length > 1 ? 'objectifs' : 'objectif', tone: 'done', href: '#/objectifs' }]) : [],
            actions: domains.length ? `<button type="button" class="tq-go" data-action="new-task" data-domain="${domains[0]}" aria-label="Nouvelle tâche" title="Nouvelle tâche">${ui.icon('plus')}</button>` : '' })}
          ${''}
          ${(() => { const k = !tab ? key : tab.extras === true ? key : tab.extras; return k && QG.spaceExtras && QG.spaceExtras[k] ? QG.spaceExtras[k](params) : ''; })()}
          ${tab && tab.intro ? `<section class="card card-pastel"><p class="lead-text">${U.esc(tab.intro)}</p>
            ${!domains.length && coming.length ? `<h2 class="sub-title">Bientôt ici</h2><ul class="plain-list">${coming.map((c) => `<li>${U.esc(c)}</li>`).join('')}</ul>` : ''}</section>` : ''}
          ${!domains.length ? '' : `<div class="space-grid">
            <div class="col-main">${domains.map(taskBlock).join('')}</div>
            <aside class="col-side">
              <section class="card">
                <header class="card-head"><h2>${ui.icon('calendar')}Prochains rendez-vous</h2></header>
                ${upcoming.length ? `<ul class="mini-list">${upcoming.slice(0, 8).map(({ d, e }) => `<li><span class="mini-time">${U.esc(U.cap(U.fmtShort(d)))}${e.allDay ? '' : ' · ' + e.start}</span><button type="button" class="link-btn" data-action="event-edit" data-id="${e.id}" data-date="${d}">${U.esc(e.title)}</button></li>`).join('')}</ul>` : '<p class="muted">Rien dans les 14 prochains jours.</p>'}
              </section>
              ${withGoals ? `<section class="card">
                <header class="card-head"><h2>${ui.icon('target')}Objectifs</h2><a class="btn-link" href="#/objectifs">Tous</a></header>
                ${projects.length ? `<ul class="mini-list proj-mini">${projects.map((p) => { const pr = S.projectProgress(p); return `<li><button type="button" class="link-btn" data-action="project-edit" data-id="${p.id}">${U.esc(p.name)}</button><div class="progress" aria-label="Avancement ${pr} %"><span style="width:${pr}%"></span></div></li>`; }).join('')}</ul>` : '<p class="muted">Aucun objectif dans cet espace.</p>'}
              </section>` : ''}
              ${coming.length ? `<section class="card card-pastel">
                <header class="card-head"><h2>${ui.icon('seedling')}Bientôt ici</h2></header>
                <ul class="plain-list">${coming.map((c) => `<li>${U.esc(c)}</li>`).join('')}</ul>
              </section>` : ''}
            </aside>
          </div>`}`;
      },
      mount(root, params) {
        const tab = sp.tabs ? (sp.tabs.find((t) => t.id === (params || {}).onglet) || sp.tabs[0]) : null;
        const k = !tab ? key : tab.extras === true ? key : tab.extras;
        if (k && QG.spaceMounts && QG.spaceMounts[k]) QG.spaceMounts[k](root, params || {});
      }
    };
  });
})(window.QG);
