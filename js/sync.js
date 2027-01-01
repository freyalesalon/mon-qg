/* Mon QG — synchronisation entre appareils (Firebase : connexion par e-mail + base Firestore).
   Principe :
   - les données restent d'abord sur l'appareil (localStorage) : l'appli marche hors ligne comme avant ;
   - une fois connectée, chaque grande partie des données (tâches, agenda, cuisine…) est une fiche
     dans l'espace personnel users/{uid}/parts/{partie}, lisible seulement par ce compte (règles Firestore) ;
   - on n'envoie que les parties modifiées, et on reçoit en direct celles modifiées sur un autre appareil ;
   - avant d'appliquer une modification venue d'ailleurs, une copie de sécurité locale est faite.
   Les photos (vision board, bandeau) et le lien privé de l'agenda du salon restent sur chaque appareil. */
(function (QG) {
  'use strict';
  const S = QG.store;
  const Y = {};
  const EXCLUDE = new Set(['meta', 'schemaVersion']);
  const MAX_PART = 900000;   // une fiche Firestore fait au plus 1 Mo
  const K = { device: 'monqg:device', hashes: 'monqg:sync:hashes:', linked: 'monqg:sync:linked:' };
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* plein */ } } };

  // Empreinte courte d'un texte (pour savoir si une partie a changé sans tout comparer).
  const hash = (str) => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };

  const device = () => { let d = ls.get(K.device); if (!d) { d = 'd' + Math.random().toString(36).slice(2, 10); ls.set(K.device, d); } return d; };
  let auth = null, db = null, unsub = null, timer = null, applying = false, lastSynced = {}, snapTaken = false;
  Y.status = { state: 'off', user: null, lastAt: null, message: '' };
  Y.lastLocalChange = 0;
  const listeners = [];
  Y.onStatus = (fn) => listeners.push(fn);
  const set = (patch) => { Object.assign(Y.status, patch); listeners.forEach((fn) => { try { fn(Y.status); } catch (e) { /* affichage */ } }); };

  Y.available = () => !!(window.firebase && QG.firebaseConfig);
  const parts = (uid) => db.collection('users').doc(uid).collection('parts');
  const keys = () => Object.keys(S.state).filter((k) => !EXCLUDE.has(k));
  const loadHashes = (uid) => { try { lastSynced = JSON.parse(ls.get(K.hashes + uid) || '{}'); } catch (e) { lastSynced = {}; } };
  const saveHashes = () => { if (Y.status.user) ls.set(K.hashes + Y.status.user.uid, JSON.stringify(lastSynced)); };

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
    'permission-denied': 'Firebase refuse l’accès : les règles Firestore ne sont pas encore collées (voir le guide).',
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
      stop();
      if (!u) { set({ state: 'off', user: null, message: '' }); return; }
      set({ user: { uid: u.uid, email: u.email }, state: 'connecting', message: '' });
      loadHashes(u.uid);
      if (ls.get(K.linked + u.uid)) listen(u.uid); else firstLink(u.uid);
    });
    S.onChange(() => { if (!applying && Y.status.user && ls.get(K.linked + Y.status.user.uid)) { Y.lastLocalChange = Date.now(); schedule(); } });
    window.addEventListener('online', () => { if (Y.status.user) schedule(); });
  };

  // ---- Première connexion sur cet appareil ----
  const hasRealData = () => (S.state.tasks || []).some((t) => !t.demo) || (S.state.events || []).some((e) => !e.demo) || (S.state.posts || []).some((p) => !p.demo);
  const firstLink = (uid) => {
    parts(uid).get().then((snap) => {
      if (snap.empty) {
        // Rien en ligne : on envoie les données de cet appareil.
        lastSynced = {}; ls.set(K.linked + uid, '1'); push(true).then(() => QG.ui.toast('Tes données sont maintenant enregistrées en ligne.', 'success')); listen(uid);
        return;
      }
      const adopt = () => { S.pushSnapshot('Avant de récupérer les données en ligne'); applyDocs(snap.docs, true); ls.set(K.linked + uid, '1'); listen(uid); QG.ui.toast('Données récupérées depuis ton compte.', 'success'); };
      if (!hasRealData()) { adopt(); return; }
      QG.ui.modal({ title: 'Quelles données garder ?', body: `<p>Ton compte contient déjà des données, et cet appareil aussi.</p>
        <p><strong>Sur un nouvel appareil, garde celles en ligne.</strong> Garde celles de cet appareil seulement si c’est ici que tu as tout noté récemment.</p>
        <p class="muted small">Dans les deux cas, une copie de sécurité de cet appareil est faite avant (Réglages › Sauvegarde › copies de sécurité).</p>`,
        actions: [
          { label: 'Garder celles de cet appareil', run: () => { S.pushSnapshot('Avant de remplacer les données en ligne'); lastSynced = {}; ls.set(K.linked + uid, '1'); push(true); listen(uid); return true; } },
          { label: 'Garder celles en ligne', kind: 'primary', run: () => { adopt(); return true; } }
        ],
        onClose: () => { if (!ls.get(K.linked + uid)) set({ state: 'paused', message: 'Choix à faire : ouvre Réglages › Mes appareils.' }); } });
    }).catch((err) => set({ state: 'error', message: Y.message(err) }));
  };
  Y.resumeChoice = () => { if (Y.status.user) firstLink(Y.status.user.uid); };

  // ---- Réception ----
  const applyDocs = (docs, force) => {
    let changed = false;
    docs.forEach((d) => {
      const k = d.id; const data = d.data() || {};
      if (EXCLUDE.has(k) || typeof data.json !== 'string') return;
      const h = hash(data.json);
      if (!force && h === lastSynced[k]) return;
      const localJson = JSON.stringify(S.state[k]);
      if (hash(localJson || '') === h) { lastSynced[k] = h; return; }
      const dirty = lastSynced[k] !== undefined && hash(localJson || '') !== lastSynced[k];
      if (!force && dirty && (data.at || 0) < Y.lastLocalChange) return;   // modifié ici plus récemment : c'est la version d'ici qui part
      if (!force && !snapTaken) { S.pushSnapshot('Avant une mise à jour venue d’un autre appareil'); snapTaken = true; }
      try { S.state[k] = JSON.parse(S.applyIdMap(data.json, (S.state.settings || {}).idMap)); lastSynced[k] = h; changed = true; } catch (e) { /* fiche illisible : ignorée */ }
    });
    if (changed) {
      S.state = S.migrate(S.state);
      applying = true; S.save(); S.listeners.forEach((fn) => fn()); applying = false;
    }
    saveHashes();
    return changed;
  };
  const listen = (uid) => {
    stop();
    unsub = parts(uid).onSnapshot((snap) => {
      const docs = snap.docChanges().filter((c) => c.type !== 'removed' && !c.doc.metadata.hasPendingWrites).map((c) => c.doc);
      if (applyDocs(docs, false) && Y.status.lastAt) QG.ui.toast('Mis à jour depuis un autre appareil', 'info');
      set({ state: 'ok', lastAt: new Date().toISOString(), message: '' });
      schedule();   // envoie ce qui a été modifié ici pendant que l'appli était hors ligne
    }, (err) => set({ state: 'error', message: Y.message(err) }));
  };
  const stop = () => { if (unsub) { unsub(); unsub = null; } clearTimeout(timer); };

  // ---- Envoi ----
  const schedule = () => { clearTimeout(timer); timer = setTimeout(() => push(false), 1200); };
  const push = (all) => {
    const u = Y.status.user; if (!u || !db) return Promise.resolve();
    const batch = db.batch(); const pending = {}; let n = 0; const tooBig = [];
    keys().forEach((k) => {
      const json = JSON.stringify(S.state[k] === undefined ? null : S.state[k]); const h = hash(json);
      if (!all && h === lastSynced[k]) return;
      if (json.length > MAX_PART) { tooBig.push(k); return; }
      batch.set(parts(u.uid).doc(k), { json, at: Date.now(), by: device() }); pending[k] = h; n++;
    });
    if (tooBig.length) set({ message: `Partie trop grosse pour être synchronisée : ${tooBig.join(', ')}. Elle reste sur cet appareil.` });
    if (!n) return Promise.resolve();
    set({ state: navigator.onLine === false ? 'offline' : 'saving' });
    return batch.commit().then(() => { Object.assign(lastSynced, pending); saveHashes(); set({ state: 'ok', lastAt: new Date().toISOString() }); })
      .catch((err) => set({ state: 'error', message: Y.message(err) }));
  };
  Y.pushNow = () => push(false);

  // ---- Compte ----
  Y.signUp = (email, pw) => auth.createUserWithEmailAndPassword(email.trim(), pw);
  Y.signIn = (email, pw) => auth.signInWithEmailAndPassword(email.trim(), pw);
  Y.reset = (email) => auth.sendPasswordResetEmail(email.trim());
  Y.signOut = () => { stop(); return auth.signOut(); };   // les données restent sur cet appareil

  QG.sync = Y;
})(window.QG);
