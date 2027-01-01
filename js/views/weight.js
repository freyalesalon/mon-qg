/* Mon QG — pesée : saisie en un geste, courbe et moyenne sur 7 jours.
   Ton neutre : pas de rouge, pas de série, pas de « bravo » ni de reproche. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, W = QG.weight, C = QG.charts;
  const wb = () => S.state.wellbeing;
  const mapOf = (who) => (wb().weights[who] = wb().weights[who] || {});
  const kg = (n) => `${C.fmtNum(n)} kg`;

  const save = (who, date, raw) => {
    const v = W.parseKg(raw);
    if (v == null) { ui.toast('Indique un poids en kilos, par exemple 64,2.', 'error'); return false; }
    const m = mapOf(who); const prev = m[date];
    m[date] = { kg: v };
    S.commit();
    ui.toast(`Noté : ${kg(v)}`, 'success', { label: 'Annuler', run: () => { if (prev) m[date] = prev; else delete m[date]; S.commit(); } });
    return true;
  };

  // Ligne discrète sur l'accueil.
  QG.weightHome = (who) => {
    if (!wb().showWeightOnHome) return '';
    const today = U.today(); const st = W.stats(mapOf(who), wb().weightGoal[who]);
    // Une fois la pesée notée, le chiffre n'est plus affiché sur l'accueil (inutile de le relire toute la journée).
    if (mapOf(who)[today]) return `<p class="wb-weight-line muted">${ui.icon('check', 'ic-inline')} Pesée notée · <a href="#/bienetre">voir la courbe</a></p>`;
    return `<form class="weight-form weight-home" data-who="${who}"><label for="w-home">Pesée du jour</label>
      <input id="w-home" type="text" inputmode="decimal" name="kg" placeholder="${st.last ? C.fmtNum(st.last.kg) : '64,2'}" autocomplete="off" aria-label="Poids du jour en kilos"><span class="muted">kg</span>
      <button type="submit" class="btn btn-soft btn-sm">OK</button></form>`;
  };

  const card = (who) => {
    const today = U.today();
    const goal = wb().weightGoal[who];
    const st = W.stats(mapOf(who), goal);
    const recent = st.list.filter((x) => x.date >= U.addDays(today, -90));
    const series = (st.series || []).filter((x) => x.date >= U.addDays(today, -90));
    const trend = st.trend == null ? '' : st.trend === 0 ? 'stable sur 7 jours' : `${st.trend > 0 ? '+' : '−'}${C.fmtNum(Math.abs(st.trend))} kg sur 7 jours`;
    return `
      <section class="card weight-card">
        <header class="card-head"><h2>${ui.icon('leaf')}Ma pesée</h2><button type="button" class="btn-link" data-action="weight-goal">${goal ? 'Objectif : ' + kg(goal) : 'Fixer un objectif'}</button></header>
        <form class="weight-form" data-who="${who}">
          <label class="field"><span class="field-label">Date</span><input type="date" name="date" value="${today}" max="${today}"></label>
          <label class="field"><span class="field-label">Poids (kg)</span><input type="text" inputmode="decimal" name="kg" value="${mapOf(who)[today] ? C.fmtNum(mapOf(who)[today].kg) : ''}" placeholder="${st.last ? C.fmtNum(st.last.kg) : 'Ex. : 64,2'}" autocomplete="off"></label>
          <button type="submit" class="btn btn-primary">Noter</button>
        </form>
        ${st.avg7 != null ? `<div class="kpis kpis-3">
          <div class="kpi"><span class="kpi-label">Moyenne sur 7 jours</span><span class="kpi-value">${kg(st.avg7)}</span>${trend ? `<span class="kpi-sub">${trend}</span>` : ''}</div>
          <div class="kpi"><span class="kpi-label">Dernière pesée</span><span class="kpi-value">${kg(st.last.kg)}</span><span class="kpi-sub">${U.esc(U.relDay(st.last.date))}</span></div>
          ${st.toGoal != null ? `<div class="kpi"><span class="kpi-label">Écart à l’objectif</span><span class="kpi-value">${st.toGoal === 0 ? 'atteint' : kg(Math.abs(st.toGoal))}</span><span class="kpi-sub">${st.toGoal > 0 ? 'au-dessus, en moyenne' : st.toGoal < 0 ? 'en dessous, en moyenne' : ''}</span></div>` : ''}
        </div>` : ''}
        ${recent.length ? `<div class="w-last" aria-label="Mes dernières pesées">${recent.slice(-8).reverse().map((x) => `<span class="w-last-i"><small>${U.esc(U.cap(U.fmtShort(x.date)))}</small><b>${C.fmtNum(x.kg)}</b></span>`).join('')}</div>` : ''}
        ${series.length >= 2 ? `<div class="ch-wrap">${C.weight(series, goal)}<span class="ch-tip" hidden></span></div>
          <p class="chart-legend"><span>Survole ou touche un point pour lire la pesée</span><span><i class="lg-line"></i>Moyenne sur 7 jours</span><span><i class="lg-dot"></i>Pesées</span>${goal ? '<span><i class="lg-dash"></i>Objectif</span>' : ''}</p>`
          : '<p class="muted">La courbe apparaît dès la deuxième pesée.</p>'}
        ${recent.length ? `<details class="proj-tasks"><summary>Tout l’historique, modifier ou supprimer (${recent.length})</summary><ul class="mini-list">${recent.slice().reverse().slice(0, 60).map((x) => `<li><span class="mini-time">${U.esc(U.fmtDM(x.date))}</span><span>${kg(x.kg)}</span>${x.demo ? ui.demoBadge(x) : ''}
          <button type="button" class="icon-btn" data-action="weight-del" data-date="${x.date}" aria-label="Supprimer la pesée du ${U.esc(U.fmtDM(x.date))}">${ui.icon('trash')}</button></li>`).join('')}</ul></details>` : ''}
        <label class="check small"><input type="checkbox" ${wb().showWeightOnHome ? 'checked' : ''} data-change="wb-toggle" data-k="showWeightOnHome"><span>Proposer la pesée sur l’accueil</span></label>
        <p class="field-hint">${ui.icon('info', 'ic-inline')} Le poids varie d’un jour à l’autre (eau, sel, cycle) : la moyenne sur 7 jours est plus parlante que la pesée du jour. Pesée facultative : un jour sans pesée ne compte pour rien.</p>
      </section>`;
  };

  const prev = QG.spaceExtras.bienetre;
  QG.spaceExtras.bienetre = (p) => card(S.state.settings.currentPerson) + prev(p);

  // Formulaires (accueil et Bien-être) : délégation globale, une seule fois.
  document.addEventListener('submit', (e) => {
    const f = e.target.closest && e.target.closest('.weight-form'); if (!f) return;
    e.preventDefault();
    const d = ui.formData(f);
    const date = d.date && U.isISODate(d.date) && d.date <= U.today() ? d.date : U.today();
    save(f.dataset.who, date, d.kg);
  });
  QG.actions['weight-del'] = (el) => {
    const m = mapOf(S.state.settings.currentPerson); const v = m[el.dataset.date]; if (!v) return;
    delete m[el.dataset.date]; S.commit();
    ui.toast('Pesée supprimée', 'success', { label: 'Annuler', run: () => { m[el.dataset.date] = v; S.commit(); } });
  };
  QG.actions['weight-goal'] = () => {
    const who = S.state.settings.currentPerson; const g = wb().weightGoal[who];
    ui.modal({ title: 'Objectif de poids', body: ui.field('Objectif (kg)', `<input type="text" inputmode="decimal" id="w-goal" value="${g ? C.fmtNum(g) : ''}" placeholder="Laisse vide pour ne pas en avoir">`, 'Facultatif. Il sert seulement à tracer une ligne de repère sur la courbe.'),
      actions: [{ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: (m) => {
        const raw = m.querySelector('#w-goal').value.trim();
        if (!raw) { delete wb().weightGoal[who]; S.commit(); return true; }
        const v = W.parseKg(raw); if (v == null) { ui.toast('Indique un poids en kilos.', 'error'); return false; }
        wb().weightGoal[who] = v; S.commit(); ui.toast('Objectif enregistré', 'success'); return true; } }] });
  };
})(window.QG);

// Bulle de lecture sur la courbe de poids (survol à la souris, toucher sur téléphone).
(function () {
  const show = (pt) => {
    const wrap = pt.closest('.ch-wrap'); if (!wrap) return; const tip = wrap.querySelector('.ch-tip');
    const r = pt.getBoundingClientRect(); const w = wrap.getBoundingClientRect();
    tip.textContent = pt.dataset.tip; tip.hidden = false;
    tip.style.left = Math.min(Math.max(r.left + r.width / 2 - w.left, 60), w.width - 60) + 'px'; tip.style.top = (r.top - w.top - 8) + 'px';
    wrap.querySelectorAll('.ch-pt.on').forEach((x) => x.classList.remove('on')); pt.classList.add('on');
  };
  ['mouseover', 'focusin', 'click'].forEach((ev) => document.addEventListener(ev, (e) => { const pt = e.target.closest && e.target.closest('.ch-pt[data-tip]'); if (pt) show(pt); }));
  document.addEventListener('mouseout', (e) => { const pt = e.target.closest && e.target.closest('.ch-pt[data-tip]'); if (pt && e.type === 'mouseout' && !pt.contains(e.relatedTarget)) { const t = pt.closest('.ch-wrap'); if (t && matchMedia('(hover: hover)').matches) { t.querySelector('.ch-tip').hidden = true; pt.classList.remove('on'); } } });
})();
