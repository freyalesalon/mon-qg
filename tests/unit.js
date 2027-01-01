// Tests de la logique (sans navigateur) : node tests/unit.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

function load(fakeNow) {
  const store = {};
  const ctx = {
    console, Intl, Date, JSON, Math, setTimeout,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ['util', 'recurrence', 'store', 'demo', 'planner', 'cycle', 'business', 'editorial', 'review', 'salon-feed', 'horse', 'works', 'kitchen', 'affirmations', 'organize', 'reframe', 'school-holidays', 'wishes-data', 'work-hours', 'insta', 'drums']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'), ctx, { filename: f + '.js' });
  }
  ctx.QG.U._fakeNow = fakeNow;
  return { QG: ctx.QG, raw: store };
}

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); } catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}

// Mardi 15 décembre 2026, 08:00 à Paris (07:00 UTC)
const NOW = '2026-12-15T07:00:00Z';

console.log('Dates et fuseau');
test('aujourd’hui et heure à Paris', () => {
  const { QG } = load(NOW);
  assert.strictEqual(QG.U.today(), '2026-12-15');
  assert.strictEqual(QG.U.nowMin(), 8 * 60);
});
test('changement d’heure : 23h30 UTC le 31 mars = 1er avril à Paris', () => {
  const { QG } = load('2026-03-31T23:30:00Z');
  assert.strictEqual(QG.U.today(), '2026-04-01');
});
test('format français', () => {
  const { QG } = load(NOW);
  assert.strictEqual(QG.U.fmtLong('2026-12-15'), 'mardi 15 décembre 2026');
  assert.strictEqual(QG.U.fmtDuration(90), '1 h 30');
});

console.log('Récurrences');
test('hebdomadaire mardi/jeudi', () => {
  const { QG } = load(NOW);
  const r = { freq: 'weekly', interval: 1, weekdays: [2, 4] };
  assert.strictEqual(QG.recur.next(r, '2026-12-15', '2026-12-15'), '2026-12-17');
  assert.strictEqual(QG.recur.next(r, '2026-12-15', '2026-12-17'), '2026-12-22');
});
test('mensuelle le 31 → dernier jour du mois', () => {
  const { QG } = load(NOW);
  assert.strictEqual(QG.recur.next({ freq: 'monthly', interval: 1 }, '2027-01-31', '2027-01-31'), '2027-02-28');
});
test('toutes les 2 semaines', () => {
  const { QG } = load(NOW);
  const r = { freq: 'weekly', interval: 2, weekdays: [1] };
  assert.ok(QG.recur.occursOn(r, '2026-12-14', '2026-12-28'));
  assert.ok(!QG.recur.occursOn(r, '2026-12-14', '2026-12-21'));
});
test('exception sur une occurrence', () => {
  const { QG } = load(NOW);
  QG.store.load();
  const ev = QG.store.state.events.find((e) => e.id === 'demo_cheval');
  ev.exceptions = ['2026-12-21'];
  assert.strictEqual(QG.recur.eventsOn(QG.store.state, '2026-12-21').filter((e) => e.id === 'demo_cheval').length, 0);
  assert.strictEqual(QG.recur.eventsOn(QG.store.state, '2026-12-28').filter((e) => e.id === 'demo_cheval').length, 1);
});
test('détection des conflits horaires', () => {
  const { QG } = load(NOW);
  const c = QG.recur.conflicts([{ start: '10:00', end: '11:00' }, { start: '10:30', end: '12:00' }, { start: '12:00', end: '13:00' }]);
  assert.strictEqual(c.length, 1);
});

console.log('Tâches et stockage');
test('créer une tâche avec le titre seul', () => {
  const { QG } = load(NOW); QG.store.load();
  const t = QG.store.addTask({ title: '  Appeler la banque ' });
  assert.strictEqual(t.title, 'Appeler la banque');
  assert.strictEqual(t.status, 'a_faire');
  assert.strictEqual(QG.store.addTask({ title: '   ' }), null);
});
test('persistance : les données survivent à un rechargement', () => {
  const env = load(NOW); env.QG.store.load();
  env.QG.store.addTask({ title: 'Persistante' });
  const raw = env.raw['monqg:data'];
  const env2 = load(NOW); env2.raw['monqg:data'] = raw;
  // on réinjecte la même mémoire
  const { QG } = env2;
  QG.store.load();
  assert.ok(QG.store.state.tasks.some((t) => t.title === 'Persistante'));
});
test('tâche récurrente : la suivante est créée, l’historique gardé', () => {
  const { QG } = load(NOW); QG.store.load();
  const t = QG.store.addTask({ title: 'Routine', plannedDate: '2026-12-15', recurrence: { freq: 'weekly', interval: 1, weekdays: [2, 4] } });
  const next = QG.store.completeTask(t.id);
  assert.strictEqual(QG.store.task(t.id).status, 'terminee');
  assert.strictEqual(next.plannedDate, '2026-12-17');
  assert.strictEqual(next.status, 'a_faire');
});
test('récurrente terminée en retard : pas d’occurrence dans le passé', () => {
  const { QG } = load(NOW); QG.store.load();
  const t = QG.store.addTask({ title: 'Quotidienne', plannedDate: '2026-12-10', recurrence: { freq: 'daily', interval: 1 } });
  const next = QG.store.completeTask(t.id);
  assert.strictEqual(next.plannedDate, '2026-12-16');
});
test('dépendance circulaire refusée', () => {
  const { QG } = load(NOW); QG.store.load();
  const a = QG.store.addTask({ title: 'A' }); const b = QG.store.addTask({ title: 'B', dependsOn: [a.id] });
  assert.ok(QG.store.wouldCycle(a.id, b.id));
  assert.ok(!QG.store.wouldCycle(b.id, a.id));
});
test('suppression des données fictives : les vraies données restent', () => {
  const { QG } = load(NOW); QG.store.load();
  const real = QG.store.addTask({ title: 'Vraie tâche', dependsOn: ['demo_t1'] });
  QG.store.removeDemo();
  assert.strictEqual(QG.store.demoCount(), 0);
  assert.ok(QG.store.task(real.id));
  assert.deepStrictEqual(QG.store.task(real.id).dependsOn, []);
  assert.strictEqual(QG.store.snapshots().length, 1);
});
test('données illisibles : rien n’est écrasé', () => {
  const env = load(NOW); env.raw['monqg:data'] = '{ cassé';
  env.QG.store.load();
  assert.ok(env.QG.store.readOnly);
  env.QG.store.addTask({ title: 'x' });
  assert.strictEqual(env.raw['monqg:data'], '{ cassé');
});
test('migration : un ancien fichier sans certains champs est complété sans perte', () => {
  const { QG } = load(NOW);
  const st = QG.store.migrate({ tasks: [{ id: 'x', title: 'Ancienne', champInconnu: 42 }], settings: { planner: { fillRatio: 50 } } });
  assert.strictEqual(st.tasks[0].champInconnu, 42);
  assert.strictEqual(st.tasks[0].status, 'a_faire');
  assert.strictEqual(st.settings.planner.fillRatio, 50);
  assert.strictEqual(st.settings.planner.bufferMin, 10);
});

console.log('Export / import');
test('export puis restauration complète à l’identique', () => {
  const { QG } = load(NOW); QG.store.load();
  QG.store.addTask({ title: 'À sauvegarder' });
  const txt = QG.store.exportJSON();
  const before = QG.store.state.tasks.length;
  QG.store.resetAll();
  assert.strictEqual(QG.store.state.tasks.length, 0);
  const a = QG.store.analyzeImport(txt);
  assert.ok(a.isFullBackup);
  QG.store.restoreFull(a.data);
  assert.strictEqual(QG.store.state.tasks.length, before);
});
test('import IA : aperçu, doublons, erreurs, rien d’écrasé', () => {
  const { QG } = load(NOW); QG.store.load();
  const existing = QG.store.state.tasks.find((t) => t.id === 'demo_t3');
  const json = JSON.stringify({
    projects: [{ nom: 'Nouveau projet test', domaine: 'Freya Formation', etapes: ['a', 'b'] }],
    tasks: [
      { titre: 'Tâche importée', domaine: 'Maison et travaux', echeance: '20/12/2026', duree: 30, priorite: 'haute', projet: 'Nouveau projet test' },
      { titre: existing.title, echeance: existing.dueDate },
      { description: 'sans titre' },
      { titre: 'Mauvaise date', echeance: '2026-13-45' }
    ],
    events: [{ titre: 'RDV importé', date: '2026-12-18', debut: '14:00', fin: '13:00' }]
  });
  const a = QG.store.analyzeImport(json);
  const byTitle = (t) => a.items.find((i) => i.value && (i.value.title === t || i.value.name === t));
  assert.ok(byTitle('Tâche importée').include);
  assert.ok(byTitle(existing.title).duplicateOf);
  assert.ok(!byTitle(existing.title).include);
  assert.ok(a.items.find((i) => i.kind === 'tasks' && i.index === 2).errors.length);
  assert.ok(byTitle('Mauvaise date').errors.length);
  assert.ok(a.items.find((i) => i.kind === 'events').errors.length);
  const nBefore = QG.store.state.tasks.length;
  const titleBefore = existing.title;
  QG.store.applyImport(a);
  assert.strictEqual(QG.store.state.tasks.length, nBefore + 3, '1 tâche + 2 étapes du projet importé');
  assert.strictEqual(QG.store.task('demo_t3').title, titleBefore);
  const imported = QG.store.state.tasks.find((t) => t.title === 'Tâche importée');
  assert.strictEqual(imported.dueDate, '2026-12-20');
  assert.strictEqual(imported.priority, 'haute');
  assert.strictEqual(imported.domainId, 'maison');
  assert.ok(QG.store.project(imported.projectId));
});

console.log('Planification');
const fresh = () => { const { QG } = load(NOW); QG.store.load(); QG.store.removeDemo(); return QG; };
const overlaps = (a, b, U) => U.toMin(a.start) < U.toMin(b.end) && U.toMin(b.start) < U.toMin(a.end);
test('les rendez-vous fixes ne sont jamais chevauchés (marge incluse)', () => {
  const QG = fresh(); const S = QG.store, U = QG.U;
  S.state.events.push(S.normEvent({ title: 'Cliente', date: '2026-12-15', start: '10:00', end: '11:30', who: ['moi'] }));
  for (let i = 0; i < 8; i++) S.addTask({ title: 'T' + i, durationMin: 45, dueDate: '2026-12-16', ownerId: 'moi' });
  const plan = QG.planner.compute(S.state, '2026-12-15', 'moi', {});
  const ev = { start: '09:50', end: '11:40' };
  plan.items.forEach((i) => assert.ok(!overlaps(i, ev, U), `${i.start}-${i.end} chevauche le rendez-vous`));
  const lunch = { start: '12:30', end: '13:30' };
  plan.items.forEach((i) => assert.ok(!overlaps(i, lunch, U), 'chevauche le déjeuner'));
});
test('la journée n’est pas remplie au-delà du taux réglé', () => {
  const QG = fresh(); const S = QG.store;
  S.state.settings.planner.maxTasks = 50;
  for (let i = 0; i < 30; i++) S.addTask({ title: 'T' + i, durationMin: 30, priority: 'haute', ownerId: 'moi' });
  const plan = QG.planner.compute(S.state, '2026-12-15', 'moi', {});
  const used = plan.items.filter((i) => i.type === 'task').reduce((n, i) => n + QG.U.toMin(i.end) - QG.U.toMin(i.start), 0);
  assert.ok(used <= plan.stats.budget, `${used} > ${plan.stats.budget}`);
  assert.ok(plan.stats.budget <= plan.stats.free * 0.7 + 1);
});
test('une tâche bloquée n’est jamais planifiée', () => {
  const QG = fresh(); const S = QG.store;
  const a = S.addTask({ title: 'Avant', durationMin: 30, ownerId: 'moi' });
  const b = S.addTask({ title: 'Après', durationMin: 30, dueDate: '2026-12-15', priority: 'haute', dependsOn: [a.id], ownerId: 'moi' });
  const plan = QG.planner.compute(S.state, '2026-12-15', 'moi', {});
  assert.ok(!plan.items.some((i) => i.taskId === b.id));
  assert.ok(plan.unplaced.some((u) => u.taskId === b.id && /bloquée/.test(u.reason)));
  S.completeTask(a.id);
  const plan2 = QG.planner.compute(S.state, '2026-12-15', 'moi', {});
  assert.ok(plan2.items.some((i) => i.taskId === b.id));
});
test('priorités : en retard et échéance du jour passent avant le reste', () => {
  const QG = fresh(); const S = QG.store;
  S.state.settings.planner.maxTasks = 2;
  const low = S.addTask({ title: 'Sans date', durationMin: 30, ownerId: 'moi' });
  const late = S.addTask({ title: 'En retard', durationMin: 30, dueDate: '2026-12-10', ownerId: 'moi' });
  const due = S.addTask({ title: 'Pour aujourd’hui', durationMin: 30, dueDate: '2026-12-15', ownerId: 'moi' });
  const plan = QG.planner.compute(S.state, '2026-12-15', 'moi', {});
  const ids = plan.items.map((i) => i.taskId);
  assert.ok(ids.includes(late.id) && ids.includes(due.id) && !ids.includes(low.id));
  assert.ok(plan.items.every((i) => i.type !== 'task' || i.reason.length > 0));
});
test('les tâches futures ne sont pas planifiées en avance', () => {
  const QG = fresh(); const S = QG.store;
  const f = S.addTask({ title: 'Plus tard', durationMin: 20, plannedDate: '2026-12-20', ownerId: 'moi' });
  const plan = QG.planner.compute(S.state, '2026-12-15', 'moi', {});
  assert.ok(!plan.items.some((i) => i.taskId === f.id));
});
test('pause insérée après un long travail continu', () => {
  const QG = fresh(); const S = QG.store;
  S.state.settings.planner.fillRatio = 100;
  for (let i = 0; i < 4; i++) S.addTask({ title: 'Bloc' + i, durationMin: 45, priority: 'haute', ownerId: 'moi' });
  const plan = QG.planner.compute(S.state, '2026-12-15', 'moi', {});
  assert.ok(plan.items.some((i) => i.type === 'break'));
});
test('journée non travaillée : rien de planifié automatiquement', () => {
  const QG = fresh(); const S = QG.store;
  S.addTask({ title: 'X', durationMin: 30, dueDate: '2026-12-19', ownerId: 'moi' });
  const plan = QG.planner.compute(S.state, '2026-12-19', 'moi', {}); // samedi
  assert.strictEqual(plan.items.length, 0);
});
test('recalcul après imprévu : épinglées et passées conservées, rien avant maintenant', () => {
  const QG = fresh(); const S = QG.store, U = QG.U;
  for (let i = 0; i < 4; i++) S.addTask({ title: 'T' + i, durationMin: 30, priority: 'haute', ownerId: 'moi' });
  U._fakeNow = '2026-12-15T07:00:00Z'; // 08h00
  const plan = QG.planner.get(S.state, '2026-12-15', 'moi');
  const first = plan.items.find((i) => i.type === 'task');
  first.pinned = true;
  U._fakeNow = '2026-12-15T10:05:00Z'; // 11h05
  S.state.events.push(S.normEvent({ title: 'Imprévu', date: '2026-12-15', start: '11:05', end: '12:05', who: ['moi'] }));
  const p2 = QG.planner.recompute(S.state, '2026-12-15', 'moi', 'imprevu');
  assert.ok(p2.items.some((i) => i.taskId === first.taskId && i.start === first.start));
  p2.items.filter((i) => !i.pinned && i.type === 'task' && i.taskId !== first.taskId).forEach((i) => {
    if (U.toMin(i.start) < 11 * 60 + 5) { assert.ok(U.toMin(i.end) <= 11 * 60 + 5, 'élément non passé placé avant maintenant'); }
    assert.ok(!overlaps(i, { start: '10:55', end: '12:15' }, U), 'chevauche l’imprévu');
  });
});
test('les tâches non faites ne s’empilent pas : limite du nombre de tâches', () => {
  const QG = fresh(); const S = QG.store;
  for (let i = 0; i < 15; i++) S.addTask({ title: 'Hier ' + i, durationMin: 10, plannedDate: '2026-12-14', ownerId: 'moi' });
  const plan = QG.planner.compute(S.state, '2026-12-15', 'moi', {});
  assert.ok(plan.items.filter((i) => i.type === 'task').length <= S.state.settings.planner.maxTasks);
});
test('le programme d’une personne ignore les rendez-vous des autres', () => {
  const QG = fresh(); const S = QG.store;
  S.state.events.push(S.normEvent({ title: 'Conjoint seul', date: '2026-12-15', start: '09:00', end: '18:00', who: ['conjoint'] }));
  S.addTask({ title: 'Moi', durationMin: 30, priority: 'haute', ownerId: 'moi' });
  const plan = QG.planner.compute(S.state, '2026-12-15', 'moi', {});
  assert.strictEqual(plan.items.filter((i) => i.type === 'task').length, 1);
});

