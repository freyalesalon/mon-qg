/* Mon QG — journal des repas (Bien-être).
   L’utilisatrice écrit ce qu'elle mange, repas par repas, avec les quantités si possible.
   Pour les calories : Mon QG prépare le journal + une consigne à coller dans ChatGPT ou Claude (pas d'IA payante intégrée).
   Les objectifs, boissons et pastilles des versions précédentes ne sont plus affichés, mais restent dans les données. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store;
  const MEALS = [
    ['petitdej', 'Petit-déjeuner', 'Ex. : 2 tartines de pain complet, beurre, un café au lait'],
    ['dejeuner', 'Déjeuner', 'Ex. : salade de lentilles (une assiette), un yaourt nature'],
    ['diner', 'Dîner', 'Ex. : soupe de légumes, omelette 2 œufs, un morceau de fromage'],
    ['encas', 'En-cas', 'Ex. : une pomme vers 16 h, 3 carrés de chocolat']
  ];
  const F = { day: null };
  const wb = () => S.state.wellbeing;
  const blank = () => ({ meals: {} });
  const entry = (who, date, create) => {
    wb().food = wb().food || {};
    const p = (wb().food[who] = wb().food[who] || {});
    if (!p[date] && create) p[date] = blank();
    return p[date] || blank();
  };
  const mealText = (e, k) => ((e.meals || {})[k] || '').trim();
  const mealNoted = (e, k) => !!mealText(e, k);
  const notedCount = (e) => MEALS.filter(([k]) => mealNoted(e, k)).length;
  // Un jour vide ne laisse pas de trace (les anciennes données : boissons, pastilles, cases, sont gardées).
  const clean = (who, date) => {
    const e = (wb().food[who] || {})[date]; if (!e) return;
    const old = Object.values(e.drinks || {}).some((n) => n > 0) || (e.other || '').trim() || Object.values(e.checks || {}).some(Boolean) || Object.values(e.tags || {}).some((l) => l && l.length);
    if (!notedCount(e) && !old) delete wb().food[who][date];
  };

  const card = () => {
    const who = S.state.settings.currentPerson; const today = U.today();
    const day = F.day && F.day <= today ? F.day : today;
    const e = entry(who, day, false);
    const week = Array.from({ length: 7 }, (_, i) => U.addDays(today, i - 6));
    return `
      <section class="card food-card" id="repas">
        <header class="card-head"><h2>${ui.icon('pot')}Mon journal des repas</h2>
          <div class="nav-arrows">
            <button type="button" class="icon-btn" data-action="food-day" data-d="${U.addDays(day, -1)}" aria-label="Jour précédent">${ui.icon('chevronLeft')}</button>
            ${day !== today ? `<button type="button" class="btn btn-soft btn-sm" data-action="food-day" data-d="${today}">Aujourd’hui</button>` : ''}
            <button type="button" class="icon-btn" data-action="food-day" data-d="${U.addDays(day, 1)}" ${day >= today ? 'disabled' : ''} aria-label="Jour suivant">${ui.icon('chevronRight')}</button>
          </div></header>
        <p class="food-date">${U.esc(U.cap(U.relDay(day)))} · ${U.esc(U.fmtDay(day))}</p>
        <div class="meal-grid">${MEALS.map(([k, label, ph]) => `<div class="meal-tile ${mealNoted(e, k) ? 'is-noted' : ''}">
            <label class="meal-head" for="fm-${k}"><strong>${label}</strong>${mealNoted(e, k) ? `<span class="meal-ok" aria-label="noté">${ui.icon('check')}</span>` : ''}</label>
            <textarea rows="3" id="fm-${k}" data-food-meal="${k}" data-date="${day}" placeholder="${ph}">${U.esc((e.meals || {})[k] || '')}</textarea>
          </div>`).join('')}</div>
        <p class="field-hint">${ui.icon('info', 'ic-inline')} Une ligne par aliment, avec la quantité quand tu peux (« 2 tranches », « une assiette », « 150 g ») : c’est ce qui permet d’estimer les calories ensuite. Enregistré automatiquement.</p>
        <div class="food-week" aria-label="Les 7 derniers jours">${week.map((d) => { const x = ((wb().food || {})[who] || {})[d] || blank(); const n = notedCount(x);
          return `<button type="button" class="food-wd ${d === day ? 'is-on' : ''}" data-action="food-day" data-d="${d}" title="${U.esc(U.fmtDay(d))} : ${n ? U.plural(n, 'repas noté', 'repas notés') : 'rien de noté'}">
            <span class="wd">${U.esc(U.WEEKDAYS[U.weekday(d)].slice(0, 3))}</span><span class="wd-n">${U.esc(U.fmtDM(d).split(' ')[0])}</span>
            <span class="meal-dots">${MEALS.map(([k]) => `<i class="${mealNoted(x, k) ? 'on' : ''}"></i>`).join('')}</span></button>`; }).join('')}</div>
        <div class="food-ai">
          <div><strong>Estimer les calories et voir quoi ajuster</strong>
            <p class="small muted">Mon QG prépare ton journal avec une consigne : tu le colles dans ChatGPT ou Claude, qui estime les calories et te propose des ajustements simples.</p></div>
          <div class="food-ai-btns">
            <button type="button" class="btn btn-soft btn-sm" data-action="food-ai" data-days="1" data-d="${day}">${ui.icon('copy')}Ce jour</button>
            <button type="button" class="btn btn-primary btn-sm" data-action="food-ai" data-days="7" data-d="${day}">${ui.icon('copy')}Les 7 derniers jours</button>
          </div>
        </div>
      </section>`;
  };

  // Journal + consigne pour une IA (aucune IA payante dans l'appli : on colle le texte soi-même).
  const aiText = (who, endDay, days) => {
    const list = Array.from({ length: days }, (_, i) => U.addDays(endDay, i - days + 1));
    const food = (wb().food || {})[who] || {};
    const body = list.map((d) => {
      const e = food[d] || blank();
      const lines = MEALS.filter(([k]) => mealNoted(e, k)).map(([k, label]) => `- ${label} : ${mealText(e, k).replace(/\n+/g, ' ; ')}`);
      return `${U.cap(U.fmtDay(d))}\n${lines.length ? lines.join('\n') : '- (rien de noté)'}`;
    }).join('\n\n');
    return `Voici mon journal alimentaire${days > 1 ? ` des ${days} derniers jours` : ''}.

1. Pour chaque repas, estime les calories (une fourchette) et dis quelles quantités tu as supposées quand je ne les ai pas précisées.
2. Donne le total approximatif par jour${days > 1 ? ' et la moyenne' : ''}.
3. Repère ce qui pèse le plus (calories, sucres, grignotage, manque de légumes ou de protéines…).
4. Propose 3 ajustements simples et réalistes pour moi, sans régime strict et sans jugement.
Ce sont des estimations, pas un avis médical. Les jours « rien de noté » ne sont pas à compter.

${body}`;
  };
  const copyText = (txt, area) => {
    const done = () => ui.toast('Copié : colle-le dans ChatGPT ou Claude', 'success');
    const fallback = () => { area.focus(); area.select(); try { document.execCommand('copy'); done(); } catch (e) { ui.toast('Sélectionne le texte et copie-le (Cmd + C).', 'info'); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback); else fallback();
  };
  QG.actions['food-ai'] = (el) => {
    const who = S.state.settings.currentPerson; const days = +el.dataset.days;
    const txt = aiText(who, el.dataset.d, days);
    ui.modal({ title: days > 1 ? 'Mes 7 derniers jours pour mon IA' : 'Ce jour pour mon IA', wide: true,
      body: `<p class="lead-text">Copie ce texte et colle-le dans ChatGPT ou Claude (de préférence dans ton projet « santé » s’il existe).</p>
        <textarea class="prompt-box" rows="16" readonly>${U.esc(txt)}</textarea>
        <p class="field-hint">L’IA donne des estimations : les quantités précises les rendent plus justes. Rien n’est envoyé par Mon QG.</p>`,
      actions: [{ label: 'Fermer' }, { label: 'Copier', kind: 'primary', run: (m) => { copyText(txt, m.querySelector('.prompt-box')); return false; } }] });
  };

  // Journal des repas retiré de Bien-être (v3.15, à la demande) : les notes déjà saisies restent dans les données.
  const prev = QG.spaceExtras.bienetre;
  if (false) QG.spaceExtras.bienetre = (p) => {
    const html = prev(p);
    // Placé juste après la carte « Ma pesée ».
    const i = html.indexOf('</section>');
    return i > -1 ? html.slice(0, i + 10) + card() + html.slice(i + 10) : card() + html;
  };

  QG.actions['food-day'] = (el) => { F.day = el.dataset.d; QG.render(); };
  // Accueil : un lien vers le carnet, avec les 4 repas en petites pastilles.
  QG.food = {
    MEALS, notedCount, aiText,
    homeLink: (who) => {
      const today = U.today(); const e = ((wb().food || {})[who] || {})[today] || blank();
      const n = notedCount(e);
      return `<a class="card card-link food-home" href="#/bienetre?bloc=repas">${ui.icon('pot')}
        <span><strong>Mon journal des repas</strong><span class="small muted">${n ? `${U.plural(n, 'repas noté', 'repas notés')} sur 4` : 'Rien de noté aujourd’hui'}</span></span>
        <span class="meal-dots home-dots" aria-hidden="true">${MEALS.map(([k]) => `<i class="${mealNoted(e, k) ? 'on' : ''}"></i>`).join('')}</span>
        ${ui.icon('arrowRight')}</a>`;
    }
  };
  const prevMount = QG.spaceMounts.bienetre;
  QG.spaceMounts.bienetre = (root, params) => {
    if (prevMount) prevMount(root, params);
    if (params && params.bloc === 'repas') { const el = root.querySelector('#repas'); if (el) el.scrollIntoView({ block: 'start' }); }
  };
  // Texte : enregistré en sortant du champ (sans redessiner la page pour ne pas perdre la saisie).
  document.addEventListener('change', (ev) => {
    const t = ev.target; if (!t.dataset || t.dataset.foodMeal == null) return;
    const who = S.state.settings.currentPerson; const e = entry(who, t.dataset.date, true);
    e.meals = e.meals || {}; e.meals[t.dataset.foodMeal] = t.value.trim();
    clean(who, t.dataset.date); S.commit({ silent: true });
    // Mise à jour discrète de l'affichage (sans tout redessiner, pour ne pas perdre le champ suivant).
    const on = !!t.value.trim(); const tile = t.closest('.meal-tile');
    if (tile) {
      tile.classList.toggle('is-noted', on);
      const head = tile.querySelector('.meal-head'); const ok = head.querySelector('.meal-ok');
      if (on && !ok) head.insertAdjacentHTML('beforeend', `<span class="meal-ok" aria-label="noté">${ui.icon('check')}</span>`);
      if (!on && ok) ok.remove();
    }
    const idx = MEALS.findIndex(([k]) => k === t.dataset.foodMeal);
    const dot = document.querySelectorAll(`.food-wd[data-d="${t.dataset.date}"] .meal-dots i`)[idx];
    if (dot) dot.classList.toggle('on', on);
    ui.toast('Enregistré', 'success');
  });
})(window.QG);
