/* Mon QG — avancement du jour et bilan de la semaine (logique pure, testée dans tests/unit.js).
   Un constat, jamais une note : pas de score, pas de série, pas de comparaison culpabilisante. */
(function (QG) {
  'use strict';
  const U = QG.U;
  const R = {};
  const parisDate = (iso) => { if (!iso) return null; const p = U.parisParts(new Date(iso)); return `${p.year}-${p.month}-${p.day}`; };
  R.parisDate = parisDate;
  const isRoutine = (t) => !!(t.recurrence && t.recurrence.freq);

  // La liste du jour = mes 3 priorités + mon programme + mes routines du jour. On compte ce qui en est fait.
  R.day = (state, date, who) => {
    const P = QG.planner;
    const ids = new Set();
    P.topThree(state, date, who).forEach((x) => ids.add(x.t.id));
    const plan = state.plans[P.key(date, who)];
    ((plan && plan.items) || []).filter((i) => i.type === 'task').forEach((i) => ids.add(i.taskId));
    state.tasks.filter((t) => QG.store.isFor(t, who) && isRoutine(t) && t.plannedDate === date && t.status !== 'terminee').forEach((t) => ids.add(t.id));
    const doneToday = state.tasks.filter((t) => QG.store.isFor(t, who) && t.status === 'terminee' && parisDate(t.doneAt) === date);
    doneToday.forEach((t) => { if (t.starDate === date || t.plannedDate === date) ids.add(t.id); });
    const list = [...ids].map((id) => state.tasks.find((t) => t.id === id)).filter(Boolean);
    const done = list.filter((t) => t.status === 'terminee').length;
    return { total: list.length, done, pct: list.length ? Math.round((done / list.length) * 100) : 0, doneToday: doneToday.length };
  };

  // Bilan d'une semaine (lundi → dimanche).
  R.week = (state, monday, who) => {
    const days = Array.from({ length: 7 }, (_, i) => U.addDays(monday, i));
    const sunday = days[6];
    const inWeek = (d) => d && d >= monday && d <= sunday;
    const done = state.tasks.filter((t) => QG.store.isFor(t, who) && t.status === 'terminee' && inWeek(parisDate(t.doneAt)));
    const domains = state.settings.domains || [];
    const byDomain = {};
    done.forEach((t) => { const k = t.domainId || '_'; byDomain[k] = (byDomain[k] || 0) + 1; });
    const domainRows = Object.entries(byDomain).map(([id, n]) => {
      const d = domains.find((x) => x.id === id);
      return { id, name: d ? d.name : 'Sans domaine', color: d ? d.color : '#C2A8D4', n };
    }).sort((a, b) => b.n - a.n);
    const moods = ((state.wellbeing || {}).moods || {})[who] || {};
    const perDay = days.map((d) => ({ date: d, done: done.filter((t) => parisDate(t.doneAt) === d).length, mood: (moods[d] || {}).score || null }));

    // Freya : rendez-vous notés « faits » et encaissements de la semaine (domaines pro).
    const proIds = new Set(domains.filter((d) => d.pro).map((d) => d.id));
    const logs = Object.values(state.eventLog || {}).filter((e) => proIds.has(e.domainId) && inWeek(e.date));
    const cashed = logs.filter((e) => QG.business ? QG.business.isCashed(e) : +e.amount > 0);
    const extras = Object.values((state.business || {}).extra || {}).flatMap((m) => Object.values(m).flat()).filter((x) => x && inWeek(String(x.date).slice(0, 10)));
    const revenue = Math.round((cashed.reduce((n, e) => n + (+e.amount || 0), 0) + extras.reduce((n, x) => n + (+x.amount || 0), 0)) * 100) / 100;

    // Réseaux
    const posts = state.posts || [];
    const published = posts.filter((p) => p.date && inWeek(p.date) && p.date <= U.today());
    const validated = posts.filter((p) => p.validated && inWeek(parisDate(p.validatedAt)));

    // Poids : moyenne de la semaine et différence avec la semaine précédente (si les deux existent).
    const w = ((state.wellbeing || {}).weights || {})[who] || {};
    const avg = (from, to) => { const v = Object.entries(w).filter(([d]) => d >= from && d <= to).map(([, x]) => +x.kg).filter((x) => x > 0); return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null; };
    const wAvg = avg(monday, sunday); const wPrev = avg(U.addDays(monday, -7), U.addDays(monday, -1));

    // Les belles victoires : ce qui comptait (priorité haute, étoile, étape d'un objectif), hors routines.
    const wins = done.filter((t) => !isRoutine(t) && (t.priority === 'haute' || t.starDate || t.projectId))
      .sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')).slice(0, 6);

    return {
      monday, sunday, days: perDay, doneCount: done.length,
      routinesDone: done.filter(isRoutine).length, domainRows, wins,
      rdvDone: logs.length, revenue, published: published.length, validated: validated.length,
      weightAvg: wAvg, weightDiff: wAvg != null && wPrev != null ? Math.round((wAvg - wPrev) * 10) / 10 : null,
      moodsNoted: perDay.filter((d) => d.mood).length
    };
  };

  // Une phrase d'en-tête, factuelle.
  R.headline = (wk, isPast) => {
    if (!wk.doneCount && !wk.rdvDone) return isPast ? 'Une semaine calme.' : 'La semaine commence.';
    const parts = [`${U.plural(wk.doneCount, 'chose bouclée', 'choses bouclées')}`];
    if (wk.revenue > 0) parts.push(`${U.fmtEuro(wk.revenue)} encaissés`);
    return `${U.cap(parts.join(', '))}.`;
  };

  QG.review = R;
})(window.QG);
