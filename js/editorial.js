/* Mon QG — calendrier éditorial (logique, sans affichage ; testée dans tests/unit.js).
   Rythme : lundi humour/personnalité, mercredi expertise/formation, vendredi ou samedi salon.
   3 semaines glissantes : semaines 1 et 2 finalisées et validées, semaine 3 en préparation.
   Validation au plus tard à J-7, contrôle chaque jeudi. Rien n'est validé ni publié automatiquement. */
(function (QG) {
  'use strict';
  const U = QG.U;
  const E = {};
  const cfg = (st) => st.settings.editorial;

  // Créneau du rythme correspondant à une date (ou null si ce jour n'est pas dans le rythme).
  E.slotIndexOf = (st, date) => cfg(st).rhythm.findIndex((r) => r.wd === U.weekday(date) || r.alt === U.weekday(date));
  E.themeOf = (st, date) => { const i = E.slotIndexOf(st, date); return i > -1 ? cfg(st).rhythm[i].theme : ''; };

  // Les 3 semaines glissantes à partir de la semaine en cours (lundi → dimanche).
  E.weeks = (st, today) => {
    const roles = ['à finaliser et valider', 'à finaliser et valider', 'en préparation'];
    return [0, 1, 2].map((i) => {
      const monday = U.addDays(U.startOfWeek(today), 7 * i);
      const sunday = U.addDays(monday, 6);
      const posts = st.posts.filter((p) => p.date && p.date >= monday && p.date <= sunday).sort((a, b) => a.date.localeCompare(b.date));
      const used = new Set();
      const slots = cfg(st).rhythm.map((r, k) => {
        const base = U.addDays(monday, (r.wd + 6) % 7);
        const days = [r.wd].concat(r.alt != null ? [r.alt] : []);
        const post = posts.find((p) => !used.has(p.id) && days.includes(U.weekday(p.date)));
        if (post) used.add(post.id);
        return { index: k, theme: r.theme, date: post ? post.date : base, days, post: post || null };
      });
      // Publication décalée (ex. le post du mercredi publié le jeudi) : elle reste dans son créneau grâce à son thème.
      slots.forEach((sl) => { if (sl.post) return;
        const cand = posts.filter((p) => !used.has(p.id) && p.theme && U.norm(p.theme) === U.norm(sl.theme))
          .sort((a, b) => Math.abs(U.diffDays(a.date, sl.date)) - Math.abs(U.diffDays(b.date, sl.date)))[0];
        if (cand) { used.add(cand.id); sl.post = cand; sl.date = cand.date; sl.moved = true; } });
      const extra = posts.filter((p) => !used.has(p.id));
      return { index: i, n: i + 1, monday, sunday, role: roles[i], slots, extra, posts,
        carrousels: posts.filter((p) => p.format === 'carrousel').length };
    });
  };

  // Jours restants avant la publication, et date limite de validation (J-7).
  E.deadline = (st, post) => U.addDays(post.date, -cfg(st).validateDaysBefore);

  // Contrôle (à faire chaque jeudi, visible tous les jours). Renvoie une liste d'alertes, la plus urgente d'abord.
  E.check = (st, today) => {
    const out = [];
    const weeks = E.weeks(st, today);
    const lim = U.addDays(today, cfg(st).validateDaysBefore);
    weeks.forEach((w) => {
      w.slots.forEach((s) => {
        if (s.date < today || (s.post && s.post.posted)) return;
        const label = `${U.cap(U.fmtShort(s.date))} (${s.theme.toLowerCase()})`;
        if (!s.post) {
          out.push({ level: w.n <= 2 ? 'warn' : 'info', date: s.date, text: w.n <= 2 ? `Créneau vide : ${label}` : `À préparer : ${label}` });
        } else if (!s.post.validated && w.n <= 2) {
          const late = s.post.date <= lim;
          out.push({ level: late ? 'late' : 'warn', date: s.post.date, postId: s.post.id,
            text: `${late ? 'À valider en urgence' : 'À valider'} : « ${s.post.subject || 'sans sujet'} » (${U.fmtShort(s.post.date)})${late ? ` — la limite J-${cfg(st).validateDaysBefore} est passée` : ` — avant le ${U.fmtDM(E.deadline(st, s.post))}`}` });
        } else if (!s.post.subject && w.n === 3) {
          out.push({ level: 'info', date: s.post.date, postId: s.post.id, text: `Sujet à trouver : ${label}` });
        }
      });
      if (w.carrousels > 2) out.push({ level: 'warn', date: w.monday, text: `Semaine ${w.n} : ${w.carrousels} carrousels (2 maximum conseillés)` });
    });
    const rank = { late: 0, warn: 1, info: 2 };
    return out.sort((a, b) => rank[a.level] - rank[b.level] || a.date.localeCompare(b.date));
  };
  // Banque d'idées : publications sans date. Gagnantes : publications passées marquées « Ça a bien marché ».
  E.doneIdeas = (st) => st.posts.filter((p) => !p.date && p.archived).sort((a, b) => (b.archivedAt || '').localeCompare(a.archivedAt || ''));
  E.ideas = (st) => st.posts.filter((p) => !p.date && !p.archived).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  E.published = (st, today, days = 60) => st.posts.filter((p) => p.date && p.date < today && p.date >= U.addDays(today, -days)).sort((a, b) => b.date.localeCompare(a.date));
  E.winners = (st) => st.posts.filter((p) => p.winner && p.date).sort((a, b) => b.date.localeCompare(a.date));
  // Créneaux libres à venir (3 semaines), ceux du thème demandé d'abord.
  E.freeSlots = (st, today, theme) => {
    const out = [];
    E.weeks(st, today).forEach((w) => w.slots.forEach((s) => { if (!s.post && s.date >= today) out.push(Object.assign({ week: w.n }, s)); }));
    const t = U.norm(theme || '');
    return t ? out.filter((s) => U.norm(s.theme) === t).concat(out.filter((s) => U.norm(s.theme) !== t)) : out;
  };
  // Variante d'une publication gagnante : une nouvelle idée sans date, à retravailler.
  E.variantOf = (st, p) => ({
    date: null, subject: `${p.subject} (variante)`, format: p.format, theme: p.theme || E.themeOf(st, p.date),
    script: p.script, shots: (p.shots || []).slice(), editing: (p.editing || []).slice(), equipment: p.equipment,
    notes: `Variante de « ${p.subject} », publiée le ${U.fmtDMY(p.date)}, qui a bien marché. Change l’accroche ou l’angle.`,
    variantOf: p.id, prep: 'idee', validated: false
  });
  E.isCheckDay = (st, date) => U.weekday(date) === cfg(st).checkWeekday;
  E.postsOn = (st, date) => st.posts.filter((p) => p.date === date);

  // Tâches de préparation d'une publication : tournage, montage, légende + couverture.
  // Échéance = date limite de validation (J-7). Jamais planifiées un jour évité (lundi), jamais dans le passé.
  // Jour de tournage choisi par l’utilisatrice (post.shootDate) : la tâche « Filmer / Photos » tombe ce jour-là, le montage après.
  E.shootLabel = (post) => post.format === 'carrousel' ? 'Photos' : 'Filmer';
  E.prepPlan = (st, post, today) => {
    const shoot = post.shootDate && U.isISODate(post.shootDate) ? post.shootDate : null;
    if (!post.date) return shoot ? [{ kind: 'tournage', title: `${E.shootLabel(post)} : ${post.subject || 'publication'}`, size: 'moyenne', subtasks: post.shots || [], plannedDate: shoot, dueDate: null, fixed: true }] : [];
    const due = E.deadline(st, post);
    const avoid = cfg(st).avoidWeekdays || [];
    const fit = (d) => {
      let x = d < today ? today : d;
      for (let i = 0; i < 7 && avoid.includes(U.weekday(x)); i++) x = U.addDays(x, 1);
      return x;
    };
    const subj = post.subject || 'publication';
    const filmed = post.format !== 'carrousel';
    const list = [];
    if (filmed || shoot) list.push({ kind: 'tournage', title: `${shoot ? E.shootLabel(post) : 'Tourner'} : ${subj}`, offset: -5, size: 'moyenne', subtasks: post.shots || [] });
    list.push({ kind: 'montage', title: filmed ? `Monter : ${subj}` : `Créer le carrousel : ${subj}`, offset: -3, size: 'moyenne', subtasks: post.editing || [] });
    list.push({ kind: 'legende', title: `Légende et couverture : ${subj}`, offset: -1, size: 'rapide', subtasks: [] });
    return list.map((x) => {
      let planned = fit(U.addDays(due, x.offset));
      if (shoot && x.kind === 'tournage') return { kind: x.kind, title: x.title, size: x.size, subtasks: x.subtasks, plannedDate: shoot, dueDate: due < today ? today : due, fixed: true };
      if (shoot && planned <= shoot) planned = fit(U.addDays(shoot, x.kind === 'montage' ? 1 : 2));
      return { kind: x.kind, title: x.title, size: x.size, subtasks: x.subtasks, plannedDate: planned, dueDate: due < today ? today : due };
    });
  };

  // Tâche qui revient toutes les 4 semaines, créée une seule fois sur le compte principal. Supprimée ou modifiée, elle n'est pas recréée.
  E.ensureIdeasTask = () => {
    const S = QG.store, st = S.state, c = st.settings.editorial, Y = QG.sync;
    if (c.ideasTask || S.readOnly || (Y && Y.inFoyer() && Y.myRole() !== 'moi')) return;
    c.ideasTask = true;
    if (!st.tasks.some((t) => t.status !== 'terminee' && /idees? de (posts?|contenus?)/.test(U.norm(t.title)))) {
      let d = U.addDays(U.today(), 21); while (U.weekday(d) !== c.checkWeekday) d = U.addDays(d, 1);
      st.tasks.unshift(S.normTask({ id: 't-idees-posts', title: 'Renouveler mes idées de posts', domainId: 'freya-reseaux', size: 'moyenne', plannedDate: d,
        description: 'Dans Les réseaux › Banque d’idées.', recurrence: { freq: 'weekly', interval: 4, weekdays: [c.checkWeekday] },
        subtasks: ['Retirer les idées qui ne me parlent plus', 'Relancer ce qui a bien marché, sous un autre angle', 'Remonter à une dizaine d’idées d’avance'].map((title) => ({ id: U.uid('s'), title, done: false })) }));
    }
    S.commit();
  };

  QG.editorial = E;
})(window.QG);
