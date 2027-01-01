/* Mon QG — Maison : routines de ménage (des tâches qui reviennent toutes seules).
   Pas de routine de linge, comme demandé. Les chantiers arriveront en phase 2c. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, R = QG.recur;
  const DOM = 'maison';
  const SUGGESTIONS = ['Aspirateur', 'Sols', 'Salle de bain', 'Toilettes', 'Cuisine à fond', 'Poussière', 'Frigo', 'Poubelles et tri', 'Vitres', 'Plantes'];
  const RHYTHMS = [
    { value: 'daily', label: 'Chaque jour', rule: () => ({ freq: 'daily', interval: 1 }) },
    { value: 'daily2', label: 'Tous les 2 jours', rule: () => ({ freq: 'daily', interval: 2 }) },
    { value: 'daily3', label: 'Tous les 3 jours', rule: () => ({ freq: 'daily', interval: 3 }) },
    { value: 'weekly', label: 'Chaque semaine', rule: (wds) => ({ freq: 'weekly', interval: 1, weekdays: wds }) },
    { value: 'biweekly', label: 'Toutes les 2 semaines', rule: (wds) => ({ freq: 'weekly', interval: 2, weekdays: wds }) },
    { value: 'monthly', label: 'Chaque mois', rule: () => ({ freq: 'monthly', interval: 1 }) }
  ];

  const routines = () => S.state.tasks.filter((t) => t.domainId === DOM && t.recurrence && t.recurrence.freq && t.status !== 'terminee')
    .sort((a, b) => (a.plannedDate || '9999').localeCompare(b.plannedDate || '9999'));

  QG.spaceExtras = QG.spaceExtras || {};
  QG.spaceExtras.maison = () => {
    const list = routines();
    const today = U.today();
    const people = ui.personOptions();
    return `
      <section class="card routines-card">
        <header class="card-head"><h2>${ui.icon('repeat')}Routines de ménage</h2></header>
        <p class="muted">Une routine revient toute seule : quand tu la coches, la suivante se programme à la bonne date. Elle apparaît dans « Routines du jour » sur l’accueil le jour venu.</p>
        ${list.length ? `<ul class="mini-list routine-list">${list.map((t) => `<li>
            <span class="routine-main"><button type="button" class="link-btn" data-action="task-edit" data-id="${t.id}">${U.esc(t.title)}</button>
            <span class="muted small">${U.esc(R.describe(t.recurrence))} · ${Array.isArray(t.rotation) && t.rotation.length > 1 ? `en alternance ${U.esc(t.rotation.map(S.personName).join(' / '))}, cette fois ${U.esc(S.personName(t.ownerId))}` : (t.withIds || []).length && S.peopleOf(t).length >= S.state.settings.people.length ? 'tout le monde' : U.esc(S.peopleOf(t).length > 1 ? S.peopleOf(t).map(S.personName).join(' + ') + ' ensemble' : S.personName(t.ownerId))}${t.plannedDate ? ` · prochaine : ${U.esc(U.relDay(t.plannedDate).toLowerCase())}` : ''}</span></span>
            ${ui.demoBadge(t)}
            <button type="button" class="icon-btn" data-action="routine-stop" data-id="${t.id}" aria-label="Arrêter la routine ${U.esc(t.title)}" title="Arrêter cette routine">${ui.icon('close')}</button></li>`).join('')}</ul>`
          : '<p class="muted">Aucune routine pour l’instant.</p>'}
        <form class="routine-add form-grid">
          <label class="field span-2"><span class="field-label">Nouvelle routine</span><input type="text" name="title" placeholder="Ex. : aspirateur salon et cuisine" autocomplete="off" required></label>
          <div class="span-2 chip-row" aria-label="Idées">${SUGGESTIONS.map((s) => `<button type="button" class="chip chip-btn" data-fill="${U.esc(s)}">${U.esc(s)}</button>`).join('')}</div>
          ${ui.field('Rythme', ui.select('rhythm', RHYTHMS.map((r) => ({ value: r.value, label: r.label })), 'weekly'))}
          <fieldset class="field span-2 wd-field"><legend class="field-label">Quels jours</legend>
            <div class="inline-checks">${U.WEEK_ORDER.map((d) => `<label class="check day-check"><input type="checkbox" name="wd" value="${d}" ${d === 6 ? 'checked' : ''}><span>${U.esc(U.cap(U.WEEKDAYS[d]).slice(0, 3))}</span></label>`).join('')}</div></fieldset>
          ${ui.field('Qui', ui.select('ownerId', people, S.state.settings.currentPerson))}
          ${ui.field('Avec', ui.select('mode', [{ value: '', label: 'Seul(e)' }, { value: 'tous', label: 'Tout le monde ensemble' }, { value: 'ensemble', label: 'Ensemble avec…' }, { value: 'alternance', label: 'En alternance avec…' }], ''))}
          ${ui.field('L’autre personne', ui.select('altId', [{ value: '', label: '—' }].concat(people), ''), 'Tout le monde : toute la famille la fait en même temps. Ensemble : les deux. Alternance : une fois chacun.')}
          ${ui.field('Taille', ui.select('size', [{ value: 'rapide', label: 'Rapide' }, { value: 'moyenne', label: 'Moyenne' }], 'rapide'))}
          <div class="span-2"><button type="submit" class="btn btn-primary">${ui.icon('plus')}Ajouter la routine</button></div>
        </form>
      </section>`;
  };

  QG.spaceMounts = QG.spaceMounts || {};
  QG.spaceMounts.maison = (root) => {
    const f = root.querySelector('.routine-add'); if (!f) return;
    const rh = f.querySelector('[name=rhythm]'); const wdField = f.querySelector('.wd-field');
    const sync = () => { wdField.hidden = !['weekly', 'biweekly'].includes(rh.value); };
    rh.addEventListener('change', sync); sync();
    f.querySelectorAll('[data-fill]').forEach((b) => b.addEventListener('click', () => { const i = f.querySelector('[name=title]'); i.value = b.dataset.fill; i.focus(); }));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = ui.formData(f); if (!d.title.trim()) return;
      const r = RHYTHMS.find((x) => x.value === d.rhythm);
      const wds = [...f.querySelectorAll('[name=wd]:checked')].map((x) => +x.value);
      if (['weekly', 'biweekly'].includes(d.rhythm) && !wds.length) { ui.toast('Choisis au moins un jour', 'error'); return; }
      const rule = r.rule(wds);
      const other = d.altId && d.altId !== d.ownerId ? d.altId : null;
      if (d.mode && d.mode !== 'tous' && !other) { ui.toast('Choisis l’autre personne', 'error'); return; }
      const rotation = d.mode === 'alternance' && other ? [d.ownerId, other] : null;
      const withIds = d.mode === 'tous' ? S.state.settings.people.map((x) => x.id).filter((x) => x !== d.ownerId) : d.mode === 'ensemble' && other ? [other] : [];
      const today = U.today();
      const first = R.occursOn(rule, today, today) ? today : R.next(rule, today, today);
      S.addTask({ title: d.title.trim(), domainId: DOM, ownerId: d.ownerId, size: d.size, recurrence: rule, plannedDate: first, routine: true, rotation, withIds });
      ui.toast(`Routine ajoutée · première fois ${U.relDay(first).toLowerCase()}`, 'success');
    });
  };
  QG.actions['routine-stop'] = (el) => {
    const t = S.task(el.dataset.id); if (!t) return;
    ui.confirm({ title: 'Arrêter cette routine ?', message: `« ${U.esc(t.title)} » ne reviendra plus. Tu pourras la recréer à tout moment.`, confirmLabel: 'Arrêter',
      onConfirm: () => { S.deleteTask(t.id); ui.toast('Routine arrêtée', 'success'); } });
  };
})(window.QG);
