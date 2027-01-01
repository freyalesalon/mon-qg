/* Mon QG — Maison › Chantiers (phase 2c).
   Un chantier = un objectif du domaine Maison, enrichi d'une pièce, d'un budget et d'une liste de matériel.
   Ses étapes sont de vraies tâches (on les retrouve dans « Mes tâches » et dans « Mes objectifs »). */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, W = QG.works;
  const DAYS = { 6: 'samedi', 0: 'dimanche' };
  const RHYTHMS = [[1, 'Chaque week-end'], [2, 'Un week-end sur deux'], [3, 'Un week-end sur trois'], [4, 'Un week-end sur quatre']];
  const eur = (n) => U.fmtEuro(n);
  const initial = (id) => (S.personName(id) || '?').charAt(0);
  const go = (extra) => QG.go('maison', Object.assign({ onglet: 'chantiers' }, extra || {}));

  // ---------- Prochaine session ----------
  const sessionCard = () => {
    const st = S.state; const c = W.conf(st); const today = U.today();
    if (!c.enabled) return `<section class="card works-setup">
        <div class="card-head"><h2>${ui.icon('calendar')}Sessions du week-end</h2></div>
        <p class="muted">Réserve des créneaux de travaux le week-end (pour ton conjoint par défaut). Ils apparaissent dans l’agenda et le programme du jour, et tu peux garder des week-ends libres.</p>
        <button type="button" class="btn btn-primary" data-action="works-settings">${ui.icon('settings')}Régler les sessions</button>
      </section>`;
    const next = W.sessions(st, today, 1)[0];
    const weekends = W.weekends(st, today, 8);
    const who = (c.who || []).map(S.personName).join(' et ');
    let inner = '<p class="muted">Aucune session dans les prochains mois (tous les week-ends sont libres ?).</p>';
    if (next) {
      const steps = W.stepsOn(st, next); const buy = W.toBuy(st, next);
      const candidates = W.chantiers(st).filter((p) => p.status !== 'termine').flatMap((p) => S.projectSteps(p).filter((t) => t.status !== 'terminee' && t.plannedDate !== next).map((t) => ({ p, t })));
      inner = `<div class="ws-when"><span class="ws-day">${U.esc(U.cap(U.fmtDay(next)))}</span><span class="ws-hours">${c.start} – ${c.end} · ${U.esc(who)}</span>
          <button type="button" class="btn btn-ghost btn-sm" data-action="works-free" data-sat="${W.weekendKey(next)}">${ui.icon('sun')}Garder ce week-end libre</button></div>
        <div class="ws-cols">
          <div><span class="w-k">Au programme</span>
            ${steps.length ? `<ul class="ws-list">${steps.map((t) => `<li><button type="button" class="check-btn" data-action="task-toggle" data-id="${t.id}" aria-label="Cocher : ${U.esc(t.title)}">${ui.icon('check')}</button><span>${U.esc(t.title)} <small class="muted">· ${U.esc((S.project(t.projectId) || {}).name || '')}</small></span><button type="button" class="icon-btn" data-action="works-unplan" data-id="${t.id}" aria-label="Retirer de la session" title="Retirer de la session">${ui.icon('close')}</button></li>`).join('')}</ul>` : '<p class="muted small">Rien de prévu pour l’instant.</p>'}
            ${candidates.length ? `<label class="field ws-add">${ui.select('ws-add', [{ value: '', label: '+ Ajouter une étape à cette session…' }].concat(candidates.map(({ p, t }) => ({ value: t.id, label: `${p.name} · ${t.title}` }))), '', `data-change="works-plan" data-date="${next}" aria-label="Ajouter une étape à cette session"`)}</label>` : ''}
          </div>
          <div><span class="w-k">À acheter avant</span>
            ${buy.length ? `<ul class="ws-list">${buy.map(({ p, m }) => `<li><label class="check"><input type="checkbox" data-change="mat-bought" data-p="${p.id}" data-m="${m.id}"><span>${U.esc(m.name)}${m.qty && +m.qty !== 1 ? ` × ${U.esc(String(m.qty))}` : ''} <small class="muted">${m.price ? eur(W.matTotal(m)) : ''}</small></span></label></li>`).join('')}</ul>
              <button type="button" class="btn btn-soft btn-sm" data-action="works-buytask" data-date="${next}">${ui.icon('cart')}Ajouter les achats à mes tâches</button>`
              : `<p class="muted small">${steps.length ? 'Tout le matériel est acheté.' : 'Prévois d’abord les étapes : le matériel de leurs chantiers s’affichera ici.'}</p>`}
          </div>
        </div>`;
    }
    return `<section class="card works-next">
      <div class="card-head"><h2>${ui.icon('calendar')}Prochaine session</h2><button type="button" class="icon-btn" data-action="works-settings" aria-label="Régler les sessions" title="Régler les sessions">${ui.icon('settings')}</button></div>
      ${inner}
      <div class="ws-weekends" aria-label="Les 8 prochains week-ends">${weekends.map((w) => `<button type="button" class="ws-we ${w.planned && !w.free ? 'is-work' : ''} ${w.free ? 'is-free' : ''}" data-action="${w.planned ? 'works-free' : ''}" data-sat="${w.sat}" ${w.planned ? '' : 'disabled'} title="${w.free ? 'Week-end libre (toucher pour remettre une session)' : w.planned ? 'Session prévue (toucher pour garder ce week-end libre)' : 'Pas de session ce week-end'}"><b>${+w.sat.slice(8)}</b><small>${U.esc(U.fmtShort(w.sat).split(' ').slice(2).join(' '))}</small><i>${w.free ? 'libre' : w.planned ? 'travaux' : '—'}</i></button>`).join('')}</div>
    </section>`;
  };

  // ---------- Liste des chantiers, par pièce ----------
  const chantierCard = (p) => {
    const ch = W.normChantier(p.chantier); const b = W.budget(p);
    const steps = S.projectSteps(p); const done = steps.filter((t) => t.status === 'terminee').length;
    const pr = S.projectProgress(p); const next = S.nextStep(p);
    return `<a class="ch-card ${p.status === 'termine' ? 'is-done' : ''}" href="#/maison?onglet=chantiers&chantier=${p.id}">
      <span class="ch-top"><span class="ch-name">${U.esc(p.name)}</span><span class="tav" title="Responsable : ${U.esc(S.personName(p.ownerId || 'conjoint'))}">${U.esc(initial(p.ownerId || 'conjoint'))}</span></span>
      <span class="progress"><span style="width:${pr}%"></span></span>
      <span class="ch-meta"><span>${steps.length ? `${done}/${steps.length} étapes` : 'Aucune étape'}</span><span>${b.est != null ? `${eur(b.spent)} / ${eur(b.est)}` : b.spent ? eur(b.spent) + ' dépensés' : ''}</span></span>
      ${next ? `<span class="ch-next">${ui.icon('arrowRight')}${U.esc(next.title)}</span>` : ''}
      ${p.demo ? '<span class="chip chip-soft">Exemple</span>' : ''}
    </a>`;
  };

  const listView = () => {
    const st = S.state; const all = W.chantiers(st);
    const active = all.filter((p) => p.status !== 'termine');
    const rooms = {};
    active.forEach((p) => { const r = W.normChantier(p.chantier).room || 'Sans pièce'; (rooms[r] = rooms[r] || []).push(p); });
    const est = active.reduce((a, p) => a + (W.budget(p).est || 0), 0); const spent = active.reduce((a, p) => a + W.budget(p).spent, 0);
    const finished = all.filter((p) => p.status === 'termine');
    return `
      <div class="tstats works-stats">
        <span class="tst tst-today"><b>${active.length}</b><span>chantier${active.length > 1 ? 's' : ''} en cours</span></span>
        <span class="tst tst-sort"><b>${eur(est)}</b><span>budget prévu</span></span>
        <span class="tst tst-done"><b>${eur(spent)}</b><span>déjà dépensé</span></span>
        <button type="button" class="tq-go" data-action="chantier-new" aria-label="Nouveau chantier" title="Nouveau chantier">${ui.icon('plus')}</button>
      </div>
      ${sessionCard()}
      ${active.length ? Object.keys(rooms).sort((a, b) => a === 'Sans pièce' ? 1 : b === 'Sans pièce' ? -1 : a.localeCompare(b, 'fr')).map((r) => `<section class="ch-room"><h2 class="ch-room-title">${U.esc(r)}</h2><div class="ch-grid">${rooms[r].map(chantierCard).join('')}</div></section>`).join('')
        : `<section class="card empty">${ui.icon('home')}<p>Liste ici tous les travaux qui restent, pièce par pièce. Un chantier = un nom, une pièce, ses étapes et son matériel.</p><button type="button" class="btn btn-primary" data-action="chantier-new">${ui.icon('plus')}Premier chantier</button></section>`}
      ${finished.length ? `<details class="ch-finished"><summary>${finished.length} chantier${finished.length > 1 ? 's' : ''} terminé${finished.length > 1 ? 's' : ''}</summary><div class="ch-grid">${finished.map(chantierCard).join('')}</div></details>` : ''}`;
  };

  // ---------- Fiche d'un chantier ----------
  const stepItem = (t, sessions) => {
    const done = t.status === 'terminee';
    const blocked = !done && S.isBlocked(t);
    return `<li class="step ${done ? 'is-done' : ''}">
      <button type="button" class="check-btn ${done ? 'is-checked' : ''}" data-action="task-toggle" data-id="${t.id}" aria-pressed="${done}" aria-label="${done ? 'Décocher' : 'Cocher'} : ${U.esc(t.title)}">${ui.icon('check')}</button>
      <span class="step-text"><button type="button" class="link-btn step-title" data-action="task-edit" data-id="${t.id}">${U.esc(t.title)}</button>
        ${blocked ? `<span class="chip chip-soft">${ui.icon('lock')}attend une autre étape</span>` : ''}
        ${!done && t.plannedDate ? `<span class="chip chip-soft">${ui.icon('calendar')}${U.esc(U.relDay(t.plannedDate))}</span>` : ''}
        ${!done && t.size ? `<span class="chip chip-soft">${U.esc(t.size)}</span>` : ''}
        <span class="tav" title="${U.esc(S.personName(t.ownerId))}">${U.esc(initial(t.ownerId))}</span></span>
      ${!done && sessions.length && t.plannedDate !== sessions[0] ? `<button type="button" class="btn btn-ghost btn-sm" data-action="works-plan-next" data-id="${t.id}" data-date="${sessions[0]}" title="Prévoir à la prochaine session">${ui.icon('calendar')}${U.esc(U.fmtShort(sessions[0]))}</button>` : ''}
    </li>`;
  };

  const detailView = (p) => {
    const ch = W.normChantier(p.chantier); const b = W.budget(p);
    const steps = S.projectSteps(p); const open = steps.filter((t) => t.status !== 'terminee'); const done = steps.filter((t) => t.status === 'terminee');
    const sessions = W.sessions(S.state, U.today(), 1);
    const over = b.est != null && b.spent > b.est;
    return `
      <a class="btn btn-ghost btn-sm ch-back" href="#/maison?onglet=chantiers">${ui.icon('chevronLeft')}Tous les chantiers</a>
      <section class="card ch-detail">
        <div class="ch-d-head">
          <div><span class="eyebrow">${U.esc(ch.room || 'Chantier')}</span><h2 class="ch-d-title">${U.esc(p.name)}</h2>
            <p class="muted">Responsable : ${U.esc(S.personName(p.ownerId || 'conjoint'))}${p.dueDate ? ` · avant le ${U.esc(U.fmtDMY(p.dueDate))}` : ''}${p.status === 'termine' ? ' · terminé' : ''}</p></div>
          <button type="button" class="btn btn-soft btn-sm" data-action="chantier-edit" data-id="${p.id}">${ui.icon('edit')}Modifier</button>
        </div>
        <div class="ch-kpis">
          <div class="ch-kpi"><b>${S.projectProgress(p)} %</b><small>avancement</small></div>
          <div class="ch-kpi"><b>${b.est != null ? eur(b.est) : '—'}</b><small>budget prévu</small></div>
          <div class="ch-kpi ${over ? 'is-over' : ''}"><b>${eur(b.spent)}</b><small>dépensé${over ? ' · au-dessus du prévu' : ''}</small></div>
          <div class="ch-kpi"><b>${eur(b.matAll - b.bought)}</b><small>matériel restant à acheter</small></div>
        </div>
      </section>
      <div class="ch-d-grid">
        <section class="card">
          <div class="card-head"><h2>${ui.icon('list')}Étapes</h2></div>
          <ul class="step-list2">${open.map((t) => stepItem(t, sessions)).join('') || '<li class="muted">Aucune étape en cours.</li>'}</ul>
          <form class="step-add ch-step-add" data-project="${p.id}">
            <input type="text" name="step" placeholder="Ajouter une étape…" autocomplete="off" aria-label="Ajouter une étape">
            ${ui.select('size', [{ value: '', label: 'Taille ?' }, { value: 'rapide', label: 'Rapide' }, { value: 'moyenne', label: 'Moyenne' }, { value: 'grosse', label: 'Grosse' }], '', 'aria-label="Taille de l’étape"')}
            <button type="submit" class="btn btn-soft btn-sm">Ajouter</button>
          </form>
          <p class="field-hint">Pour qu’une étape attende une autre (ex. carrelage après plomberie), ouvre-la : « Dépend de ».</p>
          ${done.length ? `<details class="proj-tasks"><summary>${done.length} étape${done.length > 1 ? 's' : ''} faite${done.length > 1 ? 's' : ''}</summary><ul class="step-list2">${done.map((t) => stepItem(t, [])).join('')}</ul></details>` : ''}
        </section>
        <section class="card">
          <div class="card-head"><h2>${ui.icon('cart')}Matériel</h2><span class="muted small">${eur(b.matAll)} au total</span></div>
          ${ch.materials.length ? `<ul class="mat-list">${ch.materials.map((m) => `<li class="${m.bought ? 'is-bought' : ''}">
              <label class="check"><input type="checkbox" data-change="mat-bought" data-p="${p.id}" data-m="${m.id}" ${m.bought ? 'checked' : ''}><span>${U.esc(m.name)}</span></label>
              <span class="mat-q">${m.qty && +m.qty !== 1 ? '× ' + U.esc(String(m.qty)) : ''}</span>
              <span class="mat-p">${m.price ? eur(W.matTotal(m)) : ''}</span>
              <button type="button" class="icon-btn" data-action="mat-del" data-p="${p.id}" data-m="${m.id}" aria-label="Retirer ${U.esc(m.name)}">${ui.icon('close')}</button></li>`).join('')}</ul>` : '<p class="muted small">Ajoute ce qu’il faut acheter : il s’affichera avant la session où le chantier est prévu.</p>'}
          <form class="mat-add" data-project="${p.id}">
            <input type="text" name="name" placeholder="Matériel (ex. mortier-colle)" autocomplete="off" aria-label="Matériel" required>
            <input type="text" inputmode="decimal" name="qty" placeholder="Qté" aria-label="Quantité">
            <input type="text" inputmode="decimal" name="price" placeholder="Prix € / u." aria-label="Prix unitaire en euros">
            <button type="submit" class="btn btn-soft btn-sm">Ajouter</button>
          </form>
          <label class="field ch-other"><span class="field-label">Autres dépenses déjà faites (€)</span><input type="text" inputmode="decimal" value="${ch.otherSpent || ''}" data-change="ch-other" data-p="${p.id}" placeholder="artisan, location…"></label>
        </section>
        <section class="card ch-notes-card">
          <div class="card-head"><h2>${ui.icon('edit')}Notes</h2></div>
          <textarea class="ch-notes" rows="5" data-change="ch-notes" data-p="${p.id}" placeholder="Mesures, références, idées…">${U.esc(ch.notes)}</textarea>
        </section>
      </div>`;
  };

  QG.spaceExtras = QG.spaceExtras || {};
  QG.spaceExtras['maison-chantiers'] = (params) => {
    const p = params.chantier ? S.project(params.chantier) : null;
    return `<div class="works">${p && p.chantier ? detailView(p) : listView()}</div>`;
  };

  QG.spaceMounts = QG.spaceMounts || {};
  QG.spaceMounts['maison-chantiers'] = (root) => {
    root.querySelectorAll('.ch-step-add').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault(); const d = ui.formData(f); const title = (d.step || '').trim(); if (!title) return;
      const p = S.project(f.dataset.project);
      S.addTask({ title, projectId: p.id, domainId: 'maison', ownerId: p.ownerId || 'conjoint', size: d.size || null });
      setTimeout(() => { const i = document.querySelector('.ch-step-add input'); if (i) i.focus(); }, 20);
    }));
    root.querySelectorAll('.mat-add').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault(); const d = ui.formData(f); const name = (d.name || '').trim(); if (!name) return;
      const num = (v) => { const n = parseFloat(String(v || '').replace(',', '.')); return isFinite(n) && n > 0 ? n : null; };
      const p = S.project(f.dataset.project); p.chantier = W.normChantier(p.chantier);
      p.chantier.materials.push({ id: U.uid('m'), name, qty: num(d.qty) || 1, price: num(d.price), bought: false });
      S.commit(); setTimeout(() => { const i = document.querySelector('.mat-add [name=name]'); if (i) i.focus(); }, 20);
    }));
  };

  // ---------- Actions ----------
  const mat = (el) => { const p = S.project(el.dataset.p); p.chantier = W.normChantier(p.chantier); return { p, m: p.chantier.materials.find((x) => x.id === el.dataset.m) }; };
  QG.actions['mat-bought'] = (el) => { const { m } = mat(el); if (!m) return; m.bought = el.checked; S.commit(); };
  QG.actions['mat-del'] = (el) => { const { p, m } = mat(el); if (!m) return; p.chantier.materials = p.chantier.materials.filter((x) => x !== m); S.commit(); ui.toast('Retiré de la liste'); };
  QG.actions['ch-other'] = (el) => { const p = S.project(el.dataset.p); p.chantier = W.normChantier(p.chantier); const n = parseFloat(String(el.value).replace(',', '.')); p.chantier.otherSpent = isFinite(n) && n > 0 ? n : 0; S.commit(); };
  QG.actions['ch-notes'] = (el) => { const p = S.project(el.dataset.p); p.chantier = W.normChantier(p.chantier); p.chantier.notes = el.value; S.save ? S.save() : S.commit(); ui.toast('Notes enregistrées'); };
  QG.actions['works-plan'] = (el) => { if (!el.value) return; S.updateTask(el.value, { plannedDate: el.dataset.date, ownerId: (W.conf(S.state).who || ['conjoint'])[0] }); ui.toast('Ajouté à la session', 'success'); };
  QG.actions['works-plan-next'] = (el) => { S.updateTask(el.dataset.id, { plannedDate: el.dataset.date }); ui.toast(`Prévu pour la session du ${U.fmtShort(el.dataset.date)}`, 'success'); };
  QG.actions['works-unplan'] = (el) => { S.updateTask(el.dataset.id, { plannedDate: null }); ui.toast('Retiré de la session'); };
  QG.actions['works-free'] = (el) => {
    const t = S.state.settings.travaux = W.conf(S.state); const sat = el.dataset.sat;
    t.free = t.free.includes(sat) ? t.free.filter((x) => x !== sat) : t.free.concat(sat).sort();
    S.commit(); ui.toast(t.free.includes(sat) ? `Week-end du ${U.fmtShort(sat)} gardé libre` : 'Session remise', 'success');
  };
  QG.actions['works-buytask'] = (el) => {
    const d = el.dataset.date; const items = W.toBuy(S.state, d);
    if (!items.length) return;
    const title = `Acheter pour les travaux du ${U.fmtShort(d)} : ${items.map(({ m }) => m.name).join(', ')}`;
    const exists = S.state.tasks.some((t) => t.status !== 'terminee' && t.title === title);
    if (exists) { ui.toast('Cette tâche d’achat existe déjà.'); return; }
    const buyDay = U.addDays(d, -2) < U.today() ? U.today() : U.addDays(d, -2);
    S.addTask({ title, works: true, domainId: 'maison', ownerId: (W.conf(S.state).who || ['conjoint'])[0], plannedDate: buyDay, dueDate: U.addDays(d, -1) < U.today() ? U.today() : U.addDays(d, -1), size: 'moyenne',
      description: items.map(({ p, m }) => `• ${m.name}${m.qty && +m.qty !== 1 ? ' × ' + m.qty : ''}${m.price ? ' (' + U.fmtEuro(W.matTotal(m)) + ')' : ''} — ${p.name}`).join('\n') });
    ui.toast(`Tâche d’achat créée pour ${U.relDay(buyDay).toLowerCase()}`, 'success');
  };

  QG.actions['works-settings'] = () => {
    const c = W.conf(S.state);
    ui.modal({
      title: 'Sessions de travaux du week-end',
      body: `<form class="form-grid" id="works-form">
        <label class="check span-2"><input type="checkbox" name="enabled" ${c.enabled ? 'checked' : ''}><span><strong>Prévoir des sessions de travaux</strong></span></label>
        ${ui.field('Rythme', ui.select('interval', RHYTHMS.map(([v, l]) => ({ value: String(v), label: l })), String(c.interval)))}
        ${ui.field('À partir du week-end du', `<input type="date" name="anchor" value="${W.weekendKey(U.today())}">`, 'Utile pour « un week-end sur deux » : la 1re session tombe ce week-end-là.')}
        <fieldset class="field span-2 subfield"><legend class="field-label">Quels jours</legend><div class="inline-checks">${[6, 0].map((d) => `<label class="check"><input type="checkbox" name="days" data-multi="1" value="${d}" ${(c.days || []).includes(d) ? 'checked' : ''}><span>${U.cap(DAYS[d])}</span></label>`).join('')}</div></fieldset>
        ${ui.field('Début', ui.timeSelect('start', c.start))}
        ${ui.field('Fin', ui.timeSelect('end', c.end))}
        <fieldset class="field span-2 subfield"><legend class="field-label">Qui fait les travaux</legend><div class="inline-checks">${S.state.settings.people.map((pp) => `<label class="check"><input type="checkbox" name="who" data-multi="1" value="${pp.id}" ${(c.who || []).includes(pp.id) ? 'checked' : ''}><span>${U.esc(pp.name)}</span></label>`).join('')}</div></fieldset>
        <p class="span-2 field-hint">Les sessions apparaissent dans l’agenda et bloquent ce temps dans le programme du jour. Pour garder un week-end précis libre, touche-le dans la frise des week-ends.</p>
      </form>`,
      actions: [{ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: (m) => {
        const d = ui.formData(m);
        if (U.toMin(d.end) <= U.toMin(d.start)) { ui.toast('La fin doit être après le début.', 'error'); return false; }
        if (d.enabled && !(d.days || []).length) { ui.toast('Choisis au moins un jour.', 'error'); return false; }
        const anchorChanged = +d.interval !== c.interval || d.anchor !== W.weekendKey(U.today());
        S.state.settings.travaux = Object.assign(c, { enabled: !!d.enabled, interval: +d.interval, days: (d.days || []).map(Number), start: d.start, end: d.end,
          who: (d.who || []).length ? d.who : ['conjoint'], anchor: (anchorChanged || !c.anchor) && U.isISODate(d.anchor) ? U.addDays(d.anchor, -5) : c.anchor });
        S.commit(); ui.toast('Sessions enregistrées', 'success');
      } }]
    });
  };

  // ---------- Création / modification d'un chantier ----------
  const editor = (id) => {
    const p = id ? S.project(id) : null; const ch = W.normChantier(p && p.chantier);
    const rooms = Array.from(new Set(W.ROOMS.concat(W.chantiers(S.state).map((x) => W.normChantier(x.chantier).room).filter(Boolean))));
    ui.modal({
      title: p ? 'Modifier le chantier' : 'Nouveau chantier', wide: true,
      body: `<form class="form-grid" id="ch-form">
        <label class="field span-2"><span class="field-label">Chantier *</span><input type="text" name="name" value="${U.esc(p ? p.name : '')}" required autocomplete="off" placeholder="Ex. : Carrelage de la douche"></label>
        <label class="field"><span class="field-label">Pièce</span><input type="text" name="room" list="ch-rooms" value="${U.esc(ch.room)}" placeholder="Salle de bain…"><datalist id="ch-rooms">${rooms.map((r) => `<option value="${U.esc(r)}">`).join('')}</datalist></label>
        ${ui.field('Responsable', ui.select('ownerId', ui.personOptions(), (p && p.ownerId) || 'conjoint'))}
        <label class="field"><span class="field-label">Budget prévu (€)</span><input type="text" inputmode="decimal" name="budgetEst" value="${ch.budgetEst != null ? ch.budgetEst : ''}"></label>
        ${ui.field('À finir avant le (facultatif)', `<input type="date" name="dueDate" value="${(p && p.dueDate) || ''}">`)}
        ${p ? '' : '<label class="field span-2"><span class="field-label">Étapes (une par ligne, facultatif)</span><textarea name="steps" rows="4" placeholder="Démonter l’ancien meuble&#10;Plomberie&#10;Poser le carrelage"></textarea></label>'}
        ${p ? `<label class="check span-2"><input type="checkbox" name="finished" ${p.status === 'termine' ? 'checked' : ''}><span>Chantier terminé</span></label>` : ''}
      </form>`,
      actions: [].concat(p ? [{ label: 'Supprimer', kind: 'danger-ghost', run: () => { setTimeout(() => ui.confirm({ title: 'Supprimer ce chantier ?', message: `« ${U.esc(p.name)} » et sa liste de matériel seront supprimés. Ses étapes restent dans « Mes tâches ».`, confirmLabel: 'Supprimer', danger: true,
          onConfirm: () => { S.state.projects = S.state.projects.filter((x) => x.id !== p.id); S.state.tasks.forEach((t) => { if (t.projectId === p.id) t.projectId = null; }); S.commit(); go(); ui.toast('Chantier supprimé'); } }), 0); return true; } }] : [],
        [{ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: (m) => {
          const d = ui.formData(m); const name = (d.name || '').trim();
          if (!name) { ui.toast('Le nom du chantier est obligatoire.', 'error'); return false; }
          const be = parseFloat(String(d.budgetEst || '').replace(',', '.'));
          const chantier = Object.assign(ch, { room: (d.room || '').trim(), budgetEst: isFinite(be) ? be : null });
          if (p) {
            Object.assign(p, { name, ownerId: d.ownerId, dueDate: d.dueDate || null, chantier, status: d.finished ? 'termine' : (p.status === 'termine' ? 'actif' : p.status), demo: false });
            S.commit(); ui.toast('Chantier enregistré', 'success');
          } else {
            const np = S.normProject({ id: U.uid('p'), name, domainId: 'maison', ownerId: d.ownerId, dueDate: d.dueDate || null, chantier, showOnHome: false });
            S.state.projects.push(np);
            (d.steps || '').split('\n').map((x) => x.trim()).filter(Boolean).forEach((title, i) => S.addTask({ title, projectId: np.id, domainId: 'maison', ownerId: d.ownerId, createdAt: new Date(Date.now() + i).toISOString() }));
            S.commit(); go({ chantier: np.id }); ui.toast('Chantier créé', 'success');
          }
        } }]),
      onMount: (m) => { const f = m.querySelector('[name=name]'); if (f) f.focus(); }
    });
  };
  QG.actions['chantier-new'] = () => editor(null);
  QG.actions['chantier-edit'] = (el) => editor(el.dataset.id);
})(window.QG);
