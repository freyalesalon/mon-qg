/* Mon QG — Bien-être : humeur de la journée (smileys) et suivi du cycle.
   Pas de série, pas de score, pas de pénalité : on note, c'est tout. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, C = QG.cycle;

  // Smileys pleins, sans contour : du gris ardoise (journée lourde) au jaune soleil (très bonne journée).
  const INK = '#2B2233', LIGHT = '#FBF7F2';
  const LEVELS = [
    null,
    { label: 'Très difficile', color: '#6F6A86', ink: LIGHT,
      eyes: '<path d="M12.5 16.5 L17 18"/><path d="M27.5 16.5 L23 18"/>', mouth: '<path d="M13.5 29.5 Q20 23.5 26.5 29.5"/>' },
    { label: 'Difficile', color: '#A397BC', ink: INK,
      eyes: '<circle cx="15" cy="17" r="1.9" fill="currentColor" stroke="none"/><circle cx="25" cy="17" r="1.9" fill="currentColor" stroke="none"/>', mouth: '<path d="M14.5 28 Q20 25 25.5 28"/>' },
    { label: 'Mitigée', color: '#D3C8DC', ink: INK,
      eyes: '<circle cx="15" cy="17" r="1.9" fill="currentColor" stroke="none"/><circle cx="25" cy="17" r="1.9" fill="currentColor" stroke="none"/>', mouth: '<path d="M15 27 H25"/>' },
    { label: 'Bonne', color: '#E9C98F', ink: INK,
      eyes: '<circle cx="15" cy="17" r="1.9" fill="currentColor" stroke="none"/><circle cx="25" cy="17" r="1.9" fill="currentColor" stroke="none"/>', mouth: '<path d="M14 25.5 Q20 30.5 26 25.5"/>' },
    { label: 'Très bonne', color: '#F2B35E', ink: INK,
      eyes: '<path d="M12.5 18 Q15 14.5 17.5 18"/><path d="M22.5 18 Q25 14.5 27.5 18"/>', mouth: '<path d="M13 24 Q20 33.5 27 24 Z" fill="currentColor"/>' }
  ];

  const W = {};
  W.LEVELS = LEVELS;
  // Mots des humeurs : ceux choisis par défaut, modifiables ; image perso facultative (rangée sur l'appareil).
  W.DEFAULT_LABELS = { 1: 'dur', 2: 'bof', 3: 'ça va', 4: 'bien', 5: 'au top' };
  W.label = (n) => { const w = S.state.wellbeing || {}; return ((w.moodLabels || {})[n] || W.DEFAULT_LABELS[n] || (LEVELS[n] || {}).label || '').trim(); };
  W.hasImg = (n) => !!(((S.state.wellbeing || {}).moodImgs || {})[n]);
  W.face = (score, size = 40) => {
    const l = LEVELS[score];
    if (!l) return '';
    if (W.hasImg(score)) return `<span class="face face-img" data-vimg="mood-${score}" style="width:${size}px;height:${size}px;background-color:${l.color}" aria-hidden="true"></span>`;
    return `<svg class="face" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true" style="color:${l.ink}">
      <circle cx="20" cy="20" r="18" fill="${l.color}"/>
      <g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${l.eyes}${l.mouth}</g></svg>`;
  };

  const wb = () => S.state.wellbeing;
  const moodsOf = (who) => (wb().moods[who] = wb().moods[who] || {});
  const periodsOf = (who) => (wb().periods[who] = wb().periods[who] || []);
  const spotsOf = (who) => { const w = wb(); w.spotting = w.spotting || {}; return (w.spotting[who] = w.spotting[who] || {}); };
  const goodsOf = (who) => { const w = wb(); w.goods = w.goods || {}; return (w.goods[who] = w.goods[who] || {}); };

  // Rangée de 5 smileys cliquables pour une date.
  W.picker = (date, who, { compact = false } = {}) => {
    const cur = moodsOf(who)[date];
    return `
      <div class="mood-picker ${compact ? 'is-compact' : ''}" role="group" aria-label="Comment s'est passée la journée du ${U.esc(U.fmtDay(date))} ?">
        ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="mood-btn ${cur && cur.score === n ? 'is-on' : ''}" data-action="mood-set" data-date="${date}" data-score="${n}" aria-pressed="${!!(cur && cur.score === n)}" title="${U.esc(W.label(n))}">
          ${W.face(n, compact ? 36 : 56)}<span>${U.esc(W.label(n))}</span></button>`).join('')}
      </div>
      ${cur && !compact ? `<input type="text" class="mood-note" data-change="mood-note" data-date="${date}" value="${U.esc(cur.note || '')}" placeholder="Un mot sur cette journée ? (facultatif)" aria-label="Note sur la journée">` : ''}`;
  };

  // Ligne « cycle » discrète pour l'accueil (ou vide).
  W.cycleLine = (who) => {
    if (!wb().cycleEnabled[who] || !wb().showCycleOnHome) return '';
    const today = U.today();
    const st = C.stats(periodsOf(who), today);
    if (st.current) return `<p class="cycle-line"><span class="cycle-dot is-period"></span><span>Règles : jour ${st.dayOfPeriod}${st.current.end ? ' (dernier jour)' : ''}</span>${st.current.end ? '' : '<button type="button" class="btn btn-soft btn-sm" data-action="period-end">Terminées</button>'}</p>`;
    if (st.late > 0) return `<p class="cycle-line"><span class="cycle-dot is-predicted"></span><span>Règles estimées il y a ${U.plural(st.late, 'jour')}</span><button type="button" class="btn btn-soft btn-sm" data-action="period-start">Elles ont commencé</button></p>`;
    if (st.nextStart && st.daysUntil >= 0 && st.daysUntil <= 3) return `<p class="cycle-line"><span class="cycle-dot is-predicted"></span><span>Règles prévues ${st.daysUntil === 0 ? "vers aujourd'hui" : 'vers ' + U.esc(U.relDay(st.nextStart))}</span><button type="button" class="btn btn-soft btn-sm" data-action="period-start">Elles ont commencé</button></p>`;
    return '';
  };

  // Carte de l'accueil : on demande l'humeur d'hier (si oubliée) ou d'aujourd'hui à partir de 17 h.
  // Humeur sur l'accueil : à partir de 17 h pour la journée, sinon le lendemain si on a oublié.
  // Une fois notée, la carte affiche le smiley choisi (modifiable d'un clic) jusqu'au lendemain.
  W.homeMoodCard = (who) => {
    if (!wb().askMoodOnHome) return '';
    const today = U.today(), yesterday = U.addDays(today, -1);
    const moods = moodsOf(who), skips = (wb().moodSkips[who] = wb().moodSkips[who] || {});
    let target = null;
    if (U.nowMin() >= 17 * 60 && !skips[today]) target = today;
    else if (!moods[yesterday] && !skips[yesterday]) target = yesterday;
    if (!target) return '';
    const done = !!moods[target];
    return `
      <section class="card card-pastel home-wellbeing home-mood">
        <header class="card-head"><h2>${ui.icon('leaf')}${target === today ? (done ? 'Ta journée' : 'Comment s’est passée ta journée ?') : 'Et hier, c’était comment ?'}</h2>
          ${done ? '' : `<button type="button" class="btn-link" data-action="mood-skip" data-date="${target}">Passer</button>`}</header>
        ${W.picker(target, who, { compact: true })}
      </section>`;
  };
  W.homeCard = (who) => {
    const cycle = W.cycleLine(who);
    const weight = QG.weightHome ? QG.weightHome(who) : '';
    if (!cycle && !weight) return '';
    return `
      <section class="card card-pastel home-wellbeing">
        <header class="card-head"><h2>${ui.icon('leaf')}Bien-être</h2></header>
        ${cycle}
        ${weight}
      </section>`;
  };

  // ---------- Actions ----------
  // Personnaliser les 5 humeurs : un mot et, si je veux, une image à moi (mème, photo…), gardée sur cet appareil.
  QG.actions['mood-custom'] = () => {
    const IMG = QG.visionImg; const pending = {};
    const row = (n) => `<div class="mc-row" data-n="${n}">
        <span class="mc-face">${W.face(n, 64)}</span>
        <input type="text" name="l${n}" value="${U.esc(W.label(n))}" maxlength="18" aria-label="Mot de l’humeur ${n}">
        <label class="btn btn-soft btn-sm mc-file">${ui.icon('upload')}Image<input type="file" accept="image/*" hidden data-mc-file="${n}"></label>
        <button type="button" class="btn-link mc-del" data-mc-del="${n}" ${W.hasImg(n) ? '' : 'hidden'}>Retirer l’image</button>
      </div>`;
    ui.modal({ title: 'Mes humeurs', body: `<p class="muted">Du plus dur au meilleur. Mets les mots qui te parlent et, si tu veux, une image à toi pour chacun (un mème enregistré sur ton téléphone, une photo…). Les images restent sur cet appareil et ne sont pas dans la sauvegarde exportée.</p>
        <div class="mc-list">${[1, 2, 3, 4, 5].map(row).join('')}</div>`,
      onMount: (m) => {
        if (IMG) IMG.fill(m);
        m.querySelectorAll('[data-mc-file]').forEach((inp) => inp.addEventListener('change', () => {
          const f = inp.files[0]; if (!f) return; const n = inp.dataset.mcFile;
          IMG.resize(f, 400).then((src) => {
            pending[n] = src;
            const face = m.querySelector(`.mc-row[data-n="${n}"] .mc-face`);
            face.innerHTML = `<span class="face face-img has-img" style="width:64px;height:64px;background-image:url('${src}')"></span>`;
            m.querySelector(`[data-mc-del="${n}"]`).hidden = false;
          }).catch(() => ui.toast('Image illisible.', 'error'));
        }));
        m.querySelectorAll('[data-mc-del]').forEach((b) => b.addEventListener('click', () => {
          const n = b.dataset.mcDel; pending[n] = null; b.hidden = true;
          m.querySelector(`.mc-row[data-n="${n}"] .mc-face`).innerHTML = (() => { const l = LEVELS[n]; return `<svg class="face" width="64" height="64" viewBox="0 0 40 40" style="color:${l.ink}"><circle cx="20" cy="20" r="18" fill="${l.color}"/><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${l.eyes}${l.mouth}</g></svg>`; })();
        }));
      },
      actions: [{ label: 'Remettre par défaut', run: () => {
          const w = wb(); w.moodLabels = {}; Object.keys(w.moodImgs || {}).forEach((n) => IMG && IMG.del('mood-' + n).catch(() => {})); w.moodImgs = {};
          S.commit(); ui.toast('Humeurs remises par défaut', 'success'); return true; } },
        { label: 'Annuler' },
        { label: 'Enregistrer', kind: 'primary', run: (m) => {
          const w = wb(); w.moodLabels = w.moodLabels || {}; w.moodImgs = w.moodImgs || {};
          [1, 2, 3, 4, 5].forEach((n) => { const v = m.querySelector(`[name=l${n}]`).value.trim(); if (v && v !== W.DEFAULT_LABELS[n]) w.moodLabels[n] = v; else delete w.moodLabels[n]; });
          const jobs = Object.entries(pending).map(([n, src]) => (src ? IMG.put('mood-' + n, src).then(() => { w.moodImgs[n] = true; }) : IMG.del('mood-' + n).catch(() => {}).then(() => { delete w.moodImgs[n]; })));
          Promise.all(jobs).then(() => { S.commit(); ui.toast('Humeurs enregistrées', 'success'); }).catch(() => ui.toast('Impossible d’enregistrer une image sur cet appareil.', 'error'));
          return true; } }] });
  };
  QG.actions['mood-set'] = (el) => {
    const who = S.state.settings.currentPerson;
    const m = moodsOf(who); const d = el.dataset.date; const n = +el.dataset.score;
    const prev = m[d];
    if (prev && prev.score === n) { delete m[d]; S.commit(); ui.toast('Humeur effacée pour ce jour'); return; }
    m[d] = { score: n, note: prev ? prev.note : '' };
    S.commit();
    ui.toast(`Noté : ${W.label(n)}`, 'success', prev ? null : { label: 'Annuler', run: () => { delete m[d]; S.commit(); } });
  };
  QG.actions['mood-note'] = (el) => {
    const m = moodsOf(S.state.settings.currentPerson)[el.dataset.date];
    if (!m) return;
    m.note = el.value.trim(); m.demo = false;
    S.commit({ silent: true }); ui.toast('Note enregistrée', 'success');
  };
  QG.actions['mood-skip'] = (el) => {
    const who = S.state.settings.currentPerson;
    (wb().moodSkips[who] = wb().moodSkips[who] || {})[el.dataset.date] = true;
    S.commit();
  };
  QG.actions['mood-day'] = (el) => QG.go('bienetre', { jour: el.dataset.date });
  QG.actions['wb-toggle'] = (el) => { wb()[el.dataset.k] = el.checked; S.commit({ silent: true }); ui.toast('Enregistré', 'success'); };
  QG.actions['cycle-enable'] = (el) => { wb().cycleEnabled[S.state.settings.currentPerson] = el.dataset.on === '1'; S.commit(); };

  QG.actions['cyc-month'] = (el) => { const d = +el.dataset.d; W.calOffset = d === 0 ? 0 : (W.calOffset || 0) + d; QG.render(); };
  QG.actions['spot-toggle'] = (el) => { const o = spotsOf(S.state.settings.currentPerson); const d = el.dataset.date; if (o[d]) delete o[d]; else o[d] = true; S.commit(); };
  QG.actions['period-start'] = () => W.periodEditor(null, { start: U.today() });
  QG.actions['period-add'] = () => W.periodEditor(null, {});
  QG.actions['period-edit'] = (el) => W.periodEditor(el.dataset.id);
  QG.actions['period-end'] = () => {
    const who = S.state.settings.currentPerson; const today = U.today();
    const st = C.stats(periodsOf(who), today);
    if (!st.current) return;
    const p = periodsOf(who).find((x) => x.id === st.current.id);
    const before = p.end;
    p.end = today; p.demo = false; S.commit();
    ui.toast(`Fin des règles notée (${U.plural(U.diffDays(p.start, today) + 1, 'jour')})`, 'success', { label: 'Annuler', run: () => { p.end = before; S.commit(); } });
  };

  W.periodEditor = (id, preset = {}) => {
    const who = S.state.settings.currentPerson;
    const list = periodsOf(who);
    const p = id ? Object.assign({}, list.find((x) => x.id === id)) : Object.assign({ start: '', end: '', note: '' }, preset);
    const today = U.today();
    const save = (m) => {
      const d = ui.formData(m);
      if (!U.isISODate(d.start)) { ui.toast('Indique la date de début.', 'error'); return false; }
      if (d.start > today) { ui.toast('La date de début ne peut pas être dans le futur.', 'error'); return false; }
      if (d.end && d.end < d.start) { ui.toast('La fin doit être après le début.', 'error'); return false; }
      const end = d.end || null;
      const clash = list.find((x) => x.id !== id && x.start <= (end || d.start) && (x.end || x.start) >= d.start);
      if (clash) { ui.toast(`Ces dates chevauchent des règles déjà notées (${U.fmtDM(clash.start)}). Modifie plutôt celles-ci.`, 'error'); return false; }
      if (id) Object.assign(list.find((x) => x.id === id), { start: d.start, end, note: d.note, demo: false });
      else list.push({ id: U.uid('r'), start: d.start, end, note: d.note, demo: false });
      S.commit(); ui.toast('Enregistré', 'success');
      return true;
    };
    const actions = [];
    if (id) actions.push({ label: 'Supprimer', kind: 'danger-ghost', run: () => {
      setTimeout(() => ui.confirm({ title: 'Supprimer ces dates ?', message: `Règles du ${U.fmtDMY(p.start)}.`, confirmLabel: 'Supprimer', danger: true,
        onConfirm: () => { wb().periods[who] = list.filter((x) => x.id !== id); S.commit(); } }), 10);
    } });
    actions.push({ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: save });
    ui.modal({
      title: id ? 'Modifier les dates' : (preset.start ? 'Mes règles ont commencé' : 'Ajouter des règles passées'),
      body: `<form class="form-grid">
        ${ui.field('Premier jour', `<input type="date" name="start" value="${p.start || ''}" max="${today}" required>`)}
        ${ui.field('Dernier jour', `<input type="date" name="end" value="${p.end || ''}">`, 'Facultatif : tu pourras l’ajouter plus tard.')}
        <label class="field span-2"><span class="field-label">Note (facultative)</span><input type="text" name="note" value="${U.esc(p.note || '')}" placeholder="Ex. : douleurs le 1er jour"></label>
      </form>`,
      actions,
      onMount: (m) => m.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); if (save(m) !== false) ui.closeModal(); })
    });
  };

  // ---------- Contenu ajouté en haut de l'espace Bien-être ----------
  const monthCal = (first, periodDays, predicted, today, spots = {}) => {
    const start = U.startOfWeek(first); const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = U.addDays(start, i);
      if (i >= 35 && d.slice(0, 7) !== first.slice(0, 7)) break;
      const out = d.slice(0, 7) !== first.slice(0, 7);
      const cls = [out ? 'is-out' : '', periodDays.has(d) ? 'is-period' : (predicted.has(d) && d >= today ? 'is-predicted' : ''), d === today ? 'is-today' : ''].join(' ');
      cells.push(out ? '<span class="cyc-cell is-out"></span>' : d > today ? `<span class="cyc-cell ${cls}">${+d.slice(8)}</span>`
        : `<button type="button" class="cyc-cell ${cls} ${spots[d] ? 'is-spot' : ''}" data-action="spot-toggle" data-date="${d}" aria-pressed="${!!spots[d]}" aria-label="${U.esc(U.fmtDay(d))} : ${spots[d] ? 'retirer le spotting' : 'noter un spotting'}">${+d.slice(8)}</button>`);
    }
    return `<div class="cyc-month"><p class="cyc-title">${U.cap(U.fmtMonth(first))}</p>
      <div class="cyc-head">${U.WEEK_ORDER.map((d) => `<span>${U.WEEKDAYS[d].charAt(0).toUpperCase()}</span>`).join('')}</div>
      <div class="cyc-grid">${cells.join('')}</div></div>`;
  };

  QG.spaceExtras = QG.spaceExtras || {};
  QG.spaceExtras.bienetre = (p) => {
    const who = S.state.settings.currentPerson;
    const name = S.personName(who);
    const today = U.today();
    const day = U.isISODate(p.jour || '') && p.jour <= today ? p.jour : today;
    const moods = moodsOf(who);

    // Humeur : 4 dernières semaines
    const gridStart = U.addDays(U.startOfWeek(today), -21);
    const cells = [];
    for (let i = 0; i < 28; i++) {
      const d = U.addDays(gridStart, i);
      const m = moods[d];
      const future = d > today;
      cells.push(`<button type="button" class="mood-cell ${d === day ? 'is-selected' : ''} ${d === today ? 'is-today' : ''}" ${future ? 'disabled' : `data-action="mood-day" data-date="${d}"`} aria-label="${U.esc(U.fmtDay(d))}${m ? ' : ' + W.label(m.score) : ''}" title="${m && m.note ? U.esc(m.note) : ''}">
        <span class="mood-cell-num">${+d.slice(8)}</span>${m ? W.face(m.score, 26) : `<span class="mood-empty"></span>`}</button>`);
    }
    const dayLabel = day === today ? "aujourd'hui" : day === U.addDays(today, -1) ? 'hier' : 'le ' + U.fmtDay(day);
    const moodCard = `
      <section class="card">
        <header class="card-head"><h2>${ui.icon('sun')}Comment s’est passée ta journée ?</h2></header>
        <div class="mood-day-row"><p class="mood-day">${U.esc(U.cap(dayLabel === "aujourd'hui" || dayLabel === 'hier' ? dayLabel + ' · ' + U.fmtDay(day) : U.fmtDay(day)))}</p>
          <input type="date" class="date-mini" value="${day}" max="${today}" id="mood-date" aria-label="Choisir un autre jour"></div>
        ${W.picker(day, who)}
        <label class="good-day"><span>${ui.icon('sparkle')}Mon positif du jour</span><input type="text" id="good-day" data-date="${day}" value="${U.esc(goodsOf(who)[day] || '')}" placeholder="Une victoire, un moment, un merci…" autocomplete="off"></label>
        ${(() => { const g = Object.keys(goodsOf(who)).filter((d) => d !== day && goodsOf(who)[d]).sort().reverse().slice(0, 5); return g.length ? `<ul class="good-list">${g.map((d) => `<li><span class="mini-time">${U.esc(U.fmtDM(d))}</span>${U.esc(goodsOf(who)[d])}</li>`).join('')}</ul>` : ''; })()}
        <h3 class="sub-title">Mes 4 dernières semaines</h3>
        <div class="mood-head">${U.WEEK_ORDER.map((d) => `<span>${U.WEEKDAYS[d].slice(0, 3)}</span>`).join('')}</div>
        <div class="mood-grid">${cells.join('')}</div>
        <p class="field-hint">Clique sur un jour pour le noter ou le corriger. Pas de série à tenir : un jour sans smiley n’est pas un échec.</p>
        <button type="button" class="btn btn-soft btn-sm mood-custom-btn" data-action="mood-custom">${ui.icon('edit')}Personnaliser mes humeurs (mots, images)</button>
        <label class="check small"><input type="checkbox" ${wb().askMoodOnHome ? 'checked' : ''} data-change="wb-toggle" data-k="askMoodOnHome"><span>Me le demander sur l’accueil (le soir à partir de 17 h, ou le lendemain)</span></label>
      </section>`;

    // Cycle
    let cycleCard;
    if (!wb().cycleEnabled[who]) {
      cycleCard = `<section class="card"><header class="card-head"><h2>${ui.icon('calendar')}Suivi du cycle</h2></header>
        <p class="muted">Le suivi du cycle n’est pas activé pour ${U.esc(name)}.</p>
        <button type="button" class="btn btn-soft" data-action="cycle-enable" data-on="1">Activer le suivi du cycle</button></section>`;
    } else {
      const list = periodsOf(who);
      const st = C.stats(list, today);
      const pdays = C.periodDays(list, today);
      const pred = new Set(st.predicted);
      let status;
      if (st.current) {
        status = st.current.end
          ? `<p class="cycle-big">Jour ${st.dayOfPeriod} de tes règles</p><p class="muted">${st.current.end === today ? 'Dernier jour noté : aujourd’hui.' : `Fin prévue le ${U.esc(U.fmtDM(st.current.end))}.`}</p>
             <button type="button" class="btn btn-soft" data-action="period-edit" data-id="${st.current.id}">Modifier les dates</button>`
          : `<p class="cycle-big">Jour ${st.dayOfPeriod} de tes règles</p>
             <button type="button" class="btn btn-primary" data-action="period-end">Mes règles sont terminées</button>`;
      } else {
        const lines = [];
        if (st.dayOfCycle) lines.push(`<p class="cycle-big">Jour ${st.dayOfCycle} du cycle</p>`);
        if (st.nextStart) {
          lines.push(`<p>Prochaines règles estimées vers le <strong>${U.esc(U.fmtDay(st.nextStart))}</strong> (${U.esc(st.late ? 'estimation dépassée de ' + U.plural(st.late, 'jour') : U.relDay(st.nextStart))}).</p>`);
          if (st.minCycle !== st.maxCycle) lines.push(`<p class="muted small">Selon tes cycles passés : plutôt entre le ${U.fmtDM(U.addDays(st.last.start, st.minCycle))} et le ${U.fmtDM(U.addDays(st.last.start, st.maxCycle))}</p>`);
          if (st.late) lines.push(`<p class="muted small">Un décalage de quelques jours est courant : les cycles varient d’un mois à l’autre.</p>`);
        } else {
          lines.push(`<p class="muted">L’estimation des prochaines règles apparaîtra dès que 2 débuts de règles seront notés. Tu peux ajouter tes dates passées ci-dessous.</p>`);
        }
        status = lines.join('') + `<button type="button" class="btn btn-primary" data-action="period-start">Mes règles ont commencé</button>`;
      }
      const sorted = C.sorted(list);
      const history = sorted.slice().reverse().slice(0, 8).map((x) => {
        const i = sorted.indexOf(x); const nextP = sorted[i + 1];
        const dur = x.end ? U.diffDays(x.start, x.end) + 1 : null;
        const cyc = nextP ? U.diffDays(x.start, nextP.start) : null;
        return `<li><span class="mini-time">${U.fmtDM(x.start)}</span><span>${dur ? U.plural(dur, 'jour') : 'fin non notée'}${cyc ? ` · cycle de ${cyc} jours` : ''}${x.note ? ` · <span class="muted">${U.esc(x.note)}</span>` : ''}</span>${ui.demoBadge(x)}
          <button type="button" class="icon-btn" data-action="period-edit" data-id="${x.id}" aria-label="Modifier les règles du ${U.esc(U.fmtDM(x.start))}">${ui.icon('edit')}</button></li>`;
      }).join('');
      const thisMonth = U.addMonths(U.startOfMonth(today), W.calOffset || 0);
      cycleCard = `
        <section class="card">
          <header class="card-head"><h2>${ui.icon('calendar')}Mon cycle</h2></header>
          <div class="cycle-status">${status}</div>
          ${st.avgCycle || st.avgDuration ? `<div class="task-meta cycle-chips">${st.avgCycle ? `<span class="chip chip-soft">Cycle moyen : ${st.avgCycle} jours${st.minCycle !== st.maxCycle ? ` (${st.minCycle} à ${st.maxCycle})` : ''}</span>` : ''}${st.avgDuration ? `<span class="chip chip-soft">Durée moyenne : ${U.plural(st.avgDuration, 'jour')}</span>` : ''}</div>` : ''}
          <div class="cyc-nav">
            <button type="button" class="icon-btn" data-action="cyc-month" data-d="-1" aria-label="Mois précédents">${ui.icon('chevronLeft')}</button>
            ${W.calOffset ? `<button type="button" class="btn btn-soft btn-sm" data-action="cyc-month" data-d="0">Ce mois-ci</button>` : ''}
            <button type="button" class="icon-btn" data-action="cyc-month" data-d="1" aria-label="Mois suivants">${ui.icon('chevronRight')}</button>
          </div>
          <div class="cyc-months">${monthCal(thisMonth, pdays, pred, today, spotsOf(who))}${monthCal(U.addMonths(thisMonth, 1), pdays, pred, today, spotsOf(who))}</div>
          <p class="cyc-legend"><span><i class="cycle-dot is-period"></i>Règles notées</span><span><i class="cycle-dot is-predicted"></i>Estimation</span><span><i class="cycle-dot is-spot"></i>Spotting</span></p>
          <div class="spot-row"><button type="button" class="btn ${spotsOf(who)[today] ? 'btn-primary' : 'btn-soft'} btn-sm" data-action="spot-toggle" data-date="${today}" aria-pressed="${!!spotsOf(who)[today]}">${ui.icon('drop')}${spotsOf(who)[today] ? 'Spotting noté aujourd’hui' : 'Spotting aujourd’hui'}</button>
            <span class="field-hint">Touche un jour du calendrier pour noter ou retirer un spotting. ${(() => { const n = Object.keys(spotsOf(who)).filter((d) => d > U.addDays(today, -30)).length; return n ? `${U.plural(n, 'jour')} de spotting sur les 30 derniers jours.` : ''; })()}</span></div>
          <h3 class="sub-title">Historique</h3>
          ${history ? `<ul class="mini-list">${history}</ul>` : '<p class="muted">Aucune date notée.</p>'}
          <button type="button" class="btn btn-ghost btn-sm" data-action="period-add">${ui.icon('plus')}Ajouter des règles passées</button>
          <label class="check small"><input type="checkbox" ${wb().showCycleOnHome ? 'checked' : ''} data-change="wb-toggle" data-k="showCycleOnHome"><span>Afficher un rappel discret sur l’accueil (règles en cours ou prévues dans les 3 jours)</span></label>
          <p class="field-hint">${ui.icon('info', 'ic-inline')} Estimation indicative fondée sur la moyenne de tes derniers cycles : ce n’est ni un avis médical ni une méthode de contraception. Ces données restent uniquement dans ce navigateur.</p>
          ${who !== 'moi' ? '<button type="button" class="btn-link small" data-action="cycle-enable" data-on="0">Désactiver le suivi du cycle</button>' : ''}
        </section>`;
    }
    return `<div class="wb-grid">${moodCard}${cycleCard}</div>${QG.trashCard ? `<div class="card wb-trash">${QG.trashCard({ wide: true })}</div>` : ''}`;
  };
  QG.spaceMounts = QG.spaceMounts || {};
  QG.spaceMounts.bienetre = (root) => {
    const di = root.querySelector('#mood-date');
    if (di) di.addEventListener('change', () => { if (U.isISODate(di.value)) QG.go('bienetre', { jour: di.value }); });
    const g = root.querySelector('#good-day');
    if (g) { const save = () => { const v = g.value.trim(); const o = goodsOf(S.state.settings.currentPerson); if (v) o[g.dataset.date] = v; else delete o[g.dataset.date]; S.commit({ silent: true }); };
      g.addEventListener('change', save); g.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); ui.toast('Noté ✦', 'success'); g.blur(); } }); }
  };

  QG.wellbeing = W;
})(window.QG);
