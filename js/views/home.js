/* Mon QG — briques visuelles de l'accueil (v2.1) : photo, ronds « stories », cartes priorités,
   ligne du temps, routines à toucher, réseaux, repas, humeur. Peu de texte : le détail s'ouvre au clic. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, P = QG.planner;
  const H = {};
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const PHOTO_KEY = 'monqg:photo';

  // ---------- Icônes et couleurs ----------
  const DOMAIN_ICON = { 'freya-salon': 'polish', 'freya-formation': 'school', 'freya-reseaux': 'cam', maison: 'home', famille: 'users', cuisine: 'pot', finances: 'wallet', bienetre: 'leaf', perso: 'star' };
  H.taskIcon = (t) => {
    const s = U.norm(t.title || '');
    if (/colis|command|courses|achet|magasin|leroy/.test(s)) return 'cart';
    if (/reel|tourn|film|post|story|instagram|insta|video/.test(s)) return 'cam';
    if (/salle de bain|douche|baignoire/.test(s)) return 'bath';
    if (/poubelle|dechet|tri/.test(s)) return 'bin';
    if (/aspirateur|serpill|menage|balai|sol|poussiere|nettoy|range/.test(s)) return 'broom';
    if (/renfo|sport|muscu|gainage|abdo|marche|seance/.test(s)) return 'dumbbell';
    if (/cheval|equitation|ecurie/.test(s)) return 'horse';
    return DOMAIN_ICON[t.domainId] || 'check';
  };
  const domColor = (id) => (S.domain(id) || {}).color || '#89669E';
  // Une couleur plus claire, pour les dégradés.
  const light = (hex, k = 0.45) => {
    const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * k));
    return `rgb(${c.join(',')})`;
  };
  const grad = (hex) => `linear-gradient(135deg, ${hex}, ${light(hex)})`;

  // ---------- Bandeau photo ----------
  H.photo = () => { try { return localStorage.getItem(PHOTO_KEY) || ''; } catch (e) { return ''; } };
  H.hero = ({ today, who, hello, name, d, nbRdv, cash, weekMode, quote = '' }) => {
    const ph = H.photo();
    const bg = ph ? `background-image:linear-gradient(180deg, rgba(38,29,48,.05) 25%, rgba(38,29,48,.72)), url('${ph}')` : '';
    const monday = U.startOfWeek(today);
    return `<header class="hb ${ph ? 'has-photo' : ''}" style="${bg}">
      <div class="hb-tools">
        <div class="hb-modes">${(() => { const on = weekMode === 'vacances'; const m = P.WEEK_MODES.find((x) => x.value === 'vacances') || { icon: 'sun' };
          return `<button type="button" class="hb-vac ${on ? 'is-on' : ''}" data-action="week-mode" data-mode="${on ? 'normale' : 'vacances'}" data-date="${monday}" aria-pressed="${on}" title="${on ? 'Je reprends : semaine normale' : 'Je suis en vacances cette semaine'}">${ui.icon(m.icon)}<span>${on ? 'En vacances' : 'Vacances'}</span></button>`; })()}</div>
        <button type="button" class="hb-ico" data-action="home-photo" title="${ph ? 'Changer la photo' : 'Mettre ma photo'}" aria-label="${ph ? 'Changer la photo' : 'Mettre ma photo'}">${ui.icon('photo')}</button>
      </div>
      <div class="hb-main">
        <div class="hb-hello"><p class="hb-date">${U.esc(U.fmtDay(today))}</p><h1>${hello} <em>${U.esc(name)}</em></h1></div>
        ${quote}
        <div class="hb-stats">
          <button type="button" class="glass" data-action="week-review"><b><span data-count="${d.done}" data-from="${H.from('done', d.done)}">${d.done}</span>/${d.total}</b><span>du jour</span></button>
          <a class="glass" href="#/agenda"><b>${nbRdv}</b><span>${nbRdv > 1 ? 'rendez-vous' : 'rendez-vous'}</span></a>
          ${cash ? `<a class="glass" href="#/freya"><b><span data-count="${cash.revenue}" data-from="${H.from('cash', cash.revenue)}" data-fmt="euro">${U.esc(U.fmtEuro(cash.revenue))}</span></b><span>${MONTHS[+today.slice(5, 7) - 1]}</span></a>` : ''}
          ${H.cycleChip(today, who)}
        </div>
      </div>
    </header>`;
  };
  H.cycleChip = (today, who) => {
    const st = S.state; const C = QG.cycle; const wb = st.wellbeing || {};
    const ph = C && C.phaseOn && (wb.cycleEnabled || {})[who] ? C.phaseOn((wb.periods || {})[who], today) : null;
    if (!ph) return '';
    const tip = C.TIPS ? C.TIPS[ph.key] : null;
    return `<span class="glass hb-cyc" tabindex="0" aria-describedby="cyc-pop"><b>J${ph.day}</b><span>${U.esc(ph.label.replace(/^Phase /i, ''))}</span>
      ${tip ? `<span class="cyc-pop" id="cyc-pop" role="tooltip"><span class="cyc-pop-t">${U.esc(ph.label)} · jour ${ph.day}${ph.len ? '/' + ph.len : ''}${ph.estimated ? ' (estimé)' : ''}</span>
        <span class="cyc-pop-s">${U.esc(tip.title)}</span>
        <span class="cyc-pop-l">${tip.do.map((x) => `<span>${ui.icon('check')}${U.esc(x)}</span>`).join('')}</span>
        <span class="cyc-pop-a">${ui.icon('alert')}J’évite : ${U.esc(tip.avoid.charAt(0).toLowerCase() + tip.avoid.slice(1))}</span>
        ${ph.key === 'luteale' && ph.nextIn != null && ph.nextIn <= 5 ? `<span class="cyc-pop-a">${ui.icon('clock')}Règles prévues dans ${ph.nextIn} j</span>` : ''}
        <a href="#/bienetre">Mon cycle ${ui.icon('arrowRight', 'ic-inline')}</a></span>` : ''}</span>`;
  };
  // Valeurs de départ des chiffres qui défilent : 0 en arrivant sur l'accueil, l'ancienne valeur sinon.
  H.prev = {}; H.fresh = true; H.next = {};
  window.addEventListener('hashchange', () => { H.fresh = true; });
  H.from = (k, v) => { H.next[k] = v; return H.fresh ? 0 : (H.prev[k] != null ? H.prev[k] : v); };

  // ---------- Ronds « stories » ----------
  const SPACES = [
    { label: 'Salon', domain: 'freya-salon', href: '#/freya?onglet=salon' },
    { label: 'Formation', domain: 'freya-formation', href: '#/freya?onglet=formation' },
    { label: 'Réseaux', domain: 'freya-reseaux', href: '#/freya?onglet=reseaux', posts: true },
    { label: 'Maison', domain: 'maison', href: '#/maison' },
    { label: 'Famille', domain: 'famille', href: '#/famille' },
    { label: 'Cuisine', domain: 'cuisine', href: '#/cuisine' },
    { label: 'Bien-être', domain: 'bienetre', href: '#/bienetre' },
    { label: 'Objectifs', projects: true, href: '#/objectifs', color: '#7E6A8C', icon: 'target' }
  ];
  H.stories = (st, today, who) => {
    const monday = U.startOfWeek(today), sunday = U.addDays(monday, 6);
    return `<nav class="stories" aria-label="Mes espaces">${SPACES.map((sp) => {
      let pct = 0, badge = 0;
      if (sp.projects) {
        const ps = S.goals(st).filter((p) => p.status === 'actif');
        pct = ps.length ? Math.round(ps.reduce((n, p) => n + S.projectProgress(p), 0) / ps.length) : 0;
      } else {
        const mine = st.tasks.filter((t) => t.domainId === sp.domain && (S.isFor(t, who) || !t.ownerId));
        const open = mine.filter((t) => t.status !== 'terminee');
        const doneWk = mine.filter((t) => t.status === 'terminee' && t.doneAt && t.doneAt.slice(0, 10) >= monday).length;
        const dueWk = open.filter((t) => (t.dueDate && t.dueDate <= sunday) || (t.plannedDate && t.plannedDate <= sunday)).length;
        pct = doneWk + dueWk ? Math.round((doneWk / (doneWk + dueWk)) * 100) : 0;
        badge = open.filter((t) => (t.dueDate && t.dueDate <= today) || (t.plannedDate && t.plannedDate <= today)).length;
        if (sp.posts && QG.editorial && who === st.settings.editorial.ownerId) badge += QG.editorial.check(st, today).filter((a) => a.level === 'late').length;
      }
      const c = sp.color || domColor(sp.domain);
      if (sp.domain && !S.domain(sp.domain)) return '';
      return `<a class="sto" href="${sp.href}" style="--c:${c};--p:${pct}" aria-label="${U.esc(sp.label)}${badge ? ` : ${badge} chose(s) à voir` : ''}">
        <span class="sto-r"><i>${ui.icon(sp.icon || DOMAIN_ICON[sp.domain] || 'star')}</i></span>${badge ? `<span class="sto-badge">${badge}</span>` : ''}<span class="sto-l">${U.esc(sp.label)}</span></a>`;
    }).join('')}</nav>`;
  };

  // ---------- Anneau du jour ----------
  H.ring = (d) => {
    const R0 = 58, C = 2 * Math.PI * R0; const full = d.total > 0 && d.done === d.total;
    const from = H.fresh ? 0 : (H.prev.pct != null ? H.prev.pct : d.pct);
    H.next.pct = d.pct; H.bump = !H.fresh && H.prev.done != null && d.done > H.prev.done; H.justFull = H.bump && full;
    return `<button type="button" class="w-ring ${full ? 'is-full' : ''} ${H.bump ? 'is-bump' : ''}" data-action="week-review" aria-label="${d.done} sur ${d.total} de ta liste du jour. Voir ma semaine">
      <span class="w-k">Aujourd’hui</span>
      <span class="ring-box"><svg class="day-ring" viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="${R0}" class="ring-bg"/>
        <circle cx="70" cy="70" r="${R0}" class="ring-fg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - from / 100)).toFixed(1)}" data-to="${(C * (1 - d.pct / 100)).toFixed(1)}" transform="rotate(-90 70 70)"/></svg>
        <span class="ring-center"><span class="ring-big">${d.total ? `<span data-count="${d.done}" data-from="${H.fresh ? 0 : Math.min(H.prev.done != null ? H.prev.done : d.done, d.done)}">${d.done}</span><small>/${d.total}</small>` : '–'}</span>${full ? '<span class="ring-small">bouclé !</span>' : ''}</span></span>
      <span class="w-more">Ma semaine ${ui.icon('arrowRight', 'ic-inline')}</span>
    </button>`;
  };

  // ---------- 3 priorités en cartes illustrées ----------
  H.priorities = (top) => {
    if (!top.length) return `<div class="prio-empty">${ui.icon('star')}<span>Aucune priorité urgente. Touche l’étoile d’une tâche pour la choisir.</span></div>`;
    return `<ol class="prio-cards">${top.map((x, i) => {
      const t = x.t; const done = t.status === 'terminee'; const c = ['#89669E', '#E0806B', '#D9A55B'][i];
      return `<li class="pc ${done ? 'is-done' : ''} ${x.manual ? '' : 'is-suggested'}">
        <span class="pc-img" style="background:${grad(c)}">${ui.icon(H.taskIcon(t))}<span class="pc-n">${i + 1}</span></span>
        <button type="button" class="pc-t" data-action="task-edit" data-id="${t.id}">${U.esc(t.title)}${t.demo ? ' <span class="chip chip-demo">Exemple</span>' : ''}</button>
        <span class="pc-ft">
          <button type="button" class="check-btn pc-check" data-action="task-toggle" data-id="${t.id}" aria-pressed="${done}" aria-label="${done ? 'Marquer comme non terminée' : 'Marquer comme terminée'} : ${U.esc(t.title)}">${ui.icon('check')}</button>
          <span class="pc-tools">
            <button type="button" class="icon-btn ${x.manual ? 'is-on' : ''}" data-action="task-star" data-id="${t.id}" aria-label="${x.manual ? 'Retirer de mes priorités du jour' : 'Confirmer comme priorité du jour'}" title="${x.manual ? 'Retirer des priorités' : 'Suggestion : touche pour la confirmer'}">${ui.icon('star')}</button>
            <button type="button" class="icon-btn" data-action="task-menu" data-id="${t.id}" aria-label="Plus d'actions">${ui.icon('more')}</button>
          </span>
        </span>
      </li>`;
    }).join('')}</ol>`;
  };

  // Nom court d'un rendez-vous : la cliente pour un rendez-vous pro, sinon le titre sans « (exemple) ».
  H.evLabel = (e) => {
    if (e.salon) return e.client || e.title;
    const done = S.eventDone(e.id, U.today());
    let t = (done && done.client) || (S.isPaidDomain(e.domainId) && QG.business ? QG.business.guessClient(e.title) : '') || e.title;
    return String(t).replace(/\s*\(exemple\)\s*/i, '').replace(/^cliente fictive\s*[—-]\s*/i, '').trim() || e.title;
  };
  // ---------- Ma journée : ligne du temps (ordinateur) et liste (téléphone) ----------
  H.day = ({ st, today, who, events, planTasks, stale, conflicts, unplaced }) => {
    const timed = events.filter((e) => !e.allDay).slice().sort((a, b) => a.start.localeCompare(b.start));
    const allDay = events.filter((e) => e.allDay);
    const now = U.nowMin();
    const avail = (st.settings.availability[who] || {})[U.weekday(today)] || {};
    let from = Math.min(8 * 60, ...timed.map((e) => U.toMin(e.start)), avail.start ? U.toMin(avail.start) : 8 * 60);
    let to = Math.max(20 * 60, ...timed.map((e) => U.toMin(e.end)));
    from = Math.floor(from / 60) * 60; to = Math.ceil(to / 60) * 60;
    const span = to - from; const pos = (m) => ((m - from) / span) * 100;
    // Rendez-vous qui se chevauchent : sur deux lignes.
    const lanes = []; const placed = timed.map((e) => {
      const s = U.toMin(e.start), en = Math.max(s + span * 0.11, U.toMin(e.end));
      let l = lanes.findIndex((end) => end <= s); if (l < 0) { l = lanes.length; lanes.push(en); } else lanes[l] = en;
      return { e, s, en, l };
    });
    const hours = []; for (let h = from; h <= to; h += 120) hours.push(h);
    const evBlock = ({ e, s, en, l }) => {
      const done = S.eventDone(e.id, today); const c = ui.evColor(e);
      const past = en <= now;
      return `<button type="button" class="tl-ev ${done ? 'is-done' : ''} ${past && !done ? 'is-past' : ''}" style="left:${pos(s)}%;width:calc(${pos(en) - pos(s)}% - 6px);top:${l * 66}px;--c:${c}" data-action="event-edit" data-id="${e.id}" data-date="${today}" title="${U.esc(e.start + ' – ' + e.end + ' · ' + e.title)}">
        <b>${e.start.replace(/^0/, '')}${done ? ' ' + ui.icon('check', 'ic-inline') : ''}</b><span>${U.esc(H.evLabel(e))}</span></button>`;
    };
    const tl = `<div class="tl" style="height:${Math.max(1, lanes.length) * 66 + 34}px">
      ${placed.map(evBlock).join('')}
      ${now > from && now < to ? `<span class="tl-now" style="left:${pos(now)}%"></span>` : ''}
      <div class="tl-hours">${hours.map((h) => `<span style="left:${pos(h)}%">${h / 60}h</span>`).join('')}</div>
    </div>`;
    const list = `<ul class="ag-list">${timed.map((e) => {
      const done = S.eventDone(e.id, today); const c = ui.evColor(e);
      const ini = (H.evLabel(e)[0] || '•').toUpperCase();
      return `<li class="ag ${done ? 'is-done' : ''} ${U.toMin(e.end) <= now ? 'is-past' : ''}"><span class="ag-time">${e.start.replace(/^0/, '')}</span><span class="ag-av" style="background:${c}">${U.esc(ini)}</span>
        <button type="button" class="ag-t" data-action="event-edit" data-id="${e.id}" data-date="${today}">${U.esc(H.evLabel(e))}</button>${QG.eventDoneBtn(e, today)}</li>`;
    }).join('')}</ul>`;
    const chips = planTasks.map((i) => {
      const t = S.task(i.taskId); if (!t) return '';
      const done = t.status === 'terminee';
      return `<li class="tchip ${done ? 'is-done' : ''}" style="--c:${domColor(t.domainId)}">
        <button type="button" class="check-btn" data-action="task-toggle" data-id="${t.id}" aria-pressed="${done}" aria-label="Terminer : ${U.esc(t.title)}">${ui.icon('check')}</button>
        <span class="tchip-i">${ui.icon(H.taskIcon(t))}</span>
        <button type="button" class="tchip-t" data-action="task-edit" data-id="${t.id}" title="${U.esc(i.reason || '')}">${U.esc(t.title)}</button>
        <button type="button" class="icon-btn tchip-x" data-action="task-postpone" data-id="${t.id}" aria-label="Reporter" title="Reporter">${ui.icon('arrowRight')}</button>
      </li>`;
    }).join('');
    const notes = [
      stale ? `<button type="button" class="pill pill-action" data-action="plan-recompute">${ui.icon('refresh')}Tes tâches ont changé : recalculer</button>` : '',
      conflicts.length ? `<span class="pill pill-warn" title="${U.esc(conflicts.map(([a, b]) => a.title + ' / ' + b.title).join(' ; '))}">${ui.icon('alert')}Conflit horaire</span>` : '',
      unplaced.length ? `<a class="pill" href="#/taches" title="${U.esc(unplaced.map((u) => (S.task(u.taskId) || {}).title).filter(Boolean).join(', '))}">${ui.icon('info')}${U.plural(unplaced.length, 'tâche importante non placée', 'tâches importantes non placées')}</a>` : ''
    ].filter(Boolean).join('');
    return `<section class="w w-day">
      <header class="w-head"><span class="w-k">Ma journée</span><span class="w-tools">
        <button type="button" class="hb-ico hb-ico-soft" data-action="plan-imprevu" title="Un imprévu" aria-label="Un imprévu">${ui.icon('bolt')}</button>
        <button type="button" class="hb-ico hb-ico-soft" data-action="plan-recompute" title="Recalculer le programme" aria-label="Recalculer le programme">${ui.icon('refresh')}</button>
        <a class="hb-ico hb-ico-soft" href="#/agenda" title="Agenda" aria-label="Agenda">${ui.icon('calendar')}</a></span></header>
      ${allDay.length ? `<div class="allday">${allDay.map((e) => `<button type="button" class="pill" data-action="event-edit" data-id="${e.id}" data-date="${today}">${ui.icon('calendar')}${U.esc(e.title)}</button>`).join('')}</div>` : ''}
      ${timed.length ? `<div class="only-wide">${tl}</div><div class="only-narrow">${list}</div>` : '<p class="w-empty">Aucun rendez-vous</p>'}
      ${notes ? `<div class="day-notes">${notes}</div>` : ''}
      ${chips ? `<p class="w-sub">À caser quand tu veux</p><ul class="tchips">${chips}</ul>` : ''}
    </section>`;
  };

  // ---------- Encaissé du mois ----------
  H.cash = (m, today) => {
    if (!m) return '';
    const cb = (m.byPayment || {}).cb || 0, esp = (m.byPayment || {}).especes || 0;
    return `<a class="w w-cash" href="#/freya?onglet=salon">
      <span class="w-k">${U.cap(MONTHS[+today.slice(5, 7) - 1])} · salon ${ui.icon('wallet', 'ic-inline')}</span>
      <span class="w-big"><span data-count="${m.revenue}" data-from="${H.from('cash2', m.revenue)}" data-fmt="euro">${U.esc(U.fmtEuro(m.revenue))}</span></span>
      ${m.target ? `<span class="cash-bar"><i style="width:${Math.min(100, m.progress)}%"></i></span><span class="w-sub">${m.progress} % de l’objectif</span>` : ''}
      <span class="cash-split"><span><b>${U.esc(U.fmtEuro(cb))}</b><small>CB</small></span><span><b>${U.esc(U.fmtEuro(esp))}</b><small>Espèces</small></span></span>
      ${m.unpaid.length ? `<span class="w-sub w-warn">${U.plural(m.unpaid.length, 'pas encore réglé', 'pas encore réglés')}</span>` : ''}
    </a>`;
  };

  // ---------- Routines en ronds à toucher ----------
  H.routines = (routines, doneRoutines, weekMode) => {
    const all = routines.concat(doneRoutines);
    const moves = QG.moves && !QG.isMember() ? QG.moves.home(S.state.settings.currentPerson) : '';
    if (!all.length && !moves) return `<section class="w w-rout"><span class="w-k">Routines</span><p class="w-empty">Rien de prévu</p></section>`;
    const kid = (t) => { const ids = S.peopleOf(t); return ids.length > 1 || ids[0] !== S.state.settings.currentPerson ? ids.map(S.personName).join(' + ') : ''; };
    return `<section class="w w-rout"><span class="w-k">Routines</span>
      <ul class="habits">${all.map((t) => {
        const done = t.status === 'terminee';
        return `<li class="hab ${done ? 'is-done' : ''}"><button type="button" class="hab-b" data-action="task-toggle" data-id="${t.id}" aria-pressed="${done}" aria-label="${done ? 'Fait' : 'Faire'} : ${U.esc(t.title)}">${ui.icon(done ? 'check' : H.taskIcon(t))}</button>
          <button type="button" class="hab-l" data-action="task-edit" data-id="${t.id}">${U.esc(t.title.replace(/\s*\(exemple\)\s*/i, ''))}</button>${kid(t) ? `<span class="hab-who">${U.esc(kid(t))}</span>` : ''}</li>`;
      }).join('')}${moves}</ul></section>`;
  };

  // ---------- Réseaux : les 2 prochaines publications ----------
  const FORMAT_ICON = { carrousel: 'copy', 'face caméra': 'cam', reel: 'cam', démonstration: 'polish', humour: 'sparkle', 'réalisation cliente': 'polish' };
  H.reseaux = (st, today, who) => {
    if (!QG.editorial || who !== st.settings.editorial.ownerId) return '';
    const E = QG.editorial;
    const slots = E.weeks(st, today).flatMap((w) => w.slots).filter((s) => s.date >= today).slice(0, 2);
    if (!slots.length) return '';
    const stepLabel = (v) => (S.POST_STEPS.find((x) => x.value === v) || {}).label || '';
    return `<section class="w w-res"><header class="w-head"><span class="w-k">Réseaux</span><a class="w-link" href="#/freya?onglet=reseaux">${ui.icon('arrowRight')}</a></header>
      <div class="slots">${slots.map((s) => {
        const p = s.post; const late = p && !p.validated && E.deadline(st, p) < today;
        const state = !p ? ['Vide', '#C2A8D4'] : p.validated ? ['Validé', '#50365E'] : p.prep === 'programme' ? ['Programmé', '#B07BAC'] : p.prep === 'pret' ? ['Prêt, à valider', '#D9B26F'] : [stepLabel(p.prep), late ? '#E0806B' : '#C2A8D4'];
        return `<button type="button" class="slot" ${p ? `data-action="post-edit" data-id="${p.id}"` : `data-action="slot-pick" data-date="${s.date}" data-theme="${U.esc(s.theme)}"`}>
          <span class="slot-d">${U.esc(U.fmtShort(s.date))}</span>
          <span class="slot-th" style="${p ? '' : 'background:rgba(255,255,255,.08)'}">${ui.icon(p ? (FORMAT_ICON[p.format] || 'cam') : 'plus')}</span>
          <span class="slot-t">${U.esc(p ? (p.subject || 'Sans sujet') : s.theme)}</span>
          <span class="slot-st" style="--c:${state[1]}">${U.esc(state[0])}</span></button>`;
      }).join('')}</div></section>`;
  };

  // ---------- Repas ----------
  const MEAL_ICON = { petitdej: 'coffee', dejeuner: 'plate', diner: 'moon', encas: 'apple' };
  const MEAL_SHORT = { petitdej: 'Matin', dejeuner: 'Midi', diner: 'Soir', encas: 'En-cas' };
  H.meals = (st, today, who) => {
    if (!QG.food) return '';
    const e = (((st.wellbeing.food || {})[who] || {})[today]) || { meals: {} };
    return `<a class="w w-meal" href="#/bienetre?bloc=repas"><span class="w-k">Mes repas</span>
      <span class="plates">${QG.food.MEALS.map(([k]) => `<span class="pl ${((e.meals || {})[k] || '').trim() ? 'on' : ''}"><b>${ui.icon(MEAL_ICON[k])}</b>${MEAL_SHORT[k]}</span>`).join('')}</span></a>`;
  };

  // ---------- Repas du jour (menus de la cuisine) et rappels d'anticipation ----------
  H.menu = (st, today) => {
    const K = QG.kitchen; if (!K || !st.kitchen) return '';
    const k = st.kitchen; const rem = K.reminders(k, today, 3);
    const clean = (t) => t.replace(/ \(exemple\)$/, '');
    const slots = K.SLOTS.map(([sl, lab]) => ({ sl, lab, s: K.slot(k, today, sl) }));
    if (!slots.some((x) => x.s) && !rem.length) return `<a class="w w-menu is-empty" href="#/cuisine"><span class="w-k">Au menu</span><span class="muted small">Rien de prévu aujourd’hui · prévoir la semaine</span></a>`;
    const dishRow = (x, dish) => {
      const t = st.tasks.find((tk) => tk.kitchenRef === `cook|${today}|${x.sl}${dish.i ? '|' + dish.r.id : ''}`);
      const done = t && t.status === 'terminee';
      return `<span class="menu-dish ${done ? 'is-done' : ''}"><a href="#/cuisine?onglet=recettes&recette=${encodeURIComponent(dish.r.id)}&pers=${dish.servings || dish.r.servings}" title="Voir la recette">${U.esc(clean(dish.r.name))}</a>
        ${t ? `<button type="button" class="check-btn" data-action="task-toggle" data-id="${t.id}" aria-pressed="${!!done}" aria-label="Fait : ${U.esc(clean(dish.r.name))}">${ui.icon('check')}</button>` : ''}</span>`;
    };
    return `<section class="w w-menu"><a class="w-k" href="#/cuisine">Au menu aujourd’hui ${ui.icon('arrowRight', 'ic-inline')}</a>
      <span class="menu-rows">${slots.map((x) => { const ds = K.dishes(k, x.s); const cook = x.s && x.s.type === 'recipe' ? S.personName(x.s.cook || k.prefs.cook || 'conjoint') : '';
        return `<span class="menu-row"><small>${x.lab}${cook ? ' · ' + U.esc(cook) + ' cuisine' : ''}${ds.length > 1 ? ` · ${ds.filter((dsh) => { const t = st.tasks.find((tk) => tk.kitchenRef === `cook|${today}|${x.sl}${dsh.i ? '|' + dsh.r.id : ''}`); return t && t.status === 'terminee'; }).length}/${ds.length} prêts` : ''}</small>
          ${ds.length ? ds.map((dish) => dishRow(x, dish)).join('') : `<b>${x.s ? U.esc(clean(K.slotLabel(k, x.s))) : '—'}</b>`}</span>`; }).join('')}</span>
      ${rem.map((r) => `<span class="menu-rem">${ui.icon('clock')}${U.esc(r.text)} <small>· ${U.esc(U.relDay(r.date).toLowerCase())} ${r.slot === 'diner' ? 'soir' : 'midi'}</small></span>`).join('')}</section>`;
  };

  // ---------- Cycle : phase du jour et pistes d'organisation ----------
  H.cycle = (st, today, who) => {
    const C = QG.cycle; const wb = st.wellbeing || {};
    if (!C || !C.phaseOn || !(wb.cycleEnabled || {})[who] || wb.cycleTips === false) return '';
    const ph = C.phaseOn((wb.periods || {})[who], today); if (!ph) return '';
    const tip = C.TIPS[ph.key];
    return `<section class="w w-cycle tone-${ph.tone}">
      <div class="cy-head"><span class="cy-ph">${U.esc(ph.label)}</span><span class="cy-day">jour ${ph.day}/${ph.len}${ph.estimated ? ' · estimé' : ''}</span><a class="cy-more" href="#/bienetre">Mon cycle ${ui.icon('arrowRight', 'ic-inline')}</a></div>
      <p class="cy-title">${U.esc(tip.title)}</p>
      <ul class="cy-do">${tip.do.map((x) => `<li>${ui.icon('check')}${U.esc(x)}</li>`).join('')}</ul>
      <p class="cy-avoid">${ui.icon('alert')}J’évite : ${U.esc(tip.avoid.charAt(0).toLowerCase() + tip.avoid.slice(1))}${ph.key === 'luteale' && ph.nextIn <= 4 ? ` · règles prévues dans ${ph.nextIn} j` : ''}</p>
    </section>`;
  };

  // ---------- Humeur ----------
  H.mood = (st, today, who) => {
    if (!QG.wellbeing || !st.wellbeing.askMoodOnHome) return '';
    const moods = st.wellbeing.moods[who] || {}; const y = U.addDays(today, -1);
    const target = U.nowMin() < 12 * 60 && !moods[y] ? y : today;
    const cur = moods[target];
    return `<section class="w w-mood"><span class="w-q">${target === y ? 'Et hier, c’était comment ?' : 'Ta journée ?'}</span>
      <span class="faces">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="face-b ${cur && cur.score === n ? 'is-on' : ''}" data-action="mood-set" data-date="${target}" data-score="${n}" aria-pressed="${!!(cur && cur.score === n)}" aria-label="Humeur : ${U.esc(QG.wellbeing.label(n))}">${QG.wellbeing.face(n, 52)}<small>${U.esc(QG.wellbeing.label(n))}</small></button>`).join('')}</span></section>`;
  };

  // ---------- À venir (échéances) ----------
  H.dues = (st, today, who) => {
    const limit = U.addDays(today, 7);
    const dues = st.tasks.filter((t) => t.status !== 'terminee' && t.dueDate && t.dueDate <= limit && S.isFor(t, who)).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 4);
    // Anniversaires des 14 prochains jours (le temps de penser au cadeau).
    const bdays = QG.birthdays ? QG.birthdays.list().filter((e) => (e.who || []).includes(who)).map((e) => Object.assign({ e }, QG.birthdays.next(e))).filter((x) => x.days <= 14) : [];
    if (!dues.length && !bdays.length) return '';
    const MO = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    return `<section class="w w-dues"><span class="w-k">À venir</span><ul class="dues">${dues.map((t) => `<li class="${t.dueDate < today ? 'is-late' : ''}"><span class="due-d"><b>${+t.dueDate.slice(8)}</b><small>${MO[+t.dueDate.slice(5, 7) - 1]}</small></span>
      <button type="button" class="due-t" data-action="task-edit" data-id="${t.id}">${U.esc(t.title)}</button></li>`).join('')}${bdays.map((x) => `<li class="is-bday"><span class="due-d"><b>${+x.d.slice(8)}</b><small>${MO[+x.d.slice(5, 7) - 1]}</small></span>
      <a class="due-t" href="#/famille">${ui.icon('cake')}${U.esc(x.e.birthday.name)}${x.age ? ` · ${x.age} ans` : ''}</a></li>`).join('')}</ul></section>`;
  };

  // ---------- Salon : rendez-vous lus depuis l'agenda en ligne (flux iCal privé) ----------
  H.salon = (today) => {
    const F = QG.salonFeed; if (!F) return '';
    const url = F.url(); const c = F.cache();
    if (!url && !c) {
      return `<a class="w w-salon w-salon-empty" href="#/reglages?bloc=agenda-salon"><span class="w-k">${ui.icon('polish', 'ic-inline')}Salon</span>
        <span class="sal-empty">Relier l’agenda de prise de rendez-vous</span><span class="w-sub">Tes rendez-vous du salon s’afficheront ici tout seuls.</span></a>`;
    }
    const end = U.addDays(today, 7);
    const items = F.between(today, end);
    const blocks = items.filter((e) => e.blocked);
    const rdv = items.filter((e) => !e.blocked);
    const hm = (m) => (m == null ? '' : U.toHHMM(m).replace(/^0/, ''));
    const dayName = (d) => (d === today ? 'Aujourd’hui' : d === U.addDays(today, 1) ? 'Demain' : U.cap(U.fmtShort(d)));
    const st = F.status.state;
    const at = c && c.at ? U.fmtDateTime(c.at) : '';
    let status = '';
    if (st === 'loading') status = `<span class="sal-st">mise à jour…</span>`;
    else if (st === 'ok') status = `<span class="sal-st is-ok">à jour · ${U.esc(at.slice(-5))}</span>`;
    else if (st === 'blocked' || st === 'error') status = `<span class="sal-st is-warn" title="${U.esc(F.status.message)}">${c ? `non actualisé · ${U.esc(at)}` : 'lien non lu'}</span>`;
    else if (c) status = `<span class="sal-st">${U.esc(at)}</span>`;
    const blockHtml = blocks.map((b) => {
      const from = b.start < today ? '' : `${b.start === today ? 'aujourd’hui' : U.fmtDM(b.start)}${b.startMin != null ? ' ' + hm(b.startMin) : ''}`;
      const to = `${U.fmtDM(b.end)}${b.endMin != null ? ' ' + hm(b.endMin) : ''}`;
      return `<li class="sal-block">${ui.icon('lock', 'ic-inline')}<b>${U.esc(U.cap(b.service || 'Créneau bloqué'))}</b><span>${from ? `du ${U.esc(from)} ` : ''}jusqu’au ${U.esc(to)}</span></li>`;
    }).join('');
    const days = [];
    for (let d = today; d <= end; d = U.addDays(d, 1)) {
      const list = rdv.filter((e) => e.start === d);
      if (list.length) days.push({ d, list });
    }
    const daysHtml = days.map(({ d, list }, i) => `<div class="sal-day ${d === today ? 'is-today' : ''} ${i >= 2 ? 'is-extra' : ''}"><p class="sal-dn">${U.esc(dayName(d))}<small>${list.length}</small></p>
      <ul>${list.map((e) => `<li class="${d === today && e.endMin != null && e.endMin <= U.nowMin() ? 'is-past' : ''}"><span class="sal-h">${U.esc(hm(e.startMin) || 'Journée')}</span>
        <span class="sal-c"><b>${U.esc(e.client || 'Cliente')}</b><small class="ev-svc svc-${F.kind(e.service)}" style="--sc:${ui.svcColor(e.service)}">${U.esc(F.short(e.service))}</small></span></li>`).join('')}</ul></div>`).join('');
    const help = (st === 'blocked' || st === 'error') && !c
      ? `<p class="w-sub w-warn">${U.esc(F.status.message)} <a href="#/reglages?bloc=agenda-salon">Voir les solutions</a></p>` : '';
    return `<section class="w w-salon ${H.salonOpen ? 'is-open' : ''}">
      <div class="sal-head"><span class="w-k">${ui.icon('polish', 'ic-inline')}Salon · 8 prochains jours</span>${status}
        <button type="button" class="icon-btn sal-re" data-action="salon-refresh" aria-label="Recharger les rendez-vous du salon" title="Recharger">${ui.icon('repeat')}</button></div>
      ${help}
      ${blockHtml ? `<ul class="sal-blocks">${blockHtml}</ul>` : ''}
      ${daysHtml ? `<div class="sal-days">${daysHtml}</div>${days.length > 2 ? `<button type="button" class="btn btn-ghost only-narrow sal-more" data-action="salon-more">${H.salonOpen ? 'Masquer les jours suivants' : `Voir les ${days.length - 2} autres jours`}</button>` : ''}` : (c ? `<p class="w-empty">Aucun rendez-vous client sur cette période.</p>` : '')}
    </section>`;
  };

  QG.actions['salon-more'] = () => { H.salonOpen = !H.salonOpen; QG.render(); };

  QG.actions['salon-refresh'] = async () => {
    const F = QG.salonFeed;
    if (!F.url()) { location.hash = '#/reglages?bloc=agenda-salon'; return; }
    F.status = { state: 'loading', message: '' }; QG.render();
    const ok = await F.refresh(); QG.render();
    ui.toast(ok ? 'Rendez-vous du salon à jour.' : F.status.message, ok ? 'success' : 'error');
  };

  // ---------- Après affichage ----------
  H.animate = (root) => {
    const box = root.querySelector('.home2'); if (!box) return;
    ui.countUp(box);
    const c = box.querySelector('.ring-fg[data-to]');
    if (c) { if (!ui.motionOK()) c.setAttribute('stroke-dashoffset', c.dataset.to); else requestAnimationFrame(() => requestAnimationFrame(() => c.setAttribute('stroke-dashoffset', c.dataset.to))); }
    if ((H.bump || H.justFull) && ui.motionOK()) {
      const rb = box.querySelector('.ring-box');
      setTimeout(() => { if (!rb) return; const r = rb.getBoundingClientRect(); ui.sparks(r.left + r.width / 2, r.top + r.height / 2, H.justFull ? { n: 30, dist: 110 } : { n: 12, dist: 70 }); }, H.justFull ? 500 : 250);
    }
    H.prev = Object.assign({}, H.prev, H.next, { done: H.next.done }); H.fresh = false; H.bump = H.justFull = false;
  };

  // ---------- Photo du bandeau ----------
  QG.actions['home-photo'] = () => {
    const has = !!H.photo();
    ui.modal({ title: has ? 'Ma photo d’accueil' : 'Mettre ma photo',
      body: `<p class="lead-text">Une photo à toi en haut de l’accueil : le salon, ton cheval, tes mains… Elle est seulement réduite pour tenir dans le navigateur, jamais retouchée. Elle reste sur cet ordinateur et n’est pas incluse dans les sauvegardes exportées.</p>
        <label class="btn btn-primary">${ui.icon('upload')}Choisir une photo<input type="file" accept="image/*" hidden data-photo-in></label>`,
      actions: has ? [{ label: 'Retirer la photo', run: () => { localStorage.removeItem(PHOTO_KEY); QG.render(); } }] : [],
      onMount: (m) => m.querySelector('[data-photo-in]').addEventListener('change', (ev) => {
        const f = ev.target.files[0]; if (!f) return;
        const img = new Image(); const url = URL.createObjectURL(f);
        img.onload = () => {
          const k = Math.min(1, 1800 / img.width); const cv = document.createElement('canvas');
          cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
          try { localStorage.setItem(PHOTO_KEY, cv.toDataURL('image/jpeg', 0.82)); ui.closeModal(); QG.render(); ui.toast('Photo mise en place.', 'success'); }
          catch (e) { ui.toast('Photo trop lourde pour le navigateur. Essaie une image plus petite.', 'error'); }
        };
        img.onerror = () => ui.toast('Ce fichier n’est pas une image lisible.', 'error');
        img.src = url;
      })
    });
  };

  QG.home = H;
})(window.QG);
