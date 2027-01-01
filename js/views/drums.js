/* Mon QG — carte « Batterie » : dans les Finances, et seule dans sa page pour le conjoint. */
(function (QG) {
  'use strict';
  const { U, store: S, ui, drums: B } = QG;
  const card = (params, link) => {
    const month = /^\d{4}-\d{2}$/.test(params.bmois || '') ? params.bmois : U.today().slice(0, 7); const r = B.month(S.state, month);
    const go = (n) => link(U.addMonths(month + '-01', n).slice(0, 7)); const pl = (n) => `${n} séance${n > 1 ? 's' : ''}`;
    return `<section class="card horse-card drum-card"><div class="card-head"><h2>${ui.icon('drum')}Batterie</h2>
        <div class="nav-arrows"><a class="icon-btn" href="${go(-1)}" aria-label="Batterie : mois précédent">${ui.icon('chevronLeft')}</a><span class="horse-month">${U.esc(U.fmtMonth(month + '-01'))}</span><a class="icon-btn" href="${go(1)}" aria-label="Batterie : mois suivant">${ui.icon('chevronRight')}</a></div></div>
      <div class="horse-total ${r.paid ? 'is-paid' : ''}"><span class="horse-big">${U.fmtEuro(r.total)}</span><span class="horse-sub">${pl(r.count)} × ${U.fmtEuro(r.price)}${r.planned ? `<br>+ ${r.planned} à venir (${U.fmtEuro(r.plannedTotal)})` : ''}</span>
        <label class="horse-paid"><input type="checkbox" data-change="drum-paid" data-month="${month}" ${r.paid ? 'checked' : ''}><span>${r.paid ? 'Réglé' : 'À régler'}</span></label></div>
      ${r.list.length ? `<ul class="drum-list">${r.list.map((x) => `<li class="${x.off ? 'is-off' : ''}"><span><b>${U.esc(U.cap(U.fmtShort(x.date)))}</b>${x.start ? ` · ${U.esc(x.start.replace(':', ' h '))}` : ''}<small>${x.off ? 'retirée, non comptée' : x.past ? 'comptée' : 'prévue'}</small></span>
          ${x.series ? `<button type="button" class="btn ${x.off ? 'btn-soft' : 'btn-ghost'} btn-sm" data-action="drum-off" data-id="${U.esc(x.id)}" data-date="${x.date}">${x.off ? 'Remettre' : 'Pas de séance'}</button>` : `<button type="button" class="btn btn-ghost btn-sm" data-action="${x.task ? 'task-edit' : 'event-edit'}" data-id="${U.esc(x.id)}" data-date="${x.date}">Modifier</button>`}</li>`).join('')}</ul>`
        : B.events(S.state).length ? '<p class="muted">Aucune séance ce mois-ci.</p>' : `<button type="button" class="btn btn-soft" data-action="drum-create">${ui.icon('plus')}Mettre la batterie dans l’agenda, le lundi à 17 h 30</button>`}
      <button type="button" class="btn btn-soft btn-sm drum-add" data-action="drum-add" data-month="${month}">${ui.icon('plus')}Ajouter une séance</button>
      <label class="drum-price">Prix d’une séance <input type="number" min="0" step="0.5" value="${r.price}" data-change="drum-price" aria-label="Prix d’une séance de batterie"> €</label>
      ${(() => { const e = B.series(S.state)[0]; if (!e) return ''; const z = (e.recurrence.hol || {}).zone || '';
        return `<label class="drum-hol">Pendant les vacances scolaires ${ui.select('z', [{ value: '', label: 'Il y a batterie' }].concat(['A', 'B', 'C'].map((x) => ({ value: x, label: `Pas de batterie (zone ${x})` }))), z, 'data-change="drum-hol" aria-label="Batterie pendant les vacances scolaires"')}</label>`; })()}</section>`;
  };
  QG.drumCard = (p) => card(p, (m) => `#/finances?${p.mois ? `mois=${p.mois}&` : ''}bmois=${m}`);
  QG.views.batterie = { render: (p) => `${ui.pageHead({ eyebrow: 'le lundi', title: 'Batterie' })}${card(p, (m) => `#/batterie?bmois=${m}`)}` };
  QG.drumOff = (id, d) => { const off = B.toggle(S.state, id, d); if (off == null) return; S.commit(); ui.toast(off ? `Séance du ${U.fmtDM(d)} retirée` : `Séance du ${U.fmtDM(d)} remise`, 'success', off ? { label: 'Annuler', run: () => { B.toggle(S.state, id, d); S.commit(); } } : null); };
  QG.actions['drum-off'] = (el) => QG.drumOff(el.dataset.id, el.dataset.date);
  QG.actions['drum-add'] = (el) => {
    const m = el.dataset.month, t = U.today(); const page = QG.route.name;
    ui.modal({ title: 'Ajouter une séance de batterie', body: `<form class="form-grid"><label class="field"><span class="field-label">Quel jour</span><input type="date" name="d" value="${t.slice(0, 7) === m ? t : m + '-01'}"></label><label class="field"><span class="field-label">À quelle heure</span><input type="time" name="h" value="17:30"></label></form>`,
      actions: [{ label: 'Annuler' }, { label: 'Ajouter', kind: 'primary', run: (r) => { const d = ui.formData(r); if (!U.isISODate(d.d)) { ui.toast('Choisis un jour.', 'error'); return false; } if (!B.addOne(S.state, d.d, d.h)) { ui.toast('Cette séance est déjà notée.', 'info'); return false; } S.commit(); ui.toast(`Séance du ${U.fmtDM(d.d)} ajoutée`, 'success'); QG.go(page, { bmois: d.d.slice(0, 7) }); return true; } }] });
  };
  QG.actions['drum-create'] = () => { B.create(S.state); S.commit(); };
  QG.actions['drum-paid'] = (el) => { const paid = Object.assign({}, B.get(S.state).paid); if (el.checked) paid[el.dataset.month] = true; else delete paid[el.dataset.month]; B.set(S.state, { paid }); S.commit(); };
  QG.actions['drum-hol'] = (el) => { B.setHol(S.state, el.value); S.commit(); ui.toast(el.value ? 'Plus de batterie pendant les vacances scolaires' : 'Batterie maintenue pendant les vacances', 'success'); };
  QG.actions['drum-price'] = (el) => { const v = parseFloat(el.value); if (!(v >= 0)) { QG.render(); return; } B.set(S.state, { price: v }); S.commit(); };
})(window.QG);
