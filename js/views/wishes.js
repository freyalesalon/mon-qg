/* Mon QG — Nos envies : des listes de choses à vivre (restos, voyages, livres…), communes à la famille ou privées
   (cadenas), à ranger à la main, à placer dans l'agenda et à cocher quand c'est vécu. Données : js/wishes-data.js. */
(function () {
  const { U, store: S, ui, wishes: D } = QG;
  const ICONS = ['gift', 'pin', 'sun', 'users', 'cart', 'heart', 'star', 'plate', 'book', 'sparkle', 'home', 'cam', 'horse', 'palette', 'coffee', 'cake'];
  const TONES = { rose: 'Rose', lav: 'Lavande', peach: 'Pêche', gold: 'Doré' };
  const SUGG = [{ t: 'Ce que je veux m’acheter', i: 'cart', tone: 'peach', priv: true }, { t: 'Les voyages à faire', i: 'pin', tone: 'lav' }, { t: 'Les sorties en famille', i: 'users', tone: 'rose' }];
  const euro = (n) => (Math.round(n) || 0).toLocaleString('fr-FR') + ' €';
  const inFoyer = () => !!(QG.sync && QG.sync.inFoyer());
  // Qui écrit : la personne du compte (et non celle affichée à l'écran) dès qu'un espace famille existe.
  const me = () => (inFoyer() ? QG.sync.myRole() : S.state.settings.currentPerson || 'moi');
  const listLabel = (c) => c.t + (c.priv ? ' (privée)' : '');

  QG.wishesPage = () => {
    const st = S.state; const lists = D.lists(st);
    const row = (x) => {
      const t = D.planned(st, x.id);
      return `<li class="${x.done ? 'is-done' : ''}" data-wish="${x.id}">
        <button type="button" class="wish-grip" data-grip="wish" aria-label="Déplacer : ${U.esc(x.text)} (flèches haut et bas)" title="Faire glisser pour déplacer">${ui.icon('grip')}</button>
        <button type="button" class="wish-check" data-action="wish-toggle" data-id="${x.id}" aria-pressed="${!!x.done}" aria-label="${x.done ? 'Pas encore fait' : 'Fait'} : ${U.esc(x.text)}">${ui.icon('check')}</button>
        <button type="button" class="wish-t" data-action="wish-edit" data-id="${x.id}"><span>${U.esc(x.text)}</span>${x.cost ? `<em>${euro(x.cost)}</em>` : ''}${x.by && x.by !== me() ? `<em>idée de ${U.esc(S.personName(x.by))}</em>` : ''}${x.done && x.doneAt ? `<em>vécu le ${U.esc(U.fmtShort(x.doneAt))}</em>` : ''}</button>
        ${QG.instaLink(x.link)}${x.done ? '' : t ? `<button type="button" class="wish-cal is-on" data-action="task-edit" data-id="${t.id}" aria-label="Dans l’agenda : ${U.esc(t.title)}" title="${U.esc(t.title)}">${ui.icon('calendar')}${t.plannedDate ? `<small>${U.esc(U.fmtDM(t.plannedDate))}</small>` : ''}</button>`
          : `<button type="button" class="wish-cal" data-action="wish-plan" data-id="${x.id}" aria-label="Mettre dans l’agenda : ${U.esc(x.text)}" title="Mettre dans l’agenda">${ui.icon('calendar')}</button>`}
      </li>`;
    };
    const card = (c) => {
      const list = D.itemsOf(st, c.k); const n = list.filter((x) => x.done).length;
      return `<section class="wish tone-${c.tone} ${c.priv ? 'is-priv' : ''}" data-list="${c.k}">
        <header class="wish-h"><button type="button" class="wish-grip" data-grip="list" aria-label="Déplacer la liste ${U.esc(c.t)} (flèches)" title="Faire glisser pour déplacer la liste">${ui.icon('grip')}</button><span class="wish-ic">${ui.icon(c.i)}</span><h3>${U.esc(c.t)}</h3>
          ${c.priv ? `<span class="wish-lock" role="img" aria-label="Liste privée" title="Liste privée : visible par toi seule ou toi seul">${ui.icon('lock')}</span>` : ''}${list.length ? `<span class="wish-n">${n}/${list.length}</span>` : ''}${c.mine ? `<button type="button" class="wish-cat-edit" data-action="wish-cat" data-k="${c.k}" aria-label="Modifier la liste ${U.esc(c.t)}">${ui.icon('edit')}</button>` : ''}</header>
        <ul class="wish-list" data-drop="${c.k}">${list.map(row).join('')}</ul>
        <form class="wish-add" data-cat="${c.k}"><input type="text" name="t" placeholder="${U.esc(c.ph)}" aria-label="Ajouter : ${U.esc(c.t)}" autocomplete="off"><button type="submit" aria-label="Ajouter">${ui.icon('plus')}</button></form>
      </section>`;
    };
    const sugg = SUGG.filter((g) => !lists.some((c) => U.norm(c.t) === U.norm(g.t)));
    return `
      <div class="wish-intro"><p class="wish-script">la vie qu’on s’offre</p>${QG.instaButton()}</div>
      <div class="wish-grid">${lists.map(card).join('')}
        <section class="wish wish-new"><button type="button" class="wish-new-btn" data-action="wish-cat">${ui.icon('plus')}<span>Nouvelle liste</span></button>
          ${sugg.length ? `<div class="wish-sugg">${sugg.map((g) => `<button type="button" class="chip" data-action="wish-cat-quick" data-t="${U.esc(g.t)}" data-i="${g.i}" data-tone="${g.tone}" data-priv="${g.priv ? 1 : ''}">${ui.icon(g.priv ? 'lock' : g.i)}${U.esc(g.t)}</button>`).join('')}</div>` : ''}
        </section>
      </div>`;
  };

  // ---- Déplacer une envie, avec les garde-fous de confidentialité ----
  const moveWish = (x, k, beforeId) => {
    const st = S.state; const to = D.list(st, k); if (!to) return;
    if (!D.canMove(st, x, k, me())) { ui.toast(`C’est l’idée de ${S.personName(x.by)} : elle reste dans une liste commune.`); QG.render(); return; }
    const go = () => { D.move(S.state, x, k, beforeId); S.commit(); };
    if (D.isPrivate(st, x) && !to.priv) {
      QG.render();   // l'envie reprend sa place tant que le partage n'est pas confirmé
      ui.modal({ title: 'Partager cette envie ?', body: `<p class="lead-text">« ${U.esc(x.text)} » est dans une liste privée. Dans « ${U.esc(to.t)} », toute la famille la verra${x.note ? ', avec ta note' : ''}.</p>`,
        actions: [{ label: 'Laisser en privé' }, { label: 'Partager', kind: 'primary', run: () => { go(); return true; } }] });
      return;
    }
    go();
  };

  // Glisser au doigt ou à la souris, depuis la poignée. « ok » reçoit l'élément et sa nouvelle place.
  const dragSort = (root, { grip, item, zone, done }) => root.querySelectorAll(grip).forEach((g) => {
    g.addEventListener('pointerdown', (e) => {
      if (e.button) return; e.preventDefault(); g.focus();
      const el = g.closest(item); let moved = false; let last = { x: e.clientX, y: e.clientY }; let raf = 0;
      el.classList.add('is-lift'); document.body.classList.add('is-sorting');
      const place = () => {
        const under = document.elementFromPoint(last.x, last.y); const z = under && under.closest(zone); if (!z || !root.contains(z)) return;
        const box = z.matches('.wish') ? z.querySelector('.wish-list') : z;
        const over = under.closest(item);
        if (over === el) return;
        if (over) { const r = over.getBoundingClientRect(); const o = el.getBoundingClientRect(); const sameRow = Math.abs(r.top - o.top) < 8 && item !== 'li[data-wish]';
          const after = sameRow ? last.x > r.left + r.width / 2 : last.y > r.top + r.height / 2; over.parentNode.insertBefore(el, after ? over.nextSibling : over); } else if (item === 'li[data-wish]' && box !== el.parentNode) box.appendChild(el);
        moved = true;
      };
      const scroll = () => { const m = 70; const dy = last.y < m ? -10 : last.y > innerHeight - m - 50 ? 10 : 0; if (dy) { window.scrollBy(0, dy); place(); } raf = requestAnimationFrame(scroll); };
      const mv = (ev) => { if (ev.pointerId !== e.pointerId) return; if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return; last = { x: ev.clientX, y: ev.clientY }; place(); };
      const end = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        cancelAnimationFrame(raf); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
        el.classList.remove('is-lift'); document.body.classList.remove('is-sorting');
        if (ev.type === 'pointercancel') QG.render(); else if (moved) done(el);
      };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end); raf = requestAnimationFrame(scroll);
    });
    g.addEventListener('keydown', (e) => {
      const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault();
      const el = g.closest(item); const n = d < 0 ? el.previousElementSibling : el.nextElementSibling; if (!n || !n.matches(item)) return;
      n.parentNode.insertBefore(el, d < 0 ? n : n.nextSibling);
      const sel = el.dataset.wish ? `[data-wish="${el.dataset.wish}"] .wish-grip` : `[data-list="${el.dataset.list}"] .wish-h .wish-grip`;
      done(el); const f = document.querySelector(sel); if (f) f.focus();
    });
  });

  QG.wishesMount = (root) => {
    root.querySelectorAll('.wish-add').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault(); const t = f.querySelector('input').value.trim(); if (!t) return;
      D.add(S.state, f.dataset.cat, t, me()); S.commit();
      requestAnimationFrame(() => { const n = document.querySelector(`.wish-add[data-cat="${f.dataset.cat}"] input`); if (n) n.focus(); });
    }));
    dragSort(root, { grip: '[data-grip=wish]', item: 'li[data-wish]', zone: '.wish[data-list]', done: (el) => {
      const x = D.find(S.state, el.dataset.wish); if (!x) { QG.render(); return; }
      const n = el.nextElementSibling; moveWish(x, el.parentNode.dataset.drop, n ? n.dataset.wish : null); } });
    dragSort(root, { grip: '[data-grip=list]', item: '.wish[data-list]', zone: '.wish-grid', done: () => {
      S.state.wishes.order = [...root.querySelectorAll('.wish[data-list]')].map((c) => c.dataset.list); S.commit(); } });
  };

  QG.actions['wish-toggle'] = (el) => {
    const x = D.find(S.state, el.dataset.id); if (!x) return;
    x.done = !x.done; x.doneAt = x.done ? U.today() : null; D.touch(S.state, x); S.commit();
    if (x.done) ui.toast('Vécu ✓ Une envie de moins sur la liste, un souvenir de plus.', 'success');
  };
  QG.actions['wish-cat-quick'] = (el) => {
    D.addList(S.state, { t: el.dataset.t, i: el.dataset.i, tone: el.dataset.tone, priv: !!el.dataset.priv }, me()); S.commit();
    ui.toast(el.dataset.priv ? 'Liste privée ajoutée' : 'Liste commune ajoutée', 'success');
  };
  // Créer ou modifier une liste : nom, icône, couleur, cadenas (et la supprimer avec ses envies).
  QG.actions['wish-cat'] = (el) => {
    const k = el.dataset.k; const c = k ? D.list(S.state, k) : null; const own = c && D.ownList(S.state, k);
    const cur = c || { t: '', i: 'gift', tone: 'rose', priv: false };
    const canLock = !c || c.priv || D.canLock(S.state, k, me()); const canDel = c && (c.priv || !own.by || own.by === me());
    ui.modal({ title: c ? 'Modifier la liste' : 'Nouvelle liste', body: `<form class="form-grid">
        <label class="field span-2"><span class="field-label">Nom de la liste</span><input type="text" name="t" value="${U.esc(cur.t)}" placeholder="Ex. Les concerts à voir"></label>
        <label class="check span-2 wish-priv"><input type="checkbox" name="priv" ${cur.priv ? 'checked' : ''} ${canLock ? '' : 'disabled'}><span>${ui.icon('lock')}Liste privée : je suis la seule personne à la voir</span></label>
        ${canLock ? '' : '<p class="field-hint span-2">D’autres y ont mis des idées : cette liste reste commune.</p>'}
        <div class="field span-2"><span class="field-label">Icône</span><div class="wish-pick">${ICONS.map((i) => `<label><input type="radio" name="i" value="${i}" ${i === cur.i ? 'checked' : ''}><span>${ui.icon(i)}</span></label>`).join('')}</div></div>
        <div class="field span-2"><span class="field-label">Couleur</span><div class="wish-pick wish-tones">${Object.entries(TONES).map(([tk, l]) => `<label class="tone-${tk}"><input type="radio" name="tone" value="${tk}" ${tk === cur.tone ? 'checked' : ''}><span title="${l}"></span></label>`).join('')}</div></div></form>`,
      onMount: (m) => { const i = m.querySelector('[name=t]'); if (i) i.focus(); },
      actions: (canDel ? [{ label: 'Supprimer la liste', kind: 'danger', run: () => {
          const n = D.itemsOf(S.state, k).length;
          setTimeout(() => ui.confirm({ title: 'Supprimer cette liste ?', message: n ? `${n > 1 ? `Ses ${n} envies seront supprimées` : 'Son envie sera supprimée'} aussi${c.priv ? '' : ', pour toute la famille'}.` : 'Elle est vide.', confirmLabel: 'Supprimer', danger: true,
            onConfirm: () => { S.pushSnapshot('Avant suppression d’une liste d’envies'); D.dropList(S.state, k); S.commit(); ui.toast('Liste supprimée'); } }), 0);
          return true; } }] : []).concat([{ label: 'Annuler' }, { label: c ? 'Enregistrer' : 'Créer la liste', kind: 'primary', run: (m) => {
          const d = ui.formData(m); const t = d.t.trim(); if (!t) { ui.toast('Donne un nom à ta liste.', 'error'); return false; }
          if (!c) { D.addList(S.state, { t, i: d.i || 'gift', tone: d.tone || 'rose', priv: d.priv }, me()); S.commit(); return true; }
          const cat = D.ownList(S.state, k); Object.assign(cat, { t, i: d.i || cat.i, tone: d.tone || cat.tone }); D.touch(S.state, cat);
          if (canLock && !!d.priv !== !!c.priv) { D.setPrivate(S.state, k, !!d.priv); ui.toast(d.priv ? 'Liste privée : toi seul·e la vois' : 'Liste commune : toute la famille la voit', 'success'); }
          S.commit(); return true; } }]) });
  };
  QG.actions['wish-edit'] = (el) => {
    const x = D.find(S.state, el.dataset.id); if (!x) return; const lists = D.lists(S.state).filter((c) => D.canMove(S.state, x, c.k, me()));
    ui.modal({ title: 'Cette envie', body: `<form class="form-grid">
        <label class="field span-2"><span class="field-label">Envie</span><input type="text" name="text" value="${U.esc(x.text)}"></label>
        <label class="field"><span class="field-label">Liste</span><select name="cat">${lists.map((c) => `<option value="${c.k}" ${c.k === x.cat ? 'selected' : ''}>${U.esc(listLabel(c))}</option>`).join('')}</select></label>
        <label class="field"><span class="field-label">Coût estimé (€, facultatif)</span><input type="number" name="cost" min="0" step="1" value="${x.cost || ''}"></label>
        <label class="field span-2"><span class="field-label">Notes (adresse, lien, avec qui…)</span><textarea name="note" rows="3">${U.esc(x.note || '')}</textarea></label></form>`,
      actions: [
        { label: 'Supprimer', kind: 'danger', run: () => { const priv = D.isPrivate(S.state, x); D.remove(S.state, x); S.commit(); ui.toast('Envie retirée', '', { label: 'Annuler', run: () => { D.restore(S.state, x, priv); S.commit(); } }); return true; } },
        { label: 'Mettre dans l’agenda', run: () => { setTimeout(() => plan(x.id), 0); return true; } },
        { label: 'Enregistrer', kind: 'primary', run: (m) => {
          const d = ui.formData(m); const t = d.text.trim(); if (!t) { ui.toast('Écris ton envie.', 'error'); return false; }
          const cur = D.find(S.state, x.id) || x;
          Object.assign(cur, { text: t, cost: +d.cost > 0 ? +d.cost : null, note: d.note.trim() }); D.touch(S.state, cur);
          if (d.cat !== cur.cat) { S.commit({ silent: true }); setTimeout(() => moveWish(cur, d.cat, null), 0); } else S.commit();
          return true; } }] });
  };

  // ---- Mettre une envie dans l'agenda : une tâche liée, au titre modifiable, sans toucher à l'envie ----
  const plan = (id, day) => {
    const st = S.state; const x = D.find(st, id); if (!x) return; const c = D.list(st, x.cat); const today = U.today();
    const verbs = D.VERBS.concat(c.verb && !D.VERBS.includes(c.verb) ? [c.verb] : []);
    ui.modal({ title: 'Mettre dans l’agenda', body: `<form class="form-grid" id="wish-plan">
        <div class="field span-2"><span class="field-label">Commencer par</span><div class="chip-row">${verbs.map((v) => `<button type="button" class="chip chip-btn" data-verb="${v}">${v}</button>`).join('')}<button type="button" class="chip chip-btn" data-verb="">Rien</button></div></div>
        <label class="field span-2"><span class="field-label">Titre dans l’agenda</span><input type="text" name="title" value="${U.esc(D.taskFor(st, x, null).title)}"></label>
        <label class="field"><span class="field-label">Quel jour</span><input type="date" name="date" value="${day || today}" required></label>
        ${c.priv ? '' : `<label class="field"><span class="field-label">Qui s’en occupe</span>${ui.select('who', ui.personOptions().concat([{ value: '__famille', label: 'Famille (tous)' }]), me())}</label>`}
        ${c.priv ? `<p class="field-hint span-2">Liste privée : la tâche reste visible par toi seul·e.</p>` : ''}</form>`,
      onMount: (m) => m.querySelectorAll('[data-verb]').forEach((b) => b.addEventListener('click', () => { const i = m.querySelector('[name=title]'); i.value = b.dataset.verb ? `${b.dataset.verb} : ${x.text}` : x.text; i.focus(); })),
      actions: [{ label: 'Annuler' }, { label: 'Mettre dans l’agenda', kind: 'primary', run: (m) => {
        const d = ui.formData(m); if (!d.title.trim() || !U.isISODate(d.date)) { ui.toast('Il faut un titre et un jour.', 'error'); return false; }
        const all = S.state.settings.people.map((p) => p.id); const fam = d.who === '__famille'; const owner = fam || !d.who ? me() : d.who;
        S.addTask(Object.assign(D.taskFor(S.state, x, d.date, { title: d.title.trim() }), { ownerId: owner, withIds: fam ? all.filter((p) => p !== owner) : [] }));
        ui.toast(`Dans l’agenda : ${U.relDay(d.date).toLowerCase()}`, 'success'); return true; } }] });
  };
  QG.actions['wish-plan'] = (el) => plan(el.dataset.id, el.dataset.day);

  // Réserve d'envies au-dessus du carnet : à faire glisser sur un jour (ordinateur) ou à toucher (téléphone).
  let trayOpen = false; let trayList = '';
  document.addEventListener('toggle', (e) => { if (e.target.classList && e.target.classList.contains('wish-tray')) trayOpen = e.target.open; }, true);
  // « span » et non « button » : les navigateurs ne laissent pas glisser un bouton.
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('wish-chip')) { e.preventDefault(); e.target.click(); } });
  QG.wishTray = () => {
    const st = S.state; const open = (c) => D.itemsOf(st, c.k).filter((x) => !x.done && !D.planned(st, x.id));
    const lists = D.lists(st).filter((c) => open(c).length); if (!lists.length) return '';
    const cur = lists.find((c) => c.k === trayList) || lists[0];
    return `<details class="wish-tray" ${trayOpen ? 'open' : ''}><summary>${ui.icon('plane')}<span>Piocher dans nos envies</span></summary>
      <div class="chip-row">${lists.map((c) => `<button type="button" class="chip chip-btn ${c === cur ? 'on' : ''}" data-action="wish-tray" data-k="${c.k}" aria-pressed="${c === cur}">${ui.icon(c.priv ? 'lock' : c.i)}${U.esc(c.t)}</button>`).join('')}</div>
      <div class="wish-chips">${open(cur).map((x) => `<span role="button" tabindex="0" class="wish-chip tone-${cur.tone}" draggable="true" data-drag="w:${x.id}" data-action="wish-plan" data-id="${x.id}">${U.esc(x.text)}</span>`).join('')}</div>
      <p class="field-hint">Fais glisser une envie sur un jour, ou touche-la pour choisir la date.</p></details>`;
  };
  QG.actions['wish-tray'] = (el) => { trayList = el.dataset.k; trayOpen = true; QG.render(); };
  QG.wishDrop = (id, day) => {
    const x = D.find(S.state, id); if (!x) return;
    const t = S.addTask(Object.assign(D.taskFor(S.state, x, day), { ownerId: me() }));
    if (t) ui.toast(`« ${t.title} » : ${U.relDay(day).toLowerCase()}`, 'success', { label: 'Modifier', run: () => QG.taskEditor.open(t.id) });
  };
})();
