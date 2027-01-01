// Nos envies + finances privées, avec deux comptes de la même famille et un appareil resté sur l'ancienne version.
const { chromium } = require('playwright');
const assert = require('assert'); const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', '..', 'index.html');
(async () => {
  const b = await chromium.launch(); const errs = []; const tag = Date.now();
  const wait = (p, fn, a) => p.waitForFunction(fn, a, { timeout: 15000 });
  const device = async (vp) => { const ctx = await b.newContext({ viewport: vp || { width: 1300, height: 900 }, locale: 'fr-FR', timezoneId: 'Europe/Paris' }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(APP); await p.evaluate(() => { localStorage.setItem('monqg:emu', '1'); const s = JSON.parse(localStorage.getItem('monqg:data')); delete s.meta.firstRun; localStorage.setItem('monqg:data', JSON.stringify(s)); }); await p.reload(); await wait(p, () => QG.sync && QG.sync.status.state === 'off'); return p; };
  const M = `moi${tag}@exemple.fr`, C = `conjoint${tag}@exemple.fr`;
  const part = (p, kind, k) => p.evaluate(([kd, kk]) => (kd === 'f' ? firebase.firestore().collection('foyers').doc(QG.sync.code()) : firebase.firestore().collection('users').doc(QG.sync.status.user.uid)).collection('parts').doc(kk).get({ source: 'server' }).then((d) => (d.exists ? d.data().json : null)), [kind, k]);

  const moi = await device();
  await moi.evaluate(() => { const S = QG.store; S.state.finance.sheetUrl = 'https://docs.google.com/prive'; S.state.settings.horse.price = 17; QG.wishes.add(S.state, 'livres', 'Livre de moi', 'moi'); QG.wishes.add(S.state, 'cadeaux', 'Cadeau secret', 'moi'); S.commit(); });
  await moi.evaluate((m) => QG.sync.signUp(m, 'petitephrase'), M); await wait(moi, () => QG.sync.status.state === 'ok' && QG.sync.status.lastAt);
  await moi.evaluate(() => QG.sync.createFoyer()); await wait(moi, () => QG.sync.foyer); const code = await moi.evaluate(() => QG.sync.code());
  await moi.evaluate((c) => QG.sync.invite(c, 'conjoint'), C);
  const conj = await device({ width: 390, height: 844 });
  await conj.evaluate(([m, c]) => QG.sync.signUp(m, 'autrephrase', c), [C, code]);
  await wait(conj, () => QG.sync.inFoyer() && QG.store.state.famWishes.items.some((x) => x.text === 'Livre de moi'));
  assert.ok(!(await conj.evaluate(() => JSON.stringify(QG.store.state))).includes('Cadeau secret'));
  const foyer = await moi.evaluate((c) => firebase.firestore().collection('foyers').doc(c).collection('parts').get({ source: 'server' }).then((q) => q.docs.map((d) => d.id + d.data().json).join()), code);
  assert.ok(!/Cadeau secret|google\.com\/prive|"horse"/.test(foyer)); assert.ok(!(await conj.evaluate(() => JSON.stringify(QG.store.state))).includes('google.com/prive'));
  console.log('1. Envie commune reçue ; cadeau, lien Google Sheets et cheval absents de l’espace commun');

  await Promise.all([moi, conj].map((p, i) => p.evaluate((n) => { QG.wishes.add(QG.store.state, 'restos', 'Resto ' + n, n ? 'conjoint' : 'moi'); QG.store.commit(); }, i)));
  for (const p of [moi, conj]) await wait(p, () => ['Resto 0', 'Resto 1'].every((t) => QG.store.state.famWishes.items.some((x) => x.text === t)));
  await conj.evaluate(() => { const S = QG.store; QG.wishes.remove(S.state, S.state.famWishes.items.find((x) => x.text === 'Resto 0')); S.commit(); });
  await wait(moi, () => !QG.store.state.famWishes.items.some((x) => x.text === 'Resto 0'));
  console.log('2. Ajouts simultanés gardés des deux côtés ; suppression transmise');

  // Espace créé avec la v3.21 : finances et cheval encore communs, et le conjoint en a une copie.
  const sim = () => Promise.all([moi, conj].map((p) => p.evaluate(() => { const u = QG.sync.status.user.uid, k = 'monqg:sync:hashes:' + u; const h = JSON.parse(localStorage.getItem(k)); h['f/finance'] = 'ancien'; delete h['u/finance']; localStorage.setItem(k, JSON.stringify(h)); const s = JSON.parse(localStorage.getItem('monqg:data')); s.finance.sheetUrl = 'https://docs.google.com/prive'; localStorage.setItem('monqg:data', JSON.stringify(s)); })));
  await moi.evaluate((c) => firebase.firestore().collection('foyers').doc(c).collection('parts').doc('finance').set({ json: JSON.stringify({ sheetUrl: 'https://docs.google.com/prive' }), at: 1, by: 'x' }), code);
  await sim(); await conj.reload(); await moi.reload();
  for (const p of [moi, conj]) await wait(p, () => QG.sync.status.state === 'ok' && QG.sync.status.lastAt);
  await moi.waitForTimeout(3500);
  assert.strictEqual(await part(moi, 'f', 'finance'), null); assert.ok((await part(moi, 'u', 'finance')).includes('google.com/prive'));
  assert.strictEqual(await conj.evaluate(() => QG.store.state.finance.sheetUrl), ''); assert.ok(!(await part(conj, 'u', 'finance')).includes('prive'));
  assert.strictEqual(await moi.evaluate(() => QG.store.state.settings.horse.price), 17);
  console.log('3. Passage depuis la v3.21 : finances gardées chez moi, retirées du commun et de l’autre appareil');

  // Une ancienne version rajoute deux fiches enfants : nettoyées, sans échange sans fin.
  await moi.evaluate((c) => { const r = firebase.firestore().collection('foyers').doc(c).collection('parts').doc('settings'); return r.get().then((d) => { const s = JSON.parse(d.data().json); s.people = s.people.concat([{ id: 'k1', name: s.people[2].name, kid: true }, { id: 'k2', name: s.people[3].name, kid: true }]); s.horse = { price: 99 }; window.__sale = JSON.stringify(s); return r.set({ json: window.__sale, at: Date.now() + 1000, by: 'ancien' }); }); }, code);
  await moi.waitForTimeout(4000);
  for (const p of [moi, conj]) assert.strictEqual(await p.evaluate(() => QG.store.state.settings.people.length), 4);
  assert.strictEqual(await moi.evaluate(() => QG.store.state.settings.horse.price), 17);
  assert.strictEqual(await part(moi, 'f', 'settings'), await moi.evaluate(() => window.__sale), 'pas de renvoi en boucle');
  console.log('4. Doublons venus d’une ancienne version : 4 personnes partout, aucun renvoi en boucle');

  // Nouvel appareil de moi
  const tel = await device({ width: 390, height: 844 });
  await tel.evaluate((m) => QG.sync.signIn(m, 'petitephrase'), M); await wait(tel, () => QG.sync.status.state === 'ok' && QG.sync.status.lastAt && QG.store.state.wishes.items.length);
  assert.ok(await tel.evaluate(() => { const s = QG.store.state; return s.wishes.items[0].text === 'Cadeau secret' && s.finance.sheetUrl.includes('prive') && s.settings.horse.price === 17 && s.settings.people.length === 4 && s.famWishes.items.some((x) => x.text === 'Resto 1'); }));
  console.log('5. Nouvel appareil de moi : tout retrouvé, privé et commun');

  // Horaires de travail : le conjoint voit la plage, jamais le détail ; et un prénom en minuscules survit à la synchro.
  await moi.evaluate(() => { const S = QG.store; const d = QG.U.addDays(QG.U.today(), 1); S.state.events = S.state.events.filter((e) => e.date !== d && !e.recurrence); S.state.settings.idMap = Object.assign({}, S.state.settings.idMap, { zoe: 'moi' }); S.person('moi').name = 'zoe';
    S.state.events.push(S.normEvent({ id: 'w1', title: 'Cliente Confidentielle', date: d, start: '09:30', end: '11:00', domainId: 'freya-salon', who: ['moi'] }), S.normEvent({ id: 'w2', title: 'Cliente Confidentielle', date: d, start: '15:00', end: '17:30', domainId: 'freya-salon', who: ['moi'] })); S.commit(); });
  await wait(conj, () => QG.workHours.on(QG.store.state, QG.U.addDays(QG.U.today(), 1), 'conjoint').some((x) => x.name === 'zoe' && x.text === 'travaille de 9 h 30 à 17 h 30'));
  await moi.evaluate(() => { const S = QG.store; QG.insta.add(S.state, [{ c: 'PRIVE123', k: 'p', by: 'x', t: 'Confidentielle', col: '', at: 1 }]); S.state.wellbeing.evening = { moi: { on: true, items: ['Confidentielle'], done: {} } }; S.state.wellbeing.moves = { moi: { on: true, log: { '2027-01-01': { renfo: 1 } } } }; S.commit(); });
  await wait(tel, () => QG.store.state.insta.items.some((x) => x.c === 'PRIVE123'));
  await tel.waitForTimeout(2500); for (const p of [moi, tel, conj]) assert.strictEqual(await p.evaluate(() => QG.store.personName('moi')), 'zoe');
  assert.ok(!/Confidentielle|PRIVE123/.test(await conj.evaluate(() => JSON.stringify(QG.store.state))));
  await conj.evaluate(() => { location.hash = '#/aujourdhui?semaine=' + QG.U.addDays(QG.U.today(), 1); }); await conj.locator('.pl-day .wh', { hasText: '9 h 30 à 17 h 30' }).waitFor({ timeout: 5000 });
  if (process.argv[2]) await conj.locator('.pl-day', { has: conj.locator('.wh', { hasText: '9 h 30 à 17 h 30' }) }).screenshot({ path: process.argv[2] + '/horaires.png' });
  await conj.evaluate(() => QG.eventEditor.open(null, { date: QG.U.addDays(QG.U.today(), 1) })); await conj.locator('.wh-hint', { hasText: 'travaille de 9 h 30' }).waitFor({ timeout: 5000 });
  if (process.argv[2]) await conj.screenshot({ path: process.argv[2] + '/rdv.png' });
  await conj.evaluate(() => { QG.ui.closeModal(); const S = QG.store; S.state.events.push(S.normEvent({ id: 'duo', title: 'Dîner en amoureux', date: QG.U.addDays(QG.U.today(), 1), start: '20:00', end: '22:00', who: ['conjoint', 'moi'] })); S.commit(); });
  await wait(moi, () => QG.store.state.events.some((e) => e.id === 'duo'));
  console.log('6. Horaires visibles sans détail, rendez-vous à deux reçu, prénom en minuscules intact partout');
  console.log('erreurs JS :', errs.length ? errs : 'aucune'); await b.close(); if (errs.length) process.exit(1);
})().catch((e) => { console.error('ÉCHEC', e.message); process.exit(1); });
