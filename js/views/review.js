/* Mon QG — jauge du jour (bandeau d'accueil) et « Ma semaine en bref ». */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, R = QG.review;
  const RV = { lastPct: null, week: null };

  // ---------- Tableau de bord en tuiles (haut de l'accueil) ----------
  // RV.prev garde les valeurs du dernier affichage : les chiffres et l'anneau partent de là,
  // ce qui rend chaque progrès visible. En arrivant sur l'accueil, tout part de zéro (entrée animée).
  RV.prev = null; RV.fresh = true;
  window.addEventListener('hashchange', () => { RV.fresh = true; });

  const monthName = (d) => ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][+d.slice(5, 7) - 1];

  RV.tiles = (who) => {
    const today = U.today();
    const d = R.day(S.state, today, who);
    const wk = R.week(S.state, U.startOfWeek(today), who);
    const intro = RV.fresh; RV.fresh = false;
    const prev = intro || !RV.prev ? { pct: 0, doneToday: 0, week: 0, cash: 0, done: 0 } : RV.prev;
    const full = d.total > 0 && d.done === d.total;
    const proId = S.defaultProDomain && S.defaultProDomain();
    const m = proId && QG.business ? QG.business.month(S.state, proId, today.slice(0, 7)) : null;
    const cur = { pct: d.pct, doneToday: d.doneToday, week: wk.doneCount, cash: m ? m.revenue : 0, done: d.done, full };
    RV.bump = !intro && RV.prev && d.done > RV.prev.done;
    RV.justFull = !intro && RV.prev && full && !RV.prev.full;
    RV.prev = cur;

    const R0 = 58, C = 2 * Math.PI * R0;
    const ring = `<div class="bento-tile tile-ring ${full ? 'is-full' : ''} ${RV.bump ? 'is-bump' : ''}" style="--i:1">
      <div class="ring-box">
        <svg class="day-ring" viewBox="0 0 140 140" aria-hidden="true">
          <circle cx="70" cy="70" r="${R0}" class="ring-bg"/>
          <circle cx="70" cy="70" r="${R0}" class="ring-fg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - prev.pct / 100)).toFixed(1)}" data-to="${(C * (1 - d.pct / 100)).toFixed(1)}" transform="rotate(-90 70 70)"/>
        </svg>
        <div class="ring-center" role="img" aria-label="${d.done} sur ${d.total} de ta liste du jour">
          ${d.total ? `<span class="ring-big"><span data-count="${d.done}" data-from="${Math.min(prev.done, d.done)}">${d.done}</span><small>/${d.total}</small></span>` : '<span class="ring-big">–</span>'}
          <span class="ring-small">${full ? 'bouclé !' : 'du jour'}</span>
        </div>
      </div>
      <p class="tile-foot">${full ? 'Journée bouclée. Le reste, c’est du bonus.' : d.total ? `Encore ${d.total - d.done}, à ton rythme.` : 'Rien d’imposé aujourd’hui.'}</p>
    </div>`;

    const maxDay = Math.max(3, ...wk.days.map((x) => x.done));
    const week = `<div class="bento-tile tile-week" style="--i:2">
      <div class="tile-top"><span class="tile-kicker">Ta semaine</span>
        <button type="button" class="tile-link" data-action="week-review">En bref ${ui.icon('arrowRight', 'ic-inline')}</button></div>
      <p class="tile-num"><span data-count="${wk.doneCount}" data-from="${prev.week}">${wk.doneCount}</span> <span class="tile-unit">${wk.doneCount > 1 ? 'choses bouclées' : 'chose bouclée'}</span></p>
      <div class="week-bars" role="img" aria-label="Tâches faites chaque jour de la semaine">${wk.days.map((x, k) => {
        const h = x.done ? Math.max(14, Math.round((x.done / maxDay) * 100)) : 6;
        return `<div class="wb ${x.date === today ? 'is-today' : ''} ${x.date > today ? 'is-future' : ''}"><span class="wb-col"><i style="height:${h}%;--k:${k}">${x.done ? `<b>${x.done}</b>` : ''}</i></span><span class="wb-day">${U.esc(U.WEEKDAYS[U.weekday(x.date)].slice(0, 1).toUpperCase())}</span></div>`;
      }).join('')}</div>
    </div>`;

    const cash = m ? `<a class="bento-tile tile-cash" href="#/freya" style="--i:3">
      <span class="tile-kicker">En ${monthName(today)} au salon</span>
      <p class="tile-num"><span data-count="${m.revenue}" data-from="${prev.cash}" data-fmt="euro">${U.esc(U.fmtEuro(m.revenue))}</span></p>
      ${m.target ? `<span class="cash-bar"><i style="width:${Math.min(100, m.progress)}%"></i></span><span class="tile-foot">${m.progress} % de ton objectif · ${U.plural(m.paidCount, 'rendez-vous encaissé', 'rendez-vous encaissés')}</span>`
        : `<span class="tile-foot">${U.plural(m.paidCount, 'rendez-vous encaissé', 'rendez-vous encaissés')} · fixe ton objectif dans Freya</span>`}
    </a>` : '';

    return { html: ring + week + cash, intro, hasCash: !!m };
  };

  // Après affichage : l'anneau glisse, les chiffres défilent, et un progrès fait jaillir des étincelles.
  RV.animate = (root) => {
    const c = root.querySelector('.ring-fg[data-to]');
    const bento = root.querySelector('.bento');
    if (bento) ui.countUp(bento);
    if (!c) return;
    if (!ui.motionOK()) { c.setAttribute('stroke-dashoffset', c.dataset.to); return; }
    requestAnimationFrame(() => requestAnimationFrame(() => c.setAttribute('stroke-dashoffset', c.dataset.to)));
    if (RV.bump || RV.justFull) {
      const box = root.querySelector('.ring-box');
      setTimeout(() => {
        if (!box) return; const r = box.getBoundingClientRect();
        ui.sparks(r.left + r.width / 2, r.top + r.height / 2, RV.justFull ? { n: 30, dist: 110 } : { n: 12, dist: 70 });
      }, RV.justFull ? 500 : 250);
    }
    RV.bump = false; RV.justFull = false;
  };

  const dayDots = (wk) => `<div class="week-dots">${wk.days.map((d) => {
    const today = U.today(); const fut = d.date > today;
    const size = d.done ? Math.min(1, 0.45 + d.done * 0.1) : 0;
    return `<div class="wdot ${d.date === today ? 'is-today' : ''} ${fut ? 'is-future' : ''}">
      <span class="wdot-day">${U.esc(U.WEEKDAYS[U.weekday(d.date)].slice(0, 3))}</span>
      <span class="wdot-c" title="${U.plural(d.done, 'chose faite', 'choses faites')}">${d.done ? `<i style="transform:scale(${size.toFixed(2)})"></i><b>${d.done}</b>` : ''}</span>
      <span class="wdot-mood">${d.mood && QG.wellbeing ? QG.wellbeing.face(d.mood, 22) : ''}</span></div>`;
  }).join('')}</div>`;

  const tiles = (wk, home) => {
    const t = [`<div class="wk-tile tile-lav"><span class="wk-num" data-count="${wk.doneCount}">${wk.doneCount}</span><span class="wk-lab">${wk.doneCount > 1 ? 'choses bouclées' : 'chose bouclée'}</span>${wk.routinesDone ? `<span class="wk-sub">dont ${U.plural(wk.routinesDone, 'routine')}</span>` : ''}</div>`];
    if (wk.rdvDone || wk.revenue) t.push(`<div class="wk-tile tile-plum"><span class="wk-num" data-count="${wk.revenue}" data-fmt="euro">${U.esc(U.fmtEuro(wk.revenue))}</span><span class="wk-lab">encaissés au salon</span><span class="wk-sub">${U.plural(wk.rdvDone, 'rendez-vous fait', 'rendez-vous faits')}</span></div>`);
    if (wk.published || wk.validated) t.push(`<div class="wk-tile tile-salmon"><span class="wk-num" data-count="${wk.published}">${wk.published}</span><span class="wk-lab">${wk.published > 1 ? 'posts publiés' : 'post publié'}</span><span class="wk-sub">${U.plural(wk.validated, 'validé', 'validés')} cette semaine</span></div>`);
    if (!home && wk.weightAvg != null) t.push(`<div class="wk-tile tile-sage"><span class="wk-num">${String(wk.weightAvg).replace('.', ',')} kg</span><span class="wk-lab">moyenne de la semaine</span>${wk.weightDiff != null ? `<span class="wk-sub">${wk.weightDiff > 0 ? '+' : wk.weightDiff < 0 ? '−' : '±'}${String(Math.abs(wk.weightDiff)).replace('.', ',')} kg sur la semaine d’avant</span>` : ''}</div>`);
    return `<div class="wk-tiles">${t.join('')}</div>`;
  };

  const full = (who, monday) => {
    const wk = R.week(S.state, monday, who);
    const today = U.today(); const isPast = wk.sunday < today; const isCurrent = monday === U.startOfWeek(today);
    const max = Math.max(1, ...wk.domainRows.map((r) => r.n));
    return `<div class="wk-review">
      <div class="wk-nav">
        <button type="button" class="icon-btn" data-wk="${U.addDays(monday, -7)}" aria-label="Semaine précédente">${ui.icon('chevronLeft')}</button>
        <span class="wk-range">${isCurrent ? 'Cette semaine' : `Du ${U.esc(U.fmtDM(monday))} au ${U.esc(U.fmtDM(wk.sunday))}`}</span>
        <button type="button" class="icon-btn" data-wk="${U.addDays(monday, 7)}" ${isCurrent ? 'disabled' : ''} aria-label="Semaine suivante">${ui.icon('chevronRight')}</button>
      </div>
      <h3 class="wk-headline">${U.esc(R.headline(wk, isPast))}</h3>
      ${tiles(wk)}
      ${dayDots(wk)}
      ${wk.domainRows.length ? `<h4 class="sub-title">Par domaine</h4><ul class="wk-bars">${wk.domainRows.map((r) => `<li><span class="wk-bar-name">${U.esc(r.name)}</span><span class="wk-bar"><i style="width:${Math.round((r.n / max) * 100)}%;background:${U.esc(r.color)}"></i></span><span class="wk-bar-n">${r.n}</span></li>`).join('')}</ul>` : ''}
      ${wk.wins.length ? `<h4 class="sub-title">Ce qui comptait</h4><ul class="wk-wins">${wk.wins.map((t) => `<li>${ui.icon('check', 'ic-inline')}${U.esc(t.title)}</li>`).join('')}</ul>` : ''}
      <p class="field-hint">Un constat, pas une note : ce que tu as fait, rien de plus.</p>
    </div>`;
  };

  QG.actions['week-review'] = (el) => {
    const who = S.state.settings.currentPerson;
    let monday = (el && el.dataset.monday) || U.startOfWeek(U.today());
    ui.modal({ title: 'Ma semaine en bref', wide: true, body: `<div class="wk-host">${full(who, monday)}</div>`, actions: [{ label: 'Fermer', kind: 'primary' }],
      onMount: (m) => {
        const host = m.querySelector('.wk-host');
        ui.countUp(host);
        host.addEventListener('click', (e) => { const b = e.target.closest('[data-wk]'); if (!b || b.disabled) return; monday = b.dataset.wk; host.innerHTML = full(who, monday); ui.countUp(host); });
      } });
  };

  // Carte « bilan » sur l'accueil : du vendredi au dimanche pour la semaine en cours, le lundi pour la semaine passée.
  RV.homeCard = (who) => {
    const today = U.today(); const wd = U.weekday(today);
    if (![5, 6, 0, 1].includes(wd)) return '';
    const monday = wd === 1 ? U.addDays(U.startOfWeek(today), -7) : U.startOfWeek(today);
    const wk = R.week(S.state, monday, who);
    if (!wk.doneCount && !wk.rdvDone) return '';
    return `<section class="card wk-card">
      <header class="card-head"><h2>${ui.icon('sparkle')}${wd === 1 ? 'Ta semaine dernière' : 'Ta semaine'}</h2>
        <button type="button" class="btn-link" data-action="week-review" data-monday="${monday}">Le bilan</button></header>
      <p class="wk-headline">${U.esc(R.headline(wk, wd === 1))}</p>
      ${tiles(wk, true)}
    </section>`;
  };

  QG.reviewUI = RV;
})(window.QG);
