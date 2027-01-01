/* Mon QG — « Organise pour moi » : un texte libre (« demain 14h dentiste Léo, poser les étagères, commander les gels… »)
   devient des tâches et des rendez-vous, répartis sur la journée, la semaine ou le mois.
   Sans IA : on lit les jours, les heures, les durées, les prénoms et des mots-clés de domaine. Tout passe par un aperçu modifiable. */
(function (QG) {
  'use strict';
  const U = QG.U;
  const O = {};
  const DAYS = { dimanche: 0, lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6 };
  const MONTHS = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12 };
  // Mots-clés → domaine (modifiables plus tard ; on reste prudent : un domaine deviné est seulement proposé dans l'aperçu).
  O.KEYWORDS = {
    'freya-salon': ['cliente', 'clientes', 'pose', 'remplissage', 'ongle', 'ongles', 'gel', 'gels', 'salon', 'capsule', 'manucure', 'fournisseur', 'stock', 'vernis', 'nail'],
    'freya-formation': ['formation', 'stagiaire', 'stagiaires', 'session', 'support', 'certificat', 'programme', 'module'],
    'freya-reseaux': ['post', 'posts', 'reel', 'reels', 'insta', 'instagram', 'story', 'stories', 'tournage', 'filmer', 'montage', 'carrousel', 'tiktok', 'video', 'publication'],
    'maison': ['maison', 'menage', 'travaux', 'bricolage', 'peinture', 'etagere', 'etageres', 'jardin', 'aspirateur', 'salle de bain', 'cuisine a ranger', 'ranger', 'leroy', 'castorama', 'garage', 'porte', 'reparer', 'reparation', 'meuble', 'meubles', 'plombier', 'electricien'],
    'famille': ['enfant', 'enfants', 'ecole', 'college', 'pediatre', 'dentiste', 'medecin', 'anniversaire', 'cantine', 'pronote', 'reunion parents', 'nounou', 'enfant1', 'enfant2'],
    'cuisine': ['courses', 'repas', 'menu', 'menus', 'recette', 'diner', 'dejeuner', 'brunch', 'marche'],
    'finances': ['banque', 'facture', 'factures', 'impots', 'urssaf', 'compta', 'comptable', 'devis', 'paiement', 'virement', 'assurance', 'mutuelle', 'budget'],
    'bienetre': ['sport', 'cheval', 'equitation', 'marche a pied', 'yoga', 'muscu', 'renforcement', 'kine', 'massage', 'coiffeur']
  };
  const n = (s) => U.norm(s);

  // Lit une ligne. Renvoie { title, date|null, start|null, end|null, durationMin|null, ownerId|null, domainId|null, priority, kind }.
  O.parseLine = (line, ctx) => {
    let s = ' ' + line.trim() + ' ';
    const out = { raw: line.trim(), date: null, start: null, end: null, durationMin: null, ownerId: null, domainId: null, priority: 'normale' };
    const today = ctx.today;
    const cut = (re) => { const m = s.match(re); if (m) s = s.replace(m[0], ' '); return m; };
    // Personne en tête : « Léo : … » ou « pour Léo »
    (ctx.people || []).forEach((p) => {
      const nm = p.name; if (!nm) return;
      const esc = nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (!out.ownerId && cut(new RegExp(`^\\s*${esc}\\s*:\\s*`, 'i'))) out.ownerId = p.id;
      if (!out.ownerId && p.id !== 'moi' && cut(new RegExp(`\\s(?:pour|par|avec)\\s+${esc}(?=[\\s,.;!]|$)`, 'i'))) out.ownerId = p.id;
    });
    // Toute la famille ensemble
    if (cut(/\s(?:en\s+famille|tous\s+ensemble|toutes?\s+ensemble|tout\s+le\s+monde|avec\s+toute\s+la\s+famille|\(famille\))(?=[\s,.;!]|$)/i)) { out.family = true; out.domainId = out.domainId || 'famille'; }
    // Pas de notion d'urgence : les mots « urgent », « important »… sont simplement retirés du titre.
    cut(/\s(?:urgent|urgente|important|importante|prioritaire)(?=[\s,.;!]|$)/i); s = s.replace(/!+\s*$/, '');
    s = s.replace(/!+/g, ' ');
    // Plage horaire « de 9h à 11h », « 14h-15h30 »
    const hh = '(\\d{1,2})\\s*(?:h|:)\\s*(\\d{2})?';
    let m = cut(new RegExp(`\\s(?:de\\s+)?${hh}\\s*(?:-|à|a)\\s*${hh}(?=[\\s,.;]|$)`, 'i'));
    if (m) { out.start = U.toHHMM((+m[1]) * 60 + (+m[2] || 0)); out.end = U.toHHMM((+m[3]) * 60 + (+m[4] || 0)); }
    // Durée « pendant 2h », « (1h30) », « 30 min »
    if (!out.start) {
      m = cut(/\s(?:pendant\s+|\(\s*)?(\d{1,2})\s*h\s*(\d{2})?\s*\)?(?=\s|$)(?=.*)/i);
      if (m) {
        const v = (+m[1]) * 60 + (+m[2] || 0);
        // « à 14h » / « vers 9h » / heure ≥ 7 sans « pendant » = une heure de rendez-vous ; sinon une durée.
        const before = line.slice(0, line.toLowerCase().indexOf(m[0].trim().toLowerCase())).trim().toLowerCase();
        if (/(^|\s)(a|à|vers|des|dès)$/.test(before) || (!/pendant|\(/.test(m[0]) && +m[1] >= 7)) { out.start = U.toHHMM(v); }
        else out.durationMin = v;
      }
    }
    m = cut(/\s(?:pendant\s+)?\(?(\d{1,3})\s*(?:min|mn|minutes?)\)?(?=[\s,.;]|$)/i); if (m) out.durationMin = +m[1];
    s = s.replace(/\s(?:à|a|vers|dès|des)\s+(?=[\s,.;]|$)/gi, ' ');
    // Jour
    const wd = (k, next) => { let d = U.addDays(today, next ? 7 : 0); const target = DAYS[k]; let i = 0; while (U.weekday(d) !== target && i++ < 8) d = U.addDays(d, 1); return d; };
    if ((m = cut(/\s(aujourd['’]hui|ce\s+matin|ce\s+soir|cet\s+apr[eè]s-?midi)(?=[\s,.;]|$)/i))) out.date = today;
    else if ((m = cut(/\s(apr[eè]s-?demain)(?=[\s,.;]|$)/i))) out.date = U.addDays(today, 2);
    else if ((m = cut(/\s(demain)(?=[\s,.;]|$)/i))) out.date = U.addDays(today, 1);
    else if ((m = cut(/\s(?:ce\s+|le\s+)?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(\s+prochain)?(?=[\s,.;]|$)/i))) out.date = wd(n(m[1]), !!m[2]);
    else if ((m = cut(/\s(?:le\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=[\s,.;]|$)/))) out.date = O.mkDate(today, +m[1], +m[2], m[3]);
    else if ((m = cut(/\s(?:le\s+)?(\d{1,2})(?:er)?\s+(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre)(?=[\s,.;]|$)/i))) out.date = O.mkDate(today, +m[1], MONTHS[n(m[2])]);
    else if ((m = cut(/\s(?:le\s+)(\d{1,2})(?:er)?(?=[\s,.;]|$)/i))) { const d0 = O.mkDate(today, +m[1], +today.slice(5, 7)); out.date = d0 < today ? O.mkDate(today, +m[1], +today.slice(5, 7) + 1) : d0; }
    if (out.start && !out.end) out.end = U.toHHMM(U.toMin(out.start) + (out.durationMin || 60));
    // Titre propre
    let title = s.replace(/\s+/g, ' ').replace(/^[\s,;:.\-–—•*]+|[\s,;:.\-–—]+$/g, '').trim();
    title = title ? title.charAt(0).toUpperCase() + title.slice(1) : out.raw;
    out.title = title;
    // Domaine par mots-clés (le premier qui correspond)
    const nt = ' ' + n(out.raw).replace(/[^a-z0-9 ]+/g, ' ') + ' ';
    for (const [dom, words] of Object.entries(O.KEYWORDS)) {
      if (!(ctx.domains || []).includes(dom)) continue;
      if (words.some((w) => nt.includes(' ' + w + ' '))) { out.domainId = dom; break; }
    }
    if (!out.ownerId) { const kid = (ctx.people || []).find((p) => p.kid && nt.includes(' ' + n(p.name) + ' ')); if (kid && out.domainId === 'famille') out.ownerId = null; }
    out.kind = out.start ? 'event' : 'task';
    return out;
  };
  O.mkDate = (today, d, mo, y) => {
    let year = y ? (+y < 100 ? 2000 + +y : +y) : +today.slice(0, 4);
    while (mo > 12) { mo -= 12; year++; }
    let iso = `${year}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (!y && iso < today) iso = `${year + 1}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    return iso;
  };
  // Découpe le texte en éléments : une ligne = un élément ; « ; » et les puces séparent aussi.
  O.split = (text) => text.split(/\n|;|•/).map((x) => x.replace(/^\s*(?:[-*]|\d+[.)])\s+/, '').trim()).filter((x) => x.length > 1);

  // Jours de la période où la personne travaille (disponibilité active).
  O.periodDays = (state, from, period, who) => {
    const end = period === 'jour' ? from : period === 'semaine' ? U.addDays(from, 6) : U.addDays(from, 30);
    const av = state.settings.availability[who] || {};
    const out = []; for (let d = from; d <= end; d = U.addDays(d, 1)) out.push(d);
    const work = out.filter((d) => (av[U.weekday(d)] || {}).active);
    return work.length ? work : out;
  };
  // Répartit les tâches sans date sur les jours les moins chargés de la période, dans l'ordre où elles ont été écrites.
  // La charge d'un jour = tâches déjà prévues + rendez-vous ; plafond = maxTasks du planificateur.
  O.organize = (state, text, { period = 'jour', who = 'moi', today = U.today() } = {}) => {
    const S = QG.store;
    const ctx = { today, people: state.settings.people, domains: state.settings.domains.map((d) => d.id) };
    const items = O.split(text).map((l) => O.parseLine(l, ctx));
    const days = O.periodDays(state, today, period, who);
    const cap = (state.settings.planner && state.settings.planner.maxTasks) || 6;
    const load = {};
    days.forEach((d) => {
      load[d] = state.tasks.filter((t) => t.status !== 'terminee' && S.isFor(t, who) && t.plannedDate === d).length
        + QG.recur.eventsOn(state, d, who).filter((e) => !e.allDay).length * 0.5;
    });
    items.forEach((it) => { if (it.date && load[it.date] != null) load[it.date] += it.kind === 'event' ? 0.5 : 1; });
    items.forEach((it) => {
      if (!it.ownerId) it.ownerId = who;
      const kid = state.settings.people.find((p) => p.kid && (' ' + n(it.raw) + ' ').includes(' ' + n(p.name) + ' '));
      it.who = it.family ? [it.ownerId].concat(state.settings.people.map((p) => p.id).filter((x) => x !== it.ownerId))
        : [it.ownerId].concat(kid && kid.id !== it.ownerId ? [kid.id] : []);
      if (it.kind === 'event' && !it.date) it.date = today;
    });
    // Les importantes d'abord, au plus tôt ; les autres là où il y a de la place.
    const free = items.filter((it) => !it.date);
    free.filter((it) => it.priority === 'haute').concat(free.filter((it) => it.priority !== 'haute')).forEach((it) => {
      const order = it.priority === 'haute'
        ? days.slice().sort((a, b) => (load[a] >= cap) - (load[b] >= cap) || a.localeCompare(b))
        : days.slice().sort((a, b) => (load[a] >= cap) - (load[b] >= cap) || load[a] - load[b] || a.localeCompare(b));
      it.date = order[0]; it.auto = true; load[it.date] += 1;
    });
    return { items, days, period };
  };
  // Crée réellement les éléments retenus.
  O.apply = (state, items) => {
    const S = QG.store; let nT = 0, nE = 0;
    items.forEach((it) => {
      if (it.skip) return;
      if (it.kind === 'event') {
        state.events.push(S.normEvent({ id: U.uid('e'), title: it.title, date: it.date, start: it.start, end: it.end, domainId: it.domainId, who: it.who || [it.ownerId || 'moi'] })); nE++;
      } else {
        state.tasks.unshift(S.normTask({ id: U.uid('t'), title: it.title, plannedDate: it.date, domainId: it.domainId, ownerId: it.ownerId || 'moi', withIds: (it.who || []).filter((x) => x !== (it.ownerId || 'moi')),
          durationMin: it.durationMin || null, priority: it.priority, inbox: false, createdAt: new Date().toISOString() })); nT++;
      }
    });
    S.commit(); return { tasks: nT, events: nE };
  };
  QG.organize = O;
})(window.QG);
