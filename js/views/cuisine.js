/* Mon QG — Cuisine (phase 3) : menus de la semaine, liste de courses, livre de recettes. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, K = QG.kitchen;
  const kit = () => S.state.kitchen;
  const weekOf = (p) => U.startOfWeek(U.isISODate(p.semaine || '') ? p.semaine : U.today());
  const weekNav = (tab, mon) => {
    const sun = U.addDays(mon, 6);
    return `<div class="k-weeknav"><a class="icon-btn" href="#/cuisine?onglet=${tab}&semaine=${U.addDays(mon, -7)}" aria-label="Semaine précédente">${ui.icon('chevronLeft')}</a>
      <span class="k-week">Du ${+mon.slice(8)}${mon.slice(5, 7) !== sun.slice(5, 7) ? ' ' + U.fmtShort(mon).split(' ').slice(2).join(' ') : ''} au ${U.esc(U.fmtShort(sun).split(' ').slice(1).join(' '))}</span>
      <a class="icon-btn" href="#/cuisine?onglet=${tab}&semaine=${U.addDays(mon, 7)}" aria-label="Semaine suivante">${ui.icon('chevronRight')}</a>
      ${mon !== U.startOfWeek(U.today()) ? `<a class="btn btn-ghost btn-sm" href="#/cuisine?onglet=${tab}">Cette semaine</a>` : ''}</div>`;
  };
  const time = (r) => { const t = (+r.prepMin || 0) + (+r.cookMin || 0); return t ? (t >= 60 ? `${Math.floor(t / 60)} h${t % 60 ? String(t % 60).padStart(2, '0') : ''}` : `${t} min`) : ''; };

  // ---------- Menus ----------
  const menusView = (p) => {
    const k = kit(); const mon = weekOf(p); const today = U.today();
    const rem = K.reminders(k, today, 3);
    return `
      ${rem.length ? `<section class="k-remind">${ui.icon('alert')}<div>${rem.map((x) => `<p><b>${U.esc(x.text)}</b> <span class="muted">pour ${U.esc(x.recipe.replace(/ \(exemple\)$/, ''))}, ${U.esc(U.relDay(x.date).toLowerCase())} ${x.slot === 'diner' ? 'soir' : 'midi'}</span></p>`).join('')}</div></section>` : ''}
      <div class="k-bar">${weekNav('menus', mon)}<span class="btn-row"><button type="button" class="btn btn-soft btn-sm" data-action="menu-shift" data-from="${mon > today ? mon : today}">${ui.icon('arrowRight')}Décaler d’un jour</button><button type="button" class="btn btn-ghost btn-sm" data-action="ed-paste">${ui.icon('upload')}Coller des menus (IA)</button></span></div>
      <div class="k-week-grid">${K.weekDays(mon).map((d) => `<div class="k-day ${d === today ? 'is-today' : ''} ${d < today ? 'is-past' : ''}">
          <div class="k-day-h"><span>${U.esc(U.WEEKDAYS[U.weekday(d)].slice(0, 3))}.</span><b>${+d.slice(8)}</b></div>
          ${K.SLOTS.map(([sl, lab]) => { const s = K.slot(k, d, sl); const r = s && s.type === 'recipe' ? K.recipe(k, s.recipeId) : null;
            return `<button type="button" class="k-slot ${s ? 'is-set k-' + s.type : ''}" data-action="menu-pick" data-date="${d}" data-slot="${sl}" aria-label="${lab} du ${U.esc(U.fmtShort(d))} : ${s ? U.esc(K.slotLabel(k, s)) : 'à choisir'}">
              <small>${lab}</small>${s ? `<span class="k-slot-name">${U.esc(K.slotLabel(k, s).replace(/ \(exemple\)$/, ''))}</span>${r ? `<span class="k-slot-meta">${K.dishes(k, s).length > 1 ? K.dishes(k, s).length + ' plats · ' : ''}${s.servings || r.servings} pers.${r.prepAhead && r.prepAhead.text ? ' · ' + ui.icon('clock') : ''}</span>` : ''}` : `<span class="k-slot-add">${ui.icon('plus')}</span>`}</button>`; }).join('')}
        </div>`).join('')}</div>
      <p class="field-hint">Chaque repas avec recette apparaît dans le programme du jour (« Cuisiner : … ») et, s’il y a quelque chose à anticiper, la veille ou le matin. Touche un repas pour choisir une recette, des restes ou un repas libre. Cuisine pour plus de personnes (ex. 6 au lieu de 4) pour avoir des restes, puis choisis « Restes » un autre jour : ils n’ajoutent rien aux courses.</p>`;
  };

  QG.actions['menu-pick'] = (el) => {
    const k = kit(); const d = el.dataset.date, sl = el.dataset.slot; const cur = K.slot(k, d, sl);
    const lab = (K.SLOTS.find((x) => x[0] === sl) || [])[1];
    // Restes possibles : les 7 jours précédents (même d'une autre semaine), et le midi du jour pour le soir.
    const sources = Array.from({ length: 8 }, (_, i) => U.addDays(d, i - 7)).flatMap((x) => K.SLOTS.map(([s2, l2]) => ({ d: x, s: s2, l: l2, v: K.slot(k, x, s2) })))
      .filter((x) => x.v && x.v.type === 'recipe' && (x.d < d || (x.d === d && x.s === 'dejeuner' && sl === 'diner')));
    const recipes = k.recipes.slice().sort((a, b) => (b.favorite - a.favorite) || a.name.localeCompare(b.name, 'fr'));
    const save = (v) => { if (k.skipAuto) delete k.skipAuto[d]; (k.menus[d] = k.menus[d] || {})[sl] = v; S.commit(); ui.closeModal(); ui.toast('Menu enregistré', 'success'); };
    ui.modal({
      title: `${lab} · ${U.cap(U.fmtDay(d))}`,
      body: `<div class="k-pick">
        <div class="k-pick-top"><input type="search" class="k-search" placeholder="Chercher une recette…" aria-label="Chercher une recette">
          <label class="k-serv">Pour <input type="number" min="1" max="30" name="servings" value="${(cur && cur.servings) || k.prefs.defaultServings || 4}" aria-label="Nombre de personnes"> pers.</label>
          <label class="k-serv">Qui cuisine ${ui.select('cook', S.state.settings.people.filter((pp) => !pp.kid).map((pp) => ({ value: pp.id, label: pp.name })), (cur && cur.cook) || k.prefs.cook || 'conjoint')}</label></div>
        ${recipes.length ? `<div class="k-pick-list">${recipes.map((r) => { const ex = K.excluded(k, r); const on = K.dishes(k, cur).some((x) => x.recipeId === r.id); return `<button type="button" class="k-pick-r ${on ? 'is-on' : ''}" aria-pressed="${on}" data-r="${r.id}" data-q="${U.esc(U.norm(r.name + ' ' + r.category + ' ' + r.ingredients.map((i) => i.name).join(' ')))}">
            <b>${r.favorite ? '★ ' : ''}${U.esc(r.name)}</b><small>${U.esc(K.catLabel(r))}${time(r) ? ' · ' + time(r) : ''}${ex.length ? ` · <span class="k-warn">contient ${U.esc(ex.join(', '))}</span>` : ''}</small></button>`; }).join('')}</div>`
          : `<p class="muted">Pas encore de recette. Ajoute-en dans l’onglet Recettes, ou note un repas libre ci-dessous.</p>`}
        ${recipes.length ? '<p class="field-hint">Touche une ou plusieurs recettes (ex. brunch : crêpes, œufs brouillés, salade de fruits), puis « Enregistrer le repas ».</p>' : ''}
        ${sources.length ? `<label class="field"><span class="field-label">Ou des restes</span>${ui.select('leftover', [{ value: '', label: 'Choisir le repas d’origine…' }].concat(sources.map((x) => ({ value: x.d + '|' + x.s, label: `${U.cap(U.fmtShort(x.d))} ${x.l.toLowerCase()} · ${K.slotLabel(k, x.v)}` }))), cur && cur.type === 'leftover' ? cur.fromDate + '|' + cur.fromSlot : '')}</label>` : ''}
        <form class="k-freeform"><label class="field"><span class="field-label">Ou un repas libre</span><input type="text" name="label" value="${U.esc(cur && cur.type === 'free' ? cur.label : '')}" placeholder="Restaurant, pizza, chez mamie…" autocomplete="off"></label><button type="submit" class="btn btn-soft btn-sm">OK</button></form>
      </div>`,
      actions: [].concat(cur ? [{ label: 'Vider ce repas', kind: 'danger-ghost', run: () => { if (sl === 'dejeuner') { k.skipAuto = k.skipAuto || {}; k.skipAuto[d] = true; } delete k.menus[d][sl]; if (!Object.keys(k.menus[d]).length) delete k.menus[d]; S.commit(); return true; } }] : [], [{ label: 'Fermer' },
        { label: 'Enregistrer le repas', kind: 'primary', run: (m) => {
          const ids = [...m.querySelectorAll('.k-pick-r.is-on')].map((b) => b.dataset.r);
          if (!ids.length) { ui.toast('Touche au moins une recette (ou note un repas libre).', 'error'); return false; }
          const n = Math.max(1, +m.querySelector('[name=servings]').value || 4); const c = m.querySelector('[name=cook]');
          save({ type: 'recipe', recipeId: ids[0], servings: n, more: ids.slice(1).map((id) => ({ recipeId: id, servings: n })), cook: c && c.value !== (k.prefs.cook || 'conjoint') ? c.value : undefined });
        } }]),
      onMount: (m) => {
        const q = m.querySelector('.k-search'); const serv = m.querySelector('[name=servings]');
        if (q) { q.addEventListener('input', () => { const n = U.norm(q.value); m.querySelectorAll('.k-pick-r').forEach((b) => { b.hidden = n && !b.dataset.q.includes(n); }); }); }   // le curseur est placé par ui.modal, sans le reprendre à qui écrit déjà
        m.querySelectorAll('.k-pick-r').forEach((b) => b.addEventListener('click', () => { const on = !b.classList.contains('is-on'); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }));
        const lo = m.querySelector('[name=leftover]'); if (lo) lo.addEventListener('change', () => { if (!lo.value) return; const [fd, fs] = lo.value.split('|'); save({ type: 'leftover', fromDate: fd, fromSlot: fs }); });
        m.querySelector('.k-freeform').addEventListener('submit', (e) => { e.preventDefault(); const v = m.querySelector('.k-freeform [name=label]').value.trim(); if (v) save({ type: 'free', label: v }); });
      }
    });
  };

  // ---------- Courses ----------
  const coursesView = (p) => {
    const k = kit(); const mon = weekOf(p);
    const { items, removed } = K.shoppingList(k, mon);
    const todo = items.filter((x) => !x.checked), done = items.filter((x) => x.checked);
    const row = (x) => `<li class="${x.checked ? 'is-checked' : ''}">
      <label class="k-item"><input type="checkbox" data-change="shop-check" data-week="${mon}" data-key="${U.esc(x.key)}" ${x.checked ? 'checked' : ''}>
        <span class="k-box">${ui.icon('check')}</span>
        <span class="k-item-t"><b>${U.esc(x.name)}</b>${x.auto ? `${x.qty != null ? ` <span class="k-qty">${U.esc(K.display(x.qty, x.unit))}${x.noQty ? ' +' : ''}</span>` : ''}<small>${U.esc(x.from.map((n) => n.replace(/ \(exemple\)$/, '')).join(' · '))}</small>` : (x.label ? ` <span class="k-qty">${U.esc(x.label)}</span>` : '')}</span></label>
      ${x.auto ? `<button type="button" class="btn btn-ghost btn-sm k-have" data-action="shop-remove" data-week="${mon}" data-key="${U.esc(x.key)}" title="Déjà à la maison : retirer de la liste">J’en ai</button>` : `<button type="button" class="icon-btn" data-action="shop-del-extra" data-week="${mon}" data-id="${x.id}" aria-label="Supprimer ${U.esc(x.name)}">${ui.icon('close')}</button>`}
    </li>`;
    return `
      <div class="k-bar">${weekNav('courses', mon)}<a class="btn btn-ghost btn-sm" href="#/cuisine?onglet=menus&semaine=${mon}">${ui.icon('calendar')}Menus de la semaine</a></div>
      <section class="card k-shop">
        <div class="card-head"><h2>${ui.icon('cart')}Ma liste</h2><span class="muted small">${todo.length} à prendre${done.length ? ` · ${done.length} dans le panier` : ''}</span></div>
        <form class="k-add" data-week="${mon}"><input type="text" name="name" placeholder="Ajouter un article (lessive, pain…)" autocomplete="off" aria-label="Article à ajouter" required><input type="text" name="qty" placeholder="Qté" aria-label="Quantité"><button type="submit" class="btn btn-soft btn-sm">${ui.icon('plus')}Ajouter</button></form>
        ${items.length ? `<ul class="k-list">${todo.map(row).join('')}</ul>${done.length ? `<p class="k-sep">Dans le panier</p><ul class="k-list">${done.map(row).join('')}</ul><button type="button" class="btn btn-ghost btn-sm" data-action="shop-uncheck" data-week="${mon}">Tout décocher</button>` : ''}`
          : '<p class="muted">Rien pour l’instant : prévois des recettes dans les menus de la semaine, la liste se remplit toute seule.</p>'}
        ${removed.length ? `<details class="k-removed"><summary>${removed.length} article${removed.length > 1 ? 's' : ''} déjà à la maison</summary><ul class="k-list">${removed.map((x) => `<li><span class="k-item-t"><b>${U.esc(x.name)}</b>${x.qty != null ? ` <span class="k-qty">${U.esc(K.display(x.qty, x.unit))}</span>` : ''}</span><button type="button" class="btn btn-ghost btn-sm" data-action="shop-restore" data-week="${mon}" data-key="${U.esc(x.key)}">Remettre</button></li>`).join('')}</ul></details>` : ''}
      </section>
      <p class="field-hint">Les ingrédients identiques sont regroupés (ex. 2 recettes avec de l’ail → une seule ligne). Pas d’inventaire des placards : « J’en ai » retire juste l’article de la liste de cette semaine.</p>`;
  };
  const shop = (el) => K.shopState(kit(), el.dataset.week);
  QG.actions['shop-check'] = (el) => { const s = shop(el); s.checked = el.checked ? s.checked.concat(el.dataset.key) : s.checked.filter((x) => x !== el.dataset.key); S.commit(); };
  QG.actions['shop-remove'] = (el) => { const s = shop(el); if (!s.removed.includes(el.dataset.key)) s.removed.push(el.dataset.key); S.commit(); ui.toast('Retiré de la liste'); };
  QG.actions['shop-restore'] = (el) => { const s = shop(el); s.removed = s.removed.filter((x) => x !== el.dataset.key); S.commit(); };
  QG.actions['shop-del-extra'] = (el) => { const s = shop(el); s.extra = s.extra.filter((x) => x.id !== el.dataset.id); s.checked = s.checked.filter((x) => x !== 'x:' + el.dataset.id); S.commit(); };
  QG.actions['shop-uncheck'] = (el) => { shop(el).checked = []; S.commit(); };

  // ---------- Recettes ----------
  const recipesView = (p) => {
    const k = kit();
    const url = (x) => '#/cuisine?onglet=recettes' + (x || '');
    const all = k.recipes.slice().sort((a, b) => (b.favorite - a.favorite) || a.name.localeCompare(b.name, 'fr'));
    const meal = K.MEALS.find((m) => m === p.rayon && all.some((r) => K.mealOf(r) === m)) || '';
    const here = meal ? all.filter((r) => K.mealOf(r) === meal) : all;
    const subs = meal ? K.subOrder(meal).map((g) => ({ g, rs: here.filter((r) => K.subOf(r) === g) })).filter((x) => x.rs.length) : [{ g: '', rs: here }];
    const only = subs.length > 1 && subs.some((x) => x.g === p.groupe) ? p.groupe : '';
    const shown = subs.filter((x) => !only || x.g === only);
    const open = !!meal || p.par === 'az';   // à l'ouverture : les rayons seulement, la liste sert à la recherche
    const rid = (m) => url('&rayon=' + encodeURIComponent(m));
    const card = (r) => { const ex = K.excluded(k, r); return `<a class="k-rcard" data-rid="${r.id}" href="${url('&recette=' + r.id)}" data-q="${U.esc(U.norm(r.name + ' ' + K.catLabel(r) + ' ' + K.subOf(r) + ' ' + r.tags.join(' ') + ' ' + r.ingredients.map((i) => i.name).join(' ')))}">
          ${meal ? '' : `<span class="k-rcat">${U.esc(K.catLabel(r))}</span>`}<b>${r.favorite ? '<i class="k-fav" aria-label="Favorite">★</i> ' : ''}${U.esc(r.name)}</b>
          <span class="k-rmeta">${time(r) ? `${ui.icon('clock')}${time(r)}` : ''}<span>${r.servings} pers.</span>${r.notes.length ? `<span>${r.notes.length} note${r.notes.length > 1 ? 's' : ''}</span>` : ''}</span>
          ${ex.length ? `<span class="k-warn">${ui.icon('alert')}contient ${U.esc(ex.join(', '))}</span>` : ''}${r.demo ? '<span class="chip chip-soft">Exemple</span>' : ''}</a>`; };
    return `
      <div class="k-bar"><input type="search" class="k-search k-rsearch" placeholder="Chercher une recette ou un ingrédient…" aria-label="Chercher une recette ou un ingrédient">
        <button type="button" class="btn btn-primary btn-sm" data-action="recipe-new">${ui.icon('plus')}Recette</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="ed-paste">${ui.icon('upload')}Coller des recettes (IA)</button>
        ${k.recipes.length ? `<button type="button" class="btn btn-ghost btn-sm" data-action="recipe-select">${ui.icon('check')}Sélectionner</button>` : ''}</div>
      ${(() => { const dg = K.duplicateGroups(k); return dg.length ? `<div class="hint-box k-dups">${ui.icon('info')}<span><strong>${dg.length} recette${dg.length > 1 ? 's' : ''} en double</strong> (${dg.reduce((n, g) => n + g.others.length + 1, 0)} fiches).</span><button type="button" class="btn btn-soft btn-sm" data-action="recipe-dups">Voir et fusionner</button></div>` : ''; })()}
      <div class="k-selbar" hidden><span><b class="k-seln">0</b> sélectionnée(s)</span><button type="button" class="btn btn-ghost btn-sm" data-action="recipe-selall">Tout cocher</button><button type="button" class="btn btn-danger-ghost btn-sm" data-action="recipe-delsel">${ui.icon('trash')}Supprimer</button><button type="button" class="btn btn-soft btn-sm" data-action="recipe-select">Terminer</button></div>
      ${!open && all.length ? `<nav class="k-tiles" aria-label="Rayons du livre">${K.MEALS.map((m, i) => { const n = all.filter((r) => K.mealOf(r) === m).length; return n ? `<a class="k-tile" data-t="${i}" href="${rid(m)}"><span class="k-tile-i">${ui.icon(['coffee', 'plate', 'leaf', 'pot', 'cake', 'drop'][i])}</span><b>${m}</b><small>${U.plural(n, 'recette')}</small></a>` : ''; }).join('')}</nav>
        <a class="btn btn-ghost btn-sm k-all" href="${url('&par=az')}">${ui.icon('list')}Voir les ${all.length} recettes de A à Z</a>` : ''}
      ${open && all.length ? `<div class="k-rtop"><a class="btn btn-ghost btn-sm" href="${url()}">${ui.icon('chevronLeft')}Tous les rayons</a><h2>${meal || 'De A à Z'}</h2></div>` : ''}
      ${subs.length > 1 ? `<nav class="k-cats" aria-label="Filtrer ce rayon"><a href="${rid(meal)}" class="k-pill ${only ? '' : 'is-on'}">Tout <small>${here.length}</small></a>${subs.map((x) => `<a href="${rid(meal)}&groupe=${encodeURIComponent(x.g)}" class="k-pill ${only === x.g ? 'is-on' : ''}">${U.esc(x.g)} <small>${x.rs.length}</small></a>`).join('')}</nav>` : ''}
      ${all.length ? `<p class="muted k-none" hidden>Aucune recette trouvée.</p><div class="k-rgrid" ${open ? '' : 'hidden data-lazy'}>${shown.map((x) => (x.g && subs.length > 1 ? `<h3 class="k-rhead">${U.esc(x.g)}</h3>` : '') + x.rs.map(card).join('')).join('')}</div>`
        : `<section class="card empty">${ui.icon('pot')}<p>Ton livre de recettes est vide. Ajoute une recette, ou importe-les depuis ChatGPT / Claude (Réglages › Importer).</p></section>`}
      <details class="card k-prefs"><summary>${ui.icon('settings')}Préférences et exclusions</summary>
        <div class="form-grid">
          <label class="field span-2"><span class="field-label">Ingrédients à éviter (séparés par des virgules)</span><input type="text" value="${U.esc((k.prefs.exclusions || []).join(', '))}" data-change="kit-exclusions" placeholder="ex. champignons, coriandre"></label>
          <label class="field"><span class="field-label">Nombre de personnes par défaut</span><input type="number" min="1" max="20" value="${k.prefs.defaultServings || 4}" data-change="kit-servings"></label>
          <label class="field"><span class="field-label">Qui cuisine d’habitude</span>${ui.select('', S.state.settings.people.filter((pp) => !pp.kid).map((pp) => ({ value: pp.id, label: pp.name })), k.prefs.cook || 'conjoint', 'data-change="kit-cook"')}</label>
          <label class="check span-2"><input type="checkbox" data-change="kit-cooktasks" ${k.prefs.cookTasks !== false ? 'checked' : ''}><span>Mettre les repas à cuisiner et ce qui est à anticiper dans le programme du jour</span></label>
          <label class="check span-2"><input type="checkbox" data-change="kit-autolo" ${k.prefs.autoLeftovers !== false ? 'checked' : ''}><span>Le dîner se reporte automatiquement en restes le lendemain midi (modifiable)</span></label>
          <label class="field span-2"><span class="field-label">Préférences (pour tes IA)</span><input type="text" value="${U.esc(k.prefs.notes || '')}" data-change="kit-notes" placeholder="ex. plats simples en semaine, poisson 1 fois par semaine"></label>
        </div>
        <p class="field-hint">Une recette qui contient un ingrédient à éviter est signalée (elle n’est pas cachée).</p></details>`;
  };
  QG.actions['kit-exclusions'] = (el) => { kit().prefs.exclusions = el.value.split(',').map((x) => x.trim()).filter(Boolean); S.commit(); };
  QG.actions['kit-servings'] = (el) => { kit().prefs.defaultServings = Math.max(1, +el.value || 4); S.commit(); };
  QG.actions['kit-notes'] = (el) => { kit().prefs.notes = el.value; S.commit(); };
  QG.actions['kit-cook'] = (el) => { kit().prefs.cook = el.value; S.commit(); };
  QG.actions['kit-autolo'] = (el) => { kit().prefs.autoLeftovers = el.checked; S.commit(); };
  QG.actions['kit-cooktasks'] = (el) => { kit().prefs.cookTasks = el.checked; S.commit(); ui.toast(el.checked ? 'Les repas arrivent dans le programme du jour' : 'Tâches de cuisine retirées (sauf celles déjà faites)'); };

  const detailView = (r, p) => {
    const k = kit(); const serv = Math.max(1, +p.pers || r.servings || 1); const f = serv / (r.servings || 1);
    const ex = K.excluded(k, r);
    const steps = String(r.steps || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const base = `#/cuisine?onglet=recettes&recette=${r.id}`;
    return `
      <a class="btn btn-ghost btn-sm" href="#/cuisine?onglet=recettes">${ui.icon('chevronLeft')}Toutes les recettes</a>
      <section class="card k-rdetail">
        <div class="ch-d-head"><div><span class="eyebrow">${U.esc(K.catLabel(r))}</span><h2 class="ch-d-title">${U.esc(r.name)}</h2>
          <p class="muted">${[r.prepMin ? `préparation ${r.prepMin} min` : '', r.cookMin ? `cuisson ${r.cookMin} min` : ''].filter(Boolean).join(' · ')}</p></div>
          <div class="btn-row"><button type="button" class="icon-btn ${r.favorite ? 'is-on' : ''}" data-action="recipe-fav" data-id="${r.id}" aria-pressed="${r.favorite}" aria-label="Favorite">${ui.icon('star')}</button>
            <button type="button" class="btn btn-soft btn-sm" data-action="recipe-edit" data-id="${r.id}">${ui.icon('edit')}Modifier</button></div></div>
        ${ex.length ? `<p class="k-warn">${ui.icon('alert')}Contient ${U.esc(ex.join(', '))} (dans tes ingrédients à éviter)</p>` : ''}
        ${r.prepAhead && r.prepAhead.text ? `<p class="k-ahead">${ui.icon('clock')}<span><b>À anticiper :</b> ${U.esc(r.prepAhead.text)} ${+r.prepAhead.daysBefore ? `(${+r.prepAhead.daysBefore === 1 ? 'la veille' : r.prepAhead.daysBefore + ' jours avant'})` : '(le matin même)'} — rappel sur l’accueil quand la recette est au menu.</span></p>` : ''}
      </section>
      <div class="ch-d-grid">
        <section class="card">
          <div class="card-head"><h2>${ui.icon('cart')}Ingrédients</h2>
            <div class="k-stepper"><a class="icon-btn" href="${base}&pers=${Math.max(1, serv - 1)}" aria-label="Une personne de moins">−</a><span><b>${serv}</b> pers.</span><a class="icon-btn" href="${base}&pers=${serv + 1}" aria-label="Une personne de plus">+</a></div></div>
          <ul class="k-ing">${r.ingredients.map((i) => `<li>${U.esc(K.fmtLine(K.scale(i, f)))}</li>`).join('') || '<li class="muted">Aucun ingrédient noté.</li>'}</ul>
        </section>
        <section class="card">
          <div class="card-head"><h2>${ui.icon('list')}Préparation</h2></div>
          ${steps.length ? `<ol class="k-steps">${steps.map((x) => `<li>${U.esc(x)}</li>`).join('')}</ol>` : '<p class="muted">Pas d’étapes notées.</p>'}
        </section>
        <section class="card ch-notes-card">
          <div class="card-head"><h2>${ui.icon('edit')}Notes après l’avoir faite</h2></div>
          ${r.notes.length ? `<ul class="k-notes">${r.notes.slice().reverse().map((n) => `<li><small>${U.esc(U.fmtDMY(n.date))}</small><span>${U.esc(n.text)}</span><button type="button" class="icon-btn" data-action="recipe-note-del" data-id="${r.id}" data-n="${n.id}" aria-label="Supprimer la note">${ui.icon('close')}</button></li>`).join('')}</ul>` : ''}
          <form class="k-note-add" data-id="${r.id}"><input type="text" name="text" placeholder="Ex. : un peu moins de sel, les enfants ont adoré" autocomplete="off" aria-label="Nouvelle note" required><button type="submit" class="btn btn-soft btn-sm">Noter</button></form>
        </section>
      </div>`;
  };
  QG.actions['recipe-fav'] = (el) => { const r = K.recipe(kit(), el.dataset.id); r.favorite = !r.favorite; S.commit(); };
  QG.actions['recipe-note-del'] = (el) => { const r = K.recipe(kit(), el.dataset.id); r.notes = r.notes.filter((n) => n.id !== el.dataset.n); S.commit(); };

  const editor = (id) => {
    const k = kit(); const r = id ? K.recipe(k, id) : null;
    ui.modal({
      title: r ? 'Modifier la recette' : 'Nouvelle recette', wide: true,
      body: `<form class="form-grid" id="recipe-form">
        <label class="field span-2"><span class="field-label">Nom *</span><input type="text" name="name" value="${U.esc(r ? r.name : '')}" required autocomplete="off"></label>
        <label class="field"><span class="field-label">Rayon</span>${ui.select('category', K.CAT_CHOICES.map((c) => ({ value: c[0], label: c[1] })), r ? K.catOf(r) : 'Plat')}</label>
        <label class="field"><span class="field-label">Ingrédient principal (pour un plat)</span>${ui.select('main', [{ value: '', label: 'Automatique' + (r && K.mainAuto(r) ? ` (${K.mainAuto(r)})` : '') }].concat(K.MAINS.map((x) => ({ value: x, label: x }))), r && r.main ? K.mainOf(r) : '')}</label>
        <label class="field"><span class="field-label">Pour combien de personnes</span><input type="number" name="servings" min="1" max="30" value="${r ? r.servings : (k.prefs.defaultServings || 4)}"></label>
        <label class="field"><span class="field-label">Préparation (min)</span><input type="number" name="prepMin" min="0" value="${r && r.prepMin != null ? r.prepMin : ''}"></label>
        <label class="field"><span class="field-label">Cuisson (min)</span><input type="number" name="cookMin" min="0" value="${r && r.cookMin != null ? r.cookMin : ''}"></label>
        <label class="field span-2"><span class="field-label">Ingrédients (un par ligne : « 200 g de farine », « 2 oignons »)</span><textarea name="ingredients" rows="7">${U.esc(r ? r.ingredients.map(K.fmtLine).join('\n') : '')}</textarea></label>
        <label class="field span-2"><span class="field-label">Préparation (une étape par ligne)</span><textarea name="steps" rows="6">${U.esc(r ? r.steps : '')}</textarea></label>
        <label class="field"><span class="field-label">À anticiper (facultatif)</span><input type="text" name="aheadText" value="${U.esc(r && r.prepAhead ? r.prepAhead.text : '')}" placeholder="Décongeler la viande, faire mariner…"></label>
        ${ui.field('Quand y penser', ui.select('aheadDays', [{ value: '0', label: 'Le matin même' }, { value: '1', label: 'La veille' }, { value: '2', label: '2 jours avant' }], String(r && r.prepAhead ? r.prepAhead.daysBefore || 0 : 1)))}
      </form>`,
      actions: [].concat(r ? [{ label: 'Supprimer', kind: 'danger-ghost', run: () => { setTimeout(() => ui.confirm({ title: 'Supprimer cette recette ?', message: `« ${U.esc(r.name)} » sera supprimée (les repas prévus avec elle aussi).`, confirmLabel: 'Supprimer', danger: true,
          onConfirm: () => { K.removeRecipes(k, [r.id]); S.commit(); QG.go('cuisine', { onglet: 'recettes' }); ui.toast('Recette supprimée'); } }), 0); return true; } }] : [],
        [{ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: (m) => {
          const d = ui.formData(m); const name = (d.name || '').trim();
          if (!name) { ui.toast('Le nom est obligatoire.', 'error'); return false; }
          const v = { name, category: d.category || 'Plat', catSet: true, main: d.main || '', servings: Math.max(1, +d.servings || 4), prepMin: d.prepMin !== '' ? +d.prepMin : null, cookMin: d.cookMin !== '' ? +d.cookMin : null,
            ingredients: String(d.ingredients || '').split('\n').map(K.parseLine).filter(Boolean), steps: String(d.steps || '').trim(),
            prepAhead: (d.aheadText || '').trim() ? { text: d.aheadText.trim(), daysBefore: +d.aheadDays || 0 } : null, demo: false };
          if (r) Object.assign(r, v); else { const nr = K.normRecipe(v); k.recipes.push(nr); S.commit(); QG.go('cuisine', { onglet: 'recettes', recette: nr.id }); ui.toast('Recette ajoutée', 'success'); return; }
          S.commit(); ui.toast('Recette enregistrée', 'success');
        } }]),
      onMount: (m) => { const f = m.querySelector('[name=name]'); if (f) f.focus(); }
    });
  };
  QG.actions['recipe-new'] = () => editor(null);
  QG.actions['recipe-edit'] = (el) => editor(el.dataset.id);

  QG.spaceExtras = QG.spaceExtras || {};
  QG.actions['menu-shift'] = (el) => {
    const go = (m, delta) => {
      const from = m.querySelector('[name=from]').value;
      if (!U.isISODate(from)) { ui.toast('Choisis une date', 'error'); return false; }
      const n = K.shift(kit(), from, delta);
      if (n === -1) { ui.toast(`Impossible : il y a déjà un repas le ${U.fmtShort(U.addDays(from, -1))}. Décale à partir d’un autre jour.`, 'error'); return false; }
      if (!n) { ui.toast('Aucun repas prévu à partir de cette date', 'error'); return false; }
      S.commit(); ui.toast(`${U.plural(n, 'jour de menus décalé', 'jours de menus décalés')} ${delta > 0 ? 'au lendemain' : 'à la veille'}`, 'success');
    };
    ui.modal({ title: 'Décaler les menus d’un jour',
      body: `<p class="lead-text">Tous les repas prévus à partir de cette date glissent d’un jour, avec leurs tâches « Cuisiner » et leurs rappels. Les restes du lendemain midi sont recalculés.</p>
        <label class="field"><span class="field-label">À partir du</span><input type="date" name="from" value="${U.esc(el.dataset.from)}"></label>`,
      actions: [{ label: 'Annuler' }, { label: 'Un jour plus tôt', run: (m) => go(m, -1) }, { label: 'Un jour plus tard', kind: 'primary', run: (m) => go(m, 1) }] });
  };
  QG.spaceExtras['cuisine-menus'] = (p) => `<div class="kitchen">${menusView(p)}</div>`;
  QG.spaceExtras['cuisine-courses'] = (p) => `<div class="kitchen">${coursesView(p)}</div>`;
  QG.spaceExtras['cuisine-recettes'] = (p) => { const r = p.recette ? K.recipe(kit(), p.recette) : null; return `<div class="kitchen">${r ? detailView(r, p) : recipesView(p)}</div>`; };
  QG.spaceMounts = QG.spaceMounts || {};
  QG.spaceMounts['cuisine-courses'] = (root) => {
    const f = root.querySelector('.k-add'); if (!f) return;
    f.addEventListener('submit', (e) => { e.preventDefault(); const d = ui.formData(f); const name = (d.name || '').trim(); if (!name) return;
      K.shopState(kit(), f.dataset.week).extra.push({ id: U.uid('x'), name, qty: (d.qty || '').trim() }); S.commit();
      setTimeout(() => { const i = document.querySelector('.k-add [name=name]'); if (i) i.focus(); }, 20); });
  };
  // Sélection de recettes (suppression groupée) : un clic sur une carte coche au lieu d'ouvrir.
  const selUpdate = () => { const n = document.querySelectorAll('.k-rgrid.is-select .k-rcard.is-sel').length; const b = document.querySelector('.k-seln'); if (b) b.textContent = n; };
  QG.actions['recipe-select'] = () => {
    const g = document.querySelector('.k-rgrid'); const bar = document.querySelector('.k-selbar'); if (!g || !bar) return;
    const on = !g.classList.contains('is-select'); g.classList.toggle('is-select', on); bar.hidden = !on;
    if ('lazy' in g.dataset) { const q = document.querySelector('.k-rsearch'); g.hidden = !on && !(q && q.value.trim()); document.querySelectorAll('.k-tiles, .k-all').forEach((x) => { x.hidden = !g.hidden; }); }
    g.querySelectorAll('.k-rcard').forEach((c) => { c.classList.remove('is-sel'); c.setAttribute('aria-pressed', 'false'); }); selUpdate();
  };
  QG.actions['recipe-selall'] = () => { const cs = [...document.querySelectorAll('.k-rgrid.is-select .k-rcard:not([hidden])')]; const all = cs.every((c) => c.classList.contains('is-sel'));
    cs.forEach((c) => { c.classList.toggle('is-sel', !all); c.setAttribute('aria-pressed', String(!all)); }); selUpdate(); };
  QG.actions['recipe-delsel'] = () => {
    const ids = [...document.querySelectorAll('.k-rgrid .k-rcard.is-sel')].map((c) => c.dataset.rid);
    if (!ids.length) { ui.toast('Coche d’abord les recettes à supprimer.'); return; }
    ui.confirm({ title: `Supprimer ${ids.length} recette${ids.length > 1 ? 's' : ''} ?`, message: 'Elles seront retirées du livre et des menus où elles sont prévues. Une sauvegarde exportée permet de revenir en arrière.', confirmLabel: 'Supprimer',
      onConfirm: () => { K.removeRecipes(kit(), ids); S.commit(); ui.toast(`${ids.length} recette${ids.length > 1 ? 's' : ''} supprimée${ids.length > 1 ? 's' : ''}`); } });
  };
  QG.actions['recipe-dups'] = () => {
    const k = kit(); const dg = K.duplicateGroups(k);
    ui.modal({ title: 'Recettes en double', wide: true,
      body: `<p class="lead-text">Pour chaque groupe, Mon QG garde la fiche la plus complète et y regroupe les notes, le favori et ce qui est à anticiper ; les menus pointent vers elle. Les groupes au contenu identique sont cochés ; ceux qui diffèrent sont à vérifier.</p>
        <ul class="import-list">${dg.map((g, i) => `<li class="import-row"><label class="check"><input type="checkbox" data-dup="${i}" ${g.identical ? 'checked' : ''}><span><strong>${U.esc(g.keep.name)}</strong> — garde celle-ci, fusionne ${g.others.length} autre${g.others.length > 1 ? 's' : ''} : ${g.others.map((r) => `« ${U.esc(r.name)} »`).join(', ')}
          <br><span class="small ${g.identical ? 'muted' : 'is-late-text'}">${g.identical ? 'Contenu identique.' : 'Contenu différent (ingrédients ou préparation) : seule la fiche gardée restera. Vérifie avant de cocher.'}</span></span></label></li>`).join('')}</ul>`,
      actions: [{ label: 'Annuler' }, { label: 'Fusionner les cochés', kind: 'primary', run: (m) => {
        const pick = [...m.querySelectorAll('[data-dup]:checked')].map((c) => dg[+c.dataset.dup]);
        if (!pick.length) { ui.toast('Rien de coché.'); return false; }
        pick.forEach((g) => K.mergeGroup(k, g)); S.commit(); ui.toast(`${pick.length} groupe${pick.length > 1 ? 's' : ''} fusionné${pick.length > 1 ? 's' : ''}`, 'success');
      } }] });
  };

  QG.spaceMounts['cuisine-recettes'] = (root) => {
    const grid = root.querySelector('.k-rgrid');
    if (grid) grid.addEventListener('click', (e) => { if (!grid.classList.contains('is-select')) return; const c = e.target.closest('.k-rcard'); if (!c) return;
      e.preventDefault(); const on = !c.classList.contains('is-sel'); c.classList.toggle('is-sel', on); c.setAttribute('aria-pressed', String(on)); selUpdate(); });
    const q = root.querySelector('.k-rsearch');
    if (q) q.addEventListener('input', () => { const n = U.norm(q.value); root.querySelectorAll('.k-rcard').forEach((c) => { c.hidden = n && !c.dataset.q.includes(n); });
      root.querySelectorAll('.k-rhead').forEach((h) => { let c = h.nextElementSibling; while (c && c.matches('.k-rcard[hidden]')) c = c.nextElementSibling; h.hidden = !c || !c.matches('.k-rcard'); });
      if (grid && 'lazy' in grid.dataset) { const sel = grid.classList.contains('is-select'); grid.hidden = !n && !sel; root.querySelectorAll('.k-tiles, .k-all').forEach((x) => { x.hidden = !grid.hidden; }); }
      const none = root.querySelector('.k-none'); if (none) none.hidden = !n || !!root.querySelector('.k-rcard:not([hidden])'); });
    const nf = root.querySelector('.k-note-add');
    if (nf) nf.addEventListener('submit', (e) => { e.preventDefault(); const t = nf.querySelector('[name=text]').value.trim(); if (!t) return;
      const r = K.recipe(kit(), nf.dataset.id); r.notes.push({ id: U.uid('n'), date: U.today(), text: t }); S.commit(); ui.toast('Note ajoutée', 'success'); });
  };
})(window.QG);
