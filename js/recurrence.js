/* Mon QG — récurrences (rendez-vous et tâches répétitives).
   Règle : { freq: 'daily'|'weekly'|'monthly'|'yearly', interval: 1, weekdays: [1,3], until: 'AAAA-MM-JJ'|null } */
(function (QG) {
  'use strict';
  const U = QG.U;
  const R = {};

  R.LABELS = { daily: 'Tous les jours', weekly: 'Toutes les semaines', monthly: 'Tous les mois', yearly: 'Tous les ans' };

  // « Pas pendant les vacances scolaires » : rule.hol = { zone, from }. Rien ne change avant « from » (jour où la case a été cochée).
  R.inHol = (rule, date) => !!(rule.hol && rule.hol.zone && date >= (rule.hol.from || '') && QG.schoolHol && QG.schoolHol.on(date, rule.hol.zone));
  // Pose, change ou retire cette règle ; la date de départ d'origine est conservée.
  R.setHol = (rule, zone, from) => { if (zone) rule.hol = { zone, from: (rule.hol && rule.hol.from) || from }; else delete rule.hol; return rule; };

  // La règle s'applique-t-elle à la date « date », sachant que la série démarre le « start » ?
  R.occursOn = (rule, start, date) => {
    if (!rule || !rule.freq) return date === start;
    if (date < start) return false;
    if (rule.until && date > rule.until) return false;
    if (R.inHol(rule, date)) return false;
    const interval = Math.max(1, parseInt(rule.interval, 10) || 1);
    switch (rule.freq) {
      case 'daily':
        return U.diffDays(start, date) % interval === 0;
      case 'weekly': {
        const days = rule.weekdays && rule.weekdays.length ? rule.weekdays : [U.weekday(start)];
        if (!days.includes(U.weekday(date))) return false;
        const weeks = Math.floor(U.diffDays(U.startOfWeek(start), U.startOfWeek(date)) / 7);
        return weeks % interval === 0;
      }
      case 'monthly': {
        const sd = +start.slice(8), dd = +date.slice(8);
        const last = U.daysInMonth(date);
        const okDay = dd === sd || (sd > last && dd === last); // le 31 → dernier jour du mois
        if (!okDay) return false;
        const months = (+date.slice(0, 4) - +start.slice(0, 4)) * 12 + (+date.slice(5, 7) - +start.slice(5, 7));
        return months % interval === 0;
      }
      case 'yearly':
        return date.slice(5) === start.slice(5) && (+date.slice(0, 4) - +start.slice(0, 4)) % interval === 0;
      default:
        return false;
    }
  };

  // Première occurrence strictement après « after ».
  R.next = (rule, start, after) => {
    let d = U.addDays(after < start ? U.addDays(start, -1) : after, 1);
    for (let i = 0; i < 800; i++) {
      if (rule.until && d > rule.until) return null;
      if (R.occursOn(rule, start, d)) return d;
      d = U.addDays(d, 1);
    }
    return null;
  };

  R.describe = (rule) => {
    if (!rule || !rule.freq) return '';
    const n = Math.max(1, parseInt(rule.interval, 10) || 1);
    let txt;
    if (rule.freq === 'weekly') {
      const days = (rule.weekdays || []).slice().sort((a, b) => U.WEEK_ORDER.indexOf(a) - U.WEEK_ORDER.indexOf(b)).map((d) => U.WEEKDAYS[d]);
      txt = (n > 1 ? `Toutes les ${n} semaines` : 'Chaque semaine') + (days.length ? ` le ${days.join(', ')}` : '');
    } else if (rule.freq === 'daily') txt = n > 1 ? `Tous les ${n} jours` : 'Tous les jours';
    else if (rule.freq === 'monthly') txt = n > 1 ? `Tous les ${n} mois` : 'Tous les mois';
    else txt = 'Tous les ans';
    if (rule.until) txt += ` jusqu'au ${U.fmtDMY(rule.until)}`;
    if (rule.hol && rule.hol.zone) txt += ', hors vacances scolaires';
    return txt;
  };

  // Liste des rendez-vous (occurrences) d'une date donnée, éventuellement filtrés par personne.
  R.eventsOn = (state, date, personId) => {
    const out = [];
    for (const ev of state.events) {
      if (personId && ev.who && ev.who.length && !ev.who.includes(personId)) continue;
      if (ev.exceptions && ev.exceptions.includes(date)) continue;
      if (ev.recurrence && ev.recurrence.freq ? R.occursOn(ev.recurrence, ev.date, date) : ev.date === date) {
        out.push(Object.assign({}, ev, { occurrenceDate: date }));
      }
    }
    // Rendez-vous de l'agenda en ligne du salon (lecture seule), pour la personne principale.
    const F = QG.salonFeed;
    const main = state.settings && state.settings.people && state.settings.people[0] ? state.settings.people[0].id : 'moi';
    if (F && (!personId || personId === main)) {
      const pro = ((state.settings && state.settings.domains) || []).find((d) => d.pro) || {};
      F.between(date, date).forEach((x) => {
        const multi = x.start !== x.end;
        const allDay = x.startMin == null || multi || x.blocked;
        const hm = (m) => QG.U.toHHMM(m);
        out.push({
          id: 'salon:' + x.uid, salon: true, blocked: !!x.blocked, date, occurrenceDate: date, who: [main], domainId: pro.id || null,
          title: x.blocked ? `⛔ ${x.service ? x.service.charAt(0).toUpperCase() + x.service.slice(1) : 'Créneau bloqué'}` : (x.client || 'Cliente'),
          client: x.client, service: x.service,
          allDay, start: allDay ? '' : hm(x.startMin), end: allDay ? '' : hm(x.endMin != null ? x.endMin : x.startMin + 60)
        });
      });
    }
    // Sessions de travaux du week-end (générées, non stockées).
    if (QG.works && QG.works.isSessionDay(state, date)) {
      const se = QG.works.sessionEvent(state, date);
      if (!personId || se.who.includes(personId)) out.push(se);
    }
    return out.sort((a, b) => (a.allDay ? -1 : 0) - (b.allDay ? -1 : 0) || (a.start || '').localeCompare(b.start || ''));
  };

  // Conflits horaires entre rendez-vous d'une même journée.
  R.conflicts = (events) => {
    const timed = events.filter((e) => !e.allDay && e.start && e.end);
    const pairs = [];
    for (let i = 0; i < timed.length; i++) {
      for (let j = i + 1; j < timed.length; j++) {
        const a = timed[i], b = timed[j];
        if ((a.who || []).length && (b.who || []).length && !a.who.some((w) => b.who.includes(w))) continue;   // deux personnes différentes : pas un conflit
        if (U.toMin(a.start) < U.toMin(b.end) && U.toMin(b.start) < U.toMin(a.end)) pairs.push([a, b]);
      }
    }
    return pairs;
  };

  QG.recur = R;
})(window.QG);