console.log('Bien-être');
test('cycle : moyenne, durée et estimation des prochaines règles', () => {
  const { QG } = load(NOW);
  const st = QG.cycle.stats([{ start: '2026-09-01', end: '2026-09-05' }, { start: '2026-09-29', end: '2026-10-03' }, { start: '2026-10-29', end: '2026-11-02' }, { start: '2026-11-27', end: null }], '2026-12-15');
  assert.strictEqual(st.cycles.join(','), '28,30,29');
  assert.strictEqual(st.avgCycle, 29);
  assert.strictEqual(st.avgDuration, 5);
  assert.strictEqual(st.nextStart, '2026-12-26');
  assert.strictEqual(st.daysUntil, 11);
  assert.strictEqual(st.current, null, 'des règles sans fin notée depuis 18 jours ne sont plus « en cours »');
  assert.strictEqual(st.dayOfCycle, 19);
});
test('cycle : règles en cours et retard', () => {
  const { QG } = load(NOW);
  const cur = QG.cycle.stats([{ start: '2026-11-15', end: '2026-11-19' }, { start: '2026-12-14', end: null }], '2026-12-15');
  assert.strictEqual(cur.dayOfPeriod, 2);
  const late = QG.cycle.stats([{ start: '2026-10-15', end: '2026-10-19' }, { start: '2026-11-12', end: '2026-11-16' }], '2026-12-15');
  assert.strictEqual(late.nextStart, '2026-12-10');
  assert.strictEqual(late.late, 5);
});
test('cycle : un écart aberrant (oubli de saisie) est exclu de la moyenne', () => {
  const { QG } = load(NOW);
  const st = QG.cycle.stats([{ start: '2026-06-01' }, { start: '2026-08-31' }, { start: '2026-09-28' }, { start: '2026-10-26' }], '2026-11-01');
  assert.strictEqual(st.avgCycle, 28);
});
test('cycle : une seule date → pas d’estimation inventée', () => {
  const { QG } = load(NOW);
  const st = QG.cycle.stats([{ start: '2026-12-01', end: '2026-12-05' }], '2026-12-15');
  assert.strictEqual(st.nextStart, null);
});
test('humeur et cycle : exemples supprimés, vraies saisies conservées, anciens fichiers migrés', () => {
  const { QG } = load(NOW); QG.store.load();
  const wb = QG.store.state.wellbeing;
  wb.moods.moi['2026-12-15'] = { score: 4, note: 'vraie' };
  wb.periods.moi.push({ id: 'vrai', start: '2026-12-14', end: null });
  QG.store.removeDemo();
  assert.strictEqual(QG.store.demoCount(), 0);
  assert.strictEqual(wb.moods.moi['2026-12-15'].score, 4);
  assert.strictEqual(wb.periods.moi.length, 1);
  const old = QG.store.migrate({ tasks: [] });
  assert.strictEqual(Object.keys(old.wellbeing.moods).length, 0);
  assert.strictEqual(old.wellbeing.cycleEnabled.moi, true);
});

console.log('Tailles et moments (v1.2)');
test('migration v2 : les minutes deviennent une taille, l’ancienne valeur est conservée', () => {
  const { QG } = load(NOW);
  const out = QG.store.migrate({ schemaVersion: 1, tasks: [{ id: 'a', title: 'A', durationMin: 15 }, { id: 'b', title: 'B', durationMin: 60 }, { id: 'c', title: 'C', durationMin: 180 }, { id: 'd', title: 'D' }] });
  const by = Object.fromEntries(out.tasks.map((t) => [t.id, t]));
  assert.strictEqual(by.a.size, 'rapide'); assert.strictEqual(by.b.size, 'moyenne'); assert.strictEqual(by.c.size, 'grosse');
  assert.strictEqual(by.c.legacyDurationMin, 180); assert.strictEqual(by.c.durationMin, null);
  assert.strictEqual(by.d.size, null);
});
test('durée prise en compte : précise > taille > défaut', () => {
  const { QG } = load(NOW); QG.store.load(); const cfg = QG.store.state.settings.planner;
  assert.strictEqual(QG.store.taskMinutes({ durationMin: 20, size: 'grosse' }, cfg), 20);
  assert.strictEqual(QG.store.taskMinutes({ size: 'moyenne' }, cfg), cfg.sizeMoyenne);
  assert.strictEqual(QG.store.taskMinutes({}, cfg), cfg.defaultDuration);
});
test('une grosse tâche trop longue pour la journée ne bloque pas les autres', () => {
  const QG = fresh(); const S = QG.store;
  ['09:00-10:30', '11:00-12:00', '14:00-15:30', '16:15-17:00'].forEach((r) => { const [a, b] = r.split('-'); S.state.events.push(S.normEvent({ title: 'RDV', date: '2026-12-15', start: a, end: b, who: ['moi'] })); });
  const g = S.addTask({ title: 'Énorme', size: 'grosse', dueDate: '2026-12-15', priority: 'haute', ownerId: 'moi' });
  const r = S.addTask({ title: 'Petite', size: 'rapide', dueDate: '2026-12-16', ownerId: 'moi' });
  const plan = QG.planner.compute(S.state, '2026-12-15', 'moi', {});
  assert.ok(plan.items.some((i) => i.taskId === r.id), 'la petite tâche doit être placée');
  assert.ok(plan.unplaced.some((u) => u.taskId === g.id && /découpe/.test(u.reason)));
});
test('moments : les tâches sont regroupées entre les rendez-vous, sans heure', () => {
  const QG = fresh(); const S = QG.store;
  S.state.events.push(S.normEvent({ title: 'Cliente', date: '2026-12-15', start: '14:00', end: '15:30', who: ['moi'] }));
  S.addTask({ title: 'T1', size: 'rapide', dueDate: '2026-12-15', ownerId: 'moi' });
  const plan = QG.planner.compute(S.state, '2026-12-15', 'moi', {});
  const segs = QG.planner.moments(S.state, '2026-12-15', 'moi', plan);
  assert.ok(segs.some((s) => s.kind === 'event'));
  const placed = segs.filter((s) => s.kind === 'moment').reduce((n, s) => n + s.items.length, 0);
  assert.strictEqual(placed, plan.items.filter((i) => i.type === 'task').length);
  segs.filter((s) => s.kind === 'moment').forEach((s) => assert.ok(s.label));
});

console.log('Retours du 15/12');
test('priorités : une tâche importante prévue dans une semaine n’est pas suggérée', () => {
  const QG = fresh(); const S = QG.store;
  const loin = S.addTask({ title: 'Loin', priority: 'haute', dueDate: '2026-12-22', ownerId: 'moi' });
  const proche = S.addTask({ title: 'Proche', priority: 'normale', dueDate: '2026-12-16', ownerId: 'moi' });
  const top = QG.planner.topThree(S.state, '2026-12-15', 'moi').map((x) => x.t.id);
  assert.ok(!top.includes(loin.id)); assert.ok(top.includes(proche.id));
});
test('rendez-vous fait : tarif et règlement gardés par date, supprimés avec les exemples', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store;
  const ev = S.normEvent({ title: 'Cliente', date: '2026-12-15', start: '10:00', end: '11:00', domainId: 'freya-salon', recurrence: { freq: 'weekly', weekdays: [2], interval: 1 } });
  S.state.events.push(ev);
  S.setEventDone(ev, '2026-12-15', { amount: 65, payment: 'cb', note: '' });
  assert.strictEqual(S.eventDone(ev.id, '2026-12-15').amount, 65);
  assert.strictEqual(S.eventDone(ev.id, '2026-12-22'), null);
  assert.strictEqual(QG.U.fmtEuro(42.5), '42,50 €');
  S.removeDemo();
  assert.ok(S.eventDone(ev.id, '2026-12-15'), 'les vraies saisies sont conservées');
});

test('objectifs v3 : anciennes étapes et prochaine action deviennent des tâches, sans doublon', () => {
  const { QG } = load(NOW);
  const out = QG.store.migrate({ schemaVersion: 2, tasks: [{ id: 'x', title: 'Plomberie', projectId: 'p' }],
    projects: [{ id: 'p', name: 'SDB', domainId: 'maison', steps: [{ id: 's1', title: 'Démolition', done: true }, { id: 's2', title: 'Plomberie', done: false }], nextAction: 'Choisir le carrelage' }] });
  const mine = out.tasks.filter((t) => t.projectId === 'p').map((t) => t.title).sort();
  assert.strictEqual(mine.join('|'), 'Choisir le carrelage|Démolition|Plomberie');
  assert.strictEqual(out.tasks.find((t) => t.title === 'Démolition').status, 'terminee');
  assert.strictEqual(out.projects[0].steps.length, 0);
  const again = QG.store.migrate(out);
  assert.strictEqual(again.tasks.length, out.tasks.length);
});
test('objectifs : avancement et prochaine étape calculés à partir des tâches', () => {
  const QG = fresh(); const S = QG.store;
  const p = S.normProject({ name: 'Test' }); S.state.projects.push(p);
  const a = S.addTask({ title: 'A', projectId: p.id, createdAt: '2026-01-01T00:00:00Z' });
  S.addTask({ title: 'B', projectId: p.id, createdAt: '2026-01-01T00:00:01Z' });
  assert.strictEqual(S.nextStep(p).title, 'A');
  S.completeTask(a.id);
  assert.strictEqual(S.projectProgress(p), 50);
  assert.strictEqual(S.nextStep(p).title, 'B');
});

