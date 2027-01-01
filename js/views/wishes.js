/* Mon QG — Mes envies : des listes de choses à vivre (restos, voyages, livres…),
   à cocher quand c'est fait, avec un coût facultatif et la routine budget pour y arriver. */
(function () {
  const { U, store: S, ui } = QG;
  const CATS = [
    { k: 'restos', t: 'Les restos que je veux tester', i: 'plate', tone: 'rose', ph: 'Ex. le petit japonais du centre' },
    { k: 'endroits', t: 'Les endroits que je veux visiter', i: 'pin', tone: 'lav', ph: 'Ex. Étretat au printemps' },
    { k: 'activites', t: 'Les activités que je veux essayer', i: 'sparkle', tone: 'peach', ph: 'Ex. un cours de poterie' },
    { k: 'apprendre', t: 'Ce que je veux apprendre', i: 'school', tone: 'lav', ph: 'Ex. le montage vidéo' },
    { k: 'personnes', t: 'Les personnes que je veux voir plus souvent', i: 'users', tone: 'rose', ph: 'Ex. déjeuner avec ma sœur' },
    { k: 'livres', t: 'Les livres que je veux lire', i: 'book', tone: 'peach', ph: 'Titre, auteur' },
    { k: 'recettes', t: 'Les recettes que je veux cuisiner', i: 'pot', tone: 'rose', ph: 'Ex. un vrai pad thaï' },
    { k: 'weekends', t: 'Les week-ends que je veux m’offrir', i: 'sun', tone: 'gold', ph: 'Ex. deux nuits à Bruges' },
    { k: 'traditions', t: 'Les traditions que je veux lancer', i: 'cake', tone: 'lav', ph: 'Ex. la crêpe party du dimanche' },
    { k: 'moi', t: 'Ce que je veux faire juste pour moi', i: 'heart', tone: 'rose', ph: 'Ex. un massage par mois' }
  ];
  const W = () => { const st = S.state; st.wishes = st.wishes || { items: [], budget: '' }; st.wishes.items = st.wishes.items || []; st.wishes.cats = st.wishes.cats || []; return st.wishes; };
  // Listes ajoutées par l’utilisatrice (en plus des 10 de départ), avec icône et couleur.
  const ICONS = ['gift', 'pin', 'sun', 'users', 'cart', 'heart', 'star', 'plate', 'book', 'sparkle', 'home', 'cam', 'horse', 'palette', 'coffee', 'cake'];
  const TONES = { rose: 'Rose', lav: 'Lavande', peach: 'Pêche', gold: 'Doré' };
  const SUGG = [{ t: 'Ce que je veux m’acheter', i: 'cart', tone: 'peach' }, { t: 'Les voyages que je veux faire', i: 'pin', tone: 'lav' }, { t: 'Les sorties en famille', i: 'users', tone: 'rose' }];
  const allCats = () => CATS.concat(W().cats.map((c) => Object.assign({ mine: true, ph: 'Ajouter…' }, c)));
  const euro = (n) => (Math.round(n) || 0).toLocaleString('fr-FR') + ' €';

  QG.wishesPage = () => {
    const w = W(); const all = w.items;
    const todo = all.filter((x) => !x.done); const done = all.filter((x) => x.done);
    const cost = todo.reduce((s, x) => s + (+x.cost || 0), 0);
    const card = (c) => {
      const list = all.filter((x) => x.cat === c.k).sort((a, b) => (a.done - b.done) || (a.createdAt || '').localeCompare(b.createdAt || ''));
      const n = list.filter((x) => x.done).length;
      return `<section class="wish tone-${c.tone}">
        <header class="wish-h"><span class="wish-ic">${ui.icon(c.i)}</span><h3>${U.esc(c.t)}</h3>${list.length ? `<span class="wish-n">${n}/${list.length}</span>` : ''}${c.mine ? `<button type="button" class="wish-cat-edit" data-action="wish-cat" data-k="${c.k}" aria-label="Modifier la liste ${U.esc(c.t)}">${ui.icon('edit')}</button>` : ''}</header>
        <ul class="wish-list">${list.map((x) => `<li class="${x.done ? 'is-done' : ''}">
            <button type="button" class="wish-check" data-action="wish-toggle" data-id="${x.id}" aria-pressed="${!!x.done}" aria-label="${x.done ? 'Pas encore fait' : 'Fait'} : ${U.esc(x.text)}">${ui.icon('check')}</button>
            <button type="button" class="wish-t" data-action="wish-edit" data-id="${x.id}"><span>${U.esc(x.text)}</span>${x.cost ? `<em>${euro(x.cost)}</em>` : ''}${x.done && x.doneAt ? `<em>vécu le ${U.esc(U.fmtShort(x.doneAt))}</em>` : ''}</button>
          </li>`).join('')}</ul>
        <form class="wish-add" data-cat="${c.k}"><input type="text" name="t" placeholder="${U.esc(c.ph)}" aria-label="Ajouter : ${U.esc(c.t)}" autocomplete="off"><button type="submit" aria-label="Ajouter">${ui.icon('plus')}</button></form>
      </section>`;
    };
    return `
      <div class="wish-intro"><p class="wish-script">la vie que je m’offre</p><p class="muted">Tout ce que j’ai envie de vivre, au même endroit. Je coche quand c’est fait, et je garde la trace.</p></div>
      <div class="wish-grid">${allCats().map(card).join('')}
        <section class="wish wish-new"><button type="button" class="wish-new-btn" data-action="wish-cat">${ui.icon('plus')}<span>Nouvelle liste</span></button>
          ${SUGG.filter((g) => !W().cats.some((c) => U.norm(c.t) === U.norm(g.t))).length ? `<div class="wish-sugg">${SUGG.filter((g) => !W().cats.some((c) => U.norm(c.t) === U.norm(g.t))).map((g) => `<button type="button" class="chip" data-action="wish-cat-quick" data-t="${U.esc(g.t)}" data-i="${g.i}" data-tone="${g.tone}">${ui.icon(g.i)}${U.esc(g.t)}</button>`).join('')}</div>` : ''}
        </section>
        <section class="wish wish-budget tone-gold">
          <header class="wish-h"><span class="wish-ic">${ui.icon('wallet')}</span><h3>La routine budget pour réaliser tout ça</h3></header>
          <div class="wish-sum"><div><b>${todo.length}</b><span>envies à vivre</span></div><div><b>${euro(cost)}</b><span>estimé</span></div><div><b>${done.length}</b><span>déjà vécues</span></div></div>
          <textarea class="wish-routine" data-change="wish-budget" rows="5" placeholder="Ex. 50 € de côté le 5 de chaque mois sur le livret « envies ». Un resto par mois, un week-end par trimestre.">${U.esc(w.budget || '')}</textarea>
          <p class="field-hint">Le montant estimé additionne les coûts que tu notes sur tes envies (facultatif : touche une envie pour l’ajouter).</p>
        </section>
      </div>`;
  };

  QG.wishesMount = (root) => {
    root.querySelectorAll('.wish-add').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault(); const inp = f.querySelector('input'); const t = inp.value.trim(); if (!t) return;
      W().items.push({ id: U.uid('wi'), cat: f.dataset.cat, text: t, done: false, doneAt: null, cost: null, note: '', createdAt: new Date().toISOString() });
      S.commit();
      requestAnimationFrame(() => { const n = document.querySelector(`.wish-add[data-cat="${f.dataset.cat}"] input`); if (n) n.focus(); });
    }));
  };

  QG.actions['wish-toggle'] = (el) => {
    const x = W().items.find((i) => i.id === el.dataset.id); if (!x) return;
    x.done = !x.done; x.doneAt = x.done ? U.today() : null; S.commit();
    if (x.done) ui.toast('Vécu ✓ Une envie de moins sur la liste, un souvenir de plus.', 'success');
  };
  QG.actions['wish-cat-quick'] = (el) => {
    W().cats.push({ k: U.uid('wc'), t: el.dataset.t, i: el.dataset.i, tone: el.dataset.tone }); S.commit();
    ui.toast('Liste ajoutée', 'success');
  };
  // Créer ou modifier une liste à moi : nom, icône, couleur (et la supprimer avec ses envies).
  QG.actions['wish-cat'] = (el) => {
    const w = W(); const c = el.dataset.k ? w.cats.find((x) => x.k === el.dataset.k) : null;
    const cur = c || { t: '', i: 'gift', tone: 'rose' };
    ui.modal({ title: c ? 'Modifier la liste' : 'Nouvelle liste', body: `<form class="form-grid">
        <label class="field span-2"><span class="field-label">Nom de la liste</span><input type="text" name="t" value="${U.esc(cur.t)}" placeholder="Ex. Les concerts que je veux voir"></label>
        <div class="field span-2"><span class="field-label">Icône</span><div class="wish-pick">${ICONS.map((i) => `<label><input type="radio" name="i" value="${i}" ${i === cur.i ? 'checked' : ''}><span>${ui.icon(i)}</span></label>`).join('')}</div></div>
        <div class="field span-2"><span class="field-label">Couleur</span><div class="wish-pick wish-tones">${Object.entries(TONES).map(([k, l]) => `<label class="tone-${k}"><input type="radio" name="tone" value="${k}" ${k === cur.tone ? 'checked' : ''}><span title="${l}"></span></label>`).join('')}</div></div></form>`,
      onMount: (m) => { const i = m.querySelector('[name=t]'); if (i) i.focus(); },
      actions: (c ? [{ label: 'Supprimer la liste', kind: 'danger', run: () => {
          const n = w.items.filter((x) => x.cat === c.k).length;
          setTimeout(() => ui.confirm({ title: 'Supprimer cette liste ?', message: n ? `Ses ${n} envie(s) seront supprimées aussi.` : 'Elle est vide.', confirmLabel: 'Supprimer', danger: true,
            onConfirm: () => { const keepC = w.cats.slice(), keepI = w.items.slice(); w.cats = w.cats.filter((x) => x !== c); w.items = w.items.filter((x) => x.cat !== c.k); S.commit();
              ui.toast('Liste supprimée', '', { label: 'Annuler', run: () => { w.cats = keepC; w.items = keepI; S.commit(); } }); } }), 0);
          return true; } }] : []).concat([{ label: 'Annuler' }, { label: c ? 'Enregistrer' : 'Créer la liste', kind: 'primary', run: (m) => {
          const t = m.querySelector('[name=t]').value.trim(); if (!t) { ui.toast('Donne un nom à ta liste.', 'error'); return false; }
          const i = (m.querySelector('[name=i]:checked') || {}).value || 'gift'; const tone = (m.querySelector('[name=tone]:checked') || {}).value || 'rose';
          if (c) Object.assign(c, { t, i, tone }); else w.cats.push({ k: U.uid('wc'), t, i, tone });
          S.commit(); return true; } }]) });
  };
  QG.actions['wish-budget'] = (el) => { W().budget = el.value; S.commit({ silent: true }); };
  QG.actions['wish-edit'] = (el) => {
    const w = W(); const x = w.items.find((i) => i.id === el.dataset.id); if (!x) return;
    ui.modal({ title: 'Mon envie', body: `<form class="form-grid">
        <label class="field span-2"><span class="field-label">Envie</span><input type="text" name="text" value="${U.esc(x.text)}"></label>
        <label class="field"><span class="field-label">Liste</span><select name="cat">${allCats().map((c) => `<option value="${c.k}" ${c.k === x.cat ? 'selected' : ''}>${U.esc(c.t)}</option>`).join('')}</select></label>
        <label class="field"><span class="field-label">Coût estimé (€, facultatif)</span><input type="number" name="cost" min="0" step="1" value="${x.cost || ''}"></label>
        <label class="field span-2"><span class="field-label">Notes (adresse, lien, avec qui…)</span><textarea name="note" rows="3">${U.esc(x.note || '')}</textarea></label></form>`,
      actions: [
        { label: 'Supprimer', kind: 'danger', run: () => { const i = w.items.indexOf(x); w.items.splice(i, 1); S.commit(); ui.toast('Envie retirée', '', { label: 'Annuler', run: () => { w.items.splice(i, 0, x); S.commit(); } }); return true; } },
        { label: 'En faire une tâche', run: () => { S.addTask({ title: x.text, inbox: true }); ui.toast('Ajoutée dans Mes tâches', 'success'); return true; } },
        { label: 'Enregistrer', kind: 'primary', run: (m) => {
          const g = (n) => m.querySelector(`[name=${n}]`).value;
          const t = g('text').trim(); if (!t) { ui.toast('Écris ton envie.', 'error'); return false; }
          x.text = t; x.cat = g('cat'); x.cost = +g('cost') > 0 ? +g('cost') : null; x.note = g('note').trim(); S.commit(); return true; } }] });
  };
})();
