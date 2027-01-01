/* Mon QG — phrase du jour (accueil) et vision board (Mes objectifs › Vision board).
   Les images du vision board sont rangées dans IndexedDB (le stockage principal est trop petit pour des photos).
   Elles restent sur cet appareil et ne sont pas dans la sauvegarde exportée. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, A = QG.affirm;
  const V = () => S.state.vision || (S.state.vision = S.emptyVision());

  // ---------- Images (IndexedDB) ----------
  const IMG = {};
  const cache = new Map();
  const db = () => new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('IndexedDB indisponible'));
    const r = indexedDB.open('monqg-images', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('img');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const tx = (mode, fn) => db().then((d) => new Promise((res, rej) => { const t = d.transaction('img', mode); const q = fn(t.objectStore('img')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
  IMG.put = (id, data) => tx('readwrite', (s) => s.put(data, id)).then(() => cache.set(id, data));
  IMG.get = (id) => (cache.has(id) ? Promise.resolve(cache.get(id)) : tx('readonly', (s) => s.get(id)).then((v) => { if (v) cache.set(id, v); return v; }));
  IMG.del = (id) => tx('readwrite', (s) => s.delete(id)).then(() => cache.delete(id));
  // Remplit les <img data-vimg="id"> d'une zone, une fois la page affichée.
  IMG.fill = (root) => root.querySelectorAll('[data-vimg]').forEach((el) => IMG.get(el.dataset.vimg).then((src) => { if (src) { el.style.backgroundImage = `url("${src}")`; el.classList.add('has-img'); } }).catch(() => {}));
  QG.visionImg = IMG;
  const resize = (file, max = 1000) => new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', 0.82)); };
    img.onerror = () => rej(new Error('image illisible')); img.src = url;
  });
  IMG.resize = resize;

  const themeChip = (th) => { const t = A.THEMES[th]; return t ? `<span class="aff-th tone-${t.tone}">${t.label}</span>` : ''; };
  let offset = 0;   // flèches de la carte d'accueil (non enregistré : demain, on repart de la phrase du jour)

  // ---------- Carte d'accueil ----------
  QG.affirmCard = (today, opts = {}) => {
    const v = V(); if (!v.enabled) return '';
    const ph = A.forDay(v, today, offset); if (!ph) return '';
    const fav = (v.favorites || []).includes(ph.id);
    if (opts.compact) return `<div class="hb-quote"><blockquote class="aff-q">« ${U.esc(ph.text)} »</blockquote>
      <div class="hb-qtools"><button type="button" class="aff-btn" data-action="aff-shift" data-d="-1" aria-label="Phrase précédente">${ui.icon('chevronLeft')}</button><button type="button" class="aff-btn" data-action="aff-shift" data-d="1" aria-label="Phrase suivante">${ui.icon('chevronRight')}</button><button type="button" class="aff-btn ${fav ? 'is-on' : ''}" data-action="aff-fav" data-id="${U.esc(ph.id)}" aria-pressed="${fav}" aria-label="${fav ? 'Retirer de mes préférées' : 'Garder dans mes préférées'}">${ui.icon('heart')}</button><button type="button" class="aff-btn" data-action="aff-remove" data-id="${U.esc(ph.id)}" aria-label="Supprimer cette phrase">${ui.icon('trash')}</button><a class="hb-qlink" href="#/objectifs?vue=vision">Vision board</a></div></div>`;
    const thumbs = (v.board || []).filter((b) => b.img).slice(0, 4);
    return `<section class="aff-card tone-${A.THEMES[ph.theme] ? A.THEMES[ph.theme].tone : 'plum'}" aria-label="Ma phrase du jour">
      <div class="aff-main">
        <p class="aff-k">${offset ? 'Une autre phrase' : 'Ma phrase du jour'} · ${themeChip(ph.theme)}</p>
        <blockquote class="aff-q">${U.esc(ph.text)}</blockquote>
        <div class="aff-tools">
          <button type="button" class="aff-btn" data-action="aff-shift" data-d="-1" aria-label="Phrase précédente">${ui.icon('chevronLeft')}</button>
          <button type="button" class="aff-btn" data-action="aff-shift" data-d="1" aria-label="Phrase suivante">${ui.icon('chevronRight')}</button>
          <button type="button" class="aff-btn ${fav ? 'is-on' : ''}" data-action="aff-fav" data-id="${U.esc(ph.id)}" aria-pressed="${fav}" aria-label="${fav ? 'Retirer de mes phrases préférées' : 'Garder dans mes phrases préférées'}" title="Préférée">${ui.icon('heart')}</button>
          <button type="button" class="aff-btn" data-action="aff-remove" data-id="${U.esc(ph.id)}" aria-label="Supprimer cette phrase" title="Je n’aime pas : supprimer">${ui.icon('trash')}</button>
          <a class="aff-link" href="#/objectifs?vue=vision">Mon vision board ${ui.icon('arrowRight', 'ic-inline')}</a>
        </div>
      </div>
      ${thumbs.length ? `<a class="aff-thumbs n${thumbs.length}" href="#/objectifs?vue=vision" aria-label="Ouvrir mon vision board">${thumbs.map((b) => `<span class="aff-thumb" data-vimg="${b.id}"></span>`).join('')}</a>` : ''}
    </section>`;
  };
  QG.actions['aff-remove'] = (el) => { const v = V(); const id = el.dataset.id;
    if ((v.custom || []).some((c) => c.id === id)) v.custom = v.custom.filter((c) => c.id !== id);
    else { v.hidden = v.hidden || []; if (!v.hidden.includes(id)) v.hidden.push(id); }
    v.favorites = (v.favorites || []).filter((x) => x !== id); S.commit();
    ui.toast('Phrase supprimée. Tu peux la remettre dans Mes objectifs › Vision board.', 'success'); };
  QG.actions['aff-shift'] = (el) => { offset += +el.dataset.d; QG.render(); };
  QG.actions['aff-fav'] = (el) => { const v = V(); const id = el.dataset.id; v.favorites = v.favorites || [];
    const i = v.favorites.indexOf(id); if (i > -1) v.favorites.splice(i, 1); else v.favorites.push(id); S.commit(); };

  // ---------- Page Vision board ----------
  QG.visionPage = () => {
    const v = V(); const today = U.today(); const ph = A.forDay(v, today);
    const all = A.all(v); const byId = new Map(A.all(Object.assign({}, v, { hidden: [] })).map((x) => [x.id, x]));
    const favs = (v.favorites || []).map((id) => byId.get(id)).filter(Boolean);
    const board = v.board || [];
    const TH = Object.entries(A.THEMES);
    return `
      ${ph && v.enabled ? `<section class="aff-hero tone-${A.THEMES[ph.theme].tone}"><p class="aff-k">Ma phrase du jour · ${themeChip(ph.theme)}</p><blockquote class="aff-q">${U.esc(ph.text)}</blockquote></section>` : ''}
      <section class="vb">
        <header class="vb-head"><h2 class="sec-title">${ui.icon('sparkles')}Ma vie qui arrive</h2>
          <button type="button" class="btn btn-primary btn-sm" data-action="vb-add">${ui.icon('plus')}Ajouter une image ou un rêve</button></header>
        ${board.length ? `<div class="vb-grid">${board.map((b) => `<button type="button" class="vb-tile tone-${(A.THEMES[b.theme] || A.THEMES.reussite).tone} ${b.img ? 'is-img' : ''}" data-action="vb-edit" data-id="${b.id}">
            ${b.img ? `<span class="vb-img" data-vimg="${b.id}"></span>` : ''}
            <span class="vb-cap">${b.caption ? `<b>${U.esc(b.caption)}</b>` : ''}${themeChip(b.theme)}</span></button>`).join('')}</div>`
          : `<div class="card empty vb-empty">${ui.icon('sparkles')}<p>Ajoute des images de la vie que tu construis : la maison, le voyage, le salon de tes rêves, la tranquillité… avec une phrase pour chacune.</p></div>`}
        <p class="field-hint">Les images restent sur cet appareil (elles ne sont pas dans la sauvegarde exportée : garde les originaux).</p>
      </section>
      <section class="card aff-manage">
        <header class="card-head"><h2>${ui.icon('heart')}Mes phrases</h2><span class="muted small">${all.length} phrases · une par jour, toutes différentes</span></header>
        <form class="aff-add" data-aff-form>
          <input type="text" name="text" placeholder="Écris ta propre phrase…" aria-label="Ma phrase" autocomplete="off">
          <div class="aff-add-th">${ui.chipRadios('theme', TH.map(([k, t]) => ({ value: k, label: t.label })), 'reussite', 'Thème')}</div>
          <button type="submit" class="btn btn-primary btn-sm">Ajouter</button>
        </form>
        ${(v.custom || []).length ? `<h3 class="group-title">Mes phrases à moi</h3><ul class="aff-list">${v.custom.map((c) => `<li>${themeChip(c.theme)}<span>${U.esc(c.text)}</span><button type="button" class="icon-btn" data-action="aff-del" data-id="${c.id}" aria-label="Supprimer cette phrase">${ui.icon('trash')}</button></li>`).join('')}</ul>` : ''}
        ${favs.length ? `<h3 class="group-title">Mes préférées</h3><ul class="aff-list">${favs.map((x) => `<li>${themeChip(x.theme)}<span>${U.esc(x.text)}</span><button type="button" class="icon-btn is-on" data-action="aff-fav" data-id="${x.id}" aria-label="Retirer des préférées">${ui.icon('heart')}</button></li>`).join('')}</ul>` : ''}
        <details class="aff-all"><summary>Voir toutes les phrases (masquer celles qui ne te parlent pas)</summary>
          ${TH.map(([k, t]) => `<h3 class="group-title">${t.label}</h3><ul class="aff-list">${A.base[k].map((text, i) => { const id = `${k}-${i}`; const hid = (v.hidden || []).includes(id);
            return `<li class="${hid ? 'is-hidden' : ''}"><span>${U.esc(text)}</span><button type="button" class="btn btn-ghost btn-sm" data-action="aff-hide" data-id="${id}">${hid ? 'Remettre' : 'Masquer'}</button></li>`; }).join('')}</ul>`).join('')}
        </details>
        <label class="check"><input type="checkbox" data-change="aff-enabled" ${v.enabled ? 'checked' : ''}><span>Afficher la phrase du jour sur l’accueil</span></label>
      </section>`;
  };
  QG.visionMount = (root) => {
    IMG.fill(root);
    const f = root.querySelector('[data-aff-form]');
    if (f) f.addEventListener('submit', (e) => { e.preventDefault(); const t = f.querySelector('[name=text]').value.trim(); if (!t) return;
      const th = (f.querySelector('[name=theme]:checked') || {}).value || 'reussite';
      V().custom.push({ id: U.uid('a'), text: t, theme: th }); S.commit(); ui.toast('Phrase ajoutée : elle reviendra dans le cycle', 'success'); });
  };
  QG.actions['aff-del'] = (el) => { const v = V(); v.custom = v.custom.filter((c) => c.id !== el.dataset.id); v.favorites = (v.favorites || []).filter((x) => x !== el.dataset.id); S.commit(); };
  QG.actions['aff-hide'] = (el) => { const v = V(); v.hidden = v.hidden || []; const i = v.hidden.indexOf(el.dataset.id); if (i > -1) v.hidden.splice(i, 1); else v.hidden.push(el.dataset.id); S.commit(); };
  QG.actions['aff-enabled'] = (el) => { V().enabled = el.checked; S.commit(); };

  const tileForm = (b) => {
    const TH = Object.entries(A.THEMES);
    ui.modal({ title: b ? 'Modifier' : 'Ajouter à mon vision board',
      body: `<form class="form-grid" id="vb-form">
        <div class="field span-2"><span class="field-label">Image (facultative)</span>
          <div class="vb-prev ${b && b.img ? '' : 'is-empty'}" ${b && b.img ? `data-vimg="${b.id}"` : ''}></div>
          <label class="btn btn-soft btn-sm">${ui.icon('upload')}Choisir une image<input type="file" accept="image/*" hidden name="file"></label>
          ${b && b.img ? '<label class="check"><input type="checkbox" name="noimg"><span>Retirer l’image</span></label>' : ''}</div>
        <label class="field span-2"><span class="field-label">Ma phrase</span><input type="text" name="caption" value="${U.esc(b ? b.caption : '')}" placeholder="Ma maison avec un grand jardin, mon salon complet tous les jours…" autocomplete="off"></label>
        <div class="field span-2"><span class="field-label">Thème</span>${ui.chipRadios('theme', TH.map(([k, t]) => ({ value: k, label: t.label })), b ? b.theme : 'argent', 'Thème')}</div>
      </form>`,
      onMount: (m) => { IMG.fill(m); const inp = m.querySelector('[name=file]'); const prev = m.querySelector('.vb-prev');
        inp.addEventListener('change', () => { const file = inp.files[0]; if (!file) return;
          resize(file).then((src) => { prev.dataset.pending = '1'; prev._src = src; prev.style.backgroundImage = `url("${src}")`; prev.classList.remove('is-empty'); }).catch(() => ui.toast('Ce fichier n’est pas une image lisible.', 'error')); }); },
      actions: [].concat(b ? [{ label: 'Supprimer', kind: 'danger-ghost', run: () => { const v = V(); v.board = v.board.filter((x) => x.id !== b.id); if (b.img) IMG.del(b.id).catch(() => {}); S.commit(); return true; } }] : [],
        [{ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: (m) => {
          const caption = m.querySelector('[name=caption]').value.trim(); const theme = (m.querySelector('[name=theme]:checked') || {}).value || 'argent';
          const prev = m.querySelector('.vb-prev'); const src = prev._src; const noimg = m.querySelector('[name=noimg]') && m.querySelector('[name=noimg]').checked;
          if (!caption && !src && !(b && b.img && !noimg)) { ui.toast('Ajoute une image ou une phrase.', 'error'); return false; }
          const v = V(); const tile = b ? v.board.find((x) => x.id === b.id) : { id: U.uid('vb'), createdAt: new Date().toISOString(), img: false };
          Object.assign(tile, { caption, theme });
          if (!b) v.board.push(tile);
          const done = () => { S.commit(); ui.toast('Vision board mis à jour', 'success'); };
          if (src) { IMG.put(tile.id, src).then(() => { tile.img = true; done(); }).catch(() => { ui.toast('Impossible d’enregistrer l’image dans ce navigateur.', 'error'); done(); }); }
          else { if (noimg && tile.img) { tile.img = false; IMG.del(tile.id).catch(() => {}); } done(); }
        } }]) });
  };
  QG.actions['vb-add'] = () => tileForm(null);
  QG.actions['vb-edit'] = (el) => tileForm(V().board.find((x) => x.id === el.dataset.id));
})(window.QG);