console.log('Phase 2a : salon et pesée');
test('salon : CA encaissé, panier moyen, impayés exclus, clientes actives', () => {
  const QG = fresh(); const S = QG.store, B = QG.business;
  const ev = (id, title, domainId) => ({ id, title, domainId });
  S.setEventDone(ev('a', 'Cliente — Inès (pose)', 'freya-salon'), '2026-12-02', { amount: 65, payment: 'cb', client: 'Inès' });
  S.setEventDone(ev('b', 'Cliente — Léa', 'freya-salon'), '2026-12-03', { amount: 45, payment: 'especes' });
  S.setEventDone(ev('c', 'Cliente — Sarah', 'freya-salon'), '2026-12-04', { amount: 50, payment: 'non_regle' });
  S.setEventDone(ev('d', 'Cliente — Inès', 'freya-salon'), '2026-10-20', { amount: 40, payment: 'cb' });
  S.setEventDone(ev('e', 'Dentiste', 'famille'), '2026-12-05', { amount: 30, payment: 'cb' });
  S.state.business.extra['freya-salon'] = { '2026-12': [{ id: 'x', label: 'Huile', amount: 12.5, date: '2026-12-06' }] };
  S.state.business.revenueTarget['freya-salon'] = 500; S.state.business.socialRate['freya-salon'] = 20;
  const m = B.month(S.state, 'freya-salon', '2026-12');
  assert.strictEqual(m.revenue, 122.5);
  assert.strictEqual(m.paidCount, 2);
  assert.strictEqual(m.avgBasket, 55);
  assert.strictEqual(m.unpaid.length, 1);
  assert.strictEqual(m.provision, 24.5);
  assert.strictEqual(m.progress, 25);
  assert.strictEqual(B.activeClients(S.state, 'freya-salon', '2026-12'), 2, 'Inès comptée une seule fois');
  assert.strictEqual(B.guessClient('Cliente fictive — Léa (remplissage)'), 'Léa');
});
test('pesée : moyenne sur 7 jours, saisie à la virgule, valeurs absurdes refusées', () => {
  const { QG } = load(NOW); const W = QG.weight;
  const map = { '2026-12-01': { kg: 70 }, '2026-12-05': { kg: 66 }, '2026-12-08': { kg: 64 }, '2026-12-09': { kg: 65 } };
  const st = W.stats(map, 62);
  assert.strictEqual(st.avg7, 65, 'moyenne des pesées du 3 au 9 décembre');
  assert.strictEqual(st.toGoal, 3);
  assert.strictEqual(W.parseKg('64,2'), 64.2);
  assert.strictEqual(W.parseKg('642'), null);
});
test('exemples phase 2 (pesées, encaissements) supprimés, vraies saisies gardées', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store;
  S.state.wellbeing.weights.moi['2026-12-15'] = { kg: 64 };
  S.removeDemo();
  assert.strictEqual(S.demoCount(), 0);
  assert.strictEqual(Object.keys(S.state.wellbeing.weights.moi).length, 1);
  assert.strictEqual(Object.keys(S.state.eventLog).length, 0);
});
test('migration : les domaines Freya deviennent « professionnels », les autres non', () => {
  const { QG } = load(NOW);
  const out = QG.store.migrate({ settings: { domains: [{ id: 'freya-salon', name: 'Freya' }, { id: 'maison', name: 'Maison' }] } });
  assert.strictEqual(out.settings.domains[0].pro, true);
  assert.strictEqual(out.settings.domains[1].pro, false);
});

test('routine tous les 2 jours : la suivante arrive 2 jours plus tard', () => {
  const QG = fresh(); const S = QG.store;
  const t = S.addTask({ title: 'Cuisine', domainId: 'maison', plannedDate: '2026-12-15', recurrence: { freq: 'daily', interval: 2 } });
  const next = S.completeTask(t.id);
  assert.strictEqual(next.plannedDate, '2026-12-17');
  assert.strictEqual(QG.recur.describe({ freq: 'daily', interval: 2 }).length > 0, true);
});

test('règlement en deux fois (espèces + CB) : total et répartition justes', () => {
  const QG = fresh(); const S = QG.store;
  S.setEventDone({ id: 'z', title: 'Cliente — Emma', domainId: 'freya-salon' }, '2026-12-10', { amount: 65, payment: 'mixte', payments: [{ mode: 'especes', amount: 30 }, { mode: 'cb', amount: 35 }], client: 'Emma' });
  const m = QG.business.month(S.state, 'freya-salon', '2026-12');
  assert.strictEqual(m.revenue, 65);
  assert.strictEqual(m.byPayment.especes, 30);
  assert.strictEqual(m.byPayment.cb, 35);
});

test('cliente devinée depuis le titre du rendez-vous', () => {
  const QG = fresh(); const B = QG.business;
  assert.strictEqual(B.guessClient('Inès remplissage'), 'Inès remplissage');
  assert.strictEqual(B.guessClient('Pose complète Léa'), 'Pose complète Léa');
  assert.strictEqual(B.guessClient('rdv avec Inès'), 'Inès');
  assert.strictEqual(B.guessClient('Inès Martin'), 'Inès Martin');
  assert.strictEqual(B.guessClient('RDV Sophie'), 'Sophie');
  assert.strictEqual(B.guessClient('Cliente : Julie'), 'Julie');
  assert.strictEqual(B.guessClient('Rendez-vous'), '');
});

test('priorités : une tâche « priorité haute » sans date est proposée (ex. colis)', () => {
  const QG = fresh(); const S = QG.store;
  const colis = S.addTask({ title: 'Aller chercher les colis', priority: 'haute', ownerId: 'moi' });
  const plusTard = S.addTask({ title: 'Plus tard', priority: 'haute', plannedDate: '2026-12-20', ownerId: 'moi' });
  const top = QG.planner.topThree(S.state, '2026-12-15', 'moi').map((x) => x.t.id);
  assert.ok(top.includes(colis.id)); assert.ok(!top.includes(plusTard.id));
});

test('routine en alternance : enfant 1 puis enfant 2 puis enfant 1', () => {
  const QG = fresh(); const S = QG.store;
  assert.ok(S.person('enfant1') && S.person('enfant2'));
  const t = S.addTask({ title: 'Salle de bain', domainId: 'maison', ownerId: 'enfant1', rotation: ['enfant1', 'enfant2'], plannedDate: '2026-12-19', recurrence: { freq: 'weekly', interval: 1, weekdays: [6] } });
  const n1 = S.completeTask(t.id); assert.strictEqual(n1.ownerId, 'enfant2'); assert.strictEqual(n1.plannedDate, '2026-12-26');
  const n2 = S.completeTask(n1.id); assert.strictEqual(n2.ownerId, 'enfant1');
});

test('routine sur plusieurs jours (mercredi, samedi, dimanche)', () => {
  const QG = fresh(); const S = QG.store;
  const t = S.addTask({ title: 'Cuisine', domainId: 'maison', plannedDate: '2026-12-16', recurrence: { freq: 'weekly', interval: 1, weekdays: [3, 6, 0] } });
  const n1 = S.completeTask(t.id); assert.strictEqual(n1.plannedDate, '2026-12-19');
  const n2 = S.completeTask(n1.id); assert.strictEqual(n2.plannedDate, '2026-12-20');
});

test('migration : enfants ajoutés sans toucher aux personnes existantes ; cliente « vous » réparée', () => {
  const { QG } = load(NOW);
  const out = QG.store.migrate({ settings: { people: [{ id: 'moi', name: 'Camille' }, { id: 'conjoint', name: 'Alex' }] },
    eventLog: { 'e|2026-12-10': { title: 'Rendez-vous Inès', client: 'vous', amount: 50, payment: 'cb' } } });
  assert.deepStrictEqual(out.settings.people.map((p) => p.id), ['moi', 'conjoint', 'enfant1', 'enfant2']);
  assert.strictEqual(out.settings.people[0].name, 'Camille');
  assert.strictEqual(out.eventLog['e|2026-12-10'].client, 'Inès');
});

test('éditorial : 3 semaines, 2 créneaux (mercredi, vendredi) ; un samedi = hors rythme', () => {
  const QG = fresh(); const S = QG.store, E = QG.editorial;
  S.state.posts.push(S.normPost({ date: '2026-12-18', subject: 'Avant/après', format: 'realisation' }));
  S.state.posts.push(S.normPost({ date: '2026-12-19', subject: 'Bonus samedi' }));
  const w = E.weeks(S.state, '2026-12-15');
  assert.strictEqual(w.length, 3);
  assert.strictEqual(w[0].monday, '2026-12-14');
  assert.strictEqual(JSON.stringify(w[0].slots.map((s) => s.date)), JSON.stringify(['2026-12-16', '2026-12-18']));
  assert.strictEqual(w[0].slots[1].post.subject, 'Avant/après');
  assert.strictEqual(w[0].extra[0].subject, 'Bonus samedi');
  assert.strictEqual(w[2].role, 'en préparation');
});

test('éditorial : contrôle — non validée à moins de 7 jours = urgent ; créneau vide signalé ; 3 carrousels = alerte', () => {
  const QG = fresh(); const S = QG.store, E = QG.editorial;
  S.state.posts.push(S.normPost({ date: '2026-12-16', subject: 'Limage', format: 'face_camera' }));
  ['2026-12-21', '2026-12-23', '2026-12-25'].forEach((d, i) => S.state.posts.push(S.normPost({ date: d, subject: 'C' + i, format: 'carrousel', validated: true })));
  const a = E.check(S.state, '2026-12-15');
  assert.strictEqual(a[0].level, 'late'); assert.ok(a[0].text.includes('Limage'));
  assert.ok(a.some((x) => x.text.startsWith('Créneau vide') && x.date === '2026-12-18'));
  assert.ok(a.some((x) => x.text.includes('3 carrousels')));
});

test('éditorial : tâches de préparation avant J-7, jamais le lundi, jamais dans le passé', () => {
  const QG = fresh(); const S = QG.store;
  const p = S.normPost({ id: 'pz', date: '2027-01-08', subject: 'Gel ou capsules', format: 'reel', shots: ['Plan 1', 'Plan 2'] });
  S.state.posts.push(p); S.syncPostTasks(p);
  const ts = S.postTasks('pz');
  assert.strictEqual(ts.length, 3);
  ts.forEach((t) => { assert.strictEqual(t.dueDate, '2027-01-01'); assert.ok(t.plannedDate <= '2027-01-01'); assert.notStrictEqual(QG.U.weekday(t.plannedDate), 1); assert.ok(t.plannedDate >= '2026-12-15'); });
  assert.strictEqual(ts.find((t) => t.postKind === 'tournage').subtasks.map((x) => x.title).join('|'), 'Plan 1|Plan 2');
  // Relancer la synchro ne crée pas de doublons et garde les plans déjà cochés
  ts.find((t) => t.postKind === 'tournage').subtasks[0].done = true;
  p.shots.push('Plan 3'); S.syncPostTasks(p);
  const tour = S.postTasks('pz').filter((t) => t.postKind === 'tournage');
  assert.strictEqual(tour.length, 1); assert.strictEqual(tour[0].subtasks.length, 3); assert.strictEqual(tour[0].subtasks[0].done, true);
  // Carrousel : pas de tournage
  const c = S.normPost({ id: 'pc', date: '2027-01-08', subject: 'Car', format: 'carrousel' }); S.state.posts.push(c); S.syncPostTasks(c);
  assert.ok(!S.postTasks('pc').some((t) => t.postKind === 'tournage'));
});

test('planification : une tâche éditoriale n’est jamais proposée un lundi', () => {
  const QG = fresh(); const S = QG.store;
  const t = S.addTask({ title: 'Monter le reel', ownerId: 'moi', plannedDate: '2026-12-21', avoidWeekdays: [1], size: 'rapide' });
  assert.ok(!QG.planner.candidates(S.state, '2026-12-21', 'moi').some((x) => x.id === t.id));   // lundi
  assert.ok(QG.planner.candidates(S.state, '2026-12-22', 'moi').some((x) => x.id === t.id));    // mardi
});

test('import de publications (réponse d’IA collée avec du texte autour) : jamais validées, doublon détecté', () => {
  const QG = fresh(); const S = QG.store;
  S.state.posts.push(S.normPost({ date: '2026-12-21', subject: 'Les 3 erreurs de limage' }));
  const txt = 'Voici tes publications :\n```json\n{"publications":[{"date":"2026-12-21","sujet":"Les 3 erreurs de limage","format":"Face caméra"},{"date":"23/12/2026","sujet":"Gel ou capsules","format":"carrousel","plans":["Slide 1"],"valide":true,"validated":true}]}\n```\nBonne journée !';
  const a = S.analyzeImport(txt);
  assert.strictEqual(a.errors.length, 0);
  assert.ok(a.items[0].duplicateOf); assert.strictEqual(a.items[0].value.format, 'face_camera');
  assert.strictEqual(a.items[1].value.date, '2026-12-23');
  S.applyImport(a);
  const p = S.state.posts.find((x) => x.subject === 'Gel ou capsules');
  assert.strictEqual(p.validated, false); assert.strictEqual(p.shots.join('|'), 'Slide 1');
});

test('données fictives : les publications d’exemple partent, les vraies restent', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store;
  assert.ok(S.state.posts.some((p) => p.demo));
  S.state.posts.push(S.normPost({ date: '2026-12-30', subject: 'Vraie' }));
  S.removeDemo();
  assert.strictEqual(JSON.stringify(S.state.posts.map((p) => p.subject)), '["Vraie"]');
});

test('migration : l’ancien rythme par défaut passe à mercredi + vendredi ; un rythme personnalisé est gardé', () => {
  const { QG } = load(NOW);
  const old = [{ wd: 1, theme: 'Humour ou personnalité' }, { wd: 3, theme: 'Expertise ou formation' }, { wd: 5, alt: 6, theme: 'Salon et clientèle locale' }];
  const a = QG.store.migrate({ settings: { editorial: { rhythm: old } } });
  assert.strictEqual(a.settings.editorial.rhythm.map((r) => r.wd).join(','), '3,5');
  const b = QG.store.migrate({ settings: { editorial: { rhythm: [{ wd: 2, theme: 'Mardi perso' }] } } });
  assert.strictEqual(b.settings.editorial.rhythm[0].theme, 'Mardi perso');
});

