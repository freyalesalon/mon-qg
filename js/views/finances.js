/* Mon QG — Finances : carte « Cheval » (séances du mois × tarif, d'après l'agenda). */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store;

  QG.spaceExtras = QG.spaceExtras || {};
  // Le panneau de réglages reste ouvert/fermé comme on l'a laissé (il serait sinon refermé à chaque enregistrement).
  document.addEventListener('toggle', (e) => { if (e.target.classList && e.target.classList.contains('horse-set')) QG.horseSetOpen = e.target.open; }, true);
  QG.spaceExtras.finances = (params) => sheetsCard() + horseCard(params) + QG.drumCard(params) + proCard();

  // ---------- Google Sheets (budget familial, Freya) + synthèse Freya (pro) ----------
  const SHEETS = [{ k: 'sheetUrl', label: 'Budget familial', add: 'Relier mon budget familial', icon: 'home' }, { k: 'sheetUrlPro', label: 'Freya (pro)', add: 'Relier mon fichier Freya', icon: 'sparkle' }];
  const sheetsCard = () => {
    const f = S.state.finance;
    return `<section class="card fin-sheets"><div class="card-head"><h2>${ui.icon('wallet')}Mes Google Sheets</h2></div>
      <div class="fin-links">${SHEETS.map((x) => (f[x.k]
        ? `<span class="fin-link"><a class="btn btn-primary" href="${U.esc(f[x.k])}" target="_blank" rel="noopener noreferrer">${ui.icon(x.icon)}${x.label}</a><button type="button" class="icon-btn" data-action="sheet-link" data-k="${x.k}" aria-label="Changer le lien : ${x.label}" title="Changer le lien">${ui.icon('edit')}</button></span>`
        : `<button type="button" class="btn btn-soft" data-action="sheet-link" data-k="${x.k}">${ui.icon('plus')}${x.add}</button>`)).join('')}</div></section>`;
  };
  const proCard = () => {
    const pro = S.defaultProDomain(); const m = pro && QG.business ? QG.business.month(S.state, pro, U.today().slice(0, 7)) : null;
    return m ? `<a class="card fin-pro" href="#/freya?onglet=salon"><span class="fin-pro-h">${ui.icon('sparkle')}<b>Freya (pro)</b></span>
      <span class="fin-pro-kpis"><span><b>${U.fmtEuro(m.revenue)}</b><small>encaissé ce mois-ci</small></span>${m.provision != null ? `<span><b>${U.fmtEuro(m.provision)}</b><small>à mettre de côté (cotisations)</small></span>` : ''}<span><b>${m.paidCount}</b><small>rendez-vous payés</small></span></span>
      <span class="btn-link">Voir le détail ${ui.icon('arrowRight')}</span></a>` : '';
  };
  QG.actions['sheet-link'] = (el) => {
    const x = SHEETS.find((y) => y.k === el.dataset.k); const f = S.state.finance;
    ui.modal({ title: `Google Sheets : ${x.label}`, body: `<form id="sheet-form"><label class="field"><span class="field-label">Adresse du fichier</span><input type="url" name="url" value="${U.esc(f[x.k] || '')}" placeholder="https://docs.google.com/spreadsheets/d/…"></label>
        <p class="field-hint">Ouvre ton fichier, copie l’adresse en haut du navigateur et colle-la ici. Le lien n’est visible que par toi.</p></form>`,
      actions: [{ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: (m) => {
        const v = m.querySelector('[name=url]').value.trim();
        if (v && !/^https:\/\/docs\.google\.com\//.test(v)) { ui.toast('Colle l’adresse d’un fichier Google Sheets (https://docs.google.com/…).', 'error'); return false; }
        f[x.k] = v; S.commit(); ui.toast(v ? 'Lien enregistré' : 'Lien retiré', 'success'); return true; } }] });
  };

  const horseCard = (params) => {
    const st = S.state; const c = st.settings.horse;
    const month = /^\d{4}-\d{2}$/.test(params.mois || '') ? params.mois : U.today().slice(0, 7);
    const r = QG.horse.month(st, month);
    const nav = (m) => `#/finances?mois=${m}`;
    const prev = U.addMonths(month + '-01', -1).slice(0, 7), next = U.addMonths(month + '-01', 1).slice(0, 7);
    const people = st.settings.people;
    return `<section class="card horse-card">
      <div class="card-head"><h2>${ui.icon('horse')}Cheval</h2>
        <div class="nav-arrows"><a class="icon-btn" href="${nav(prev)}" aria-label="Mois précédent">${ui.icon('chevronLeft')}</a>
          <span class="horse-month">${U.esc(U.fmtMonth(month + '-01'))}</span>
          <a class="icon-btn" href="${nav(next)}" aria-label="Mois suivant">${ui.icon('chevronRight')}</a></div></div>
      <div class="horse-total ${r.paid ? 'is-paid' : ''}">
        <span class="horse-big">${U.fmtEuro(r.total)}</span>
        <span class="horse-sub">${r.count} séance${r.count > 1 ? 's' : ''} × ${U.fmtEuro(r.price)}</span>
        <label class="horse-paid"><input type="checkbox" data-change="horse-paid" data-month="${month}" ${r.paid ? 'checked' : ''}><span>${r.paid ? 'Réglé' : 'À régler'}</span></label>
      </div>
      <div class="horse-riders">${r.riders.map((x) => `<div class="horse-rider">
          <div class="horse-rider-head"><b>${U.esc(x.name)}</b><span>${x.count} × ${U.fmtEuro(r.price)} = <b>${U.fmtEuro(x.total)}</b></span></div>
          <div class="horse-dates">${x.dates.length ? x.dates.map((d) => `<button type="button" class="horse-date" data-action="event-edit" data-id="${d.id}" data-date="${d.date}" title="Ouvrir la séance">${U.esc(U.fmtShort(d.date))}${d.start ? ` · ${d.start}` : ''}</button>`).join('') : '<span class="field-hint">Aucune séance dans l’agenda ce mois-ci.</span>'}</div>
        </div>`).join('') || '<p class="field-hint">Choisis qui monte dans les réglages ci-dessous.</p>'}</div>
      <details class="horse-set" ${QG.horseSetOpen ? 'open' : ''}><summary>${ui.icon('settings')}Réglages du cheval</summary>
        <div class="form-grid">
          <label class="field"><span class="field-label">Prix d’une séance (€)</span><input type="number" min="0" step="0.5" value="${c.price}" data-change="horse-price"></label>
          <label class="field"><span class="field-label">Mots repérés dans le titre du rendez-vous</span><input type="text" value="${U.esc(c.keywords)}" data-change="horse-keywords"></label>
          <fieldset class="field span-2 subfield"><legend class="field-label">Qui monte ?</legend>
            <div class="inline-checks">${people.map((p) => `<label class="check"><input type="checkbox" data-change="horse-rider" value="${p.id}" ${(c.riders || []).includes(p.id) ? 'checked' : ''}><span>${U.esc(p.name)}</span></label>`).join('')}</div></fieldset>
        </div>
        <p class="field-hint">Une séance est comptée pour la cavalière dont le prénom est dans le titre (« Cheval Léo »), sinon pour chaque cavalière cochée dans « Qui est concerné ». Séance annulée : supprime-la de l’agenda (« cette date seulement ») et elle n’est plus comptée.</p>
      </details>
    </section>`;
  };

  const H = () => { QG.horseSetOpen = true; return S.state.settings.horse; };
  QG.actions['horse-paid'] = (el) => { const h = S.state.settings.horse; h.paid = Object.assign({}, h.paid, { [el.dataset.month]: el.checked }); S.commit(); };
  QG.actions['horse-price'] = (el) => { const v = Math.max(0, parseFloat(String(el.value).replace(',', '.')) || 0); H().price = v; S.commit(); };
  QG.actions['horse-keywords'] = (el) => { H().keywords = el.value.trim() || 'cheval'; S.commit(); };
  QG.actions['horse-rider'] = (el) => { const set = new Set(H().riders || []); if (el.checked) set.add(el.value); else set.delete(el.value); H().riders = S.state.settings.people.map((p) => p.id).filter((id) => set.has(id)); S.commit(); };
})(window.QG);
