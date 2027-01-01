/* Mon QG — travaux : chantiers (des objectifs du domaine Maison enrichis : pièce, budget, matériel)
   et sessions du week-end (générées à partir d'un rythme, avec des week-ends libres préservés).
   Logique pure, testée dans tests/unit.js. */
(function (QG) {
  'use strict';
  const U = QG.U;
  const W = {};
  const REF_MONDAY = '2026-01-05'; // lundi de référence pour « un week-end sur deux »

  W.defaults = () => ({ enabled: false, interval: 1, days: [6], start: '09:00', end: '12:00', who: ['conjoint'], anchor: REF_MONDAY, free: [] });
  W.conf = (state) => Object.assign(W.defaults(), state.settings.travaux || {});
  W.ROOMS = ['Salle de bain', 'Cuisine', 'Salon', 'Chambre parentale', 'Chambre enfant 1', 'Chambre enfant 2', 'Entrée', 'Couloir', 'Toilettes', 'Buanderie', 'Garage', 'Extérieur', 'Toute la maison'];

  const mondayOf = (d) => U.addDays(d, -((U.weekday(d) + 6) % 7));
  // Clé d'un week-end : la date du samedi.
  W.weekendKey = (d) => { const wd = U.weekday(d); return wd === 0 ? U.addDays(d, -1) : wd === 6 ? d : U.addDays(d, 6 - wd); };
  W.weekOn = (c, d) => {
    const weeks = Math.round((Date.parse(mondayOf(W.weekendKey(d))) - Date.parse(mondayOf(c.anchor || REF_MONDAY))) / (7 * 864e5));
    return ((weeks % c.interval) + c.interval) % c.interval === 0;
  };
  W.isSessionDay = (state, d) => {
    const c = W.conf(state);
    if (!c.enabled || !(c.days || []).includes(U.weekday(d))) return false;
    if ((c.free || []).includes(W.weekendKey(d))) return false;
    return W.weekOn(c, d);
  };
  // Les n prochaines sessions à partir de « from » (inclus).
  W.sessions = (state, from, n = 8, maxDays = 200) => {
    const out = [];
    for (let i = 0; i < maxDays && out.length < n; i++) { const d = U.addDays(from, i); if (W.isSessionDay(state, d)) out.push(d); }
    return out;
  };
  // Les prochains week-ends prévus (libres ou non), pour régler les week-ends libres.
  W.weekends = (state, from, n = 8) => {
    const c = W.conf(state); const out = []; let sat = W.weekendKey(from);
    for (let i = 0; i < n; i++, sat = U.addDays(sat, 7)) {
      const planned = c.enabled && W.weekOn(c, sat) && (c.days || []).length > 0;
      out.push({ sat, planned, free: (c.free || []).includes(sat) });
    }
    return out;
  };

  W.chantiers = (state) => state.projects.filter((p) => p.chantier);
  W.normChantier = (ch) => Object.assign({ room: '', budgetEst: null, otherSpent: 0, materials: [], notes: '' }, ch || {});
  W.matTotal = (m) => (+m.price || 0) * (+m.qty || 1);
  W.budget = (p) => {
    const ch = W.normChantier(p.chantier);
    const matAll = ch.materials.reduce((a, m) => a + W.matTotal(m), 0);
    const bought = ch.materials.filter((m) => m.bought).reduce((a, m) => a + W.matTotal(m), 0);
    const spent = bought + (+ch.otherSpent || 0);
    return { est: ch.budgetEst != null && ch.budgetEst !== '' ? +ch.budgetEst : null, matAll, bought, spent };
  };
  // Étapes (tâches) prévues un jour donné, tous chantiers confondus.
  W.stepsOn = (state, d) => state.tasks.filter((t) => t.plannedDate === d && t.status !== 'terminee' && t.projectId && W.chantiers(state).some((p) => p.id === t.projectId));
  // Chantiers concernés par une session : ceux qui ont une étape prévue ce jour-là.
  W.chantiersOn = (state, d) => { const ids = new Set(W.stepsOn(state, d).map((t) => t.projectId)); return W.chantiers(state).filter((p) => ids.has(p.id)); };
  // Matériel à acheter avant une session : celui des chantiers prévus ce jour-là, pas encore acheté.
  W.toBuy = (state, d) => {
    const out = [];
    W.chantiersOn(state, d).forEach((p) => W.normChantier(p.chantier).materials.filter((m) => !m.bought).forEach((m) => out.push({ p, m })));
    return out;
  };
  // Rendez-vous « virtuels » de session pour l'agenda et le programme du jour.
  W.sessionEvent = (state, d) => {
    const c = W.conf(state); const ch = W.chantiersOn(state, d);
    return { id: 'works:' + d, works: true, date: d, occurrenceDate: d, allDay: false, start: c.start, end: c.end, who: (c.who || []).slice(),
      domainId: 'maison', title: 'Session travaux' + (ch.length ? ' · ' + ch.map((p) => p.name).join(', ') : ''), recurrence: null, exceptions: [] };
  };
  QG.works = W;
})(window.QG);