console.log('Mode de la semaine, banque d’idées, gagnants (v1.7)');
test('semaine chargée : moitié moins de tâches et de temps rempli', () => {
  const QG = fresh(); const S = QG.store, P = QG.planner;
  for (let i = 0; i < 20; i++) S.addTask({ title: 'T' + i, size: 'rapide', priority: 'haute', ownerId: 'moi' });
  const normal = P.compute(S.state, '2026-12-15', 'moi', {});
  P.setWeekMode(S.state, '2026-12-15', 'moi', 'chargee');
  const busy = P.compute(S.state, '2026-12-15', 'moi', {});
  const n = (pl) => pl.items.filter((i) => i.type === 'task').length;
  assert.ok(n(busy) <= 3 && n(busy) < n(normal), `${n(busy)} vs ${n(normal)}`);
  assert.ok(busy.stats.budget <= Math.ceil(normal.stats.budget / 2) + 1);
  assert.ok(busy.notes.some((x) => /chargée/.test(x)));
  // la semaine suivante reste normale
  assert.strictEqual(P.weekMode(S.state, '2026-12-22', 'moi'), 'normale');
});
test('vacances : seulement ce que j’ai étoilé ou prévu moi-même, routines maintenues, pas de priorités suggérées', () => {
  const QG = fresh(); const S = QG.store, P = QG.planner;
  const late = S.addTask({ title: 'En retard', size: 'rapide', dueDate: '2026-12-10', priority: 'haute', ownerId: 'moi' });
  const mine = S.addTask({ title: 'Réserver le gîte', size: 'rapide', plannedDate: '2026-12-15', ownerId: 'moi' });
  const routine = S.addTask({ title: 'Aspirateur', size: 'rapide', plannedDate: '2026-12-15', recurrence: { freq: 'daily', interval: 2 }, ownerId: 'moi' });
  P.setWeekMode(S.state, '2026-12-16', 'moi', 'vacances');   // n'importe quel jour de la semaine
  const plan = P.compute(S.state, '2026-12-15', 'moi', {});
  const ids = plan.items.map((i) => i.taskId);
  assert.ok(ids.includes(mine.id) && !ids.includes(late.id) && ids.includes(routine.id), 'les routines continuent en vacances');
  assert.strictEqual(P.topThree(S.state, '2026-12-15', 'moi').length, 0);
  P.setWeekMode(S.state, '2026-12-15', 'moi', 'normale');
  assert.strictEqual(JSON.stringify(S.state.settings.weekModes), '{}');
});
test('banque d’idées : une idée sans date n’a pas de tâches ; placée, elle en a', () => {
  const QG = fresh(); const S = QG.store, E = QG.editorial;
  const idea = S.normPost({ id: 'i1', date: null, subject: 'Mes 3 outils', theme: 'Expertise ou formation' });
  S.state.posts.push(idea);
  S.syncPostTasks(idea);
  assert.strictEqual(S.postTasks('i1').length, 0);
  assert.strictEqual(E.ideas(S.state).length, 1);
  assert.ok(E.weeks(S.state, '2026-12-15').every((w) => !w.posts.includes(idea)));
  const slots = E.freeSlots(S.state, '2026-12-15', 'Expertise ou formation');
  assert.ok(slots.length > 0 && QG.U.weekday(slots[0].date) === 3, 'le premier créneau proposé est un mercredi');
  idea.date = slots[0].date; S.syncPostTasks(idea);
  assert.ok(S.postTasks('i1').length >= 2);
  assert.strictEqual(E.ideas(S.state).length, 0);
});
test('import : une publication sans date devient une idée, avec son thème', () => {
  const QG = fresh(); const S = QG.store;
  const a = S.analyzeImport('{"publications":[{"sujet":"Idée sans date","date":null,"theme":"Salon et clientèle locale"}]}');
  assert.strictEqual(a.items.length, 1); assert.strictEqual(a.items[0].errors.length, 0);
  S.applyImport(a);
  const p = S.state.posts.find((x) => x.subject === 'Idée sans date');
  assert.ok(p && p.date === null && p.theme === 'Salon et clientèle locale' && p.validated === false);
});
test('gagnant : la variante est une idée sans date, liée à l’original, et la consigne IA le cite', () => {
  const QG = fresh(); const S = QG.store, E = QG.editorial;
  const p = S.normPost({ id: 'w1', date: '2026-12-09', subject: 'Vernis qui s’écaille', format: 'face_camera', script: 'Accroche', winner: true });
  S.state.posts.push(p);
  assert.strictEqual(E.winners(S.state).length, 1);
  assert.ok(E.published(S.state, '2026-12-15').includes(p));
  const v = E.variantOf(S.state, p);
  assert.ok(v.date === null && v.variantOf === 'w1' && v.validated === false && v.script === 'Accroche' && v.theme === 'Expertise ou formation');
});
console.log('Jauge du jour et bilan de la semaine (v1.9)');
test('jauge du jour : priorités + programme + routines, et ce qui en est fait', () => {
  const QG = fresh(); const S = QG.store, R = QG.review;
  const a = S.addTask({ title: 'A', size: 'rapide', ownerId: 'moi' }); a.starDate = '2026-12-15';
  const b = S.addTask({ title: 'B', size: 'rapide', ownerId: 'moi' }); b.starDate = '2026-12-15';
  S.addTask({ title: 'Ménage', plannedDate: '2026-12-15', recurrence: { freq: 'daily', interval: 2 }, ownerId: 'moi' });
  a.status = 'terminee'; a.doneAt = '2026-12-15T09:00:00Z';
  const d = R.day(S.state, '2026-12-15', 'moi');
  assert.strictEqual(d.total, 3); assert.strictEqual(d.done, 1); assert.strictEqual(d.pct, 33); assert.strictEqual(d.doneToday, 1);
});
test('bilan de la semaine : tâches par jour et par domaine, encaissé, poids, victoires', () => {
  const QG = fresh(); const S = QG.store, R = QG.review;
  const mk = (title, iso, o = {}) => { const t = S.addTask(Object.assign({ title, ownerId: 'moi' }, o)); t.status = 'terminee'; t.doneAt = iso; return t; };
  mk('Facture', '2026-12-14T10:00:00Z', { domainId: 'freya-salon', priority: 'haute' });
  mk('Courses', '2026-12-15T10:00:00Z', { domainId: 'maison' });
  mk('Hors semaine', '2026-12-08T10:00:00Z');
  mk('Minuit à Paris', '2026-12-13T23:30:00Z');      // lundi 14 à Paris
  S.state.eventLog.x1 = { domainId: 'freya-salon', date: '2026-12-15', amount: 65, payment: 'cb', title: 'Inès' };
  S.state.eventLog.x2 = { domainId: 'freya-salon', date: '2026-12-16', amount: 50, payment: 'non_regle', title: 'Léa' };
  S.state.wellbeing.weights.moi = { '2026-12-14': { kg: 65 }, '2026-12-15': { kg: 64.6 }, '2026-12-08': { kg: 65.4 } };
  const wk = R.week(S.state, '2026-12-14', 'moi');
  assert.strictEqual(wk.doneCount, 3);
  assert.strictEqual(wk.days[0].done, 2); assert.strictEqual(wk.days[1].done, 1);
  assert.strictEqual(wk.revenue, 65); assert.strictEqual(wk.rdvDone, 2);
  assert.strictEqual(wk.weightAvg, 64.8); assert.strictEqual(wk.weightDiff, -0.6);
  assert.ok(wk.wins.some((t) => t.title === 'Facture') && !wk.wins.some((t) => t.title === 'Courses'));
  assert.strictEqual(wk.domainRows.length, 3);
  assert.strictEqual(R.headline(wk), '3 choses bouclées, 65 € encaissés.');
});
console.log('Agenda du salon (flux iCal)');
const ICS_TEST = ['BEGIN:VCALENDAR', 'VERSION:2.0',
  'BEGIN:VEVENT', 'UID:a', 'DTSTART:20270104T093000Z', 'DTEND:20270104T103000Z',
  'SUMMARY:Cliente Test – Remplissage / pose sur ongles naturels — n', ' aturel / couleur',
  'DESCRIPTION:Remplissage\\nTél. +33600000000', 'CATEGORIES:RDV', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:b', 'DTSTART:20270707T080000Z', 'DTEND:20270707T090000Z', 'SUMMARY:Été Test – Pose', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:c', 'DTSTART:20261224T162400Z', 'DTEND:20270103T162500Z', 'SUMMARY:⛔ Bloqué – vacances ', 'CATEGORIES:Bloqué', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:d', 'DTSTART;VALUE=DATE:20270110', 'DTEND;VALUE=DATE:20270111', 'SUMMARY:Fermé', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:e', 'DTSTART:20270105T100000Z', 'SUMMARY:Annulée – Pose', 'STATUS:CANCELLED', 'END:VEVENT',
  'END:VCALENDAR'].join('\r\n');
test('flux iCal : heure de Paris (hiver et été), cliente, prestation, lignes repliées, sans téléphone', () => {
  const { QG } = load(NOW);
  const ev = QG.salonFeed.parse(ICS_TEST);
  const a = ev.find((e) => e.uid === 'a');
  assert.strictEqual(a.start, '2027-01-04'); assert.strictEqual(QG.U.toHHMM(a.startMin), '10:30'); assert.strictEqual(QG.U.toHHMM(a.endMin), '11:30');
  assert.strictEqual(a.client, 'Cliente Test');
  assert.strictEqual(a.service, 'Remplissage / pose sur ongles naturels — naturel / couleur');
  assert.strictEqual(QG.U.toHHMM(ev.find((e) => e.uid === 'b').startMin), '10:00');
  assert.ok(!/\+33|600000000/.test(JSON.stringify(ev)));
});
test('flux iCal : créneaux bloqués sur plusieurs jours, journée entière, annulés ignorés', () => {
  const { QG } = load(NOW);
  const ev = QG.salonFeed.parse(ICS_TEST);
  const c = ev.find((e) => e.uid === 'c');
  assert.ok(c.blocked); assert.strictEqual(c.service, 'vacances'); assert.strictEqual(c.end, '2027-01-03');
  const d = ev.find((e) => e.uid === 'd');
  assert.strictEqual(d.startMin, null); assert.strictEqual(d.end, '2027-01-10');
  assert.ok(!ev.find((e) => e.uid === 'e'));
});
test('flux iCal : le lien reste hors des sauvegardes ; la période inclut les blocages en cours', () => {
  const { QG, raw } = load(NOW);
  QG.store.load();
  QG.salonFeed.setUrl('https://exemple.test/agenda.ics?key=secret');
  QG.salonFeed.importText(ICS_TEST);
  assert.ok(!/secret/.test(JSON.stringify(QG.store.exportJSON ? QG.store.exportJSON() : QG.store.state)));
  assert.ok(!/secret/.test(raw['monqg:salonCache']));
  const w = QG.salonFeed.between('2026-12-28', '2027-01-04').map((e) => e.uid).sort();
  assert.deepStrictEqual(w, ['a', 'c']);
  assert.throws(() => QG.salonFeed.parse('<html>erreur</html>'));
});

test('flux iCal : les rendez-vous du salon entrent dans l’agenda et le planning (lecture seule)', () => {
  const { QG } = load(NOW);
  QG.store.load();
  QG.salonFeed.importText(ICS_TEST);
  const main = QG.store.state.settings.people[0].id;
  const jan4 = QG.recur.eventsOn(QG.store.state, '2027-01-04', main).filter((e) => e.salon);
  assert.strictEqual(jan4.length, 1);
  assert.strictEqual(jan4[0].start, '10:30'); assert.strictEqual(jan4[0].end, '11:30');
  assert.strictEqual(jan4[0].title, 'Cliente Test');
  const dec28 = QG.recur.eventsOn(QG.store.state, '2026-12-28').filter((e) => e.salon);
  assert.ok(dec28.length === 1 && dec28[0].blocked && dec28[0].allDay);
  const other = QG.store.state.settings.people.find((p) => p.id !== main);
  if (other) assert.strictEqual(QG.recur.eventsOn(QG.store.state, '2027-01-04', other.id).filter((e) => e.salon).length, 0);
});

test('flux iCal : prestation courte (Remplissage, Pose complète)', () => {
  const { QG } = load(NOW);
  assert.strictEqual(QG.salonFeed.short('Remplissage / pose sur ongles naturels — french / effets'), 'Remplissage');
  assert.strictEqual(QG.salonFeed.short('Pose complète — naturel / couleur'), 'Pose complète');
  assert.strictEqual(QG.salonFeed.short(''), '');
});

test('un anniversaire (répété chaque année depuis l’an 2000 si l’année est inconnue) apparaît chaque année', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store;
  S.state.events.push(S.normEvent({ id: 'b1', title: 'Anniversaire de Julie', date: '2000-01-28', allDay: true, start: null, end: null, who: ['moi'],
    recurrence: { freq: 'yearly', interval: 1, weekdays: [], until: null }, birthday: { name: 'Julie', year: null } }));
  assert.strictEqual(QG.recur.eventsOn(S.state, '2027-01-28', 'moi').filter((e) => e.id === 'b1').length, 1);
  assert.strictEqual(QG.recur.eventsOn(S.state, '2027-01-29', 'moi').filter((e) => e.id === 'b1').length, 0);
  assert.ok(S.state.settings.serviceColors && S.state.settings.serviceColors.pose, 'couleurs des prestations par défaut');
});

