/* Mon QG — Freya Salon : chiffres du mois, calculés à partir des rendez-vous cochés « fait ».
   Aucun montant n'est inventé : sans tarif noté, rien n'est compté. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, B = QG.business, C = QG.charts;
  const SALON = 'freya-salon';
  const eur = (n) => U.fmtEuro(n);
  const monthShort = (m) => U.cap(new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' }).format(U.parseISO(m + '-01'))).replace('.', '');

  QG.spaceExtras = QG.spaceExtras || {};
  QG.spaceExtras.freya = (p) => {
    const st = S.state; const today = U.today();
    const dom = S.domain(SALON);
    if (!dom) return '';
    const cur = B.monthKey(today);
    const month = /^\d{4}-\d{2}$/.test(p.mois || '') && p.mois <= cur ? p.mois : cur;
    const m = B.month(st, SALON, month);
    const active = B.activeClients(st, SALON, month);
    const hist = B.history(st, SALON, month, 6);
    const prev = hist[hist.length - 2];
    // Mois en cours : on compare à la même date du mois précédent, pas au mois complet.
    const dayNow = +today.slice(8);
    const isCurM = month === B.monthKey(today);
    const prevRef = prev ? (isCurM ? B.revenueUpTo(st, SALON, prev.month, dayNow) : prev.revenue) : 0;
    const diff = prev && prevRef ? Math.round(((m.revenue - prevRef) / prevRef) * 100) : null;
    const nav = (mm, label, dir) => `<a class="icon-btn" href="#/freya?mois=${mm}" aria-label="${label}">${ui.icon(dir)}</a>`;
    const isCur = month === cur;

    const others = Object.entries(m.byPayment).filter(([k]) => k !== 'cb' && k !== 'especes');
    const otherModes = [m.extraRevenue ? `autres encaissements ${eur(m.extraRevenue)}` : '', ...others.map(([k, v]) => `${U.esc((S.paymentLabel(k) || 'autre').toLowerCase())} ${eur(v)}`)].filter(Boolean).join(', ');
    const tiles = `
      <div class="kpis">
        <div class="kpi kpi-cash"><span class="kpi-label">${ui.icon('wallet', 'ic-inline')} Encaissé ${isCur ? 'ce mois-ci' : 'en ' + U.esc(U.fmtMonth(month + '-01'))} en <strong>CB</strong></span>
          <span class="kpi-value">${eur(m.byPayment.cb || 0)}</span></div>
        <div class="kpi kpi-cash"><span class="kpi-label">${ui.icon('wallet', 'ic-inline')} Encaissé ${isCur ? 'ce mois-ci' : 'en ' + U.esc(U.fmtMonth(month + '-01'))} en <strong>espèces</strong></span>
          <span class="kpi-value">${eur(m.byPayment.especes || 0)}</span></div>
        <div class="kpi kpi-total">
          <span class="kpi-label">Total encaissé${otherModes ? ` <span class="muted">(dont ${otherModes})</span>` : ''}</span>
          <span class="kpi-value">${eur(m.revenue)}</span>
          ${m.target ? `<div class="progress" role="progressbar" aria-valuenow="${Math.min(100, m.progress)}" aria-valuemin="0" aria-valuemax="100" aria-label="Objectif"><span style="width:${Math.min(100, m.progress)}%"></span></div>
            <span class="kpi-sub">${m.progress} % de l’objectif de ${eur(m.target)}${isCur && m.revenue < m.target ? ` · reste ${eur(m.target - m.revenue)}` : ''}</span>`
            : `<button type="button" class="btn-link kpi-sub" data-action="biz-settings">Fixer un objectif mensuel</button>`}
          ${diff != null ? `<span class="kpi-sub">${diff >= 0 ? '+' : '−'}${Math.abs(diff)} % par rapport ${isCurM ? `au ${dayNow} ${U.esc(U.fmtMonth(prev.month + '-01').split(' ')[0])}` : 'à ' + U.esc(U.fmtMonth(prev.month + '-01'))} (${eur(prevRef)})</span>` : ''}
        </div>
        <div class="kpi"><span class="kpi-label">Rendez-vous payants</span><span class="kpi-value">${m.paidCount}</span></div>
        <div class="kpi"><span class="kpi-label">Panier moyen</span><span class="kpi-value">${m.avgBasket != null ? eur(m.avgBasket) : '—'}</span></div>
        <div class="kpi"><span class="kpi-label">Clientes actives</span><span class="kpi-value">${active}</span><span class="kpi-sub">venues sur les 3 derniers mois · ${m.clientsMonth} ce mois</span></div>
        <div class="kpi"><span class="kpi-label">À mettre de côté</span><span class="kpi-value">${m.provision != null ? eur(m.provision) : '—'}</span>
          <span class="kpi-sub">${m.rate ? `provision cotisations ${String(m.rate).replace('.', ',')} %` : '<button type="button" class="btn-link" data-action="biz-settings">Indiquer ton taux</button>'}</span></div>
      </div>`;

    const keyOf = (e) => Object.keys(st.eventLog).find((k) => st.eventLog[k] === e);
    const rows = B.entries(st, SALON, month).slice().sort((a, b) => a.date.localeCompare(b.date) || String(a.at).localeCompare(String(b.at)));
    const sig = (e) => e.date + '|' + U.norm(e.client || B.guessClient(e.title));
    const seen = {}; rows.forEach((e) => { seen[sig(e)] = (seen[sig(e)] || 0) + 1; });
    const part = (e, mode) => QG.pay.lines(e).filter((l) => l.mode === mode).reduce((n, l) => n + (+l.amount || 0), 0);
    const noMode = (e) => B.isCashed(e) && QG.pay.lines(e).some((l) => l.mode !== 'cb' && l.mode !== 'especes');
    const dups = rows.filter((e) => seen[sig(e)] > 1).length;
    const detail = `<details class="biz-detail" id="biz-detail" ${p.detail ? 'open' : ''}>
      <summary>${ui.icon('list')}<span>Détail ${isCur ? 'du mois' : 'de ' + U.esc(U.fmtMonth(month + '-01'))} : ${U.plural(rows.length, 'rendez-vous', 'rendez-vous')}${m.extras.length ? ` · ${U.plural(m.extras.length, 'autre encaissement', 'autres encaissements')}` : ''}</span></summary>
      ${dups ? `<p class="hint-box">${ui.icon('alert')}<span>${dups} lignes ont la même date et la même cliente : peut-être un rendez-vous noté deux fois (à la main et depuis l’agenda en ligne). Vérifie et retire le doublon.</span></p>` : ''}
      ${rows.length || m.extras.length ? `<table class="data-table biz-table"><thead><tr><th>Date</th><th>Cliente</th><th class="num">CB</th><th class="num">Espèces</th><th></th></tr></thead><tbody>
        ${rows.map((e) => `<tr class="${seen[sig(e)] > 1 ? 'is-dup' : ''} ${e.payment === 'non_regle' ? 'is-unpaid' : ''}">
          <td>${U.esc(U.fmtDM(e.date))}</td>
          <td>${U.esc(e.client || B.guessClient(e.title) || e.title)}${e.payment === 'non_regle' ? ' <span class="chip chip-warn">pas réglé</span>' : ''}${!(+e.amount > 0) && e.payment !== 'non_regle' ? ' <span class="chip">sans tarif</span>' : ''}${noMode(e) ? ' <span class="chip chip-warn">mode à préciser</span>' : ''}</td>
          <td class="num">${part(e, 'cb') ? eur(part(e, 'cb')) : ''}</td><td class="num">${part(e, 'especes') ? eur(part(e, 'especes')) : ''}</td>
          <td class="act"><button type="button" class="icon-btn" data-action="biz-edit" data-key="${U.esc(keyOf(e))}" aria-label="Corriger ${U.esc(e.client || e.title)} du ${U.esc(U.fmtDM(e.date))}">${ui.icon('edit')}</button></td></tr>`).join('')}
        ${m.extras.map((x) => `<tr class="is-extra"><td>${U.esc(U.fmtDM(x.date))}</td><td>${U.esc(x.label || 'Encaissement')} <span class="chip">autre</span></td><td class="num" colspan="2">${eur(x.amount)}</td><td></td></tr>`).join('')}
        </tbody><tfoot><tr><td colspan="2">Total</td><td class="num">${eur(m.byPayment.cb || 0)}</td><td class="num">${eur(m.byPayment.especes || 0)}</td><td></td></tr></tfoot></table>`
        : '<p class="muted">Aucun rendez-vous noté « fait » ce mois-ci.</p>'}
    </details>`;
    const warn = [];
    if (m.missingAmount) warn.push(`${U.plural(m.missingAmount, 'rendez-vous fait', 'rendez-vous faits')} sans tarif noté : ${m.missingAmount > 1 ? 'ils ne sont' : 'il n’est'} pas compté${m.missingAmount > 1 ? 's' : ''}.`);
    if (!m.doneCount && isCur) warn.push('Coche tes rendez-vous clientes « fait » sur l’accueil ou dans l’agenda, avec le tarif : les chiffres se remplissent tout seuls.');

    const unpaid = m.unpaid.length ? `<h3 class="sub-title">Pas encore réglé</h3><ul class="mini-list">${m.unpaid.map((e) => `<li><span class="mini-time">${U.esc(U.fmtDM(e.date))}</span><span>${U.esc(e.title)}${+e.amount ? ` · ${eur(e.amount)}` : ''}</span>
      <button type="button" class="btn btn-soft btn-sm" data-action="biz-settle" data-key="${U.esc(Object.keys(st.eventLog).find((k) => st.eventLog[k] === e))}">Réglé</button></li>`).join('')}</ul>` : '';

    const extras = `<h3 class="sub-title">Autres encaissements <span class="muted small">(ventes de produits, cartes cadeaux…)</span></h3>
      ${m.extras.length ? `<ul class="mini-list">${m.extras.map((x) => `<li><span class="mini-time">${U.esc(U.fmtDM(x.date))}</span><span>${U.esc(x.label || 'Encaissement')} · <strong>${eur(x.amount)}</strong></span>
        <button type="button" class="icon-btn" data-action="biz-extra-del" data-month="${month}" data-id="${x.id}" aria-label="Supprimer ${U.esc(x.label)}">${ui.icon('trash')}</button></li>`).join('')}</ul>` : ''}
      <form class="inline-add biz-extra" data-month="${month}"><input type="text" name="label" placeholder="Ex. : vente huile cuticules" aria-label="Libellé"><input type="text" inputmode="decimal" name="amount" placeholder="Montant €" aria-label="Montant en euros" class="amount"><button type="submit" class="btn btn-soft">Ajouter</button></form>`;

    const chart = C.bars(hist.map((h) => ({ label: monthShort(h.month), value: h.revenue, current: h.month === month, title: `${U.fmtMonth(h.month + '-01')} : ${eur(h.revenue)} · ${U.plural(h.paidCount, 'rendez-vous payant', 'rendez-vous payants')}` })),
      { fmt: (v) => eur(v), ariaLabel: 'Chiffre d’affaires encaissé des 6 derniers mois' });
    const table = `<details class="proj-tasks"><summary>Voir le tableau</summary><table class="data-table"><thead><tr><th>Mois</th><th>Encaissé</th><th>Rendez-vous</th><th>Panier moyen</th></tr></thead><tbody>
      ${hist.slice().reverse().map((h) => `<tr><td>${U.esc(U.cap(U.fmtMonth(h.month + '-01')))}</td><td>${eur(h.revenue)}</td><td>${h.paidCount}</td><td>${h.avgBasket != null ? eur(h.avgBasket) : '—'}</td></tr>`).join('')}</tbody></table></details>`;

    return `
      <section class="card salon-card">
        <header class="card-head"><h2 class="biz-nav">${nav(B.prevMonth(month), 'Mois précédent', 'chevronLeft')}<button type="button" class="btn-link biz-month" data-action="biz-detail-open" title="Voir les rendez-vous et encaissements du mois">${U.esc(U.cap(U.fmtMonth(month + '-01')))}</button>${isCur ? `<span class="icon-btn is-off" aria-hidden="true">${ui.icon('chevronRight')}</span>` : nav(B.prevMonth(month, -1), 'Mois suivant', 'chevronRight')}</h2>
          <div class="nav-arrows">${isCur ? '' : '<a class="btn btn-soft btn-sm" href="#/freya">Ce mois-ci</a>'}
            <button type="button" class="icon-btn" data-action="biz-settings" aria-label="Réglages du salon : objectif et provision" title="Objectif et provision">${ui.icon('settings')}</button></div></header>
        ${tiles.replace(/<div class="kpi kpi-cash">/g, '<div class="kpi kpi-cash" role="button" tabindex="0" data-action="biz-detail-open" title="Voir le détail">').replace('<div class="kpi kpi-total">', '<div class="kpi kpi-total" role="button" tabindex="0" data-action="biz-detail-open" title="Voir le détail">')}
        ${detail}
        ${warn.map((w) => `<p class="hint-box">${ui.icon('info')}<span>${w}</span></p>`).join('')}
        ${unpaid}
        ${extras}
        <h3 class="sub-title">Les 6 derniers mois</h3>
        ${chart}${table}
        <p class="field-hint">${ui.icon('info', 'ic-inline')} Calculé à partir des rendez-vous cochés « fait » avec un tarif (hors « pas encore réglé ») et des autres encaissements. La provision est une estimation à partir de ton taux : vérifie le montant exact sur ta déclaration URSSAF.</p>
      </section>`;
  };

  QG.spaceMounts = QG.spaceMounts || {};
  QG.spaceMounts.freya = (root) => {
    root.querySelectorAll('.biz-extra').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = ui.formData(f);
      const amount = Number(String(d.amount || '').replace(/\s|€/g, '').replace(',', '.'));
      if (!(amount > 0)) { ui.toast('Indique un montant, par exemple 18 ou 24,90.', 'error'); return; }
      const biz = S.state.business; const month = f.dataset.month;
      biz.extra[SALON] = biz.extra[SALON] || {}; biz.extra[SALON][month] = biz.extra[SALON][month] || [];
      const date = month === B.monthKey(U.today()) ? U.today() : month + '-01';
      biz.extra[SALON][month].push({ id: U.uid('x'), label: (d.label || '').trim() || 'Encaissement', amount, date });
      S.commit(); ui.toast('Encaissement ajouté', 'success');
    }));
  };

  QG.actions['biz-extra-del'] = (el) => {
    const list = ((S.state.business.extra[SALON] || {})[el.dataset.month]) || [];
    const i = list.findIndex((x) => x.id === el.dataset.id); if (i < 0) return;
    const [removed] = list.splice(i, 1); S.commit();
    ui.toast('Encaissement supprimé', 'success', { label: 'Annuler', run: () => { list.splice(i, 0, removed); S.commit(); } });
  };
  // « Réglé » : on garde le bouton, et on peut corriger le montant ou ajouter un 2e règlement.
  QG.actions['biz-settle'] = (el) => {
    const e = S.state.eventLog[el.dataset.key]; if (!e) return;
    const shown = Object.assign({}, e, { payment: '' });   // on part d'un règlement à saisir, montant pré-rempli
    if (!(e.payments && e.payments.length) && +e.amount) shown.payments = [{ mode: '', amount: e.amount }];
    ui.modal({ title: 'Règlement reçu', body: `<form><p class="muted">${U.esc(e.title)} · ${U.esc(U.fmtDM(e.date))}</p>${QG.pay.html(shown, { title: e.title, client: e.client })}</form>`,
      onMount: (m) => { QG.pay.wire(m); const u = m.querySelector('[name=payUnpaid]'); if (u) u.closest('label').hidden = true; },
      actions: [{ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: (m) => {
        const r = QG.pay.read(m);
        if (r.error) { ui.toast(r.error, 'error'); return false; }
        if (r.empty) { ui.toast('Indique le montant réglé.', 'error'); return false; }
        Object.assign(e, r); S.commit(); ui.toast('Règlement noté', 'success'); return true; } }] });
  };
  QG.actions['biz-detail-open'] = (el, ev) => {
    if (ev && ev.target.closest('button[data-action="biz-settings"]')) return;
    const d = document.getElementById('biz-detail'); if (!d) return;
    d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  // Corriger une ligne : montants, mode, « pas réglé », ou retirer l'encaissement (doublon).
  QG.actions['biz-edit'] = (el) => {
    const key = el.dataset.key; const e = S.state.eventLog[key]; if (!e) return;
    ui.modal({ title: 'Corriger l’encaissement', body: `<form><p class="muted">${U.esc(e.title)} · ${U.esc(U.fmtDM(e.date))}</p>${QG.pay.html(e, { title: e.title, client: e.client })}</form>`,
      onMount: (m) => QG.pay.wire(m),
      actions: [{ label: 'Retirer cette ligne', kind: 'danger', run: () => {
          const saved = S.state.eventLog[key]; delete S.state.eventLog[key]; S.commit();
          ui.toast('Ligne retirée (le rendez-vous n’est plus coché « fait »)', 'success', { label: 'Annuler', run: () => { S.state.eventLog[key] = saved; S.commit(); } }); return true; } },
        { label: 'Annuler' },
        { label: 'Enregistrer', kind: 'primary', run: (m) => {
          const r = QG.pay.read(m);
          if (r.error) { ui.toast(r.error, 'error'); return false; }
          if (r.empty) Object.assign(e, { client: r.client, amount: null, payments: [], payment: '' }); else Object.assign(e, r);
          S.commit(); ui.toast('Corrigé', 'success'); return true; } }] });
  };
  QG.actions['biz-settings'] = () => {
    const b = S.state.business;
    ui.modal({ title: 'Réglages du salon', body: `<form class="form-grid">
        ${ui.field('Objectif de chiffre d’affaires mensuel (€)', `<input type="text" inputmode="decimal" name="target" value="${b.revenueTarget[SALON] ? String(b.revenueTarget[SALON]).replace('.', ',') : ''}" placeholder="Ex. : 4000">`)}
        ${ui.field('Provision pour cotisations (%)', `<input type="text" inputmode="decimal" name="rate" value="${b.socialRate[SALON] ? String(b.socialRate[SALON]).replace('.', ',') : ''}" placeholder="Ex. : 22">`, 'Le pourcentage que tu mets de côté sur ce que tu encaisses. Je ne le remplis pas pour toi : il dépend de ton statut, vérifie-le sur ton espace URSSAF.')}
      </form>`,
    actions: [{ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: (m) => {
      const d = ui.formData(m); const num = (v) => (v && v.trim() ? Number(v.replace(/\s|€|%/g, '').replace(',', '.')) : 0);
      const t = num(d.target), r = num(d.rate);
      if (!isFinite(t) || t < 0 || !isFinite(r) || r < 0 || r > 100) { ui.toast('Vérifie les nombres saisis.', 'error'); return false; }
      b.revenueTarget[SALON] = t; b.socialRate[SALON] = r; S.commit(); ui.toast('Enregistré', 'success'); return true; } }] });
  };
})(window.QG);
