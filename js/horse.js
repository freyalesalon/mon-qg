/* Mon QG — séances d'équitation : synthèse du mois à partir de l'agenda (aucune double saisie).
   Une séance = un rendez-vous de l'agenda dont le titre contient un des mots-clés (cheval, équitation…),
   comptée une fois par cavalière cochée dans « Qui est concerné ». Une séance supprimée de l'agenda
   (« cette date seulement ») n'est plus comptée. */
(function (QG) {
  'use strict';
  const U = QG.U, R = QG.recur;
  const H = {};
  const conf = (state) => state.settings.horse || { price: 13, riders: [], keywords: 'cheval', paid: {} };
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  H.isHorse = (state, e) => {
    const words = conf(state).keywords.split(',').map((w) => norm(w.trim())).filter(Boolean);
    const t = norm(e.title);
    return !e.salon && words.some((w) => t.includes(w));
  };
  // month = 'AAAA-MM'
  H.month = (state, month) => {
    const c = conf(state); const price = Math.max(0, +c.price || 0);
    const people = state.settings.people;
    const riders = (c.riders || []).map((id) => people.find((p) => p.id === id)).filter(Boolean)
      .map((p) => ({ id: p.id, name: p.name, dates: [] }));
    const [y, m] = month.split('-').map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    for (let d = 1; d <= last; d++) {
      const date = `${month}-${String(d).padStart(2, '0')}`;
      R.eventsOn(state, date).filter((e) => H.isHorse(state, e)).forEach((e) => {
        // Le prénom dans le titre (« Cheval Léo ») l'emporte ; sinon on suit « Qui est concerné ».
        const t = norm(e.title); const named = riders.filter((r) => new RegExp('\\b' + norm(r.name) + '\\b').test(t));
        (named.length ? named : riders.filter((r) => (e.who || []).includes(r.id))).forEach((r) => r.dates.push({ date, start: e.start || '', id: e.id }));
      });
    }
    riders.forEach((r) => { r.count = r.dates.length; r.total = r.count * price; });
    const count = riders.reduce((a, r) => a + r.count, 0);
    return { month, price, riders, count, total: count * price, paid: !!(c.paid || {})[month] };
  };
  QG.horse = H;
})(window.QG);
