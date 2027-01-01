/* Mon QG — calculs du pilotage professionnel (salon) et du suivi de poids.
   Logique pure, sans affichage : testée dans tests/unit.js. */
(function (QG) {
  'use strict';
  const U = QG.U;

  // ---------- Salon : tout part des rendez-vous cochés « fait » (journal eventLog) ----------
  const B = {};
  B.monthKey = (date) => date.slice(0, 7);
  B.prevMonth = (m, n = 1) => U.addMonths(m + '-01', -n).slice(0, 7);
  // Devine le prénom de la cliente depuis le titre du rendez-vous :
  // « Cliente — Inès (nail art) » → « Inès » ; « Inès remplissage » → « Inès » ; « Inès Martin » → « Inès Martin ».
  // Cliente = le titre du rendez-vous, sans les mots « rendez-vous », « RDV », « cliente ».
  // (Deviner le prénom seul était trop fragile : « Pose complète Léa » donnait « Pose ».)
  B.guessClient = (title) => {
    let t = String(title || '').replace(/\s+/g, ' ').trim();
    // « Cliente fictive — Léa (remplissage) » : ce qui suit le tiret long ou les deux-points.
    const sep = /\s[—–]\s|\s?:\s|\s-\s/.exec(t);
    if (sep && /^(cliente?s?|rdv|rendez[\s-]vous)\b/i.test(t)) t = t.slice(sep.index + sep[0].length);
    t = t.replace(/\([^)]*\)/g, ' ')
      .replace(/(^|\s)(nouveau\s+)?(rendez[\s-]?vous|rdv|cliente?s?(\s+fictive)?)(?=\s|$)/gi, ' ')
      .replace(/^\s*(avec|pour|de)\s+/i, ' ')
      .replace(/\s+/g, ' ').replace(/^[\s—–:-]+|[\s—–:-]+$/g, '').trim();
    return t;
  };
  B.entries = (state, domainId, month, uptoDay) => Object.values(state.eventLog || {})
    .filter((e) => e.domainId === domainId && e.date && e.date.slice(0, 7) === month && (!uptoDay || +e.date.slice(8) <= uptoDay));
  // Encaissé d'un mois jusqu'à un jour donné : pour comparer un mois en cours à la même date du mois précédent.
  B.revenueUpTo = (state, domainId, month, day) => {
    const r = B.entries(state, domainId, month, day).filter(B.isCashed).reduce((n, e) => n + (+e.amount || 0), 0);
    const x = ((((state.business || {}).extra || {})[domainId] || {})[month] || []).filter((e) => +String(e.date).slice(8) <= day).reduce((n, e) => n + (+e.amount || 0), 0);
    return Math.round((r + x) * 100) / 100;
  };
  B.isCashed = (e) => +e.amount > 0 && e.payment !== 'non_regle';

  B.month = (state, domainId, month) => {
    const biz = state.business || {};
    const list = B.entries(state, domainId, month);
    const cashed = list.filter(B.isCashed);
    const rdvRevenue = cashed.reduce((n, e) => n + (+e.amount || 0), 0);
    const extras = ((biz.extra || {})[domainId] || {})[month] || [];
    const extraRevenue = extras.reduce((n, x) => n + (+x.amount || 0), 0);
    const revenue = Math.round((rdvRevenue + extraRevenue) * 100) / 100;
    const target = +((biz.revenueTarget || {})[domainId]) || 0;
    const rate = +((biz.socialRate || {})[domainId]) || 0;
    const clients = new Set(cashed.map((e) => U.norm(e.client || B.guessClient(e.title))).filter(Boolean));
    return {
      month, revenue, rdvRevenue, extraRevenue, extras,
      paidCount: cashed.length,
      doneCount: list.length,
      unpaid: list.filter((e) => e.payment === 'non_regle').sort((a, b) => a.date.localeCompare(b.date)),
      missingAmount: list.filter((e) => !(+e.amount > 0) && e.payment !== 'non_regle').length,
      avgBasket: cashed.length ? Math.round((rdvRevenue / cashed.length) * 100) / 100 : null,
      clientsMonth: clients.size,
      target, progress: target ? Math.round((revenue / target) * 100) : null,
      rate, provision: rate ? Math.round(revenue * rate) / 100 : null,
      byPayment: cashed.reduce((o, e) => {
        const lines = e.payments && e.payments.length ? e.payments : [{ mode: e.payment || 'autre', amount: +e.amount || 0 }];
        lines.forEach((l) => { o[l.mode || 'autre'] = (o[l.mode || 'autre'] || 0) + (+l.amount || 0); });
        return o;
      }, {})
    };
  };
  // Clientes actives : clientes différentes venues (rendez-vous encaissé) sur les 3 derniers mois, mois en cours compris.
  B.activeClients = (state, domainId, month) => {
    const months = [0, 1, 2].map((i) => B.prevMonth(month, i));
    const set = new Set();
    months.forEach((m) => B.entries(state, domainId, m).filter(B.isCashed).forEach((e) => { const c = U.norm(e.client || B.guessClient(e.title)); if (c) set.add(c); }));
    return set.size;
  };
  B.history = (state, domainId, month, n = 6) => Array.from({ length: n }, (_, i) => B.month(state, domainId, B.prevMonth(month, n - 1 - i)));
  QG.business = B;

  // ---------- Poids : moyenne glissante sur 7 jours (lisse les variations d'eau d'un jour à l'autre) ----------
  const W = {};
  W.sorted = (map) => Object.entries(map || {}).map(([date, v]) => ({ date, kg: +v.kg, demo: !!v.demo })).filter((x) => x.kg > 0).sort((a, b) => a.date.localeCompare(b.date));
  W.avgAt = (list, date) => {
    const from = U.addDays(date, -6);
    const win = list.filter((x) => x.date >= from && x.date <= date);
    return win.length ? Math.round((win.reduce((n, x) => n + x.kg, 0) / win.length) * 10) / 10 : null;
  };
  W.stats = (map, goal) => {
    const list = W.sorted(map);
    if (!list.length) return { list, last: null, avg7: null, goal: +goal || null };
    const last = list[list.length - 1];
    const avg7 = W.avgAt(list, last.date);
    const prevAvg = W.avgAt(list, U.addDays(last.date, -7));
    return {
      list, last, avg7, goal: +goal || null,
      trend: prevAvg != null && avg7 != null ? Math.round((avg7 - prevAvg) * 10) / 10 : null,
      toGoal: goal && avg7 != null ? Math.round((avg7 - goal) * 10) / 10 : null,
      series: list.map((x) => ({ date: x.date, kg: x.kg, avg: W.avgAt(list, x.date) }))
    };
  };
  W.parseKg = (v) => {
    const n = Number(String(v || '').replace(/\s|kg/gi, '').replace(',', '.'));
    return isFinite(n) && n >= 25 && n <= 300 ? Math.round(n * 10) / 10 : null;
  };
  QG.weight = W;
})(window.QG);