test('cheval : séances du mois × 13 €, par cavalière, séance supprimée non comptée', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store;
  S.state.events = S.state.events.filter((e) => !/quitation/.test(e.title));
  S.state.settings.people.find((p) => p.id === 'enfant1').name = 'Léo';
  const rec = (days) => ({ freq: 'weekly', interval: 1, weekdays: days, until: null });
  // Moi et Léo le lundi (un seul rendez-vous pour les deux), Léo seul le samedi (prénom dans le titre), moi le jeudi.
  S.state.events.push(S.normEvent({ id: 'h1', title: 'Équitation', date: '2027-01-04', start: '19:00', end: '20:00', who: ['moi', 'enfant1'], recurrence: rec([1]) }));
  S.state.events.push(S.normEvent({ id: 'h2', title: 'Cheval Léo', date: '2027-01-02', start: '10:00', end: '11:00', who: ['moi'], recurrence: rec([6]) }));
  S.state.events.push(S.normEvent({ id: 'h3', title: 'Cours de cheval', date: '2027-01-07', start: '18:00', end: '19:00', who: ['moi'], recurrence: rec([4]), exceptions: ['2027-01-14'] }));
  const r = QG.horse.month(S.state, '2027-01');
  const moi = r.riders.find((x) => x.id === 'moi'), e1 = r.riders.find((x) => x.id === 'enfant1');
  // Janvier 2027 : 4 lundis (4, 11, 18, 25), 5 samedis (2…30), 4 jeudis (7…28) dont le 14 supprimé.
  assert.strictEqual(moi.count, 4 + 3);
  assert.strictEqual(e1.count, 4 + 5);
  assert.strictEqual(r.total, 16 * 13);
  assert.strictEqual(r.price, 13);
});

test('travaux : sessions un week-end sur deux, week-end libre respecté, sessions dans l’agenda du conjoint', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store, W = QG.works;
  S.state.settings.travaux = Object.assign(W.defaults(), { enabled: true, interval: 2, days: [6], start: '09:00', end: '12:00', who: ['conjoint'], anchor: '2027-01-04', free: ['2027-01-23'] });
  // Samedis de janvier 2027 : 2, 9, 16, 23, 30. Semaine de référence : celle du 4 janv. → 9, 23 (libre), puis 6 févr. Le 2 janv. est hors rythme.
  assert.strictEqual(JSON.stringify(W.sessions(S.state, '2027-01-01', 3)), JSON.stringify(['2027-01-09', '2027-02-06', '2027-02-20']));
  const ev = QG.recur.eventsOn(S.state, '2027-01-09', 'conjoint').filter((e) => e.works);
  assert.strictEqual(ev.length, 1); assert.strictEqual(ev[0].start, '09:00');
  assert.strictEqual(QG.recur.eventsOn(S.state, '2027-01-09', 'moi').filter((e) => e.works).length, 0);
  S.state.settings.travaux.enabled = false;
  assert.strictEqual(QG.recur.eventsOn(S.state, '2027-01-09').filter((e) => e.works).length, 0);
});

test('travaux : budget du chantier et matériel à acheter avant la session où il est prévu', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store, W = QG.works;
  const p = S.normProject({ id: 'pc', name: 'Douche', domainId: 'maison', chantier: { room: 'Salle de bain', budgetEst: 1000, otherSpent: 50,
    materials: [{ id: 'a', name: 'Carrelage', qty: 5, price: 30, bought: true }, { id: 'b', name: 'Colle', qty: 2, price: 15, bought: false }] } });
  S.state.projects.push(p);
  const b = W.budget(p);
  assert.strictEqual(b.est, 1000); assert.strictEqual(b.bought, 150); assert.strictEqual(b.spent, 200); assert.strictEqual(b.matAll, 180);
  assert.strictEqual(W.toBuy(S.state, '2027-01-09').length, 0, 'rien de prévu ce jour-là');
  S.addTask({ title: 'Poser le carrelage', projectId: 'pc', domainId: 'maison', ownerId: 'conjoint', plannedDate: '2027-01-09' });
  const buy = W.toBuy(S.state, '2027-01-09');
  assert.strictEqual(buy.map((x) => x.m.name).join(), 'Colle');
});

test('migration : les objectifs Maison existants deviennent des chantiers, sans perte', () => {
  const { QG } = load(NOW);
  const out = QG.store.migrate({ schema: 3, projects: [{ id: 'x', name: 'Repeindre le couloir', domainId: 'maison', steps: [] }, { id: 'y', name: 'Autre', domainId: 'famille' }] });
  assert.ok(out.projects.find((p) => p.id === 'x').chantier, 'chantier créé');
  assert.strictEqual(out.projects.find((p) => p.id === 'x').name, 'Repeindre le couloir');
  assert.ok(!out.projects.find((p) => p.id === 'y').chantier);
});

test('cuisine : liste de courses = ingrédients regroupés, mis à l’échelle, sans les restes ni les articles retirés', () => {
  const { QG } = load(NOW); QG.store.load(); const K = QG.kitchen; const k = QG.store.state.kitchen;
  k.recipes = []; k.menus = {};
  const L = (t) => t.split('\n').map(K.parseLine);
  k.recipes.push(K.normRecipe({ id: 'a', name: 'Gratin', servings: 4, ingredients: L('400 g de pâtes\n2 gousses d’ail\n25 cl de crème\nsel') }));
  k.recipes.push(K.normRecipe({ id: 'b', name: 'Poulet', servings: 4, ingredients: L('1 kg de pommes de terre\n4 gousses d’ail\n1 poulet') }));
  const mon = '2027-01-04';
  k.menus['2027-01-04'] = { diner: { type: 'recipe', recipeId: 'a', servings: 8 } };            // double
  k.menus['2027-01-05'] = { diner: { type: 'recipe', recipeId: 'b', servings: 4 } };
  k.menus['2027-01-06'] = { dejeuner: { type: 'leftover', fromDate: '2027-01-05', fromSlot: 'diner' }, diner: { type: 'free', label: 'Pizza' } };
  const list = K.shoppingList(k, mon).items; const get = (n) => list.find((x) => K.key(x.name) === K.key(n));
  assert.strictEqual(get('pâtes').qty, 800);
  assert.strictEqual(get('ail').qty, 4 + 4, 'ail regroupé (2×2 + 4)');
  assert.strictEqual(K.display(get('crème').qty, get('crème').unit), '500 ml');
  assert.strictEqual(K.display(get('pommes de terre').qty, 'g'), '1 kg');
  assert.ok(get('sel') && get('sel').qty == null);
  assert.strictEqual(list.length, 6, 'pas de doublon, restes et repas libre n’ajoutent rien');
  K.shopState(k, mon).removed.push(get('sel').key);
  assert.strictEqual(K.shoppingList(k, mon).items.length, 5);
  assert.strictEqual(K.shoppingList(k, mon).removed.length, 1);
});

test('cuisine : rappel de décongélation la veille, exclusions signalées', () => {
  const { QG } = load(NOW); QG.store.load(); const K = QG.kitchen; const k = QG.store.state.kitchen;
  k.recipes = [K.normRecipe({ id: 'p', name: 'Poulet', ingredients: [K.parseLine('1 poulet'), K.parseLine('200 g de champignons')], prepAhead: { text: 'Sortir le poulet', daysBefore: 1 } })];
  k.menus = { '2027-01-06': { diner: { type: 'recipe', recipeId: 'p', servings: 4 } } };
  assert.strictEqual(K.reminders(k, '2027-01-05').length, 1);
  assert.strictEqual(K.reminders(k, '2027-01-06').length, 0);
  k.prefs.exclusions = ['Champignon'];
  assert.strictEqual(K.excluded(k, k.recipes[0]).join(), 'champignons');
});

test('import : recettes et menus depuis une réponse d’IA, sans écraser un repas déjà prévu', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store; const k = S.state.kitchen; k.recipes = []; k.menus = { '2027-01-04': { diner: { type: 'free', label: 'Déjà prévu' } } };
  const txt = 'Voici :\n```json\n' + JSON.stringify({ recettes: [{ nom: 'Chili', categorie: 'Plat', portions: 6, ingredients: ['500 g de bœuf haché', { nom: 'haricots rouges', quantite: 2, unite: 'boîtes' }], etapes: ['Faire revenir', 'Mijoter'], aAnticiper: { texte: 'Décongeler le bœuf', joursAvant: 1 } }],
    menus: [{ date: '2027-01-05', repas: 'soir', recette: 'Chili', personnes: 4 }, { date: '2027-01-04', repas: 'soir', recette: 'Chili' }, { date: '2027-01-06', repas: 'midi', libre: 'Cantine' }] }) + '\n```';
  const a = S.analyzeImport(txt);
  assert.strictEqual(a.errors.length, 0);
  assert.strictEqual(a.items.filter((i) => i.kind === 'menus' && i.replaces).length, 1, 'le 4 au soir remplacera le repas déjà prévu');
  S.applyImport(a);
  const r = k.recipes.find((x) => x.name === 'Chili');
  assert.ok(r && r.servings === 6 && r.ingredients.length === 2 && r.ingredients[1].unit === 'boîte' && r.prepAhead.daysBefore === 1);
  assert.strictEqual(k.menus['2027-01-05'].diner.recipeId, r.id);
  assert.strictEqual(k.menus['2027-01-04'].diner.recipeId, r.id, 'remplacé (coché dans l’aperçu)');
  assert.strictEqual(k.menus['2027-01-06'].dejeuner.type, 'free');
});

test('tâche à plusieurs : visible et planifiée pour chacune des personnes', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store;
  const t = S.addTask({ title: 'Litières', ownerId: 'enfant1', withIds: ['enfant2'], plannedDate: '2027-01-05' });
  assert.ok(S.isFor(t, 'enfant1') && S.isFor(t, 'enfant2') && !S.isFor(t, 'moi'));
  assert.strictEqual(S.peopleOf(t).join(), 'enfant1,enfant2');
});

test('cuisine : les repas deviennent des tâches (cuisiner + anticiper) qui suivent le menu', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store; const K = QG.kitchen; const k = S.state.kitchen;
  S.state.tasks = S.state.tasks.filter((t) => !t.kitchenRef); k.menus = {};
  const today = QG.U.today(); const d2 = QG.U.addDays(today, 2);
  k.recipes = [K.normRecipe({ id: 'p', name: 'Poulet', prepMin: 15, ingredients: [], prepAhead: { text: 'Sortir le poulet', daysBefore: 1 } })];
  k.menus[d2] = { diner: { type: 'recipe', recipeId: 'p', servings: 4 } }; S.commit();
  const kt = () => S.state.tasks.filter((t) => t.kitchenRef);
  assert.strictEqual(kt().length, 2);
  const ahead = kt().find((t) => t.kitchenRef.startsWith('ahead')); assert.strictEqual(ahead.plannedDate, QG.U.addDays(d2, -1));
  const cook = kt().find((t) => t.kitchenRef.startsWith('cook')); assert.strictEqual(cook.plannedDate, d2); assert.ok(/Cuisiner : Poulet/.test(cook.title));
  S.commit(); assert.strictEqual(kt().length, 2, 'pas de doublon');
  k.menus[d2].diner = { type: 'free', label: 'Resto' }; S.commit();
  assert.strictEqual(kt().length, 0, 'repas changé : tâches retirées');
});

test('cuisine : un repas à plusieurs plats (brunch) = une tâche et une coche par plat, courses cumulées', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store; const K = QG.kitchen; const k = S.state.kitchen;
  S.state.tasks = S.state.tasks.filter((t) => !t.kitchenRef); k.menus = {};
  const d = QG.U.today();
  k.recipes = [K.normRecipe({ id: 'a', name: 'Crêpes', servings: 4, ingredients: [K.parseLine('250 g de farine')] }), K.normRecipe({ id: 'b', name: 'Gaufres', servings: 4, ingredients: [K.parseLine('200 g de farine')] })];
  k.menus[d] = { dejeuner: { type: 'recipe', recipeId: 'a', servings: 8, more: [{ recipeId: 'b', servings: 8 }] } }; S.commit();
  const kt = S.state.tasks.filter((t) => t.kitchenRef && t.kitchenRef.startsWith('cook|'));
  assert.strictEqual(JSON.stringify(kt.map((t) => t.recipeId).sort()), JSON.stringify(['a', 'b']));
  assert.strictEqual(K.slotLabel(k, k.menus[d].dejeuner), 'Crêpes · Gaufres');
  const farine = K.shoppingAuto(k, d).find((x) => /farine/.test(x.name || x.label || ''));
  assert.ok(farine, 'farine dans la liste'); assert.strictEqual(Math.round(farine.qty), 900, '500 g + 400 g (pour 8)');
});

test('recettes : doublons détectés, fusion qui garde la plus complète et redirige les menus ; suppression groupée', () => {
  const { QG } = load(NOW); const K = QG.kitchen; const k = K.empty(); const L = (x) => K.parseLine(x);
  k.recipes = [
    K.normRecipe({ id: 'a', name: 'Quiche lorraine', ingredients: ['3 œufs', '200 g de lardons', '20 cl de crème'].map(L), steps: 'Mélanger. Cuire.' }),
    K.normRecipe({ id: 'b', name: 'quiche Lorraine', ingredients: ['3 œufs', '200 g de lardons', '20 cl de crème'].map(L), steps: 'Mélanger. Cuire.', favorite: true, notes: [{ id: 'n', text: 'Super', date: '2026-12-01' }] }),
    K.normRecipe({ id: 'c', name: 'Gaufres', ingredients: ['250 g de farine'].map(L) })];
  k.menus['2026-12-28'] = { diner: { type: 'recipe', recipeId: 'b', servings: 4 } };
  const g = K.duplicateGroups(k); assert.strictEqual(g.length, 1); assert.ok(g[0].identical);
  K.mergeGroup(k, g[0]);
  assert.strictEqual(k.recipes.length, 2); const q = k.recipes.find((r) => /quiche/i.test(r.name));
  assert.ok(q.favorite && q.notes.length === 1, 'favori et note conservés');
  assert.strictEqual(k.menus['2026-12-28'].diner.recipeId, q.id, 'menu redirigé');
  K.removeRecipes(k, [q.id]); assert.strictEqual(k.recipes.length, 1); assert.ok(!k.menus['2026-12-28'], 'repas vidé');
});

