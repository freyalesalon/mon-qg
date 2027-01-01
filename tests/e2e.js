// Parcours réels dans un navigateur (Chromium) : node tests/e2e.js [dossier-captures]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('assert');

const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const SHOTS = process.argv[2];
let passed = 0, failed = 0;
async function step(name, fn) {
  if (process.env.E2E_ONLY && passed + failed && !name.includes(process.env.E2E_ONLY)) return;   // un seul parcours, pour mettre au point
  try { await fn(); passed++; console.log('  ✓ ' + name); } catch (e) {
    failed++; console.log('  ✗ ' + name + '\n    ' + e.message.split('\n')[0]);
    // Un échec laisse souvent une fenêtre ouverte, qui bloquerait tous les parcours suivants : on recharge la page.
    if (process.env.E2E_DEBUG && global.__page) { console.log('    (détail) ' + e.message.split('\n').slice(0, 4).join(' | ')); try { await global.__page.screenshot({ path: require('path').join(SHOTS || os.tmpdir(), 'fail-') + passed + '-' + failed + '.png' }); } catch (_) {} }
    if (global.__page) { try { await global.__page.reload(); } catch (_) { /* rien */ } }
  }
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monqg-'));
  const errors = [];
  const open = async (viewport = { width: 1366, height: 900 }) => {
    const ctx = await chromium.launchPersistentContext(dir, { viewport, locale: 'fr-FR', timezoneId: 'Europe/Paris', acceptDownloads: true });
    const page = ctx.pages()[0] || await ctx.newPage();
    global.__page = page;
    if (process.env.E2E_ONLY) page.setDefaultTimeout(5000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL);
    await page.waitForTimeout(400);
    return { ctx, page };
  };
  let { ctx, page } = await open();

  await step('premier lancement : message d’accueil et données d’exemple', async () => {
    await page.getByRole('dialog').getByText('Bienvenue dans Mon QG').waitFor();
    await page.getByRole('button', { name: "C'est parti" }).click();
    assert.ok(await page.evaluate(() => QG.store.demoCount()) > 3);
    await page.locator('.home2 .hc-book .pl-day.is-today').waitFor();
  });

  await step('ajout rapide avec le titre seul → dans les tâches à faire, sans « À classer »', async () => {
    await page.locator('.fab').click();
    await page.getByLabel("Qu'as-tu en tête ?").fill('Appeler le comptable');
    await page.getByLabel("Qu'as-tu en tête ?").press('Enter');
    await page.goto(URL + '#/taches');
    await page.getByRole('button', { name: 'Appeler le comptable', exact: true }).first().waitFor();
    assert.strictEqual(await page.locator('.group-tosort, .tcol-tosort, .tst-sort').count(), 0);
    // Ajout avec domaine et taille d'un clic (pastilles), puis 2e clic = décocher
    await page.locator('.fab').click();
    const q = page.getByRole('dialog');
    await q.getByLabel("Qu'as-tu en tête ?").fill('Aller chercher les colis');
    await q.locator('.tq-dom[title="Famille"]').click();
    await q.locator('label[title^="Rapide"]').click();
    await q.locator('label[title^="Moyenne"]').click();
    await q.locator('label[title^="Moyenne"]').click();
    await q.getByRole('button', { name: 'Ajouter', exact: true }).click();
    const colis = await page.evaluate(() => QG.store.state.tasks.find((t) => t.title === 'Aller chercher les colis'));
    assert.strictEqual(colis.domainId, 'famille');
    assert.strictEqual(colis.size, null, 'la taille décochée au 2e clic');
    // Date et étoile dès la saisie
    await page.locator('.fab').click();
    const q2 = page.getByRole('dialog');
    await q2.getByLabel("Qu'as-tu en tête ?").fill('Payer la cantine');
    await q2.locator('label[title="Demain"]').click();
    assert.strictEqual(await q2.locator('label[title="Importante"]').count(), 0, 'plus de bouton « importante »');
    await q2.getByRole('button', { name: 'Ajouter', exact: true }).click();
    const cant = await page.evaluate(() => QG.store.state.tasks.find((t) => t.title === 'Payer la cantine'));
    assert.strictEqual(cant.plannedDate, await page.evaluate(() => QG.U.addDays(QG.U.today(), 1)));
    await page.locator('.fab').click();
    const q3 = page.getByRole('dialog');
    await q3.getByLabel("Qu'as-tu en tête ?").fill('Tâche étoilée');
    await q3.locator('label[title="Dans mes 3 priorités du jour"]').click();
    await q3.getByRole('button', { name: 'Ajouter', exact: true }).click();
    const star = await page.evaluate(() => QG.store.state.tasks.find((t) => t.title === 'Tâche étoilée'));
    assert.strictEqual(star.plannedDate, await page.evaluate(() => QG.U.today()));
  });

  await step('modifier une tâche (domaine, échéance, taille, sous-tâche)', async () => {
    await page.getByRole('button', { name: 'Appeler le comptable', exact: true }).click();
    const d = page.getByRole('dialog');
    await d.locator('[name=domainId]').selectOption('finances');
    await d.locator('[name=dueDate]').fill('2026-12-31');
    await d.locator('.size-pick', { hasText: 'Moyenne' }).click();
    await d.locator('#new-sub').fill('Préparer les questions');
    await d.locator('#new-sub').press('Enter');
    await d.getByRole('button', { name: 'Enregistrer' }).click();
    await page.goto(URL + '#/taches?vue=liste');
    const row = page.locator('.task-row', { hasText: 'Appeler le comptable' });
    await row.getByText('Finances').waitFor();
    await row.getByText('0/1 étapes').waitFor();
    await row.locator('.chip-size-moyenne').waitFor();
  });

  await step('persistance après fermeture complète du navigateur', async () => {
    await ctx.close();
    ({ ctx, page } = await open());
    await page.goto(URL + '#/taches?vue=liste');
    await page.getByRole('button', { name: 'Appeler le comptable', exact: true }).waitFor();
  });

  await step('terminer puis annuler', async () => {
    await page.goto(URL + '#/taches?vue=liste');
    const row = page.locator('.task-row', { hasText: 'Appeler le comptable' });
    await row.locator('.check-btn').click();
    await page.goto(URL + '#/taches?onglet=terminees');
    await page.getByRole('button', { name: 'Appeler le comptable', exact: true }).waitFor();
    await page.locator('.task-row', { hasText: 'Appeler le comptable' }).locator('.check-btn').click();
    await page.goto(URL + '#/taches?vue=liste');
    await page.getByRole('button', { name: 'Appeler le comptable', exact: true }).waitFor();
  });

  await step('tableau des tâches : colonnes sans « À classer », carte en icônes', async () => {
    await page.goto(URL + '#/taches?vue=colonnes');
    await page.locator('.tboard .tcol-today').waitFor();
    await page.locator('#capture-form input[name=title]').fill('Trier les factures');
    await page.locator('#capture-form input[name=title]').press('Enter');
    await page.locator('.tcard', { hasText: 'Trier les factures' }).waitFor();
    assert.strictEqual(await page.locator('.tcol-tosort').count(), 0);
    assert.strictEqual(await page.evaluate(() => QG.store.state.tasks.find((x) => x.title === 'Trier les factures').domainId), null);
    // saisie en bulles : domaine + demain
    await page.locator('#capture-form input[name=title]').fill('Ranger le garage');
    await page.locator('#capture-form .tq-dom[title="Maison et travaux"]').click();
    await page.locator('#capture-form label[title="Demain"]').click();
    await page.locator('#capture-form .tq-go').click();
    const g = await page.evaluate(() => QG.store.state.tasks.find((x) => x.title === 'Ranger le garage'));
    assert.strictEqual(g.domainId, 'maison');
    assert.strictEqual(g.plannedDate, await page.evaluate(() => QG.U.addDays(QG.U.today(), 1)));
    await page.locator('.tcol-week .tcard', { hasText: 'Ranger le garage' }).waitFor();
  });

  await step('supprimer une tâche (avec confirmation)', async () => {
    await page.goto(URL + '#/taches?vue=liste');
    await page.locator('.task-row', { hasText: 'Appeler le comptable' }).getByRole('button', { name: "Plus d'actions" }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
    await page.waitForTimeout(150);
    assert.strictEqual(await page.getByRole('button', { name: 'Appeler le comptable', exact: true }).count(), 0);
  });

  await step('agenda : conflit horaire signalé à l’enregistrement', async () => {
    const today = await page.evaluate(() => QG.U.today());
    await page.evaluate((d) => { QG.store.state.events.push(QG.store.normEvent({ title: 'RDV existant', date: d, start: '20:00', end: '21:00', who: ['moi'] })); QG.store.commit(); }, today);
    await page.goto(URL + `#/agenda?vue=jour&date=${today}`);
    await page.getByRole('button', { name: 'Rendez-vous' }).click();
    const d = page.getByRole('dialog');
    await d.locator('[name=title]').fill('RDV en conflit');
    const pick = async (scope, name, hh, mm) => { const w = scope.locator(`.tpick:has([name=${name}])`); await w.locator('[data-tp=h]').selectOption(hh); await w.locator('[data-tp=m]').selectOption(mm); };
    await pick(d, 'start', '20', '30');
    await pick(d, 'end', '21', '30');
    await d.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('dialog').getByText('Conflit horaire').waitFor();
    await page.getByRole('button', { name: 'Enregistrer quand même' }).click();
    await page.locator('.hint-warn', { hasText: 'Conflit horaire' }).waitFor();
  });

  await step('accueil : programme calculé, rendez-vous fixes intacts, explications visibles', async () => {
    await page.goto(URL + '#/aujourdhui');
    await page.locator('.hc-book .pl-day.is-today').waitFor();
    if (await page.locator('.stories').count()) throw new Error('les ronds stories ne doivent plus être sur l’accueil');
    const ok = await page.evaluate(() => {
      const st = QG.store.state; const d = QG.U.today();
      const plan = st.plans[QG.planner.key(d, 'moi')];
      const evs = QG.recur.eventsOn(st, d, 'moi').filter((e) => !e.allDay);
      return plan.items.filter((i) => i.type === 'task').every((i) => evs.every((e) => !(QG.U.toMin(i.start) < QG.U.toMin(e.end) && QG.U.toMin(e.start) < QG.U.toMin(i.end))));
    });
    assert.ok(ok, 'une tâche chevauche un rendez-vous');
  });

  await step('imprévu : temps bloqué et programme réorganisé', async () => {
    await page.evaluate(() => QG.actions['plan-imprevu']());   // plus de bouton sur l'accueil (retiré à la demande)
    await page.getByRole('dialog').getByRole('button', { name: '30 min' }).click();
    const n = await page.evaluate(() => QG.store.state.events.filter((e) => e.title === 'Imprévu').length);
    assert.strictEqual(n, 1);
  });

  await step('3 priorités : maximum respecté', async () => {
    await page.goto(URL + '#/taches');
    const stars = page.getByRole('button', { name: 'Ajouter à mes 3 priorités du jour' });
    for (let i = 0; i < 4; i++) { await stars.first().click(); await page.waitForTimeout(80); }
    const n = await page.evaluate(() => QG.store.state.tasks.filter((t) => t.starDate === QG.U.today() && t.ownerId === 'moi').length);
    assert.strictEqual(n, 3);
  });

  await step('objectif : création avec étapes, ajout sur la carte, cocher, planifier', async () => {
    await page.goto(URL + '#/objectifs');
    await page.getByRole('button', { name: 'Nouvel objectif' }).click();
    const d = page.getByRole('dialog');
    await d.locator('[name=name]').fill('Objectif test');
    await d.locator('[name=steps]').fill('Étape une\nÉtape deux');
    await d.getByRole('button', { name: 'Enregistrer' }).click();
    const card = page.locator('.project-card', { hasText: 'Objectif test' });
    await card.locator('.step.is-next', { hasText: 'Étape une' }).waitFor();
    await card.locator('.step-add input').fill('Étape trois'); await card.locator('.step-add input').press('Enter');
    await card.getByText('Étape trois').waitFor();
    await card.getByRole('button', { name: 'Cocher : Étape une' }).click();
    await card.getByText('1/3 étapes').waitFor();
    await card.locator('.step.is-next', { hasText: 'Étape deux' }).waitFor();
    await card.locator('.step', { hasText: 'Étape deux' }).getByRole('button', { name: 'Planifier' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Demain/ }).click();
    const planned = await page.evaluate(() => (QG.store.state.tasks.find((t) => t.title === 'Étape deux') || {}).plannedDate);
    assert.ok(planned, 'étape planifiée');
  });

  await step('phase 2 : rendez-vous fait avec tarif → chiffres du salon ; pesée notée', async () => {
    // Un rendez-vous pro aujourd'hui, quel que soit le jour de la semaine où le test tourne.
    const evId = await page.evaluate(() => { const S = QG.store; const e = S.normEvent({ title: 'Cliente test', date: QG.U.today(), start: '08:00', end: '09:00', domainId: 'freya-salon', who: ['moi'] }); S.state.events.push(e); S.commit(); return e.id; });
    await page.goto(URL + '#/aujourdhui');
    const before = await page.evaluate(() => QG.business.month(QG.store.state, 'freya-salon', QG.U.today().slice(0, 7)).revenue);
    // Dans la fiche du rendez-vous : case Pro cochée, 2 règlements (moitié espèces, moitié CB), un seul bouton.
    await page.locator(`.hc-book .pl-ev [data-id="${evId}"]`).click();
    const d = page.getByRole('dialog');
    assert.ok(await d.locator('[name=isPro]').isChecked());
    await d.locator('[name=pay1Amount]').fill('30');
    await d.locator('[name=pay1Mode]').selectOption('especes');
    await d.locator('[data-pay-add]').click();
    await d.locator('[name=pay2Amount]').fill('35');
    await d.locator('[name=pay2Mode]').selectOption('cb');
    await d.getByText('Total : 65 €').waitFor();
    await d.getByRole('button', { name: 'Enregistrer' }).click();
    await page.waitForFunction((id) => QG.store.eventDone(id, QG.U.today()), evId);
    const after = await page.evaluate(() => QG.business.month(QG.store.state, 'freya-salon', QG.U.today().slice(0, 7)).revenue);
    assert.strictEqual(after, before + 65);
    await page.goto(URL + '#/bienetre');
    await page.locator('.weight-card [name=kg]').fill('64,2');
    await page.locator('.weight-card').getByRole('button', { name: 'Noter' }).click();
    const kg = await page.evaluate(() => QG.store.state.wellbeing.weights.moi[QG.U.today()].kg);
    assert.strictEqual(kg, 64.2);
    // Journal des repas retiré (v3.15) : il ne doit plus apparaître dans Bien-être.
    assert.strictEqual(await page.locator('[data-food-meal]').count(), 0, 'journal des repas retiré');
    await page.goto(URL + '#/bienetre');
    // Nouveau rendez-vous pro : fin calée 1 h 30 après le début, cliente reprise du titre
    await page.goto(URL + '#/agenda?vue=semaine');
    await page.locator('[data-action=event-new]').first().click();
    const nd = page.getByRole('dialog');
    await nd.locator('[name=title]').fill('Inès remplissage');
    await nd.locator('[name=isPro]').check();
    const sw = nd.locator('.tpick:has([name=start])');
    await sw.locator('[data-tp=h]').selectOption('14'); await sw.locator('[data-tp=m]').selectOption('00');
    assert.strictEqual(await nd.locator('[name=end]').inputValue(), '15:30');
    assert.strictEqual(await nd.locator('[name=client]').inputValue(), 'Inès remplissage');
    await sw.locator('[data-tp=m]').selectOption('15');
    assert.strictEqual(await nd.locator('[name=start]').inputValue(), '14:15', 'minutes libres (de 5 en 5)');
    await page.keyboard.press('Escape');
  });

  await step('réseaux : publication créée dans un créneau, tâches de préparation, validation explicite', async () => {
    await page.goto(URL + '#/freya?onglet=reseaux');
    await page.locator('[data-action=post-new][data-date]').first().click();
    const d = page.getByRole('dialog');
    await d.locator('[name=subject]').fill('Test réseaux');
    await d.locator('.chip-radio', { hasText: 'Reel' }).click();
    await d.locator('[name=shots]').fill('Plan A\nPlan B');
    await d.getByRole('button', { name: 'Enregistrer' }).click();
    const p = await page.evaluate(() => { const x = QG.store.state.posts.find((y) => y.subject === 'Test réseaux'); return { v: x.validated, n: QG.store.postTasks(x.id).length, id: x.id, mon: QG.store.postTasks(x.id).some((t) => QG.U.weekday(t.plannedDate) === 1) }; });
    assert.strictEqual(p.v, false, 'jamais validée sans clic');
    assert.strictEqual(p.n, 3); assert.strictEqual(p.mon, false);
    await page.locator(`.slot:has([data-id="${p.id}"]) [data-action=post-validate]`).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Je valide' }).click();
    assert.strictEqual(await page.evaluate((id) => QG.store.post(id).validated, p.id), true);
    // Consigne pour l'IA : générée d'après le rythme (mercredi, vendredi)
    await page.getByRole('button', { name: 'Consigne pour mon IA' }).click();
    const txt = await page.locator('.prompt-box').inputValue();
    assert.ok(txt.includes('Mercredi : Expertise ou formation') && txt.includes('Vendredi : Salon et clientèle locale') && txt.includes('"publications"'));
    await page.keyboard.press('Escape');
    // Rythme : retirer un jour
    await page.getByRole('button', { name: 'Rythme' }).click();
    await page.locator('.rhythm-row [data-rh-del]').last().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
    assert.strictEqual(await page.evaluate(() => QG.store.state.settings.editorial.rhythm.length), 1);
  });

  await step('banque d’idées : idée sans date, placée en un clic ; « ça a bien marché » et variante', async () => {
    await page.goto(URL + '#/freya?onglet=reseaux');
    const f = page.locator('[data-idea-form]');
    await f.locator('[name=subject]').fill('Idée e2e');
    await f.getByRole('button', { name: 'Ajouter' }).click();
    await page.locator('.idea', { hasText: 'Idée e2e' }).waitFor();
    let x = await page.evaluate(() => { const p = QG.store.state.posts.find((y) => y.subject === 'Idée e2e'); return { date: p.date, n: QG.store.postTasks(p.id).length }; });
    assert.strictEqual(x.date, null); assert.strictEqual(x.n, 0);
    await page.locator('.idea', { hasText: 'Idée e2e' }).getByRole('button', { name: 'Placer' }).click();
    const d = page.getByRole('dialog');
    await d.locator('[name=other]').fill('2027-01-20');
    await d.getByRole('button', { name: 'Placer à cette date' }).click();
    x = await page.evaluate(() => { const p = QG.store.state.posts.find((y) => y.subject === 'Idée e2e'); return { date: p.date, n: QG.store.postTasks(p.id).length }; });
    assert.strictEqual(x.date, '2027-01-20'); assert.ok(x.n >= 2);
    // Gagnant + variante (sur une publication passée)
    const id = await page.evaluate(() => { const p = QG.store.normPost({ subject: 'Ancien post e2e', date: QG.U.addDays(QG.U.today(), -4) }); QG.store.state.posts.push(p); QG.store.commit(); return p.id; });
    await page.locator(`.pub-row:has([data-id="${id}"]) .win-btn`).click();
    await page.locator(`.pub-row:has([data-id="${id}"]) [data-action=post-variant]`).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click();
    const v = await page.evaluate((id) => QG.store.state.posts.filter((p) => p.variantOf === id).map((p) => p.date), id);
    assert.strictEqual(JSON.stringify(v), '[null]');
    await page.getByRole('button', { name: 'Consigne pour mon IA' }).click();
    assert.ok((await page.locator('.prompt-box').inputValue()).includes('Ancien post e2e'));
    await page.keyboard.press('Escape');
  });

  await step('mode de la semaine : bouton vacances (aller-retour), prévu à l’avance', async () => {
    await page.goto(URL + '#/');
    await page.locator('.hb-modes [data-mode=vacances]').click();
    assert.strictEqual(await page.evaluate(() => QG.planner.weekMode(QG.store.state, QG.U.today(), 'moi')), 'vacances');
    assert.strictEqual(await page.locator('.pc.is-suggested').count(), 0, 'pas de priorité suggérée en vacances');
    await page.locator('.hb-modes [data-mode=normale]').click();
    await page.evaluate(() => QG.actions['week-modes-next']());   // plus de bouton sur l'accueil : seul « Vacances » y reste
    await page.getByRole('dialog').locator('.wm-chip.wm-chargee').first().click();
    const k = await page.evaluate(() => QG.planner.weekMode(QG.store.state, QG.U.addDays(QG.U.today(), 7), 'moi'));
    assert.strictEqual(k, 'chargee');
    await page.keyboard.press('Escape');
  });

  let backupPath;
  await step('export d’une sauvegarde', async () => {
    await page.goto(URL + '#/reglages');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exporter une sauvegarde' }).click()]);
    backupPath = path.join(dir, 'sauvegarde.json');
    await dl.saveAs(backupPath);
    const data = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    assert.strictEqual(data.format, 'mon-qg');
    assert.ok(data.tasks.length > 10);
  });

  await step('suppression des données fictives, données réelles conservées', async () => {
    await page.getByRole('button', { name: 'Supprimer toutes les données fictives' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Supprimer les exemples' }).click();
    const r = await page.evaluate(() => ({ demo: QG.store.demoCount(), real: QG.store.state.projects.some((p) => p.name === 'Objectif test') }));
    assert.strictEqual(r.demo, 0); assert.ok(r.real);
  });

  await step('restauration complète depuis la sauvegarde (avec aperçu)', async () => {
    await page.locator('#import-file').setInputFiles(backupPath);
    await page.getByRole('dialog').getByText('Aperçu de l’import').waitFor();
    await page.getByRole('button', { name: 'Remplacer toutes mes données' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remplacer' }).click();
    const demo = await page.evaluate(() => QG.store.demoCount());
    assert.ok(demo > 0);
    assert.ok(await page.evaluate(() => QG.store.snapshots().length >= 2));
  });

  await step('import d’un fichier « IA » : doublon décoché, erreur signalée', async () => {
    const f = path.join(dir, 'ia.json');
    fs.writeFileSync(f, JSON.stringify({ tasks: [{ titre: 'Objectif test étape', domaine: 'Famille' }, { titre: 'Étape une' }, { description: 'pas de titre' }] }));
    await page.locator('#import-file').setInputFiles(f);
    const d = page.getByRole('dialog');
    await d.getByText('Doublon possible').waitFor();
    await d.getByText('Erreur', { exact: true }).waitFor();
    const before = await page.evaluate(() => QG.store.state.tasks.length);
    await d.getByRole('button', { name: 'Ajouter les éléments cochés' }).click();
    const after = await page.evaluate(() => QG.store.state.tasks.length);
    assert.strictEqual(after, before + 1);
  });

  await step('bien-être : un clic sur un smiley, règles commencées puis terminées', async () => {
    await page.goto(URL + '#/bienetre');
    await page.getByRole('group', { name: /Comment s'est passée/ }).getByRole('button', { name: 'bien', exact: true }).click();
    const mood = await page.evaluate(() => QG.store.state.wellbeing.moods.moi[QG.U.today()]);
    assert.strictEqual(mood.score, 4);
    await page.locator('.mood-note').fill('Belle journée');
    await page.locator('.mood-note').press('Tab');
    assert.strictEqual(await page.evaluate(() => QG.store.state.wellbeing.moods.moi[QG.U.today()].note), 'Belle journée');
    await page.getByRole('button', { name: 'Mes règles ont commencé' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByText(/Jour 1 de tes règles/).waitFor();
    await page.getByRole('button', { name: 'Mes règles sont terminées' }).first().click();
    await page.getByText('Dernier jour noté : aujourd’hui.').waitFor();
    assert.strictEqual(await page.getByRole('button', { name: 'Mes règles sont terminées' }).count(), 0);
  });

  await step('accueil : humeur notée d’un clic sur un smiley', async () => {
    await page.goto(URL + '#/aujourdhui');
    await page.evaluate(() => { const m = QG.store.state.wellbeing.moods.moi || {}; Object.keys(m).forEach((k) => delete m[k]); QG.store.commit(); });
    const b = page.locator('.w-mood .face-b').nth(3);
    const date = await b.getAttribute('data-date');
    await b.click();
    // Avant 17 h, la carte (« Et hier ? ») disparaît une fois notée : on vérifie l'enregistrement, pas l'affichage.
    await page.waitForFunction((d) => (QG.store.state.wellbeing.moods.moi || {})[d], date);
    assert.strictEqual(await page.evaluate((d) => QG.store.state.wellbeing.moods.moi[d].score, date), 4);
  });

  await step('jauge du jour : cocher une priorité fait avancer le compteur, bilan de la semaine', async () => {
    await page.goto(URL + '#/aujourdhui');
    const ring = page.locator('.hb-stats [data-action="week-review"] [data-count]');
    const before = [Number(await ring.getAttribute('data-count'))];
    await page.locator('.hc-book .pl-day.is-today .pl-task:not(.is-done) .pl-check').first().click();
    await page.waitForFunction((n) => { const t = document.querySelector('.hb-stats [data-action="week-review"] [data-count]'); return t && Number(t.dataset.count) === n; }, before[0] + 1);
    await page.locator('.hb-stats [data-action="week-review"]').click();
    const modal = page.locator('.modal');
    await modal.locator('.wk-headline').waitFor();
    assert.ok(/bouclée|semaine/.test(await modal.locator('.wk-headline').textContent()));
    await modal.locator('[data-wk]').first().click();
    await modal.locator('.wk-range', { hasText: 'Du ' }).waitFor();
    await page.keyboard.press('Escape');
  });

  await step('finances : synthèse cheval du mois (séances × tarif)', async () => {
    await page.goto(URL + '#/finances');
    await page.locator('.horse-card:not(.drum-card) .horse-big').waitFor();
    const r = await page.evaluate(() => QG.horse.month(QG.store.state, QG.U.today().slice(0, 7)));
    const shown = await page.locator('.horse-card:not(.drum-card) .horse-big').textContent();
    assert.ok(shown.replace(/\s/g, '').startsWith(String(r.total)), 'total affiché ' + shown + ' ≠ ' + r.total);
    await page.locator('.horse-card:not(.drum-card) .horse-paid').click();
    assert.ok(await page.evaluate(() => QG.store.state.settings.horse.paid[QG.U.today().slice(0, 7)] === true));
  });

  await step('chantiers : nouveau chantier, matériel, sessions du week-end et achat avant la session', async () => {
    await page.goto(URL + '#/maison?onglet=chantiers');
    await page.locator('.works-stats [data-action="chantier-new"]').click();
    await page.locator('#ch-form [name=name]').waitFor(); await page.waitForTimeout(350);   // laisser la fenêtre placer le curseur avant de remplir
    await page.fill('#ch-form [name=name]', 'Repeindre le couloir');
    await page.fill('#ch-form [name=room]', 'Couloir');
    await page.fill('#ch-form [name=budgetEst]', '300');
    await page.fill('#ch-form [name=steps]', 'Poncer\nPeindre');
    await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
    await page.locator('.ch-d-title', { hasText: 'Repeindre le couloir' }).waitFor();
    await page.fill('.mat-add [name=name]', 'Peinture'); await page.fill('.mat-add [name=qty]', '2'); await page.fill('.mat-add [name=price]', '39,90');
    await page.locator('.mat-add button').click();
    await page.locator('.mat-list li', { hasText: 'Peinture' }).waitFor();
    await page.goto(URL + '#/maison?onglet=chantiers');
    await page.locator('.works-setup [data-action="works-settings"]').click();
    await page.check('#works-form [name=enabled]');
    await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
    await page.locator('.works-next .ws-day').waitFor();
    await page.waitForFunction(() => { const p = QG.store.state.projects.find((x) => x.name === 'Repeindre le couloir'); return p && QG.store.state.tasks.some((t) => t.projectId === p.id && t.title === 'Poncer'); });
    const pid = await page.evaluate(() => QG.store.state.projects.find((p) => p.name === 'Repeindre le couloir').id);
    const stepId = await page.evaluate((id) => QG.store.state.tasks.find((t) => t.projectId === id && t.title === 'Poncer').id, pid);
    await page.selectOption('[data-change="works-plan"]', stepId);
    await page.locator('.works-next .ws-list li', { hasText: 'Peinture' }).waitFor();
    await page.locator('[data-action="works-buytask"]').click();
    const ok = await page.evaluate(() => {
      const d = QG.works.sessions(QG.store.state, QG.U.today(), 1)[0];
      return QG.recur.eventsOn(QG.store.state, d, 'conjoint').some((e) => e.works) && QG.store.state.tasks.some((t) => /^Acheter pour les travaux/.test(t.title) && /Peinture/.test(t.title));
    });
    assert.ok(ok, 'session dans l’agenda du conjoint et tâche d’achat créée');
  });

  await step('journée sur téléphone : rendez-vous et tâches mêlés dans l’ordre, pleine largeur, titres entiers', async () => {
    const vp = page.viewportSize(); await page.setViewportSize({ width: 390, height: 844 });
    const ids = await page.evaluate(() => { const S = QG.store, U = QG.U, st = S.state, d = U.today(); const k = QG.planner.key(d, st.settings.currentPerson); window.__plan = st.plans[k];
      const t = S.normTask({ title: 'Zz une tâche au titre vraiment très long qui doit rester lisible en entier' }); const e = S.normEvent({ title: 'Zz rendez-vous', date: d, start: '11:30', end: '12:00' }); st.tasks.push(t); st.events.push(e);
      st.plans[k] = { items: [{ type: 'task', taskId: t.id, start: '10:00', end: '10:20' }] }; S.commit(); return [t.id, e.id, k]; });
    await page.goto(URL + '#/aujourdhui?vue=jour'); await page.locator('.dl-task', { hasText: 'Zz' }).waitFor();
    assert.strictEqual(await page.locator('.day-grid:visible').count(), 0);
    const l = await page.locator('.day-list li').allInnerTexts(); assert.ok(l.findIndex((x) => x.includes('Zz une')) < l.findIndex((x) => x.includes('Zz rendez-vous')));
    const g = await page.locator('.dl-task', { hasText: 'Zz' }).evaluate((b) => [b.scrollHeight <= b.clientHeight + 1, b.scrollWidth <= b.clientWidth + 1, b.clientWidth > 240, document.documentElement.scrollWidth <= innerWidth]); assert.deepStrictEqual(g, [true, true, true, true]);
    await page.setViewportSize(vp); await page.locator('.day-grid').waitFor(); assert.strictEqual(await page.locator('.day-list:visible').count(), 0);
    await page.evaluate(([t, e, k]) => { const st = QG.store.state; st.tasks = st.tasks.filter((x) => x.id !== t); st.events = st.events.filter((x) => x.id !== e); if (window.__plan) st.plans[k] = window.__plan; else delete st.plans[k]; QG.store.commit(); }, ids);
  });

  await step('recettes : rayons, recherche, sélection, sous-groupes, corriger l’ingrédient', async () => {
    const ids = await page.evaluate(() => { const K = QG.kitchen; const k = QG.store.state.kitchen; const keep = k.recipes; window.__keep = keep;
      const mk = (name, category, ing) => K.normRecipe({ name, category, ingredients: ing.map((n) => ({ name: n, qty: null, unit: '' })) });
      const l = [mk('Zz poulet rôti', 'Plat', ['poulet']), mk('Zz gratin', 'Plat', ['pommes de terre', 'lait']), mk('Zz pancakes', 'Petit-déjeuner', ['farine'])]; k.recipes = keep.concat(l); QG.store.commit(); return l.map((r) => r.id); });
    await page.goto(URL + '#/cuisine?onglet=recettes');
    await page.locator('.k-tile', { hasText: 'Petit-déjeuner' }).waitFor(); assert.strictEqual(await page.locator('.k-rcard:visible').count(), 0);
    await page.fill('.k-rsearch', 'zz gratin'); assert.strictEqual(await page.locator('.k-rcard:visible').count(), 1); await page.fill('.k-rsearch', 'zzzz'); await page.locator('.k-none').waitFor();
    await page.fill('.k-rsearch', ''); await page.locator('[data-action="recipe-select"]').first().click(); await page.locator('.k-rcard').first().waitFor(); await page.locator('[data-action="recipe-select"]').first().click();
    await page.locator('.k-tile', { hasText: 'Plats' }).click(); await page.locator('.k-rcard', { hasText: 'Zz poulet' }).waitFor(); assert.strictEqual(await page.locator('.k-rcard', { hasText: 'Zz pancakes' }).count(), 0);
    await page.locator('.k-cats a', { hasText: 'Pommes de terre' }).click(); await page.locator('.k-cats a.is-on', { hasText: 'Pommes de terre' }).waitFor();
    assert.strictEqual(await page.locator('.k-rcard', { hasText: 'Zz poulet' }).count(), 0);
    await page.locator('.k-rcard', { hasText: 'Zz gratin' }).click(); await page.locator('[data-action="recipe-edit"]').click();
    await page.selectOption('#recipe-form [name=main]', 'Pâtes'); await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
    assert.strictEqual(await page.evaluate((id) => QG.kitchen.mainOf(QG.kitchen.recipe(QG.store.state.kitchen, id)), ids[1]), 'Pâtes');
    await page.goto(URL + '#/cuisine?onglet=recettes&par=az'); await page.locator('.k-rcard').first().waitFor();
    await page.evaluate((l) => { const k = QG.store.state.kitchen; k.recipes = k.recipes.filter((r) => !l.includes(r.id)); QG.store.commit(); }, ids);
  });

  await step('cuisine : recette, menu (sans onglet courses) ; finances : liens Google Sheets seulement', async () => {
    await page.goto(URL + '#/cuisine?onglet=recettes');
    await page.locator('[data-action="recipe-new"]').click();
    await page.fill('#recipe-form [name=name]', 'Crêpes test');
    await page.fill('#recipe-form [name=servings]', '4');
    await page.fill('#recipe-form [name=ingredients]', '250 g de farine\n4 oeufs\n50 cl de lait');
    await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
    await page.locator('.ch-d-title', { hasText: 'Crêpes test' }).waitFor();
    const mon = await page.evaluate(() => QG.U.startOfWeek(QG.U.addDays(QG.U.today(), 21)));
    await page.goto(URL + '#/cuisine?onglet=menus&semaine=' + mon);
    await page.locator('.k-slot').first().click();
    await page.fill('.modal [name=servings]', '8');
    await page.locator('.k-pick-r', { hasText: 'Crêpes test' }).click();
    await page.getByRole('button', { name: 'Enregistrer le repas' }).click();
    await page.locator('.k-slot.is-set', { hasText: 'Crêpes test' }).waitFor();
    assert.strictEqual(await page.locator('.space-tabs a, .seg', { hasText: 'Courses' }).count(), 0, 'plus d’onglet Courses');
    await page.goto(URL + '#/finances');
    assert.strictEqual(await page.locator('.fin-tile, .fin-bill-add, [data-action="new-task"].tq-go').count(), 0, 'plus de budget à remplir');
    await page.locator('[data-action="sheet-link"][data-k="sheetUrlPro"]').click();
    await page.fill('#sheet-form [name=url]', 'https://docs.google.com/spreadsheets/d/exemple');
    await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
    await page.locator('.fin-link a[href="https://docs.google.com/spreadsheets/d/exemple"]').waitFor();
    await page.locator('.fin-pro').waitFor();
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'finances.png') });
  });

  await step('nos envies : ajouter, glisser d’une liste à l’autre, cadenas, placer dans l’agenda et modifier le titre', async () => {
    await page.goto(URL + '#/objectifs?vue=envies');
    await page.getByRole('heading', { name: 'Nos envies' }).waitFor();
    assert.strictEqual(await page.locator('.wish-budget').count(), 0);
    const add = async (k, t) => { await page.fill(`.wish-add[data-cat="${k}"] input`, t); await page.press(`.wish-add[data-cat="${k}"] input`, 'Enter'); await page.locator(`[data-list="${k}"] li`, { hasText: t }).waitFor(); };
    await add('livres', 'Roman A'); await add('livres', 'Roman B'); await add('cadeaux', 'Écharpe');
    const names = (k) => page.locator(`[data-list="${k}"] .wish-t span`).allTextContents();
    const drag = async (from, to, dy) => { await page.locator(from).scrollIntoViewIfNeeded(); const a = await page.locator(from).boundingBox(), b = await page.locator(to).boundingBox();
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(a.x + 20, a.y + 20, { steps: 3 }); await page.mouse.move(b.x + b.width / 2, b.y + b.height * dy, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(150); };
    await drag('[data-list=livres] li:nth-child(2) .wish-grip', '[data-list=livres] li:nth-child(1)', 0.2);
    assert.deepStrictEqual(await names('livres'), ['Roman B', 'Roman A']);
    await page.locator('[data-list=livres] li:nth-child(2) .wish-grip').press('ArrowUp');
    assert.deepStrictEqual(await names('livres'), ['Roman A', 'Roman B']);
    await page.locator('[data-list=cadeaux]').scrollIntoViewIfNeeded();
    await page.evaluate(() => { const x = QG.store.state.wishes.items.find((i) => i.text === 'Écharpe'); document.querySelector(`[data-action=wish-edit][data-id="${x.id}"]`).click(); });
    await page.selectOption('.modal [name=cat]', 'restos'); await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('dialog').getByText('toute la famille la verra').waitFor();
    await page.getByRole('dialog').getByRole('button', { name: 'Laisser en privé' }).click();
    assert.ok(await page.evaluate(() => QG.store.state.wishes.items.some((i) => i.text === 'Écharpe') && !JSON.stringify(QG.store.state.famWishes).includes('Écharpe')));
    await page.setViewportSize({ width: 1366, height: 1300 });   // glisser hors d'une liste privée : rien ne bouge sans confirmation
    await drag('[data-list=cadeaux] li .wish-grip', '[data-list=livres] li:nth-child(1)', 0.2);
    await page.getByRole('dialog').getByRole('button', { name: 'Laisser en privé' }).click();
    assert.deepStrictEqual(await names('cadeaux'), ['Écharpe']); assert.deepStrictEqual(await names('livres'), ['Roman A', 'Roman B']);
    await page.setViewportSize({ width: 1366, height: 900 });
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'envies.png'), fullPage: true });
    await page.locator('[data-list=livres] li:nth-child(1) [data-action=wish-plan]').click();
    assert.strictEqual(await page.inputValue('#wish-plan [name=title]'), 'Acheter : Roman A');
    await page.fill('#wish-plan [name=title]', 'Acheter : Roman A en poche');
    await page.getByRole('dialog').getByRole('button', { name: 'Mettre dans l’agenda' }).click();
    await page.locator('[data-list=livres] li:nth-child(1) .wish-cal.is-on').waitFor();
    await page.goto(URL + '#/aujourdhui');
    await page.locator('.pl-day.is-today', { hasText: 'Acheter : Roman A en poche' }).waitFor();
    await page.locator('.wish-tray summary').click();
    await page.locator('.wish-tray [data-action=wish-tray][data-k=livres]').click();
    await page.setViewportSize({ width: 1366, height: 1700 });   // la réserve et le jour visibles ensemble
    await page.locator('.wish-tray').evaluate((e) => e.scrollIntoView({ block: 'start', behavior: 'instant' })); await page.waitForTimeout(150);
    const from = await page.locator('.wish-chip', { hasText: 'Roman B' }).boundingBox(), day = await page.locator('.pl-day.is-today').boundingBox();
    await page.mouse.move(from.x + 20, from.y + 15); await page.mouse.down(); await page.mouse.move(from.x + 40, from.y + 40, { steps: 4 }); await page.mouse.move(day.x + day.width / 2, day.y + 60, { steps: 6 }); await page.mouse.up();
    await page.locator('.pl-day.is-today', { hasText: 'Acheter : Roman B' }).waitFor();
    if (SHOTS) await page.locator('.hc-book').screenshot({ path: path.join(SHOTS, 'agenda-envies.png') });
    await page.setViewportSize({ width: 1366, height: 900 });
    assert.ok(await page.evaluate(() => QG.store.state.famWishes.items.find((i) => i.text === 'Roman A').done === false));
  });

  await step('salon : passer d’un mois à l’autre autour du nom du mois', async () => {
    await page.goto(URL + '#/freya?onglet=salon'); const now = await page.locator('.biz-month').textContent();
    await page.locator('.biz-nav [aria-label="Mois précédent"]').click(); await page.waitForFunction((t) => document.querySelector('.biz-month').textContent !== t, now);
    await page.locator('.biz-nav [aria-label="Mois suivant"]').click(); await page.waitForFunction((t) => document.querySelector('.biz-month').textContent === t, now);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'salon.png') });
  });

  await step('posts Instagram : archive .zip et page HTML importées, rangées dans les idées et les envies, puis annulées', async () => {
    const zlib = require('zlib'); const u = (c) => `https://www.instagram.com/reel/${c}/`;
    const zip = (files) => { const loc = [], cen = []; let off = 0; files.forEach(([n, t]) => { const name = Buffer.from(n), raw = Buffer.from(t), z = zlib.deflateRawSync(raw); const h = Buffer.alloc(26); h.writeUInt16LE(20, 0); h.writeUInt16LE(8, 4); h.writeUInt32LE(z.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(name.length, 22);
      const l = Buffer.concat([Buffer.from('504b0304', 'hex'), h, name, z]); const c = Buffer.alloc(14); c.writeUInt32LE(off, 10); loc.push(l); cen.push(Buffer.concat([Buffer.from('504b01021400', 'hex'), h, c, name])); off += l.length; });
      const cd = Buffer.concat(cen), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16); return Buffer.concat([...loc, cd, e]); };
    const now = Math.floor(Date.now() / 1000);
    const rec = (c, by, cap) => ({ timestamp: now - 86400, media: [], label_values: [{ label: 'URL', value: u(c) }, { label: 'Caption', value: cap }, { title: 'Owner', dict: [{ dict: [{ label: 'Username', value: by }] }] }] });
    await page.goto(URL + '#/insta');
    await page.locator('#ig-file').setInputFiles({ name: 'instagram.zip', mimeType: 'application/zip', buffer: zip([['your_instagram_activity/messages/x.json', '{}'], ['your_instagram_activity/saved/saved_posts.json', JSON.stringify([rec('CODE001', 'nail.pro', 'Trois erreurs de limage'), rec('CODE002', 'chef.test', 'Le meilleur pad thaï')])]]) });
    await page.getByRole('button', { name: 'Importer', exact: true }).click(); await page.locator('.ig-row').nth(1).waitFor();
    await page.locator('#ig-file').setInputFiles({ name: 'saved_posts.html', mimeType: 'text/html', buffer: Buffer.from(`<main><div><div>voyage.test</div><table><tr><td>Caption</td></tr><tr><td>Une cabane dans les bois près du lac</td></tr></table><a href="${u('CODE003')}">${u('CODE003')}</a></div><div><div>autre</div><a href="${u('CODE004')}">x</a></div></main>`) });
    await page.getByRole('button', { name: 'Importer', exact: true }).click(); await page.locator('.ig-row').nth(3).waitFor();
    await page.locator('.ig-row', { hasText: 'Une cabane dans les bois' }).filter({ hasText: '@voyage.test' }).waitFor();
    if (SHOTS) { await page.waitForTimeout(300); await page.locator('.ig-row input').first().check(); await page.screenshot({ path: path.join(SHOTS, 'insta.png') }); await page.locator('.ig-row input').first().uncheck(); }
    await page.locator('.ig-row', { hasText: 'Trois erreurs' }).locator('input').check(); await page.getByRole('button', { name: 'Réseaux', exact: true }).click(); await page.getByRole('button', { name: 'Ajouter aux idées' }).click();
    await page.locator('.ig-row', { hasText: 'pad thaï' }).locator('input').check(); await page.getByRole('button', { name: 'Nos envies', exact: true }).click(); await page.locator('.modal [name=cat], [role=dialog] [name=cat]').selectOption('recettes'); await page.getByRole('dialog').getByRole('button', { name: 'Ajouter', exact: true }).click();
    assert.deepStrictEqual(await page.evaluate(() => [QG.store.state.posts.filter((p) => p.link).map((p) => p.subject + '|' + p.date), QG.store.state.famWishes.items.filter((x) => x.link).map((x) => x.cat), QG.store.state.insta.items.length]), [['Trois erreurs de limage|null'], ['recettes'], 2]);
    await page.locator('.ig-row', { hasText: 'Une cabane' }).locator('input').check(); await page.getByRole('button', { name: 'Écarter' }).click(); await page.waitForFunction(() => QG.store.state.insta.items.length === 1);
    await page.locator('.toast', { hasText: 'écarté' }).getByText('Annuler').click(); await page.waitForFunction(() => QG.store.state.insta.items.length === 2);
    await page.goto(URL + '#/objectifs?vue=envies'); await page.locator('.wish .ig-link').waitFor();
  });

  await step('bouger : cocher depuis l’accueil, voir la semaine dans Bien-être, décocher', async () => {
    await page.goto(URL + '#/aujourdhui'); await page.getByRole('button', { name: 'Renfo : fait aujourd’hui' }).click(); await page.locator('.hab.is-done', { hasText: '1 sur 2' }).waitFor();
    if (SHOTS) { await page.waitForTimeout(5000); await page.screenshot({ path: path.join(SHOTS, 'bouger-accueil.png') }); }
    await page.locator('a.hab-l', { hasText: 'Renfo' }).click(); await page.locator('.mv-d.is-on.is-today').waitFor(); await page.locator('.mv-tiny summary').click();
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'bouger.png') });
    await page.locator('.mv-d.is-on').click(); await page.waitForFunction(() => !document.querySelector('.mv-d.is-on'));
  });

  await step('checklist du soir : à partir de 20 h, encore là après minuit, vide le lendemain, modifiable', async () => {
    const at = (iso) => page.evaluate((t) => { QG.U._fakeNow = t; QG.render(); }, iso); const on = () => page.locator('.ev-i.is-on').count();
    await page.goto(URL + '#/aujourdhui'); await at('2027-01-05T18:55:00Z'); assert.strictEqual(await page.locator('.ev-card').count(), 0);
    await at('2027-01-05T19:05:00Z'); await page.locator('.ev-i', { hasText: 'Préparer les affaires' }).click(); await page.locator('.ev-i.is-on').waitFor(); await page.locator('.ev-next', { hasText: 'rendez-vous' }).waitFor();
    if (SHOTS) { await page.locator('.ev-card').screenshot({ path: path.join(SHOTS, 'soir.png') }); }
    await at('2027-01-06T00:30:00Z'); assert.strictEqual(await on(), 1); await at('2027-01-06T05:00:00Z'); assert.strictEqual(await page.locator('.ev-card').count(), 0);
    await at('2027-01-06T20:00:00Z'); assert.strictEqual(await on(), 0);
    await page.locator('.ev-card').getByText('Modifier').click(); await page.locator('[role=dialog] textarea').fill('Lire\nDormir'); await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await page.locator('.ev-i', { hasText: 'Lire' }).click(); await page.locator('.ev-i', { hasText: 'Dormir' }).click(); await page.getByText('Tout est prêt, bonne nuit').waitFor();
    await page.locator('.ev-card').getByText('Modifier').click(); await page.getByRole('button', { name: 'Ne plus afficher' }).click(); await page.waitForFunction(() => !document.querySelector('.ev-card'));
    await page.evaluate(() => { QG.U._fakeNow = null; QG.render(); }); await page.goto(URL + '#/bienetre'); await page.getByRole('button', { name: 'L’afficher le soir' }).click(); await page.locator('.ev-set', { hasText: 'Lire' }).waitFor();
  });

  await step('chantiers absents des objectifs ; leurs étapes et achats absents du ménage', async () => {
    await page.goto(URL + '#/objectifs'); await page.locator('.page-head, h1').first().waitFor();
    assert.strictEqual(await page.locator('.project-card', { hasText: 'Repeindre le couloir' }).count(), 0);
    await page.goto(URL + '#/maison?onglet=menage'); await page.locator('.routines-card').waitFor();
    assert.strictEqual(await page.locator('.tcards', { hasText: /Poncer|Acheter pour les travaux/ }).count(), 0);
  });

  await step('thème sombre lisible puis retour au clair', async () => {
    await page.goto(URL + '#/reglages');
    await page.getByText('Sombre', { exact: true }).click();
    assert.strictEqual(await page.evaluate(() => document.documentElement.dataset.theme), 'sombre');
    await page.goto(URL + '#/aujourdhui');
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'theme-sombre.png') });
    await page.goto(URL + '#/reglages');
    await page.getByText('Clair (recommandé)').click();
    assert.strictEqual(await page.evaluate(() => document.documentElement.dataset.theme), 'clair');
  });

  await ctx.close();

  await step('mobile : navigation basse, menu « Plus », fiche en bas d’écran', async () => {
    const m = await open({ width: 360, height: 780 });
    await m.page.getByRole('button', { name: 'Autres espaces' }).click();
    await m.page.getByRole('dialog').getByRole('link', { name: 'Réglages' }).click();
    await m.page.getByRole('heading', { name: 'Réglages' }).waitFor();
    const overflow = await m.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.ok(!overflow, 'débordement horizontal sur mobile');
    for (const v of ['aujourdhui', 'taches', 'agenda', 'objectifs', 'freya']) {
      await m.page.goto(URL + '#/' + v); await m.page.waitForTimeout(150);
      assert.ok(!(await m.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'débordement sur ' + v);
    }
    await m.ctx.close();
  });

  console.log(errors.length ? '\nErreurs JavaScript :\n' + errors.join('\n') : '\nAucune erreur JavaScript.');
  console.log(`${passed} réussi(s), ${failed} échoué(s)`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(failed || errors.length ? 1 : 0);
})();
