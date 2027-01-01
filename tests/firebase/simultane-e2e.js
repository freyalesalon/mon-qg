// Deux comptes (et deux appareils du même compte) modifient en même temps, puis l'un est hors connexion : rien ne se perd, rien ne revient.
const { chromium } = require('playwright');
const assert = require('assert');
const APP = 'file://' + require('path').join(__dirname, '../../index.html');
(async () => {
  const b = await chromium.launch(); const errs = [], T = Date.now(); const mail = (n) => `${n}${T}@exemple.fr`;
  const device = async () => { const ctx = await b.newContext({ locale: 'fr-FR', timezoneId: 'Europe/Paris' }); const p = await ctx.newPage(); p.ctx = ctx; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(APP); await p.evaluate(() => { localStorage.setItem('monqg:emu', '1'); const s = JSON.parse(localStorage.getItem('monqg:data')); delete s.meta.firstRun; s.events = []; s.tasks = []; localStorage.setItem('monqg:data', JSON.stringify(s)); }); await p.reload(); await p.waitForTimeout(600); return p; };
  const login = async (p, mode, email, code) => { await p.goto(APP + '#/reglages'); await p.fill('#sync-form [name=email]', email); await p.fill('#sync-form [name=pw]', 'petitephrase'); if (code) await p.fill('#sync-form [name=code]', code); await p.locator(`#sync-form button[data-mode=${mode}]`).click(); await p.waitForFunction(() => QG.sync.status.state === 'ok' && QG.sync.status.lastAt, null, { timeout: 20000 }); };
  const add = (p, ids) => p.evaluate((l) => { const S = QG.store; l.forEach((id) => S.state.events.push(S.normEvent({ id, title: id, date: '2027-03-01', who: [QG.sync.myRole()] }))); S.commit(); }, ids);
  const ids = (p) => p.evaluate(() => QG.store.state.events.filter((e) => /^z/.test(e.id)).map((e) => e.id + (e.location ? '=' + e.location : '')).sort().join());
  const all = async (ps, want, label) => { for (const p of ps) { try { await p.waitForFunction((w) => QG.store.state.events.filter((e) => /^z/.test(e.id)).map((e) => e.id + (e.location ? '=' + e.location : '')).sort().join() === w, want, { timeout: 15000 }); } catch (e) { throw new Error(`${label} : attendu ${want}, obtenu ${await ids(p)}`); } } console.log(label, ':', want); };
  const moi = await device(); await login(moi, 'up', mail('moi'));
  const code = await moi.evaluate(() => QG.sync.createFoyer().then(() => QG.sync.code())); await moi.evaluate((e) => QG.sync.invite(e, 'conjoint'), mail('conj'));
  const conj = await device(); await login(conj, 'up', mail('conj'), code); await conj.waitForFunction(() => QG.sync.inFoyer(), null, { timeout: 15000 });
  const moi2 = await device(); await login(moi2, 'in', mail('moi')); const ps = [moi, conj, moi2]; await moi.waitForTimeout(2500);
  await Promise.all(ps.map((p, i) => add(p, ['za' + i]))); await all(ps, 'za0,za1,za2', '1. ajouts au même moment');
  for (let i = 0; i < 3; i++) await Promise.all([add(moi, ['zb' + i]), add(conj, ['zc' + i])]); await all(ps, 'za0,za1,za2,zb0,zb1,zb2,zc0,zc1,zc2', '2. ajouts en rafale');
  await conj.ctx.setOffline(true); await conj.waitForTimeout(300);
  await conj.evaluate(() => { const S = QG.store; S.state.events = S.state.events.filter((e) => e.id !== 'zb0'); S.event('zc1').location = 'conj'; S.commit(); }); await add(conj, ['zoff']);
  await conj.evaluate(() => { const S = QG.store; S.state.kitchen.recipes.push(QG.kitchen.normRecipe({ id: 'rc', name: 'Tarte' })); S.commit(); });
  await moi.evaluate(() => { const S = QG.store; S.state.events = S.state.events.filter((e) => e.id !== 'zc0'); S.event('zb1').location = 'moi'; S.state.kitchen.recipes.push(QG.kitchen.normRecipe({ id: 'rm', name: 'Soupe' })); S.commit(); });
  await moi2.waitForFunction(() => !QG.store.event('zc0'), null, { timeout: 15000 }); await conj.ctx.setOffline(false);
  await all(ps, 'za0,za1,za2,zb1=moi,zb2,zc1=conj,zc2,zoff', '3. retour de connexion : ajouts, modifications et suppressions des deux');
  for (const p of ps) await p.waitForFunction(() => ['rc', 'rm'].every((id) => QG.store.state.kitchen.recipes.some((r) => r.id === id)), null, { timeout: 15000 }); console.log('4. recettes des deux gardées');
  // Plus rien ne part une fois tout le monde d'accord (pas de renvois sans fin)
  await moi.waitForTimeout(3000); const at = () => moi.evaluate((c) => firebase.firestore().collection('foyers').doc(c).collection('parts').get().then((s) => s.docs.map((d) => d.id + d.data().at).join()), code); const a1 = await at(); await moi.waitForTimeout(4000); assert.strictEqual(await at(), a1); console.log('5. calme après la fusion');
  await Promise.all(ps.map((p) => p.reload())); await moi.waitForTimeout(2500); await all(ps, 'za0,za1,za2,zb1=moi,zb2,zc1=conj,zc2,zoff', '6. après rechargement');
  assert.strictEqual(errs.join(), ''); await b.close();
})().catch((e) => { console.error('ÉCHEC', e.message); process.exit(1); });
