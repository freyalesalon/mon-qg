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
  B.is = (e) => !!e && !e.salon && /^(cours de )?batterie\b/i.test(String(e.title || '').trim());
  B.events = (st) => (st.events || []).filter((e) => B.is(e) && !e.demo && (e.who || []).includes(B.WHO));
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
  // Mise en place une seule fois, depuis le compte de la personne principale et après réception de l'espace commun.
  B.ensure = () => {
    const S = QG.store, Y = QG.sync; if (!Y || !Y.inFoyer() || Y.myRole() !== 'moi' || S.readOnly || B.get(S.state).made) return;
    if (B.events(S.state).length) B.set(S.state, { made: true }); else B.create(S.state);
    S.commit();
  };
  QG.drums = B;
})(window.QG);
