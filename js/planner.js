/* Mon QG — moteur de planification (sans intelligence artificielle).
   Règles appliquées, dans l'ordre :
   1. On part des disponibilités du jour (Réglages) et de l'heure actuelle.
   2. On retire les rendez-vous fixes (jamais déplacés), avec une marge avant/après, et la pause déjeuner.
   3. On ne remplit qu'une partie du temps libre (70 % par défaut) pour garder de la marge.
   4. On choisit les tâches par score : échéance, date prévue, priorité, « 3 priorités du jour ».
   5. Une tâche bloquée par une autre tâche non terminée n'est jamais planifiée.
   6. Les tâches demandant beaucoup d'énergie passent en premier dans la journée.
   7. Une pause est insérée après un certain temps de travail continu.
   Chaque tâche placée reçoit une explication lisible (« Pourquoi ici ? »). */
(function (QG) {
  'use strict';
  const U = QG.U;
  const P = {};

  P.key = (date, personId) => `${date}|${personId}`;

  P.score = (t, date) => {
    let s = 0; const r = [];
    if (t.starDate === date) { s += 200; r.push('fait partie de tes 3 priorités du jour'); }
    if (t.dueDate) {
      const dd = U.diffDays(date, t.dueDate);
      if (dd < 0) { s += 100; r.push(`échéance dépassée (${U.fmtDM(t.dueDate)})`); }
      else if (dd === 0) { s += 80; r.push("échéance aujourd'hui"); }
      else if (dd === 1) { s += 55; r.push('échéance demain'); }
      else if (dd <= 2) { s += 50; r.push(`échéance dans ${dd} jours`); }
      else if (dd <= 7) { s += 25; r.push(`échéance dans ${dd} jours`); }
      else s += 5;
    }
    if (t.plannedDate === date) { s += 60; r.push('prévue ce jour-là'); }
    else if (t.plannedDate && t.plannedDate < date) { s += 20; r.push(`prévue le ${U.fmtDM(t.plannedDate)}, pas encore faite`); }
    if (t.priority === 'haute') { s += 40; r.push('priorité haute'); }
    else if (t.priority === 'normale') s += 15;
    if (t.status === 'en_cours') { s += 10; r.push('déjà commencée'); }
    if (!r.length) r.push(t.dueDate ? 'échéance encore lointaine : proposée parce qu’il reste de la place' : 'pas d’échéance : proposée parce qu’il reste de la place');
    return { score: s, reasons: r };
  };

  // Soustrait des intervalles occupés d'une fenêtre [start, end] (en minutes).
  P.freeSlots = (start, end, busy, minSlot) => {
    const sorted = busy.filter((b) => b.end > start && b.start < end).sort((a, b) => a.start - b.start);
    const out = []; let cur = start;
    for (const b of sorted) {
      if (b.start > cur) out.push({ start: cur, end: Math.min(b.start, end) });
      cur = Math.max(cur, b.end);
      if (cur >= end) break;
    }
    if (cur < end) out.push({ start: cur, end });
    return out.filter((s) => s.end - s.start >= (minSlot || 1));
  };

  // Tâches « candidates » pour une personne et une date.
  // Mode de la semaine : normale, chargée (programme allégé de moitié) ou vacances (rien n'est proposé d'office).
  P.WEEK_MODES = [
    { value: 'normale', label: 'Normale', icon: 'sun', hint: 'Programme habituel' },
    { value: 'chargee', label: 'Chargée', icon: 'bolt', hint: 'Moitié moins de tâches proposées' },
    { value: 'vacances', label: 'Vacances', icon: 'coffee', hint: 'Rien d’imposé, les routines continuent' }
  ];
  P.weekKey = (personId, date) => personId + ':' + U.startOfWeek(date);
  P.weekMode = (state, date, personId) => ((state.settings.weekModes || {})[P.weekKey(personId, date)]) || 'normale';
  P.setWeekMode = (state, date, personId, mode) => {
    state.settings.weekModes = state.settings.weekModes || {};
    const k = P.weekKey(personId, date);
    if (!mode || mode === 'normale') delete state.settings.weekModes[k]; else state.settings.weekModes[k] = mode;
  };
  // En vacances : seulement ce que tu as toi-même étoilé ou prévu ce jour-là (hors routines et préparation des posts).
  // Les routines continuent même en vacances (v3.10).
  P.chosenForDay = (t, date) => t.starDate === date || (t.plannedDate === date && !t.postId);

  P.candidates = (state, date, personId) => state.tasks.filter((t) =>
    QG.store.isFor(t, personId) && t.status !== 'terminee' &&
    !String(t.kitchenRef || '').startsWith('cook|') &&   // cuisiner se fait à l'heure du repas : affiché dans « Au menu », pas casé dans la journée
    !((t.avoidWeekdays || []).includes(U.weekday(date))) &&   // ex. pas de préparation éditoriale le lundi
    !(t.plannedDate && t.plannedDate > date) &&
    !(t.inbox && !t.dueDate && !t.plannedDate));

  // Signature des tâches ouvertes hors programme : sert à détecter qu'un recalcul pourrait être utile.
  P.signature = (state, date, personId, plan) => {
    const inPlan = new Set((plan && plan.items || []).map((i) => i.taskId));
    return P.candidates(state, date, personId).filter((t) => !inPlan.has(t.id))
      .map((t) => [t.id, t.dueDate, t.plannedDate, t.priority, t.durationMin, t.size, t.starDate, (t.dependsOn || []).join('+'), QG.store.isBlocked(t) ? 1 : 0].join(':'))
      .sort().join(';') + '#' + QG.recur.eventsOn(state, date, personId).map((e) => [e.id, e.start, e.end, e.allDay ? 1 : 0].join(':')).join(';') +
      '#' + JSON.stringify([state.settings.planner, state.settings.lunch, (state.settings.availability[personId] || {})[U.weekday(date)], P.weekMode(state, date, personId)]);
  };

  /* Calcule un programme.
     opts.fromMin : ne rien placer avant cette minute (recalcul après un imprévu).
     opts.keep    : éléments déjà placés à conserver tels quels (épinglés, passés, terminés).
     opts.excluded: tâches retirées à la main du programme de ce jour. */
  P.compute = (state, date, personId, opts = {}) => {
    const S = QG.store;
    const cfg = state.settings.planner;
    const avail = ((state.settings.availability[personId] || {})[U.weekday(date)]) || { active: false };
    const result = { date, personId, items: [], free: [], unplaced: [], notes: [], stats: { free: 0, budget: 0, used: 0 }, generatedAt: new Date().toISOString(), excluded: opts.excluded || [] };
    const keep = (opts.keep || []).filter((i) => i.type !== 'task' || S.task(i.taskId));
    result.items.push(...keep.map((i) => Object.assign({}, i)));

    if (!avail.active) {
      result.notes.push('Journée non travaillée dans tes réglages : aucune tâche n’est planifiée automatiquement. Tu peux en ajouter à la main.');
      return result;
    }
    let ws = U.toMin(avail.start), we = U.toMin(avail.end);
    if (opts.fromMin != null) ws = Math.max(ws, U.roundUp(opts.fromMin, 5));
    if (ws >= we) {
      result.notes.push('La plage de disponibilité de la journée est terminée.');
      return result;
    }

    // Occupations fixes
    const busy = [];
    QG.recur.eventsOn(state, date, personId).filter((e) => !e.allDay && e.start && e.end).forEach((e) => {
      busy.push({ start: U.toMin(e.start) - cfg.bufferMin, end: U.toMin(e.end) + cfg.bufferMin });
    });
    if (state.settings.lunch.active) {
      const ls = U.toMin(state.settings.lunch.start);
      busy.push({ start: ls, end: ls + (+state.settings.lunch.duration || 0) });
    }
    result.items.forEach((i) => busy.push({ start: U.toMin(i.start), end: U.toMin(i.end) }));

    const slots = P.freeSlots(ws, we, busy, cfg.minSlot);
    const totalFree = slots.reduce((n, s) => n + s.end - s.start, 0);
    const mode = P.weekMode(state, date, personId);
    const ratio = mode === 'chargee' ? cfg.fillRatio / 2 : cfg.fillRatio;
    const maxTasks = mode === 'chargee' ? Math.max(1, Math.ceil(cfg.maxTasks / 2)) : cfg.maxTasks;
    const budget = Math.floor(totalFree * (ratio / 100));
    if (mode === 'chargee') result.notes.push('Semaine chargée : le programme propose moitié moins de tâches que d’habitude.');
    if (mode === 'vacances') result.notes.push('Semaine de vacances : seules les tâches que tu as étoilées ou prévues toi-même pour aujourd’hui sont proposées.');
    result.stats.free = totalFree; result.stats.budget = budget;

    const placedIds = new Set(result.items.map((i) => i.taskId));
    const excluded = new Set(opts.excluded || []);
    const cands = P.candidates(state, date, personId)
      .filter((t) => !placedIds.has(t.id) && !excluded.has(t.id))
      .filter((t) => mode !== 'vacances' || P.chosenForDay(t, date))
      .map((t) => Object.assign({ t }, P.score(t, date)))
      .sort((a, b) => b.score - a.score || (a.t.dueDate || '9999').localeCompare(b.t.dueDate || '9999'));

    const important = (c) => c.score >= 50;
    let used = 0; let count = result.items.filter((i) => i.type === 'task').length;

    // Durée de travail continu se terminant à la minute m (pour savoir s'il faut une pause).
    const runEndingAt = (m) => {
      let run = 0, cur = m, guard = 0;
      for (;;) {
        const it = result.items.find((i) => i.type === 'task' && U.toMin(i.end) === cur);
        if (!it || guard++ > 50) return run;
        run += U.toMin(it.end) - U.toMin(it.start); cur = U.toMin(it.start);
      }
    };
    const tryPlace = (c) => {
      const dur = S.taskMinutes(c.t, cfg);
      for (const sl of slots) {
        const run = runEndingAt(sl.start);
        const needBreak = run > 0 && run + dur > cfg.breakEvery;
        const start = needBreak ? sl.start + cfg.breakMin : sl.start;
        if (start + dur <= sl.end) {
          if (needBreak) result.items.push({ type: 'break', start: U.toHHMM(sl.start), end: U.toHHMM(start), reason: `Pause après ${U.fmtDuration(run)} de travail continu` });
          const reasons = c.reasons.slice();
          if (c.t.energy === 'forte') reasons.push('demande beaucoup d’énergie : placée tôt');
          if (c.t.size === 'grosse') reasons.push('grosse tâche : la découper en étapes aide à démarrer');
          if (!c.t.size && !c.t.durationMin) reasons.push('taille non précisée');
          if ((c.t.postponeCount || 0) >= 3) reasons.push(`déjà reportée ${c.t.postponeCount} fois — à découper ?`);
          result.items.push({ type: 'task', taskId: c.t.id, start: U.toHHMM(start), end: U.toHHMM(start + dur), reason: reasons.join(' · '), pinned: false });
          sl.start = start + dur;
          return true;
        }
      }
      return false;
    };

    // 1) sélection par score, dans la limite du budget et du nombre maximum de tâches
    const chosen = [];
    const maxSlot = slots.reduce((m, sl) => Math.max(m, sl.end - sl.start), 0);
    for (const c of cands) {
      if (S.isBlocked(c.t)) {
        if (important(c)) result.unplaced.push({ taskId: c.t.id, reason: 'bloquée : attend « ' + S.blockers(c.t).map((b) => b.title).join(' », « ') + ' »' });
        continue;
      }
      const dur = S.taskMinutes(c.t, cfg);
      // Une tâche plus longue que le plus grand moment libre ne doit pas « réserver » le budget du jour.
      if (dur > maxSlot) {
        if (important(c)) result.unplaced.push({ taskId: c.t.id, reason: c.t.size === 'grosse' ? 'aucun moment assez long aujourd’hui : découpe-la en étapes ou choisis un autre jour' : 'aucun moment libre assez long aujourd’hui' });
        continue;
      }
      if (count + chosen.length >= maxTasks || used + dur > budget) {
        if (important(c)) result.unplaced.push({ taskId: c.t.id, reason: count + chosen.length >= maxTasks ? `limite de ${maxTasks} tâches par jour atteinte${mode === 'chargee' ? ' (semaine chargée)' : ''}` : 'pas assez de place sans supprimer ta marge pour les imprévus' });
        continue;
      }
      chosen.push(c); used += dur;
    }
    // 2) placement : énergie forte d'abord, puis par score, énergie faible en fin de journée
    const eRank = (t) => (t.energy === 'forte' ? 0 : t.energy === 'faible' ? 2 : 1);
    chosen.sort((a, b) => eRank(a.t) - eRank(b.t) || b.score - a.score);
    for (const c of chosen) {
      if (!tryPlace(c)) {
        used -= S.taskMinutes(c.t, cfg);
        result.unplaced.push({ taskId: c.t.id, reason: c.t.size === 'grosse' ? 'aucun moment assez long aujourd’hui : découpe-la en étapes ou choisis un autre jour' : 'aucun moment libre assez long aujourd’hui' });
      }
    }
    result.items.sort((a, b) => a.start.localeCompare(b.start));
    result.stats.used = used;
    result.free = P.freeSlots(ws, we, busy.concat(result.items.map((i) => ({ start: U.toMin(i.start), end: U.toMin(i.end) }))), cfg.minSlot)
      .map((s) => ({ start: U.toHHMM(s.start), end: U.toHHMM(s.end) }));
    if (!chosen.length && !result.items.length) result.notes.push('Aucune tâche à planifier pour l’instant.');
    return result;
  };

  // Récupère (ou crée) le programme enregistré d'un jour.
  P.get = (state, date, personId, { create = true } = {}) => {
    const k = P.key(date, personId);
    let plan = state.plans[k];
    if (!plan && create) {
      const isToday = date === U.today();
      plan = P.compute(state, date, personId, { fromMin: isToday ? U.nowMin() : null });
      plan.sig = P.signature(state, date, personId, plan);
      state.plans[k] = plan;
      QG.store.commit({ silent: true });
    }
    return plan;
  };

  // Recalcule. mode 'complet' : garde les éléments épinglés et terminés.
  //            mode 'imprevu' : garde aussi tout ce qui est déjà passé, et replanifie à partir de maintenant.
  P.recompute = (state, date, personId, mode = 'complet') => {
    const S = QG.store;
    const k = P.key(date, personId);
    const old = state.plans[k] || { items: [], excluded: [] };
    const isToday = date === U.today();
    const now = U.nowMin();
    const keep = (old.items || []).filter((i) => {
      if (i.type !== 'task') return false;
      const t = S.task(i.taskId);
      if (!t) return false;
      if (i.pinned || t.status === 'terminee') return true;
      if (mode === 'imprevu' && isToday && U.toMin(i.end) <= now) return true;
      return false;
    });
    const plan = P.compute(state, date, personId, { keep, excluded: old.excluded || [], fromMin: isToday ? now : null });
    plan.sig = P.signature(state, date, personId, plan);
    state.plans[k] = plan;
    S.commit();
    return plan;
  };

  P.isStale = (state, date, personId) => {
    const plan = state.plans[P.key(date, personId)];
    return !!plan && plan.sig !== P.signature(state, date, personId, plan);
  };

  // Les 3 priorités : d'abord celles choisies à la main, puis complétées par les tâches au meilleur score.
  P.topThree = (state, date, personId) => {
    const S = QG.store;
    const starred = state.tasks.filter((t) => t.starDate === date && QG.store.isFor(t, personId));
    const out = starred.slice(0, 3).map((t) => ({ t, manual: true }));
    if (out.length < 3 && P.weekMode(state, date, personId) !== 'vacances') {
      const ids = new Set(out.map((o) => o.t.id));
      P.candidates(state, date, personId)
        .filter((t) => !ids.has(t.id) && !S.isBlocked(t))
        .map((t) => ({ t, s: P.score(t, date).score }))
        // Seulement ce qui presse vraiment : en retard, échéance sous 2 jours, ou prévu aujourd'hui (ou avant).
        // Une tâche importante mais prévue dans une semaine n'a rien à faire dans les 3 priorités du jour.
        .filter((x) => {
          const t = x.t;
          if (t.plannedDate && t.plannedDate > date) return false;                    // prévue un autre jour : pas aujourd'hui
          if (t.dueDate && U.diffDays(date, t.dueDate) <= 2) return x.s >= 40;          // en retard ou échéance sous 2 jours
          if (t.plannedDate && t.plannedDate <= date) return x.s >= 40;                 // prévue aujourd'hui (ou avant)
          return t.priority === 'haute' && !t.dueDate;                                 // priorité haute sans aucune date (ex. : aller chercher un colis)
        })
        .sort((a, b) => b.s - a.s)
        .slice(0, 3 - out.length)
        .forEach((x) => out.push({ t: x.t, manual: false }));
    }
    return out;
  };

  // Une petite tâche facile pour démarrer (≤ 15 min, énergie faible ou non précisée, non bloquée).
  P.easyStart = (state, date, personId, excludeIds = []) => {
    const S = QG.store;
    const ex = new Set(excludeIds);
    return P.candidates(state, date, personId)
      .filter((t) => !ex.has(t.id) && !S.isBlocked(t) && (t.durationMin ? t.durationMin <= 15 : t.size === 'rapide') && t.energy !== 'forte')
      .sort((a, b) => P.score(b, date).score - P.score(a, date).score)[0] || null;
  };

  // ---- Affichage par « moments » ----
  // Découpe la journée en moments libres (entre les rendez-vous et le déjeuner) et y range les tâches
  // proposées, sans heure précise. Seuls les rendez-vous gardent leur horaire.
  P.momentLabel = (start) => (start < 12 * 60 ? 'Ce matin' : start < 14 * 60 ? 'En début d’après-midi' : start < 17 * 60 ? 'Cet après-midi' : 'En fin de journée');
  P.moments = (state, date, personId, plan) => {
    const cfg = state.settings.planner;
    const avail = ((state.settings.availability[personId] || {})[U.weekday(date)]) || { active: false };
    const events = QG.recur.eventsOn(state, date, personId).filter((e) => !e.allDay && e.start && e.end);
    const fixed = events.map((e) => ({ kind: 'event', start: U.toMin(e.start), end: U.toMin(e.end), e }));
    if (state.settings.lunch.active) {
      const ls = U.toMin(state.settings.lunch.start);
      fixed.push({ kind: 'lunch', start: ls, end: ls + (+state.settings.lunch.duration || 0) });
    }
    fixed.sort((a, b) => a.start - b.start);
    const tasks = (plan && plan.items || []).filter((i) => i.type === 'task');
    let windows = [];
    if (avail.active) {
      const busy = fixed.map((f) => ({ start: f.start - (f.kind === 'event' ? cfg.bufferMin : 0), end: f.end + (f.kind === 'event' ? cfg.bufferMin : 0) }));
      windows = P.freeSlots(U.toMin(avail.start), U.toMin(avail.end), busy, 1).map((w) => ({ kind: 'moment', start: w.start, end: w.end, items: [] }));
    }
    const orphan = { kind: 'moment', start: null, end: null, items: [], label: 'En plus, hors de tes disponibilités' };
    tasks.forEach((i) => {
      const m = U.toMin(i.start);
      const w = windows.find((x) => m >= x.start && m < x.end) || windows.find((x) => m < x.end && U.toMin(i.end) > x.start);
      (w || orphan).items.push(i);
    });
    windows.forEach((w) => { w.items.sort((a, b) => a.start.localeCompare(b.start)); });
    // On ne garde que les moments utiles : ceux qui ont des tâches, ou assez longs pour en accueillir.
    windows = windows.filter((w) => w.items.length || w.end - w.start >= cfg.minSlot);
    const all = fixed.concat(windows).sort((a, b) => a.start - b.start || (a.kind === 'moment' ? 1 : -1));
    // Libellés : « Ce matin », puis précisé avec le rendez-vous voisin quand deux moments se ressemblent.
    const counts = {};
    windows.forEach((w) => { w.label = P.momentLabel(w.start); counts[w.label] = (counts[w.label] || 0) + 1; });
    windows.forEach((w) => {
      if (counts[w.label] > 1) {
        const idx = all.indexOf(w);
        const next = all.slice(idx + 1).find((x) => x.kind !== 'moment');
        const prev = all.slice(0, idx).reverse().find((x) => x.kind !== 'moment');
        const name = (x) => (x.kind === 'lunch' ? 'le déjeuner' : '« ' + x.e.title + ' »');
        w.context = next ? 'avant ' + name(next) : prev ? 'après ' + name(prev) : '';
      }
      w.capacity = w.end - w.start;
      w.used = w.items.reduce((n, i) => n + U.toMin(i.end) - U.toMin(i.start), 0);
    });
    if (orphan.items.length) all.push(orphan);
    return all;
  };

  // Déplace une tâche du programme vers un autre moment (elle est alors « épinglée »).
  P.moveToMoment = (state, date, personId, taskId, momentStart) => {
    const plan = state.plans[P.key(date, personId)];
    const item = plan && plan.items.find((i) => i.taskId === taskId);
    if (!item) return null;
    const dur = U.toMin(item.end) - U.toMin(item.start);
    const ms = P.moments(state, date, personId, plan).find((m) => m.kind === 'moment' && m.start === momentStart);
    if (!ms) return null;
    const others = ms.items.filter((i) => i.taskId !== taskId);
    const begin = others.length ? Math.max(...others.map((i) => U.toMin(i.end))) : ms.start;
    item.start = U.toHHMM(begin); item.end = U.toHHMM(Math.min(24 * 60 - 1, begin + dur)); item.pinned = true;
    plan.items.sort((a, b) => a.start.localeCompare(b.start));
    QG.store.commit();
    return { overflow: begin + dur > ms.end };
  };

  QG.planner = P;
})(window.QG);
