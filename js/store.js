/* Mon QG — stockage des données dans le navigateur (localStorage).
   Principes de sécurité :
   - les données ne sont jamais effacées par une mise à jour du code ;
   - avant toute opération risquée (restauration, import, suppression des exemples, migration),
     une copie de sécurité interne est créée (5 dernières conservées) ;
   - si les données ne peuvent pas être lues, rien n'est écrasé : l'application passe en lecture seule. */
(function (QG) {
  'use strict';
  const U = QG.U;
  const KEY = 'monqg:data';
  const SNAP_KEY = 'monqg:copies';
  const SCHEMA = 3;
  const MAX_SNAPSHOTS = 5;

  const S = { state: null, readOnly: false, loadError: null, listeners: [] };
  S.KEY = KEY;
  S.SCHEMA = SCHEMA;

  S.defaultSettings = () => ({
    theme: 'clair',
    motion: 'auto', titleFont: 'playfair', serviceColors: { remplissage: '#C9A0DC', pose: '#E0806B' },
    travaux: { enabled: false, interval: 1, days: [6], start: '09:00', end: '12:00', who: ['conjoint'], anchor: '2026-01-05', free: [] },
    horse: { price: 13, riders: ['moi', 'enfant1'], keywords: 'cheval, équitation, equitation, poney', paid: {} },
    currentPerson: 'moi',
    people: [
      { id: 'moi', name: 'Moi' },
      { id: 'conjoint', name: 'Conjoint' },
      { id: 'enfant1', name: 'Enfant 1', kid: true },
      { id: 'enfant2', name: 'Enfant 2', kid: true }
    ],
    domains: [
      { id: 'freya-salon', name: 'Freya Salon', color: '#89669E', pro: true },
      { id: 'freya-formation', name: 'Freya Formation', color: '#B07BAC', pro: true },
      { id: 'freya-reseaux', name: 'Freya Réseaux', color: '#C48A9B', pro: false },
      { id: 'maison', name: 'Maison et travaux', color: '#E3896B' },
      { id: 'famille', name: 'Famille', color: '#D9A5B3' },
      { id: 'cuisine', name: 'Cuisine', color: '#D8B27F' },
      { id: 'finances', name: 'Finances', color: '#8FA6C8' },
      { id: 'bienetre', name: 'Bien-être', color: '#C2A8D4' },
      { id: 'perso', name: 'Personnel', color: '#7E6A8C' }
    ],
    // Disponibilités par jour (0 = dimanche … 6 = samedi), par personne.
    availability: {
      moi: {
        0: { active: false, start: '10:00', end: '17:00' },
        1: { active: true, start: '09:00', end: '18:00' },
        2: { active: true, start: '09:00', end: '18:30' },
        3: { active: true, start: '09:00', end: '18:30' },
        4: { active: true, start: '09:00', end: '18:30' },
        5: { active: true, start: '09:00', end: '18:30' },
        6: { active: false, start: '09:30', end: '13:00' }
      },
      conjoint: {
        0: { active: false, start: '10:00', end: '17:00' },
        1: { active: true, start: '18:00', end: '20:30' },
        2: { active: true, start: '18:00', end: '20:30' },
        3: { active: true, start: '18:00', end: '20:30' },
        4: { active: true, start: '18:00', end: '20:30' },
        5: { active: true, start: '18:00', end: '20:30' },
        6: { active: true, start: '09:00', end: '12:30' }
      }
    },
    lunch: { active: true, start: '12:30', duration: 60 },
    // Mode de chaque semaine, par personne : « personId:lundi » → 'chargee' | 'vacances' (absent = semaine normale).
    weekModes: {},
    // Calendrier éditorial : rythme de publication (jour de la semaine → thème), validation à J-7, contrôle le jeudi.
    editorial: {
      ownerId: 'moi',
      // 2 publications par semaine (réglable) ; réglable dans Freya › Les réseaux › Rythme.
      rhythm: [
        { wd: 3, theme: 'Expertise ou formation' },
        { wd: 5, theme: 'Salon et clientèle locale' }
      ],
      validateDaysBefore: 7,
      checkWeekday: 4,
      avoidWeekdays: [1]      // jour(s) sans préparation éditoriale (réglable)
    },
    planner: {
      fillRatio: 70,        // % maximum des créneaux libres rempli par des tâches
      bufferMin: 10,        // marge avant/après chaque rendez-vous
      breakEvery: 90,       // pause après X minutes de travail continu
      breakMin: 15,         // durée de la pause
      defaultDuration: 30,  // place réservée pour une tâche sans taille
      sizeRapide: 15,       // une tâche « rapide » compte pour 15 min
      sizeMoyenne: 60,      // une tâche « moyenne » compte pour 1 h
      sizeGrosse: 120,      // une « grosse » tâche compte pour 2 h (à découper)
      maxTasks: 6,          // nombre maximum de tâches proposées par jour
      minSlot: 15           // créneau minimum utilisable
    }
  });

  S.emptyState = () => ({
    schemaVersion: SCHEMA,
    meta: { createdAt: new Date().toISOString(), lastSavedAt: null, lastExportAt: null, rev: 0 },
    settings: S.defaultSettings(),
    tasks: [],
    events: [],
    projects: [],
    plans: {},
    dayNotes: {},
    eventLog: {},
    posts: [],
    business: S.emptyBusiness(),
    wellbeing: S.emptyWellbeing(),
    kitchen: S.emptyKitchen(),
    finance: S.emptyFinance(),
    vision: S.emptyVision(),
    wishes: { items: [], cats: [], budget: '' },       // envies : mes listes privées (cadenas)
    famWishes: { items: [], cats: [], gone: {} },      // envies : listes communes à toute la famille
    drums: { price: 20, paid: {}, made: false, at: 0 },   // batterie (commun), voir js/drums.js
    insta: { items: [], seen: {} },   // posts Instagram enregistrés, à trier (privé), voir js/insta.js
    workHours: {},         // horaires de travail partagés (plages sans détail), voir js/work-hours.js
    weekNotes: {}          // { lundi: { priorities: [{ id, text, done }], note } } (planner)
  });
  // Cuisine : recettes, menus { 'AAAA-MM-JJ': { dejeuner, diner } }, courses par semaine { lundi: { removed, checked, extra } }.
  // Une tâche peut être faite à plusieurs : ownerId (responsable) + withIds (« avec »). Elle apparaît chez chacun.
  S.isFor = (t, who) => !!t && (t.ownerId === who || (Array.isArray(t.withIds) && t.withIds.includes(who)));
  S.peopleOf = (t) => [t.ownerId].concat((t.withIds || []).filter((x) => x !== t.ownerId));
  // Vision : phrases du jour (les tiennes + celles fournies, masquables) et vision board (images dans IndexedDB).
  S.emptyVision = () => ({ enabled: true, themes: ['argent', 'bonheur', 'serenite', 'reussite'], custom: [], hidden: [], favorites: [], board: [] });
  S.emptyKitchen = () => ({ recipes: [], menus: {}, shopping: {}, prefs: { exclusions: [], defaultServings: 4, notes: '', cook: 'conjoint', cookV: 2, cookTasks: true } });
  // Finances (privé) : liens vers les deux Google Sheets. « family » = anciens montants saisis, plus affichés mais conservés.
  S.emptyFinance = () => ({ sheetUrl: '', sheetUrlPro: '', family: { available: null, savings: null, groceriesBudget: null, groceriesSpent: null, bills: [], updatedAt: null } });

  // Bien-être : humeur du jour (1 à 5) et cycle menstruel, rangés par personne.
  S.emptyWellbeing = () => ({
    moods: {},             // { personne: { 'AAAA-MM-JJ': { score: 1..5, note, demo } } }
    moodSkips: {},         // { personne: { 'AAAA-MM-JJ': true } } — « passer » sans culpabilité
    periods: {},           // { personne: [ { id, start, end, note, demo } ] }
    cycleEnabled: { moi: true },
    showCycleOnHome: true,
    askMoodOnHome: true,
    weights: {},           // { personne: { 'AAAA-MM-JJ': { kg, demo } } }
    weightGoal: {},        // { personne: kg }
    food: {},              // { personne: { 'AAAA-MM-JJ': { meals: { petitdej, dejeuner, diner, encas }, drinks: { eau, cafe, the, tisane }, other } } }
    showWeightOnHome: true
  });
  // Pilotage du salon : objectif, taux de provision, encaissements hors rendez-vous (ventes, cartes cadeaux…).
  S.emptyBusiness = () => ({
    revenueTarget: {},     // { domaine: montant mensuel visé }
    socialRate: {},        // { domaine: % à mettre de côté pour les cotisations }
    extra: {}              // { domaine: { 'AAAA-MM': [ { id, label, amount, date } ] } }
  });

  // ---- Normalisation : complète les champs manquants sans jamais supprimer d'information ----
  S.normTask = (t) => Object.assign({
    id: U.uid('t'), title: 'Sans titre', description: '', domainId: null, projectId: null,
    ownerId: 'moi', withIds: [], priority: 'normale', dueDate: null, size: null, durationMin: null, plannedDate: null,
    status: 'a_faire', subtasks: [], recurrence: null, dependsOn: [], energy: null,
    inbox: false, starDate: null, postponeCount: 0, demo: false,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), doneAt: null
  }, t);
  S.normEvent = (e) => Object.assign({
    id: U.uid('e'), title: 'Rendez-vous', date: U.today(), start: '09:00', end: '10:00', allDay: false,
    location: '', notes: '', domainId: null, who: ['moi'], recurrence: null, exceptions: [], demo: false
  }, e);
  // Publication du calendrier éditorial. « validated » n'est JAMAIS mis à vrai automatiquement (ni par import).
  S.POST_FORMATS = [
    { value: 'reel', label: 'Reel' }, { value: 'face_camera', label: 'Face caméra' }, { value: 'demonstration', label: 'Démonstration' },
    { value: 'humour', label: 'Humour' }, { value: 'realisation', label: 'Réalisation cliente' }, { value: 'carrousel', label: 'Carrousel' }
  ];
  S.POST_STEPS = [
    { value: 'idee', label: 'Idée' }, { value: 'script', label: 'Script écrit' }, { value: 'tourne', label: 'Tourné' },
    { value: 'monte', label: 'Monté' }, { value: 'pret', label: 'Prêt' }, { value: 'programme', label: 'Programmé' }
  ];
  S.normPost = (p) => Object.assign({
    id: U.uid('po'), date: null, format: null, subject: '', script: '', shots: [], equipment: '', caption: '', cover: '',
    editing: [], notes: '', prep: 'idee', validated: false, validatedAt: null, shootDate: null, posted: false, postedAt: null, archived: false, demo: false,
    theme: '',            // thème du rythme, utile pour une idée sans date (banque d'idées)
    winner: false, winnerAt: null,   // « Ça a bien marché » (coché après publication)
    variantOf: null,      // publication gagnante dont celle-ci est une variante
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  }, p);
  S.post = (id) => S.state.posts.find((p) => p.id === id);
  S.postTasks = (postId) => S.state.tasks.filter((t) => t.postId === postId);
  // Crée ou met à jour les tâches de préparation d'une publication (sans toucher à celles déjà terminées).
  S.syncPostTasks = (post) => {
    if (!post.date && !post.shootDate) return;   // une idée sans date ni jour de tournage n'a pas encore de tâches
    const today = U.today(); const ed = S.state.settings.editorial;
    QG.editorial.prepPlan(S.state, post, today).forEach((x) => {
      const t = S.postTasks(post.id).find((y) => y.postKind === x.kind);
      const subs = (list) => x.subtasks.map((title) => (list || []).find((s) => s.title === title) || { id: U.uid('s'), title, done: false });
      if (t) {
        if (t.status === 'terminee') return;
        Object.assign(t, { title: x.title, dueDate: x.dueDate, subtasks: subs(t.subtasks), updatedAt: new Date().toISOString() });
        if (x.fixed || !t.plannedDate || (x.dueDate && t.plannedDate > x.dueDate)) t.plannedDate = x.plannedDate;
      } else {
        S.state.tasks.unshift(S.normTask({ title: x.title, domainId: 'freya-reseaux', ownerId: ed.ownerId || 'moi', size: x.size,
          plannedDate: x.plannedDate, dueDate: x.dueDate, subtasks: subs([]), postId: post.id, postKind: x.kind,
          avoidWeekdays: (ed.avoidWeekdays || []).slice(), demo: !!post.demo }));
      }
    });
  };
  S.deletePost = (id) => {
    S.state.tasks = S.state.tasks.filter((t) => !(t.postId === id && t.status !== 'terminee'));
    S.state.posts = S.state.posts.filter((p) => p.id !== id);
  };
  S.normProject = (p) => Object.assign({
    id: U.uid('p'), name: 'Nouveau projet', domainId: null, objective: '', description: '', dueDate: null,
    steps: [], progressMode: 'auto', progress: 0, nextAction: '', showOnHome: true, status: 'actif', demo: false,
    createdAt: new Date().toISOString()
  }, p);

  // Identifiants des personnes : anciennes versions = prénoms ; désormais neutres (moi, conjoint, enfant1, enfant2).
  // On repère les personnes par leur rôle (1re adulte = moi, 2e adulte = conjoint, enfants dans l'ordre) et on remplace
  // partout l'ancien identifiant, sans jamais toucher aux prénoms affichés.
  S.remapPeopleIds = (st) => {
    const people = (st && st.settings && st.settings.people) || [];
    const NEW = ['moi', 'conjoint', 'enfant1', 'enfant2'];
    if (!people.length || people.some((p) => NEW.includes(p.id))) return st;
    const adults = people.filter((p) => !p.kid), kids = people.filter((p) => p.kid);
    const map = {};
    if (adults[0]) map[adults[0].id] = 'moi';
    if (adults[1]) map[adults[1].id] = 'conjoint';
    if (kids[0]) map[kids[0].id] = 'enfant1';
    if (kids[1]) map[kids[1].id] = 'enfant2';
    const olds = Object.keys(map).filter((k) => k && k !== map[k] && !/^[a-z]_|^p_|^u_/.test(k) && k.length < 20);
    if (!olds.length) return st;
    const out = S.remapIds(st, Object.fromEntries(olds.map((o) => [o, map[o]])));
    // La correspondance reste dans les données (pas dans le code) : un autre appareil peut ainsi convertir ce qu'il reçoit.
    const idMap = Object.assign({}, (out.settings && out.settings.idMap) || {}); olds.forEach((o) => { idMap[o] = map[o]; });
    out.settings.idMap = idMap; S.remapped = true;
    return out;
  };
  S.applyIdMap = (json, idMap) => (idMap && Object.keys(idMap).some((o) => o !== idMap[o]) ? JSON.stringify(S.remapIds(JSON.parse(json), idMap)) : json);
  // Remplace des identifiants de personnes partout (valeurs, clés, clés composées « personne:… » et « …|personne »).
  // Si les deux identifiants ont des données, elles sont réunies ; en cas de conflit, celles du bon identifiant restent.
  S.remapIds = (v, map) => {
    const id = (x) => (Object.prototype.hasOwnProperty.call(map, x) ? map[x] : x);
    const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
    const join = (a, b) => { Object.keys(b).forEach((k) => { if (!(k in a)) a[k] = b[k]; else if (isObj(a[k]) && isObj(b[k])) join(a[k], b[k]); }); return a; };
    // Ce que tu écris (prénoms, titres, notes…) n'est jamais un identifiant, même s'il s'écrit pareil.
    const WRITTEN = ['name', 'title', 'text', 'note', 'notes', 'description', 'label', 'client', 'location', 'subject', 'free'];
    const walk = (x, key) => {
      if (typeof x === 'string') return WRITTEN.includes(key) ? x : id(x);
      if (Array.isArray(x)) { const out = x.map((y) => walk(y)); return x.some((y) => typeof y === 'string' && id(y) !== y) ? out.filter((y, i) => out.indexOf(y) === i) : out; }
      if (!isObj(x)) return x;
      const out = {}; const late = [];
      Object.keys(x).forEach((k) => {
        if (k === 'idMap') { out[k] = x[k]; return; }
        const nk = id(k) !== k ? id(k) : k.includes(':') ? k.split(':').map((p, i) => (i ? p : id(p))).join(':') : k.includes('|') ? k.split('|').map((p, i) => (i ? id(p) : p)).join('|') : k;
        if (nk === k) out[k] = walk(x[k], k); else late.push([nk, walk(x[k], k)]);
      });
      late.forEach(([k, val]) => { if (!(k in out)) out[k] = val; else if (isObj(out[k]) && isObj(val)) join(out[k], val); });
      return out;
    };
    return walk(v);
  };
  // Personnes en double : une ancienne version de l'appli, restée ouverte sur un appareil, rajoutait les enfants sous leurs
  // anciens identifiants. On garde une seule fiche par personne et on lui rattache tout ce qui pointait vers ses doublons.
  const PLACEHOLDER = { moi: 'Moi', conjoint: 'Conjoint', enfant1: 'Enfant 1', enfant2: 'Enfant 2' };
  S.MAIN_PEOPLE = Object.keys(PLACEHOLDER);
  S.fixPeople = (st) => {
    const people = (st && st.settings && st.settings.people) || [];
    if (!people.some((p) => S.MAIN_PEOPLE.includes(p.id))) return st;
    const main = new Map(), extra = [];
    people.forEach((p) => {
      if (!S.MAIN_PEOPLE.includes(p.id)) { extra.push(p); return; }
      const m = main.get(p.id);
      if (!m) main.set(p.id, Object.assign({}, p)); else if (m.name === PLACEHOLDER[p.id] && p.name !== m.name) m.name = p.name;
    });
    if (extra.length) S.MAIN_PEOPLE.forEach((k) => { if (!main.has(k) && extra.some((p) => !!p.kid === /^enfant/.test(k))) main.set(k, Object.assign({ id: k, name: PLACEHOLDER[k] }, /^enfant/.test(k) ? { kid: true } : {})); });
    const known = st.settings.idMap || {}; const map = {}; const claimed = new Set();
    const attach = (p, t) => { map[p.id] = t.id; claimed.add(t.id); if (t.name === PLACEHOLDER[t.id]) t.name = p.name; };
    let left = extra.filter((p) => { const t = main.get(known[p.id]); if (t) attach(p, t); return !t; });
    left = left.filter((p) => { const t = Array.from(main.values()).find((m) => !!m.kid === !!p.kid && U.norm(m.name) === U.norm(p.name)); if (t) attach(p, t); return !t; });
    left = left.filter((p) => { const t = Array.from(main.values()).find((m) => !!m.kid === !!p.kid && m.name === PLACEHOLDER[m.id] && !claimed.has(m.id)); if (t) attach(p, t); return !t; });
    if (!Object.keys(map).length && left.length + people.filter((p) => S.MAIN_PEOPLE.includes(p.id)).length - main.size === left.length) return st;   // aucun doublon
    const keep = Array.from(main.values()).concat(left);
    let out = Object.assign({}, st, { settings: Object.assign({}, st.settings, { people: [] }) });
    if (Object.keys(map).length) { out = S.remapIds(out, map); out.settings.idMap = Object.assign({}, known, map); }
    out.settings.people = keep; S.peopleFixed = true;
    return out;
  };
  // Prénom remplacé par l'identifiant (« moi ») jusqu'à la v3.22.1 : on le retrouve dans l'ancien identifiant ou les copies de sécurité.
  S.brokenName = (p) => S.MAIN_PEOPLE.includes(p.id) && [p.id, PLACEHOLDER[p.id].toLowerCase()].includes(String(p.name || '').trim().toLowerCase());
  S.restoreNames = (st, snaps) => {
    const people = ((st || {}).settings || {}).people || []; let n = 0;
    people.filter(S.brokenName).forEach((p) => {
      let name = null;
      (snaps || []).some((sn) => { try {
        const l = JSON.parse(sn.data).settings.people; const hasMain = l.some((x) => S.MAIN_PEOPLE.includes(x.id)); const same = l.filter((x) => !!x.kid === !!p.kid);
        const q = hasMain ? l.find((x) => x.id === p.id) : same[['moi', 'enfant1'].includes(p.id) ? 0 : 1];
        if (q && q.name && !S.brokenName(Object.assign({}, q, { id: p.id }))) name = q.name;
      } catch (e) { /* copie illisible : suivante */ } return !!name; });
      const map = st.settings.idMap || {};
      if (!name) name = Object.keys(map).find((o) => map[o] === p.id && /^[a-zà-ÿ-]{2,}$/i.test(o) && !S.brokenName({ id: p.id, name: o })) || null;
      if (name) { p.name = U.cap(name); n++; }
    });
    return n;
  };
  // Retire à la main une fiche en trop, en rattachant ses tâches et rendez-vous à la bonne personne.
  S.mergePerson = (fromId, toId) => {
    if (S.MAIN_PEOPLE.includes(fromId) || !S.person(toId) || fromId === toId) return false;
    S.pushSnapshot('Avant de retirer une personne en double');
    const people = S.state.settings.people.filter((p) => p.id !== fromId); const idMap = Object.assign({}, S.state.settings.idMap, { [fromId]: toId });
    S.state.settings.people = [];
    S.state = S.remapIds(S.state, { [fromId]: toId });
    S.state.settings.people = people; S.state.settings.idMap = idMap;
    S.commit(); return true;
  };
  S.migrate = (st) => {
    st = S.fixPeople(S.remapPeopleIds(st));
    const base = S.emptyState();
    const out = Object.assign({}, base, st);
    out.meta = Object.assign({}, base.meta, st.meta || {});
    // Réglages : on fusionne en profondeur pour ajouter les nouveaux réglages sans perdre les anciens.
    const ds = S.defaultSettings();
    const s = st.settings || {};
    out.settings = Object.assign({}, ds, s);
    out.settings.planner = Object.assign({}, ds.planner, s.planner || {});
    out.settings.lunch = Object.assign({}, ds.lunch, s.lunch || {});
    out.settings.availability = Object.assign({}, ds.availability, s.availability || {});
    out.settings.travaux = Object.assign({}, ds.travaux, s.travaux || {});
    out.vision = Object.assign(S.emptyVision(), st.vision || {});
    out.weekNotes = st.weekNotes || {};
    // Palette chaude : l'ancien vert par défaut de Maison devient corail (seulement s'il n'a pas été changé).
    ((out.settings || {}).domains || []).forEach((d) => { if (d.id === 'maison' && d.color === '#9AAE97') d.color = '#E3896B'; });
    // Plus aucun vert  : toute couleur verte enregistrée devient rose framboise.
    const isGreen = (c) => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return false; const v = parseInt(m[1], 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 25) return false; let h; if (mx === g) h = 60 * ((b - r) / (mx - mn)) + 120; else if (mx === r) h = (60 * ((g - b) / (mx - mn)) + 360) % 360; else h = 60 * ((r - g) / (mx - mn)) + 240; return h >= 70 && h <= 170; };
    ((out.settings || {}).domains || []).forEach((d) => { if (isGreen(d.color)) d.color = '#B5487A'; });
    (out.events || []).forEach((e) => { if (isGreen(e.color)) e.color = '#B5487A'; });
    out.kitchen = Object.assign(S.emptyKitchen(), st.kitchen || {}); out.kitchen.prefs = Object.assign(S.emptyKitchen().prefs, (st.kitchen || {}).prefs || {});
    // v3.23 : c'est le conjoint qui cuisine, sauf précision. Les repas à venir suivent ce réglage ; les choix faits ensuite sont gardés.
    if (st.kitchen && (!st.kitchen.prefs || st.kitchen.prefs.cookV !== 2)) {
      const pf = out.kitchen.prefs; pf.cook = 'conjoint'; pf.cookV = 2;
      Object.keys(out.kitchen.menus || {}).filter((d) => d >= U.today()).forEach((d) => Object.values(out.kitchen.menus[d]).forEach((m) => { if (m && m.cook === 'moi') delete m.cook; }));
    }
    out.finance = Object.assign(S.emptyFinance(), st.finance || {}); out.finance.family = Object.assign(S.emptyFinance().family, (st.finance || {}).family || {});
    out.settings.horse = Object.assign({}, ds.horse, s.horse || {}); out.settings.horse.paid = Object.assign({}, (s.horse || {}).paid);
    out.tasks = (st.tasks || []).map(S.normTask);
    // Version 2 : les durées en minutes deviennent des tailles « au feeling ».
    // L'ancienne valeur est conservée dans legacyDurationMin (rien n'est perdu).
    if ((st.schemaVersion || 1) < 2) {
      out.tasks.forEach((t) => {
        if (t.durationMin && !t.size) { t.size = S.sizeFromMinutes(t.durationMin); t.legacyDurationMin = t.durationMin; t.durationMin = null; }
      });
    }
    // v3 : les étapes d'un objectif deviennent de vraies tâches liées à l'objectif (une seule notion au lieu de trois).
    out.projects = (st.projects || []).map(S.normProject);
    // Phase 2c : les objectifs du domaine Maison deviennent des chantiers (pièce, budget et matériel vides au départ).
    out.projects.forEach((p) => { if (p.domainId === 'maison' && p.chantier === undefined) p.chantier = { room: '', budgetEst: null, otherSpent: 0, materials: [], notes: '' }; });
    S.stepsToTasks(out);
    out.events = (st.events || []).map(S.normEvent);
    out.plans = st.plans || {};
    out.dayNotes = st.dayNotes || {};
    out.eventLog = st.eventLog || {};
    out.posts = (st.posts || []).map(S.normPost);
    out.settings.editorial = Object.assign({}, ds.editorial, s.editorial || {});
    // v1.6.2 : l'ancien rythme par défaut (lundi / mercredi / vendredi-samedi) passe à 2 posts (mercredi, vendredi).
    // Un rythme personnalisé n'est pas touché.
    const oldDefault = JSON.stringify([{ wd: 1, theme: 'Humour ou personnalité' }, { wd: 3, theme: 'Expertise ou formation' }, { wd: 5, alt: 6, theme: 'Salon et clientèle locale' }]);
    if (JSON.stringify(out.settings.editorial.rhythm) === oldDefault) out.settings.editorial.rhythm = ds.editorial.rhythm.map((r) => Object.assign({}, r));
    // Domaine « Freya Réseaux » (v1.6) ajouté s'il manque, juste après Freya Formation.
    if (!out.settings.domains.some((d) => d.id === 'freya-reseaux')) {
      const i = out.settings.domains.findIndex((d) => d.id === 'freya-formation');
      out.settings.domains.splice(i > -1 ? i + 1 : out.settings.domains.length, 0, Object.assign({}, ds.domains.find((d) => d.id === 'freya-reseaux')));
    }
    // Correctif v1.5 : l'ancienne devinette du prénom pouvait écrire « vous » (de « rendez-vous ») comme cliente.
    Object.values(out.eventLog).forEach((x) => { if (x && /^(vous|rendez)$/i.test(String(x.client || '').trim()) && QG.business) x.client = QG.business.guessClient(x.title); });
    out.business = Object.assign(S.emptyBusiness(), st.business || {});
    // Domaine « professionnel » : réglable dans Réglages (avant : déduit du nom Freya).
    out.settings.domains = (out.settings.domains || []).map((d) => (d.pro === undefined ? Object.assign({}, d, { pro: /^freya/.test(d.id) }) : d));
    out.wellbeing = Object.assign(S.emptyWellbeing(), st.wellbeing || {});
    // Enfants (pour les routines et les tâches) : ajoutés s'ils manquent, sans toucher aux personnes existantes.
    out.settings.people = (out.settings.people || []).slice();
    ds.people.filter((p) => p.kid).forEach((k) => { if (!out.settings.people.some((p) => p.id === k.id)) out.settings.people.push(Object.assign({}, k)); });
    if (QG.wishes) QG.wishes.migrate(out);
    out.schemaVersion = SCHEMA;
    return out;
  };

  // ---- Lecture / écriture ----
  S.load = () => {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {
      S.loadError = "Le navigateur refuse l'accès au stockage local (navigation privée ?). Les données ne seront pas conservées.";
      S.state = QG.demo.build(); S.readOnly = true; return S.state;
    }
    if (!raw) {
      S.state = QG.demo.build();
      S.state.meta.firstRun = true;
      if (QG.kitchen) QG.kitchen.syncTasks(S.state);
      S.save();
      return S.state;
    }
    let parsed;
    try { parsed = JSON.parse(raw); } catch (e) {
      try { localStorage.setItem('monqg:illisible:' + Date.now(), raw); } catch (err) { /* plein : la clé principale reste intacte */ }
      S.loadError = "Les données enregistrées n'ont pas pu être lues. Elles n'ont PAS été effacées. Va dans Réglages > Données pour télécharger la copie brute ou restaurer une sauvegarde.";
      S.readOnly = true;
      S.state = S.emptyState();
      return S.state;
    }
    if ((parsed.schemaVersion || 0) !== SCHEMA) {
      S.pushSnapshot('Avant mise à jour du format des données', raw);
    }
    S.state = S.migrate(parsed);
    if (S.restoreNames(S.state, S.snapshots())) S.save();
    if (S.remapped) { S.pushSnapshot('Avant conversion des identifiants de personnes', raw); S.save(); }
    else if (S.peopleFixed) { S.pushSnapshot('Avant suppression des personnes en double', raw); S.save(); }
    if (QG.kitchen && QG.kitchen.syncTasks(S.state)) S.save();   // repas du menu → tâches de cuisine à jour dès l'ouverture
    return S.state;
  };

  S.save = () => {
    if (S.readOnly) return false;
    const st = S.state;
    st.meta.lastSavedAt = new Date().toISOString();
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
      return true;
    } catch (e) {
      QG.ui && QG.ui.toast("Impossible d'enregistrer : l'espace de stockage est plein. Exporte tes données puis supprime d'anciennes copies de sécurité.", 'error');
      return false;
    }
  };

  // Toute modification passe par commit() : enregistre puis rafraîchit l'affichage.
  S.commit = (opts = {}) => {
    if (QG.kitchen && S.state.kitchen && !S.readOnly && QG.kitchen.autoLeftovers) QG.kitchen.autoLeftovers(S.state.kitchen);
    if (QG.kitchen && S.state.kitchen && S.state.tasks && !S.readOnly) QG.kitchen.syncTasks(S.state);
    S.state.meta.rev = (S.state.meta.rev || 0) + 1;
    S.save();
    if (!opts.silent) S.listeners.forEach((fn) => fn());
  };
  S.onChange = (fn) => S.listeners.push(fn);

  // ---- Copies de sécurité internes ----
  S.snapshots = () => { try { return JSON.parse(localStorage.getItem(SNAP_KEY) || '[]'); } catch (e) { return []; } };
  S.pushSnapshot = (label, rawData) => {
    const list = S.snapshots();
    list.unshift({ at: new Date().toISOString(), label, data: rawData || JSON.stringify(S.state) });
    while (list.length > MAX_SNAPSHOTS) list.pop();
    for (;;) {
      try { localStorage.setItem(SNAP_KEY, JSON.stringify(list)); return true; } catch (e) {
        if (list.length <= 1) return false;
        list.pop();
      }
    }
  };
  S.restoreSnapshot = (index) => {
    const snap = S.snapshots()[index];
    if (!snap) return false;
    S.pushSnapshot('Avant retour à une copie de sécurité');
    S.state = S.migrate(JSON.parse(snap.data));
    S.readOnly = false; S.loadError = null;
    S.commit();
    return true;
  };

  // ---- Tailles des tâches ----
  S.SIZES = [
    { value: 'rapide', label: 'Rapide', hint: 'quelques minutes' },
    { value: 'moyenne', label: 'Moyenne', hint: 'environ une heure' },
    { value: 'grosse', label: 'Grosse', hint: 'une demi-journée : à découper' }
  ];
  S.sizeLabel = (v) => (S.SIZES.find((x) => x.value === v) || {}).label || '';
  S.sizeFromMinutes = (m) => (m <= 20 ? 'rapide' : m <= 75 ? 'moyenne' : 'grosse');
  // Place (approximative) qu'une tâche occupe dans la journée.
  S.taskMinutes = (t, cfg) => {
    cfg = cfg || S.state.settings.planner;
    if (t.durationMin) return t.durationMin;
    if (t.size === 'rapide') return cfg.sizeRapide;
    if (t.size === 'moyenne') return cfg.sizeMoyenne;
    if (t.size === 'grosse') return cfg.sizeGrosse;
    return cfg.defaultDuration;
  };

  // ---- Accès pratiques ----
  S.task = (id) => S.state.tasks.find((t) => t.id === id);
  S.project = (id) => S.state.projects.find((p) => p.id === id);
  S.event = (id) => S.state.events.find((e) => e.id === id);
  S.domain = (id) => S.state.settings.domains.find((d) => d.id === id);
  S.person = (id) => S.state.settings.people.find((p) => p.id === id);
  S.personName = (id) => (S.person(id) || { name: id || '—' }).name;

  S.isBlocked = (t) => (t.dependsOn || []).some((id) => { const d = S.task(id); return d && d.status !== 'terminee'; });
  S.blockers = (t) => (t.dependsOn || []).map(S.task).filter((d) => d && d.status !== 'terminee');

  // ---- Opérations sur les tâches ----
  S.addTask = (data) => {
    const t = S.normTask(Object.assign({}, data, { id: U.uid('t'), createdAt: data.createdAt || new Date().toISOString() }));
    if (!t.title || !t.title.trim()) return null;
    t.title = t.title.trim();
    S.state.tasks.unshift(t);
    S.commit();
    return t;
  };
  S.updateTask = (id, patch) => {
    const t = S.task(id); if (!t) return;
    Object.assign(t, patch, { updatedAt: new Date().toISOString() });
    S.commit();
  };
  S.deleteTask = (id) => {
    S.state.tasks = S.state.tasks.filter((t) => t.id !== id);
    S.state.tasks.forEach((t) => { if (t.dependsOn) t.dependsOn = t.dependsOn.filter((d) => d !== id); });
    Object.values(S.state.plans).forEach((p) => { p.items = (p.items || []).filter((i) => i.taskId !== id); });
    S.commit();
  };
  // Termine une tâche. Si elle est récurrente, la prochaine occurrence est créée automatiquement.
  S.completeTask = (id) => {
    const t = S.task(id); if (!t) return null;
    t.status = 'terminee'; t.doneAt = new Date().toISOString(); t.updatedAt = t.doneAt;
    let next = null;
    if (t.recurrence && t.recurrence.freq) {
      const today = U.today();
      const base = t.plannedDate || t.dueDate || today;
      const anchor = t.recurrence.anchor || base;
      const after = base > today ? base : today;
      const nd = QG.recur.next(t.recurrence, anchor, after);
      if (nd) {
        next = S.normTask(U.clone(t));
        next.id = U.uid('t');
        next.status = 'a_faire'; next.doneAt = null; next.starDate = null; next.postponeCount = 0;
        next.createdAt = new Date().toISOString();
        next.recurrence = Object.assign({}, t.recurrence, { anchor });
        next.seriesId = t.seriesId || t.id;
        next.subtasks = (t.subtasks || []).map((s) => Object.assign({}, s, { done: false }));
        if (t.dueDate) next.dueDate = U.addDays(nd, U.diffDays(base, t.dueDate));
        // Routine en alternance (ex. un enfant puis l’autre) : la personne suivante prend le relais.
        if (Array.isArray(t.rotation) && t.rotation.length > 1) {
          const i = t.rotation.indexOf(t.ownerId);
          next.ownerId = t.rotation[(i + 1) % t.rotation.length];
        }
        next.plannedDate = nd;
        S.state.tasks.unshift(next);
      }
    }
    S.commit();
    return next;
  };
  S.reopenTask = (id) => { S.updateTask(id, { status: 'a_faire', doneAt: null }); };
  S.postponeTask = (id, newDate) => {
    const t = S.task(id); if (!t) return;
    t.plannedDate = newDate || null;
    t.postponeCount = (t.postponeCount || 0) + 1;
    if (t.starDate && t.starDate !== newDate) t.starDate = null;
    t.updatedAt = new Date().toISOString();
    // On retire la tâche du programme du jour où elle était.
    Object.values(S.state.plans).forEach((p) => { p.items = (p.items || []).filter((i) => i.taskId !== id); });
    S.commit();
  };

  // Empêche les dépendances circulaires (A attend B qui attend A).
  S.wouldCycle = (taskId, depId) => {
    const seen = new Set();
    const stack = [depId];
    while (stack.length) {
      const cur = stack.pop();
      if (cur === taskId) return true;
      if (seen.has(cur)) continue;
      seen.add(cur);
      const t = S.task(cur);
      if (t) stack.push(...(t.dependsOn || []));
    }
    return false;
  };

  // Étapes d'un objectif = ses tâches. Ordre : d'abord celles qui ont une date, puis dans l'ordre de création.
  S.projectSteps = (p, state) => (state || S.state).tasks.filter((t) => t.projectId === p.id)
    .sort((a, b) => ([a.plannedDate, a.dueDate].filter(Boolean).sort()[0] || '9999').localeCompare([b.plannedDate, b.dueDate].filter(Boolean).sort()[0] || '9999') || (a.createdAt || '').localeCompare(b.createdAt || ''));
  // Un chantier (Maison › Chantiers) est rangé avec les objectifs dans les données, mais ne s'affiche pas avec eux.
  S.goals = (state) => (state || S.state).projects.filter((p) => !p.chantier);
  S.isWorksTask = (t, state) => !!t.works || /^Acheter pour les travaux/.test(t.title || '') || (!!t.projectId && (state || S.state).projects.some((p) => p.id === t.projectId && p.chantier));
  S.nextStep = (p) => S.projectSteps(p).find((t) => t.status !== 'terminee' && !S.isBlocked(t)) || S.projectSteps(p).find((t) => t.status !== 'terminee') || null;
  S.projectProgress = (p) => {
    const tasks = S.projectSteps(p);
    if (!tasks.length) return 0;
    return Math.round((tasks.filter((t) => t.status === 'terminee').length / tasks.length) * 100);
  };
  // Convertit les anciennes étapes (et la « prochaine action ») en tâches. Sans doublon, idempotent.
  S.stepsToTasks = (state) => {
    const base = Date.now() - 100000;
    let n = 0;
    state.projects.forEach((p) => {
      const has = new Set(state.tasks.filter((t) => t.projectId === p.id).map((t) => U.norm(t.title)));
      const add = (title, done) => {
        if (!title || has.has(U.norm(title))) return;
        has.add(U.norm(title));
        const at = new Date(base + (n++) * 1000).toISOString();
        state.tasks.push(S.normTask({ title, projectId: p.id, domainId: p.domainId, ownerId: (state.settings && state.settings.currentPerson) || 'moi',
          status: done ? 'terminee' : 'a_faire', doneAt: done ? at : null, demo: !!p.demo, createdAt: at, updatedAt: at }));
      };
      (p.steps || []).forEach((s) => add(s.title, s.done));
      if (p.nextAction) add(p.nextAction, false);
      if ((p.steps || []).length) p.legacySteps = p.steps;
      p.steps = []; p.nextAction = '';
    });
  };

  // ---- Données fictives ----
  S.demoCount = () => {
    const wb = S.state.wellbeing || {};
    const moods = Object.values(wb.moods || {}).reduce((n, m) => n + Object.values(m).filter((x) => x.demo).length, 0);
    const periods = Object.values(wb.periods || {}).reduce((n, l) => n + l.filter((x) => x.demo).length, 0);
    const weights = Object.values(wb.weights || {}).reduce((n, m) => n + Object.values(m).filter((x) => x.demo).length, 0);
    const logs = Object.values(S.state.eventLog || {}).filter((x) => x.demo).length;
    const recipes = ((S.state.kitchen || {}).recipes || []).filter((r) => r.demo).length;
    return ['tasks', 'events', 'projects', 'posts'].reduce((n, k) => n + (S.state[k] || []).filter((x) => x.demo).length, 0) + moods + periods + weights + logs + recipes;
  };
  // ---- Rendez-vous réalisés (une entrée par rendez-vous et par date, pour les répétitions) ----
  // On garde une copie du titre et du domaine : le tarif encaissé reste connu même si le rendez-vous est supprimé ensuite.
  S.PAYMENTS = [
    { value: '', label: '—' }, { value: 'cb', label: 'Carte bancaire' }, { value: 'especes', label: 'Espèces' },
    { value: 'virement', label: 'Virement' }, { value: 'cheque', label: 'Chèque' }, { value: 'autre', label: 'Autre' }, { value: 'non_regle', label: 'Pas encore réglé' },
    { value: 'mixte', label: 'Plusieurs modes' }
  ];
  // Modes proposés à la saisie : CB et espèces seulement (les anciens libellés restent lisibles).
  S.PAY_MODES = S.PAYMENTS.filter((p) => p.value === 'cb' || p.value === 'especes');
  // Domaine pro par défaut pour la case « Pro » d'un rendez-vous : le salon (le premier domaine pro).
  S.defaultProDomain = () => { const ds = S.state.settings.domains.filter((d) => d.pro); return (ds.find((d) => d.id === 'freya-salon') || ds[0] || {}).id || null; };
  S.paymentLabel = (v) => (S.PAYMENTS.find((p) => p.value === v) || {}).label || '';
  S.eventKey = (id, date) => id + '|' + date;
  S.eventDone = (id, date) => S.state.eventLog[S.eventKey(id, date)] || null;
  S.setEventDone = (ev, date, data) => {
    S.state.eventLog[S.eventKey(ev.id, date)] = Object.assign({ title: ev.title, domainId: ev.domainId, date, at: new Date().toISOString(), demo: !!ev.demo }, data);
  };
  S.clearEventDone = (id, date) => { delete S.state.eventLog[S.eventKey(id, date)]; };
  S.isPaidDomain = (domainId) => !!(S.domain(domainId) || {}).pro;

  S.removeDemo = () => {
    S.pushSnapshot('Avant suppression des données fictives');
    const ids = new Set(S.state.tasks.filter((t) => t.demo).map((t) => t.id));
    const pids = new Set(S.state.projects.filter((p) => p.demo).map((p) => p.id));
    S.state.tasks = S.state.tasks.filter((t) => !t.demo);
    S.state.tasks.forEach((t) => {
      t.dependsOn = (t.dependsOn || []).filter((d) => !ids.has(d));
      if (pids.has(t.projectId)) t.projectId = null;
    });
    Object.keys(S.state.eventLog).forEach((k) => { if (S.state.eventLog[k].demo) delete S.state.eventLog[k]; });
    S.state.events = S.state.events.filter((e) => !e.demo);
    S.state.projects = S.state.projects.filter((p) => !p.demo);
    S.state.posts = (S.state.posts || []).filter((p) => !p.demo);
    S.state.plans = {};
    const wb = S.state.wellbeing;
    Object.keys(wb.moods).forEach((p) => Object.keys(wb.moods[p]).forEach((d) => { if (wb.moods[p][d].demo) delete wb.moods[p][d]; }));
    Object.keys(wb.periods).forEach((p) => { wb.periods[p] = wb.periods[p].filter((x) => !x.demo); });
    Object.keys(wb.weights || {}).forEach((p) => Object.keys(wb.weights[p]).forEach((d) => { if (wb.weights[p][d].demo) delete wb.weights[p][d]; }));
    const kit = S.state.kitchen; const drop = new Set(kit.recipes.filter((r) => r.demo).map((r) => r.id));
    kit.recipes = kit.recipes.filter((r) => !r.demo);
    Object.keys(kit.menus).forEach((d) => { Object.keys(kit.menus[d]).forEach((sl) => { const v = kit.menus[d][sl]; if (v && (v.demo || drop.has(v.recipeId))) delete kit.menus[d][sl]; }); if (!Object.keys(kit.menus[d]).length) delete kit.menus[d]; });
    S.commit();
  };
  S.addDemo = () => {
    if (S.demoCount()) return;
    const d = QG.demo.build();
    S.state.tasks.push(...d.tasks); S.state.events.push(...d.events); S.state.projects.push(...d.projects); S.state.posts.push(...(d.posts || []));
    S.stepsToTasks(S.state);
    const wb = S.state.wellbeing;
    Object.entries(d.wellbeing.moods).forEach(([p, m]) => { wb.moods[p] = wb.moods[p] || {}; Object.entries(m).forEach(([k, v]) => { if (!wb.moods[p][k]) wb.moods[p][k] = v; }); });
    Object.entries(d.wellbeing.periods).forEach(([p, l]) => { wb.periods[p] = (wb.periods[p] || []).concat(l); });
    wb.weights = wb.weights || {};
    Object.entries(d.wellbeing.weights || {}).forEach(([p, m]) => { wb.weights[p] = wb.weights[p] || {}; Object.entries(m).forEach(([k, v]) => { if (!wb.weights[p][k]) wb.weights[p][k] = v; }); });
    Object.entries(d.eventLog || {}).forEach(([k, v]) => { if (!S.state.eventLog[k]) S.state.eventLog[k] = v; });
    const kit = S.state.kitchen; kit.recipes.push(...d.kitchen.recipes);
    Object.entries(d.kitchen.menus).forEach(([day, m]) => { kit.menus[day] = kit.menus[day] || {}; Object.entries(m).forEach(([sl, v]) => { if (!kit.menus[day][sl]) kit.menus[day][sl] = v; }); });
    S.commit();
  };
  S.resetAll = () => {
    S.pushSnapshot('Avant effacement complet');
    S.state = S.emptyState();
    S.commit();
  };

  // ---- Export ----
  S.exportJSON = () => {
    S.state.meta.lastExportAt = new Date().toISOString();
    S.save();
    return JSON.stringify(Object.assign({ format: 'mon-qg', exportedAt: new Date().toISOString() }, S.state), null, 2);
  };

  // ---- Import (restauration complète OU ajout de données venant d'une IA) ----
  // Analyse un fichier JSON et prépare un aperçu, sans rien modifier.
  S.analyzeImport = (text) => {
    const res = { errors: [], warnings: [], items: [], isFullBackup: false, data: null };
    let data;
    try { data = JSON.parse(text); } catch (e) {
      // Réponse d'IA collée : on cherche le bloc JSON au milieu du texte (```json … ```).
      const t = String(text || ''); const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
      const cand = fence ? fence[1] : t.slice(Math.min(...['{', '['].map((c) => (t.indexOf(c) + 1 || Infinity) - 1)), Math.max(t.lastIndexOf('}'), t.lastIndexOf(']')) + 1);
      try { data = JSON.parse(cand); } catch (e2) {
        res.errors.push("Le texte n'est pas un JSON valide : " + e.message);
        return res;
      }
    }
    if (Array.isArray(data)) data = { tasks: data }; // une simple liste = des tâches
    res.data = data;
    res.isFullBackup = data.format === 'mon-qg' && !!data.settings;

    if (data.publications && !data.posts) data.posts = data.publications;
    if (data.recettes && !data.recipes) data.recipes = data.recettes;
    const kit = S.state.kitchen || S.emptyKitchen();
    const menuList = []; Object.entries(kit.menus || {}).forEach(([d, m]) => Object.keys(m).forEach((sl) => menuList.push({ date: d, slot: sl, name: QG.kitchen ? QG.kitchen.slotLabel(kit, m[sl]) : '' })));
    const existing = {
      tasks: S.state.tasks, events: S.state.events, projects: S.state.projects, posts: S.state.posts, recipes: kit.recipes, menus: menuList
    };
    const keyOf = {
      tasks: (x) => U.norm(x.title) + '|' + (x.dueDate || x.plannedDate || ''),
      events: (x) => U.norm(x.title) + '|' + x.date + '|' + (x.start || ''),
      projects: (x) => U.norm(x.name),
      posts: (x) => (x.date || 'idée') + '|' + U.norm(x.subject),
      recipes: (x) => U.norm(x.name),
      menus: (x) => x.date + '|' + x.slot
    };
    const label = { tasks: 'Tâche', events: 'Rendez-vous', projects: 'Projet', posts: 'Publication', recipes: 'Recette', menus: 'Repas' };

    // Les projets importés peuvent être référencés par leur nom dans les tâches (champ « projet »).
    ['projects', 'tasks', 'events', 'posts', 'recipes', 'menus'].forEach((kind) => {
      const list = data[kind];
      if (list == null) return;
      if (!Array.isArray(list)) { res.errors.push(`« ${kind} » doit être une liste.`); return; }
      const existingKeys = new Map(existing[kind].map((x) => [keyOf[kind](x), x]));
      const existingIds = new Set(existing[kind].map((x) => x.id));
      list.forEach((raw, i) => {
        const where = `${label[kind]} n°${i + 1}`;
        const item = { kind, index: i, raw, errors: [], duplicateOf: null, include: true };
        const conv = S.convertImported(kind, raw, item.errors);
        item.value = conv;
        if (conv) {
          const dup = existingKeys.get(keyOf[kind](conv)) || (raw.id && existingIds.has(raw.id) ? existing[kind].find((x) => x.id === raw.id) : null);
          // Un repas déjà prévu ce jour-là est remplacé par le menu importé (affiché « Remplace » dans l'aperçu, décochable).
          if (dup && kind === 'menus') item.replaces = dup;
          else if (dup) { item.duplicateOf = dup; item.include = false; }
        }
        if (item.errors.length) { item.include = false; item.errors = item.errors.map((e) => `${where} : ${e}`); }
        res.items.push(item);
      });
    });
    if (!res.isFullBackup && !res.items.length) res.errors.push('Aucune donnée reconnue. Le fichier doit contenir « tasks », « projects », « events », « publications », « recettes » ou « menus ».');
    return res;
  };

  const PRIO = { haute: 'haute', high: 'haute', urgente: 'haute', normale: 'normale', moyenne: 'normale', normal: 'normale', medium: 'normale', basse: 'basse', low: 'basse', faible: 'basse' };
  const ENERGY = { faible: 'faible', low: 'faible', moyenne: 'moyenne', medium: 'moyenne', forte: 'forte', haute: 'forte', high: 'forte' };

  // Convertit un élément importé (tolère les noms de champs en français) et liste les erreurs.
  S.convertImported = (kind, r, errors) => {
    if (!r || typeof r !== 'object') { errors.push('élément illisible'); return null; }
    const pick = (...keys) => { for (const k of keys) if (r[k] != null && r[k] !== '') return r[k]; return null; };
    const dateField = (v, name) => { if (v == null) return null; if (U.isISODate(v)) return v;
      const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(v));
      if (m) { const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; if (U.isISODate(iso)) return iso; }
      errors.push(`date « ${name} » invalide (${v}) — format attendu AAAA-MM-JJ`); return null; };
    const findDomain = (v) => { if (!v) return null; const n = U.norm(v); const d = S.state.settings.domains.find((x) => x.id === v || U.norm(x.name) === n || U.norm(x.name).includes(n)); return d ? d.id : null; };
    const findPerson = (v) => { if (!v) return null; const n = U.norm(v); const p = S.state.settings.people.find((x) => x.id === v || U.norm(x.name) === n); return p ? p.id : null; };

    if (kind === 'tasks') {
      const title = pick('title', 'titre');
      if (!title) { errors.push('titre manquant'); return null; }
      const sub = pick('subtasks', 'sousTaches', 'sous_taches') || [];
      const t = {
        title: String(title).trim(), description: pick('description') || '',
        domainId: findDomain(pick('domainId', 'domaine')),
        _projectName: pick('projet', 'project') || null,
        projectId: pick('projectId') || null,
        ownerId: findPerson(pick('ownerId', 'responsable')) || S.state.settings.currentPerson,
        priority: PRIO[U.norm(pick('priority', 'priorite') || 'normale')] || 'normale',
        dueDate: dateField(pick('dueDate', 'echeance'), 'échéance'),
        plannedDate: dateField(pick('plannedDate', 'datePlanifiee', 'date'), 'date planifiée'),
        durationMin: pick('durationMin', 'duree', 'dureeMinutes') != null ? parseInt(pick('durationMin', 'duree', 'dureeMinutes'), 10) || null : null,
        size: ({ rapide: 'rapide', petite: 'rapide', moyenne: 'moyenne', grosse: 'grosse', longue: 'grosse' })[U.norm(pick('size', 'taille') || '')] || null,
        energy: ENERGY[U.norm(pick('energy', 'energie') || '')] || null,
        subtasks: Array.isArray(sub) ? sub.map((s) => ({ id: U.uid('s'), title: typeof s === 'string' ? s : (s.title || s.titre || ''), done: !!(s.done || s.fait) })).filter((s) => s.title) : [],
        demo: !!r.demo
      };
      if (!t.domainId && pick('domainId', 'domaine')) errors.push(`domaine « ${pick('domainId', 'domaine')} » inconnu (crée-le d'abord dans Réglages)`);
      t.inbox = !t.domainId;
      return t;
    }
    if (kind === 'projects') {
      const name = pick('name', 'nom', 'titre', 'title');
      if (!name) { errors.push('nom manquant'); return null; }
      const steps = pick('steps', 'etapes') || [];
      return {
        name: String(name).trim(), domainId: findDomain(pick('domainId', 'domaine')),
        objective: pick('objective', 'objectif') || '', description: pick('description') || '',
        dueDate: dateField(pick('dueDate', 'echeance'), 'échéance'),
        nextAction: pick('nextAction', 'prochaineAction') || '',
        steps: Array.isArray(steps) ? steps.map((s) => ({ id: U.uid('s'), title: typeof s === 'string' ? s : (s.title || s.titre || ''), done: !!(s.done || s.fait) })).filter((s) => s.title) : [],
        showOnHome: r.showOnHome !== false, demo: !!r.demo
      };
    }
    if (kind === 'events') {
      const title = pick('title', 'titre');
      if (!title) { errors.push('titre manquant'); return null; }
      const date = dateField(pick('date'), 'date');
      if (!date) { errors.push('date manquante'); return null; }
      const allDay = !!pick('allDay', 'journeeEntiere');
      const start = pick('start', 'debut'), end = pick('end', 'fin');
      if (!allDay && (!U.isHHMM(start || '') || !U.isHHMM(end || ''))) errors.push('heures de début/fin invalides (format HH:MM)');
      else if (!allDay && U.toMin(end) <= U.toMin(start)) errors.push("l'heure de fin doit être après l'heure de début");
      const who = (pick('who', 'participants') || [S.state.settings.currentPerson]);
      return {
        title: String(title).trim(), date, start: allDay ? null : start, end: allDay ? null : end, allDay,
        location: pick('location', 'lieu') || '', notes: pick('notes') || '',
        domainId: findDomain(pick('domainId', 'domaine')),
        who: (Array.isArray(who) ? who : [who]).map(findPerson).filter(Boolean),
        demo: !!r.demo
      };
    }
    if (kind === 'posts') {
      const subject = pick('subject', 'sujet', 'titre', 'title');
      if (!subject) { errors.push('sujet manquant'); return null; }
      // Sans date : la publication va dans la banque d'idées.
      const rawDate = pick('date', 'datePublication', 'date_publication');
      const date = rawDate ? dateField(rawDate, 'date de publication') : null;
      if (rawDate && !date) return null;
      const lines = (v) => (Array.isArray(v) ? v : String(v || '').split(/\n+/)).map((x) => (typeof x === 'string' ? x : (x && (x.title || x.titre || x.texte)) || '').trim()).filter(Boolean);
      const fmtRaw = U.norm(pick('format') || '');
      const format = (S.POST_FORMATS.find((f) => f.value === fmtRaw.replace(/ /g, '_') || U.norm(f.label) === fmtRaw) || {}).value
        || (/carrou|carous/.test(fmtRaw) ? 'carrousel' : /face/.test(fmtRaw) ? 'face_camera' : /demo/.test(fmtRaw) ? 'demonstration' : /humour/.test(fmtRaw) ? 'humour' : /realis|cliente/.test(fmtRaw) ? 'realisation' : /reel/.test(fmtRaw) ? 'reel' : null);
      if (pick('format') && !format) errors.push(`format « ${pick('format')} » inconnu (reel, face caméra, démonstration, humour, réalisation cliente, carrousel)`);
      return {
        date, subject: String(subject).trim(), format,
        script: pick('script') || '', shots: lines(pick('shots', 'plans', 'plansAFilmer', 'plans_a_filmer')),
        equipment: [].concat(pick('equipment', 'materiel') || []).join(', '), caption: pick('caption', 'legende') || '',
        cover: pick('cover', 'couverture') || '', editing: lines(pick('editing', 'montage', 'tachesMontage', 'taches_montage')),
        theme: String(pick('theme', 'thème', 'pilier') || '').trim(),
        notes: pick('notes') || '', prep: 'idee', validated: false, demo: !!r.demo   // jamais validée par un import
      };
    }
    if (kind === 'recipes') {
      const name = pick('name', 'nom', 'titre', 'title');
      if (!name) { errors.push('nom manquant'); return null; }
      const K = QG.kitchen;
      const ingRaw = pick('ingredients', 'ingrédients') || [];
      const ingredients = (Array.isArray(ingRaw) ? ingRaw : String(ingRaw).split('\n')).map((x) => {
        if (typeof x === 'string') return K.parseLine(x);
        if (!x || typeof x !== 'object') return null;
        const n = x.nom || x.name || x.ingredient; if (!n) return null;
        const q = K.num(x.quantite != null ? x.quantite : x.qty != null ? x.qty : x.quantity);
        const [unit, mult] = K.unit(x.unite || x.unit || '');
        return { qty: q != null ? Math.round(q * mult * 1000) / 1000 : null, unit, name: String(n).trim() };
      }).filter(Boolean);
      if (!ingredients.length) errors.push('aucun ingrédient');
      const st = pick('steps', 'etapes', 'étapes', 'instructions', 'preparation', 'préparation') || '';
      const ah = pick('prepAhead', 'aAnticiper', 'anticiper');
      const num = (v) => (v == null || v === '' ? null : parseInt(v, 10) || null);
      return {
        name: String(name).trim(), category: String(pick('category', 'categorie', 'catégorie') || 'Plat').trim(),
        servings: Math.max(1, parseInt(pick('servings', 'portions', 'personnes', 'convives'), 10) || 4),
        prepMin: num(pick('prepMin', 'preparationMin', 'tempsPreparation')), cookMin: num(pick('cookMin', 'cuissonMin', 'tempsCuisson')),
        ingredients, steps: Array.isArray(st) ? st.map((x) => String(x).trim()).filter(Boolean).join('\n') : String(st).trim(),
        tags: [].concat(pick('tags', 'etiquettes') || []).map(String),
        prepAhead: ah ? (typeof ah === 'string' ? { text: ah, daysBefore: 1 } : { text: ah.texte || ah.text || '', daysBefore: parseInt(ah.joursAvant != null ? ah.joursAvant : ah.daysBefore, 10) || 0 }) : null,
        notes: [], favorite: false, demo: !!r.demo
      };
    }
    if (kind === 'menus') {
      const date = dateField(pick('date'), 'date');
      if (!date) { if (!pick('date')) errors.push('date manquante'); return null; }
      const rp = U.norm(pick('slot', 'repas', 'moment') || '');
      const slot = /soir|diner|dîner/.test(rp) ? 'diner' : /midi|dejeuner|déjeuner/.test(rp) ? 'dejeuner' : null;
      if (!slot) { errors.push(`repas « ${pick('slot', 'repas', 'moment') || ''} » inconnu (midi ou soir)`); return null; }
      const recipeName = pick('recette', 'recipe'); const free = pick('libre', 'label', 'texte');
      if (!recipeName && !free) { errors.push('ni recette ni repas libre'); return null; }
      return { date, slot, _recipeName: recipeName ? String(recipeName).trim() : null, label: free ? String(free).trim() : '', servings: parseInt(pick('servings', 'personnes', 'portions'), 10) || null };
    }
    return null;
  };

  // Applique l'import en AJOUTANT uniquement les éléments cochés. Rien n'est écrasé.
  S.applyImport = (analysis) => {
    S.pushSnapshot('Avant import');
    const nameToProject = new Map(S.state.projects.map((p) => [U.norm(p.name), p.id]));
    let added = 0;
    analysis.items.filter((i) => i.include && i.value && i.kind === 'projects').forEach((i) => {
      const p = S.normProject(Object.assign({}, i.value, { id: U.uid('p') }));
      S.state.projects.push(p); nameToProject.set(U.norm(p.name), p.id); added++;
    });
    S.stepsToTasks(S.state);
    analysis.items.filter((i) => i.include && i.value && i.kind === 'tasks').forEach((i) => {
      const v = Object.assign({}, i.value);
      if (v._projectName) v.projectId = nameToProject.get(U.norm(v._projectName)) || null;
      if (v.projectId && !S.project(v.projectId)) v.projectId = null;
      delete v._projectName;
      S.state.tasks.unshift(S.normTask(Object.assign(v, { id: U.uid('t') }))); added++;
    });
    analysis.items.filter((i) => i.include && i.value && i.kind === 'events').forEach((i) => {
      S.state.events.push(S.normEvent(Object.assign({}, i.value, { id: U.uid('e') }))); added++;
    });
    analysis.items.filter((i) => i.include && i.value && i.kind === 'posts').forEach((i) => {
      S.state.posts.push(S.normPost(Object.assign({}, i.value, { id: U.uid('po'), validated: false }))); added++;
    });
    const kit = S.state.kitchen;
    analysis.items.filter((i) => i.include && i.value && i.kind === 'recipes').forEach((i) => { kit.recipes.push(QG.kitchen.normRecipe(Object.assign({}, i.value, { id: U.uid('r') }))); added++; });
    analysis.items.filter((i) => i.include && i.value && i.kind === 'menus').forEach((i) => {
      const v = i.value; const r = v._recipeName ? kit.recipes.find((x) => U.norm(x.name) === U.norm(v._recipeName)) : null;
      const slotVal = r ? { type: 'recipe', recipeId: r.id, servings: v.servings || r.servings } : { type: 'free', label: v.label || v._recipeName };
      kit.menus[v.date] = kit.menus[v.date] || {};
      if (!kit.menus[v.date][v.slot] || i.replaces) { kit.menus[v.date][v.slot] = slotVal; added++; }   // remplacement seulement si coché dans l'aperçu
    });
    S.commit();
    return added;
  };

  // Restauration complète d'une sauvegarde (remplace tout, après copie de sécurité).
  S.restoreFull = (data) => {
    S.pushSnapshot('Avant restauration complète');
    const d = Object.assign({}, data); delete d.format; delete d.exportedAt;
    S.state = S.migrate(d);
    S.readOnly = false; S.loadError = null;
    S.commit();
  };

  QG.store = S;
})(window.QG);
