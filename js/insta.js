/* Mon QG — posts enregistrés sur Instagram : lecture du fichier d'export (sans affichage, testé dans tests/unit.js).
   Instagram n'offre aucun accès direct aux enregistrements : on lit le fichier « Exporter vos informations », .zip, .json ou .html.
   Tout se passe sur l'appareil ; aucune requête n'est envoyée à Instagram.
   state.insta (privé) = { items: [{ c: code, k: 'p'|'reel', by, t: légende courte, col: collection, at: ms }], seen: { code: 1 } } */
(function (QG) {
  'use strict';
  const U = QG.U;
  const I = { MAX: 600 };   // à trier en même temps ; le reste attend un prochain import
  const RX = /instagram\.com\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]{5,40})/i;
  I.empty = () => ({ items: [], seen: {} });
  I.parseUrl = (s) => { const m = RX.exec(String(s || '')); return m ? { c: m[2], k: /^reel/i.test(m[1]) ? 'reel' : 'p' } : null; };
  I.url = (x) => `https://www.instagram.com/${x.k === 'reel' ? 'reel' : 'p'}/${x.c}/`;
  I.safeLink = (u) => (/^https:\/\/www\.instagram\.com\/(p|reel)\/[\w-]{5,40}\/$/.test(u || '') ? u : '');
  // Les exports JSON écrivent parfois les accents octet par octet (« Ã© ») : on les remet en place.
  I.fix = (s) => { s = String(s == null ? '' : s); if (!/[\u0080-\u00ff]/.test(s) || /[^\u0000-\u00ff]/.test(s)) return s; try { return decodeURIComponent(s.replace(/[\s\S]/g, (c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))); } catch (e) { return s; } };
  const IS = {
    user: /^(username|user ?name|nom d.utilisateur|identifiant|nom de profil|profile ?name)$/i, owner: /^(owner|propri[ée]taire|auteur|author)$/i,
    cap: /^(caption|l[ée]gende|description|title|titre)$/i, capOnly: /^(caption|l[ée]gende)$/i, name: /^(name|nom)$/i
  };
  const handle = (s) => { s = String(s || '').trim().replace(/^@/, ''); return /^[a-z0-9_.]{2,30}$/i.test(s) ? s : ''; };
  const short = (s) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > 160 ? s.slice(0, 159) + '…' : s; };
  // Toutes les valeurs d'un enregistrement, avec leur étiquette et le groupe où elles se trouvent.
  const leaves = (x, out = [], label = '', group = '') => {
    if (typeof x === 'string') out.push({ label, group, v: I.fix(x) });
    else if (typeof x === 'number') out.push({ label, group, n: x });
    else if (Array.isArray(x)) x.forEach((y) => leaves(y, out, label, group));
    else if (x && typeof x === 'object') {
      const own = typeof x.label === 'string' ? I.fix(x.label) : ''; const g = typeof x.title === 'string' && (x.dict || x.label_values) ? I.fix(x.title) : group;
      Object.keys(x).forEach((k) => { if (k === 'label') return; if (k === 'title' && x.dict) return; leaves(x[k], out, own || (['value', 'href', 'timestamp', 'dict'].includes(k) ? label : I.fix(k)), g); });
    }
    return out;
  };
  const codes = (x) => { const s = new Set(); leaves(x).forEach((l) => { const u = l.v && I.parseUrl(l.v); if (u) s.add(u.c); }); return s; };
  const record = (x, col) => {
    const l = leaves(x); let u = null; l.some((y) => (u = y.v && I.parseUrl(y.v)));
    if (!u) return null;
    const txt = l.filter((y) => y.v && !/^https?:\/\//i.test(y.v.trim()));
    const by = handle((txt.find((y) => IS.user.test(y.label)) || txt.find((y) => IS.owner.test(y.group) && handle(y.v)) || {}).v) || handle(x && x.title) || handle((txt.find((y) => IS.name.test(y.label) && !y.group) || {}).v);
    const cap = (txt.find((y) => IS.cap.test(y.label) && handle(y.v) !== by && !IS.owner.test(y.group)) || txt.filter((y) => y.v.length > 25).sort((a, b) => b.v.length - a.v.length)[0] || {}).v;
    const t = (l.find((y) => y.n > 1.2e9 && y.n < 4e9) || {}).n;
    return { c: u.c, k: u.k, by, t: short(cap), col: col || '', at: t ? t * 1000 : 0 };
  };
  // Format actuel (vérifié sur un vrai export de 2027) : chaque post a sa ligne « URL », sa légende et son propriétaire.
  // On lit ces lignes-là seulement : hashtags et liens cités dans la légende ne comptent ni comme compte, ni comme post, ni comme collection.
  const rows = (x) => (x && (Array.isArray(x.label_values) ? x.label_values : Array.isArray(x.dict) ? x.dict : null)) || [];
  const row = (x, rx) => { const y = rows(x).find((z) => z && typeof z.value === 'string' && rx.test(I.fix(z.label || ''))); return y ? I.fix(y.value) : ''; };
  const modern = (x, col) => {
    const u = I.parseUrl(row(x, /^(url|lien|link)$/i)); if (!u) return null;
    const own = leaves(rows(x).filter((z) => z && IS.owner.test(I.fix(z.title || '')))).filter((y) => y.v && !/^https?:/i.test(y.v));
    const by = handle((own.find((y) => IS.user.test(y.label)) || {}).v) || handle((own.find((y) => IS.name.test(y.label)) || {}).v);
    return { c: u.c, k: u.k, by, t: short(row(x, IS.capOnly) || row(x, IS.cap)), col: col || '', at: x.timestamp > 1.2e9 ? x.timestamp * 1000 : 0 };
  };
  const fromModern = (data) => {
    const out = []; if (!Array.isArray(data)) return out;
    data.forEach((x) => {
      const r = modern(x, ''); if (r) { out.push(r); return; }
      const name = row(x, IS.name).trim(); rows(x).forEach((z) => (Array.isArray(z && z.dict) ? z.dict : []).forEach((y) => { const q = modern(y, name); if (q) out.push(q); }));
    });
    return out;
  };
  I.fromJson = (data, isCol) => {
    const m = fromModern(data); if (m.length) return m;
    const out = [];
    const ownName = (x) => { const l = leaves(x).filter((y) => y.v && !/^https?:/i.test(y.v)); return ((l.find((y) => IS.name.test(y.label) && !IS.owner.test(y.group)) || {}).v || (typeof x.title === 'string' && !x.dict && I.fix(x.title)) || '').trim(); };   // le titre vaut parfois juste « Collection »
    const walk = (x, col) => {
      if (Array.isArray(x)) {
        let cur = col;
        x.forEach((y) => {
          if (!y || typeof y !== 'object') return; const n = codes(y).size;
          if (!n) { if (isCol && !Array.isArray(y)) cur = ownName(y) || cur; return; }   // ancien format : le nom de la collection précède ses posts
          const nested = isCol && !Array.isArray(y) && Object.values(y).some((v) => Array.isArray(v) && v.some((z) => z && z.dict && codes(z).size));
          if (n === 1 && !nested) { const r = record(y, cur); if (r) out.push(r); } else walk(y, nested && col === '' ? ownName(y) || cur : cur);
        });
      } else if (x && typeof x === 'object') {
        if (codes(x).size === 1 && !Object.values(x).some((v) => Array.isArray(v) && v.some((z) => z && typeof z === 'object' && codes(z).size))) { const r = record(x, col); if (r) out.push(r); return; }
        Object.values(x).forEach((v) => { if (v && typeof v === 'object') walk(v, col); });
      }
    };
    walk(data, ''); return out;
  };
  I.fromHtml = (text, isCol) => {
    const doc = new DOMParser().parseFromString(text, 'text/html'); const out = []; const done = new Set(); let col = '';
    const inside = (el) => { const s = new Set(); el.querySelectorAll('a[href]').forEach((a) => { const u = I.parseUrl(a.getAttribute('href')); if (u) s.add(u.c); }); return s.size; };
    if (isCol) doc.querySelectorAll('h1,h2,h3').forEach((h) => { h.dataset.h = '1'; });
    doc.querySelectorAll('a[href], [data-h]').forEach((a) => {
      if (a.dataset.h) { const b = a.parentElement; if (b && inside(b) !== 1) col = a.textContent.trim(); return; }
      const u = I.parseUrl(a.getAttribute('href')); if (!u || done.has(u.c)) return; done.add(u.c);
      let box = a; while (box.parentElement && box.parentElement !== doc.body && inside(box.parentElement) === 1) box = box.parentElement;
      const l = []; const w = doc.createTreeWalker(box, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const s = w.currentNode.nodeValue.replace(/\s+/g, ' ').trim(); if (s) l.push(s); }
      const after = (rx) => { const i = l.findIndex((s) => rx.test(s.replace(/\s*:$/, ''))); return i >= 0 ? l[i + 1] || '' : ''; };
      const by = handle(after(IS.user)) || handle(l.find((s) => handle(s) && !Object.values(IS).some((r) => r.test(s)) && !/^(url|media|hashtags?)$/i.test(s)));
      const cap = after(IS.cap) || l.filter((s) => s.length > 25 && !/^https?:/.test(s)).sort((x, y) => y.length - x.length)[0];
      out.push({ c: u.c, k: u.k, by, t: short(handle(cap) === by ? '' : cap), col: isCol ? col : '', at: 0 });
    });
    return out;
  };
  I.parse = (name, text) => { const isCol = /collection/i.test(name); return /^\s*[[{]/.test(text) ? I.fromJson(JSON.parse(text), isCol) : I.fromHtml(text, isCol); };
  // Réunit les listes (enregistrements + collections) : un post n'apparaît qu'une fois, le plus complet possible.
  I.join = (lists) => {
    const m = new Map();
    [].concat(...lists).forEach((x) => { const y = m.get(x.c); if (!y) m.set(x.c, Object.assign({}, x)); else ['by', 't', 'col', 'at'].forEach((k) => { if (!y[k] && x[k]) y[k] = x[k]; }); });
    return Array.from(m.values()).sort((a, b) => b.at - a.at);
  };
  // Ajoute à la boîte ce qui n'y est jamais passé. since = date minimale (ms) ; un post sans date est toujours gardé.
  I.add = (st, list, since) => {
    const b = st.insta = Object.assign(I.empty(), st.insta || {}); const have = new Set(b.items.map((x) => x.c));
    const fresh = list.filter((x) => !have.has(x.c) && !b.seen[x.c] && !(since && x.at && x.at < since));
    const room = Math.max(0, I.MAX - b.items.length); const take = fresh.slice(0, room);
    b.items = b.items.concat(take).sort((a, c) => c.at - a.at);
    return { added: take.length, left: fresh.length - take.length, known: list.length - list.filter((x) => !have.has(x.c) && !b.seen[x.c]).length };
  };
  I.take = (st, ids) => { const s = new Set(ids); const out = st.insta.items.filter((x) => s.has(x.c)); st.insta.items = st.insta.items.filter((x) => !s.has(x.c)); out.forEach((x) => { st.insta.seen[x.c] = 1; }); return out; };
  I.putBack = (st, list) => { list.forEach((x) => { delete st.insta.seen[x.c]; }); st.insta.items = st.insta.items.filter((x) => !list.some((y) => y.c === x.c)).concat(list).sort((a, b) => b.at - a.at); };
  I.title = (x) => { const s = (x.t || '').split(/(?<=[.!?…])\s|\s[#•|]/)[0].trim(); return s ? (s.length > 90 ? s.slice(0, 89) + '…' : s) : x.by ? `Post de @${x.by}` : 'Post enregistré'; };

  // ---------- Archive .zip : on ne lit que les fichiers d'enregistrements, sans charger le reste en mémoire ----------
  I.unzip = async (blob) => {
    const buf = async (a, b) => new DataView(await blob.slice(a, b).arrayBuffer());
    const tail = Math.max(0, blob.size - 65557); const e = await buf(tail, blob.size); let p = e.byteLength - 22;
    while (p >= 0 && e.getUint32(p, true) !== 0x06054b50) p--;
    if (p < 0) throw new Error('Cette archive est incomplète ou illisible. Retélécharge-la.');
    const size = e.getUint32(p + 12, true), off = e.getUint32(p + 16, true);
    if (off === 0xffffffff) throw new Error('Cette archive est trop grosse. Refais l’export en ne cochant que les enregistrements.');
    const d = await buf(off, off + size); const out = []; let i = 0;
    while (i + 46 <= d.byteLength && d.getUint32(i, true) === 0x02014b50) {
      const n = d.getUint16(i + 28, true); const name = new TextDecoder().decode(new Uint8Array(d.buffer, i + 46, n));
      const f = { name, method: d.getUint16(i + 10, true), csize: d.getUint32(i + 20, true), usize: d.getUint32(i + 24, true), at: d.getUint32(i + 42, true) };
      i += 46 + n + d.getUint16(i + 30, true) + d.getUint16(i + 32, true);
      if (!/(saved|enregistr)[^/]*(\/[^/]*)?\.(json|html)$/i.test(name) || f.usize > 60e6) continue;
      const h = await buf(f.at, f.at + 30); const s = f.at + 30 + h.getUint16(26, true) + h.getUint16(28, true); let data = blob.slice(s, s + f.csize);
      if (f.method === 8) { if (typeof DecompressionStream === 'undefined') throw new Error('Ce navigateur ne sait pas ouvrir les .zip. Ouvre l’archive, puis choisis le fichier saved_posts.'); data = data.stream().pipeThrough(new DecompressionStream('deflate-raw')); }
      out.push({ name, text: await new Response(data).text() });
    }
    return out;
  };
  I.readFiles = async (files) => {
    const lists = [];
    for (const f of files) {
      const parts = /\.zip$/i.test(f.name) || /zip/.test(f.type) ? await I.unzip(f) : [{ name: f.name, text: await f.text() }];
      parts.forEach((x) => { try { lists.push(I.parse(x.name, x.text)); } catch (e) { /* fichier d'un autre genre : ignoré */ } });
    }
    return I.join(lists);
  };
  QG.insta = I;
})(window.QG);
