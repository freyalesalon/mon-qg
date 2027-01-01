const { chromium } = require('playwright');
const assert = require('assert');
const APP = 'file:///home/user/mon-qg/index.html';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const device = async (vp = { width: 1300, height: 900 }) => { const ctx = await b.newContext({ viewport: vp, locale: 'fr-FR', timezoneId: 'Europe/Paris' }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(APP); await p.evaluate(() => { localStorage.setItem('monqg:emu', '1'); const s = JSON.parse(localStorage.getItem('monqg:data')); delete s.meta.firstRun; localStorage.setItem('monqg:data', JSON.stringify(s)); }); await p.reload(); await p.waitForTimeout(700); return p; };
  const login = async (p, mode, email, pw, code) => { await p.goto(APP + '#/reglages'); await p.waitForTimeout(400);
    await p.fill('#sync-form [name=email]', email); await p.fill('#sync-form [name=pw]', pw); if (code) await p.fill('#sync-form [name=code]', code);
    await p.locator(`#sync-form button[data-mode=${mode}]`).click(); };
  const waitOk = (p) => p.waitForFunction(() => QG.sync.status.state === 'ok' && QG.sync.status.lastAt, null, { timeout: 20000 });
  const titles = (p) => p.evaluate(() => QG.store.state.tasks.map((t) => t.title));

  // Caro : données réelles de plusieurs sortes
  const caro = await device();
  await caro.evaluate(() => { const S = QG.store;
    S.addTask({ title: 'Commander les gels', domainId: 'freya-salon' });
    S.addTask({ title: 'Prendre RDV dermato', domainId: 'perso' });
    S.addTask({ title: 'Acheter joint silicone', domainId: 'maison' });
    S.addTask({ title: 'Sortir les poubelles', ownerId: 'conjoint' });
    S.addTask({ title: 'Tâche sans domaine à moi' });
    S.state.events.push(S.normEvent({ id: 'evc', title: 'Cheval', date: QG.U.today(), start: '18:00', end: '19:00', who: ['moi', 'enfant1'] }));
    S.state.events.push(S.normEvent({ id: 'evp', title: 'Kiné', date: QG.U.today(), start: '12:00', end: '13:00', who: ['moi'] }));
    S.commit(); });
  await login(caro, 'up', 'caro@exemple.fr', 'petitephrase'); await waitOk(caro);
  await caro.goto(APP + '#/reglages'); await caro.waitForTimeout(300);
  await caro.locator('[data-action=fam-create]').click(); await caro.locator('.modal').getByRole('button', { name: 'Créer' }).click();
  await caro.waitForFunction(() => QG.sync.inFoyer() && QG.sync.foyer, null, { timeout: 15000 });
  const code = await caro.evaluate(() => QG.sync.code()); console.log('1. Espace créé, code', code);
  await caro.goto(APP + '#/reglages'); await caro.waitForTimeout(400);
  await caro.fill('#fam-invite [name=email]', 'Loic@Exemple.fr'); await caro.selectOption('#fam-invite [name=role]', 'conjoint'); await caro.locator('#fam-invite button[type=submit]').click();
  await caro.waitForFunction(() => (QG.sync.foyer.invites || []).includes('loic@exemple.fr'), null, { timeout: 10000 });
  await caro.waitForTimeout(300); await caro.locator('#s-famille').screenshot({ path: '/tmp/monqg-famille-caro.png' });
  console.log('2. Loïc invité');

  // Intrus avec le code mais pas invité
  const intrus = await device();
  await login(intrus, 'up', 'intrus@exemple.fr', 'autrephrase', code);
  await intrus.waitForFunction(() => QG.sync.status.state === 'error', null, { timeout: 15000 });
  console.log('3. Intrus avec le code :', await intrus.evaluate(() => QG.sync.status.message));
  const r1 = await intrus.evaluate((c) => firebase.firestore().collection('foyers').doc(c).collection('parts').get().then(() => 'LU !').catch((e) => e.code), code);
  assert.strictEqual(r1, 'permission-denied'); console.log('   lecture de l’espace commun :', r1);

  // Loïc crée son compte avec le code
  const loic = await device({ width: 390, height: 844 });
  await login(loic, 'up', 'loic@exemple.fr', 'phrasedeloic', code);
  await loic.waitForFunction(() => QG.sync.inFoyer() && QG.sync.status.state === 'ok' && QG.store.state.tasks.length > 0, null, { timeout: 20000 });
  const lt = await titles(loic);
  console.log('4. Loïc voit :', lt.join(' | '));
  assert.ok(lt.includes('Acheter joint silicone') && lt.includes('Sortir les poubelles'));
  assert.ok(!lt.includes('Commander les gels') && !lt.includes('Prendre RDV dermato') && !lt.includes('Tâche sans domaine à moi'));
  const le = await loic.evaluate(() => QG.store.state.events.map((e) => e.title));
  assert.ok(le.includes('Cheval') && !le.includes('Kiné'));
  const lpriv = await loic.evaluate(() => ({ person: QG.store.state.settings.currentPerson, posts: QG.store.state.posts.length, weights: Object.keys(QG.store.state.wellbeing.weights).length, demo: QG.store.state.tasks.some((t) => t.demo) }));
  console.log('   événements :', le.join(', '), '| personne :', lpriv.person, '| posts :', lpriv.posts, '| pesées :', lpriv.weights, '| exemples :', lpriv.demo);
  assert.strictEqual(lpriv.person, 'conjoint'); assert.strictEqual(lpriv.posts, 0); assert.strictEqual(lpriv.weights, 0);
  const caroUid = await caro.evaluate(() => QG.sync.status.user.uid);
  const r2 = await loic.evaluate((u) => firebase.firestore().collection('users').doc(u).collection('parts').get().then(() => 'LU !').catch((e) => e.code), caroUid);
  assert.strictEqual(r2, 'permission-denied'); console.log('5. Loïc lit l’espace perso de Caro :', r2);

  // Loïc ajoute une tâche pour Caro + coche les poubelles → Caro reçoit, sans perdre ses tâches privées
  await loic.evaluate(() => { const S = QG.store; S.addTask({ title: 'Appeler le plombier', ownerId: 'moi', domainId: 'maison' }); const t = S.state.tasks.find((x) => x.title === 'Sortir les poubelles'); S.updateTask(t.id, { status: 'terminee', doneAt: new Date().toISOString() }); S.commit(); });
  await caro.waitForFunction(() => QG.store.state.tasks.some((t) => t.title === 'Appeler le plombier'), null, { timeout: 15000 });
  const ct = await titles(caro);
  assert.ok(ct.includes('Commander les gels') && ct.includes('Prendre RDV dermato'));
  console.log('6. Caro reçoit la tâche de Loïc ; ses tâches privées sont toujours là ; poubelles :', await caro.evaluate(() => QG.store.state.tasks.find((t) => t.title === 'Sortir les poubelles').status));

  // Menu ajouté par Caro → Loïc
  await caro.evaluate(() => { const S = QG.store; const d = QG.U.today(); S.state.kitchen.menus[d] = Object.assign({}, S.state.kitchen.menus[d], { diner: { free: 'Raclette (test)' } }); S.commit(); });
  await loic.waitForFunction(() => JSON.stringify(QG.store.state.kitchen.menus).includes('Raclette (test)'), null, { timeout: 15000 });
  console.log('7. Menu de Caro reçu par Loïc');

  // Caro affiche le programme de Loïc (changement de personne) : rien de privé ne doit partir
  await caro.evaluate(() => { QG.store.state.settings.currentPerson = 'conjoint'; QG.store.commit(); });
  await caro.waitForTimeout(2500);
  const foyerTasks = await caro.evaluate((c) => firebase.firestore().collection('foyers').doc(c).collection('parts').doc('tasks').get().then((d) => JSON.parse(d.data().json).map((t) => t.title)), code);
  assert.ok(!foyerTasks.includes('Prendre RDV dermato') && !foyerTasks.includes('Tâche sans domaine à moi') && !foyerTasks.includes('Commander les gels'));
  console.log('8. Caro regarde le programme de Loïc : l’espace commun contient', foyerTasks.length, 'tâches, aucune privée');
  await caro.evaluate(() => { QG.store.state.settings.currentPerson = 'moi'; QG.store.commit(); });

  // 2e appareil de Caro
  const caro2 = await device({ width: 390, height: 844 });
  await login(caro2, 'in', 'caro@exemple.fr', 'petitephrase'); await caro2.waitForFunction(() => QG.store.state.tasks.some((t) => t.title === 'Appeler le plombier') && QG.store.state.tasks.some((t) => t.title === 'Prendre RDV dermato'), null, { timeout: 20000 });
  console.log('9. 2e appareil de Caro : privé + commun récupérés, personne =', await caro2.evaluate(() => QG.store.state.settings.currentPerson));
  await loic.goto(APP + '#/reglages'); await loic.waitForTimeout(500); await loic.locator('#s-famille').screenshot({ path: '/tmp/monqg-famille-loic.png' });
  console.log('erreurs JS :', errs.length ? errs : 'aucune'); await b.close();
})().catch((e) => { console.error('ÉCHEC', e.message); process.exit(1); });
