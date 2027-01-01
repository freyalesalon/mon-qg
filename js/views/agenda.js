/* Mon QG — agenda manuel : vues jour, semaine, mois + fiche rendez-vous. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, R = QG.recur;

  const DAY_START = 7 * 60, DAY_END = 22 * 60, PX_PER_MIN = 0.9;

  const whoDots = (e) => ui.whoDots(e) + (e.lock ? ui.icon('lock', 'ic-inline') : '');
  const evColor = (e) => ui.evColor(e);

  // Répartit les rendez-vous qui se chevauchent en colonnes.
  const layoutColumns = (evs) => {
    const sorted = evs.slice().sort((a, b) => a.start.localeCompare(b.start));
    const out = []; let cluster = []; let clusterEnd = -1;
    const flush = () => { const cols = Math.max(1, ...cluster.map((c) => c.col + 1)); cluster.forEach((c) => { c.cols = cols; out.push(c); }); cluster = []; };
    for (const e of sorted) {
      const s = U.toMin(e.start), en = U.toMin(e.end);
      if (s >= clusterEnd && cluster.length) { flush(); clusterEnd = -1; }
      const used = cluster.filter((c) => U.toMin(c.e.end) > s).map((c) => c.col);
      let col = 0; while (used.includes(col)) col++;
      cluster.push({ e, col }); clusterEnd = Math.max(clusterEnd, en);
    }
    if (cluster.length) flush();
    return out;
  };

  const filterWho = (evs, qui) => (qui && qui !== 'tous' ? evs.filter((e) => (e.who || []).includes(qui)) : evs);

  // Barre d'onglets commune : « Planner » = tout (rendez-vous + tâches), Jour/Semaine/Mois = rendez-vous seuls.
  QG.agendaTabs = (vue, date, qui) => {
    const t = (v, l, extra = '') => `<a href="#/agenda?vue=${v}${v === 'planner' ? '' : `&date=${date}&qui=${qui}`}" class="seg ${vue === v ? 'active' : ''}" ${vue === v ? 'aria-current="page"' : ''}>${l}${extra}</a>`;
    return `<div class="ag-tabs"><div class="segmented">${t('planner', 'Planner', ' <small>tout</small>')}</div>
      <span class="ag-tabs-l">Rendez-vous seuls</span><div class="segmented">${t('jour', 'Jour')}${t('semaine', 'Semaine')}${t('mois', 'Mois')}</div></div>`;
  };
  QG.views.agenda = {
    render(p) {
      const st = S.state;
      const today = U.today();
      const vue = p.vue || 'planner';
      if (vue === 'planner') return QG.views.planner.render(p, QG.agendaTabs('planner', today, 'tous'));
      const date = U.isISODate(p.date || '') ? p.date : today;
      const qui = p.qui || 'tous';
      const nav = (d) => `#/agenda?vue=${vue}&date=${d}&qui=${qui}`;
      let prev, next, title, body;

      if (vue === 'jour') {
        prev = U.addDays(date, -1); next = U.addDays(date, 1);
        title = U.cap(U.fmtLong(date));
        const evs = filterWho(R.eventsOn(st, date), qui);
        const timed = evs.filter((e) => !e.allDay);
        const allDay = evs.filter((e) => e.allDay);
        const conflicts = R.conflicts(timed);
        const plan = date === today ? st.plans[QG.planner.key(date, st.settings.currentPerson)] : null;
        const planItems = plan ? plan.items.filter((i) => i.type === 'task' && S.task(i.taskId)) : [];
        const hours = []; for (let m = DAY_START; m < DAY_END; m += 60) hours.push(m);
        const blocks = layoutColumns(timed.filter((e) => U.toMin(e.end) > DAY_START && U.toMin(e.start) < DAY_END)).map(({ e, col, cols }) => {
          const top = (Math.max(U.toMin(e.start), DAY_START) - DAY_START) * PX_PER_MIN;
          const h = Math.max(22, (Math.min(U.toMin(e.end), DAY_END) - Math.max(U.toMin(e.start), DAY_START)) * PX_PER_MIN - 2);
          return `<button type="button" class="ev-block ${h < 50 ? 'is-short' : ''} ${S.eventDone(e.id, date) ? 'is-done' : ''}" style="top:${top}px;height:${h}px;left:calc(${(col / cols) * 100}% + 2px);width:calc(${100 / cols}% - 4px);${ui.evStyle(e)}" data-action="event-edit" data-id="${e.id}" data-date="${date}">
            <span class="ev-time">${e.start} – ${e.end}</span><span class="ev-title">${U.esc(e.title)}</span><span class="ev-meta">${whoDots(e)}</span>${e.demo ? '<span class="chip chip-demo">Exemple</span>' : ''}</button>`;
        }).join('');
        const tasksBlocks = planItems.map((i) => {
          const top = (Math.max(U.toMin(i.start), DAY_START) - DAY_START) * PX_PER_MIN;
          const h = Math.max(17, (U.toMin(i.end) - U.toMin(i.start)) * PX_PER_MIN - 2);
          const t = S.task(i.taskId);
          return `<button type="button" class="ev-block ev-task ${h < 50 ? 'is-short' : ''} ${t.status === 'terminee' ? 'is-done' : ''}" style="top:${top}px;height:${h}px" data-action="task-edit" data-id="${t.id}"><span class="ev-time">Tâche proposée</span><span class="ev-title">${U.esc(t.title)}</span></button>`;
        }).join('');
        // Téléphone : une seule liste pleine largeur, rendez-vous et tâches mêlés dans l'ordre des heures.
        const now = U.nowMin();
        const rows = timed.map((e) => ({ s: U.toMin(e.start), o: 0, h: `<li><span class="dl-h"><b>${e.start}</b><small>${e.end}</small></span><button type="button" class="dl-c dl-ev ${S.eventDone(e.id, date) ? 'is-done' : ''}" style="${ui.evStyle(e)}" data-action="event-edit" data-id="${e.id}" data-date="${date}"><b>${U.esc(e.title)}</b>${e.location ? `<small>${U.esc(e.location)}</small>` : ''}<span class="ev-meta">${whoDots(e)}${e.demo ? '<span class="chip chip-demo">Exemple</span>' : ''}</span></button></li>` }))
          .concat(planItems.map((i) => { const t = S.task(i.taskId); return { s: U.toMin(i.start), o: 1, h: `<li><span class="dl-h"><b>${i.start}</b><small>${i.end}</small></span><button type="button" class="dl-c dl-task ${t.status === 'terminee' ? 'is-done' : ''}" data-action="task-edit" data-id="${t.id}"><b>${U.esc(t.title)}</b><small>Tâche proposée</small></button></li>` }; }));
        if (date === today && rows.length) rows.push({ s: now, o: 2, h: `<li class="dl-now"><span>${U.toHHMM(now)}</span></li>` });
        const dayList = rows.length ? `<ul class="day-list">${rows.sort((a, b) => a.s - b.s || a.o - b.o).map((x) => x.h).join('')}</ul>` : '';
        const nowLine = date === today && U.nowMin() > DAY_START && U.nowMin() < DAY_END ? `<div class="now-line" style="top:${(U.nowMin() - DAY_START) * PX_PER_MIN}px" aria-hidden="true"></div>` : '';
        body = `
          ${conflicts.length ? `<div class="hint-box hint-warn">${ui.icon('alert')}<span>Conflit horaire : ${conflicts.map(([a, b]) => `« ${U.esc(a.title)} » (${a.start}–${a.end}) et « ${U.esc(b.title)} » (${b.start}–${b.end})`).join(' ; ')}.</span></div>` : ''}
          ${allDay.length ? `<ul class="allday-list">${allDay.map((e) => `<li><button type="button" class="chip chip-allday" style="${ui.evStyle(e)}" data-action="event-edit" data-id="${e.id}" data-date="${date}">${U.esc(e.title)}</button></li>`).join('')}</ul>` : ''}
          ${dayList}
          <div class="day-grid">
            <div class="day-hours">${hours.map((m) => `<div class="hour" style="height:${60 * PX_PER_MIN}px"><span>${U.toHHMM(m)}</span></div>`).join('')}</div>
            <div class="day-cols ${planItems.length ? 'has-tasks' : ''}">
              <div class="day-col" style="height:${(DAY_END - DAY_START) * PX_PER_MIN}px">${hours.map((m) => `<div class="hour-line" style="top:${(m - DAY_START) * PX_PER_MIN}px"></div>`).join('')}${blocks}${nowLine}</div>
              ${planItems.length ? `<div class="day-col day-col-tasks" style="height:${(DAY_END - DAY_START) * PX_PER_MIN}px" aria-label="Tâches proposées">${tasksBlocks}</div>` : ''}
            </div>
          </div>
          ${timed.length ? '' : '<p class="muted center">Aucun rendez-vous ce jour-là.</p>'}`;
      } else if (vue === 'mois') {
        const first = U.startOfMonth(date);
        prev = U.addMonths(first, -1); next = U.addMonths(first, 1);
        title = U.cap(U.fmtMonth(first));
        const gridStart = U.startOfWeek(first);
        const cells = [];
        for (let i = 0; i < 42; i++) {
          const d = U.addDays(gridStart, i);
          if (i >= 35 && d.slice(0, 7) !== first.slice(0, 7)) break;
          const evs = filterWho(R.eventsOn(st, d), qui);
          cells.push(`<button type="button" class="month-cell ${d.slice(0, 7) !== first.slice(0, 7) ? 'is-out' : ''} ${d === today ? 'is-today' : ''}" data-action="agenda-open-day" data-date="${d}" aria-label="${U.esc(U.fmtDay(d))}, ${U.plural(evs.length, 'rendez-vous', 'rendez-vous')}">
            <span class="month-num">${+d.slice(8)}${QG.schoolHol.badge(d)}</span>${QG.workHours.line(d, null, true)}
            <span class="month-evs">${evs.slice(0, 3).map((e) => `<span class="month-ev" style="${ui.evStyle(e)}">${e.salon && !e.blocked ? `<i class="svc-dot svc-${QG.salonFeed.kind(e.service)}" style="--sc:${ui.svcColor(e.service)}" title="${U.esc(QG.salonFeed.short(e.service))}"></i>` : ''}${e.allDay ? '' : e.start + ' '}${U.esc(e.title)}</span>`).join('')}${evs.length > 3 ? `<span class="muted small">+${evs.length - 3}</span>` : ''}</span>
            ${evs.length ? `<span class="month-dots" aria-hidden="true">${evs.slice(0, 4).map((e) => `<i style="background:${evColor(e)}"></i>`).join('')}</span>` : ''}
          </button>`);
        }
        body = `<div class="month-head">${U.WEEK_ORDER.map((d) => `<span>${U.WEEKDAYS[d].slice(0, 3)}</span>`).join('')}</div><div class="month-grid">${cells.join('')}</div>`;
      } else {
        const start = U.startOfWeek(date);
        prev = U.addDays(start, -7); next = U.addDays(start, 7);
        const end = U.addDays(start, 6);
        title = `Semaine du ${U.fmtDM(start)} au ${U.fmtDM(end)}`;
        const days = [];
        for (let i = 0; i < 7; i++) {
          const d = U.addDays(start, i);
          const evs = filterWho(R.eventsOn(st, d), qui);
          const conflicts = R.conflicts(evs);
          const conflictIds = new Set(conflicts.flat().map((e) => e.id));
          days.push(`<section class="week-day ${d === today ? 'is-today' : ''} ${d < today ? 'is-past' : ''}">
            <header><button type="button" class="week-day-title" data-action="agenda-open-day" data-date="${d}"><span class="wd">${U.cap(U.fmtWeekdayShort(d))}</span><span class="dn">${+d.slice(8)}</span>${QG.schoolHol.badge(d)}</button>
              <button type="button" class="icon-btn" data-action="event-new" data-date="${d}" aria-label="Ajouter un rendez-vous le ${U.esc(U.fmtDay(d))}">${ui.icon('plus')}</button></header>
            <ul class="week-evs">${evs.map((e) => `<li><button type="button" class="week-ev ${conflictIds.has(e.id) ? 'is-conflict' : ''}" style="${ui.evStyle(e)}" data-action="event-edit" data-id="${e.id}" data-date="${d}">
              <span class="ev-time">${e.allDay ? 'Journée' : `${e.start} – ${e.end}`}${conflictIds.has(e.id) ? ' · conflit' : ''}</span><span class="ev-title">${U.esc(e.title)}</span>${e.salon && e.service && !e.blocked ? `<span class="ev-svc svc-${QG.salonFeed.kind(e.service)}" style="--sc:${ui.svcColor(e.service)}">${U.esc(QG.salonFeed.short(e.service))}</span>` : ''}<span class="ev-meta">${whoDots(e)}${e.recurrence ? ui.icon('repeat', 'ic-inline') : ''}${e.demo ? '<span class="chip chip-demo">Exemple</span>' : ''}</span></button></li>`).join('') || '<li class="muted small">Libre</li>'}</ul>
          </section>`);
        }
        body = `<div class="week-grid">${days.join('')}</div>`;
      }

      if (p._core) return { prev, next, title, body };
      const seg = (v, l) => `<a href="#/agenda?vue=${v}&date=${date}&qui=${qui}" class="seg ${vue === v ? 'active' : ''}" ${vue === v ? 'aria-current="page"' : ''}>${l}</a>`;
      return `
        ${(() => {
          const t0 = U.today(); const wk = U.startOfWeek(t0);
          let nWeek = 0; for (let i = 0; i < 7; i++) nWeek += QG.recur.eventsOn(st, U.addDays(wk, i)).length;
          const sal = QG.salonFeed && QG.salonFeed.cache() ? QG.salonFeed.between(t0, U.addDays(t0, 6)).filter((e) => !e.blocked).length : null;
          const stats = [{ n: QG.recur.eventsOn(st, t0).length, label: 'aujourd’hui', tone: 'today' }, { n: nWeek, label: 'cette semaine', tone: 'sort' }];
          if (sal != null) stats.push({ n: sal, label: 'clientes 7 j.', tone: 'done', href: '#/aujourdhui' });
          return ui.pageHead({ eyebrow: 'agenda', title: U.esc(title), stats, actions: `<button type="button" class="tq-go" data-action="event-new" data-date="${date}" aria-label="Nouveau rendez-vous" title="Nouveau rendez-vous">${ui.icon('plus')}</button>` });
        })()}
        <div class="toolbar">
          ${QG.agendaTabs(vue, date, qui)}
          <div class="nav-arrows">
            <a class="icon-btn" href="${nav(prev)}" aria-label="Période précédente">${ui.icon('chevronLeft')}</a>
            <a class="btn btn-soft btn-sm" href="${nav(today)}">Aujourd'hui</a>
            <a class="icon-btn" href="${nav(next)}" aria-label="Période suivante">${ui.icon('chevronRight')}</a>
          </div>
          ${ui.select('qui', [{ value: 'tous', label: 'Tout le monde' }].concat(ui.personOptions()), qui, 'id="agenda-who" aria-label="Afficher l’agenda de"')}
        </div>
        ${(() => {
          const F = QG.salonFeed; const c = F.cache(); const st = F.status.state;
          const link = '<a class="btn btn-soft btn-sm" href="#/reglages?bloc=agenda-salon">Réglages › Agenda du salon</a>';
          if (!F.url() && !c) return `<div class="feed-banner is-warn">${ui.icon('alert')}<span><b>Ton agenda en ligne n’est pas encore relié.</b> Colle ton lien privé une seule fois dans ${link}.</span></div>`;
          if (st === 'blocked' || st === 'error') return `<div class="feed-banner is-warn">${ui.icon('alert')}<span><b>Ton agenda en ligne n’a pas pu être lu.</b> ${U.esc(F.status.message)} ${c ? 'J’affiche la dernière lecture réussie.' : ''}</span>${link}</div>`;
          if (c) return `<div class="feed-banner">${ui.icon('check')}<span>Agenda en ligne relié · ${c.events.filter((e) => !e.blocked).length} rendez-vous lus ${c.at ? '· lu le ' + U.esc(U.fmtDateTime(c.at)) : ''}</span></div>`;
          return '';
        })()}
        <div class="card agenda-card">${body}</div>
        <p class="field-hint center">Les rendez-vous de ton agenda en ligne apparaissent ici tout seuls une fois le lien collé dans Réglages (lecture seule : modifie-les dans ton agenda en ligne). Les autres se saisissent à la main. Google Agenda : prévu en phase 4.</p>`;
    },
    mount(root, p) {
      if ((p.vue || 'planner') === 'planner') return QG.views.planner.mount(root, p);
      const sel = root.querySelector('#agenda-who');
      if (sel) sel.addEventListener('change', () => QG.go('agenda', Object.assign({}, p, { qui: sel.value })));
    }
  };

  QG.actions['agenda-open-day'] = (el) => QG.go('agenda', { vue: 'jour', date: el.dataset.date, qui: QG.route.params.qui || 'tous' });
  QG.actions['event-new'] = (el) => QG.eventEditor.open(null, { date: (el && el.dataset.date) || U.today() });
  // ---- Rendez-vous réalisé : bulle à cocher, avec tarif et règlement pour Freya ----
  const salonInfo = (id, date) => {
    const e = R.eventsOn(S.state, date).find((x) => x.id === id); if (!e) return;
    ui.modal({ title: e.blocked ? 'Créneau bloqué' : (e.client || 'Rendez-vous du salon'),
      body: `<dl class="about">${e.allDay ? '' : `<dt>Heure</dt><dd>${U.esc(e.start)} – ${U.esc(e.end)}</dd>`}<dt>Date</dt><dd>${U.esc(U.cap(U.fmtLong(date)))}</dd>
        ${e.service ? `<dt>${e.blocked ? 'Motif' : 'Prestation'}</dt><dd>${U.esc(e.blocked ? e.service : QG.salonFeed.short(e.service))}</dd>` : ''}</dl>
        ${!e.blocked && S.eventDone(e.id, date) ? `<p class="hint-box">${ui.icon('check')}<span>Fait${S.eventDone(e.id, date).amount ? ' · ' + U.esc(U.fmtEuro(+S.eventDone(e.id, date).amount)) : ''}</span></p>` : ''}
        <p class="hint-box">${ui.icon('info')}<span>Ce rendez-vous vient de ton agenda de prise de rendez-vous en ligne. Pour le déplacer ou l’annuler, fais-le là-bas : Mon QG se met à jour à la prochaine ouverture.</span></p>`,
      actions: e.blocked ? [{ label: 'Fermer', kind: 'primary' }] : [{ label: 'Fermer' }, { label: S.eventDone(e.id, date) ? 'Modifier le règlement' : 'C’est fait : tarif et règlement', kind: 'primary', run: () => { setTimeout(() => QG.actions['event-done']({ dataset: { id: e.id, date } }), 0); return true; } }] });
  };
  QG.eventDoneBtn = (e, date) => {
    if (e.works || e.blocked) return '';
    const done = S.eventDone(e.id, date);
    return `<button type="button" class="check-btn ${done ? 'is-checked' : ''}" data-action="event-done" data-id="${e.id}" data-date="${date}" aria-pressed="${!!done}" aria-label="${done ? 'Rendez-vous fait : voir ou modifier' : 'Marquer le rendez-vous comme fait'} : ${U.esc(e.title)}">${ui.icon('check')}</button>`;
  };
  // ---------- Encaissement : cliente, montant, 1 ou 2 règlements (ex. moitié espèces, moitié CB) ----------
  const num = (v) => { const n = Number(String(v || '').replace(/\s|€/g, '').replace(',', '.')); return isFinite(n) ? n : NaN; };
  const fmtIn = (n) => (n != null && n !== '' && +n ? String(Math.round(n * 100) / 100).replace('.', ',') : '');
  QG.pay = {
    lines(done) {
      if (!done) return [];
      if (done.payments && done.payments.length) return done.payments;
      return +done.amount ? [{ mode: done.payment && done.payment !== 'non_regle' && done.payment !== 'mixte' ? done.payment : '', amount: done.amount }] : [];
    },
    html(done, e) {
      const lines = QG.pay.lines(done);
      const unpaid = done && done.payment === 'non_regle';
      const line = (i, l) => `<div class="pay-line" data-line="${i}" ${i === 2 && !l ? 'hidden' : ''}>
          <input type="text" inputmode="decimal" name="pay${i}Amount" value="${l ? fmtIn(l.amount) : (i === 1 && unpaid ? fmtIn(done.amount) : '')}" placeholder="${i === 1 ? 'Montant €' : 'Montant €'}" aria-label="Montant ${i === 1 ? '' : 'du 2e règlement '}en euros" autocomplete="off">
          ${ui.select(`pay${i}Mode`, [{ value: '', label: 'CB ou espèces ?' }].concat(S.PAY_MODES), l ? (l.mode || '') : '', `aria-label="Mode de règlement ${i}"`)}
          ${i === 2 ? `<button type="button" class="icon-btn" data-pay-del aria-label="Retirer le 2e règlement">${ui.icon('close')}</button>` : ''}
        </div>`;
      return `<div class="pay-box">
        <label class="field"><span class="field-label">Cliente</span><input type="text" name="client" value="${U.esc(done && done.client != null ? done.client : (e.client || QG.business.guessClient(e.title)))}" autocomplete="off" placeholder="Prénom"></label>
        <div class="field"><span class="field-label">Montant encaissé</span>
          ${line(1, lines[0])}${line(2, lines[1])}
          <button type="button" class="btn-link pay-add" data-pay-add ${lines[1] ? 'hidden' : ''}>${ui.icon('plus', 'ic-inline')} 2e règlement (ex. moitié espèces, moitié CB)</button>
          <p class="pay-total muted small" aria-live="polite"></p>
        </div>
        <label class="check small"><input type="checkbox" name="payUnpaid" ${unpaid ? 'checked' : ''}><span>Pas encore réglé</span></label>
      </div>`;
    },
    wire(root) {
      const box = root.querySelector('.pay-box'); if (!box) return;
      const l2 = box.querySelector('[data-line="2"]'), add = box.querySelector('[data-pay-add]');
      const total = () => {
        const a = num(box.querySelector('[name=pay1Amount]').value) || 0, b = l2.hidden ? 0 : (num(box.querySelector('[name=pay2Amount]').value) || 0);
        box.querySelector('.pay-total').textContent = !l2.hidden && (a || b) ? `Total : ${U.fmtEuro(a + b)}` : '';
      };
      add.addEventListener('click', () => {
        // Le 2e règlement propose un autre mode que le 1er (espèces → CB, CB → espèces).
        const m1 = box.querySelector('[name=pay1Mode]').value; const sel2 = box.querySelector('[name=pay2Mode]');
        sel2.value = m1 === 'especes' ? 'cb' : m1 === 'cb' ? 'especes' : '';
        l2.hidden = false; add.hidden = true; l2.querySelector('input').focus(); total();
      });
      box.querySelector('[data-pay-del]').addEventListener('click', () => { l2.hidden = true; add.hidden = false; l2.querySelector('input').value = ''; total(); });
      box.addEventListener('input', total); total();
    },
    // Renvoie { empty } si rien n'est saisi, { error } si un montant est faux, sinon les données à enregistrer.
    read(root) {
      const box = root.querySelector('.pay-box'); if (!box || box.closest('[hidden]')) return { skip: true };
      const v = (n) => box.querySelector(`[name=${n}]`);
      const lines = [];
      for (const i of [1, 2]) {
        if (i === 2 && box.querySelector('[data-line="2"]').hidden) continue;
        const raw = v(`pay${i}Amount`).value.trim(); if (!raw) continue;
        const a = num(raw);
        if (!(a > 0)) return { error: 'Le montant doit être un nombre, par exemple 65 ou 32,50.' };
        if (!v(`pay${i}Mode`).value) return { error: 'Choisis CB ou espèces pour chaque montant.' };
        lines.push({ mode: v(`pay${i}Mode`).value, amount: Math.round(a * 100) / 100 });
      }
      const unpaid = v('payUnpaid').checked;
      const client = v('client').value.trim();
      if (!lines.length && !unpaid) return { empty: true, client };
      const amount = Math.round(lines.reduce((n, l) => n + l.amount, 0) * 100) / 100;
      return { client, payments: unpaid ? [] : lines, amount: amount || null, payment: unpaid ? 'non_regle' : lines.length > 1 ? 'mixte' : lines[0].mode };
    }
  };
  QG.eventDoneSummary = (e, date) => {
    const d = S.eventDone(e.id, date);
    if (!d) return '';
    const bits = [];
    const lines = QG.pay.lines(d);
    if (d.payment === 'non_regle') bits.push(`${+d.amount ? U.fmtEuro(d.amount) + ' · ' : ''}pas encore réglé`);
    else if (lines.length > 1) bits.push(`${U.fmtEuro(d.amount)} (${lines.map((l) => `${U.esc(S.paymentLabel(l.mode))} ${U.fmtEuro(l.amount)}`).join(' + ')})`);
    else if (lines.length) bits.push(`${U.fmtEuro(lines[0].amount)} · ${U.esc(S.paymentLabel(lines[0].mode))}`);
    if (d.note) bits.push(U.esc(d.note));
    return `<p class="ev-done-sum">${ui.icon('check', 'ic-inline')} Fait${bits.length ? ' · ' + bits.join(' · ') : ''}</p>`;
  };
  // Bulle « fait » : pour un rendez-vous pro, la même saisie que dans la fiche.
  QG.actions['event-done'] = (el) => {
    const date = el.dataset.date;
    // Rendez-vous saisi à la main, ou venu de l'agenda en ligne (lecture seule, mais le règlement se note ici).
    const e = S.state.events.find((x) => x.id === el.dataset.id) || R.eventsOn(S.state, date).find((x) => x.id === el.dataset.id && x.salon && !x.blocked);
    if (!e) return;
    const done = S.eventDone(e.id, date);
    const pro = S.isPaidDomain(e.domainId);
    if (!pro && !done) { S.setEventDone(e, date, { note: '' }); S.commit(); ui.toast('Rendez-vous noté comme fait', 'success', { label: 'Annuler', run: () => { S.clearEventDone(e.id, date); S.commit(); } }); return; }
    if (!pro && done) { S.clearEventDone(e.id, date); S.commit(); ui.toast('Rendez-vous remis à faire'); return; }
    const body = `<form id="evdone-form"><p class="muted">${U.esc(e.title)} · ${U.esc(U.fmtDay(date))}${e.start ? ' · ' + e.start : ''}</p>${QG.pay.html(done, e)}</form>`;
    const save = (m) => {
      const r = QG.pay.read(m);
      if (r.error) { ui.toast(r.error, 'error'); return false; }
      S.setEventDone(e, date, r.empty ? { client: r.client, amount: null, payments: [], payment: '' } : r);
      S.commit(); ui.toast(r.empty ? 'Fait (sans montant : pas compté dans les chiffres)' : 'Rendez-vous noté comme fait', 'success');
      return true;
    };
    const actions = [];
    if (done) actions.push({ label: 'Pas encore fait', kind: 'danger-ghost', run: () => { S.clearEventDone(e.id, date); S.commit(); ui.toast('Rendez-vous remis à faire'); return true; } });
    actions.push({ label: 'Annuler' }, { label: done ? 'Enregistrer' : 'C’est fait', kind: 'primary', run: save });
    ui.modal({ title: 'Rendez-vous terminé', body, actions,
      onMount: (m) => { QG.pay.wire(m); const f = m.querySelector('[name=pay1Amount]'); if (f) f.focus(); m.querySelector('form').addEventListener('submit', (ev) => { ev.preventDefault(); if (save(m) !== false) ui.closeModal(); }); } });
  };

  QG.actions['event-edit'] = (el) => QG.eventEditor.open(el.dataset.id, { occurrence: el.dataset.date });

  // ---------- Fiche rendez-vous ----------
  QG.eventEditor = {
    open(id, opts = {}) {
      const isNew = !id;
      const e = isNew ? S.normEvent({ date: opts.date || U.today(), who: [S.state.settings.currentPerson] }) : U.clone(S.event(id));
      if (!e) return;
      const rec = e.recurrence || {};
      // Cadenas : sur un nouveau rendez-vous, un déjà verrouillé, ou un qui ne concerne que moi (jamais sur celui d'un autre).
      const Y = QG.sync, inFam = !!(Y && Y.inFoyer()); const mine = inFam ? Y.myRole() : S.state.settings.currentPerson;
      const canLock = inFam && (isNew || e.lock || (!S.isPaidDomain(e.domainId) && (e.who || []).every((w) => w === mine)));
      const body = `
        <form class="form-grid" id="event-form">
          <label class="field span-2"><span class="field-label">Titre *</span><input type="text" name="title" value="${U.esc(isNew ? '' : e.title)}" required autocomplete="off"></label>
          <div class="span-2 pro-zone" ${QG.isMember() ? 'hidden' : ''}>
            <label class="check pro-toggle"><input type="checkbox" name="isPro" ${S.isPaidDomain(e.domainId) ? 'checked' : ''}><span><strong>Rendez-vous pro</strong> · ${U.esc((S.domain(S.isPaidDomain(e.domainId) ? e.domainId : S.defaultProDomain()) || { name: 'Freya Salon' }).name)}</span></label>
            <div class="pro-pay" ${S.isPaidDomain(e.domainId) ? '' : 'hidden'}>${QG.pay.html(isNew ? null : S.eventDone(e.id, opts.occurrence || e.date), isNew ? Object.assign({}, e, { title: '' }) : e)}
              <p class="field-hint">Rempli = rendez-vous fait et compté dans les chiffres de Freya. Laisse vide tant qu’il n’a pas eu lieu.</p></div>
          </div>
          ${ui.field('Date', `<input type="date" name="date" value="${e.date}" required>`, e.recurrence ? 'Date de la première occurrence de la série.' : '')}
          <div class="span-2 wh-hint" aria-live="polite"></div>
          <label class="check allday-check"><input type="checkbox" name="allDay" ${e.allDay ? 'checked' : ''}><span>Toute la journée</span></label>
          ${ui.field('Début', ui.timePick('start', e.start || '09:00'))}
          ${ui.field('Fin', ui.timePick('end', e.end || (S.isPaidDomain(e.domainId) ? '10:30' : '10:00')))}
          <fieldset class="field span-2 subfield"><legend class="field-label">Qui est concerné ?</legend>
            <div class="inline-checks"><label class="check check-fam"><input type="checkbox" data-who-all ${S.state.settings.people.every((pp) => (e.who || []).includes(pp.id)) ? 'checked' : ''}><span><b>Famille (tous)</b></span></label>${S.state.settings.people.map((pp) => `<label class="check"><input type="checkbox" name="who" data-multi="1" value="${pp.id}" ${(e.who || []).includes(pp.id) ? 'checked' : ''}><span>${U.esc(pp.name)}</span></label>`).join('')}</div>
            <span class="field-hint">Le programme du jour d’une personne tient compte de ses rendez-vous.</span></fieldset>
          ${canLock ? `<label class="check span-2 ev-lock"><input type="checkbox" name="lock" ${e.lock ? 'checked' : ''}><span>${ui.icon('lock', 'ic-inline')}<strong>Visible par moi seul·e</strong><small>Sinon, toute la famille voit ce rendez-vous dans son agenda.</small></span></label>` : ''}
          ${ui.field('Domaine', ui.select('domainId', ui.domainOptions(), e.domainId))}
          <fieldset class="field span-2 subfield"><legend class="field-label">Couleur</legend>
            <div class="ev-swatches"><label class="ev-sw" title="Couleur des personnes concernées"><input type="radio" name="color" value="" ${e.color ? '' : 'checked'}><span class="ev-sw-auto">Auto</span></label>${ui.EV_COLORS.map(([c, n]) => `<label class="ev-sw" title="${n}"><input type="radio" name="color" value="${c}" ${ui.vivid(e.color) === c ? 'checked' : ''}><span style="background:${c}" aria-label="${n}"></span></label>`).join('')}</div></fieldset>
          ${ui.field('Lieu', `<input type="text" name="location" value="${U.esc(e.location)}">`)}
          <label class="field span-2"><span class="field-label">Notes</span><textarea name="notes" rows="2">${U.esc(e.notes)}</textarea></label>
          <fieldset class="field span-2 subfield"><legend class="field-label">Répétition</legend>
            <div class="rec-row">
              ${ui.select('recFreq', [{ value: '', label: 'Aucune' }, { value: 'daily', label: 'Tous les jours' }, { value: 'weekly', label: 'Chaque semaine' }, { value: 'monthly', label: 'Chaque mois' }, { value: 'yearly', label: 'Chaque année' }], rec.freq || '', 'aria-label="Fréquence"')}
              <label class="inline-field">tous les <input type="number" name="recInterval" min="1" max="52" value="${rec.interval || 1}" aria-label="Intervalle"></label>
              <label class="inline-field">jusqu’au <input type="date" name="recUntil" value="${rec.until || ''}" aria-label="Date de fin de répétition"></label>
            </div>
            <div class="weekday-picks" id="rec-days">${U.WEEK_ORDER.map((d) => `<label class="day-pick"><input type="checkbox" name="recDays" data-multi="1" value="${d}" ${(rec.weekdays || []).includes(d) ? 'checked' : ''}><span>${U.WEEKDAYS[d].slice(0, 3)}</span></label>`).join('')}</div>
            <div class="rec-hol"><label class="check"><input type="checkbox" name="recHol" ${rec.hol ? 'checked' : ''}><span>Pas pendant les vacances scolaires</span></label>
              <div class="rec-zone">${ui.select('recZone', [{ value: '', label: 'Choisis ta zone…' }].concat(QG.schoolHol.ZONES.slice(1)), (rec.hol && rec.hol.zone) || QG.schoolHol.zone(), 'aria-label="Zone de vacances scolaires"')}<span class="field-hint">Les séances reprennent toutes seules à la rentrée. Celles déjà passées ne changent pas.</span></div></div>
          </fieldset>
          ${e.demo ? `<p class="span-2 hint-box">${ui.icon('info')}Rendez-vous fictif.</p>` : ''}
        </form>`;

      const persist = (d, force, pay) => {
        const rule = d.recFreq ? { freq: d.recFreq, interval: Math.max(1, +d.recInterval || 1), weekdays: d.recFreq === 'weekly' ? ((d.recDays || []).map(Number).length ? d.recDays.map(Number) : [U.weekday(d.date)]) : [], until: d.recUntil || null } : null;
        if (rule && d.recHol) { if (rec.hol) rule.hol = Object.assign({}, rec.hol); R.setHol(rule, d.recZone, U.today()); if (!S.state.settings.schoolZone) { S.state.settings.schoolZone = d.recZone; S.state.settings.schoolZoneAsked = true; } }
        const patch = { title: d.title.trim(), date: d.date, allDay: !!d.allDay, start: d.allDay ? null : d.start, end: d.allDay ? null : d.end,
          who: d.who || [], domainId: d.domainId || null, color: d.color || null, location: d.location, notes: d.notes, recurrence: rule, demo: false };
        if (canLock) { patch.lock = !!d.lock; if (patch.lock) patch.shared = false; }
        // On ne prévient d'un conflit que si le créneau est nouveau ou a changé (pas quand on note juste un règlement).
        const slotChanged = isNew || patch.date !== e.date || patch.start !== e.start || patch.end !== e.end || JSON.stringify(patch.who) !== JSON.stringify(e.who || []);
        if (!force && !patch.allDay && slotChanged) {
          const others = R.eventsOn(S.state, patch.date).filter((x) => x.id !== e.id && !x.allDay && x.start && (x.who || []).some((w) => patch.who.includes(w)));
          const clash = others.filter((x) => U.toMin(x.start) < U.toMin(patch.end) && U.toMin(patch.start) < U.toMin(x.end));
          if (clash.length) {
            setTimeout(() => ui.confirm({
              title: 'Conflit horaire',
              message: `Ce rendez-vous chevauche « ${U.esc(clash[0].title)} » (${clash[0].start}–${clash[0].end}). L’enregistrer quand même ?`,
              confirmLabel: 'Enregistrer quand même', onConfirm: () => persist(d, true, pay)
            }), 10);
            return;
          }
        }
        let saved;
        if (isNew) { saved = S.normEvent(Object.assign(patch, { id: U.uid('e') })); S.state.events.push(saved); }
        else { saved = Object.assign(S.event(e.id), patch); }
        if (pay && !pay.skip && S.isPaidDomain(saved.domainId)) {
          const day = (!isNew && saved.recurrence && opts.occurrence) ? opts.occurrence : saved.date;
          if (pay.empty) { if (pay.client) saved.client = pay.client; const prev = S.eventDone(saved.id, day); if (prev && (prev.amount || prev.payment)) S.clearEventDone(saved.id, day); }
          else { saved.client = pay.client || saved.client; S.setEventDone(saved, day, pay); }
        }
        // Les programmes du jour concernés devront peut-être être recalculés.
        S.commit();
        ui.toast(isNew ? 'Rendez-vous ajouté' : 'Rendez-vous modifié', 'success');
      };

      const save = (m) => {
        const d = ui.formData(m);
        if (!d.title.trim()) { ui.toast('Le titre est obligatoire.', 'error'); return false; }
        if (!U.isISODate(d.date)) { ui.toast('Date invalide.', 'error'); return false; }
        if (!d.allDay && (!U.isHHMM(d.start) || !U.isHHMM(d.end) || U.toMin(d.end) <= U.toMin(d.start))) { ui.toast('L’heure de fin doit être après l’heure de début.', 'error'); return false; }
        if (d.recFreq && d.recHol && !d.recZone) { ui.toast('Choisis ta zone de vacances scolaires.', 'error'); return false; }
        if (!(d.who || []).length) { ui.toast('Coche au moins une personne.', 'error'); return false; }
        const pay = QG.pay.read(m.querySelector('.pro-pay') || m);
        if (pay.error) { ui.toast(pay.error, 'error'); return false; }
        persist(d, false, pay);
        return true;
      };

      const actions = [];
      if (!isNew) actions.push({ label: 'Supprimer', kind: 'danger-ghost', run: () => { setTimeout(() => QG.eventEditor.remove(e.id, opts.occurrence), 10); } });
      if (!isNew && QG.drums.is(e) && e.recurrence && opts.occurrence) actions.push({ label: `Pas de séance le ${U.fmtDM(opts.occurrence)}`, run: () => { QG.drumOff(e.id, opts.occurrence); return true; } });
      actions.push({ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: save });
      ui.modal({
        title: isNew ? 'Nouveau rendez-vous' : 'Modifier le rendez-vous', body, actions, wide: true,
        onMount: (m) => {
          ui.wireTimePick(m);
          const allDay = m.querySelector('[name=allDay]');
          const sync = () => { m.querySelectorAll('[name=start],[name=end]').forEach((i) => { i.closest('.field').hidden = allDay.checked; }); };
          allDay.addEventListener('change', sync); sync();
          // Horaires de travail de l'autre personne ce jour-là, et si le rendez-vous tombe dedans.
          const whHint = () => {
            const v = (n) => m.querySelector(`[name=${n}]`).value; const d = v('date'); if (!U.isISODate(d)) return;
            m.querySelector('.wh-hint').innerHTML = QG.workHours.on(S.state, d, S.state.settings.currentPerson).map((x) => {
              const inside = x.range && (allDay.checked || !x.range[0] || (v('start') < x.range[1] && v('end') > x.range[0]));
              return `<p class="hint-box ${inside ? 'hint-warn' : ''}">${ui.icon(inside ? 'alert' : 'briefcase')}<span>${U.esc(x.name)} ${U.esc(x.text)} ce jour-là.</span></p>`; }).join('');
          };
          ['date', 'start', 'end', 'allDay'].forEach((n) => m.querySelector(`[name=${n}]`).addEventListener('change', whHint)); whHint();
          const freq = m.querySelector('[name=recFreq]'), hol = m.querySelector('[name=recHol]');
          const syncRec = () => { m.querySelector('#rec-days').hidden = freq.value !== 'weekly'; m.querySelectorAll('.rec-row .inline-field').forEach((l) => { l.hidden = !freq.value; }); m.querySelector('.rec-hol').hidden = !freq.value; m.querySelector('.rec-zone').hidden = !hol.checked; };
          freq.addEventListener('change', syncRec); hol.addEventListener('change', syncRec); syncRec();
          // Case « Pro » : range le rendez-vous dans le salon et affiche l'encaissement, sans passer par la liste des domaines.
          const pro = m.querySelector('[name=isPro]'), dom = m.querySelector('[name=domainId]'), payZone = m.querySelector('.pro-pay');
          QG.pay.wire(m);
          // Heure de fin : se cale toute seule (1 h 30 pour un rendez-vous pro, sinon même durée qu'avant),
          // tant qu'on ne l'a pas modifiée à la main.
          const st = m.querySelector('[name=start]'), en = m.querySelector('[name=end]');
          let endTouched = false, lastDur = Math.max(5, U.toMin(en.value) - U.toMin(st.value)) || 60;
          const setEnd = (min) => {
            en.setTime(U.toHHMM(Math.min(23 * 60 + 55, min)));
          };
          en.addEventListener('change', () => { endTouched = true; lastDur = Math.max(5, U.toMin(en.value) - U.toMin(st.value)); });
          st.addEventListener('change', () => { if (!endTouched) setEnd(U.toMin(st.value) + (pro.checked ? 90 : lastDur)); });
          pro.addEventListener('change', () => {
            if (pro.checked && !S.isPaidDomain(dom.value)) dom.value = S.defaultProDomain() || '';
            if (!pro.checked && S.isPaidDomain(dom.value)) dom.value = '';
            payZone.hidden = !pro.checked;
            if (pro.checked && !endTouched) setEnd(U.toMin(st.value) + 90);
            if (pro.checked) { const i = payZone.querySelector('[name=pay1Amount]'); if (i) i.focus(); }
          });
          dom.addEventListener('change', () => { pro.checked = S.isPaidDomain(dom.value); payZone.hidden = !pro.checked; });
          // Le prénom de la cliente suit le titre, tant qu'on ne l'a pas corrigé à la main.
          const title = m.querySelector('[name=title]'), client = m.querySelector('.pro-pay [name=client]');
          if (client) {
            let clientTouched = !!client.value && client.value !== QG.business.guessClient(title.value);
            client.addEventListener('input', () => { clientTouched = true; });
            title.addEventListener('input', () => { if (!clientTouched) client.value = QG.business.guessClient(title.value); });
          }
          m.querySelector('form').addEventListener('submit', (ev) => { ev.preventDefault(); if (save(m) !== false) ui.closeModal(); });
        }
      });
    },
    remove(id, occurrence) {
      const e = S.event(id); if (!e) return;
      const deleteAll = () => { S.state.events = S.state.events.filter((x) => x.id !== id); S.commit(); ui.toast('Rendez-vous supprimé'); };
      if (e.recurrence && e.recurrence.freq && occurrence) {
        ui.modal({
          title: 'Supprimer un rendez-vous répétitif',
          body: `<p class="lead-text">« ${U.esc(e.title)} » se répète (${U.esc(R.describe(e.recurrence))}).</p>`,
          actions: [
            { label: 'Annuler' },
            { label: `Seulement le ${U.fmtDM(occurrence)}`, kind: 'soft', run: () => { e.exceptions = (e.exceptions || []).concat(occurrence); S.commit(); ui.toast('Occurrence supprimée'); } },
            { label: 'Toute la série', kind: 'danger', run: deleteAll }
          ]
        });
      } else {
        ui.confirm({ title: 'Supprimer ce rendez-vous ?', message: `« ${U.esc(e.title)} »`, confirmLabel: 'Supprimer', danger: true, onConfirm: deleteAll });
      }
    }
  };
  // Les rendez-vous de l'agenda en ligne s'ouvrent en lecture seule.
  ['event-edit', 'event-done'].forEach((k) => {
    const orig = QG.actions[k];
    if (orig) QG.actions[k] = (el, ev) => (String(el.dataset.id || '').startsWith('salon:') && k === 'event-edit' ? salonInfo(el.dataset.id, el.dataset.date || U.today()) : String(el.dataset.id || '').startsWith('works:') ? QG.go('maison', { onglet: 'chantiers' }) : orig(el, ev));
  });
})(window.QG);
