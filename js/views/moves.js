/* Mon QG — bouger un peu : renforcement et marche, quelques fois par semaine. Ni série, ni rappel de ce qui n'a pas été fait.
   wellbeing.moves[personne] = { on, goals: { renfo, marche }, log: { date: { renfo: 1, marche: 1 } } } (privé) */
(function (QG) {
  'use strict';
  const { U, store: S, ui } = QG;
  const KINDS = [['renfo', 'Renfo', 'dumbbell'], ['marche', 'Marche', 'steps']];
  const TINY = [['Assis-debout', 'sur une chaise, sans t’aider des mains si tu peux'], ['Pompes contre un mur', 'plus tu recules les pieds, plus c’est dur'], ['Pont', 'sur le dos, pieds au sol, tu montes le bassin'], ['Gainage sur les genoux', 'dos droit, sans bloquer ta respiration'], ['Omoplates', 'bras le long du corps, tu les serres 5 secondes et tu relâches']];
  const M = {};
  M.get = (who) => { const w = S.state.wellbeing; w.moves = w.moves || {}; const m = w.moves[who] || {}; return Object.assign({ on: who === 'moi', log: {} }, m, { goals: Object.assign({ renfo: 2, marche: 2 }, m.goals) }); };
  const put = (who, m) => { S.state.wellbeing.moves[who] = m; S.commit(); };
  M.count = (who, k, date) => { const a = U.startOfWeek(date); const l = M.get(who).log; let n = 0; for (let i = 0; i < 7; i++) if ((l[U.addDays(a, i)] || {})[k]) n++; return n; };
  const sub = (who, k) => { const n = M.count(who, k, U.today()); const g = M.get(who).goals[k]; return n >= g ? 'c’est bon' : `${n} sur ${g}`; };
  // Accueil : deux ronds à côté des routines du jour.
  M.home = (who) => (!M.get(who).on ? '' : KINDS.map(([k, t, ic]) => { const on = !!(M.get(who).log[U.today()] || {})[k];
    return `<li class="hab ${on ? 'is-done' : ''}"><button type="button" class="hab-b" data-action="move-day" data-k="${k}" data-date="${U.today()}" aria-pressed="${on}" aria-label="${t} : fait aujourd’hui">${ui.icon(on ? 'check' : ic)}</button><a class="hab-l" href="#/bienetre?bloc=bouger">${t}</a><span class="hab-who">${sub(who, k)}</span></li>`; }).join(''));
  M.card = (who) => {
    const m = M.get(who); const today = U.today(); const a = U.startOfWeek(today);
    if (!m.on) return `<section class="card mv"><header class="card-head"><h2>${ui.icon('steps')}Bouger un peu</h2></header><button type="button" class="btn btn-soft" data-action="move-on" data-on="1">Afficher le renfo et la marche</button></section>`;
    return `<section class="card mv"><header class="card-head"><h2>${ui.icon('steps')}Bouger un peu</h2><span class="muted small">cette semaine</span></header>
      ${KINDS.map(([k, t, ic]) => `<div class="mv-row"><span class="mv-t">${ui.icon(ic)}<b>${t}</b><small>${sub(who, k)}</small></span>
        <span class="mv-days">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = U.addDays(a, i); const on = !!(m.log[d] || {})[k]; return `<button type="button" class="mv-d ${on ? 'is-on' : ''} ${d === today ? 'is-today' : ''}" data-action="move-day" data-k="${k}" data-date="${d}" aria-pressed="${on}" aria-label="${t}, ${U.esc(U.fmtDay(d))}" ${d > today ? 'disabled' : ''}>${on ? ui.icon('check') : U.WEEKDAYS[U.weekday(d)][0].toUpperCase()}</button>`; }).join('')}</span>
        <label class="mv-g">par semaine ${ui.select('', [1, 2, 3, 4, 5].map((n) => ({ value: n, label: n + ' fois' })), m.goals[k], `data-change="move-goal" data-k="${k}" aria-label="${t} : combien de fois par semaine"`)}</label></div>`).join('')}
      <details class="mv-tiny"><summary>${ui.icon('bolt')}La version flemme : 5 minutes, en chaussettes</summary>
        <p class="muted">Une minute chacun, à ton rythme. Ça compte comme un renfo.</p><ol>${TINY.map(([n, h]) => `<li><b>${n}</b> : ${h}</li>`).join('')}</ol>
        <p class="muted">Pour la marche, 10 minutes suffisent pour cocher.</p>
        <p class="field-hint">Exercices courants, non personnalisés. Arrête si ça fait mal ; en cas de blessure ou de grossesse, demande d’abord à un pro de santé.</p></details>
      <button type="button" class="btn-link small" data-action="move-on" data-on="">Ne plus afficher</button></section>`;
  };
  const cur = () => S.state.settings.currentPerson;
  QG.actions['move-day'] = (el) => { const who = cur(); const m = M.get(who); const d = el.dataset.date; const day = Object.assign({}, m.log[d]); if (day[el.dataset.k]) delete day[el.dataset.k]; else day[el.dataset.k] = 1; m.log = Object.assign({}, m.log, { [d]: day }); if (!Object.keys(day).length) delete m.log[d]; put(who, m); };
  QG.actions['move-goal'] = (el) => { const who = cur(); const m = M.get(who); m.goals[el.dataset.k] = +el.value; put(who, m); };
  QG.actions['move-on'] = (el) => { const who = cur(); const m = M.get(who); m.on = !!el.dataset.on; put(who, m); };
  const prev = QG.spaceExtras.bienetre;
  QG.spaceExtras.bienetre = (p) => (p.bloc === 'bouger' ? M.card(cur()) + prev(p) : prev(p) + M.card(cur()));
  QG.moves = M;
})(window.QG);
