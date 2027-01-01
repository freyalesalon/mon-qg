/* Mon QG — calculs du cycle menstruel (simples, transparents, indicatifs).
   Une période = { start: 'AAAA-MM-JJ', end: 'AAAA-MM-JJ' | null }.
   Durée du cycle = nombre de jours entre deux débuts de règles consécutifs.
   L'estimation des prochaines règles = dernier début + moyenne des 6 derniers cycles.
   Ce n'est NI un avis médical NI une méthode de contraception. */
(function (QG) {
  'use strict';
  const U = QG.U;
  const C = {};
  C.DEFAULT_DURATION = 5;
  C.OPEN_MAX_DAYS = 10; // des règles « en cours » depuis plus de 10 jours sont considérées comme terminées (fin non saisie)

  C.sorted = (periods) => (periods || []).filter((p) => U.isISODate(p.start)).slice().sort((a, b) => a.start.localeCompare(b.start));

  C.stats = (periods, today) => {
    const list = C.sorted(periods);
    const res = { count: list.length, cycles: [], avgCycle: null, minCycle: null, maxCycle: null, avgDuration: null,
      current: null, dayOfPeriod: null, last: null, dayOfCycle: null, nextStart: null, daysUntil: null, late: 0, predicted: [] };
    if (!list.length) return res;
    for (let i = 1; i < list.length; i++) res.cycles.push(U.diffDays(list[i - 1].start, list[i].start));
    // Les écarts extrêmes (oubli de saisie, etc.) sont exclus de la moyenne.
    const usable = res.cycles.filter((c) => c >= 15 && c <= 60).slice(-6);
    if (usable.length) {
      res.avgCycle = Math.round(usable.reduce((a, b) => a + b, 0) / usable.length);
      res.minCycle = Math.min(...usable); res.maxCycle = Math.max(...usable);
    }
    const durations = list.filter((p) => p.end && p.end >= p.start).map((p) => U.diffDays(p.start, p.end) + 1).slice(-6);
    if (durations.length) res.avgDuration = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);

    const past = list.filter((p) => p.start <= today);
    res.last = past[past.length - 1] || null;
    if (res.last) {
      const l = res.last;
      const ongoing = l.end ? l.end >= today : U.diffDays(l.start, today) < C.OPEN_MAX_DAYS;
      if (ongoing) { res.current = l; res.dayOfPeriod = U.diffDays(l.start, today) + 1; }
      res.dayOfCycle = U.diffDays(l.start, today) + 1;
      if (res.avgCycle) {
        res.nextStart = U.addDays(l.start, res.avgCycle);
        res.daysUntil = U.diffDays(today, res.nextStart);
        if (res.daysUntil < 0 && !res.current) res.late = -res.daysUntil;
        const dur = res.avgDuration || C.DEFAULT_DURATION;
        // Jours estimés pour les 2 prochains cycles (affichage du calendrier).
        for (let k = 1; k <= 2; k++) {
          const s = U.addDays(l.start, res.avgCycle * k);
          for (let j = 0; j < dur; j++) res.predicted.push(U.addDays(s, j));
        }
      }
    }
    return res;
  };

  // Jours de règles enregistrés (pour colorer le calendrier).
  C.periodDays = (periods, today) => {
    const set = new Set();
    C.sorted(periods).forEach((p) => {
      let end = p.end;
      if (!end) {
        const since = U.diffDays(p.start, today);
        end = U.addDays(p.start, since < C.OPEN_MAX_DAYS ? Math.max(0, since) : C.DEFAULT_DURATION - 1);
      }
      if (end < p.start) end = p.start;
      for (let d = p.start, i = 0; d <= end && i < 20; d = U.addDays(d, 1), i++) set.add(d);
    });
    return set;
  };

  // ---------- Phases et recommandations ----------
  // Phase estimée d'une date à partir des règles saisies (cycle moyen, 28 j par défaut ; ovulation ≈ 14 j avant les règles suivantes).
  // Ce sont des repères pour organiser ses journées, pas une information médicale.
  C.PHASES = {
    regles: { label: 'Règles', short: 'Règles', tone: 'rose' },
    folliculaire: { label: 'Phase folliculaire', short: 'Folliculaire', tone: 'peach' },
    ovulation: { label: 'Ovulation', short: 'Ovulation', tone: 'gold' },
    luteale: { label: 'Phase lutéale', short: 'Lutéale', tone: 'plum' }
  };
  C.phaseOn = (periods, date) => {
    const list = C.sorted(periods); if (!list.length) return null;
    const st = C.stats(periods, date); const len = st.avgCycle || 28; const dur = st.avgDuration || C.DEFAULT_DURATION;
    const past = list.filter((p) => p.start <= date); if (!past.length) return null;
    let start = past[past.length - 1].start; let day = U.diffDays(start, date) + 1;
    // Au-delà d'un cycle sans nouvelle saisie : on projette sur les cycles estimés (au plus 3).
    let k = 0; while (day > len && k < 3) { start = U.addDays(start, len); day -= len; k++; }
    if (day > len) return null;
    const ovu = len - 14;
    const phase = day <= dur ? 'regles' : day < ovu - 1 ? 'folliculaire' : day <= ovu + 1 ? 'ovulation' : 'luteale';
    return Object.assign({ key: phase, day, len, estimated: k > 0, nextIn: len - day + 1 }, C.PHASES[phase]);
  };
  // Pistes d'organisation par phase (adaptées à Freya, à la maison, à l'énergie). Modifiables plus tard si besoin.
  C.TIPS = {
    regles: {
      title: 'Énergie plus basse : je m’allège sans culpabiliser',
      do: ['Je garde les tâches simples : administratif léger, rangement de fichiers, tri des idées de posts', 'Je prépare plutôt que je produis : plans de tournage, listes de courses, menus simples', 'Je décale ce qui peut l’être, je garde mes rendez-vous clientes'],
      avoid: 'Lancer un gros chantier ou une journée de tournage',
      plan: 'chargee'
    },
    folliculaire: {
      title: 'L’énergie remonte : je lance',
      do: ['Je démarre les nouveaux projets et les grosses étapes', 'Je planifie le mois, je fixe mes objectifs, j’apprends (formation, nouvelles techniques)', 'Je prépare les contenus des prochaines semaines'],
      avoid: 'Me disperser sur trop de nouveautés à la fois',
      plan: 'normale'
    },
    ovulation: {
      title: 'Je rayonne : je me montre et je vends',
      do: ['Je tourne les vidéos face caméra et les lives', 'Je fais les appels, la prospection, la promotion des formations', 'Je négocie, j’annonce une hausse de tarif, je demande ce que je veux'],
      avoid: 'Rester derrière l’écran sur de l’administratif',
      plan: 'normale'
    },
    luteale: {
      title: 'Je termine et je range',
      do: ['Je boucle ce qui est entamé, je fais la compta et les relances', 'Je fais le montage, les légendes, la programmation', 'Je range, je trie, je prépare la semaine suivante'],
      avoid: 'Me surcharger en fin de phase : je garde de la marge',
      plan: 'normale'
    }
  };

  QG.cycle = C;
})(window.QG);
