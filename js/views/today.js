/* Mon QG — écran « Aujourd'hui » : tout ce qu'il faut pour passer à l'action, sans décider de tout. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, P = QG.planner;

  const card = (title, icon, content, extra = '', cls = '') => `
    <section class="card ${cls}">
      <header class="card-head"><h2>${ui.icon(icon)}${title}</h2>${extra}</header>
      ${content}
    </section>`;

  QG.views.aujourdhui = {
    render(p) {
      p = p || {};
      const st = S.state;
      const today = U.today();
      const who = st.settings.currentPerson;
      const name = S.personName(who);
      const plan = P.get(st, today, who);
      const stale = P.isStale(st, today, who);
      const now = U.nowMin();
      const hour = Math.floor(now / 60);
      const hello = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';

      // ---- Mode de la semaine (gros boutons) ----
      const weekMode = P.weekMode(st, today, who);
      const weekBar = QG.weekModeBar(today, who);

      // ---- 3 priorités ----
      const top = P.topThree(st, today, who);
      const postit = (x, i) => {
        const t = x.t; const done = t.status === 'terminee';
        return `<li class="postit postit-${i + 1} ${done ? 'is-done' : ''}">
          <span class="postit-num">${i + 1}.</span>
          <button type="button" class="postit-title" data-action="task-edit" data-id="${t.id}">${U.esc(t.title)}</button>
          <span class="postit-meta">${[S.domain(t.domainId) ? S.domain(t.domainId).name : '', t.dueDate ? U.cap(U.relDay(t.dueDate)) : '', t.size ? S.sizeLabel(t.size) : ''].filter(Boolean).map(U.esc).join(' · ')}${t.demo ? ' · exemple' : ''}</span>
          ${x.manual ? '' : '<span class="postit-auto">suggestion</span>'}
          <span class="postit-actions">
            <button type="button" class="check-btn" data-action="task-toggle" data-id="${t.id}" aria-pressed="${done}" aria-label="${done ? 'Marquer comme non terminée' : 'Marquer comme terminée'} : ${U.esc(t.title)}">${ui.icon('check')}</button>
            <button type="button" class="icon-btn ${x.manual ? 'is-on' : ''}" data-action="task-star" data-id="${t.id}" aria-label="${x.manual ? 'Retirer de mes priorités du jour' : 'Confirmer comme priorité du jour'}" title="${x.manual ? 'Retirer des priorités' : 'Confirmer cette priorité'}">${ui.icon('star')}</button>
            <button type="button" class="icon-btn" data-action="task-menu" data-id="${t.id}" aria-label="Plus d'actions">${ui.icon('more')}</button>
          </span>
        </li>`;
      };
      const topHtml = top.length
        ? `<ol class="postits">${top.map(postit).join('')}</ol>`
        : `<p class="muted">Aucune priorité urgente. Touche l’étoile ${ui.icon('star', 'ic-inline')} d’une tâche pour la choisir comme priorité du jour.</p>`;

      // ---- Programme : une simple liste pour la journée (pas de moments, rien ne se grise avec l'heure) ----
      const events = QG.recur.eventsOn(st, today, who);
      const allDay = events.filter((e) => e.allDay);
      const conflicts = QG.recur.conflicts(events);

      const taskInMoment = (i) => {
        const t = S.task(i.taskId);
        if (!t) return '';
        const extra = `
          <button type="button" class="icon-btn" data-action="task-postpone" data-id="${t.id}" aria-label="Reporter" title="Reporter">${ui.icon('arrowRight')}</button>
          <button type="button" class="icon-btn" data-action="plan-remove" data-id="${t.id}" aria-label="Retirer du programme du jour" title="Retirer du programme">${ui.icon('close')}</button>`;
        return QG.taskRow(t, { reason: i.reason, extraActions: extra, noStar: true, hidePlanned: true });
      };
      const planTasks = (plan.items || []).filter((i) => i.type === 'task');
      const stats = plan.stats || { free: 0, budget: 0, used: 0 };
      const usedMin = planTasks.reduce((n, i) => n + U.toMin(i.end) - U.toMin(i.start), 0);
      void stats;
      const programme = `
        ${stale ? `<div class="hint-box hint-action">${ui.icon('refresh')}<span>Tes tâches ont changé depuis le calcul du programme.</span><button type="button" class="btn btn-soft btn-sm" data-action="plan-recompute">Recalculer</button></div>` : ''}
        ${conflicts.length ? `<div class="hint-box hint-warn">${ui.icon('alert')}<span>Conflit horaire : ${conflicts.map(([a, b]) => `« ${U.esc(a.title)} » et « ${U.esc(b.title)} »`).join(' ; ')}.</span></div>` : ''}
        ${allDay.length ? `<ul class="allday-list">${allDay.map((e) => `<li><button type="button" class="chip chip-allday" data-action="event-edit" data-id="${e.id}" data-date="${today}">${ui.icon('calendar')}${U.esc(e.title)}</button></li>`).join('')}</ul>` : ''}
        ${(plan.notes || []).map((n) => `<p class="muted">${U.esc(n)}</p>`).join('')}
        ${planTasks.length ? `<ul class="task-list day-list">${planTasks.map(taskInMoment).join('')}</ul>` : '<p class="muted">Rien de proposé aujourd’hui. Profites-en, ou ajoute une tâche avec le bouton +.</p>'}
        <p class="plan-stats">${ui.icon('info')}<span>Environ ${U.fmtDuration(usedMin)} de tâches pour la journée, sans heure ni moment imposés : fais-les quand tu veux, dans l’ordre qui te convient. Tes rendez-vous sont dans « Rendez-vous fixes ». Le programme ne remplit jamais plus de ${weekMode === 'chargee' ? Math.round(st.settings.planner.fillRatio / 2) : st.settings.planner.fillRatio} % de ton temps libre${weekMode === 'chargee' ? ' (semaine chargée)' : ''}.</span></p>
        ${(plan.unplaced || []).length ? `
          <details class="unplaced">
            <summary>${U.plural(plan.unplaced.length, 'tâche importante non placée', 'tâches importantes non placées')} aujourd'hui — pourquoi ?</summary>
            <ul class="task-list">${plan.unplaced.map((u) => { const t = S.task(u.taskId); return t ? QG.taskRow(t, { reason: u.reason }) : ''; }).join('')}</ul>
            <p class="field-hint">Elles ne sont pas reportées automatiquement : elles restent dans tes tâches. Tu peux les reporter, les découper ou retirer autre chose du programme.</p>
          </details>` : ''}`;

      // ---- Colonne latérale ----

      const fixed = events.filter((e) => !e.allDay);
      const fixedHtml = fixed.length || allDay.length ? `<ul class="mini-list">${allDay.concat(fixed).map((e) => `<li class="${S.eventDone(e.id, today) ? 'is-done' : ''} has-bubble">${QG.eventDoneBtn(e, today)}<span class="mini-time">${e.allDay ? 'Journée' : e.start}</span><button type="button" class="link-btn" data-action="event-edit" data-id="${e.id}" data-date="${today}">${U.esc(e.title)}</button>${ui.demoBadge(e)}${S.eventDone(e.id, today) ? `<span class="chip chip-soft">${ui.icon('check', 'ic-inline')}Fait</span>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Aucun rendez-vous aujourd’hui.</p>';


      const limit = U.addDays(today, 7);
      const dues = st.tasks.filter((t) => t.status !== 'terminee' && t.dueDate && t.dueDate <= limit && S.isFor(t, who)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      const projDues = st.projects.filter((p) => p.status !== 'termine' && p.dueDate && p.dueDate <= U.addDays(today, 21));
      const duesHtml = dues.length || projDues.length ? `<ul class="mini-list">${dues.map((t) => `<li><span class="mini-time ${t.dueDate < today ? 'is-late' : ''}">${U.esc(U.cap(U.relDay(t.dueDate)))}</span><button type="button" class="link-btn" data-action="task-edit" data-id="${t.id}">${U.esc(t.title)}</button></li>`).join('')}${projDues.map((p) => `<li><span class="mini-time">${U.fmtDM(p.dueDate)}</span><a class="link-btn" href="#/objectifs">${ui.icon('target', 'ic-inline')}${U.esc(p.name)}</a></li>`).join('')}</ul>` : '<p class="muted">Aucune échéance dans les 7 prochains jours.</p>';

      // Routines du jour : les miennes et celles des enfants (que je suis).
      const kidIds = st.settings.people.filter((p) => p.kid).map((p) => p.id);
      const routines = st.tasks.filter((t) => t.status !== 'terminee' && (S.isFor(t, who) || kidIds.some((k) => S.isFor(t, k))) && t.recurrence && t.recurrence.freq && t.plannedDate === today);
      const routineList = `<ul class="task-list">${routines.map((t) => QG.taskRow(t, { hidePlanned: true })).join('')}</ul>`;
      const routinesHtml = !routines.length ? '<p class="muted">Aucune routine prévue aujourd’hui.</p>'
        : routineList;

      const doneToday = st.tasks.filter((t) => t.status === 'terminee' && t.doneAt && isTodayParis(t.doneAt, today));
      const doneHtml = doneToday.length ? `<ul class="task-list">${doneToday.map((t) => QG.taskRow(t)).join('')}</ul>` : '<p class="muted">Rien encore. La première coche est souvent la plus difficile.</p>';

      const mealHtml = QG.food ? QG.food.homeLink(who) : '';

      const projects = S.goals(st).filter((p) => p.showOnHome && p.status === 'actif');
      const projHtml = projects.length ? `<ul class="mini-list proj-mini">${projects.map((p) => { const pr = S.projectProgress(p); return `<li><a href="#/objectifs" class="link-btn">${U.esc(p.name)}</a><div class="progress" role="progressbar" aria-valuenow="${pr}" aria-valuemin="0" aria-valuemax="100" aria-label="Avancement ${pr} %"><span style="width:${pr}%"></span></div>${(() => { const n = S.nextStep(p); return n ? `<span class="small">${ui.icon('arrowRight', 'ic-inline')}${U.esc(n.title)}</span>` : ''; })()}</li>`; }).join('')}</ul>` : '<p class="muted">Aucun objectif affiché sur l’accueil.</p>';

      const backupDays = st.meta.lastExportAt ? U.diffDays(st.meta.lastExportAt.slice(0, 10), today) : null;
      const backupHint = (backupDays == null || backupDays > 7) && S.demoCount() < st.tasks.length + st.events.length + st.projects.length
        ? `<div class="hint-box hint-action">${ui.icon('download')}<span>${backupDays == null ? 'Tu n’as encore jamais exporté de sauvegarde.' : `Dernière sauvegarde exportée il y a ${backupDays} jours.`}</span><button type="button" class="btn btn-soft btn-sm" data-action="export">Exporter</button></div>` : '';
      const demoHint = S.demoCount() ? `<div class="hint-box">${ui.icon('info')}<span>Les éléments marqués <span class="chip chip-demo">Exemple</span> sont fictifs. Tu pourras tous les supprimer d’un clic dans <a href="#/reglages">Réglages</a>.</span></div>` : '';

      const wbCard = QG.wellbeing && !QG.isMember() ? QG.wellbeing.homeCard(who) : '';
      const moodCard = QG.wellbeing ? QG.wellbeing.homeMoodCard(who) : '';
      const nbRdv = events.filter((e) => !e.allDay && U.toMin(e.end) > now).length;
      const nbTop = top.filter((x) => x.t.status !== 'terminee').length;
      const summary = [nbRdv ? U.plural(nbRdv, 'rendez-vous', 'rendez-vous') + (now > 9 * 60 ? ' encore' : '') : (events.some((e) => !e.allDay) ? 'Plus de rendez-vous' : 'Aucun rendez-vous'), nbTop ? U.plural(nbTop, 'priorité', 'priorités') : 'pas de priorité urgente'].join(' et ') + ' aujourd’hui. ' + (nbTop || nbRdv ? 'Le reste peut attendre.' : 'Journée légère, profites-en.');
      const H = QG.home;
      const d = QG.review.day(st, today, who);
      H.from('done', d.done);
      const proId = S.defaultProDomain();
      const cash = proId && QG.business ? QG.business.month(st, proId, today.slice(0, 7)) : null;
      const doneRoutines = st.tasks.filter((t) => t.status === 'terminee' && t.recurrence && t.recurrence.freq && t.plannedDate === today && (S.isFor(t, who) || kidIds.some((k) => S.isFor(t, k))) && t.doneAt && isTodayParis(t.doneAt, today));
      const hints = [
        S.demoCount() ? `<a class="pill" href="#/reglages">${ui.icon('info')}Données d’exemple : à supprimer dans Réglages</a>` : '',
        backupHint ? `<button type="button" class="pill pill-action" data-action="export">${ui.icon('download')}${backupDays == null ? 'Exporter une première sauvegarde' : `Sauvegarde : ${backupDays} jours`}</button>` : ''
      ].filter(Boolean).join('');
      // ---------- Agenda fusionné : Semaine = le carnet (planner), Jour / Mois = les rendez-vous ----------
      const vue = ['jour', 'mois'].includes(p.vue) ? p.vue : 'semaine';
      const ref = U.isISODate(p.date || '') ? p.date : U.isISODate(p.semaine || '') ? p.semaine : today;
      const qui = p.qui || 'tous';
      let agTitle, agPrev, agNext, agBody;
      if (vue === 'semaine') {
        const mon = U.startOfWeek(ref);
        agTitle = `La semaine <em>du ${+mon.slice(8)} ${U.esc(U.fmtLong(mon).split(' ').slice(2, 3).join(' '))}</em>`;
        agPrev = `#/aujourdhui?semaine=${U.addDays(mon, -7)}`; agNext = `#/aujourdhui?semaine=${U.addDays(mon, 7)}`;
        agBody = QG.views.planner.render({ semaine: mon, _book: true });
      } else {
        const c = QG.views.agenda.render({ vue, date: ref, qui, _core: true });
        agTitle = U.esc(c.title); agBody = `<div class="agenda-card">${c.body}</div>`;
        agPrev = `#/aujourdhui?vue=${vue}&date=${c.prev}&qui=${qui}`; agNext = `#/aujourdhui?vue=${vue}&date=${c.next}&qui=${qui}`;
      }
      const isNow = vue === 'semaine' ? U.startOfWeek(ref) === U.startOfWeek(today) : vue === 'jour' ? ref === today : ref.slice(0, 7) === today.slice(0, 7);
      const ribbon = (v, l) => `<a href="#/aujourdhui${v === 'semaine' ? (vue === 'semaine' ? '' : `?semaine=${ref}`) : `?vue=${v}&date=${ref}&qui=${qui}`}" class="${vue === v ? 'on' : ''}" ${vue === v ? 'aria-current="page"' : ''}>${l}</a>`;
      const F = QG.salonFeed; const fc = F && F.cache(); const fst = F && F.status.state;
      const feedWarn = !F || QG.isMember() ? '' : (!F.url() && !fc) ? `<p class="ag-warn">${ui.icon('alert')}Ton agenda en ligne n’est pas encore relié : <a href="#/reglages?bloc=agenda-salon">Réglages › Agenda du salon</a>.</p>`
        : (fst === 'blocked' || fst === 'error') ? `<p class="ag-warn">${ui.icon('alert')}Ton agenda en ligne n’a pas pu être lu. ${U.esc(F.status.message || '')}</p>` : '';
      const agenda = `<section class="hc-book" aria-label="Agenda">
          <header class="hc-bh">
            <a class="hc-arr" href="${agPrev}" aria-label="Période précédente">${ui.icon('chevronLeft')}</a>
            <h2>${agTitle}</h2>
            <a class="hc-arr" href="${agNext}" aria-label="Période suivante">${ui.icon('chevronRight')}</a>
            <nav class="hc-ribbons" aria-label="Affichage">${ribbon('jour', 'Jour')}${ribbon('semaine', 'Semaine')}${ribbon('mois', 'Mois')}</nav>
            ${isNow ? '' : `<a class="hc-today" href="#/aujourdhui${vue === 'semaine' ? '' : `?vue=${vue}&qui=${qui}`}">Aujourd’hui</a>`}
            <span class="hc-sp"></span>
            ${vue !== 'semaine' ? ui.select('qui', [{ value: 'tous', label: 'Tout le monde' }].concat(ui.personOptions()), qui, 'id="agenda-who" class="hc-who" aria-label="Afficher l’agenda de"') : ''}
            ${stale ? `<button type="button" class="hc-recalc" data-action="plan-recompute" title="Recalculer le programme du jour">${ui.icon('refresh')}<span>Mes tâches ont changé</span></button>` : ''}
            <button type="button" class="hc-tool" data-action="event-new" data-date="${vue === 'semaine' ? today : ref}">${ui.icon('plus')}<span>Rendez-vous</span></button>
          </header>
          ${QG.schoolHol && !QG.schoolHol.zone() && !st.settings.schoolZoneAsked ? `<p class="ag-hint">${ui.icon('school')}Afficher les vacances scolaires dans l’agenda : <button type="button" class="btn-link" data-action="school-zone">choisir ma zone</button></p>` : ''}
          ${feedWarn}
          ${vue === 'semaine' && QG.wishTray ? QG.wishTray() : ''}
          ${agBody}
        </section>`;

      return `<div class="home2 home3 ${H.fresh ? 'is-intro' : ''}">
        ${hints ? `<div class="home-hints">${hints}</div>` : ''}
        <div class="h3-top h4-top">
          ${H.hero({ today, who, hello, name, d, nbRdv, cash: null, weekMode, quote: QG.affirmCard && !QG.isMember() ? QG.affirmCard(today, { compact: true }) : '' })}
          <div class="h4-side">${H.menu(st, today)}${H.routines(routines, doneRoutines, weekMode)}</div>
        </div>
        ${QG.evening && !QG.isMember() ? QG.evening.home(who) : ''}
        ${agenda}
        <div class="hg">
          ${H.reseaux(st, today, who)}
          ${QG.isMember() ? '' : H.mood(st, today, who)}
        </div>
        ${wbCard ? `<div class="home-wb">${wbCard}</div>` : ''}
      </div>`;
    },
    mount(root, p) {
      p = p || {};
      if (QG.home) QG.home.animate(root);
      if (QG.visionImg) QG.visionImg.fill(root);
      if (!['jour', 'mois'].includes(p.vue)) QG.views.planner.mount(root, { semaine: p.semaine || p.date });
      const sel = root.querySelector('#agenda-who');
      if (sel) sel.addEventListener('change', () => QG.go('aujourdhui', Object.assign({}, p, { qui: sel.value })));
    }
  };

  // Barre « Ma semaine » : 3 gros boutons visuels. Réutilisée dans la fenêtre des semaines à venir.
  QG.weekModeBar = (date, who) => {
    const cur = P.weekMode(S.state, date, who);
    const monday = U.startOfWeek(date);
    return `<section class="week-mode" aria-label="Ma semaine">
      <span class="week-mode-label">Ma semaine</span>
      <div class="week-mode-btns" role="group" aria-label="Mode de la semaine">${P.WEEK_MODES.map((m) => `
        <button type="button" class="wm-btn wm-${m.value} ${cur === m.value ? 'is-on' : ''}" data-action="week-mode" data-mode="${m.value}" data-date="${monday}" aria-pressed="${cur === m.value}" title="${U.esc(m.hint)}">
          <span class="wm-ico">${ui.icon(m.icon)}</span><span class="wm-text"><strong>${m.label}</strong><small>${U.esc(m.hint)}</small></span></button>`).join('')}</div>
      <button type="button" class="btn-link wm-next" data-action="week-modes-next">${ui.icon('calendar', 'ic-inline')}Prévoir mes prochaines semaines</button>
    </section>`;
  };
  QG.actions['school-zone'] = () => {
    const st = S.state; const H = QG.schoolHol;
    ui.modal({ title: 'Vacances scolaires',
      body: `<p class="lead-text">Une petite pastille ${ui.icon('school', 'ic-inline')} s’affiche sur les jours de vacances scolaires dans l’agenda. Calendrier officiel (data.gouv.fr), connu jusqu’au ${U.esc(U.fmtShort(H.last()))}.</p>
        <div class="radio-list">${H.ZONES.map((z) => `<label class="check"><input type="radio" name="zone" value="${z.value}" ${H.zone() === z.value ? 'checked' : ''}><span>${U.esc(z.label)}</span></label>`).join('')}</div>`,
      actions: [{ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: (m) => { const v = (m.querySelector('[name=zone]:checked') || {}).value || '';
        st.settings.schoolZone = v; st.settings.schoolZoneAsked = true; S.commit(); ui.toast(v ? `Vacances scolaires de la zone ${v} affichées` : 'Vacances scolaires masquées', 'success'); } }] });
  };
  QG.actions['week-mode'] = (el) => {
    const st = S.state; const who = st.settings.currentPerson; const today = U.today();
    P.setWeekMode(st, el.dataset.date, who, el.dataset.mode);
    const label = (P.WEEK_MODES.find((m) => m.value === el.dataset.mode) || {}).label;
    if (U.startOfWeek(today) === el.dataset.date) { P.recompute(st, today, who, 'complet'); }
    else S.commit();
    ui.toast(`Semaine du ${U.fmtDM(el.dataset.date)} : ${label.toLowerCase()}`, 'success');
    const open = document.querySelector('.wm-future');
    if (open) open.outerHTML = futureWeeks();
  };
  const futureWeeks = () => {
    const st = S.state; const who = st.settings.currentPerson; const mon = U.startOfWeek(U.today());
    return `<ul class="wm-future">${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
      const d = U.addDays(mon, 7 * i); const cur = P.weekMode(st, d, who);
      return `<li><span class="wm-week">Du ${U.esc(U.fmtDM(d))} au ${U.esc(U.fmtDM(U.addDays(d, 6)))}</span><span class="wm-mini">${P.WEEK_MODES.map((m) => `<button type="button" class="wm-chip wm-${m.value} ${cur === m.value ? 'is-on' : ''}" data-action="week-mode" data-mode="${m.value}" data-date="${d}" aria-pressed="${cur === m.value}">${ui.icon(m.icon)}${m.label}</button>`).join('')}</span></li>`;
    }).join('')}</ul>`;
  };
  QG.actions['week-modes-next'] = () => {
    ui.modal({ title: 'Mes prochaines semaines', wide: true,
      body: `<p class="lead-text">Prévois à l’avance tes vacances ou tes semaines bien remplies : le programme s’adaptera tout seul le moment venu.</p>${futureWeeks()}`,
      actions: [{ label: 'Fermer', kind: 'primary' }] });
  };

  function isTodayParis(iso, today) {
    const p = U.parisParts(new Date(iso));
    return `${p.year}-${p.month}-${p.day}` === today;
  }

  // ---- Actions du programme ----
  QG.actions['plan-recompute'] = () => {
    const st = S.state;
    P.recompute(st, U.today(), st.settings.currentPerson, 'imprevu');
    ui.toast('Programme recalculé à partir de maintenant. Les tâches épinglées et terminées sont conservées.', 'success');
  };
  QG.actions['plan-remove'] = (el) => {
    const st = S.state; const k = P.key(U.today(), st.settings.currentPerson);
    const plan = st.plans[k]; if (!plan) return;
    plan.items = plan.items.filter((i) => i.taskId !== el.dataset.id);
    plan.excluded = (plan.excluded || []).concat(el.dataset.id);
    plan.sig = P.signature(st, U.today(), st.settings.currentPerson, plan);
    S.commit();
    ui.toast('Retirée du programme d’aujourd’hui (la tâche est conservée).');
  };
  QG.actions['plan-move'] = (el) => {
    const st = S.state; const today = U.today(); const who = st.settings.currentPerson;
    const plan = st.plans[P.key(today, who)];
    const item = plan && plan.items.find((i) => i.taskId === el.dataset.id);
    if (!item) return;
    const now = U.nowMin();
    const moments = P.moments(st, today, who, plan).filter((m) => m.kind === 'moment' && m.start != null && m.end > now);
    ui.modal({
      title: 'Déplacer vers…',
      body: `<div class="menu-list">${moments.map((m) => `<button type="button" class="menu-item" data-m="${m.start}">${ui.icon('clock')}<span>${U.esc(m.label)}${m.context ? ' <span class="muted">· ' + U.esc(m.context) + '</span>' : ''}</span><span class="muted">${U.toHHMM(m.start)} – ${U.toHHMM(m.end)}</span></button>`).join('') || '<p class="muted">Plus aucun moment libre aujourd’hui. Tu peux la reporter.</p>'}</div>
        <p class="field-hint">La tâche sera « épinglée » : un recalcul ne la déplacera plus.</p>`,
      actions: item.pinned ? [{ label: 'Laisser le programme décider', run: () => { item.pinned = false; S.commit(); } }] : [],
      onMount: (m) => m.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
        ui.closeModal();
        const r = P.moveToMoment(st, today, who, item.taskId, +b.dataset.m);
        if (r && r.overflow) ui.toast('C’est noté, mais ce moment est maintenant bien rempli.', 'info');
      }))
    });
  };
  QG.actions['plan-imprevu'] = () => {
    const st = S.state; const today = U.today(); const who = st.settings.currentPerson;
    const avail = (st.settings.availability[who] || {})[U.weekday(today)] || {};
    const now = U.roundUp(U.nowMin(), 5);
    const endDay = Math.max(now + 15, U.toMin(avail.end || '19:00'));
    const opts = [[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h'], [endDay - now, 'Le reste de la journée']];
    ui.modal({
      title: 'Un imprévu ?',
      body: `<p class="lead-text">Pas de panique : on bloque le temps nécessaire et on réorganise le reste. Les rendez-vous fixes ne bougent pas, et les tâches qui ne tiennent plus ne sont pas empilées sur demain.</p>
        <label class="field"><span class="field-label">De quoi s’agit-il ? (facultatif)</span><input type="text" name="label" placeholder="Ex. : enfant malade"></label>
        <p class="field-label" style="margin-top:1rem">Combien de temps ça va prendre ?</p>
        <div class="choice-grid">${opts.map(([m, l]) => `<button type="button" class="btn btn-soft" data-min="${m}">${l}</button>`).join('')}</div>`,
      onMount: (m) => m.querySelectorAll('[data-min]').forEach((b) => b.addEventListener('click', () => {
        const label = m.querySelector('[name=label]').value.trim();
        const end = Math.min(24 * 60 - 1, now + (+b.dataset.min));
        st.events.push(S.normEvent({ title: 'Imprévu' + (label ? ' : ' + label : ''), date: today, start: U.toHHMM(now), end: U.toHHMM(end), who: [who], domainId: null }));
        ui.closeModal();
        P.recompute(st, today, who, 'imprevu');
        ui.toast('Temps bloqué et programme réorganisé.', 'success');
      }))
    });
  };
})(window.QG);
