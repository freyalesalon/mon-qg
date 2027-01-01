/* Mon QG — « Mon planner » : la semaine en carnet ouvert (deux pages), priorités de la semaine, rendez-vous et tâches
   de chaque jour, phase du cycle, onglets des mois. On fait glisser une tâche (ou un rendez-vous simple) vers un autre jour. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store;
  const MONTHS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
  const DAYN = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
  let coverSeen = false;
  let qui = 'tous';   // filtre par personne, le temps de la visite
  // Légende des couleurs, qui sert aussi de filtre.
  const legend = () => { const ps = S.state.settings.people; if (qui !== 'tous' && !S.person(qui)) qui = 'tous';
    return `<div class="pl-who" role="group" aria-label="Rendez-vous de">${[{ id: 'tous', name: 'Tous' }].concat(ps).map((x) => `<button type="button" class="${qui === x.id ? 'on' : ''}" data-action="pl-qui" data-id="${U.esc(x.id)}" aria-pressed="${qui === x.id}">${x.id === 'tous' ? '' : `<i style="background:${ui.personColor(x.id)}"></i>`}${U.esc(x.name)}</button>`).join('')}</div>`; };
  QG.actions['pl-qui'] = (el) => { qui = el.dataset.id; QG.render(); };
  const notes = (mon) => { const w = S.state.weekNotes || (S.state.weekNotes = {}); return w[mon] || (w[mon] = { priorities: [], note: '' }); };

  const phaseOf = (d, who) => {
    const C = QG.cycle; const wb = S.state.wellbeing || {};
    if (!C || !C.phaseOn || !(wb.cycleEnabled || {})[who] || wb.cycleTips === false) return null;
    return C.phaseOn((wb.periods || {})[who], d);
  };

  const dayCell = (d, who, today, extra = []) => {
    const st = S.state;
    const evs = QG.recur.eventsOn(st, d).filter((e) => qui === 'tous' || (e.who || []).includes(qui));
    const tasks = st.tasks.filter((t) => S.isFor(t, who) && t.plannedDate === d && (t.status !== 'terminee' || (t.doneAt || '').slice(0, 10) === d || t.plannedDate === d))
      .sort((a, b) => (a.status === 'terminee') - (b.status === 'terminee'));
    extra.forEach((t) => { if (t && !tasks.some((x) => x.id === t.id)) tasks.push(Object.assign(Object.create(t), { _sug: true })); });;
    const ph = phaseOf(d, who);
    const movable = (e) => !e.salon && !e.works && !e.recurrence && !e.birthday && !e.horse && st.events.some((x) => x.id === e.id);
    return `<section class="pl-day ${d === today ? 'is-today' : ''} ${d < today ? 'is-past' : ''}" data-day="${d}" style="--o:${(U.weekday(d) + 6) % 7 + 1}" aria-label="${U.esc(U.fmtLong(d))}">
      <header class="pl-dh"><span class="pl-dn">${DAYN[U.weekday(d)]}</span><b class="pl-dd">${+d.slice(8)}</b>${QG.schoolHol ? QG.schoolHol.badge(d) : ''}
        ${ph ? `<span class="pl-ph tone-${ph.tone}" title="${U.esc(ph.label)} · jour ${ph.day}">${U.esc(ph.short)}</span>` : ''}
        <button type="button" class="pl-plus" data-action="pl-add" data-day="${d}" aria-label="Ajouter le ${U.esc(U.fmtLong(d))}">${ui.icon('plus')}</button></header>
      ${QG.workHours.line(d, who)}
      <ul class="pl-items">
        ${evs.map((e) => `<li class="pl-ev ${e.salon ? 'is-salon' : ''}" style="${e.salon ? ui.evStyle(e, [ui.personColor('moi')]) : ui.evStyle(e)}" ${movable(e) ? `draggable="true" data-drag="e:${e.id}"` : ''}>
          <button type="button" data-action="event-edit" data-id="${e.id}" data-date="${d}">${e.allDay ? '' : `<small>${U.esc(e.start || '')}</small>`}<span>${U.esc(String(e.title || '').replace(/ \(exemple\)$/, ''))}</span>${e.salon || ((e.who || []).length === 1 && e.who[0] === who && !e.lock) ? '' : `<span class="pl-dots">${ui.whoDots(e)}${e.lock ? ui.icon('lock', 'ic-inline') : ''}</span>`}</button></li>`).join('')}
        ${tasks.map((t) => `<li class="pl-task ${t.status === 'terminee' ? 'is-done' : ''} ${t._sug ? 'is-sug' : ''}" draggable="true" data-drag="t:${t.id}">
          <button type="button" class="pl-check" data-action="task-toggle" data-id="${t.id}" aria-pressed="${t.status === 'terminee'}" aria-label="${t.status === 'terminee' ? 'Décocher' : 'Cocher'} : ${U.esc(t.title)}">${ui.icon('check')}</button>
          <button type="button" class="pl-tt" data-action="task-edit" data-id="${t.id}">${U.esc(t.title.replace(/ \(exemple\)$/, ''))}</button></li>`).join('')}
      </ul>
      <form class="pl-quick" data-day="${d}"><input type="text" name="t" placeholder="Tâche" aria-label="Ajouter une tâche le ${U.esc(U.fmtLong(d))}" autocomplete="off"></form>
    </section>`;
  };

  QG.views.planner = {
    render(p, tabs) {
      if (tabs == null) return QG.views.agenda.render(Object.assign({}, p, { vue: 'planner' }));
      const st = S.state; const today = U.today(); const who = st.settings.currentPerson || 'moi';
      const mon = U.startOfWeek(U.isISODate(p.semaine) ? p.semaine : today);
      const days = Array.from({ length: 7 }, (_, i) => U.addDays(mon, i));
      const sun = days[6]; const n = notes(mon);
      const year = +days[3].slice(0, 4); const curM = +days[3].slice(5, 7);
      const firstMon = (m) => { const d1 = `${year}-${String(m).padStart(2, '0')}-01`; const w = U.startOfWeek(d1); return w < d1 ? U.addDays(w, 7) : w; };
      const range = `${+mon.slice(8)} ${U.fmtShort(mon).split(' ').pop()} au ${+sun.slice(8)} ${U.fmtShort(sun).split(' ').pop()} ${sun.slice(0, 4)}`;
      const ph = phaseOf(days[3], who);
      const tip = ph && QG.cycle.TIPS[ph.key];
      const motion = st.settings.motion || 'auto';
      const cover = !p._book && !coverSeen && motion !== 'off' && !(motion === 'auto' && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      const book = `<div class="pl-book">
          ${cover ? `<button type="button" class="pl-cover" data-action="pl-open" aria-label="Ouvrir mon planner"><span class="pl-label"><b>Mon planner</b><small>${U.esc(S.personName(who))}</small></span></button>` : ''}
          <span class="pl-ribbon" aria-hidden="true"></span>
          <div class="pl-page pl-left">
            <section class="pl-week">
              <p class="pl-script">Semaine du</p><p class="pl-wtitle">${+mon.slice(8)} ${U.esc(U.fmtLong(mon).split(' ').slice(2, 3).join(' '))}</p>
              ${ph ? `<p class="pl-wph tone-${ph.tone}">${U.esc(ph.label)}${tip ? ` · <span>${U.esc(tip.title)}</span>` : ''}</p>` : ''}
              <p class="pl-sub">Priorités de la semaine</p>
              <ul class="pl-prios">${n.priorities.map((x) => `<li class="${x.done ? 'is-done' : ''}"><button type="button" class="pl-check" data-action="pl-prio" data-id="${x.id}" aria-pressed="${!!x.done}" aria-label="${x.done ? 'Décocher' : 'Cocher'} : ${U.esc(x.text)}">${ui.icon('check')}</button><span>${U.esc(x.text)}</span><button type="button" class="pl-x" data-action="pl-prio-del" data-id="${x.id}" aria-label="Retirer">${ui.icon('close')}</button></li>`).join('')}</ul>
              ${n.priorities.length < 5 ? `<form class="pl-prio-add"><input type="text" name="p" placeholder="Ajouter une priorité" autocomplete="off" aria-label="Ajouter une priorité de la semaine"></form>` : ''}
              <label class="pl-notes"><span>Notes</span><textarea rows="3" data-change="pl-note" data-week="${mon}" placeholder="Ce que je garde en tête cette semaine…">${U.esc(n.note || '')}</textarea></label>
            </section>
            ${[days[0], days[3], days[4]].map((d) => dayCell(d, who, today)).join('')}
          </div>
          <div class="pl-page pl-right">
            ${[days[1], days[2], days[5], days[6]].map((d) => dayCell(d, who, today)).join('')}
          </div>
        </div>`;
      if (p._book) return legend() + book;
      return `<div class="plnr ${cover ? 'with-cover' : ''}">
        <header class="pl-top">
          <div><p class="eyebrow">mon carnet</p><h1>Agenda</h1></div>
          <div class="pl-nav">
            <a class="icon-btn" href="#/aujourdhui?semaine=${U.addDays(mon, -7)}" aria-label="Semaine précédente">${ui.icon('chevronLeft')}</a>
            <span class="pl-range">Du ${U.esc(range)}</span>
            <a class="icon-btn" href="#/aujourdhui?semaine=${U.addDays(mon, 7)}" aria-label="Semaine suivante">${ui.icon('chevronRight')}</a>
            ${mon !== U.startOfWeek(today) ? `<a class="btn btn-soft btn-sm" href="#/agenda?vue=planner">Aujourd’hui</a>` : ''}
            <button type="button" class="btn btn-primary btn-sm" data-action="organize-open">${ui.icon('sparkle')}Organise pour moi</button>
          </div>
        </header>
        ${tabs}
        <nav class="pl-months" aria-label="Mois">${MONTHS.map((m, i) => `<a href="#/aujourdhui?semaine=${firstMon(i + 1)}" class="${i + 1 === curM ? 'on' : ''}">${m}</a>`).join('')}</nav>
        ${legend()}${book}
        <p class="field-hint pl-hint">Fais glisser une tâche ou un rendez-vous vers un autre jour. Les rendez-vous du salon et les rendez-vous qui se répètent se modifient dans l’agenda.</p>
      </div>`;
    },
    mount(root, p) {
      const mon = U.startOfWeek(U.isISODate(p.semaine) ? p.semaine : U.today());
      const pa = root.querySelector('.pl-prio-add');
      if (pa) pa.addEventListener('submit', (e) => { e.preventDefault(); const v = pa.querySelector('input').value.trim(); if (!v) return;
        notes(mon).priorities.push({ id: U.uid('wp'), text: v, done: false }); S.commit();
        setTimeout(() => { const i = document.querySelector('.pl-prio-add input'); if (i) i.focus(); }, 30); });
      QG.plannerMount(root);
    }
  };
  // Réutilisé par l'accueil : ajout rapide par jour + glisser-déposer.
  QG.plannerDayCell = dayCell;
  QG.plannerMount = (root) => {
      root.querySelectorAll('.pl-quick').forEach((f) => f.addEventListener('submit', (e) => { e.preventDefault();
        const t = f.querySelector('input').value.trim(); if (!t) return;
        S.addTask({ title: t, plannedDate: f.dataset.day, ownerId: S.state.settings.currentPerson || 'moi', inbox: false });
        setTimeout(() => { const i = document.querySelector(`.pl-quick[data-day="${f.dataset.day}"] input`); if (i) i.focus(); }, 30); }));
      // Glisser-déposer entre les jours
      let drag = null;
      root.querySelectorAll('[data-drag]').forEach((el) => {
        el.addEventListener('dragstart', (e) => { drag = el.dataset.drag; el.classList.add('is-drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', drag); } catch (x) { /* rien */ } });
        el.addEventListener('dragend', () => { el.classList.remove('is-drag'); root.querySelectorAll('.pl-day.is-over').forEach((c) => c.classList.remove('is-over')); });
      });
      root.querySelectorAll('.pl-day').forEach((c) => {
        c.addEventListener('dragover', (e) => { if (!drag) return; e.preventDefault(); c.classList.add('is-over'); });
        c.addEventListener('dragleave', () => c.classList.remove('is-over'));
        c.addEventListener('drop', (e) => { e.preventDefault(); c.classList.remove('is-over'); if (!drag) return;
          const [k, id] = drag.split(':'); const d = c.dataset.day; drag = null;
          if (k === 'w') { QG.wishDrop(id, d); return; }
          if (k === 't') { const t = S.state.tasks.find((x) => x.id === id); if (t && t.plannedDate !== d) { t.plannedDate = d; if (t.dueDate && t.dueDate < d) t.dueDate = d; t.updatedAt = new Date().toISOString(); S.commit(); ui.toast(`Déplacée : ${U.relDay(d).toLowerCase()}`); } }
          else { const ev = S.state.events.find((x) => x.id === id); if (ev && ev.date !== d) { ev.date = d; S.commit(); ui.toast(`Rendez-vous déplacé : ${U.relDay(d).toLowerCase()}`); } }
        });
      });
  };
  QG.actions['pl-open'] = (el) => { coverSeen = true; const b = el.closest('.plnr'); if (b) { b.classList.add('is-opening'); setTimeout(() => QG.render(), 650); } else QG.render(); };
  QG.actions['pl-add'] = (el) => { const i = document.querySelector(`.pl-quick[data-day="${el.dataset.day}"] input`); if (i) i.focus(); };
  QG.actions['pl-prio'] = (el) => { const all = Object.values(S.state.weekNotes || {}); for (const w of all) { const x = w.priorities.find((y) => y.id === el.dataset.id); if (x) { x.done = !x.done; S.commit(); return; } } };
  QG.actions['pl-prio-del'] = (el) => { Object.values(S.state.weekNotes || {}).forEach((w) => { w.priorities = w.priorities.filter((y) => y.id !== el.dataset.id); }); S.commit(); };
  QG.actions['pl-note'] = (el) => { notes(el.dataset.week).note = el.value; S.commit({ silent: true }); };
  QG.planner_markSeen = () => { coverSeen = true; };
})(window.QG);
