/* Mon QG — « Mes posts enregistrés » : une boîte à trier vers la banque d'idées ou Nos envies. Données : js/insta.js. */
(function (QG) {
  'use strict';
  const { U, store: S, ui, insta: I, wishes: D } = QG;
  const sel = new Set();
  const me = () => (QG.sync && QG.sync.inFoyer() ? QG.sync.myRole() : S.state.settings.currentPerson || 'moi');
  const box = () => (S.state.insta = Object.assign(I.empty(), S.state.insta || {}));
  QG.instaLink = (u) => (I.safeLink(u) ? `<a class="ig-link" href="${u}" target="_blank" rel="noopener noreferrer" aria-label="Voir le post sur Instagram" title="Voir le post sur Instagram">${ui.icon('link')}</a>` : '');
  QG.views.insta = {
    render(p) {
      const all = box().items; const has = new Set(all.map((x) => x.c)); Array.from(sel).forEach((c) => { if (!has.has(c)) sel.delete(c); });
      const cols = Array.from(new Set(all.map((x) => x.col).filter(Boolean))).sort((a, b) => a.localeCompare(b)); const col = cols.includes(p.col) ? p.col : '';
      const list = all.filter((x) => !col || x.col === col);
      const row = (x) => `<li class="ig-row" data-q="${U.esc(U.norm([x.t, x.by, x.col].join(' ')))}"><label><input type="checkbox" data-ig="${x.c}" ${sel.has(x.c) ? 'checked' : ''}><span><strong>${U.esc(I.title(x))}</strong><small>${[x.by ? '@' + x.by : '', x.k === 'reel' ? 'reel' : '', x.col, x.at ? U.fmtDMY(new Date(x.at).toISOString().slice(0, 10)) : ''].filter(Boolean).map(U.esc).join(' · ')}</small></span></label>${QG.instaLink(I.url(x))}</li>`;
      return `${ui.pageHead({ eyebrow: 'Instagram', title: 'Mes posts enregistrés', stats: [{ n: all.length, label: 'à trier', tone: 'sort', href: '#/insta' }] })}
        <section class="card ig-in">
          <div class="ig-tools"><label class="btn btn-primary file-btn">${ui.icon('upload')}Importer mon fichier Instagram<input type="file" id="ig-file" accept=".zip,.json,.html,application/zip,application/json,text/html" multiple hidden></label>
            <button type="button" class="btn btn-soft" data-action="ig-help">${ui.icon('info')}Comment obtenir ce fichier ?</button></div>
          <form class="ig-paste" id="ig-paste"><input type="text" name="u" placeholder="Ou colle ici le lien d’un post" aria-label="Lien d’un post Instagram" autocomplete="off"><button type="submit" class="btn btn-soft">${ui.icon('plus')}Ajouter</button></form>
        </section>
        ${all.length ? `<section class="card">
          ${cols.length ? `<div class="ig-cols"><a class="chip ${col ? '' : 'is-on'}" href="#/insta">Tout (${all.length})</a>${cols.map((c) => `<a class="chip ${c === col ? 'is-on' : ''}" href="#/insta?col=${encodeURIComponent(c)}">${U.esc(c)} (${all.filter((x) => x.col === c).length})</a>`).join('')}</div>` : ''}
          <div class="ig-tools"><input type="search" id="ig-q" placeholder="Chercher (ongles, recette, un compte…)" aria-label="Chercher dans mes posts enregistrés"><button type="button" class="btn btn-ghost btn-sm" data-action="ig-all">Tout cocher</button></div>
          <ul class="ig-list">${list.map(row).join('')}</ul>
          <div class="ig-bar" role="group" aria-label="Ranger les posts cochés"><span data-ig-n></span>
            <button type="button" class="btn btn-primary btn-sm" data-action="ig-net">${ui.icon('sparkle')}<b>Réseaux</b></button>
            <button type="button" class="btn btn-soft btn-sm" data-action="ig-wish">${ui.icon('plane')}<b>Nos envies</b></button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="ig-skip">${ui.icon('close')}Écarter</button></div>
        </section>` : `<section class="card empty">${ui.icon('cam')}<p>Rien à trier. Importe ton fichier, ou colle le lien d’un post.</p></section>`}`;
    },
    mount(root) {
      const upd = () => { const b = root.querySelector('.ig-bar'); if (!b) return; b.querySelector('[data-ig-n]').textContent = sel.size ? `${sel.size} coché${sel.size > 1 ? 's' : ''}` : 'Coche des posts'; b.querySelectorAll('button').forEach((x) => { x.disabled = !sel.size; }); };
      root.querySelectorAll('[data-ig]').forEach((c) => c.addEventListener('change', () => { if (c.checked) sel.add(c.dataset.ig); else sel.delete(c.dataset.ig); upd(); })); upd();
      const q = root.querySelector('#ig-q'); if (q) q.addEventListener('input', () => { const n = U.norm(q.value); root.querySelectorAll('.ig-row').forEach((r) => { r.hidden = !!n && !r.dataset.q.includes(n); }); });
      root.querySelector('#ig-paste').addEventListener('submit', (e) => {
        e.preventDefault(); const i = e.target.elements.u; const l = i.value.split(/\s+/).map(I.parseUrl).filter(Boolean);
        if (!l.length) { ui.toast('Je ne reconnais pas de lien vers un post Instagram.', 'error'); return; }
        const r = I.add(S.state, I.join([l.map((u) => ({ c: u.c, k: u.k, by: '', t: '', col: '', at: Date.now() }))])); S.commit();
        ui.toast(r.added ? 'Ajouté à trier' : r.left ? `La boîte est pleine (${I.MAX}) : trie d’abord quelques posts.` : 'Ce post est déjà passé par ici', r.added ? 'success' : 'info');
      });
      root.querySelector('#ig-file').addEventListener('change', async (e) => {
        const files = Array.from(e.target.files); if (!files.length) return; ui.toast('Lecture du fichier…');
        try { const l = await I.readFiles(files); if (!l.length) help('Je n’ai trouvé aucun post enregistré dans ce fichier. Vérifie que « Enregistrements » était bien coché.'); else preview(l); } catch (err) { ui.toast(err.message || 'Fichier illisible.', 'error'); }
        e.target.value = '';
      });
    }
  };
  const preview = (l) => {
    const count = (m) => { const s = m ? Date.now() - m * 30.5 * 864e5 : 0; return l.filter((x) => !S.state.insta.seen[x.c] && !S.state.insta.items.some((y) => y.c === x.c) && (!s || !x.at || x.at >= s)).length; };
    const dated = l.some((x) => x.at); const cols = new Set(l.map((x) => x.col).filter(Boolean)).size;
    ui.modal({ title: `${U.plural(l.length, 'post trouvé', 'posts trouvés')}`, body: `<form>${cols ? `<p class="muted">Tes ${cols} collections Instagram sont gardées comme filtres.</p>` : ''}
        ${dated ? `<div class="field"><span class="field-label">Jusqu’où remonter ?</span>${ui.chipRadios('m', [[3, '3 mois'], [12, '1 an'], [0, 'Tout']].map(([v, t]) => ({ value: String(v), label: `${t} (${count(v)} nouveaux)` })), '12', 'Période')}</div>` : `<p>${count(0)} nouveaux à trier.</p>`}
        <p class="field-hint">${I.MAX} à trier au maximum en même temps, les plus récents d’abord. Tu pourras réimporter le même fichier pour la suite : ceux déjà triés ne reviendront pas.</p></form>`,
      actions: [{ label: 'Annuler' }, { label: 'Importer', kind: 'primary', run: (m) => {
        const c = m.querySelector('[name=m]:checked'); const mo = c ? +c.value : 0;
        const r = I.add(S.state, l, mo ? Date.now() - mo * 30.5 * 864e5 : 0); S.commit();
        ui.toast(`${U.plural(r.added, 'post à trier', 'posts à trier')}${r.left ? `, ${r.left} en attente d’un prochain import` : ''}`, 'success'); return true; } }] });
  };
  const help = (msg) => ui.modal({ title: 'Récupérer mes enregistrements', body: `${msg ? `<p class="hint-box hint-warn">${ui.icon('alert')}<span>${U.esc(msg)}</span></p>` : ''}
      <ol class="ig-steps"><li>Dans Instagram : Paramètres › <b>Espace Comptes</b> › <b>Vos informations et autorisations</b> › <b>Exporter vos informations</b>.</li>
      <li>Crée un export de ton profil Instagram, <b>sur ton appareil</b>.</li>
      <li>Dans le choix des informations, ne garde que les <b>enregistrements</b>. Période : <b>depuis le début</b>. Format : <b>JSON</b>.</li>
      <li>Instagram te prévient quand c’est prêt. Télécharge le fichier et choisis-le ici, sans l’ouvrir.</li></ol>
      <p class="field-hint">Les intitulés peuvent varier un peu. Si ton Mac a déjà ouvert l’archive, choisis les fichiers saved_posts et saved_collections. Si les légendes manquent, refais l’export au format HTML. Le fichier est lu sur ton appareil et n’est envoyé nulle part.</p>`,
    actions: [{ label: 'Compris', kind: 'primary' }] });
  QG.actions['ig-help'] = () => help();
  QG.actions['ig-all'] = (el) => { const b = Array.from(document.querySelectorAll('.ig-row:not([hidden]) [data-ig]')); const on = b.some((x) => !x.checked); b.forEach((x) => { if (x.checked !== on) { x.checked = on; x.dispatchEvent(new Event('change')); } }); el.textContent = on ? 'Tout décocher' : 'Tout cocher'; };
  const done = (items, msg, undo) => { sel.clear(); S.commit(); ui.toast(msg, 'success', { label: 'Annuler', run: () => { undo(); I.putBack(S.state, items); S.commit(); } }); };
  const nameField = (x) => (sel.size === 1 ? `<label class="field"><span class="field-label">Titre</span><input type="text" name="title" value="${U.esc(I.title(x))}"></label>` : '');
  const first = () => box().items.find((x) => sel.has(x.c));
  QG.actions['ig-skip'] = () => { const l = I.take(S.state, sel); done(l, `${U.plural(l.length, 'post écarté', 'posts écartés')}`, () => {}); };
  QG.actions['ig-net'] = () => {
    const x0 = first(); if (!x0) return; const th = Array.from(new Set(S.state.settings.editorial.rhythm.map((r) => r.theme).filter(Boolean)));
    ui.modal({ title: 'Idée pour mes réseaux', body: `<form>${nameField(x0)}<div class="field"><span class="field-label">Thème (facultatif)</span>${ui.chipRadios('theme', th.map((t) => ({ value: t, label: t })), null, 'Thème')}</div>
        <p class="field-hint">Rangé dans la banque d’idées, avec le lien et le compte d’origine dans les notes. À reprendre à ta façon, pas à recopier.</p></form>`,
      actions: [{ label: 'Annuler' }, { label: 'Ajouter aux idées', kind: 'primary', run: (m) => {
        const d = ui.formData(m); const l = I.take(S.state, sel); const ids = new Set();
        l.forEach((x) => { const p = S.normPost({ subject: (d.title || '').trim() || I.title(x), theme: d.theme || '', link: I.url(x), notes: [`Inspiré de ${x.by ? '@' + x.by + ' : ' : ''}${I.url(x)}`, x.t].filter(Boolean).join('\n') }); ids.add(p.id); S.state.posts.push(p); });
        done(l, `${U.plural(l.length, 'idée ajoutée', 'idées ajoutées')} à la banque`, () => { S.state.posts = S.state.posts.filter((p) => !ids.has(p.id)); }); return true; } }] });
  };
  QG.actions['ig-wish'] = () => {
    const x0 = first(); if (!x0) return;
    ui.modal({ title: 'Dans nos envies', body: `<form>${nameField(x0)}<label class="field"><span class="field-label">Dans quelle liste</span><select name="cat">${D.lists(S.state).map((c) => `<option value="${U.esc(c.k)}">${U.esc(c.t)}${c.priv ? ' (privée)' : ''}</option>`).join('')}</select></label>
        <p class="field-hint">Sauf dans une liste privée, toute la famille verra l’envie et le lien.</p></form>`,
      actions: [{ label: 'Annuler' }, { label: 'Ajouter', kind: 'primary', run: (m) => {
        const d = ui.formData(m); const l = I.take(S.state, sel); const ids = [];
        l.forEach((x) => { const w = D.add(S.state, d.cat, (d.title || '').trim() || I.title(x), me()); if (w) { w.link = I.url(x); ids.push(w.id); } });
        done(l, `${U.plural(l.length, 'envie ajoutée', 'envies ajoutées')}`, () => ids.forEach((id) => { const w = D.find(S.state, id); if (w) D.remove(S.state, w); })); return true; } }] });
  };
  QG.instaButton = () => { if (QG.isMember()) return ''; const n = ((S.state.insta || {}).items || []).length; return `<a class="btn btn-soft" href="#/insta">${ui.icon('cam')}Mes posts enregistrés${n ? ` (${n})` : ''}</a>`; };
})(window.QG);
