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

  // moi : données réelles de plusieurs sortes
  const moi = await device();
  await moi.evaluate(() => { const S = QG.store;
    S.addTask({ title: 'Commander les gels', domainId: 'freya-salon' });
    S.addTask({ title: 'Prendre RDV dermato', domainId: 'perso' });
    S.addTask({ title: 'Acheter joint silicone', domainId: 'maison' });
    S.addTask({ title: 'Sortir les poubelles', ownerId: 'conjoint' });
    S.addTask({ title: 'Tâche sans domaine à moi' });
    S.state.events.push(S.normEvent({ id: 'evc', title: 'Cheval', date: QG.U.today(), start: '18:00', end: '19:00', who: ['moi', 'enfant1'] }));
    S.state.events.push(S.normEvent({ id: 'evp', title: 'Kiné', date: QG.U.today(), start: '12:00', end: '13:00', who: ['moi'] }));
    S.state.events.push(S.normEvent({ id: 'evf', title: 'Cliente posée', date: QG.U.today(), domainId: 'freya-salon' }), S.normEvent({ id: 'evs', title: 'Surprise', date: QG.U.today(), lock: true, who: ['moi', 'conjoint'] }));
    S.commit(); });
  await login(moi, 'up', 'moi@exemple.fr', 'petitephrase'); await waitOk(moi);
  await moi.goto(APP + '#/reglages'); await moi.waitForTimeout(300);
  await moi.locator('[data-action=fam-create]').click(); await moi.locator('.modal').getByRole('button', { name: 'Créer' }).click();
  await moi.waitForFunction(() => QG.sync.inFoyer() && QG.sync.foyer, null, { timeout: 15000 });
  const code = await moi.evaluate(() => QG.sync.code()); console.log('1. Espace créé, code', code);
  await moi.goto(APP + '#/reglages'); await moi.waitForTimeout(400);
  await moi.fill('#fam-invite [name=email]', 'Conjoint@Exemple.fr'); await moi.selectOption('#fam-invite [name=role]', 'conjoint'); await moi.locator('#fam-invite button[type=submit]').click();
  await moi.waitForFunction(() => (QG.sync.foyer.invites || []).includes('conjoint@exemple.fr'), null, { timeout: 10000 });
  await moi.waitForTimeout(300); await moi.locator('#s-famille').screenshot({ path: '/tmp/monqg-famille-moi.png' });
  console.log('2. le conjoint invité');

  // Intrus avec le code mais pas invité
  const intrus = await device();
  await login(intrus, 'up', 'intrus@exemple.fr', 'autrephrase', code);
  await intrus.waitForFunction(() => QG.sync.status.state === 'error', null, { timeout: 15000 });
  console.log('3. Intrus avec le code :', await intrus.evaluate(() => QG.sync.status.message));
  const r1 = await intrus.evaluate((c) => firebase.firestore().collection('foyers').doc(c).collection('parts').get().then(() => 'LU !').catch((e) => e.code), code);
  assert.strictEqual(r1, 'permission-denied'); console.log('   lecture de l’espace commun :', r1);

  // le conjoint crée son compte avec le code
  const conjoint = await device({ width: 390, height: 844 });
  await login(conjoint, 'up', 'conjoint@exemple.fr', 'phrasedeloic', code);
  await conjoint.waitForFunction(() => QG.sync.inFoyer() && QG.sync.status.state === 'ok' && QG.store.state.tasks.length > 0, null, { timeout: 20000 });
  const lt = await titles(conjoint);
  console.log('4. le conjoint voit :', lt.join(' | '));
  assert.ok(lt.includes('Acheter joint silicone') && lt.includes('Sortir les poubelles'));
  assert.ok(!lt.includes('Commander les gels') && !lt.includes('Prendre RDV dermato') && !lt.includes('Tâche sans domaine à moi'));
  const le = await conjoint.evaluate(() => QG.store.state.events.map((e) => e.title));
  assert.ok(le.includes('Cheval') && le.includes('Kiné') && !le.includes('Cliente posée') && !le.includes('Surprise'));
  const lpriv = await conjoint.evaluate(() => ({ person: QG.store.state.settings.currentPerson, posts: QG.store.state.posts.length, weights: Object.keys(QG.store.state.wellbeing.weights).length, demo: QG.store.state.tasks.some((t) => t.demo) }));
  console.log('   événements :', le.join(', '), '| personne :', lpriv.person, '| posts :', lpriv.posts, '| pesées :', lpriv.weights, '| exemples :', lpriv.demo);
  assert.strictEqual(lpriv.person, 'conjoint'); assert.strictEqual(lpriv.posts, 0); assert.strictEqual(lpriv.weights, 0);
  const moiUid = await moi.evaluate(() => QG.sync.status.user.uid);
  const r2 = await conjoint.evaluate((u) => firebase.firestore().collection('users').doc(u).collection('parts').get().then(() => 'LU !').catch((e) => e.code), moiUid);
  assert.strictEqual(r2, 'permission-denied'); console.log('5. le conjoint lit l’espace perso de moi :', r2);

  // Menu d'un membre : ni travail, ni finances, ni pages perso ; celui de moi ne change pas
  const menu = (p) => p.evaluate(() => [...document.querySelectorAll('#sidebar [data-nav]')].map((e) => e.textContent.trim()).join(', '));
  assert.strictEqual(await menu(conjoint), 'Agenda, Mes tâches, Menus, Recettes, Nos envies, Famille, Ménage, Chantiers, Batterie, Réglages'); assert.ok((await menu(moi)).includes('Le salon'));
  assert.strictEqual(await conjoint.evaluate(() => [...document.querySelectorAll('#bottombar a')].map((e) => e.textContent.trim()).join(', ')), 'Agenda, Mes tâches, Menus, Recettes');
  for (const h of ['#/freya?onglet=salon', '#/finances', '#/bienetre', '#/objectifs', '#/objectifs?vue=vision']) { await conjoint.goto(APP + h); await conjoint.waitForTimeout(150); assert.strictEqual(await conjoint.evaluate(() => QG.route.name), 'aujourdhui', h); }
  for (const h of ['#/reglages', '#/cuisine?onglet=menus', '#/cuisine?onglet=recettes', '#/objectifs?vue=envies', '#/maison?onglet=menage', '#/maison?onglet=chantiers', '#/famille', '#/taches']) { await conjoint.goto(APP + h); await conjoint.waitForTimeout(150); const t = await conjoint.evaluate(() => [QG.route.name, document.getElementById('view').innerText]); assert.ok(h.includes(t[0]), h); assert.ok(!/agenda du salon|Freya Salon/i.test(t[1]), h); }
  await conjoint.goto(APP + '#/aujourdhui'); await conjoint.reload(); await conjoint.waitForTimeout(800); assert.ok((await menu(conjoint)).startsWith('Agenda'));
  if (process.argv[2]) await conjoint.screenshot({ path: process.argv[2] + '/membre.png', fullPage: true });
  await conjoint.waitForFunction(() => QG.sync.status.state === 'ok' && QG.sync.status.lastAt, null, { timeout: 15000 });
  console.log('   menu du conjoint réduit, le mien inchangé');

  // Agenda commun : je vois les siens avec sa couleur, le cadenas retire un rendez-vous de chez lui, mais pas de mes appareils
  await conjoint.evaluate(() => { const S = QG.store; S.state.events.push(S.normEvent({ id: 'foot', title: 'Foot', date: QG.U.today(), start: '12:15', end: '13:00', who: ['conjoint'] })); S.commit(); });
  await moi.waitForFunction(() => QG.store.event('foot'), null, { timeout: 15000 }); await moi.goto(APP + '#/agenda?vue=planner'); await moi.waitForTimeout(900);
  assert.ok((await moi.locator('.pl-ev', { hasText: 'Foot' }).first().getAttribute('style')).includes('#2F6BFF')); assert.strictEqual(await moi.locator('.pl-ev', { hasText: 'Surprise' }).count(), 1);
  if (process.argv[2]) await moi.screenshot({ path: process.argv[2] + '/commun.png', fullPage: true });
  await moi.evaluate(() => document.querySelector('.pl-who [data-id=conjoint]').click()); await moi.waitForTimeout(200); assert.strictEqual(await moi.locator('.pl-ev', { hasText: 'Kiné' }).count(), 0); await moi.evaluate(() => document.querySelector('.pl-who [data-id=tous]').click());
  await moi.goto(APP + '#/agenda?vue=semaine'); await moi.waitForTimeout(300); assert.strictEqual(await moi.locator('.week-ev.is-conflict', { hasText: 'Foot' }).count(), 0); if (process.argv[2]) await moi.screenshot({ path: process.argv[2] + '/commun-s.png' });
  await moi.evaluate(() => QG.eventEditor.open('foot')); assert.strictEqual(await moi.locator('.modal [name=lock]').count(), 0); await moi.evaluate(() => QG.ui.closeModal()); await moi.waitForTimeout(300);
  await moi.evaluate(() => QG.eventEditor.open('evp')); await moi.locator('.modal [name=lock]').check(); await moi.locator('.modal').getByRole('button', { name: 'Enregistrer', exact: true }).dispatchEvent('click');
  await conjoint.waitForFunction(() => !QG.store.event('evp'), null, { timeout: 15000 }); await conjoint.waitForTimeout(2500); assert.ok(await moi.evaluate(() => QG.store.event('evp').lock)); assert.ok(!(await conjoint.evaluate(() => QG.store.event('evp') || QG.store.event('evs') || QG.store.event('evf'))));
  await conjoint.goto(APP + '#/aujourdhui'); await conjoint.waitForTimeout(900); if (process.argv[2]) await conjoint.screenshot({ path: process.argv[2] + '/commun-m.png', fullPage: true });
  console.log('   agenda commun : couleurs, filtre, cadenas');

  // Batterie : créée une fois par moi, le conjoint retire un lundi, moi le voit et le total suit
  const evs = (p) => p.evaluate(() => QG.store.state.events.filter((e) => e.id === 'batterie').length);
  await conjoint.waitForFunction(() => QG.store.state.events.some((e) => e.id === 'batterie'), null, { timeout: 15000 }); assert.strictEqual(await evs(moi), 1); assert.strictEqual(await evs(conjoint), 1);
  const mois = await conjoint.evaluate(() => QG.U.addMonths(QG.U.today(), 1).slice(0, 7));
  await conjoint.goto(APP + '#/batterie?bmois=' + mois); await conjoint.locator('.drum-list li').first().getByRole('button', { name: 'Pas de séance' }).click(); await conjoint.locator('.drum-list li.is-off').waitFor();
  if (process.argv[2]) { await conjoint.waitForTimeout(4500); await conjoint.screenshot({ path: process.argv[2] + '/batterie-m.png' }); }
  await moi.waitForFunction(() => (QG.store.event('batterie').exceptions || []).length === 1, null, { timeout: 15000 });
  await moi.goto(APP + '#/finances?bmois=' + mois); await moi.locator('.drum-list li.is-off').waitFor(); await moi.locator('[data-change=drum-paid]').check();
  await conjoint.waitForFunction((m) => QG.store.state.drums.paid[m], mois, { timeout: 15000 });
  if (process.argv[2]) await moi.locator('.drum-card').screenshot({ path: process.argv[2] + '/batterie.png' });
  // Vacances scolaires : réglage de la carte par le conjoint, reçu par moi ; case de la fiche, avec zone obligatoire
  await conjoint.goto(APP + '#/batterie?bmois=2027-02'); await conjoint.locator('[data-change=drum-hol]').selectOption('A'); await moi.waitForFunction(() => ((QG.store.event('batterie').recurrence || {}).hol || {}).zone === 'A', null, { timeout: 15000 });
  const idees = (p) => p.evaluate(() => QG.store.state.tasks.filter((t) => t.id === 't-idees-posts').length); assert.deepStrictEqual([await idees(moi), await idees(conjoint)], [1, 0]);
  const fev = (p) => p.evaluate(() => QG.drums.month(QG.store.state, '2027-02').list.map((x) => x.date)); assert.ok(!(await fev(moi)).includes('2027-02-15')); assert.deepStrictEqual(await fev(moi), await fev(conjoint));
  if (process.argv[2]) { await conjoint.waitForTimeout(3500); await conjoint.screenshot({ path: process.argv[2] + '/hol-m.png', fullPage: true }); }
  await moi.evaluate(() => QG.eventEditor.open(null, { date: '2027-02-08' })); const md = moi.locator('.modal'); const ok = md.getByRole('button', { name: 'Enregistrer', exact: true });
  assert.ok(!(await md.locator('[name=recHol]').isVisible())); await md.locator('[name=title]').fill('Danse'); await md.locator('[name=recFreq]').selectOption('weekly'); await md.locator('[name=recHol]').check(); await ok.dispatchEvent('click'); assert.ok(await md.isVisible());
  await md.locator('[name=recZone]').selectOption('A'); if (process.argv[2]) await md.locator('.rec-hol').locator('..').screenshot({ path: process.argv[2] + '/hol-f.png' }); await ok.dispatchEvent('click');
  assert.deepStrictEqual(await moi.evaluate(() => ['08', '15', '22'].map((d) => QG.recur.eventsOn(QG.store.state, '2027-02-' + d).some((e) => e.title === 'Danse'))), [true, false, false]);
  console.log('   vacances scolaires : batterie et activité en pause');
  // Séance notée par le conjoint pour lui seul (agenda) ou ajoutée sur sa page : moi les voit toutes les deux
  await conjoint.evaluate(() => { const S = QG.store; S.state.events.push(S.normEvent({ id: 'dec7', title: 'Batterie', date: '2026-12-07', start: '17:30', end: '18:30', who: ['conjoint'] })); S.commit(); });
  await conjoint.goto(APP + '#/batterie?bmois=2026-12'); await conjoint.locator('[data-action=drum-add]').click(); await conjoint.locator('.modal [name=d]').fill('2026-12-14'); await conjoint.locator('.modal').getByRole('button', { name: 'Ajouter', exact: true }).dispatchEvent('click');   // le bandeau du simulateur couvre le bas de l'écran
  await moi.goto(APP + '#/finances?bmois=2026-12'); await moi.waitForFunction(() => document.querySelectorAll('.drum-list li').length === 2, null, { timeout: 15000 }); assert.ok((await moi.locator('.drum-card .horse-big').textContent()).startsWith('40'));
  await moi.evaluate(() => { const S = QG.store; S.state.events = S.state.events.filter((e) => e.id !== 'batterie'); S.commit(); }); await moi.waitForTimeout(2500); await moi.reload(); await moi.waitForTimeout(3000); assert.strictEqual(await evs(moi), 0);
  console.log('   batterie : absence et règlement partagés, suppression respectée');

  // le conjoint ajoute une tâche pour moi + coche les poubelles → moi reçoit, sans perdre ses tâches privées
  await conjoint.evaluate(() => { const S = QG.store; S.addTask({ title: 'Appeler le plombier', ownerId: 'moi', domainId: 'maison' }); const t = S.state.tasks.find((x) => x.title === 'Sortir les poubelles'); S.updateTask(t.id, { status: 'terminee', doneAt: new Date().toISOString() }); S.commit(); });
  await moi.waitForFunction(() => QG.store.state.tasks.some((t) => t.title === 'Appeler le plombier'), null, { timeout: 15000 });
  const ct = await titles(moi);
  assert.ok(ct.includes('Commander les gels') && ct.includes('Prendre RDV dermato'));
  console.log('6. moi reçoit la tâche de le conjoint ; ses tâches privées sont toujours là ; poubelles :', await moi.evaluate(() => QG.store.state.tasks.find((t) => t.title === 'Sortir les poubelles').status));

  // Menu ajouté par moi → le conjoint
  await moi.evaluate(() => { const S = QG.store; const d = QG.U.today(); S.state.kitchen.menus[d] = Object.assign({}, S.state.kitchen.menus[d], { diner: { free: 'Raclette (test)' } }); S.commit(); });
  await conjoint.waitForFunction(() => JSON.stringify(QG.store.state.kitchen.menus).includes('Raclette (test)'), null, { timeout: 15000 });
  await moi.evaluate(() => { const S = QG.store, k = S.state.kitchen; k.recipes.push(QG.kitchen.normRecipe({ id: 'rx', name: 'Chili' })); [1, 2, 3].forEach((i) => { const d = QG.U.addDays(QG.U.today(), i + 3); k.menus[d] = { diner: { type: 'recipe', recipeId: 'rx' } }; }); S.commit(); });
  await conjoint.waitForFunction(() => QG.store.state.tasks.some((t) => /Chili/.test(t.title)), null, { timeout: 15000 }); await conjoint.evaluate(() => { QG.store.addTask({ title: 'Autre chose', domainId: 'maison' }); }); await moi.waitForTimeout(4000);
  for (const p of [moi, conjoint]) assert.strictEqual(await p.evaluate(() => QG.store.state.tasks.filter((t) => /Chili/.test(t.title)).length), 3);
  console.log('7. Menu de moi reçu par le conjoint');

  // moi affiche le programme de le conjoint (changement de personne) : rien de privé ne doit partir
  await moi.evaluate(() => { QG.store.state.settings.currentPerson = 'conjoint'; QG.store.commit(); });
  await moi.waitForTimeout(2500);
  const foyerTasks = await moi.evaluate((c) => firebase.firestore().collection('foyers').doc(c).collection('parts').doc('tasks').get().then((d) => JSON.parse(d.data().json).map((t) => t.title)), code);
  assert.ok(!foyerTasks.includes('Prendre RDV dermato') && !foyerTasks.includes('Tâche sans domaine à moi') && !foyerTasks.includes('Commander les gels'));
  console.log('8. moi regarde le programme de le conjoint : l’espace commun contient', foyerTasks.length, 'tâches, aucune privée');
  await moi.evaluate(() => { QG.store.state.settings.currentPerson = 'moi'; QG.store.commit(); });

  // 2e appareil de moi
  const appareil2 = await device({ width: 390, height: 844 });
  await login(appareil2, 'in', 'moi@exemple.fr', 'petitephrase'); await appareil2.waitForFunction(() => QG.store.state.tasks.some((t) => t.title === 'Appeler le plombier') && QG.store.state.tasks.some((t) => t.title === 'Prendre RDV dermato'), null, { timeout: 20000 });
  console.log('9. 2e appareil de moi : privé + commun récupérés, personne =', await appareil2.evaluate(() => QG.store.state.settings.currentPerson));
  assert.ok(await appareil2.evaluate(() => QG.store.event('evp').lock && QG.store.event('evs') && QG.store.event('evf') && QG.store.event('foot')));
  await conjoint.goto(APP + '#/reglages'); await conjoint.waitForTimeout(500); await conjoint.locator('#s-famille').screenshot({ path: '/tmp/monqg-famille-conjoint.png' });
  console.log('erreurs JS :', errs.length ? errs : 'aucune'); await b.close();
})().catch((e) => { console.error('ÉCHEC', e.message); process.exit(1); });
