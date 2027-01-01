/* Mon QG — Famille : anniversaires.
   Un anniversaire est un rendez-vous « toute la journée » répété chaque année (marqué birthday) :
   il apparaît donc tout seul dans l'agenda, l'accueil et le programme, sans double saisie. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store;
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  const list = () => S.state.events.filter((e) => e.birthday);
  // Prochaine date (AAAA-MM-JJ) et âge fêté ce jour-là.
  const next = (e) => {
    const today = U.today(); const y = +today.slice(0, 4); const md = e.date.slice(5);
    let d = `${y}-${md}`;
    if (md === '02-29' && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0))) d = `${y}-02-28`;
    if (d < today) d = `${y + 1}-${md === '02-29' ? '02-28' : md}`;
    const year = e.birthday.year; const age = year ? +d.slice(0, 4) - year : null;
    const days = Math.round((Date.parse(d) - Date.parse(today)) / 86400000);
    return { d, age, days };
  };

  QG.spaceExtras = QG.spaceExtras || {};
  QG.spaceExtras.famille = () => {
    const items = list().map((e) => Object.assign({ e }, next(e))).sort((a, b) => a.d.localeCompare(b.d));
    const when = (x) => x.days === 0 ? 'Aujourd’hui !' : x.days === 1 ? 'Demain' : x.days < 31 ? `Dans ${x.days} jours` : U.fmtShort(x.d);
    return `<section class="card bday-card">
      <div class="card-head"><h2>${ui.icon('cake')}Anniversaires</h2>
        <button type="button" class="btn btn-soft btn-sm" data-action="bday-add">${ui.icon('plus')}Ajouter</button></div>
      ${items.length ? `<ul class="bday-list">${items.map((x) => `<li class="${x.days <= 7 ? 'is-soon' : ''}">
          <span class="bday-date"><b>${+x.d.slice(8)}</b><small>${['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][+x.d.slice(5, 7) - 1]}</small></span>
          <span class="bday-who"><b>${U.esc(x.e.birthday.name)}</b><small>${x.age ? `${x.age} ans · ` : ''}${when(x)}</small></span>
          <button type="button" class="icon-btn" data-action="bday-edit" data-id="${x.e.id}" aria-label="Modifier l’anniversaire de ${U.esc(x.e.birthday.name)}">${ui.icon('edit')}</button>
        </li>`).join('')}</ul>`
        : `<p class="empty-soft">${ui.icon('gift')}Ajoute les anniversaires de tes proches : ils apparaîtront chaque année dans ton agenda et sur l’accueil.</p>`}
    </section>`;
  };

  const editor = (id) => {
    const e = id ? S.event(id) : null; const b = e ? e.birthday : { name: '', year: null };
    const people = S.state.settings.people;
    ui.modal({
      title: e ? 'Modifier l’anniversaire' : 'Nouvel anniversaire',
      body: `<form class="form-grid" id="bday-form">
        <label class="field span-2"><span class="field-label">Prénom *</span><input type="text" name="name" value="${U.esc(b.name)}" required autocomplete="off" placeholder="Mamie, Julie, Tom…"></label>
        <label class="field"><span class="field-label">Jour *</span>${ui.select('day', Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })), e ? String(+e.date.slice(8)) : '1')}</label>
        <label class="field"><span class="field-label">Mois *</span>${ui.select('month', MOIS.map((m, i) => ({ value: String(i + 1), label: m })), e ? String(+e.date.slice(5, 7)) : String(+U.today().slice(5, 7)))}</label>
        <label class="field span-2"><span class="field-label">Année de naissance</span><input type="number" name="year" min="1900" max="${U.today().slice(0, 4)}" value="${b.year || ''}" placeholder="facultatif, pour afficher l’âge"></label>
        <fieldset class="field span-2 subfield"><legend class="field-label">Dans l’agenda de</legend>
          <div class="inline-checks">${people.map((pp) => `<label class="check"><input type="checkbox" name="who" data-multi="1" value="${pp.id}" ${(e ? e.who : people.filter((x) => !x.kid).map((x) => x.id)).includes(pp.id) ? 'checked' : ''}><span>${U.esc(pp.name)}</span></label>`).join('')}</div></fieldset>
      </form>`,
      actions: [].concat(e ? [{ label: 'Supprimer', kind: 'danger-ghost', run: () => { S.state.events = S.state.events.filter((x) => x.id !== e.id); S.commit(); ui.toast('Anniversaire supprimé'); } }] : [],
        [{ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: (m) => {
          const d = ui.formData(m); const name = (d.name || '').trim();
          if (!name) { ui.toast('Le prénom est obligatoire.', 'error'); return false; }
          const day = +d.day, month = +d.month, year = d.year ? +d.year : null;
          const max = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
          if (day > max) { ui.toast(`Le ${day} ${MOIS[month - 1]} n’existe pas.`, 'error'); return false; }
          const base = `${year || 2000}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const patch = { title: `Anniversaire ${/^[aeiouyhàâéèêëîïôöûü]/i.test(name) ? 'd’' : 'de '}${name}`, date: base, allDay: true, start: null, end: null, domainId: 'famille',
            who: (d.who || []).length ? d.who : [S.state.settings.people[0].id], recurrence: { freq: 'yearly', interval: 1, weekdays: [], until: null },
            birthday: { name, year }, color: (e && e.color) || '#C9849B', demo: false };
          if (e) Object.assign(e, patch); else S.state.events.push(S.normEvent(Object.assign(patch, { id: U.uid('e') })));
          S.commit(); ui.toast(e ? 'Anniversaire modifié' : 'Anniversaire ajouté', 'success');
        } }]),
      onMount: (m) => { const f = m.querySelector('[name=name]'); if (f) f.focus(); }
    });
  };
  QG.actions['bday-add'] = () => editor(null);
  QG.actions['bday-edit'] = (el) => editor(el.dataset.id);
  QG.birthdays = { list, next };
})(window.QG);
