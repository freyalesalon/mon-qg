/* Mon QG — « Organise pour moi » : j'écris directement dans le bandeau (accueil), Mon QG répartit,
   l'aperçu s'affiche juste en dessous (pas de fenêtre), je corrige, j'ajoute. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, O = QG.organize;
  const PERIODS = [['jour', 'Journée'], ['semaine', 'Semaine'], ['mois', 'Mois']];
  const state = { text: '', period: 'jour', res: null };   // brouillon gardé tant que l'appli est ouverte

  const dayLabel = (d, today) => (d === today ? 'Aujourd’hui' : d === U.addDays(today, 1) ? 'Demain' : U.cap(U.fmtShort(d)));

  const previewHtml = (res) => {
    const st = S.state; const today = U.today();
    const dayOpts = (cur) => { const set = new Set(res.days.concat(cur ? [cur] : [])); return [...set].sort().map((d) => `<option value="${d}" ${d === cur ? 'selected' : ''}>${U.esc(dayLabel(d, today))}</option>`).join(''); };
    const domOpts = (cur) => `<option value="">— domaine —</option>` + st.settings.domains.map((d) => `<option value="${d.id}" ${d.id === cur ? 'selected' : ''}>${U.esc(d.name)}</option>`).join('');
    const ppl = (cur, fam) => `<option value="__famille" ${fam ? 'selected' : ''}>Famille (tous)</option>` + st.settings.people.map((p) => `<option value="${p.id}" ${!fam && p.id === cur ? 'selected' : ''}>${U.esc(p.name)}</option>`).join('');
    const byDay = {};
    res.items.forEach((it, i) => { (byDay[it.date] = byDay[it.date] || []).push([it, i]); });
    return `<div class="org-prev-wrap"><p class="org-prev-lead">Voilà ce que je te propose. Change ce que tu veux, décoche ce que tu ne gardes pas.</p>
      <div class="org-prev">${Object.keys(byDay).sort().map((d) => `<section class="org-day"><h3>${U.esc(dayLabel(d, today))}</h3><ul>${byDay[d].map(([it, i]) => `
        <li class="org-item ${it.kind}" data-i="${i}">
          <label class="org-keep"><input type="checkbox" checked aria-label="Garder : ${U.esc(it.title)}"></label>
          <span class="org-kind" title="${it.kind === 'event' ? 'Rendez-vous' : 'Tâche'}">${ui.icon(it.kind === 'event' ? 'calendar' : 'check')}</span>
          <input class="org-title" type="text" value="${U.esc(it.title)}" aria-label="Titre">
          <span class="org-meta">${it.start ? `<b>${it.start}–${it.end}</b>` : ''}${it.durationMin && !it.start ? `<span>${U.esc(U.fmtDuration(it.durationMin))}</span>` : ''}${it.auto ? '<span class="org-auto">placée pour toi</span>' : ''}</span>
          <select class="org-day-sel" aria-label="Jour">${dayOpts(it.date)}</select>
          <select class="org-dom" aria-label="Domaine">${domOpts(it.domainId)}</select>
          <select class="org-who" aria-label="Qui">${ppl(it.ownerId, it.family)}</select>
        </li>`).join('')}</ul></section>`).join('')}</div>
      <div class="org-prev-actions"><button type="button" class="btn btn-ghost" data-action="org-cancel">Annuler</button><button type="button" class="btn btn-primary" data-action="org-go">${ui.icon('check')}Ajouter à mon planning</button></div></div>`;
  };

  // Bandeau noir de l'accueil : on écrit directement dedans.
  QG.organizeBar = () => `<section class="org-bar" aria-label="Organise pour moi">
      <div class="org-row"><span class="org-ic">${ui.icon('sparkle')}</span>
        <div class="org-field"><b>Organise pour moi</b>
          <textarea class="org-input" rows="1" placeholder="Écris ce que tu prévois, une chose par ligne : « demain 14h dentiste Léo », « poser les étagères samedi pendant 2h »…" aria-label="Ce que je prévois">${U.esc(state.text)}</textarea></div>
        <div class="org-per" role="radiogroup" aria-label="Période">${PERIODS.map(([v, l]) => `<label><input type="radio" name="org-per" value="${v}" ${state.period === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
        <button type="button" class="org-send" data-action="org-run" aria-label="Organiser">${ui.icon('arrowRight')}</button></div>
      ${state.res ? previewHtml(state.res) : ''}
    </section>`;

  const grow = (ta) => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 260) + 'px'; };
  QG.organizeMount = (root) => {
    const bar = root.querySelector('.org-bar'); if (!bar) return;
    const ta = bar.querySelector('.org-input');
    grow(ta);
    ta.addEventListener('input', () => { state.text = ta.value; grow(ta); });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); QG.actions['org-run'](); } });
    bar.querySelectorAll('[name=org-per]').forEach((r) => r.addEventListener('change', () => { state.period = r.value; if (state.res) QG.actions['org-run'](); }));
  };

  const run = (text, period) => O.organize(S.state, text, { period, who: S.state.settings.currentPerson || 'moi' });
  QG.actions['org-run'] = () => {
    if (!state.text.trim()) { ui.toast('Écris au moins une chose dans le bandeau.', 'error'); const i = document.querySelector('.org-input'); if (i) i.focus(); return; }
    const res = run(state.text, state.period);
    if (!res.items.length) { ui.toast('Je n’ai rien trouvé à organiser.', 'error'); return; }
    state.res = res; QG.render();
    setTimeout(() => { const p = document.querySelector('.org-prev-wrap'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 30);
  };
  QG.actions['org-cancel'] = () => { state.res = null; QG.render(); };
  const collect = (scope, res) => {
    scope.querySelectorAll('.org-item').forEach((li) => { const it = res.items[+li.dataset.i];
      it.skip = !li.querySelector('.org-keep input').checked; it.title = li.querySelector('.org-title').value.trim() || it.title;
      it.date = li.querySelector('.org-day-sel').value; it.domainId = li.querySelector('.org-dom').value || null;
      const w = li.querySelector('.org-who').value; const me = S.state.settings.currentPerson || 'moi';
      if (w === '__famille') { it.ownerId = me; it.who = [me].concat(S.state.settings.people.map((p) => p.id).filter((x) => x !== me)); }
      else if (w !== it.ownerId || it.family) { it.ownerId = w; it.who = [w]; } });
    const r = O.apply(S.state, res.items);
    ui.toast(`${r.tasks} tâche${r.tasks > 1 ? 's' : ''} et ${r.events} rendez-vous ajoutés à ton planning`, 'success');
  };
  QG.actions['org-go'] = (el) => { const res = state.res; if (!res) return; const scope = el.closest('.org-bar');
    state.res = null; state.text = ''; collect(scope, res); };

  // Bouton du planner : même chose dans une fenêtre (le planner n'a pas de bandeau).
  QG.actions['organize-open'] = () => {
    let res = null;
    ui.modal({ title: 'Organise pour moi', wide: true,
      body: `<div class="org-per org-per-light" role="radiogroup" aria-label="Période">${PERIODS.map(([v, l]) => `<label><input type="radio" name="per" value="${v}" ${state.period === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
        <textarea class="org-text" rows="8" placeholder="Une chose par ligne :&#10;demain 14h dentiste Léo&#10;poser les étagères pendant 2h&#10;Alex : réparer la porte du garage samedi">${U.esc(state.text)}</textarea>
        <div class="org-modal-prev"></div>`,
      onMount: (m) => { const t = m.querySelector('.org-text'); t.addEventListener('input', () => { state.text = t.value; }); m.querySelectorAll('[name=per]').forEach((r) => r.addEventListener('change', () => { state.period = r.value; })); },
      actions: [{ label: 'Fermer' }, { label: 'Organiser', kind: 'primary', run: (m) => {
        if (res) { collect(m, res); state.text = ''; return true; }
        if (!state.text.trim()) { ui.toast('Écris au moins une chose.', 'error'); return false; }
        res = run(state.text, state.period); if (!res.items.length) { res = null; ui.toast('Je n’ai rien trouvé à organiser.', 'error'); return false; }
        m.querySelector('.org-modal-prev').innerHTML = previewHtml(res).replace(/<div class="org-prev-actions">[\s\S]*?<\/div><\/div>$/, '</div>');
        const b = m.querySelector('.modal-foot .btn-primary'); if (b) b.textContent = 'Ajouter à mon planning';
        return false; } }] });
  };
})(window.QG);
