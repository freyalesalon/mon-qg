// Rejoindre l'espace famille avec une connexion lente ne doit jamais vider l'espace commun. Simulateur Firebase requis.
const { chromium } = require('playwright'); const assert = require('assert'); const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '..', '..', 'index.html'); const T = Date.now();
(async () => {
  const b = await chromium.launch(); let bad = 0, last;
  const device = async () => { const ctx = await b.newContext({ locale: 'fr-FR', timezoneId: 'Europe/Paris' }); const p = await ctx.newPage(); await p.goto(APP); await p.evaluate(() => { localStorage.setItem('monqg:emu', '1'); const s = JSON.parse(localStorage.getItem('monqg:data')); delete s.meta.firstRun; localStorage.setItem('monqg:data', JSON.stringify(s)); }); await p.reload(); await p.waitForTimeout(300); return p; };
  const ok = (p) => p.waitForFunction(() => QG.sync.status.state === 'ok' && QG.sync.status.lastAt, null, { timeout: 20000 });
  const count = (p) => p.evaluate(() => { const s = QG.store.state; return [s.projects.filter((x) => x.id === 'ch1').length, s.tasks.filter((t) => /^(Aspirateur|Peindre)$/.test(t.title)).length, s.kitchen.recipes.filter((r) => r.id === 'rr').length].join('-'); });
  const online = (p) => p.evaluate(() => firebase.firestore().collection('foyers').doc(QG.sync.code()).collection('parts').get().then((s) => { const o = {}; s.docs.forEach((d) => { o[d.id] = JSON.parse(d.data().json); }); return [o.projects.filter((x) => x.id === 'ch1').length, o.tasks.filter((t) => /^(Aspirateur|Peindre)$/.test(t.title)).length, o.kitchen.recipes.filter((r) => r.id === 'rr').length].join('-'); }));
  const run = async (lat, mode) => {
    const A = `a${lat}${mode}${T}@exemple.fr`, B = `b${lat}${mode}${T}@exemple.fr`;
    const moi = await device(); await moi.evaluate(() => { const S = QG.store; S.state.projects.push(S.normProject({ id: 'ch1', name: 'Salle de bain', domainId: 'maison', chantier: { room: 'Salle de bain' } })); S.addTask({ title: 'Peindre', domainId: 'maison', projectId: 'ch1' }); S.addTask({ title: 'Vitres', domainId: 'maison' }); S.addTask({ title: 'Aspirateur', domainId: 'maison', recurrence: { freq: 'weekly', interval: 1, weekdays: [6] } }); S.state.kitchen.recipes.push(QG.kitchen.normRecipe({ id: 'rr', name: 'Crêpes' })); S.commit(); });
    await moi.evaluate(([e]) => QG.sync.signUp(e, 'petitephrase'), [A]); await ok(moi); await moi.evaluate(() => QG.sync.createFoyer()); await moi.evaluate((e) => QG.sync.invite(e, 'conjoint'), B); const code = await moi.evaluate(() => QG.sync.code());
    const c = await device(); const cdp = await c.context().newCDPSession(c); await cdp.send('Network.enable');
    const slow = () => cdp.send('Network.emulateNetworkConditions', { offline: false, latency: lat, downloadThroughput: -1, uploadThroughput: -1 });
    if (mode === 'avec-code') { await slow(); await c.evaluate(([e, k]) => QG.sync.signUp(e, 'phraseduconjoint', k), [B, code]); } else { await c.evaluate(([e]) => QG.sync.signUp(e, 'phraseduconjoint'), [B]); await ok(c); await c.waitForTimeout(1500); await slow(); await c.evaluate((k) => QG.sync.join(k), code); }
    await c.waitForFunction(() => QG.sync.inFoyer() && QG.sync.status.state === 'ok', null, { timeout: 40000 }).catch(() => {}); await c.waitForTimeout(3500 + lat * 2);
    const r = [await online(moi), await count(moi), await count(c)]; const good = r.every((x) => x === '1-2-1'); if (!good) bad++;
    last = [moi, c];
    console.log(`${good ? 'ok   ' : 'PERDU'} ${mode}, latence ${lat} ms : en ligne ${r[0]}, chez moi ${r[1]}, chez le conjoint ${r[2]} ; copies chez moi : ${await moi.evaluate(() => QG.store.snapshots().map((s) => { const d = JSON.parse(s.data); return `${s.label} [${d.projects.filter((x) => x.id === 'ch1').length}]`; }).join(' / '))}`);
  };
  await Promise.all([run(0, 'apres'), run(700, 'apres'), run(1500, 'apres'), run(1500, 'avec-code')]);
  // Un appareil resté sur une ancienne version vide l'espace : les nôtres sont gardées et renvoyées.
  const [moi, c] = last; const wipe = (keepK) => c.evaluate((keepK) => { const db = firebase.firestore(), col = db.collection('foyers').doc(QG.sync.code()).collection('parts'), w = db.batch(); const e = QG.store.emptyState(); [['tasks', []], ['events', []], ['projects', []], ['kitchen', e.kitchen]].filter((x) => !(keepK && x[0] === 'kitchen')).forEach(([k, v]) => w.set(col.doc(k), { json: JSON.stringify(v), at: Date.now(), by: 'vieux' })); return w.commit(); }, keepK);
  await wipe(); await moi.waitForTimeout(5000); console.log('espace vidé par une ancienne version :', await online(moi), await count(moi), await count(c)); assert.deepStrictEqual([await online(moi), await count(moi), await count(c)], ['1-2-1', '1-2-1', '1-2-1']);
  // Données déjà perdues partout avant la mise à jour : reprises dans la copie de sécurité à l'ouverture, ajouts récents gardés.
  await moi.evaluate(() => { const S = QG.store; localStorage.removeItem('monqg:sync:rescued:' + QG.sync.status.user.uid); QG.sync.wiped = () => null; S.pushSnapshot('Avant une mise à jour venue d’un autre appareil'); });
  await c.evaluate(() => { QG.sync.wiped = () => null; }); await wipe(true); await moi.waitForFunction(() => !QG.store.state.projects.some((x) => x.id === 'ch1'), null, { timeout: 15000 });
  await moi.evaluate(() => { QG.store.addTask({ title: 'Ajoutée depuis', domainId: 'maison' }); }); await moi.waitForTimeout(2500); assert.strictEqual(await online(moi), '0-0-1');
  await moi.reload(); await moi.getByText('Données retrouvées').waitFor({ timeout: 15000 }); await moi.waitForTimeout(4500);
  const fin = [await online(moi), await count(moi), await count(c)]; console.log('reprise depuis la copie :', fin.join(' ')); assert.deepStrictEqual(fin, ['1-2-1', '1-2-1', '1-2-1']);
  assert.ok(await c.evaluate(() => QG.store.state.tasks.some((t) => t.title === 'Ajoutée depuis')));
  // Une suppression voulue n'est pas annulée, même après rechargement.
  await moi.evaluate(() => { QG.ui.closeModal(); const S = QG.store; S.state.projects = S.state.projects.filter((p) => p.id !== 'ch1'); S.commit(); }); await moi.waitForTimeout(3000); await moi.reload(); await moi.waitForTimeout(3000);
  assert.strictEqual(await online(moi), '0-2-1'); console.log('suppression voulue respectée');
  await b.close(); assert.strictEqual(bad, 0, `${bad} cas où l'espace commun a été vidé`);
})().catch((e) => { console.log('ÉCHEC', e.message); process.exit(1); });
