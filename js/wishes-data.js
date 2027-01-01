/* Mon QG — envies : données et règles de partage, sans affichage (testé dans tests/unit.js).
   - state.famWishes : listes communes, visibles et modifiables par toute la famille (espace famille) ;
   - state.wishes    : listes privées (cadenas), gardées dans l'espace personnel du compte.
   Une envie est rangée du même côté que sa liste. Les listes communes sont fusionnées envie par envie :
   deux personnes qui ajoutent une idée en même temps ne s'écrasent pas. « at » = dernière modification,
   « gone » = ce qui a été retiré (pour qu'un appareil en retard ne le fasse pas réapparaître). */
(function (QG) {
  'use strict';
  const U = QG.U;
  const D = {};
  D.SHARED = [
    { k: 'restos', t: 'Les restos à tester', i: 'plate', tone: 'rose', ph: 'Ex. le petit japonais du centre', verb: 'Réserver' },
    { k: 'endroits', t: 'Les endroits à visiter', i: 'pin', tone: 'lav', ph: 'Ex. Étretat au printemps', verb: 'Organiser' },
    { k: 'activites', t: 'Les activités à essayer', i: 'sparkle', tone: 'peach', ph: 'Ex. un cours de poterie', verb: 'Réserver' },
    { k: 'apprendre', t: 'Ce qu’on veut apprendre', i: 'school', tone: 'lav', ph: 'Ex. le montage vidéo', verb: '' },
    { k: 'personnes', t: 'Les personnes à voir plus souvent', i: 'users', tone: 'rose', ph: 'Ex. déjeuner avec ma sœur', verb: 'Appeler' },
    { k: 'livres', t: 'Les livres à lire', i: 'book', tone: 'peach', ph: 'Titre, auteur', verb: 'Acheter' },
    { k: 'recettes', t: 'Les recettes à cuisiner', i: 'pot', tone: 'rose', ph: 'Ex. un vrai pad thaï', verb: 'Cuisiner' },
    { k: 'weekends', t: 'Les week-ends à s’offrir', i: 'sun', tone: 'gold', ph: 'Ex. deux nuits à Bruges', verb: 'Réserver' },
    { k: 'traditions', t: 'Les traditions à lancer', i: 'cake', tone: 'lav', ph: 'Ex. la crêpe party du dimanche', verb: 'Préparer' }
  ];
  D.PRIVATE = [
    { k: 'cadeaux', t: 'Mes idées de cadeaux pour chacun', i: 'gift', tone: 'gold', ph: 'Pour qui, quoi', verb: 'Acheter', priv: true },
    { k: 'moi', t: 'Ce que je veux faire juste pour moi', i: 'heart', tone: 'rose', ph: 'Ex. un massage par mois', verb: '', priv: true }
  ];
  D.VERBS = ['Acheter', 'Réserver', 'Organiser', 'Préparer', 'Cuisiner', 'Appeler'];
  D.empty = () => ({ items: [], cats: [], gone: {} });
  const ms = (x) => { const t = Date.parse((x && x.createdAt) || ''); return isFinite(t) ? t : 0; };
  D.ord = (x) => (typeof x.ord === 'number' ? x.ord : ms(x));
  const sort = (l) => l.sort((a, b) => D.ord(a) - D.ord(b) || String(a.id || a.k).localeCompare(String(b.id || b.k)));
  const bySharedKey = new Set(D.SHARED.map((c) => c.k));

  // Complète les données et range du côté commun les envies des listes communes. Sans effet la 2e fois.
  D.migrate = (st) => {
    const w = st.wishes = Object.assign({ items: [], cats: [], budget: '' }, st.wishes || {});
    w.items = w.items || []; w.cats = w.cats || [];
    const f = st.famWishes = Object.assign(D.empty(), st.famWishes || {});
    const move = w.items.filter((x) => bySharedKey.has(x.cat));
    if (move.length) {
      const have = new Set(f.items.map((x) => x.id));
      move.forEach((x) => { if (!have.has(x.id) && !((f.gone[x.id] || 0) >= (x.at || ms(x) || 1))) f.items.push(Object.assign({ at: ms(x) || 1 }, x)); });
      w.items = w.items.filter((x) => !bySharedKey.has(x.cat));
      sort(f.items);
    }
    return st;
  };

  // Fusion de deux versions des listes communes : pour chaque envie, la modification la plus récente gagne.
  D.merge = (a, b) => {
    a = Object.assign(D.empty(), a || {}); b = Object.assign(D.empty(), b || {});
    const gone = {};
    Array.from(new Set(Object.keys(a.gone).concat(Object.keys(b.gone)))).sort().forEach((k) => { gone[k] = Math.max(a.gone[k] || 0, b.gone[k] || 0); });
    const best = (la, lb, key) => {
      const m = new Map();
      la.concat(lb).forEach((x) => { const c = m.get(x[key]); const d = c ? (x.at || 0) - (c.at || 0) : 1; if (d > 0 || (d === 0 && JSON.stringify(x) > JSON.stringify(c))) m.set(x[key], x); });
      return sort(Array.from(m.values()).filter((x) => !(gone[x[key]] >= (x.at || 1))));
    };
    return { items: best(a.items, b.items, 'id'), cats: best(a.cats, b.cats, 'k'), gone };
  };

  // ---- Lecture ----
  D.lists = (st) => {
    const all = D.SHARED.concat(st.famWishes.cats.map((c) => Object.assign({ mine: true, ph: 'Ajouter…', verb: /cart|gift/.test(c.i) ? 'Acheter' : '' }, c, { priv: false })))
      .concat(D.PRIVATE).concat(st.wishes.cats.map((c) => Object.assign({ mine: true, ph: 'Ajouter…', verb: /cart|gift/.test(c.i) ? 'Acheter' : '' }, c, { priv: true })));
    const order = st.wishes.order || []; const pos = (k) => { const i = order.indexOf(k); return i < 0 ? 999 : i; };
    return all.map((c, i) => [c, i]).sort((x, y) => pos(x[0].k) - pos(y[0].k) || x[1] - y[1]).map((x) => x[0]);
  };
  D.list = (st, k) => D.lists(st).find((c) => c.k === k) || null;
  D.itemsOf = (st, k) => { const c = D.list(st, k); if (!c) return []; return sort((c.priv ? st.wishes : st.famWishes).items.filter((x) => x.cat === k)).sort((a, b) => !!a.done - !!b.done); };
  D.find = (st, id) => st.famWishes.items.find((x) => x.id === id) || st.wishes.items.find((x) => x.id === id) || null;
  D.isPrivate = (st, x) => st.wishes.items.includes(x);

  // ---- Écriture (sans enregistrer : l'appelant fait S.commit) ----
  const stamp = (st, x) => { x.at = Math.max(Date.now(), (x.at || 0) + 1, (st.famWishes.gone[x.id || x.k] || 0) + 1); return x; };
  D.touch = stamp;
  D.add = (st, k, text, by) => {
    const c = D.list(st, k); if (!c) return null; const last = D.itemsOf(st, k).reduce((m, x) => Math.max(m, D.ord(x)), 0);
    const x = { id: U.uid('wi'), cat: k, text, done: false, doneAt: null, cost: null, note: '', by: by || null, ord: Math.max(Date.now(), last + 1000), createdAt: new Date().toISOString() };
    (c.priv ? st.wishes : st.famWishes).items.push(stamp(st, x)); return x;
  };
  D.remove = (st, x) => {
    if (st.famWishes.items.includes(x)) { st.famWishes.items = st.famWishes.items.filter((y) => y !== x); st.famWishes.gone[x.id] = Math.max(Date.now(), x.at || 0); } else st.wishes.items = st.wishes.items.filter((y) => y !== x);
  };
  D.restore = (st, x, priv) => { const box = priv ? st.wishes : st.famWishes; if (!box.items.some((y) => y.id === x.id)) box.items.push(stamp(st, x)); };
  // Une envie proposée par quelqu'un d'autre ne peut pas être retirée du commun pour finir dans une liste privée.
  D.canMove = (st, x, k, me) => { const c = D.list(st, k); return !!c && !(c.priv && !D.isPrivate(st, x) && x.by && x.by !== me); };
  // Déplace une envie dans la liste k, juste avant l'envie beforeId (ou à la fin).
  D.move = (st, x, k, beforeId) => {
    const c = D.list(st, k); if (!c) return false; const wasPriv = D.isPrivate(st, x);
    if (wasPriv !== !!c.priv) { D.remove(st, x); (c.priv ? st.wishes : st.famWishes).items.push(x); }
    x.cat = k; stamp(st, x);
    const rest = D.itemsOf(st, k).filter((y) => y !== x); let i = beforeId ? rest.findIndex((y) => y.id === beforeId) : rest.length; if (i < 0) i = rest.length;
    const lo = i > 0 ? D.ord(rest[i - 1]) : null, hi = i < rest.length ? D.ord(rest[i]) : null;
    const mid = lo == null && hi == null ? Date.now() : lo == null ? hi - 1000 : hi == null ? lo + 1000 : (lo + hi) / 2;
    if ((lo != null && mid <= lo) || (hi != null && mid >= hi)) { rest.splice(i, 0, x); rest.forEach((y, n) => { y.ord = (n + 1) * 1000; stamp(st, y); }); } else x.ord = mid;
    return true;
  };
  D.addList = (st, d, by) => { const c = { k: U.uid('wc'), t: d.t, i: d.i, tone: d.tone, by: by || null, ord: Date.now() }; (d.priv ? st.wishes : st.famWishes).cats.push(stamp(st, c)); return c; };
  D.ownList = (st, k) => st.wishes.cats.find((c) => c.k === k) || st.famWishes.cats.find((c) => c.k === k) || null;
  // Ouvrir ou refermer le cadenas d'une liste créée par soi. Refermer est refusé si d'autres y ont mis des idées.
  D.canLock = (st, k, me) => { const c = st.famWishes.cats.find((x) => x.k === k); return !c || ((!c.by || c.by === me) && !st.famWishes.items.some((x) => x.cat === k && x.by && x.by !== me)); };
  D.setPrivate = (st, k, priv) => {
    const from = priv ? st.famWishes : st.wishes, to = priv ? st.wishes : st.famWishes;
    const c = from.cats.find((x) => x.k === k); if (!c) return false;
    const its = from.items.filter((x) => x.cat === k);
    D.dropList(st, k); to.cats.push(stamp(st, c)); its.forEach((x) => to.items.push(stamp(st, x))); return true;
  };
  D.dropList = (st, k) => {
    const shared = st.famWishes.cats.some((c) => c.k === k); const box = shared ? st.famWishes : st.wishes; const now = Date.now();
    if (shared) { const g = st.famWishes.gone; box.items.filter((x) => x.cat === k).forEach((x) => { g[x.id] = Math.max(now, x.at || 0); }); g[k] = Math.max(now, (box.cats.find((c) => c.k === k) || {}).at || 0); }
    box.cats = box.cats.filter((c) => c.k !== k); box.items = box.items.filter((x) => x.cat !== k);
  };
  // ---- Dans l'agenda ----
  D.taskFor = (st, x, date, opts) => {
    const c = D.list(st, x.cat) || {}; const verb = opts && opts.verb != null ? opts.verb : c.verb;
    return { title: (opts && opts.title) || (verb ? `${verb} : ${x.text}` : x.text), plannedDate: date, wishId: x.id, domainId: c.priv ? 'perso' : 'famille', inbox: false };
  };
  D.planned = (st, id) => st.tasks.filter((t) => t.wishId === id && t.status !== 'terminee').sort((a, b) => (a.plannedDate || '9').localeCompare(b.plannedDate || '9'))[0] || null;
  QG.wishes = D;
})(window.QG);
