/* Mon QG — synchronisation entre appareils et espace famille (Firebase : connexion par e-mail + base Firestore).
   Principe :
   - les données restent d'abord sur l'appareil (localStorage) : l'appli marche hors ligne comme avant ;
   - espace personnel users/{uid}/parts/{partie} : lisible seulement par ce compte (règles Firestore) ;
   - espace famille foyers/{code}/parts/{partie} : lisible seulement par les membres du foyer ;
   - ce qui est partagé : cuisine, listes d'envies communes, réglages communs (personnes, domaines, disponibilités,
     travaux), plages de travail sans détail, tous les rendez-vous sans cadenas et, dans les tâches / objectifs, ce qui relève
     de la maison, de la famille, de la cuisine, ou qui concerne une autre personne que soi. Jamais le professionnel (Freya),
     ni les finances, le cheval, le bien-être, les listes d'envies privées, la vision, les notes, le planner ;
   - on n'envoie que les parties modifiées, et on reçoit en direct celles modifiées ailleurs ;
   - avant d'appliquer une modification venue d'ailleurs, une copie de sécurité locale est faite.
   Les photos et le lien privé de l'agenda du salon restent sur chaque appareil. */
(function (QG) {
  'use strict';
  const S = QG.store;
  const Y = {};
  const EXCLUDE = new Set(['meta', 'schemaVersion']);
  const MAX_PART = 900000;   // une fiche Firestore fait au plus 1 Mo
  const K = { device: 'monqg:device', hashes: 'monqg:sync:hashes:', linked: 'monqg:sync:linked:', foyer: 'monqg:sync:foyer:', rescued: 'monqg:sync:rescued:', base: 'monqg:sync:base:', role: 'monqg:sync:role:' };
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* plein */ } }, del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* */ } } };

  // ---------- Ce qui est partagé ----------
  const SHARED_WHOLE = ['kitchen', 'famWishes', 'workHours', 'drums'];
  const MERGED = { famWishes: (a, b) => QG.wishes.merge(a, b), workHours: (a, b) => QG.workHours.merge(a, b), drums: (a, b) => QG.drums.merge(a, b) };      // fusionné élément par élément au lieu de « le dernier gagne »
  const RETIRED = ['finance'];       // partagé jusqu'à la v3.21, privé depuis : retiré de l'espace commun
  const SPLIT = ['tasks', 'events', 'projects'];
  const SHARED_SETTINGS = ['people', 'domains', 'availability', 'travaux', 'lunch'];
  const SHARED_DOMAINS = ['maison', 'famille', 'cuisine'];
  const isProDomain = (st, id) => { if (!id) return false; if (/^freya/.test(id)) return true; const d = ((st.settings || {}).domains || []).find((x) => x.id === id); return !!(d && d.pro); };
  // me = la personne du compte (fixée à l'entrée dans le foyer), pas la personne affichée à l'écran :
  // changer de personne dans l'appli ne doit jamais faire basculer une donnée privée dans l'espace commun.
  Y.isShared = (st, kind, x, me) => {
    if (!x || isProDomain(st, x.domainId)) return false;
    if (kind === 'events' && (x.lock || x.client)) return false;   // cadenas, ou rendez-vous d'une cliente : jamais dans l'espace commun
    if (kind === 'tasks' && x.postId) return false;
    if (kind !== 'projects' && QG.drums && QG.drums.is(x)) return true;   // la batterie se compte à deux, même notée par le conjoint pour lui seul
    if (x.shared === true) return true;   // déjà dans l'espace commun : y reste (ex. tâche donnée à l'autre, modifiée par lui)
    if (SHARED_DOMAINS.includes(x.domainId)) return true;
    if (kind === 'tasks') {
      if (x.projectId) { const p = (st.projects || []).find((y) => y.id === x.projectId); if (p && Y.isShared(st, 'projects', p, me)) return true; }
      return S.peopleOf(x).some((w) => w && w !== me);
    }
    if (kind === 'events') return !x.demo || (x.who || []).some((w) => w && w !== me);   // v3.28 : agenda commun par défaut
    return false;
  };
  const pick = (o, ks, keep) => { const r = {}; Object.keys(o || {}).forEach((k) => { if (ks.includes(k) === keep) r[k] = o[k]; }); return r; };
  // Découpe l'état en { u: partie privée, f: partie famille }.
  Y.partition = (st, inFoyer, me) => {
    const u = {}, f = {};
    Object.keys(st).filter((k) => !EXCLUDE.has(k)).forEach((k) => {
      if (!inFoyer) { u[k] = st[k]; return; }
      if (SHARED_WHOLE.includes(k)) f[k] = st[k];
      else if (SPLIT.includes(k)) { const a = st[k] || []; u[k] = a.filter((x) => !Y.isShared(st, k, x, me)); f[k] = a.filter((x) => Y.isShared(st, k, x, me)); }
      else if (k === 'settings') { u.settings = pick(st.settings, SHARED_SETTINGS, false); f.settings = pick(st.settings, SHARED_SETTINGS, true); }
      else u[k] = st[k];
    });
    return { u, f };
  };
  // Reconstruit une partie de l'état à partir de ce qui arrive et de l'autre moitié locale.
  Y.combine = (k, incoming, otherPart) => {
    if (SPLIT.includes(k)) { const inc = Array.isArray(incoming) ? incoming : []; const ids = new Set(inc.map((x) => x.id)); return inc.concat((otherPart || []).filter((x) => !ids.has(x.id))); }
    return incoming;
  };

  // ---------- Protection contre un espace commun vidé d'un coup (bug de la v3.20 à la v3.25, à l'arrivée d'un membre) ----------
  const real = (l) => (l || []).filter((x) => x && x.id && !x.demo);
  const PARTS = SPLIT.concat('kitchen');
  const idsOf = (f, k) => real(k === 'kitchen' ? (f.kitchen || {}).recipes : f[k]).map((x) => x.id);
  // Parties dont plus aucun élément de « before » n'est présent dans « now » (null s'il y a moins de 3 éléments perdus au total).
  Y.wiped = (before, now) => {
    const gone = PARTS.filter((k) => { const a = idsOf(before, k), s = new Set(idsOf(now, k)); return a.length && !a.some((id) => s.has(id)); });
    if (gone.reduce((n, k) => n + idsOf(before, k).length, 0) < 3) return null;
    const r = {}; gone.forEach((k) => { r[k] = before[k]; }); return r;
  };
  // Remet dans l'état ce qui manque, sans toucher à ce qui y est.
  Y.putBack = (st, from) => {
    let n = 0; const miss = (cur, old) => { const ids = new Set((cur || []).map((x) => x.id)); const add = real(old).filter((x) => !ids.has(x.id)); n += add.length; return (cur || []).concat(add); };
    SPLIT.forEach((k) => { if (from[k]) st[k] = miss(st[k], from[k]); });
    if (from.kitchen) { const k = st.kitchen, o = from.kitchen; k.recipes = miss(k.recipes, o.recipes); const menus = Object.assign({}, k.menus); Object.keys(o.menus || {}).forEach((d) => { menus[d] = Object.assign({}, o.menus[d], menus[d]); }); k.menus = menus; k.shopping = Object.assign({}, o.shopping, k.shopping); k.prefs = Object.assign({}, k.prefs, o.prefs); }
    return n;
  };
  // À l'ouverture, chez la personne qui a créé l'espace : si tout le commun a disparu, on le reprend dans la dernière copie de sécurité qui l'avait.
  Y.rescue = (state, snaps, role, last) => {
    if (role !== 'moi') return null;
    const now = Y.partition(state, true, role).f;
    for (const sn of snaps) {
      if (last && sn.at <= last) break;
      if (/rejoindre/.test(sn.label)) continue;
      let old; try { old = S.migrate(JSON.parse(sn.data)); } catch (e) { continue; }
      const f = Y.partition(old, true, role).f; const gone = Y.wiped(f, now); if (!gone) continue;
      const n = Y.putBack(state, gone); const ds = S.defaultSettings();
      ['domains', 'availability', 'travaux', 'lunch'].forEach((k) => { if (f.settings[k] !== undefined && JSON.stringify(state.settings[k]) === JSON.stringify(ds[k])) state.settings[k] = f.settings[k]; });
      return { n, at: sn.at };
    }
    return null;
  };

  // Empreinte courte d'un texte (pour savoir si une partie a changé sans tout comparer).
  const hash = (str) => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };

  // ---------- Fusion élément par élément (v3.29) : deux personnes peuvent modifier en même temps, même hors connexion ----------
  // « base » = empreintes de chaque élément dans la dernière version en ligne connue ; elle dit qui a ajouté, modifié ou supprimé.
  const THREEWAY = SPLIT.concat('kitchen');
  const stable = (v) => (Array.isArray(v) ? '[' + v.map(stable).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => k + ':' + stable(v[k])).join(',') + '}' : JSON.stringify(v));
  const itemHash = (x) => hash(stable(x && typeof x === 'object' && !Array.isArray(x) ? Object.assign({}, x, { shared: undefined }) : x));
  // Une partie ↔ une table { clé: élément }.
  const entries = (k, v) => {
    const m = new Map();
    if (k !== 'kitchen') { (Array.isArray(v) ? v : []).forEach((x) => { if (x && x.id) m.set(x.id, x); }); return m; }
    Object.keys(v || {}).forEach((f) => {
      if (f === 'recipes') (v.recipes || []).forEach((r) => m.set('r|' + r.id, r));
      else if (f === 'menus') Object.keys(v.menus || {}).forEach((d) => Object.keys(v.menus[d] || {}).forEach((s) => m.set('m|' + d + '|' + s, v.menus[d][s])));
      else if (f === 'shopping') Object.keys(v.shopping || {}).forEach((w) => m.set('s|' + w, v.shopping[w]));
      else m.set('o|' + f, v[f]);
    });
    return m;
  };
  const rebuild = (k, m) => {
    if (k !== 'kitchen') return Array.from(m.values());
    const o = { recipes: [], menus: {}, shopping: {} };
    m.forEach((v, key) => { const [t, a, b] = key.split('|'); if (t === 'r') o.recipes.push(v); else if (t === 'm') (o.menus[a] || (o.menus[a] = {}))[b] = v; else if (t === 's') o.shopping[a] = v; else o[a] = v; });
    return o;
  };
  Y.baseOf = (k, v) => { const r = {}; entries(k, v).forEach((x, id) => { r[id] = itemHash(x); }); return r; };
  // Renvoie { value, took } ; took = clés prises dans la version en ligne. mineWins : en cas de double modification, garder celle d'ici.
  Y.merge3 = (k, mine, theirs, base, mineWins) => {
    const L = entries(k, mine), T = entries(k, theirs), out = new Map(), took = [];
    const same = (x, id) => String(base[id] || '').split(' ').includes(itemHash(x));
    T.forEach((t, id) => {
      if (L.has(id)) { const l = L.get(id); const useT = itemHash(l) === itemHash(t) || same(l, id) || (!same(t, id) && !mineWins); out.set(id, useT ? t : l); if (useT) took.push(id); }
      else if (base[id] === undefined || !same(t, id)) { out.set(id, t); took.push(id); }   // ajouté là-bas, ou supprimé ici mais modifié là-bas
    });
    L.forEach((l, id) => { if (!T.has(id) && (base[id] === undefined || !same(l, id))) out.set(id, l); });   // ajouté ici, ou supprimé là-bas mais modifié ici
    return { value: rebuild(k, out), took };
  };

  const device = () => { let d = ls.get(K.device); if (!d) { d = 'd' + Math.random().toString(36).slice(2, 10); ls.set(K.device, d); } return d; };
  let auth = null, db = null, unsubs = [], timer = null, applying = false, lastSynced = {}, snapTaken = false, base = {}, sending = {};
  let ready = {}, joining = false;   // on n'envoie une partie qu'après avoir reçu la version en ligne au moins une fois
  Y.status = { state: 'off', user: null, lastAt: null, message: '' };
  Y.foyer = null;             // { id, owner, members, roles, emails, invites, inviteRoles }
  Y.lastLocalChange = 0;
  const listeners = [];
  Y.onStatus = (fn) => listeners.push(fn);
  const set = (patch) => { Object.assign(Y.status, patch); listeners.forEach((fn) => { try { fn(Y.status); } catch (e) { /* affichage */ } }); };

  Y.available = () => !!(window.firebase && QG.firebaseConfig);
  const uid = () => Y.status.user && Y.status.user.uid;
  const fid = () => (uid() && ls.get(K.foyer + uid())) || null;
  const me = () => (uid() && ls.get(K.role + uid())) || 'moi';
  const col = (kind) => kind === 'f' ? db.collection('foyers').doc(fid()).collection('parts') : db.collection('users').doc(uid()).collection('parts');
  const metaRef = (u) => db.collection('users').doc(u || uid()).collection('meta').doc('foyer');
  const loadHashes = (u) => { try { lastSynced = JSON.parse(ls.get(K.hashes + u) || '{}'); } catch (e) { lastSynced = {}; } try { base = JSON.parse(ls.get(K.base + u) || '{}'); } catch (e) { base = {}; } };
  const saveHashes = () => { if (uid()) { ls.set(K.hashes + uid(), JSON.stringify(lastSynced)); ls.set(K.base + uid(), JSON.stringify(base)); } };
  const parts = () => Y.partition(S.state, !!fid(), me());

  const MSG = {
    'auth/email-already-in-use': 'Un compte existe déjà avec cette adresse : utilise « Me connecter ».',
    'auth/invalid-email': 'Cette adresse e-mail n’a pas l’air valide.',
    'auth/weak-password': 'Mot de passe trop court : 6 caractères minimum (mieux : une petite phrase).',
    'auth/invalid-credential': 'Adresse ou mot de passe incorrect.',
    'auth/wrong-password': 'Mot de passe incorrect.',
    'auth/user-not-found': 'Aucun compte avec cette adresse : utilise « Créer mon compte ».',
    'auth/too-many-requests': 'Trop d’essais d’affilée : attends quelques minutes.',
    'auth/network-request-failed': 'Pas de connexion Internet.',
    'auth/operation-not-allowed': 'La connexion par e-mail n’est pas activée dans Firebase (Authentication › Méthode de connexion).',
    'permission-denied': 'Firebase refuse l’accès (règles Firestore pas à jour, ou invitation absente pour cette adresse).',
    'not-found': 'Aucun espace famille avec ce code.',
    'not-invited': 'Cette adresse n’est pas invitée dans cet espace famille : demande l’invitation avec la bonne adresse.',
    'unavailable': 'Serveur injoignable pour l’instant : tes modifications partiront dès le retour de la connexion.'
  };
  Y.message = (err) => MSG[err && err.code] || (err && err.message) || 'Erreur inconnue';

  Y.init = () => {
    if (!Y.available() || auth) return;
    firebase.initializeApp(QG.firebaseConfig);
    auth = firebase.auth(); db = firebase.firestore();
    const emu = ls.get('monqg:emu');   // tests automatiques uniquement (simulateur Firebase local)
    if (emu) { auth.useEmulator('http://127.0.0.1:9099'); db.useEmulator('127.0.0.1', 8089); }
    set({ state: 'connecting' });
    auth.onAuthStateChanged((u) => {
      stop(); Y.foyer = null;
      if (!u) { ls.del('monqg:menu'); set({ state: 'off', user: null, message: '' }); return; }
      set({ user: { uid: u.uid, email: u.email }, state: 'connecting', message: '' });
      loadHashes(u.uid);
      metaRef(u.uid).get().then((m) => {
        const id = m.exists && m.data().id;
        if (id) { ls.set(K.foyer + u.uid, id); if (m.data().role) ls.set(K.role + u.uid, m.data().role); } else { ls.del(K.foyer + u.uid); }
        const code = Y.pendingJoin; Y.pendingJoin = null;
        if (code && !id) { Y.join(code).catch((err) => set({ state: 'error', message: Y.message(err) })); return; }
        if (ls.get(K.linked + u.uid)) listen(); else firstLink();
      }).catch((err) => set({ state: 'error', message: Y.message(err) }));
    });
    S.onChange(() => { if (!applying && uid() && ls.get(K.linked + uid())) { Y.lastLocalChange = Date.now(); schedule(); } });
    window.addEventListener('online', () => { if (uid()) schedule(); });
  };

  // ---- Première connexion sur cet appareil ----
  const hasRealData = () => (S.state.tasks || []).some((t) => !t.demo) || (S.state.events || []).some((e) => !e.demo) || (S.state.posts || []).some((p) => !p.demo);
  const fetchAll = () => Promise.all([col('u').get({ source: 'server' }), fid() ? col('f').get({ source: 'server' }) : Promise.resolve(null)]);
  const firstLink = () => {
    const u = uid();
    fetchAll().then(([su, sf]) => {
      const empty = su.empty && (!sf || sf.empty);
      if (empty) {
        // Rien en ligne : on envoie les données de cet appareil.
        lastSynced = {}; ls.set(K.linked + u, '1'); push(true).then(() => QG.ui.toast('Tes données sont maintenant enregistrées en ligne.', 'success')).catch(() => {}); listen();
        return;
      }
      const adopt = () => { S.pushSnapshot('Avant de récupérer les données en ligne'); applyDocs('u', su.docs, true); if (sf) applyDocs('f', sf.docs, true); ls.set(K.linked + u, '1'); listen(); QG.ui.toast('Données récupérées depuis ton compte.', 'success'); };
      if (!hasRealData()) { adopt(); return; }
      QG.ui.modal({ title: 'Quelles données garder ?', body: `<p>Ton compte contient déjà des données, et cet appareil aussi.</p>
        <p><strong>Sur un nouvel appareil, garde celles en ligne.</strong> Garde celles de cet appareil seulement si c’est ici que tu as tout noté récemment.</p>
        <p class="muted small">Dans les deux cas, une copie de sécurité de cet appareil est faite avant (Réglages › Sauvegarde › copies de sécurité).</p>`,
        actions: [
          { label: 'Garder celles de cet appareil', run: () => { S.pushSnapshot('Avant de remplacer les données en ligne'); lastSynced = {};
            if (sf) { const f = JSON.parse(JSON.stringify(parts().f)); applyDocs('f', sf.docs, true); Y.putBack(S.state, f); applying = true; S.save(); applying = false; }   // l'espace commun n'est jamais remplacé, seulement complété
            ls.set(K.linked + u, '1'); push(true).catch(() => {}); listen(); return true; } },
          { label: 'Garder celles en ligne', kind: 'primary', run: () => { adopt(); return true; } }
        ],
        onClose: () => { if (!ls.get(K.linked + u)) set({ state: 'paused', message: 'Choix à faire : ouvre Réglages › Mes appareils.' }); } });
    }).catch((err) => set({ state: 'error', message: Y.message(err) }));
  };
  Y.resumeChoice = () => { if (uid()) firstLink(); };

  // ---- Réception ----
  let nameRepairs = 0;
  let ownHorse = false;   // les réglages du cheval ont déjà été reçus depuis l'espace privé
  // Réglages : on complète ceux de l'appareil sans jamais en retirer, et chaque espace ne fournit que les siens.
  const receiveSettings = (kind, incoming, inFoyer, force) => {
    let inc = incoming || {};
    if (inFoyer) {
      const horse = kind === 'f' && force && me() === 'moi' && !ownHorse ? inc.horse : null;   // partagé jusqu'à la v3.21
      inc = pick(inc, SHARED_SETTINGS, kind === 'f'); if (horse) inc.horse = horse;
    }
    if (kind === 'u' && inc.horse) ownHorse = true;
    // Un prénom abîmé (« moi ») venu d'une ancienne version ne remplace pas le bon.
    let fixed = false;
    if (Array.isArray(inc.people)) inc.people.filter(S.brokenName).forEach((p) => { const mine = S.person(p.id); if (mine && !S.brokenName(mine)) { p.name = mine.name; fixed = true; } });
    S.state.settings = S.fixPeople({ settings: Object.assign({}, S.state.settings, inc) }).settings;
    return fixed;
  };
  // Les finances étaient communes : la personne qui a créé l'espace les récupère en privé (voir retireShared).
  const recoverRetired = (k, data, force) => {
    if (me() !== 'moi' || lastSynced['u/' + k] !== undefined) return false;
    const h = hash(data.json), old = lastSynced['f/' + k];
    if (!force && (old === undefined || h === old || hash(JSON.stringify(S.state[k])) !== old)) return false;
    try { S.state[k] = JSON.parse(data.json); return true; } catch (e) { return false; }
  };
  // Retire de l'espace commun ce qui n'est plus partagé, une fois la copie privée bien enregistrée.
  const retireShared = (docs) => {
    const old = docs.filter((d) => RETIRED.includes(d.id));
    if (!old.length || me() !== 'moi') return;
    push(false).then(() => Promise.all(old.map((d) => d.ref.delete()))).then(() => { old.forEach((d) => { delete lastSynced['f/' + d.id]; }); saveHashes(); }).catch(() => { /* nouvel essai à la prochaine ouverture */ });
  };
  // Chez les autres membres : les finances reçues avant la v3.22 sont retirées de l'appareil.
  const forgetRetired = () => {
    if (!fid() || me() === 'moi') return;
    RETIRED.filter((k) => lastSynced['f/' + k] !== undefined).forEach((k) => {
      S.state[k] = S.emptyState()[k]; S.state.settings.horse = S.defaultSettings().horse; delete lastSynced['f/' + k];
      applying = true; S.save(); applying = false; saveHashes();
    });
  };
  const applyDocs = (kind, docs, force) => {
    let changed = false;
    const inFoyer = !!fid();
    let keep = null;
    if (kind === 'f' && !force) {
      const mine = parts().f, inc = {}; docs.forEach((d) => { if (SPLIT.includes(d.id) || d.id === 'kitchen') try { inc[d.id] = JSON.parse(d.data().json); } catch (e) { /* illisible */ } });
      const before = {}; Object.keys(inc).forEach((k) => { before[k] = mine[k]; });
      const gone = Y.wiped(before, inc);
      if (gone) { keep = JSON.parse(JSON.stringify(gone)); S.pushSnapshot('Avant un espace commun reçu vide'); snapTaken = true; }
    }
    const taken = {};
    docs.forEach((d) => {
      const k = d.id; const data = d.data() || {};
      if (EXCLUDE.has(k) || typeof data.json !== 'string') return;
      const mine = parts();
      if (kind === 'f' && RETIRED.includes(k)) { if (recoverRetired(k, data, force)) changed = true; return; }
      if (inFoyer && !(k in mine[kind])) return;   // ex. ancienne fiche « cuisine » personnelle, remplacée par celle du foyer
      const key = kind + '/' + k, h = hash(data.json);
      if (!force && h === lastSynced[key]) return;
      if (!force && sending[key] && sending[key].h === h) { lastSynced[key] = h; if (sending[key].base) base[key] = sending[key].base; return; }   // notre propre envoi qui revient
      const localJson = JSON.stringify(mine[kind][k] === undefined ? null : mine[kind][k]);
      const three = THREEWAY.includes(k);
      if (hash(localJson) === h) { lastSynced[key] = h; if (three) base[key] = Y.baseOf(k, mine[kind][k]); return; }
      const merged = !!MERGED[k];
      const dirty = !merged && !three && lastSynced[key] !== undefined && hash(localJson) !== lastSynced[key];
      if (!force && dirty && (data.at || 0) < Y.lastLocalChange) return;   // modifié ici plus récemment : c'est la version d'ici qui part
      if (!force && !snapTaken) { S.pushSnapshot('Avant une mise à jour venue d’un autre appareil'); snapTaken = true; }
      try {
        const incoming = JSON.parse(S.applyIdMap(data.json, (S.state.settings || {}).idMap));
        if (kind === 'f' && SPLIT.includes(k) && Array.isArray(incoming)) incoming.forEach((x) => { if (x && !isProDomain(S.state, x.domainId)) x.shared = true; });
        if (merged) { S.state[k] = MERGED[k](force ? null : S.state[k], incoming); lastSynced[key] = h; changed = true; return; }
        if (keep && k === 'settings') { lastSynced[key] = h; return; }   // les réglages d'un espace vidé ne remplacent pas les nôtres
        if (k === 'settings') {
          const before = (S.state.settings.people || []).length;
          const fixed = receiveSettings(kind, incoming, inFoyer, force);
          const now = JSON.stringify(parts()[kind].settings);
          // Reçu d'une ancienne version qui rajoute des personnes en double : une fois nettoyé, rien de neuf.
          // On ne renvoie rien, sinon les deux versions se répondraient sans fin.
          const same = now === localJson && before === S.state.settings.people.length;
          // Un prénom réparé est renvoyé aux autres, deux fois au plus par ouverture.
          const resend = fixed && nameRepairs++ < 2;
          lastSynced[key] = same && !resend ? hash(localJson) : h; if (!same) changed = true;
          return;
        }
        if (three) {
          // Sans base connue (première fois) : si rien n'a changé ici, la version d'ici est la base ; sinon on garde tout des deux côtés.
          const b = base[key] || (hash(localJson) === lastSynced[key] ? Y.baseOf(k, mine[kind][k]) : {});
          const r = force ? { value: incoming, took: Object.keys(Y.baseOf(k, incoming)) } : Y.merge3(k, mine[kind][k], incoming, b, (data.at || 0) < Y.lastLocalChange);
          base[key] = Y.baseOf(k, incoming); taken[key] = { k, ids: r.took };
          S.state[k] = inFoyer ? Y.combine(k, r.value, mine[kind === 'u' ? 'f' : 'u'][k]) : r.value;
          lastSynced[key] = h; changed = true; return;
        }
        S.state[k] = inFoyer ? Y.combine(k, incoming, mine[kind === 'u' ? 'f' : 'u'][k]) : incoming;
        lastSynced[key] = h; changed = true;
      } catch (e) { /* fiche illisible : ignorée */ }
    });
    if (keep) { Y.putBack(S.state, keep); changed = true; }   // renvoyé aux autres juste après
    if (changed) {
      S.state = S.migrate(S.state);
      // Un élément reçu puis complété par la mise en forme locale ne compte pas comme modifié ici.
      const now = parts();
      Object.keys(taken).forEach((key) => { const t = taken[key], m = Y.baseOf(t.k, now[kind][t.k]); t.ids.forEach((id) => { if (m[id] && m[id] !== base[key][id]) base[key][id] += ' ' + m[id]; }); });
      applying = true; S.save(); S.listeners.forEach((fn) => fn()); applying = false;
    }
    saveHashes();
    return changed;
  };
  // Menu réduit pour les membres invités ; gardé sur l'appareil pour s'afficher dès l'ouverture.
  const menuRole = () => { const was = ls.get('monqg:menu'), now = fid() && me() !== 'moi' ? 'membre' : null; if (now) ls.set('monqg:menu', now); else ls.del('monqg:menu'); if (was !== now && QG.render && S.state) QG.render(); };
  Y.isMember = () => ls.get('monqg:menu') === 'membre';
  const listen = () => {
    stop(); if (joining) return; menuRole(); forgetRetired();
    if (fid()) {
      const r = Y.rescue(S.state, S.snapshots(), me(), ls.get(K.rescued + uid()));
      if (r) {
        ls.set(K.rescued + uid(), r.at); S.state = S.migrate(S.state); applying = true; S.save(); S.listeners.forEach((fn) => fn()); applying = false; Y.lastLocalChange = Date.now();
        setTimeout(() => QG.ui.modal({ title: 'Données retrouvées', body: `<p>L’espace famille avait été vidé par erreur. J’ai remis <strong>${r.n} éléments</strong> (chantiers, tâches, rendez-vous, recettes) depuis la copie de sécurité du ${QG.U.esc(QG.U.fmtDateTime(r.at))}.</p><p class="muted">Ce qui a été ajouté depuis est gardé. Une tâche supprimée entre-temps a pu revenir.</p>`, actions: [{ label: 'Compris', kind: 'primary' }] }), 300);
      }
    }
    const onSnap = (kind) => (snap) => {
      const docs = snap.docChanges().filter((c) => c.type !== 'removed' && !c.doc.metadata.hasPendingWrites).map((c) => c.doc);
      if (applyDocs(kind, docs, false) && Y.status.lastAt) QG.ui.toast(kind === 'f' ? 'Mis à jour par ta famille' : 'Mis à jour depuis un autre appareil', 'info');
      if (snap.metadata.fromCache) return;   // pas encore la version du serveur
      ready[kind] = true;
      set({ state: 'ok', lastAt: new Date().toISOString(), message: '' });
      if (kind === 'f') retireShared(docs);
      if (QG.workHours) QG.workHours.update();
      if (ready.u && ready.f) { QG.drums.ensure(); QG.kitchen.cleanOnce(); QG.editorial.ensureIdeasTask(); }
      schedule();   // envoie ce qui a été modifié ici pendant que l'appli était hors ligne
    };
    const onErr = (err) => set({ state: 'error', message: Y.message(err) });
    unsubs.push(col('u').onSnapshot({ includeMetadataChanges: true }, onSnap('u'), onErr));
    // Un autre appareil du même compte peut créer ou rejoindre un foyer : on suit ce repère.
    unsubs.push(metaRef().onSnapshot((m) => {
      const id = m.exists ? m.data().id : null;
      if ((id || null) !== fid()) { if (id) { ls.set(K.foyer + uid(), id); if (m.data().role) ls.set(K.role + uid(), m.data().role); } else ls.del(K.foyer + uid()); listen(); }
    }, () => { /* repère illisible : on garde l'état actuel */ }));
    if (fid()) {
      unsubs.push(col('f').onSnapshot({ includeMetadataChanges: true }, onSnap('f'), onErr));
      unsubs.push(db.collection('foyers').doc(fid()).onSnapshot((d) => { Y.foyer = d.exists ? Object.assign({ id: d.id }, d.data()) : null; set({}); }, () => {}));
    }
  };
  const stop = () => { unsubs.forEach((f) => { try { f(); } catch (e) { /* */ } }); unsubs = []; ready = {}; clearTimeout(timer); };

  // ---- Envoi ----
  const schedule = () => { clearTimeout(timer); timer = setTimeout(() => push(false).catch(() => {}), 1200); };
  const markShared = () => { if (!fid()) return; const st = S.state; SPLIT.forEach((k) => (st[k] || []).forEach((x) => { if (x.shared !== true && Y.isShared(st, k, x, me())) x.shared = true; })); };
  let busy = null, again = false;   // un seul envoi à la fois
  const push = (all) => {
    if (!uid() || !db || (joining && !all)) return Promise.resolve();
    markShared();
    const writes = [], pending = {}; let n = 0; const tooBig = [];
    const p = parts();
    ['u', 'f'].forEach((kind) => {
      if (kind === 'f' && (!fid() || joining)) return;
      if (!all && !ready[kind]) return;
      Object.keys(p[kind]).forEach((k) => {
        const json = JSON.stringify(p[kind][k] === undefined ? null : p[kind][k]); const h = hash(json), key = kind + '/' + k;
        if (!all && h === lastSynced[key]) return;
        if (json.length > MAX_PART) { tooBig.push(k); return; }
        writes.push({ kind, k, key, h, ref: col(kind).doc(k), data: { json, at: Date.now(), by: device() }, base: THREEWAY.includes(k) ? Y.baseOf(k, p[kind][k]) : null }); pending[key] = h; n++;
      });
    });
    // En foyer, les anciennes fiches personnelles des parties entièrement partagées sont retirées.
    const drop = all && fid() ? SHARED_WHOLE.map((k) => col('u').doc(k)) : []; n += drop.length;
    if (tooBig.length) set({ message: `Partie trop grosse pour être synchronisée : ${tooBig.join(', ')}. Elle reste sur cet appareil.` });
    if (!n) return Promise.resolve();
    set({ state: navigator.onLine === false ? 'offline' : 'saving' });
    const done = (l) => { l.forEach((w) => { lastSynced[w.key] = w.h; if (w.base) base[w.key] = w.base; }); saveHashes(); };
    if (all) {
      const batch = db.batch(); writes.forEach((w) => batch.set(w.ref, w.data)); drop.forEach((r) => batch.delete(r));
      return batch.commit().then(() => { done(writes); set({ state: 'ok', lastAt: new Date().toISOString() }); }).catch((err) => { set({ state: 'error', message: Y.message(err) }); throw err; });
    }
    if (navigator.onLine === false) return Promise.resolve();   // partira au retour de la connexion
    if (busy) { again = true; return busy; }
    // Avant d'écrire, on vérifie que personne n'a modifié la même partie entre-temps ; sinon on fusionne d'abord, puis on renvoie.
    const safe = (w) => THREEWAY.includes(w.k) || !!MERGED[w.k]; const who = uid(), space = fid(); let late = [];
    writes.forEach((w) => { sending[w.key] = { h: w.h, base: w.base }; });
    busy = db.runTransaction((tx) => Promise.all(writes.map((w) => (safe(w) ? tx.get(w.ref) : Promise.resolve(null)))).then((got) => {
      late = []; writes.forEach((w, i) => { const g = got[i]; if (g && g.exists && typeof g.data().json === 'string' && ![lastSynced[w.key], w.h].includes(hash(g.data().json))) late.push({ w, doc: g }); else tx.set(w.ref, w.data); });
    })).then(() => {
      if (uid() !== who || fid() !== space) return;   // compte ou espace changé pendant l'envoi
      done(writes.filter((w) => !late.some((x) => x.w === w))); late.forEach((x) => { delete sending[x.w.key]; });
      ['u', 'f'].forEach((kind) => { const l = late.filter((x) => x.w.kind === kind).map((x) => x.doc); if (l.length) { applyDocs(kind, l, false); again = true; } });
      set({ state: 'ok', lastAt: new Date().toISOString() });
    }).finally(() => { busy = null; sending = {}; if (again) { again = false; schedule(); } });
    return busy
      .catch((err) => { set({ state: 'error', message: Y.message(err) }); throw err; });
  };
  Y.pushNow = () => push(false).catch(() => {});

  // ---- Espace famille ----
  const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const newCode = () => { const a = new Uint32Array(6); crypto.getRandomValues(a); let c = 'QG-'; a.forEach((x) => { c += CODE_CHARS[x % CODE_CHARS.length]; }); return c; };
  const mailKey = (e) => String(e || '').trim().toLowerCase().replace(/\./g, ',');
  Y.createFoyer = () => {
    const u = uid(); if (!u) return Promise.reject(new Error('Connecte-toi d’abord.'));
    const id = newCode(), role = 'moi';
    const doc = { owner: u, members: { [u]: true }, roles: { [u]: role }, emails: { [u]: String(Y.status.user.email || '').toLowerCase() }, invites: [], inviteRoles: {}, createdAt: Date.now() };
    return db.collection('foyers').doc(id).set(doc)
      .then(() => metaRef().set({ id, role }))
      .then(() => { ls.set(K.foyer + u, id); ls.set(K.role + u, role); S.pushSnapshot('Avant la création de l’espace famille'); return push(true); })
      .then(() => { listen(); return id; });
  };
  Y.invite = (email, personId) => {
    const e = String(email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return Promise.reject({ code: 'auth/invalid-email' });
    return db.collection('foyers').doc(fid()).update({ invites: firebase.firestore.FieldValue.arrayUnion(e), ['inviteRoles.' + mailKey(e)]: personId });
  };
  Y.revoke = (email) => {
    const e = String(email || '').trim().toLowerCase();
    return db.collection('foyers').doc(fid()).update({ invites: firebase.firestore.FieldValue.arrayRemove(e), ['inviteRoles.' + mailKey(e)]: firebase.firestore.FieldValue.delete() });
  };
  Y.removeMember = (memberUid) => db.collection('foyers').doc(fid()).update({
    ['members.' + memberUid]: firebase.firestore.FieldValue.delete(), ['roles.' + memberUid]: firebase.firestore.FieldValue.delete(), ['emails.' + memberUid]: firebase.firestore.FieldValue.delete() });
  // Rejoindre : la personne invitée repart d'un Mon QG vide + l'espace commun (copie de sécurité d'abord).
  Y.join = (code) => {
    const u = uid(), email = String(Y.status.user.email || '').toLowerCase(); const id = String(code || '').trim().toUpperCase();
    const ref = db.collection('foyers').doc(id);
    return ref.get().catch((err) => { throw err.code === 'permission-denied' ? { code: 'not-invited' } : err; }).then((d) => {
      if (!d.exists) throw { code: 'not-found' };
      const data = d.data();
      if (!(data.invites || []).includes(email)) throw { code: 'not-invited' };
      const role = (data.inviteRoles || {})[mailKey(email)] || 'conjoint';
      joining = true; stop();   // rien ne part ni n'arrive tant que l'espace commun n'est pas reçu en entier
      return ref.update({ ['members.' + u]: true, ['roles.' + u]: role, ['emails.' + u]: email }).then(() => role);
    }).then((role) => metaRef().set({ id, role }).then(() => role))
      .then((role) => {
        S.pushSnapshot('Avant de rejoindre l’espace famille');
        const keepTheme = S.state.settings.theme;
        S.state = S.migrate(S.emptyState()); S.state.settings.currentPerson = role; if (keepTheme) S.state.settings.theme = keepTheme;
        ls.set(K.foyer + u, id); ls.set(K.role + u, role); lastSynced = {};
        applying = true; S.save(); applying = false;
        return fetchAll();
      }).then(([, sf]) => {
        applyDocs('f', sf.docs, true);   // l'espace personnel du compte repart vide (ses éventuelles données d'exemple sont remplacées)
        S.state.settings.currentPerson = me(); S.save();
        ls.set(K.linked + u, '1');
        return push(true);
      }).then(() => { joining = false; listen(); S.listeners.forEach((fn) => fn()); QG.ui.toast('Tu as rejoint l’espace famille.', 'success'); })
      .catch((err) => { const was = joining; joining = false; if (was && ls.get(K.linked + u)) listen(); throw err; });
  };
  Y.personName = (id) => { const p = (S.state.settings.people || []).find((x) => x.id === id); return p ? p.name : id; };
  Y.inFoyer = () => !!fid();
  Y.isOwner = () => !!(Y.foyer && Y.foyer.owner === uid());
  Y.code = () => fid();
  Y.myRole = () => me();

  // ---- Compte ----
  Y.signUp = (email, pw, code) => { Y.pendingJoin = code || null; return auth.createUserWithEmailAndPassword(email.trim(), pw); };
  Y.signIn = (email, pw, code) => { Y.pendingJoin = code || null; return auth.signInWithEmailAndPassword(email.trim(), pw); };
  Y.reset = (email) => auth.sendPasswordResetEmail(email.trim());
  Y.signOut = () => { stop(); return auth.signOut(); };   // les données restent sur cet appareil

  QG.sync = Y;
})(window.QG);
