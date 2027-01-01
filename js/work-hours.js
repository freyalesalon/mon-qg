/* Mon QG — horaires de travail partagés avec la famille, sans aucun détail.
   state.workHours[personne] = { at, read, src, until, off, days: { 'AAAA-MM-JJ': ['09:00', '18:00'] | ['', ''] (journée entière) } }
   Seule la plage du jour (premier début → dernière fin) est enregistrée : ni cliente, ni prestation, ni nombre de rendez-vous,
   ni créneau bloqué. C'est tout ce qui part dans l'espace famille ; les rendez-vous eux-mêmes restent privés. */
(function (QG) {
  'use strict';
  const U = QG.U;
  const W = { DAYS: 90 };
  const MAIN = 'moi';   // le flux du salon appartient à la personne principale
  W.ranges = (state, who, from, n) => {
    const S = QG.store; const days = {};
    const isPro = (id) => !!id && (/^freya/.test(id) || (state.settings.domains || []).some((d) => d.id === id && d.pro));
    for (let i = 0; i < (n || W.DAYS); i++) {
      const d = U.addDays(from, i);
      const evs = QG.recur.eventsOn(state, d, who).filter((e) => !e.blocked && !e.works && (e.salon || isPro(e.domainId)));
      const timed = evs.filter((e) => !e.allDay && e.start && e.end);
      if (evs.some((e) => e.allDay && !e.salon && !/cong[eé]|vacances|ferm|repos/i.test(e.title || ''))) days[d] = ['', ''];
      else if (timed.length) days[d] = [timed.reduce((m, e) => (e.start < m ? e.start : m), '99:99'), timed.reduce((m, e) => (e.end > m ? e.end : m), '00:00')];
    }
    return days;
  };
  // Fiche à enregistrer, ou null s'il n'y a rien de nouveau (ou si un autre appareil a lu l'agenda plus récemment).
  W.build = (state, who, feed, now) => {
    const cur = (state.workHours || {})[who] || null; const off = state.settings.shareHours === false;
    if (off) return cur && !cur.off ? { at: now, off: true, days: {} } : null;
    const read = who === MAIN && feed ? feed.at : null;
    if (cur && !cur.off && cur.src === 'agenda en ligne' && (!read || read < cur.read)) return null;
    const today = U.today(); const days = W.ranges(state, who, today);
    if (!read && !Object.keys(days).length && !cur) return null;
    const keep = cur && !cur.off ? Object.fromEntries(Object.entries(cur.days).filter(([d]) => d >= today)) : null;
    const same = keep && JSON.stringify(keep) === JSON.stringify(days) && now - cur.at < 6 * 3600000;
    return same ? null : { at: now, read: read || new Date(now).toISOString(), src: read ? 'agenda en ligne' : 'agenda', until: U.addDays(today, W.DAYS - 1), days };
  };
  W.merge = (a, b) => { const out = {}; Array.from(new Set(Object.keys(a || {}).concat(Object.keys(b || {})))).sort().forEach((k) => { const x = (a || {})[k], y = (b || {})[k]; out[k] = !x ? y : !y ? x : (y.at || 0) > (x.at || 0) ? y : x; }); return out; };
  // Recalcule et enregistre (seulement dans un espace famille, et seulement pour la personne du compte).
  W.update = () => {
    const S = QG.store; const Y = QG.sync; if (!S.state || S.readOnly || !Y || !Y.inFoyer() || !Y.status.user) return;
    const who = Y.myRole(); const F = QG.salonFeed;
    const x = W.build(S.state, who, F && F.cache(), Date.now()); if (!x) return;
    S.state.workHours = Object.assign({}, S.state.workHours, { [who]: x });
    S.commit({ silent: true }); Y.pushNow();   // sans réafficher la page : on est peut-être en train d'écrire
  };
  const h = (t) => { const [a, b] = t.split(':'); return `${+a} h${b === '00' ? '' : ' ' + b}`; };
  // Ce que voit « viewer » pour un jour donné : une ligne par autre personne qui partage ses horaires.
  W.on = (state, d, viewer) => Object.keys(state.workHours || {}).filter((k) => k !== viewer && !state.workHours[k].off).map((k) => {
    const x = state.workHours[k]; if (d < U.today() && !x.days[d]) return null; if (d > x.until) return null;
    const r = x.days[d]; const name = QG.store.personName(k);
    return { who: k, name, range: r || null, read: x.read, text: !r ? 'rien de prévu pour l’instant' : r[0] ? `travaille de ${h(r[0])} à ${h(r[1])}` : 'travaille toute la journée', short: !r ? '' : r[0] ? `${h(r[0])} – ${h(r[1])}` : 'journée' };
  }).filter(Boolean);
  W.line = (d, viewer, compact) => {
    const esc = U.esc; const l = W.on(QG.store.state, d, viewer || QG.store.state.settings.currentPerson).filter((x) => !compact || x.range);
    return l.map((x) => `<span class="wh ${x.range ? '' : 'is-none'}" title="${esc(x.name)} ${esc(x.text)} (agenda lu le ${esc(U.fmtDateTime(x.read))})">${QG.ui.icon('briefcase')}<span>${esc(x.name)} ${esc(compact ? x.short : x.text)}</span></span>`).join('');
  };
  QG.workHours = W;
})(window.QG);