test('phrases du jour : toutes différentes sur un cycle complet, thèmes alternés, les miennes incluses, masquées exclues', () => {
  const { QG } = load(NOW); const A = QG.affirm; const v = QG.store.emptyVision();
  assert.strictEqual(A.all(v).length, 120);
  const days = Array.from({ length: 120 }, (_, i) => A.forDay(v, QG.U.addDays('2027-01-01', i)));
  assert.strictEqual(new Set(days.map((x) => x.id)).size, 120, '120 jours, 120 phrases différentes');
  assert.notStrictEqual(days[0].theme, days[1].theme, 'thèmes alternés');
  assert.strictEqual(A.forDay(v, '2027-01-01').id, A.forDay(v, '2027-01-01').id, 'stable pour un même jour');
  v.custom.push({ id: 'a1', text: 'Ma phrase', theme: 'argent' }); v.hidden.push('argent-0');
  const ids = A.all(v).map((x) => x.id); assert.ok(ids.includes('a1') && !ids.includes('argent-0'));
});

test('organise pour moi : jours, heures, durées, personnes, domaines ; pas d’urgence ; répartition sans surcharge', () => {
  const { QG } = load(NOW); QG.store.load(); const st = QG.store.state; const O = QG.organize;
  st.settings.people.find((p) => p.id === 'enfant1').name = 'Léo'; st.settings.people.find((p) => p.id === 'conjoint').name = 'Alex';
  const r = O.organize(st, 'demain 14h dentiste Léo\nposer les étagères pendant 2h\ncommander les gels urgent\nAlex : réparer la porte samedi\nappeler la banque 30 min', { period: 'semaine', today: '2026-12-28' });
  const [d, e, g, l, b] = r.items;
  assert.strictEqual(d.kind, 'event'); assert.strictEqual(d.date, '2026-12-29'); assert.strictEqual(d.start, '14:00'); assert.ok(d.who.includes('enfant1'));
  assert.strictEqual(e.durationMin, 120); assert.strictEqual(e.domainId, 'maison'); assert.ok(e.auto);
  assert.strictEqual(g.priority, 'normale'); assert.strictEqual(g.title, 'Commander les gels', 'le mot urgent est retiré du titre');
  assert.strictEqual(l.ownerId, 'conjoint'); assert.strictEqual(QG.U.weekday(l.date), 6);
  assert.strictEqual(b.durationMin, 30); assert.strictEqual(b.domainId, 'finances');
  const n0 = st.tasks.length, e0 = st.events.length; O.apply(st, r.items);
  assert.strictEqual(st.tasks.length - n0, 4); assert.strictEqual(st.events.length - e0, 1);
});

test('restes automatiques : le dîner du dimanche remplit le lundi midi (autre semaine) ; vider le midi ne le remet pas', () => {
  const { QG } = load(NOW); QG.store.load(); const st = QG.store.state; const K = QG.kitchen; const k = st.kitchen;
  const r = k.recipes[0]; const sun = '2026-12-27', mon = '2026-12-28';
  delete k.menus[mon]; (k.menus[sun] = k.menus[sun] || {}).diner = { type: 'recipe', recipeId: r.id, servings: 4 };
  K.autoLeftovers(k);
  assert.strictEqual(k.menus[mon].dejeuner.type, 'leftover'); assert.strictEqual(k.menus[mon].dejeuner.fromDate, sun);
  delete k.menus[mon].dejeuner; k.skipAuto = { [mon]: true }; K.autoLeftovers(k);
  assert.ok(!(k.menus[mon] || {}).dejeuner, 'midi vidé à la main : pas de nouveau report');
  delete k.skipAuto[mon]; K.autoLeftovers(k); delete k.menus[sun].diner; K.autoLeftovers(k);
  assert.ok(!(k.menus[mon] || {}).dejeuner, 'dîner supprimé : le reste auto disparaît');
});

test('organiseur : « en famille » / « tous ensemble » → toute la famille', () => {
  const QG = fresh(); const st = QG.store.state;
  const r = QG.organize.organize(st, 'samedi pique-nique en famille\nrandonnée tous ensemble dimanche', { period: 'semaine', who: 'moi', today: '2026-12-27' });
  const ids = st.settings.people.map((p) => p.id).sort();
  r.items.forEach((it) => { assert.deepStrictEqual(it.who.slice().sort(), ids); assert.ok(!/famille|ensemble/i.test(it.title), it.title); });
});

test('poubelle à négatif : la phrase ressort retournée, au présent, avec un thème', () => {
  const QG = fresh(); const R = QG.reframe;
  assert.strictEqual(R.flip('je me sens pas à la hauteur de mes ambitions'), 'Je me sens à la hauteur de mes ambitions.');
  // Phrase longue (virgules, « que ») : pas d'inversion mot à mot, une vraie réponse sur le sujet repéré.
  const long = "J'ai peur de ne pas être à la hauteur de mes ambitions, peur que ça rate, je me sens nulle";
  assert.strictEqual(R.flip(long), '');
  assert.strictEqual(R.topic(long), 'peur');
  for (let i = 0; i < 20; i++) assert.ok(R.answer(long).length > 20);
  assert.strictEqual(R.topic('aucune cliente cette semaine, l’agenda est vide'), 'pro');
  assert.strictEqual(R.flip('Je ne suis pas assez douée pour vendre mes formations'), 'Je suis douée pour vendre mes formations.');
  assert.strictEqual(R.flip('je suis trop grosse'), 'Je suis belle.');
  assert.strictEqual(R.flip("je n'y arriverai jamais"), 'J’y arrive.');
  assert.strictEqual(R.flip('bof'), '', 'rien à retourner : phrase boost seule');
  assert.strictEqual(R.theme('je n’ai pas assez d’argent'), 'argent');
  assert.ok(R.boost({}, 'argent').length > 10);
});

test('menus : décaler d’un jour (plus tard, plus tôt, refus si un repas serait écrasé)', () => {
  const { QG } = load(NOW); QG.store.load(); const K = QG.kitchen;
  const kit = { prefs: {}, menus: { '2027-01-04': { diner: { type: 'recipe', recipeId: 'r1' } }, '2027-01-05': { dejeuner: { type: 'leftover', fromDate: '2027-01-04', fromSlot: 'diner', auto: true }, diner: { type: 'free', text: 'Pizza' } }, '2027-01-02': { diner: { type: 'free', text: 'Resto' } } } };
  assert.strictEqual(K.shift(kit, '2027-01-04', 1), 2);
  assert.ok(kit.menus['2027-01-05'].diner.recipeId === 'r1' && kit.menus['2027-01-06'].diner.text === 'Pizza');
  assert.ok(!kit.menus['2027-01-04'], 'le 4 est libéré');
  assert.strictEqual(kit.menus['2027-01-02'].diner.text, 'Resto', 'avant la date : intact');
  assert.ok(!Object.values(kit.menus).some((m) => Object.values(m).some((v) => v.auto)), 'restes auto retirés (recalculés ensuite)');
  assert.strictEqual(K.shift(kit, '2027-01-03', -1), -1, 'le 2 a déjà un repas');
  assert.strictEqual(K.shift(kit, '2027-01-05', -1), 2);
  assert.strictEqual(kit.menus['2027-01-04'].diner.recipeId, 'r1');
});
test('vacances scolaires : jour de vacances selon la zone, rien sans zone', () => {
  const { QG } = load(NOW); QG.store.load(); const H = QG.schoolHol;
  assert.strictEqual(H.on('2027-03-01', 'B').name, "Vacances d'hiver");
  assert.strictEqual(H.on('2027-03-01', 'A'), null, 'zone A rentrée le 1er mars');
  assert.strictEqual(H.on('2026-12-25', 'B').name, 'Vacances de Noël');
  assert.strictEqual(H.on('2027-01-04', 'B'), null, 'rentrée le lundi 4 janvier');
  assert.strictEqual(H.on('2027-02-15', ''), null);
});

test('réseaux : publication décalée gardée dans son créneau, publiée hors du contrôle, idée déjà faite masquée', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store; const E = QG.editorial; const U = QG.U;
  const st = S.state; st.posts = [];
  const mon = U.startOfWeek(U.today()); const wed = U.addDays(mon, 2), thu = U.addDays(mon, 3), fri = U.addDays(mon, 4), sat = U.addDays(mon, 5);
  st.settings.editorial.rhythm = [{ wd: 3, theme: 'Expertise' }, { wd: 5, theme: 'Salon' }];
  st.posts.push(S.normPost({ id: 'a', date: thu, theme: 'Expertise', subject: 'A', posted: true }));
  st.posts.push(S.normPost({ id: 'b', date: sat, theme: 'Salon', subject: 'B' }));
  st.posts.push(S.normPost({ id: 'i1', subject: 'Idée faite', archived: true }));
  st.posts.push(S.normPost({ id: 'i2', subject: 'Idée' }));
  const w = E.weeks(st, U.today())[0];
  assert.strictEqual(w.slots.map((x) => x.post && x.post.id).join(','), 'a,b');
  assert.strictEqual(w.extra.length, 0);
  assert.strictEqual(E.check(st, mon).some((x) => x.postId === 'a'), false);
  assert.strictEqual(E.ideas(st).map((p) => p.id).join(','), 'i2');
  assert.strictEqual(E.doneIdeas(st).map((p) => p.id).join(','), 'i1');
});
test('réseaux : jour de tournage choisi → tâche Filmer/Photos ce jour-là, montage après ; idée sans date → tâche seule', () => {
  const { QG } = load(NOW); QG.store.load(); const S = QG.store; const U = QG.U;
  const today = U.today(); const shoot = U.addDays(today, 2);
  const po = S.normPost({ id: 'sh1', date: U.addDays(today, 20), subject: 'Test', format: 'reel', shootDate: shoot });
  S.state.posts.push(po); S.syncPostTasks(po);
  const t = (k) => S.postTasks('sh1').find((x) => x.postKind === k);
  assert.strictEqual(t('tournage').plannedDate, shoot);
  assert.strictEqual(t('tournage').title, 'Filmer : Test');
  assert.ok(t('montage').plannedDate > shoot);
  po.shootDate = U.addDays(today, 4); S.syncPostTasks(po);
  assert.strictEqual(t('tournage').plannedDate, U.addDays(today, 4));
  const idea = S.normPost({ id: 'sh2', subject: 'Idée', format: 'carrousel', shootDate: shoot });
  S.state.posts.push(idea); S.syncPostTasks(idea);
  assert.strictEqual(JSON.stringify(S.postTasks('sh2').map((x) => [x.title, x.plannedDate])), JSON.stringify([['Photos : Idée', shoot]]));
});
test('anonymisation : anciens identifiants de personnes convertis par rôle, prénoms gardés', () => {
  const { QG } = load(NOW); const S = QG.store;
  const old = { settings: { people: [{ id: 'a1', name: 'Prénom A' }, { id: 'b2', name: 'Prénom B' }, { id: 'k1', name: 'Enfant X', kid: true }, { id: 'k2', name: 'Enfant Y', kid: true }], currentPerson: 'a1' },
    tasks: [{ id: 't1', title: 'T', ownerId: 'b2', withIds: ['k1', 'k2'] }], wellbeing: { weights: { a1: { '2026-12-01': { kg: 60 } } } } };
  const out = S.migrate(old);
  assert.strictEqual(out.settings.people.map((p) => p.id + '=' + p.name).slice(0, 4).join(), 'moi=Prénom A,conjoint=Prénom B,enfant1=Enfant X,enfant2=Enfant Y');
  assert.strictEqual(out.settings.currentPerson, 'moi');
  assert.strictEqual(out.tasks[0].ownerId, 'conjoint'); assert.strictEqual(out.tasks[0].withIds.join(), 'enfant1,enfant2');
  assert.strictEqual(out.wellbeing.weights.moi['2026-12-01'].kg, 60);
  assert.strictEqual(S.migrate(out).settings.people.length, out.settings.people.length);
});

