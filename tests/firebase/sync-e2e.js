const { chromium } = require('playwright');
const assert = require('assert');
const APP = 'file:///home/user/mon-qg/index.html';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const device = async (vp) => { const ctx = await b.newContext({ viewport: vp, locale: 'fr-FR', timezoneId: 'Europe/Paris' }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(APP); await p.evaluate(() => { localStorage.setItem('monqg:emu', '1'); const s = JSON.parse(localStorage.getItem('monqg:data')); delete s.meta.firstRun; localStorage.setItem('monqg:data', JSON.stringify(s)); }); await p.reload(); await p.waitForTimeout(800); return p; };
  const login = async (p, mode, email = 'moi@exemple.fr', pw = 'petitephrase') => { await p.goto(APP + '#/reglages'); await p.waitForTimeout(500);
    await p.fill('#sync-form [name=email]', email); await p.fill('#sync-form [name=pw]', pw);
    await p.locator(`#sync-form button[data-mode=${mode}]`).click(); };
  const waitOk = (p) => p.waitForFunction(() => QG.sync.status.state === 'ok' && QG.sync.status.lastAt, null, { timeout: 20000 });

  // 1. Le Mac : vraie tâche, création du compte → envoi en ligne
  const mac = await device({ width: 1440, height: 900 });
  await mac.evaluate(() => { QG.store.addTask({ title: 'Tâche du Mac', plannedDate: QG.U.today() }); QG.store.commit(); });
  await login(mac, 'up'); await waitOk(mac);
  console.log('1. Mac connecté, statut', await mac.evaluate(() => QG.sync.status.state));
  await mac.screenshot({ path: '/tmp/monqg-sync-reglages-connectee.png' });

  // 2. Le téléphone (données d'exemple seulement) : connexion → récupère tout
  const tel = await device({ width: 390, height: 844 });
  await login(tel, 'in'); await waitOk(tel);
  const got = await tel.evaluate(() => QG.store.state.tasks.some((t) => t.title === 'Tâche du Mac'));
  assert.ok(got, 'le téléphone doit avoir la tâche du Mac'); console.log('2. Téléphone : tâche du Mac reçue', got);

  // 3. Le téléphone ajoute une tâche → le Mac la reçoit en direct
  await tel.evaluate(() => { QG.store.addTask({ title: 'Tâche du téléphone', plannedDate: QG.U.today() }); QG.store.commit(); });
  await mac.waitForFunction(() => QG.store.state.tasks.some((t) => t.title === 'Tâche du téléphone'), null, { timeout: 15000 });
  console.log('3. Mac : tâche du téléphone reçue en direct');
  // et une modif du Mac revient au téléphone
  await mac.evaluate(() => { const t = QG.store.state.tasks.find((x) => x.title === 'Tâche du téléphone'); QG.store.updateTask(t.id, { status: 'terminee', doneAt: new Date().toISOString() }); QG.store.commit(); });
  await tel.waitForFunction(() => QG.store.state.tasks.find((x) => x.title === 'Tâche du téléphone').status === 'terminee', null, { timeout: 15000 });
  console.log('   Téléphone : tâche cochée sur le Mac reçue');
  console.log('   copie de sécurité avant mise à jour :', await tel.evaluate(() => QG.store.snapshots().some((s) => /autre appareil|récupérer/.test(s.label))));

  // 4. Un inconnu ne peut pas lire les données du compte
  const uid = await mac.evaluate(() => QG.sync.status.user.uid);
  const intrus = await device({ width: 1000, height: 800 });
  await login(intrus, 'up', 'intrus@exemple.fr', 'autrephrase'); await intrus.waitForFunction(() => QG.sync.status.user, null, { timeout: 15000 });
  const r = await intrus.evaluate((u) => firebase.firestore().collection('users').doc(u).collection('parts').get().then(() => 'LU !').catch((e) => e.code), uid);
  assert.strictEqual(r, 'permission-denied'); console.log('4. Intrus :', r);
  const w = await intrus.evaluate((u) => firebase.firestore().collection('users').doc(u).collection('parts').doc('tasks').set({ json: '[]' }).then(() => 'ÉCRIT !').catch((e) => e.code), uid);
  assert.strictEqual(w, 'permission-denied'); console.log('   Intrus écriture :', w);

  // 5. Un appareil avec ses propres vraies données : on lui demande quoi garder
  const autre = await device({ width: 1200, height: 800 });
  await autre.evaluate(() => { QG.store.addTask({ title: 'Tâche locale d’un autre appareil' }); QG.store.commit(); });
  await login(autre, 'in'); await autre.locator('.modal', { hasText: 'Quelles données garder' }).waitFor({ timeout: 15000 });
  await autre.locator('.modal').screenshot({ path: '/tmp/monqg-sync-choix.png' });
  await autre.locator('.modal').getByRole('button', { name: 'Garder celles en ligne' }).click(); await waitOk(autre);
  console.log('5. Choix proposé ; après « en ligne » :', await autre.evaluate(() => QG.store.state.tasks.some((t) => t.title === 'Tâche du Mac')), '| copie locale gardée :', await autre.evaluate(() => QG.store.snapshots()[0].label));

  // 6. Reprise : rechargement du téléphone → reste connecté, pas de choix redemandé
  await tel.reload(); await waitOk(tel); console.log('6. Téléphone rechargé : toujours connecté', await tel.evaluate(() => QG.sync.status.user.email));
  console.log('erreurs JS :', errs.length ? errs : 'aucune'); await b.close();
})().catch((e) => { console.error('ÉCHEC', e.message); process.exit(1); });
