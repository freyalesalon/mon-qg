/* Mon QG — tâches : fiche d'édition, ligne de tâche réutilisable, vue « Mes tâches ». */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store;
  // Lien direct vers la recette d'une tâche de cuisine (avec le bon nombre de personnes).
  QG.classifyBubbles = (t) => `<span class="tclass">${S.state.settings.domains.slice(0, 4).map((x) => `<button type="button" class="tcl" style="--dc:${U.esc(x.color)}" data-action="task-classify" data-id="${t.id}" data-domain="${x.id}" title="Classer dans ${U.esc(x.name)}" aria-label="Classer dans ${U.esc(x.name)}">${ui.icon(ui.domainIcon(x.id))}</button>`).join('')}
      <button type="button" class="tcl" data-action="task-edit" data-id="${t.id}" title="Autre domaine, date…" aria-label="Classer : autres choix">${ui.icon('more')}</button></span>`;
  QG.recipeLink = (t) => `<a class="t-recipe" href="#/cuisine?onglet=recettes&recette=${encodeURIComponent(t.recipeId)}${t.recipeServings ? '&pers=' + t.recipeServings : ''}" title="Voir la recette">${ui.icon('pot')}Recette</a>`;

  const PRIORITIES = [{ value: 'haute', label: 'Haute' }, { value: 'normale', label: 'Normale' }, { value: 'basse', label: 'Basse' }];
  const STATUSES = [{ value: 'a_faire', label: 'À faire' }, { value: 'en_cours', label: 'En cours' }, { value: 'en_attente', label: 'En attente' }, { value: 'terminee', label: 'Terminée' }];
  const ENERGIES = [{ value: '', label: '— Non précisé —' }, { value: 'faible', label: 'Faible' }, { value: 'moyenne', label: 'Moyenne' }, { value: 'forte', label: 'Forte' }];
  const DURATIONS = [{ value: '', label: '— Pas de durée précise —' }].concat([5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240].map((m) => ({ value: m, label: U.fmtDuration(m) })));
  QG.TASK_STATUSES = STATUSES;

  // ---------- Ligne de tâche (réutilisée partout) ----------
  QG.taskRow = (t, opts = {}) => {
    const done = t.status === 'terminee';
    const blocked = !done && S.isBlocked(t);
    const today = U.today();
    const starred = t.starDate === today;
    const sub = t.subtasks && t.subtasks.length ? `<span class="chip chip-soft">${t.subtasks.filter((s) => s.done).length}/${t.subtasks.length} étapes</span>` : '';
    const proj = t.projectId && S.project(t.projectId) ? `<span class="chip chip-soft">${ui.icon('target')}${U.esc(S.project(t.projectId).name)}</span>` : '';
    const owner = S.peopleOf(t).length > 1 || t.ownerId !== S.state.settings.currentPerson ? `<span class="chip chip-soft">${U.esc(S.peopleOf(t).map(S.personName).join(' + '))}</span>` : '';
    return `
      <li class="task-row ${done ? 'is-done' : ''} ${blocked ? 'is-blocked' : ''}">
        <button type="button" class="check-btn" data-action="task-toggle" data-id="${t.id}" aria-label="${done ? 'Marquer comme non terminée' : 'Marquer comme terminée'} : ${U.esc(t.title)}" aria-pressed="${done}">${ui.icon('check')}</button>
        <div class="task-main">
          <button type="button" class="task-title" data-action="task-edit" data-id="${t.id}">${U.esc(t.title)}</button>
          <div class="task-meta">
            ${t.recipeId ? QG.recipeLink(t) : ''}
            ${opts.time ? `<span class="chip chip-time">${ui.icon('clock')}${opts.time}</span>` : ''}
            ${blocked ? `<span class="chip chip-blocked" title="Attend : ${U.esc(S.blockers(t).map((b) => b.title).join(', '))}">${ui.icon('lock')}Bloquée</span>` : ''}
            ${opts.hideDomain ? '' : ui.domainChip(t.domainId)}
            ${ui.dueChip(t)}
            ${!opts.hidePlanned && t.plannedDate && t.plannedDate !== today && !done ? `<span class="chip chip-soft">${ui.icon('calendar')}Prévue ${U.esc(U.relDay(t.plannedDate))}</span>` : ''}
            ${t.durationMin ? `<span class="chip chip-soft">${ui.icon('clock')}${U.fmtDuration(t.durationMin)}</span>` : t.size ? `<span class="chip chip-soft chip-size-${t.size}">${S.sizeLabel(t.size)}</span>` : ''}
            ${t.recurrence && t.recurrence.freq ? `<span class="chip chip-soft" title="${U.esc(QG.recur.describe(t.recurrence))}">${ui.icon('repeat')}Récurrente</span>` : ''}
            ${t.postponeCount >= 3 && !done ? `<span class="chip chip-soft" title="Une tâche souvent reportée gagne à être découpée">Reportée ${t.postponeCount} fois</span>` : ''}
            ${sub}${proj}${owner}${ui.demoBadge(t)}
          </div>
          ${opts.reason ? `<p class="task-reason">${ui.icon('info')}<span>${U.esc(opts.reason)}</span></p>` : ''}
        </div>
        <div class="task-actions">
          ${done || opts.noStar ? '' : `<button type="button" class="icon-btn ${starred ? 'is-on' : ''}" data-action="task-star" data-id="${t.id}" aria-label="${starred ? 'Retirer de mes 3 priorités du jour' : 'Ajouter à mes 3 priorités du jour'}" title="${starred ? 'Retirer des priorités du jour' : 'Priorité du jour'}">${ui.icon('star')}</button>`}
          ${opts.extraActions || ''}
          <button type="button" class="icon-btn" data-action="task-menu" data-id="${t.id}" aria-label="Plus d'actions">${ui.icon('more')}</button>
        </div>
      </li>`;
  };

  // ---------- Actions sur les tâches ----------
  QG.actions['task-toggle'] = (el) => {
    const t = S.task(el.dataset.id); if (!t) return;
    if (t.status === 'terminee') { S.reopenTask(t.id); return; }
    // Petit temps pour voir la coche se remplir et la ligne se barrer, puis la tâche est terminée.
    const row = el.closest('li, .postit');
    const finish = () => {
      const next = S.completeTask(t.id);
      const msg = ['C’est fait.', 'Une de moins.', 'Bouclé.', 'Bien avancé.'][Math.floor(Math.random() * 4)];
      ui.toast(next ? `${msg} Prochaine fois : ${U.fmtShort(next.plannedDate)}` : msg, 'success', {
        label: 'Annuler', run: () => { if (next) S.state.tasks = S.state.tasks.filter((x) => x.id !== next.id); S.reopenTask(t.id); }
      });
    };
    if (row && ui.motionOK()) {
      // La coche se remplit, des étincelles jaillissent, le titre se barre, puis la ligne s'efface.
      row.classList.add('is-completing'); el.setAttribute('aria-pressed', 'true');
      const r = el.getBoundingClientRect(); ui.sparks(r.left + r.width / 2, r.top + r.height / 2, { n: 10, dist: 38 });
      const leaves = row.tagName === 'LI';
      if (leaves) setTimeout(() => { row.style.height = row.offsetHeight + 'px'; requestAnimationFrame(() => row.classList.add('is-leaving')); }, 420);
      setTimeout(finish, leaves ? 760 : 520);
    } else finish();
  };
  QG.actions['task-edit'] = (el) => QG.taskEditor.open(el.dataset.id);
  QG.actions['task-star'] = (el) => {
    const t = S.task(el.dataset.id); const today = U.today();
    if (t.starDate === today) { S.updateTask(t.id, { starDate: null }); return; }
    const n = S.state.tasks.filter((x) => x.starDate === today && x.ownerId === t.ownerId).length;
    if (n >= 3) { ui.toast('Tu as déjà 3 priorités aujourd’hui. Retires-en une d’abord : 3, c’est le maximum utile.', 'info'); return; }
    S.updateTask(t.id, { starDate: today, plannedDate: t.plannedDate && t.plannedDate > today ? today : t.plannedDate });
  };
  QG.actions['task-menu'] = (el) => {
    const t = S.task(el.dataset.id); if (!t) return;
    ui.modal({
      title: t.title,
      body: `<div class="menu-list">
        <button type="button" class="menu-item" data-m="edit">${ui.icon('edit')}Modifier</button>
        ${t.status !== 'terminee' ? `<button type="button" class="menu-item" data-m="postpone">${ui.icon('arrowRight')}Reporter</button>
        <button type="button" class="menu-item" data-m="today">${ui.icon('sun')}Prévoir aujourd'hui</button>` : ''}
        <button type="button" class="menu-item" data-m="dup">${ui.icon('plus')}Dupliquer</button>
        <button type="button" class="menu-item menu-danger" data-m="delete">${ui.icon('trash')}Supprimer</button>
      </div>`,
      onMount: (m) => m.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
        const a = b.dataset.m; ui.closeModal();
        if (a === 'edit') QG.taskEditor.open(t.id);
        if (a === 'postpone') QG.actions['task-postpone']({ dataset: { id: t.id } });
        if (a === 'today') { S.updateTask(t.id, { plannedDate: U.today(), inbox: false }); ui.toast("Prévue aujourd'hui. Pense à recalculer le programme si besoin."); }
        if (a === 'dup') { const c = U.clone(t); delete c.id; c.title += ' (copie)'; c.status = 'a_faire'; c.doneAt = null; c.demo = false; S.addTask(c); ui.toast('Tâche dupliquée'); }
        if (a === 'delete') QG.actions['task-delete']({ dataset: { id: t.id } });
      }))
    });
  };
  QG.actions['task-delete'] = (el) => {
    const t = S.task(el.dataset.id); if (!t) return;
    ui.confirm({
      title: 'Supprimer cette tâche ?', message: `« ${U.esc(t.title)} » sera supprimée définitivement.`, confirmLabel: 'Supprimer', danger: true,
      onConfirm: () => { const copy = U.clone(t); S.deleteTask(t.id); ui.toast('Tâche supprimée', 'info', { label: 'Annuler', run: () => { S.state.tasks.unshift(copy); S.commit(); } }); }
    });
  };
  QG.actions['task-postpone'] = (el) => {
    const t = S.task(el.dataset.id); if (!t) return;
    const today = U.today();
    const nextMon = U.addDays(U.startOfWeek(today), 7);
    const opt = (d, label) => `<button type="button" class="menu-item" data-d="${d}">${ui.icon('calendar')}<span>${label}</span><span class="muted">${d ? U.fmtShort(d) : ''}</span></button>`;
    ui.modal({
      title: 'Reporter à…',
      body: `<div class="menu-list">
          ${opt(U.addDays(today, 1), 'Demain')}${opt(U.addDays(today, 2), 'Après-demain')}${opt(nextMon, 'Lundi prochain')}
          <button type="button" class="menu-item" data-d="">${ui.icon('inbox')}<span>Plus tard (sans date)</span></button>
        </div>
        <label class="field" style="margin-top:1rem"><span class="field-label">Ou choisis une date</span><input type="date" name="d" min="${today}"></label>
        ${(t.postponeCount || 0) >= 2 ? `<p class="hint-box">${ui.icon('info')}Cette tâche a déjà été reportée ${t.postponeCount} fois. Elle est peut-être trop grosse : la découper en petites étapes aide souvent à démarrer.</p>` : ''}`,
      actions: [{ label: 'Reporter à cette date', kind: 'primary', run: (m) => { const v = m.querySelector('[name=d]').value; if (!v) { ui.toast('Choisis une date.'); return false; } S.postponeTask(t.id, v); ui.toast('Reportée au ' + U.fmtShort(v)); } }],
      onMount: (m) => m.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => {
        ui.closeModal(); S.postponeTask(t.id, b.dataset.d || null);
        ui.toast(b.dataset.d ? 'Reportée au ' + U.fmtShort(b.dataset.d) : 'Retirée du planning, gardée dans tes tâches');
      }))
    });
  };

  // ---------- Fiche d'édition ----------
  QG.taskEditor = {
    open(id, preset = {}) {
      const isNew = !id;
      const t = isNew ? S.normTask(Object.assign({ ownerId: S.state.settings.currentPerson }, preset)) : U.clone(S.task(id));
      if (!t) return;
      let subtasks = (t.subtasks || []).slice();
      const rec = t.recurrence || {};
      const others = S.state.tasks.filter((x) => x.id !== t.id && (x.status !== 'terminee' || (t.dependsOn || []).includes(x.id)));

      const body = `
        <form id="task-form" class="form-grid">
          <label class="field span-2"><span class="field-label">Titre *</span><input name="title" type="text" value="${U.esc(t.title === 'Sans titre' ? '' : t.title)}" required autocomplete="off"></label>
          <label class="field span-2"><span class="field-label">Description</span><textarea name="description" rows="2">${U.esc(t.description)}</textarea></label>
          ${ui.field('Domaine', ui.select('domainId', ui.domainOptions(), t.domainId))}
          ${ui.field('Projet associé', ui.select('projectId', ui.projectOptions(), t.projectId))}
          ${ui.field('Responsable', ui.select('ownerId', ui.personOptions(), t.ownerId))}
          <fieldset class="field with-field"><legend class="field-label">À faire avec (ensemble)</legend><div class="inline-checks"><label class="check day-check check-fam"><input type="checkbox" data-who-all ${S.state.settings.people.every((pp) => pp.id === t.ownerId || (t.withIds || []).includes(pp.id)) ? 'checked' : ''}><span><b>Famille (tous)</b></span></label>${S.state.settings.people.map((pp) => `<label class="check day-check"><input type="checkbox" name="withIds" value="${pp.id}" ${(t.withIds || []).includes(pp.id) ? 'checked' : ''}><span>${U.esc(pp.name)}</span></label>`).join('')}</div></fieldset>
          ${ui.field('Échéance', `<input type="date" name="dueDate" value="${t.dueDate || ''}">`, 'Date limite, si elle existe.')}
          ${ui.field('Date planifiée', `<input type="date" name="plannedDate" value="${t.plannedDate || ''}">`, 'Le jour où tu comptes la faire.')}
          <fieldset class="field span-2 size-field"><legend class="field-label">Taille, au feeling (facultatif)</legend>
            <div class="size-picks">${[{ value: '', label: 'Je ne sais pas', hint: '' }].concat(S.SIZES).map((z) => `<label class="size-pick"><input type="radio" name="size" value="${z.value}" ${(t.size || '') === z.value ? 'checked' : ''}><span><strong>${z.label}</strong>${z.hint ? `<small>${z.hint}</small>` : ''}</span></label>`).join('')}</div>
          </fieldset>
          ${ui.field('Durée précise', ui.select('durationMin', DURATIONS.some((d) => String(d.value) === String(t.durationMin || '')) ? DURATIONS : DURATIONS.concat([{ value: t.durationMin, label: U.fmtDuration(t.durationMin) }]), t.durationMin || ''), 'Seulement si c’est vraiment minuté (sport, cliente…).')}
          ${ui.field('Énergie nécessaire', ui.select('energy', ENERGIES, t.energy || ''), 'Facultatif.')}
          ${ui.field('Statut', ui.select('status', STATUSES, t.status))}

          <fieldset class="field span-2 subfield">
            <legend class="field-label">Sous-tâches</legend>
            <ul class="subtask-list" id="subtasks"></ul>
            <div class="inline-add"><input type="text" id="new-sub" placeholder="Ajouter une étape…" autocomplete="off"><button type="button" class="btn btn-soft" id="add-sub">Ajouter</button></div>
          </fieldset>

          <fieldset class="field span-2 subfield">
            <legend class="field-label">Récurrence</legend>
            <div class="rec-row">
              ${ui.select('recFreq', [{ value: '', label: 'Aucune' }, { value: 'daily', label: 'Tous les jours' }, { value: 'weekly', label: 'Chaque semaine' }, { value: 'monthly', label: 'Chaque mois' }, { value: 'yearly', label: 'Chaque année' }], rec.freq || '', 'aria-label="Fréquence"')}
              <label class="inline-field">tous les <input type="number" name="recInterval" min="1" max="52" value="${rec.interval || 1}" aria-label="Intervalle"></label>
            </div>
            <div class="weekday-picks" id="rec-days">
              ${U.WEEK_ORDER.map((d) => `<label class="day-pick"><input type="checkbox" name="recDays" data-multi="1" value="${d}" ${(rec.weekdays || []).includes(d) ? 'checked' : ''}><span>${U.WEEKDAYS[d].slice(0, 3)}</span></label>`).join('')}
            </div>
            <span class="field-hint">Quand tu termines une tâche récurrente, la suivante est créée automatiquement à la bonne date.</span>
          </fieldset>

          <fieldset class="field span-2 subfield">
            <legend class="field-label">Dépendances — cette tâche attend la fin de :</legend>
            ${others.length ? `<input type="search" id="dep-filter" placeholder="Rechercher une tâche…" aria-label="Filtrer les tâches">
            <div class="dep-list" id="dep-list">
              ${others.map((o) => `<label class="check dep-item" data-title="${U.esc(U.norm(o.title))}"><input type="checkbox" name="dependsOn" data-multi="1" value="${o.id}" ${(t.dependsOn || []).includes(o.id) ? 'checked' : ''}><span>${U.esc(o.title)}${o.status === 'terminee' ? ' (terminée)' : ''}</span></label>`).join('')}
            </div>` : '<p class="muted">Aucune autre tâche ouverte.</p>'}
            <span class="field-hint">Une tâche bloquée n'est jamais placée dans le programme du jour.</span>
          </fieldset>
          ${t.demo ? `<p class="span-2 hint-box">${ui.icon('info')}Donnée fictive. En l'enregistrant avec tes modifications, elle devient une vraie donnée.</p>` : ''}
        </form>`;

      const renderSubs = (m) => {
        const ul = m.querySelector('#subtasks');
        ul.innerHTML = subtasks.map((s, i) => `
          <li><label class="check"><input type="checkbox" data-sub="${i}" ${s.done ? 'checked' : ''}><span>${U.esc(s.title)}</span></label>
          <button type="button" class="icon-btn" data-subdel="${i}" aria-label="Supprimer l'étape ${U.esc(s.title)}">${ui.icon('close')}</button></li>`).join('') || '<li class="muted">Aucune étape.</li>';
        ul.querySelectorAll('[data-sub]').forEach((c) => c.addEventListener('change', () => { subtasks[+c.dataset.sub].done = c.checked; }));
        ul.querySelectorAll('[data-subdel]').forEach((b) => b.addEventListener('click', () => { subtasks.splice(+b.dataset.subdel, 1); renderSubs(m); }));
      };

      const save = (m) => {
        const d = ui.formData(m);
        if (!d.title.trim()) { ui.toast('Le titre est obligatoire.', 'error'); m.querySelector('[name=title]').focus(); return false; }
        const deps = (d.dependsOn || []).filter((dep) => !S.wouldCycle(t.id, dep));
        if ((d.dependsOn || []).length !== deps.length) ui.toast('Une dépendance a été ignorée : elle aurait créé une boucle (A attend B qui attend A).', 'info');
        const recurrence = d.recFreq ? { freq: d.recFreq, interval: Math.max(1, +d.recInterval || 1), weekdays: d.recFreq === 'weekly' ? (d.recDays || []).map(Number) : [] } : null;
        if (recurrence && d.recFreq === 'weekly' && !recurrence.weekdays.length) {
          const base = d.plannedDate || d.dueDate || U.today(); recurrence.weekdays = [U.weekday(base)];
        }
        if (recurrence && !d.plannedDate && !d.dueDate) d.plannedDate = U.today();
        const patch = {
          title: d.title.trim(), description: d.description, domainId: d.domainId || null, projectId: d.projectId || null,
          ownerId: d.ownerId, withIds: [...m.querySelectorAll('[name=withIds]:checked')].map((x) => x.value).filter((x) => x !== d.ownerId), priority: d.priority || (t && t.priority) || 'normale', dueDate: d.dueDate || null, plannedDate: d.plannedDate || null,
          size: d.size || null, durationMin: d.durationMin ? +d.durationMin : null, energy: d.energy || null, status: d.status,
          subtasks, dependsOn: deps, recurrence,
          inbox: !d.domainId,
          demo: false
        };
        if (patch.status === 'terminee' && t.status !== 'terminee') {
          if (isNew) { S.addTask(Object.assign(patch, { status: 'terminee', doneAt: new Date().toISOString() })); }
          else { S.updateTask(t.id, Object.assign(patch, { status: t.status })); S.completeTask(t.id); }
        } else if (isNew) S.addTask(patch);
        else S.updateTask(t.id, patch);
        ui.toast(isNew ? 'Tâche créée' : 'Modifications enregistrées', 'success');
        return true;
      };

      const actions = [];
      if (!isNew) actions.push({ label: 'Supprimer', kind: 'danger-ghost', run: () => { setTimeout(() => QG.actions['task-delete']({ dataset: { id: t.id } }), 10); } });
      actions.push({ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: save });

      ui.modal({
        title: isNew ? 'Nouvelle tâche' : 'Modifier la tâche', body, actions, wide: true,
        onMount: (m) => {
          renderSubs(m);
          const addSub = () => { const i = m.querySelector('#new-sub'); if (i.value.trim()) { subtasks.push({ id: U.uid('s'), title: i.value.trim(), done: false }); i.value = ''; renderSubs(m); i.focus(); } };
          m.querySelector('#add-sub').addEventListener('click', addSub);
          m.querySelector('#new-sub').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } });
          const freq = m.querySelector('[name=recFreq]');
          const syncRec = () => { m.querySelector('#rec-days').hidden = freq.value !== 'weekly'; m.querySelector('[name=recInterval]').closest('label').hidden = !freq.value; };
          freq.addEventListener('change', syncRec); syncRec();
          const filter = m.querySelector('#dep-filter');
          if (filter) filter.addEventListener('input', () => { const q = U.norm(filter.value); m.querySelectorAll('.dep-item').forEach((l) => { l.hidden = q && !l.dataset.title.includes(q); }); });
          m.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); if (save(m) !== false) ui.closeModal(); });
        }
      });
    }
  };

  // ---------- Vue « Mes tâches » ----------
  const groupOf = (t, today) => {
    const d = [t.dueDate, t.plannedDate].filter(Boolean).sort()[0];
    if (!d) return 'nodate';
    const diff = U.diffDays(today, d);
    if (diff < 0) return t.dueDate && t.dueDate < today ? 'late' : 'today';
    if (diff === 0) return 'today';
    if (diff <= 7) return 'week';
    return 'later';
  };
  const GROUPS = [['late', 'En retard'], ['today', "Aujourd'hui"], ['week', 'Les 7 prochains jours'], ['later', 'Plus tard'], ['nodate', 'Sans date']];

  // ---------- Carte de tâche (tableau) : presque sans texte, tout en icônes ----------
  const MO = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const shortDate = (d, today) => {
    if (d === today) return 'auj.';
    if (d === U.addDays(today, 1)) return 'demain';
    const diff = U.diffDays(today, d);
    if (diff > 0 && diff < 7) return `${U.fmtWeekdayShort(d).replace(/\.$/, '')}. ${+d.slice(8)}`;
    return `${+d.slice(8)} ${MO[+d.slice(5, 7) - 1]}`;
  };
  const SIZE_N = { rapide: 1, moyenne: 2, grosse: 3 };
  const dots = (n, label) => `<span class="tdots" title="${U.esc(label)}" aria-label="${U.esc(label)}">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
  QG.taskCard = (t, opts = {}) => {
    const today = U.today(); const done = t.status === 'terminee';
    const blocked = !done && S.isBlocked(t);
    const dom = S.domain ? S.domain(t.domainId) : (S.state.settings.domains.find((d) => d.id === t.domainId));
    const starred = t.starDate === today;
    const d = [t.dueDate, t.plannedDate].filter(Boolean).sort()[0];
    const late = !done && t.dueDate && t.dueDate < today;
    const owner = S.peopleOf(t).length > 1 || t.ownerId !== S.state.settings.currentPerson ? S.peopleOf(t).map(S.personName).join(' + ') : '';
    const subs = t.subtasks && t.subtasks.length ? t.subtasks : null;
    const pct = subs ? Math.round(100 * subs.filter((x) => x.done).length / subs.length) : 0;
    const meta = [
      blocked ? `<span class="tm-ic" title="Attend : ${U.esc(S.blockers(t).map((b) => b.title).join(', '))}">${ui.icon('lock')}</span>` : '',
      starred ? `<span class="tm-ic tm-star" title="Dans mes 3 priorités du jour">${ui.icon('star')}</span>` : '',

      d ? `<span class="tdate ${late ? 'is-late' : ''}" title="${t.dueDate ? 'Échéance' : 'Prévue'} : ${U.esc(U.fmtLong(d))}">${U.esc(shortDate(d, today))}</span>` : '',
      t.durationMin ? `<span class="tm-txt">${U.esc(U.fmtDuration(t.durationMin))}</span>` : t.size ? dots(SIZE_N[t.size] || 1, S.sizeLabel(t.size)) : '',
      t.recurrence && t.recurrence.freq ? `<span class="tm-ic" title="${U.esc(QG.recur.describe(t.recurrence))}">${ui.icon('repeat')}</span>` : '',
      subs ? `<span class="tprog" title="${subs.filter((x) => x.done).length}/${subs.length} étapes"><i style="width:${pct}%"></i></span>` : '',
      t.recipeId ? QG.recipeLink(t) : '',
      t.demo ? `<span class="tm-demo" title="Donnée d’exemple">ex.</span>` : ''
    ].join('');
    const classify = opts.classify ? QG.classifyBubbles(t) : '';
    return `<li class="tcard ${done ? 'is-done' : ''} ${blocked ? 'is-blocked' : ''}" style="--dc:${U.esc((dom && dom.color) || '#C2A8D4')}">
      <button type="button" class="check-btn" data-action="task-toggle" data-id="${t.id}" aria-label="${done ? 'Marquer comme non terminée' : 'Marquer comme terminée'} : ${U.esc(t.title)}" aria-pressed="${done}">${ui.icon('check')}</button>
      <div class="tc-main">
        <button type="button" class="task-title" data-action="task-edit" data-id="${t.id}">${U.esc(t.title)}</button>
        ${meta ? `<div class="tc-meta">${meta}</div>` : ''}${classify}
      </div>
      ${owner ? `<span class="tav" title="${U.esc(owner)}">${U.esc(owner.slice(0, 1).toUpperCase())}</span>` : ''}
      <div class="tc-tools">
        ${done ? '' : `<button type="button" class="icon-btn ${starred ? 'is-on' : ''}" data-action="task-star" data-id="${t.id}" aria-label="${starred ? 'Retirer de mes 3 priorités du jour' : 'Ajouter à mes 3 priorités du jour'}" title="${starred ? 'Retirer des priorités du jour' : 'Priorité du jour'}">${ui.icon('star')}</button>`}
        <button type="button" class="icon-btn" data-action="task-menu" data-id="${t.id}" aria-label="Plus d'actions">${ui.icon('more')}</button>
      </div>
    </li>`;
  };
  QG.actions['task-classify'] = (el) => {
    const t = S.task(el.dataset.id); if (!t) return;
    S.updateTask(t.id, { domainId: el.dataset.domain, inbox: false });
    const dn = (S.state.settings.domains.find((d) => d.id === el.dataset.domain) || {}).name;
    ui.toast(`Classée dans ${dn}`, 'success', { label: 'Annuler', run: () => S.updateTask(t.id, { domainId: null, inbox: true }) });
  };

  // Bulles de saisie rapide (domaine, jour, taille, étoile, importante) : page Mes tâches et bouton +.
  QG.quickBubbles = (preset = {}) => {
    const p = { domaine: preset.domain || '' }; const doms = S.state.settings.domains; const when = preset.when || '';
    return `<div class="tq-opts">
          <span class="chip-radios tq-doms" role="radiogroup" aria-label="Domaine">${doms.map((d) => `<label class="chip-radio tq-dom" style="--dc:${U.esc(d.color)}" title="${U.esc(d.name)}"><input type="radio" name="domainId" value="${d.id}" ${p.domaine === d.id ? 'checked' : ''} aria-label="${U.esc(d.name)}"><span>${ui.icon(ui.domainIcon(d.id))}</span></label>`).join('')}</span>
          <i class="tq-sep"></i>
          <span class="when-row"><span class="chip-radios" role="radiogroup" aria-label="Quand">${[['today', 'Auj.', 'Aujourd’hui'], ['tomorrow', 'Dem.', 'Demain'], ['saturday', 'Sam.', 'Samedi'], ['other', ui.icon('calendar'), 'Autre date']].map(([v, l, a]) => `<label class="chip-radio tq-pill" title="${a}"><input type="radio" name="when" value="${v}" ${when === v ? 'checked' : ''} aria-label="${a}"><span>${l}</span></label>`).join('')}</span>
            <input type="date" name="whenDate" class="when-date" hidden aria-label="Date choisie"></span>
          <i class="tq-sep"></i>
          <span class="chip-radios" role="radiogroup" aria-label="Taille">${S.SIZES.map((z, i) => `<label class="chip-radio tq-pill" title="${U.esc(z.label)} : ${U.esc(z.hint)}"><input type="radio" name="size" value="${z.value}" aria-label="${U.esc(z.label)}"><span>${dots(i + 1, z.label)}</span></label>`).join('')}</span>
          <i class="tq-sep"></i>
          <label class="tq-tog tq-fam" title="Toute la famille ensemble"><input type="checkbox" name="famille" aria-label="Toute la famille"><span>${ui.icon('users')}<small>Famille</small></span></label>
          <label class="tq-tog tq-star" title="Dans mes 3 priorités du jour"><input type="checkbox" name="star" aria-label="Dans mes 3 priorités"><span>${ui.icon('star')}</span></label>
        </div>`;
  };

  let mobileCol = 'today';
  QG.views.taches = {
    render(p) {
      const st = S.state; const today = U.today();
      const tab = p.onglet === 'terminees' ? 'terminees' : 'afaire';
      const view = tab !== 'terminees' && p.vue === 'colonnes' ? 'tableau' : 'liste';   // la liste est la vue par défaut
      const q = U.norm(p.q || '');
      let list = st.tasks.filter((t) => (tab === 'terminees' ? t.status === 'terminee' : t.status !== 'terminee'));
      if (p.domaine) list = list.filter((t) => t.domainId === p.domaine);
      if (p.qui) list = list.filter((t) => S.isFor(t, p.qui));
      if (p.projet) list = list.filter((t) => t.projectId === p.projet);
      if (q) list = list.filter((t) => U.norm(t.title + ' ' + t.description).includes(q));

      const prioRank = { haute: 0, normale: 1, basse: 2 };
      list.sort((a, b) => ([a.dueDate, a.plannedDate].filter(Boolean).sort()[0] || '9999').localeCompare([b.dueDate, b.plannedDate].filter(Boolean).sort()[0] || '9999') || prioRank[a.priority] - prioRank[b.priority]);
      if (tab === 'terminees') list.sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));

      // Chiffres du haut
      const open = st.tasks.filter((t) => t.status !== 'terminee');
      const nToday = open.filter((t) => ['late', 'today'].includes(groupOf(t, today))).length;
      const monday = U.startOfWeek(today);
      const nDone = st.tasks.filter((t) => t.status === 'terminee' && t.doneAt && t.doneAt.slice(0, 10) >= monday).length;
      const link = (extra) => '#/taches?' + Object.entries(Object.assign({}, p, extra)).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');

      // Saisie rapide : domaine, jour, taille, étoile, importante — en bulles
      const doms = st.settings.domains;
      const capture = `<form class="tq" id="capture-form">
        <div class="tq-row"><input type="text" name="title" placeholder="Qu’as-tu en tête ?" autocomplete="off" aria-label="Ajouter rapidement une tâche">
          <button type="submit" class="tq-go" aria-label="Ajouter">${ui.icon('plus')}</button></div>
        ${QG.quickBubbles({ domain: p.domaine })}
      </form>`;

      const filterBar = `<div class="tbar">
        <nav class="tfil" aria-label="Filtrer par domaine">
          <a href="${link({ domaine: '' })}" class="tf ${!p.domaine ? 'on' : ''}"><span class="tf-b">${ui.icon('list')}</span>Tout</a>
          ${doms.map((d) => `<a href="${link({ domaine: d.id })}" class="tf ${p.domaine === d.id ? 'on' : ''}" style="--dc:${U.esc(d.color)}"><span class="tf-b">${ui.icon(ui.domainIcon(d.id))}</span>${U.esc(d.short || d.name.replace(/^Freya\s+/i, '').split(/\s+et\s+/)[0])}</a>`).join('')}
        </nav>
        <div class="tbar-r">
          <span class="tseg"><a href="${link({ onglet: '', vue: p.vue })}" class="${tab === 'afaire' ? 'on' : ''}">À faire</a><a href="${link({ onglet: 'terminees' })}" class="${tab === 'terminees' ? 'on' : ''}">Faites</a></span>
          ${tab === 'afaire' ? `<a href="${link({ vue: 'colonnes' })}" class="tib ${view === 'tableau' ? 'on' : ''}" aria-label="Vue en colonnes" title="Colonnes">${ui.icon('cols')}</a>
          <a href="${link({ vue: '' })}" class="tib ${view === 'liste' ? 'on' : ''}" aria-label="Vue en liste" title="Liste">${ui.icon('list')}</a>` : ''}
          <button type="button" class="tib ${p.q || p.cherche ? 'on' : ''}" data-action="task-search-open" aria-label="Rechercher et filtrer" title="Rechercher">${ui.icon('search')}</button>
        </div>
      </div>
      <div class="filters tsearch" ${p.q || p.cherche || p.qui || p.projet ? '' : 'hidden'}>
        <label class="search-field">${ui.icon('search')}<input type="search" id="task-search" placeholder="Rechercher…" value="${U.esc(p.q || '')}" aria-label="Rechercher une tâche"></label>
        ${ui.select('qui', [{ value: '', label: 'Tout le monde' }].concat(ui.personOptions()), p.qui || '', 'data-filter="qui" aria-label="Filtrer par responsable"')}
        ${ui.select('projet', [{ value: '', label: 'Tous les objectifs' }].concat(st.projects.map((x) => ({ value: x.id, label: x.name }))), p.projet || '', 'data-filter="projet" aria-label="Filtrer par objectif"')}
      </div>`;

      let content;
      if (!list.length) {
        content = `<div class="empty">${ui.icon('check')}<p>${tab === 'terminees' ? 'Aucune tâche terminée pour l’instant.' : 'Rien ici. Profite, ou ajoute une tâche.'}</p></div>`;
      } else if (view === 'tableau') {
        const COLS = [['today', 'Aujourd’hui', 'Aujourd’hui'], ['week', 'Cette semaine', 'Semaine'], ['later', 'Plus tard', 'Plus tard']];
        const colOf = (t) => { const g = groupOf(t, today); return g === 'late' ? 'today' : g === 'nodate' ? 'later' : g; };
        const by = {}; COLS.forEach(([k]) => { by[k] = []; }); list.forEach((t) => by[colOf(t)].push(t));
        if (!by[mobileCol] || (!by[mobileCol].length && by.today.length)) mobileCol = 'today';
        const LIMIT = 8;
        content = `<div class="ttabs" role="tablist">${COLS.map(([k, , short]) => `<button type="button" role="tab" class="ttab ${mobileCol === k ? 'on' : ''}" data-action="task-col" data-col="${k}" aria-selected="${mobileCol === k}">${short} <b>${by[k].length}</b></button>`).join('')}</div>
        <div class="tboard">${COLS.map(([k, label]) => {
          const items = by[k]; const more = p['tout_' + k] ? 0 : Math.max(0, items.length - LIMIT);
          const shown = more ? items.slice(0, LIMIT) : items;
          return `<section class="tcol tcol-${k} ${mobileCol === k ? 'is-cur' : ''} ${k === 'tosort' ? 'group-tosort' : ''}" aria-label="${label}">
            <header class="tcol-h"><h3>${label}</h3><b>${items.length}</b></header>
            ${items.length ? `<ul class="tcards">${shown.map((t) => QG.taskCard(t)).join('')}</ul>` : `<p class="tcol-empty">${k === 'tosort' ? 'Tout est classé.' : k === 'today' ? 'Rien de prévu. Profite.' : 'Rien pour l’instant.'}</p>`}
            ${more ? `<a class="tmore" href="${link({ ['tout_' + k]: '1' })}">+ ${more} autre${more > 1 ? 's' : ''}</a>` : ''}
          </section>`;
        }).join('')}</div>`;
      } else if (tab === 'afaire') {
        const sec = (g, label) => {
          const items = list.filter((t) => groupOf(t, today) === g);
          if (!items.length) return '';
          return `<section class="group group-${g} ${g === 'tosort' ? 'group-tosort' : ''}"><h3 class="group-title">${label} <span class="muted">${items.length}</span></h3>
            <ul class="task-list">${items.map((t) => QG.taskRow(t)).join('')}</ul></section>`;
        };
        const left = GROUPS.filter(([g]) => g !== 'late').map(([g, l]) => sec(g, l)).join('');
        const late = sec('late', 'En retard');
        content = `<div class="tlist2 ${late ? 'has-late' : ''}"><div class="card card-list tl-main">${left || '<p class="muted">Rien de prévu.</p>'}</div>
          ${late ? `<aside class="card card-list tl-late">${late}</aside>` : ''}</div>`;
      } else {
        content = `<div class="card card-list"><ul class="task-list">${list.slice(0, 200).map((t) => QG.taskRow(t)).join('')}</ul></div>`;
      }

      return `<div class="tpage">
        <header class="thead">
          <div><p class="eyebrow">organisation</p><h1>Mes tâches</h1></div>
          <div class="tstats">
            <a class="tst tst-today" href="#/taches"><b>${nToday}</b><span>aujourd’hui</span></a>
            <a class="tst tst-done" href="#/taches?onglet=terminees"><b>${nDone}</b><span>faites cette sem.</span></a>
          </div>
        </header>
        ${tab === 'afaire' ? capture : ''}
        ${filterBar}
        ${content}
      </div>`;
    },
    mount(root, p) {
      const cf = root.querySelector('#capture-form');
      if (cf) cf.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = e.target.querySelector('input[name=title]');
        if (!inp.value.trim()) { inp.focus(); return; }
        const d = ui.formData(e.target);
        S.addTask(Object.assign({ title: inp.value, inbox: !d.domainId, domainId: d.domainId || null, size: d.size || null, ownerId: S.state.settings.currentPerson }, ui.readQuick(d)));
        ui.toast('Tâche ajoutée', 'success');
        setTimeout(() => { const i = document.querySelector('#capture-form input[name=title]'); if (i) i.focus(); }, 20);
      });
      root.querySelectorAll('[data-filter]').forEach((s) => s.addEventListener('change', () => QG.go('taches', Object.assign({}, p, { [s.dataset.filter]: s.value }))));
      const search = root.querySelector('#task-search');
      let timer;
      search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { QG.go('taches', Object.assign({}, p, { q: search.value, cherche: '1' })); setTimeout(() => { const s = document.querySelector('#task-search'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }, 0); }, 350); });
    }
  };
  QG.actions['task-search-open'] = () => {
    const box = document.querySelector('.tsearch'); if (!box) return;
    box.hidden = !box.hidden; if (!box.hidden) box.querySelector('input').focus();
  };
  QG.actions['task-col'] = (el) => {
    mobileCol = el.dataset.col;
    document.querySelectorAll('.ttab').forEach((b) => { const on = b.dataset.col === mobileCol; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    document.querySelectorAll('.tcol').forEach((c) => c.classList.toggle('is-cur', c.classList.contains('tcol-' + mobileCol)));
  };
  QG.actions['new-task'] = (el) => QG.taskEditor.open(null, { domainId: (el && el.dataset && el.dataset.domain) || null, projectId: (el && el.dataset && el.dataset.project) || null });
})(window.QG);
