/* Mon QG — Finances : carte « Cheval » (séances du mois × tarif, d'après l'agenda). */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store;

  QG.spaceExtras = QG.spaceExtras || {};
  // Le panneau de réglages reste ouvert/fermé comme on l'a laissé (il serait sinon refermé à chaque enregistrement).
  document.addEventListener('toggle', (e) => { if (e.target.classList && e.target.classList.contains('horse-set')) QG.horseSetOpen = e.target.open; }, true);
  QG.spaceExtras.finances = (params) => budgetCards() + horseCard(params);

  // ---------- Budget familial (synthèse manuelle) + Freya (pro), séparés ----------
  const money = (v) => (v == null || v === '' ? '' : (+v).toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(+v) ? 0 : 2, maximumFractionDigits: 2 }));
  const budgetCards = () => {
    const f = S.state.finance; const today = U.today();
    // Si la lecture automatique du Google Sheets est réglée, ses chiffres remplacent la saisie manuelle (qui reste en secours).
    const GS = QG.sheetFeed; const gs = GS && GS.link() ? GS.cache() : null;
    const fam = gs ? Object.assign({}, f.family, Object.fromEntries(['available', 'savings', 'groceriesBudget', 'groceriesSpent'].filter((k) => gs[k] != null).map((k) => [k, gs[k]])),
      { bills: gs.bills.map((b) => Object.assign({ fromSheet: true, paid: false }, b)).concat(f.family.bills), updatedAt: gs.readAt }) : f.family;
    const left = fam.groceriesBudget != null && fam.groceriesBudget !== '' ? (+fam.groceriesBudget || 0) - (+fam.groceriesSpent || 0) : null;
    const bills = fam.bills.slice().sort((a, b) => (a.paid - b.paid) || (a.date || '9999').localeCompare(b.date || '9999'));
    const due30 = fam.bills.filter((b) => !b.paid && b.date && b.date <= U.addDays(today, 30)).reduce((n, b) => n + (+b.amount || 0), 0);
    const pro = (S.state.settings.domains.find((d) => d.pro) || {}).id;
    const m = pro && QG.business ? QG.business.month(S.state, pro, today.slice(0, 7)) : null;
    const fromGs = (k) => gs && gs[k] != null;
    const field = (k, label, v) => fromGs(k) ? `<span class="fin-v fin-ro" title="Lu dans ton Google Sheets">${U.esc(money(v))}<i>€</i></span>`
      : `<span class="fin-v"><input type="text" inputmode="decimal" value="${U.esc(money(v))}" data-change="fin-set" data-k="${k}" placeholder="—" aria-label="${label} en euros"><i>€</i></span>`;
    const tile = (k, label, v, tone) => `<div class="fin-tile ${tone || ''}"><span class="fin-k">${label}</span>${field(k, label, v)}</div>`;
    return `<section class="card fin-card">
      <div class="card-head"><h2>${ui.icon('home')}Budget familial</h2>
        ${f.sheetUrl ? `<a class="btn btn-primary btn-sm" href="${U.esc(f.sheetUrl)}" target="_blank" rel="noopener noreferrer">${ui.icon('link')}Ouvrir mon Google Sheets</a>` : ''}</div>
      <div class="fin-grid">
        ${tile('available', 'Reste disponible', fam.available, 'is-main')}
        ${tile('savings', 'Épargne', fam.savings)}
        <div class="fin-tile fin-groc"><span class="fin-k">Courses du mois</span>
          <span class="fin-two">${field('groceriesSpent', 'Courses dépensées', fam.groceriesSpent)}<span class="muted small">dépensés sur</span>${field('groceriesBudget', 'Budget courses', fam.groceriesBudget)}</span>
          ${left != null ? `<span class="fin-left ${left < 0 ? 'is-neg' : ''}">Reste ${U.fmtEuro(left)}</span><span class="progress"><span style="width:${Math.max(0, Math.min(100, Math.round((+fam.groceriesSpent || 0) / (+fam.groceriesBudget || 1) * 100)))}%"></span></span>` : ''}</div>
        <div class="fin-tile"><span class="fin-k">Factures à venir (30 j.)</span><span class="fin-big">${U.fmtEuro(due30)}</span></div>
      </div>
      <p class="fin-upd muted small">${gs ? `${ui.icon('link')}Lu dans ton Google Sheets le ${U.esc(U.fmtDateTime(gs.readAt))}${GS.status.state === 'error' ? ` · <span class="is-late-text">dernière lecture impossible : ${U.esc(GS.status.message)}</span>` : ''}` : fam.updatedAt ? `Chiffres mis à jour le ${U.esc(U.fmtDateTime(fam.updatedAt))}` : 'Recopie ici les 3 ou 4 chiffres clés de ton Google Sheets, ou règle la lecture automatique en bas de la carte.'}</p>
      <div class="fin-bills"><span class="w-k">Factures à venir</span>
        ${bills.length ? `<ul class="fin-bill-list">${bills.map((b) => `<li class="${b.paid ? 'is-paid' : ''} ${!b.paid && b.date && b.date < today ? 'is-late' : ''}">
            ${b.fromSheet ? `<span class="fin-gs" title="Lu dans ton Google Sheets">${ui.icon('link')}${U.esc(b.label)}</span>` : `<label class="check"><input type="checkbox" data-change="bill-paid" data-id="${b.id}" ${b.paid ? 'checked' : ''}><span>${U.esc(b.label)}</span></label>`}
            <span class="muted small">${b.date ? U.esc(U.fmtShort(b.date)) : ''}</span><b>${U.fmtEuro(+b.amount || 0)}</b>
            ${b.fromSheet ? '<span></span>' : `<button type="button" class="icon-btn" data-action="bill-del" data-id="${b.id}" aria-label="Supprimer ${U.esc(b.label)}">${ui.icon('close')}</button>`}</li>`).join('')}</ul>` : '<p class="muted small">Aucune facture notée.</p>'}
        <form class="fin-bill-add"><input type="text" name="label" placeholder="Facture (électricité, assurance…)" required aria-label="Facture"><input type="text" inputmode="decimal" name="amount" placeholder="Montant €" aria-label="Montant en euros"><input type="date" name="date" aria-label="Date"><button type="submit" class="btn btn-soft btn-sm">${ui.icon('plus')}Ajouter</button></form>
      </div>
      <details class="fin-set"><summary>${ui.icon('link')}Lien vers mon Google Sheets</summary>
        <label class="field"><span class="field-label">Adresse du fichier (copiée depuis la barre d’adresse de Google Sheets)</span><input type="url" value="${U.esc(f.sheetUrl || '')}" data-change="fin-sheet" placeholder="https://docs.google.com/spreadsheets/d/…"></label>
        <p class="field-hint">Ce lien ouvre seulement ton fichier ; il reste privé.</p>
      </details>
    </section>
    ${m ? `<a class="card fin-pro" href="#/freya?onglet=salon"><span class="fin-pro-h">${ui.icon('sparkle')}<b>Freya (pro)</b><small>séparé du budget familial</small></span>
      <span class="fin-pro-kpis"><span><b>${U.fmtEuro(m.revenue)}</b><small>encaissé ce mois-ci</small></span>${m.provision != null ? `<span><b>${U.fmtEuro(m.provision)}</b><small>à mettre de côté (cotisations)</small></span>` : ''}<span><b>${m.paidCount}</b><small>rendez-vous payés</small></span></span>
      <span class="btn-link">Voir le détail ${ui.icon('arrowRight')}</span></a>` : ''}`;
  };
  const fam = () => S.state.finance.family;
  const amount = (v) => { const n = parseFloat(String(v || '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? Math.round(n * 100) / 100 : null; };
  QG.actions['fin-set'] = (el) => { fam()[el.dataset.k] = amount(el.value); fam().updatedAt = new Date().toISOString(); S.commit(); };
  QG.actions['fin-sheet'] = (el) => { const v = el.value.trim(); if (v && !/^https:\/\/docs\.google\.com\//.test(v)) { ui.toast('Colle l’adresse d’un fichier Google Sheets (https://docs.google.com/…).', 'error'); return; } S.state.finance.sheetUrl = v; S.commit(); };
  QG.actions['bill-paid'] = (el) => { const b = fam().bills.find((x) => x.id === el.dataset.id); if (b) { b.paid = el.checked; S.commit(); } };
  QG.actions['bill-del'] = (el) => { fam().bills = fam().bills.filter((x) => x.id !== el.dataset.id); S.commit(); };
  QG.spaceMounts = QG.spaceMounts || {};
  QG.actions['gs-unlink'] = () => { QG.sheetFeed.setLink(null); S.commit(); ui.toast('Lecture automatique arrêtée : retour à la saisie manuelle'); };
  QG.spaceMounts.finances = (root) => {
    const gf = root.querySelector('.fin-gs-form');
    if (gf) gf.addEventListener('submit', async (e) => {
      e.preventDefault(); const d = ui.formData(gf);
      if (!QG.sheetFeed.valid(d.url)) { ui.toast('L’adresse doit commencer par https://script.google.com/', 'error'); return; }
      if (!(d.key || '').trim()) { ui.toast('Colle aussi la clé (cellule B2).', 'error'); return; }
      QG.sheetFeed.setLink(d.url, d.key); ui.toast('Lecture en cours…');
      const ok = await QG.sheetFeed.refresh(); QG.render();
      ui.toast(ok ? 'Chiffres lus dans ton Google Sheets' : QG.sheetFeed.status.message, ok ? 'success' : 'error');
    });
    const f = root.querySelector('.fin-bill-add'); if (!f) return;
    f.addEventListener('submit', (e) => { e.preventDefault(); const d = ui.formData(f); const label = (d.label || '').trim(); if (!label) return;
      fam().bills.push({ id: U.uid('b'), label, amount: amount(d.amount) || 0, date: d.date || null, paid: false }); fam().updatedAt = new Date().toISOString(); S.commit();
      setTimeout(() => { const i = document.querySelector('.fin-bill-add [name=label]'); if (i) i.focus(); }, 20); });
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
