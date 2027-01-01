/* Mon QG — cours de batterie du conjoint : séances du mois lues dans l'agenda, sur le modèle du cheval, mais partagé avec lui.
   Une séance = un rendez-vous dont le titre commence par « Batterie ». Une absence = une date retirée de la série (exceptions).
   state.drums (commun) = { price, paid: { 'AAAA-MM': true }, made: déjà mis dans l'agenda une fois, at } */
(function (QG) {
  'use strict';
  const U = QG.U, R = QG.recur;
  const B = { WHO: 'conjoint' };
  B.empty = () => ({ price: 20, paid: {}, made: false, at: 0 });
  B.get = (st) => Object.assign(B.empty(), st.drums);
  B.merge = (a, b) => (((b || {}).at || 0) >= ((a || {}).at || 0) ? b || a : a) || B.empty();
  B.is = (e) => !!e && !e.salon && /^((une |ma |sa )?(s[ée]ance|cours|le[çc]on)s? (de |d.)?)?batterie\b(?!.*(voiture|auto|moto|v[ée]lo|t[ée]l[ée]phone|portable|ordi|alarme|perceuse|visseuse))/i.test(String(e.title || '').trim());
  B.events = (st) => (st.events || []).filter((e) => B.is(e) && !e.demo);
  B.tasks = (st) => (st.tasks || []).filter((t) => B.is(t) && !t.demo && t.plannedDate && !(t.recurrence && t.recurrence.freq));   // notée comme une tâche dans le planner
  B.month = (st, month) => {
    const c = B.get(st); const price = Math.max(0, +c.price || 0); const today = U.today(), now = U.nowMin(); const list = [];
    const [y, m] = month.split('-').map(Number); const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); const evs = B.events(st);
    for (let i = 1; i <= last; i++) {
      const d = `${month}-${String(i).padStart(2, '0')}`;
      evs.forEach((e) => {
        if (!(e.recurrence && e.recurrence.freq ? R.occursOn(e.recurrence, e.date, d) : e.date === d)) return;
        const off = (e.exceptions || []).includes(d);
        list.push({ id: e.id, date: d, start: e.start || '', off, series: !!(e.recurrence && e.recurrence.freq), past: d < today || (d === today && (!e.start || U.toMin(e.start) <= now)) });
      });
    }
    B.tasks(st).filter((t) => t.plannedDate.slice(0, 7) === month).forEach((t) => list.push({ id: t.id, date: t.plannedDate, start: '', off: false, series: false, task: true, past: t.plannedDate <= today }));
    // Une seule séance par jour : la série d'abord, puis un rendez-vous, puis une tâche.
    const rank = (x) => (x.off ? 3 : x.series ? 0 : x.task ? 2 : 1); const seen = new Map(); list.forEach((x) => { const y = seen.get(x.date); if (!y || rank(x) < rank(y)) seen.set(x.date, x); });
    list.splice(0, list.length, ...Array.from(seen.values()).sort((p, q) => p.date.localeCompare(q.date)));
    const count = list.filter((x) => !x.off && x.past).length, planned = list.filter((x) => !x.off && !x.past).length;
    return { month, price, list, count, planned, total: count * price, plannedTotal: planned * price, paid: !!c.paid[month] };
  };
  B.set = (st, patch) => { st.drums = Object.assign(B.get(st), patch, { at: Date.now() }); };
  B.toggle = (st, id, d) => { const e = (st.events || []).find((x) => x.id === id); if (!e) return null; const l = e.exceptions || []; const off = !l.includes(d); e.exceptions = off ? l.concat(d) : l.filter((x) => x !== d); return off; };
  B.create = (st) => {
    const today = U.today(); const d = U.addDays(today, (8 - U.weekday(today)) % 7);
    st.events.push(QG.store.normEvent({ id: 'batterie', title: 'Batterie', date: d, start: '17:30', end: '18:30', who: [B.WHO], domainId: 'famille', recurrence: { freq: 'weekly', interval: 1, weekdays: [1], until: null } }));
    B.set(st, { made: true });
  };
  B.series = (st) => B.events(st).filter((e) => e.recurrence && e.recurrence.freq);
  // Pas de séance pendant les vacances de cette zone ('' = séances maintenues).
  B.setHol = (st, zone) => { B.series(st).forEach((e) => { e.recurrence = R.setHol(Object.assign({}, e.recurrence), zone, U.today()); }); B.set(st, { hol: true }); };
  // Ajoute une séance à une date donnée (ou la remet si elle avait été retirée). Faux si elle y est déjà.
  B.addOne = (st, d, start) => {
    const x = B.month(st, d.slice(0, 7)).list.find((y) => y.date === d); if (x && !x.off) return false;
    if (x) { B.toggle(st, x.id, d); return true; }
    const s = U.isHHMM(start) ? start : '17:30'; const end = U.toHHMM(Math.min(23 * 60 + 55, U.toMin(s) + 60));
    st.events.push(QG.store.normEvent({ id: U.uid('bat'), title: 'Batterie', date: d, start: s, end, who: [B.WHO], domainId: 'famille' })); return true;
  };
  // Mise en place une seule fois, depuis le compte de la personne principale et après réception de l'espace commun.
  B.ensure = () => {
    const S = QG.store, Y = QG.sync; if (!Y || !Y.inFoyer() || Y.myRole() !== 'moi' || S.readOnly) return;
    const z = S.state.settings.schoolZone;   // zone déjà choisie : appliquée une fois, ensuite c'est le réglage de la carte qui compte
    if (B.get(S.state).made) { if (!B.get(S.state).hol && z && B.series(S.state).length) { if (B.series(S.state).some((e) => e.recurrence.hol)) B.set(S.state, { hol: true }); else B.setHol(S.state, z); S.commit(); } return; }
    if (B.events(S.state).some((e) => e.recurrence && e.recurrence.freq)) B.set(S.state, { made: true }); else B.create(S.state);
    if (z && !B.series(S.state).some((e) => e.recurrence.hol)) B.setHol(S.state, z);
    S.commit();
  };
  QG.drums = B;
})(window.QG);
