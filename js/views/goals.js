/* Mon QG — objectifs et projets (sans limite de nombre). */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store;
  const STATUS = [{ value: 'actif', label: 'Actif' }, { value: 'en_pause', label: 'En pause' }, { value: 'termine', label: 'Terminé' }];

  const stepRow = (t, isNext) => {
    const done = t.status === 'terminee';
    const when = t.plannedDate || t.dueDate;
    return `<li class="step ${done ? 'is-done' : ''} ${isNext ? 'is-next' : ''}">
      <button type="button" class="check-btn ${done ? 'is-checked' : ''}" data-action="task-toggle" data-id="${t.id}" aria-pressed="${done}" aria-label="${done ? 'Décocher' : 'Cocher'} : ${U.esc(t.title)}">${ui.icon('check')}</button>
      <span class="step-text"><button type="button" class="link-btn step-title" data-action="task-edit" data-id="${t.id}">${U.esc(t.title)}</button>
        ${isNext ? '<span class="step-next">prochaine étape</span>' : ''}
        ${!done && when ? `<span class="chip chip-soft">${ui.icon('calendar')}${U.esc(U.relDay(when))}</span>` : ''}
        ${!done && t.ownerId !== S.state.settings.currentPerson ? `<span class="chip chip-soft">${U.esc(S.personName(t.ownerId))}</span>` : ''}</span>
      ${done ? '' : `<button type="button" class="icon-btn step-date ${when ? 'is-on' : ''}" data-action="step-date" data-id="${t.id}" aria-label="${when ? 'Changer la date' : 'Planifier'}" title="${when ? 'Changer la date' : 'Planifier : choisir le jour'}">${ui.icon('calendar')}</button>`}
    </li>`;
  };

  const projectCard = (p) => {
    const pr = S.projectProgress(p);
    const steps = S.projectSteps(p);
    const open = steps.filter((t) => t.status !== 'terminee');
    const done = steps.filter((t) => t.status === 'terminee');
    const next = S.nextStep(p);
    const left = p.dueDate ? U.diffDays(U.today(), p.dueDate) : null;
    return `
      <article class="card project-card">
        <header class="project-head">
          <div>
            <div class="task-meta">${ui.domainChip(p.domainId)}${p.dueDate ? `<span class="chip ${left != null && left < 0 ? 'chip-late' : ''}">${ui.icon('flag')}Avant le ${U.fmtDMY(p.dueDate)}${left != null && left >= 0 ? ` · dans ${U.plural(left, 'jour')}` : ''}</span>` : ''}${ui.demoBadge(p)}</div>
            <h2><button type="button" class="link-btn project-title" data-action="project-edit" data-id="${p.id}">${U.esc(p.name)}</button></h2>
            ${p.objective ? `<p class="muted">${U.esc(p.objective)}</p>` : ''}
          </div>
          <button type="button" class="icon-btn ${p.showOnHome ? 'is-on' : ''}" data-action="project-home" data-id="${p.id}" aria-pressed="${p.showOnHome}" aria-label="${p.showOnHome ? 'Ne plus afficher sur l’accueil' : 'Afficher sur l’accueil'}" title="${p.showOnHome ? 'Affiché sur l’accueil' : 'Afficher sur l’accueil'}">${ui.icon('sun')}</button>
        </header>
        ${steps.length ? `<div class="progress-row">
          <div class="progress" role="progressbar" aria-valuenow="${pr}" aria-valuemin="0" aria-valuemax="100" aria-label="Avancement"><span style="width:${pr}%"></span></div>
          <span class="progress-val">${done.length}/${steps.length} étapes</span>
        </div>` : ''}
        <ul class="step-list2">${open.map((t) => stepRow(t, next && t.id === next.id)).join('')}</ul>
        <form class="step-add" data-project="${p.id}">
          <input type="text" name="step" placeholder="${steps.length ? 'Ajouter une étape…' : 'Première étape : quelle est la toute première chose à faire ?'}" autocomplete="off" aria-label="Ajouter une étape à « ${U.esc(p.name)} »">
          <button type="submit" class="btn btn-soft btn-sm">Ajouter</button>
        </form>
        ${done.length ? `<details class="proj-tasks"><summary>${U.plural(done.length, 'étape faite', 'étapes faites')}</summary><ul class="step-list2">${done.map((t) => stepRow(t, false)).join('')}</ul></details>` : ''}
      </article>`;
  };

  QG.views.objectifs = {
    render(p) {
      const st = S.state;
      const tabs = '';   // pages séparées dans le menu
      if (p.vue === 'envies') { const w = st.famWishes.items.concat(st.wishes.items); return `${ui.pageHead({ eyebrow: 'à vivre', title: 'Nos envies', stats: [{ n: w.filter((x) => !x.done).length, label: 'à vivre', tone: 'today' }, { n: w.filter((x) => x.done).length, label: 'déjà vécues', tone: 'done' }] })}${tabs}${QG.wishesPage()}`; }
      if (p.vue === 'vision') return `${ui.pageHead({ eyebrow: 'cap', title: 'Vision board' })}${tabs}${QG.visionPage()}`;
      const statut = p.statut || 'actif';
      let list = S.goals(st).filter((x) => x.status === statut);
      if (p.domaine) list = list.filter((x) => x.domainId === p.domaine);
      list.sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
      const count = (s) => S.goals(st).filter((x) => x.status === s).length;
      const seg = (v, l) => `<a href="#/objectifs?statut=${v}${p.domaine ? '&domaine=' + p.domaine : ''}" class="seg ${statut === v ? 'active' : ''}">${l} <span class="seg-count">${count(v)}</span></a>`;
      return `
        ${ui.pageHead({ eyebrow: 'cap', title: 'Mes objectifs', stats: [{ n: count('actif'), label: 'en cours', tone: 'today', href: '#/objectifs?statut=actif' }, { n: count('en_pause'), label: 'en pause', tone: 'sort', href: '#/objectifs?statut=en_pause' }, { n: count('termine'), label: count('termine') > 1 ? 'atteints' : 'atteint', tone: 'done', href: '#/objectifs?statut=termine' }],
          actions: `<button type="button" class="tq-go" data-action="project-new" aria-label="Nouvel objectif" title="Nouvel objectif">${ui.icon('plus')}</button>` })}
        ${tabs}
        <p class="hint-box">${ui.icon('info')}<span>Un objectif = un but et ses étapes. Ajoute les étapes directement sur la carte, coche-les quand c’est fait, et « Planifier » pour qu’une étape apparaisse dans ton programme du jour. Seuls les objectifs marqués ${ui.icon('sun', 'ic-inline')} s’affichent sur l’accueil.</span></p>
        <div class="toolbar">
          <div class="segmented">${seg('actif', 'Actifs')}${seg('en_pause', 'En pause')}${seg('termine', 'Terminés')}</div>
          ${ui.select('domaine', [{ value: '', label: 'Tous les domaines' }].concat(ui.domainOptions(false)), p.domaine || '', 'id="goal-domain" aria-label="Filtrer par domaine"')}
        </div>
        ${list.length ? `<div class="project-grid">${list.map(projectCard).join('')}</div>` : `<div class="card empty">${ui.icon('target')}<p>Aucun objectif ici.</p></div>`}`;
    },
    mount(root, p) {
      if (p.vue === 'vision') { QG.visionMount(root); return; }
      if (p.vue === 'envies') { QG.wishesMount(root); return; }
      const sel = root.querySelector('#goal-domain');
      sel.addEventListener('change', () => QG.go('objectifs', Object.assign({}, p, { domaine: sel.value })));
      root.querySelectorAll('.step-add').forEach((f) => f.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = f.querySelector('input'); const title = inp.value.trim();
        if (!title) return;
        const pr = S.project(f.dataset.project);
        S.addTask({ title, projectId: pr.id, domainId: pr.domainId, ownerId: S.state.settings.currentPerson });
        setTimeout(() => { const i = document.querySelector(`.step-add[data-project="${pr.id}"] input`); if (i) i.focus(); }, 20);
      }));
    }
  };

  QG.actions['project-home'] = (el) => { const p = S.project(el.dataset.id); p.showOnHome = !p.showOnHome; S.commit(); };
  QG.actions['project-new'] = () => QG.projectEditor.open(null);
  QG.actions['project-edit'] = (el) => QG.projectEditor.open(el.dataset.id);

  // Planifier une étape : un jour où la faire (elle apparaît alors dans le programme de ce jour-là).
  QG.actions['step-date'] = (el) => {
    const t = S.task(el.dataset.id); if (!t) return;
    const today = U.today();
    const opts = [['Aujourd’hui', today], ['Demain', U.addDays(today, 1)], ['Samedi', U.addDays(today, (6 - U.weekday(today) + 7) % 7 || 7)], ['Lundi prochain', U.addDays(today, (8 - U.weekday(today)) % 7 || 7)]];
    ui.modal({
      title: 'Quand faire cette étape ?',
      body: `<p class="muted">${U.esc(t.title)}</p>
        <div class="menu-grid">${opts.map(([l, d]) => `<button type="button" class="btn btn-soft" data-d="${d}">${l} <small class="muted">${U.esc(U.fmtDM(d))}</small></button>`).join('')}</div>
        <label class="field"><span class="field-label">Ou une autre date</span><input type="date" id="step-day" value="${t.plannedDate || ''}"></label>
        <label class="field"><span class="field-label">Qui s’en occupe ?</span>${ui.select('ownerId', ui.personOptions(), t.ownerId, 'id="step-owner"')}</label>`,
      actions: [
        ...(t.plannedDate ? [{ label: 'Retirer la date', kind: 'danger-ghost', run: () => { S.updateTask(t.id, { plannedDate: null }); ui.toast('Date retirée'); return true; } }] : []),
        { label: 'Annuler' },
        { label: 'Enregistrer', kind: 'primary', run: (m) => { const d = m.querySelector('#step-day').value; S.updateTask(t.id, { plannedDate: d || null, ownerId: m.querySelector('#step-owner').value }); ui.toast(d ? `Prévue ${U.relDay(d).toLowerCase()}` : 'Enregistré', 'success'); return true; } }
      ],
      onMount: (m) => m.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => {
        S.updateTask(t.id, { plannedDate: b.dataset.d, ownerId: m.querySelector('#step-owner').value }); ui.closeModal(); ui.toast(`Prévue ${U.relDay(b.dataset.d).toLowerCase()}`, 'success');
      }))
    });
  };

  QG.projectEditor = {
    open(id) {
      const isNew = !id;
      const p = isNew ? S.normProject({}) : U.clone(S.project(id));
      const body = `
        <form class="form-grid" id="project-form">
          <label class="field span-2"><span class="field-label">Objectif *</span><input type="text" name="name" value="${U.esc(isNew ? '' : p.name)}" required autocomplete="off" placeholder="Ex. : Finir la salle de bain"></label>
          ${ui.field('Domaine', ui.select('domainId', ui.domainOptions(), p.domainId))}
          ${ui.field('À atteindre avant le (facultatif)', `<input type="date" name="dueDate" value="${p.dueDate || ''}">`)}
          <label class="field span-2"><span class="field-label">Pourquoi / à quoi je verrai que c’est réussi (facultatif)</span><input type="text" name="objective" value="${U.esc(p.objective)}" placeholder="Ex. : douche utilisable avant Noël"></label>
          ${isNew ? `<label class="field span-2"><span class="field-label">Premières étapes (une par ligne, facultatif)</span><textarea name="steps" rows="4" placeholder="Choisir le carrelage&#10;Acheter le matériel&#10;Poser le carrelage"></textarea><span class="field-hint">Tu pourras en ajouter d’autres directement sur la carte de l’objectif.</span></label>` : ''}
          ${isNew ? '' : ui.field('Statut', ui.select('status', STATUS, p.status))}
          <label class="check span-2"><input type="checkbox" name="showOnHome" ${p.showOnHome ? 'checked' : ''}><span>Afficher sur l’accueil</span></label>
        </form>`;
      const save = (m) => {
        const d = ui.formData(m);
        if (!d.name.trim()) { ui.toast('Le nom de l’objectif est obligatoire.', 'error'); return false; }
        const patch = { name: d.name.trim(), domainId: d.domainId || null, dueDate: d.dueDate || null, objective: d.objective, showOnHome: !!d.showOnHome, demo: false };
        if (!isNew) patch.status = d.status;
        let pid = p.id;
        if (isNew) { const np = S.normProject(Object.assign(patch, { id: U.uid('p'), chantier: null })); pid = np.id; S.state.projects.push(np); }
        else {
          Object.assign(S.project(p.id), patch);
          // Le domaine de l'objectif suit sur ses étapes qui n'en avaient pas.
          S.state.tasks.forEach((t) => { if (t.projectId === p.id && !t.domainId && patch.domainId) { t.domainId = patch.domainId; t.inbox = false; } });
        }
        if (isNew && d.steps) {
          d.steps.split('\n').map((x) => x.trim()).filter(Boolean).forEach((title, i) => {
            S.addTask({ title, projectId: pid, domainId: patch.domainId, ownerId: S.state.settings.currentPerson, createdAt: new Date(Date.now() + i).toISOString() });
          });
        }
        S.commit(); ui.toast(isNew ? 'Objectif créé' : 'Objectif enregistré', 'success');
        return true;
      };
      const actions = [];
      if (!isNew) actions.push({ label: 'Supprimer', kind: 'danger-ghost', run: () => {
        setTimeout(() => ui.confirm({ title: 'Supprimer cet objectif ?', message: `« ${U.esc(p.name)} » sera supprimé. Ses étapes restent dans « Mes tâches » (elles ne seront simplement plus liées à un objectif).`, confirmLabel: 'Supprimer', danger: true,
          onConfirm: () => { S.state.projects = S.state.projects.filter((x) => x.id !== p.id); S.state.tasks.forEach((t) => { if (t.projectId === p.id) t.projectId = null; }); S.commit(); ui.toast('Objectif supprimé'); } }), 0);
        return true;
      } });
      actions.push({ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: save });
      ui.modal({
        title: isNew ? 'Nouvel objectif' : 'Modifier l’objectif', body, actions,
        onMount: (m) => { m.querySelector('[name=name]').focus(); m.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); if (save(m) !== false) ui.closeModal(); }); }
      });
    }
  };
})(window.QG);