const P = (id, name, kid) => Object.assign({ id, name }, kid ? { kid: true } : {});
test('personnes en double : une fiche par personne, tâches et rendez-vous rattachés, rien de perdu, stable', () => {
  const { QG } = load(NOW); const S = QG.store;
  const st = { settings: { idMap: { a1: 'moi' }, people: [P('moi', 'A'), P('conjoint', 'B'), P('enfant1', 'X', 1), P('enfant2', 'Y', 1), P('enfant1', 'X', 1), P('enfant2', 'Y', 1), P('k1', 'X', 1), P('k2', 'Y', 1)], weekModes: { 'k1:2026-12-14': 'vacances' } },
    tasks: [{ id: 't', title: 'k1', ownerId: 'k1', withIds: ['enfant1', 'k2'] }], events: [{ id: 'e', title: 'E', who: ['k1', 'enfant1'] }],
    wellbeing: { moods: { k1: { '2026-12-01': { score: 3 } }, enfant1: { '2026-12-02': { score: 4 } } } } };
  const o = S.migrate(st);
  assert.strictEqual(o.settings.people.map((p) => p.id).join(), 'moi,conjoint,enfant1,enfant2');
  assert.strictEqual(o.tasks[0].ownerId, 'enfant1'); assert.strictEqual(o.tasks[0].withIds.join(), 'enfant1,enfant2'); assert.strictEqual(o.tasks[0].title, 'k1');
  assert.strictEqual(o.events[0].who.join(), 'enfant1');
  assert.strictEqual(Object.keys(o.wellbeing.moods.enfant1).length, 2);
  assert.strictEqual(o.settings.weekModes['enfant1:2026-12-14'], 'vacances');
  assert.strictEqual(JSON.stringify(o.settings.idMap), JSON.stringify({ a1: 'moi', k1: 'enfant1', k2: 'enfant2' }));
  assert.strictEqual(S.applyIdMap(JSON.stringify({ settings: { idMap: o.settings.idMap }, w: 'k1' }), o.settings.idMap), JSON.stringify({ settings: { idMap: o.settings.idMap }, w: 'enfant1' }));
  assert.strictEqual(S.migrate(o).settings.people.length, 4);
  const p = S.migrate({ settings: { people: [P('moi', 'A'), P('conjoint', 'B'), P('k1', 'X', 1), P('k2', 'Y', 1)] } }).settings.people;
  assert.strictEqual(p.map((x) => x.id + x.name).join(), 'moiA,conjointB,enfant1X,enfant2Y');
});
test('envies : anciennes listes rangées du côté commun, « pour moi » et listes créées restent privées, sans effet la 2e fois', () => {
  const { QG } = load(NOW); const S = QG.store;
  const o = S.migrate({ wishes: { budget: '50 €', cats: [{ k: 'wc1', t: 'Ma liste', i: 'gift', tone: 'rose' }], items: [{ id: 'a', cat: 'livres', text: 'L', createdAt: NOW }, { id: 'b', cat: 'moi', text: 'M' }, { id: 'c', cat: 'wc1', text: 'C' }] } });
  assert.strictEqual(o.famWishes.items.map((x) => x.id).join(), 'a'); assert.strictEqual(o.wishes.items.map((x) => x.id).join(), 'b,c'); assert.strictEqual(o.wishes.budget, '50 €');
  assert.strictEqual(JSON.stringify(S.migrate(JSON.parse(JSON.stringify(o))).famWishes), JSON.stringify(o.famWishes));
});
test('envies : fusion sans perte, suppression respectée, même résultat dans les deux sens', () => {
  const { QG } = load(NOW); const D = QG.wishes; const w = (id, at, text, ord) => ({ id, cat: 'livres', text, at, ord });
  const a = { items: [w('1', 10, 'un', 1), w('2', 30, 'deux modifié', 2), w('4', 5, 'retiré', 4)], cats: [], gone: {} };
  const b = { items: [w('1', 10, 'un', 1), w('2', 20, 'deux', 2), w('3', 15, 'trois', 1.5)], cats: [], gone: { 4: 9 } };
  const m = D.merge(a, b); assert.strictEqual(m.items.map((x) => x.text).join(), 'un,trois,deux modifié');
  assert.strictEqual(JSON.stringify(m), JSON.stringify(D.merge(b, a))); assert.strictEqual(JSON.stringify(D.merge(m, a)), JSON.stringify(m));
});
test('envies : ranger, changer de liste, cadenas, et refus de privatiser l’idée d’un autre', () => {
  const { QG } = load(NOW); const S = QG.store; S.state = S.migrate({}); const D = QG.wishes, st = S.state;
  const [x, y, z] = ['x', 'y', 'z'].map((t) => D.add(st, 'livres', t, 'moi')); const names = (k) => D.itemsOf(st, k).map((i) => i.text).join();
  D.move(st, z, 'livres', x.id); assert.strictEqual(names('livres'), 'z,x,y'); D.move(st, z, 'livres', y.id); assert.strictEqual(names('livres'), 'x,z,y');
  D.move(st, y, 'moi', null); assert.ok(D.isPrivate(st, y)); assert.ok(!JSON.stringify(st.famWishes.items).includes('"y"'));
  D.move(st, y, 'livres', null); assert.strictEqual(names('livres'), 'x,z,y'); assert.strictEqual(D.merge(st.famWishes, { items: [], cats: [], gone: st.famWishes.gone }).items.length, 3, 'remise en commun : pas effacée par son ancienne suppression');
  const o = D.add(st, 'livres', 'idée', 'enfant1'); assert.strictEqual(D.canMove(st, o, 'moi', 'moi'), false); assert.strictEqual(D.canMove(st, o, 'restos', 'moi'), true);
  const l = D.addList(st, { t: 'L', i: 'gift', tone: 'rose', priv: true }, 'moi'); D.add(st, l.k, 'secret', 'moi'); assert.ok(!JSON.stringify(st.famWishes).includes('secret'));
  D.setPrivate(st, l.k, false); assert.ok(JSON.stringify(st.famWishes.items).includes('secret')); D.add(st, l.k, 'autre', 'enfant2'); assert.strictEqual(D.canLock(st, l.k, 'moi'), false);
});
test('envies → agenda : titre avec verbe, privé reste perso ; chantiers hors objectifs et hors ménage', () => {
  const { QG } = load(NOW); const S = QG.store; S.state = S.migrate({ projects: [{ id: 'c', name: 'C', domainId: 'maison' }, { id: 'o', name: 'O', domainId: 'maison', chantier: null }], tasks: [{ id: 's', title: 'Poncer', projectId: 'c', domainId: 'maison' }, { id: 'm', title: 'Vitres', domainId: 'maison' }] });
  const D = QG.wishes, st = S.state; const t = D.taskFor(st, D.add(st, 'livres', 'Titre', 'moi'), '2026-12-20');
  assert.strictEqual(t.title, 'Acheter : Titre'); assert.strictEqual(t.domainId, 'famille'); assert.strictEqual(D.taskFor(st, D.add(st, 'cadeaux', 'G', 'moi'), '2026-12-20').domainId, 'perso');
  assert.strictEqual(S.goals().map((p) => p.id).join(), 'o'); assert.strictEqual(st.tasks.filter((x) => S.isWorksTask(x)).map((x) => x.id).join(), 's');
});
test('prénoms en minuscules : jamais pris pour un identifiant, et retrouvés s’ils ont été remplacés', () => {
  const { QG } = load(NOW); const S = QG.store;
  const o = S.migrate({ settings: { people: [P('zoe', 'zoe'), P('max', 'max'), P('lou', 'lou', 1), P('tom', 'tom', 1)] }, tasks: [{ id: 't', title: 'zoe', ownerId: 'zoe' }] });
  assert.strictEqual(o.settings.people.map((p) => p.id + '=' + p.name).join(), 'moi=zoe,conjoint=max,enfant1=lou,enfant2=tom'); assert.strictEqual(o.tasks[0].ownerId, 'moi'); assert.strictEqual(o.tasks[0].title, 'zoe');
  assert.strictEqual(JSON.parse(S.applyIdMap(JSON.stringify({ people: [P('zoe', 'zoe')] }), o.settings.idMap)).people.map((p) => p.id + p.name).join(), 'moizoe');
  o.settings.people[0].name = 'moi'; o.settings.people[1].name = 'conjoint'; S.restoreNames(o, []); assert.strictEqual(o.settings.people.map((p) => p.name).join(), 'Zoe,Max,lou,tom');
  const q = S.migrate({ settings: { people: [P('moi', 'moi'), P('conjoint', 'B')] } }); S.restoreNames(q, [{ data: JSON.stringify({ settings: { people: [P('moi', 'moi')] } }) }, { data: JSON.stringify({ settings: { people: [P('moi', 'Zoé')] } }) }]); assert.strictEqual(q.settings.people[0].name, 'Zoé');
});
test('horaires partagés : une plage par jour, aucun détail, rien si désactivé ou si la lecture est plus ancienne', () => {
  const { QG } = load(NOW); const S = QG.store, W = QG.workHours; const ev = (t, s, e, d) => ({ id: t, title: t, date: '2026-12-16', start: s, end: e, domainId: d, who: ['moi'] });
  S.state = S.migrate({ events: [ev('Cliente secrète', '10:00', '11:30', 'freya-salon'), ev('Autre cliente', '16:00', '18:15', 'freya-salon'), ev('Kiné', '19:00', '20:00', 'perso')] });
  const x = W.build(S.state, 'moi', null, 1000); assert.strictEqual(JSON.stringify(x.days), '{"2026-12-16":["10:00","18:15"]}'); assert.ok(!/secr|cliente|kin/i.test(JSON.stringify(x)));
  S.state.workHours = { moi: x }; assert.strictEqual(W.build(S.state, 'moi', null, 2000), null);
  assert.strictEqual(W.on(S.state, '2026-12-16', 'conjoint')[0].text, 'travaille de 10 h à 18 h 15'); assert.strictEqual(W.on(S.state, '2026-12-17', 'conjoint')[0].range, null); assert.strictEqual(W.on(S.state, '2026-12-16', 'moi').length, 0);
  S.state.workHours.moi = Object.assign({}, x, { src: 'agenda en ligne', read: '2026-12-15T06:00:00Z' }); S.state.events = [];
  assert.strictEqual(W.build(S.state, 'moi', null, 3000), null); assert.strictEqual(W.build(S.state, 'moi', { at: '2026-12-14T06:00:00Z' }, 3000), null);
  S.state.settings.shareHours = false; assert.strictEqual(JSON.stringify(W.build(S.state, 'moi', null, 4000).days), '{}');
  assert.strictEqual(W.merge({ moi: { at: 1 } }, { moi: { at: 2 } }).moi.at, 2); assert.strictEqual(W.merge({ moi: { at: 2 } }, {}).moi.at, 2);
});
test('cuisine : le conjoint par défaut, repas à venir compris, choix suivants gardés', () => {
  const { QG } = load(NOW); const S = QG.store; const meal = (c) => ({ type: 'recipe', recipeId: 'r', cook: c });
  const o = S.migrate({ kitchen: { recipes: [], prefs: { cook: 'moi' }, menus: { '2026-12-10': { diner: meal('moi') }, '2026-12-18': { diner: meal('moi') } } } });
  assert.strictEqual(o.kitchen.prefs.cook, 'conjoint'); assert.strictEqual(o.kitchen.menus['2026-12-18'].diner.cook, undefined); assert.strictEqual(o.kitchen.menus['2026-12-10'].diner.cook, 'moi');
  o.kitchen.menus['2026-12-18'].diner.cook = 'moi'; assert.strictEqual(S.migrate(o).kitchen.menus['2026-12-18'].diner.cook, 'moi');
});
test('posts Instagram : ancien et nouveau format, collections, accents, jamais réimportés une fois triés', () => {
  const { QG } = load(NOW); const I = QG.insta; const u = (c, k = 'reel') => `https://www.instagram.com/${k}/${c}/`; const j = (x) => JSON.parse(JSON.stringify(x));
  const old = I.fromJson({ saved_saved_media: [{ title: 'nail.art', string_map_data: { 'Saved on': { href: u('AAAAA1'), timestamp: 1790000000 } } }, { title: 'chef', string_map_data: { 'Saved on': { href: u('BBBBB2', 'p'), timestamp: 1780000000 } } }] });
  assert.deepStrictEqual(j(old[0]), { c: 'AAAAA1', k: 'reel', by: 'nail.art', t: '', col: '', at: 1790000000000 }); assert.strictEqual(old.length, 2);
  const neu = I.fromJson([{ timestamp: 1788756559, media: [], label_values: [{ label: 'URL', value: u('AAAAA1') }, { label: 'Caption', value: 'Pose d\u00c3\u00a9licate en gel. #nails' }, { title: 'Hashtags', dict: [{ dict: [{ label: 'Name', value: 'nails' }] }] }, { title: 'Owner', dict: [{ dict: [{ label: 'URL', value: 'https://linktr.ee/x' }, { label: 'Name', value: 'Nail Art Studio' }, { label: 'Username', value: 'nail.art' }] }] }] }]);
  assert.strictEqual(neu.length, 1); assert.strictEqual(neu[0].by, 'nail.art'); assert.strictEqual(neu[0].t, 'Pose délicate en gel. #nails'); assert.strictEqual(I.title(neu[0]), 'Pose délicate en gel.');
  const col = I.fromJson({ saved_saved_collections: [{ title: 'Collection', string_map_data: { Name: { value: 'Recettes' }, 'Creation Time': { timestamp: 1700000000 } } }, { string_map_data: { Name: { href: u('BBBBB2', 'p'), value: 'chef' }, 'Added Time': { timestamp: 1780000000 } } }] }, true);
  assert.strictEqual(col[0].by, 'chef'); assert.ok(['Recettes', 'Collection'].includes(col[0].col)); assert.strictEqual(col[0].col, 'Recettes');
  const all = I.join([old, neu, col]); assert.strictEqual(all.length, 2); assert.strictEqual(all.find((x) => x.c === 'AAAAA1').t, 'Pose délicate en gel. #nails'); assert.strictEqual(all.find((x) => x.c === 'BBBBB2').col, 'Recettes');
  const st = {}; assert.strictEqual(I.add(st, all, 1785000000000).added, 1); assert.strictEqual(I.add(st, all).added, 1);
  const t = I.take(st, ['AAAAA1']); assert.strictEqual(st.insta.items.length, 1); assert.strictEqual(I.add(st, all).added, 0); I.putBack(st, t); assert.strictEqual(st.insta.items.length, 2);
  assert.strictEqual(I.safeLink('javascript:alert(1)//https://www.instagram.com/p/AAAAA1/'), ''); assert.strictEqual(I.fix('déjà 💅'), 'déjà 💅');
});
test('batterie : lundis passés comptés, à venir à part, absence retirée puis remise', () => {
  const { QG } = load(NOW); const S = QG.store, B = QG.drums; S.state = S.migrate({});
  B.create(S.state); const e = S.state.events.find((x) => x.id === 'batterie'); assert.strictEqual(e.date, '2026-12-21'); assert.strictEqual(e.start, '17:30');
  e.date = '2026-12-07'; let r = B.month(S.state, '2026-12'); assert.deepStrictEqual([r.count, r.total, r.planned, r.plannedTotal], [2, 40, 2, 40]);   // 7, 14 passés ; 21, 28 à venir
  assert.strictEqual(B.toggle(S.state, 'batterie', '2026-12-14'), true); r = B.month(S.state, '2026-12'); assert.deepStrictEqual([r.count, r.list.length], [1, 4]); assert.ok(!QG.recur.eventsOn(S.state, '2026-12-14').some((x) => x.id === 'batterie'));
  B.toggle(S.state, 'batterie', '2026-12-14'); assert.strictEqual(B.month(S.state, '2026-12').count, 2);
  QG.U._fakeNow = '2026-12-21T16:00:00Z'; assert.strictEqual(B.month(S.state, '2026-12').count, 2); QG.U._fakeNow = '2026-12-21T16:31:00Z'; assert.strictEqual(B.month(S.state, '2026-12').count, 3);
  assert.ok(!B.is({ title: 'Changer la batterie de la voiture' })); assert.strictEqual(B.merge({ at: 2, price: 1 }, { at: 1, price: 9 }).price, 1);
});
test('batterie notée à la main (rendez-vous ou tâche), une seule par jour, jamais celle de la voiture', () => {
  const { QG } = load(NOW); const S = QG.store, B = QG.drums; S.state = S.migrate({}); const n = () => B.month(S.state, '2026-12').count;
  S.state.events.push(S.normEvent({ id: 'x', title: 'Séance de batterie', date: '2026-12-07', start: '17:30', end: '18:30', who: ['conjoint'] })); assert.strictEqual(n(), 1);
  S.state.tasks.push(S.normTask({ id: 't', title: 'batterie', plannedDate: '2026-12-07' }), S.normTask({ id: 'u', title: 'Batterie', plannedDate: '2026-12-01' }), S.normTask({ id: 'v', title: 'Batterie de la voiture', plannedDate: '2026-12-02' })); assert.strictEqual(n(), 2);
  assert.strictEqual(B.addOne(S.state, '2026-12-07'), false); assert.strictEqual(B.addOne(S.state, '2026-12-14', '17:30'), true); assert.strictEqual(n(), 3);
});
test('cuisine : une seule tâche par repas après deux créations, et recettes identiques fusionnées', () => {
  const { QG } = load(NOW); const S = QG.store, K = QG.kitchen; S.state = S.migrate({}); const k = S.state.kitchen; const r = (id, x) => K.normRecipe(Object.assign({ id, name: 'Crêpes', ingredients: K.parseIngredients ? K.parseIngredients('250 g de farine\n3 oeufs\n50 cl de lait') : [], steps: 'Mélanger.' }, x));
  k.recipes.push(r('a'), r('b'), r('c', { name: 'Gaufres', ingredients: [], steps: 'Autre' })); k.menus['2026-12-16'] = { diner: { type: 'recipe', recipeId: 'b' } };
  K.syncTasks(S.state); const t = S.state.tasks.filter((x) => x.kitchenRef); assert.strictEqual(t.length, 1); S.state.tasks.push(Object.assign({}, t[0], { id: 'zz', status: 'terminee' })); K.syncTasks(S.state);
  assert.strictEqual(S.state.tasks.filter((x) => x.kitchenRef).map((x) => x.id).join(), 'zz');
  assert.strictEqual(K.mergeIdentical(k), 1); assert.strictEqual(k.recipes.length, 2); assert.ok(k.recipes.some((x) => x.id === k.menus['2026-12-16'].diner.recipeId));
});
test('agenda commun : tout est partagé sauf travail, cliente, cadenas et exemples ; pas de conflit entre deux personnes', () => {
  const { QG } = load(NOW); const S = QG.store; S.state = S.migrate({});
  const src = fs.readFileSync(path.join(__dirname, '../js/sync.js'), 'utf8'); new Function('window', 'localStorage', 'document', 'navigator', src)({ QG, addEventListener() {} }, { getItem: () => null, setItem() {}, removeItem() {} }, { addEventListener() {} }, { onLine: true });
  const sh = (x) => QG.sync.isShared(S.state, 'events', S.normEvent(Object.assign({ who: ['moi'] }, x)), 'moi');
  assert.ok(sh({ title: 'Kiné' })); assert.ok(sh({ title: 'Perso', domainId: 'perso' }));
  assert.ok(!sh({ lock: true, shared: true, who: ['moi', 'conjoint'], domainId: 'famille' })); assert.ok(!sh({ lock: true, title: 'Batterie' })); assert.ok(!sh({ domainId: 'freya-salon', shared: true })); assert.ok(!sh({ client: 'X' })); assert.ok(!sh({ demo: true }));
  assert.ok(!QG.sync.isShared(S.state, 'tasks', S.normTask({ title: 'À moi' }), 'moi'));
  const e = (who) => S.normEvent({ start: '10:00', end: '11:00', who }); assert.strictEqual(QG.recur.conflicts([e(['moi']), e(['conjoint'])]).length, 0); assert.strictEqual(QG.recur.conflicts([e(['moi']), e(['conjoint', 'moi'])]).length, 1);
});
test('hors vacances scolaires : rien avant la case cochée, pause pendant, reprise après ; batterie', () => {
  const { QG } = load(NOW); const S = QG.store, R = QG.recur, B = QG.drums; S.state = S.migrate({}); const r = { freq: 'weekly', interval: 1, weekdays: [1], until: null };
  const on = (rule, d) => R.occursOn(rule, '2026-10-05', d); R.setHol(r, 'A', '2026-12-16');
  assert.ok(on(r, '2026-10-19')); assert.ok(!on(r, '2026-12-21')); assert.ok(!on(r, '2026-12-28')); assert.ok(on(r, '2027-01-04')); assert.ok(!on(r, '2027-02-15')); assert.ok(on(r, '2027-03-01'));
  R.setHol(r, 'C', '2027-05-01'); assert.strictEqual(r.hol.from, '2026-12-16'); assert.ok(/hors vacances/.test(R.describe(r))); R.setHol(r, ''); assert.ok(on(r, '2026-12-21'));
  B.create(S.state); B.setHol(S.state, 'A'); assert.strictEqual(B.month(S.state, '2026-12').list.length, 0); assert.ok(B.addOne(S.state, '2026-12-21')); assert.strictEqual(B.month(S.state, '2026-12').planned, 1); B.setHol(S.state, ''); assert.strictEqual(B.month(S.state, '2026-12').planned, 2);
});
test('fusion à trois : ajouts des deux côtés, suppressions respectées, modification gardée, cuisine', () => {
  const { QG } = load(NOW); const src = fs.readFileSync(path.join(__dirname, '../js/sync.js'), 'utf8'); new Function('window', 'localStorage', 'document', 'navigator', src)({ QG, addEventListener() {} }, { getItem: () => null, setItem() {}, removeItem() {} }, {}, {}); const Y = QG.sync;
  const x = (id, t) => ({ id, t: t || id }); const b = Y.baseOf('events', [x('a'), x('b'), x('c'), x('d'), x('e')]);
  const r = Y.merge3('events', [x('a', 'ici'), x('c'), x('d'), x('e', 'ici'), x('new1')], [x('a'), x('b'), x('c', 'là'), x('e', 'là'), x('new2')], b, false).value;
  assert.strictEqual(r.map((y) => y.id + ':' + y.t).sort().join(), 'a:ici,c:là,e:là,new1:new1,new2:new2');   // b supprimé ici, d supprimé là-bas
  assert.strictEqual(Y.merge3('events', [x('e', 'ici')], [x('e', 'là')], b, true).value[0].t, 'ici'); assert.strictEqual(Y.merge3('events', [x('a')], [x('z')], {}, false).value.length, 2);
  const k0 = { recipes: [x('r')], menus: { j: { midi: 1 } }, shopping: {}, prefs: { p: 1 } }; const k = Y.merge3('kitchen', { recipes: [x('r'), x('s')], menus: { j: { midi: 1, diner: 2 } }, shopping: {}, prefs: { p: 1 } }, { recipes: [x('r'), x('t')], menus: { j: { midi: 3 } }, shopping: {}, prefs: { p: 2 } }, Y.baseOf('kitchen', k0), false).value;
  assert.strictEqual(k.recipes.map((y) => y.id).sort().join(), 'r,s,t'); assert.strictEqual(JSON.stringify([k.menus.j.midi, k.menus.j.diner, k.prefs.p]), '[3,2,2]');
});
test('posts Instagram : vrai format français, compte et collection justes malgré hashtags et liens cités', () => {
  const { QG } = load(NOW); const I = QG.insta; const url = (c) => ({ label: 'URL', value: `https://www.instagram.com/reel/${c}/` });
  const post = (c, cap) => [url(c), { label: 'LÃ©gende', value: cap }, { label: 'Titre', value: '' }, { dict: [{ dict: [{ label: 'Nom', value: 'nailart' }], title: '' }], title: 'Hashtags' }, { dict: [{ dict: [{ label: 'URL', value: '' }, { label: 'Nom', value: 'Studio Test' }, { label: 'Nom de profil', value: 'studio.test' }], title: '' }], title: 'PropriÃ©taire' }];
  const l = I.parse('saved_posts.json', JSON.stringify([{ timestamp: 1700000000, media: [], label_values: post('AAAAA1', 'Voir https://www.instagram.com/p/ZZZZZ9/') }]));
  const c = I.parse('saved_collections.json', JSON.stringify([{ timestamp: 1, label_values: [{ label: 'Nom', value: 'Halloween' }, { label: 'Type', value: 'x' }, { title: 'Contenu multimÃ©dia', dict: [{ dict: post('AAAAA1', 'a'), title: '' }, { dict: post('BBBBB2', 'b'), title: '' }] }] }]));
  const r = I.join([l, c]); assert.strictEqual(r.map((x) => [x.c, x.by, x.col, x.at].join(':')).sort().join(), 'AAAAA1:studio.test:Halloween:1700000000000,BBBBB2:studio.test:Halloween:0'); assert.ok(r[0].t.startsWith('Voir'));
});
test('recettes : rangement par repas et par ingrédient principal', () => {
  const { QG } = load(NOW); const K = QG.kitchen; const r = (name, ing, category) => K.normRecipe({ name, category: category || 'Plat', ingredients: ing.map((n) => ({ name: n, qty: null, unit: '' })) });
  const m = (...a) => K.mainOf(r(...a));
  assert.strictEqual(m('Pâtes façon soupe à l’oignon', ['gros oignons', 'pâtes courtes', 'bouillon de poule', 'comté râpé']), 'Pâtes');
  assert.strictEqual(m('Nouilles au poulet, curry panang et coco', ['fusilli', 'blanc de poulet', 'pâte de curry panang']), 'Poulet et volaille');
  assert.strictEqual(m('Pâtes croustillantes au saumon', ['pâtes', 'saumon']), 'Poissons');
  assert.strictEqual(m('Pommes de terre gratinées', ['pommes de terre', 'lait', 'gruyère râpé']), 'Pommes de terre');
  assert.strictEqual(m('Curry express', ['pâte de curry', 'sauce poisson', 'vinaigre de riz', 'pois chiches']), 'Légumes, œufs et fromage');
  assert.strictEqual(m('Quiche du dimanche', ['pâte brisée', 'œufs', 'lardons']), 'Viandes');
  assert.strictEqual(m('Tarte aux pommes', ['pommes', 'oeufs'], 'Dessert'), ''); assert.strictEqual(m('Mystère', ['eau']), 'Autre');
  const x = r('Quiche', ['lardons']); x.main = 'Œufs'; assert.strictEqual(K.mainOf(x), 'Légumes, œufs et fromage'); x.main = 'Pâtes'; assert.strictEqual(K.mainOf(x), 'Pâtes');
  const meal = (name, category, more) => K.mealOf(Object.assign({ name, category, ingredients: [] }, more));
  assert.strictEqual(['Gâteau / goûter', 'Dessert', 'goûter', 'Biscuits'].map((c) => meal('X', c)).filter((v, i, l) => l.indexOf(v) === i).join(), 'Goûters et desserts');
  assert.strictEqual([meal('Cookies', 'Plat'), meal('Gâteau de pommes de terre', 'Plat'), meal('Cookies', 'Plat', { catSet: true }), meal('Salade de riz', 'Plat'), meal('X', 'Apéritif'), meal('X', 'Sauce')].join('|'), 'Goûters et desserts|Plats|Plats|Salades et soupes|Entrées et apéro|Sauces et boissons');
  const sub = (name, category) => K.subOf({ name, category, ingredients: [] }); assert.strictEqual([sub('Cake façon cinnamon rolls', 'Dessert'), sub('Tiramisu aux cookies', 'Dessert'), sub('Gaufres', 'Gâteau / goûter'), sub('Soupe', 'Soupe'), sub('Sirop', 'Boisson')].join('|'), 'Gâteaux et tartes|Crèmes et desserts frais|Brioches, gaufres et crêpes|Soupes|Boissons');
  assert.ok(['Plat', 'Entrée', 'Salade', 'Soupe', 'Dessert', 'Petit-déjeuner', 'Sauce', 'Boisson'].every((c) => K.catOf({ name: 'X', category: c, ingredients: [] }) === c));
});
test('idées de posts : tâche toutes les 4 semaines, créée une seule fois, pas chez le conjoint', () => {
  const { QG } = load(NOW); const S = QG.store, U = QG.U; S.state = S.migrate({}); S.commit = () => {}; const f = () => S.state.tasks.filter((t) => /idées de posts/.test(t.title));
  QG.sync = { inFoyer: () => true, myRole: () => 'conjoint' }; QG.editorial.ensureIdeasTask(); assert.strictEqual(f().length, 0);
  QG.sync.myRole = () => 'moi'; QG.editorial.ensureIdeasTask(); QG.editorial.ensureIdeasTask(); assert.strictEqual(f().length, 1);
  const d = f()[0].plannedDate; S.completeTask(f()[0].id); const n = f().find((t) => t.status !== 'terminee'); assert.strictEqual(U.diffDays(d, n.plannedDate), 28);
  S.state.tasks = []; QG.editorial.ensureIdeasTask(); assert.strictEqual(f().length, 0);
});
console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
process.exit(failed ? 1 : 0);
