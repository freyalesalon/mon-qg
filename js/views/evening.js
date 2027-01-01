/* Mon QG — checklist du soir : visible sur l'accueil de 20 h à 4 h, remise à zéro chaque jour, sans historique.
   wellbeing.evening[personne] = { on, items: ['…'], done: { d: 'AAAA-MM-JJ', l: ['…'] } } (privé) */
(function (QG) {
  'use strict';
  const { U, store: S, ui } = QG;
  const N = { DEFAULT: ['Regarder demain', 'Sortir ce qu’il faut du congélateur', 'Préparer les affaires', 'Mettre le téléphone à charger loin du lit'], MAX: 8 };
  const cur = () => S.state.settings.currentPerson;
  N.get = (who) => { const w = S.state.wellbeing; w.evening = w.evening || {}; return Object.assign({ on: who === 'moi', items: N.DEFAULT, done: {} }, w.evening[who]); };
  // Le jour dont c'est le soir (après minuit, c'est encore la veille), ou null en journée.
  N.night = () => { const m = U.nowMin(); return m >= 20 * 60 ? U.today() : m < 4 * 60 ? U.addDays(U.today(), -1) : null; };
  const ticked = (m, d) => (m.done.d === d ? m.done.l || [] : []);
  const put = (who, patch) => { const m = N.get(who); S.state.wellbeing.evening[who] = Object.assign({}, m, patch); S.commit(); };
  const tomorrow = (who, d) => {
    const n = U.addDays(d, 1); const ev = QG.recur.eventsOn(S.state, n, who).filter((e) => !e.blocked); const t = ev.find((e) => !e.allDay && e.start);
    return `${ev.length ? U.plural(ev.length, 'rendez-vous', 'rendez-vous') : 'aucun rendez-vous'}${t ? `, le premier à ${t.start.replace(/^0/, '').replace(':', ' h ').replace(/ 00$/, '')}` : ''}`;
  };
  N.home = (who) => {
    const d = N.night(); const m = N.get(who); if (!d || !m.on || !m.items.length) return '';
    const l = ticked(m, d); const all = m.items.every((t) => l.includes(t));
    return `<section class="card ev-card ${all ? 'is-all' : ''}" aria-label="Ma checklist du soir"><header class="card-head"><h2>${ui.icon('moon')}${all ? 'Tout est prêt, bonne nuit' : 'Avant d’aller dormir'}</h2><button type="button" class="btn-link small" data-action="ev-edit">Modifier</button></header>
      <ul class="ev-list">${m.items.map((t, i) => { const on = l.includes(t); return `<li><button type="button" class="ev-i ${on ? 'is-on' : ''}" data-action="ev-tick" data-i="${i}" aria-pressed="${on}"><span class="ev-c">${on ? ui.icon('check') : ''}</span><span>${U.esc(t)}</span></button>${/demain/i.test(t) ? `<a class="ev-next" href="#/aujourdhui?vue=jour&date=${U.addDays(d, 1)}">${U.esc(tomorrow(who, d))}</a>` : ''}</li>`; }).join('')}</ul></section>`;
  };
  N.card = (who) => { const m = N.get(who); return `<section class="card ev-set"><header class="card-head"><h2>${ui.icon('moon')}Ma checklist du soir</h2></header>
      ${m.on ? `<p class="muted">Sur ton accueil à partir de 20 h : ${m.items.map(U.esc).join(' · ')}</p><button type="button" class="btn btn-soft btn-sm" data-action="ev-edit">${ui.icon('edit')}Modifier</button>` : '<button type="button" class="btn btn-soft" data-action="ev-on">L’afficher le soir</button>'}</section>`; };
  QG.actions['ev-tick'] = (el) => { const who = cur(); const d = N.night(); const m = N.get(who); const t = m.items[+el.dataset.i]; if (!d || !t) { QG.render(); return; } const l = ticked(m, d); put(who, { done: { d, l: l.includes(t) ? l.filter((x) => x !== t) : l.concat(t) } }); };
  QG.actions['ev-on'] = () => { const m = N.get(cur()); put(cur(), { on: true, items: m.items.length ? m.items : N.DEFAULT }); };
  QG.actions['ev-edit'] = () => {
    const who = cur();
    ui.modal({ title: 'Ma checklist du soir', body: `<form><label class="field"><span class="field-label">Une case par ligne (${N.MAX} au maximum)</span><textarea name="t" rows="6">${U.esc(N.get(who).items.join('\n'))}</textarea></label></form>`,
      actions: [{ label: 'Ne plus afficher', kind: 'danger-ghost', run: () => { put(who, { on: false }); ui.toast('Checklist masquée. Tu la retrouves dans Bien-être.'); return true; } }, { label: 'Annuler' },
        { label: 'Enregistrer', kind: 'primary', run: (m) => { const l = Array.from(new Set(ui.formData(m).t.split('\n').map((x) => x.trim()).filter(Boolean))); if (!l.length) { ui.toast('Écris au moins une ligne.', 'error'); return false; } if (l.length > N.MAX) { ui.toast(`${N.MAX} cases au maximum : au-delà, on ne la fait plus.`, 'error'); return false; } put(who, { items: l }); return true; } }] });
  };
  const prev = QG.spaceExtras.bienetre;
  QG.spaceExtras.bienetre = (p) => prev(p) + N.card(cur());
  QG.evening = N;
})(window.QG);
