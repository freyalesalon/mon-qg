/* Mon QG — données d'EXEMPLE (fictives).
   Chaque élément porte « demo: true » : il s'affiche avec l'étiquette « Exemple »
   et peut être supprimé en un clic dans Réglages > Données fictives.
   Les dates sont calculées par rapport au jour d'ouverture, pour que l'exemple reste réaliste. */
(function (QG) {
  'use strict';
  const U = QG.U;

  QG.demo = {
    build() {
      const S = QG.store;
      const st = S.emptyState();
      const today = U.today();
      const mon = U.startOfWeek(today);
      const d = (n) => U.addDays(today, n);
      const w = (n) => U.addDays(mon, n); // 0 = lundi de cette semaine
      const id = (k) => 'demo_' + k;

      // ---------- Projets / objectifs ----------
      st.projects = [
        { id: id('p1'), name: 'Lancer la formation « Gainage express »', domainId: 'freya-formation',
          objective: 'Première session avec 4 stagiaires', description: 'Programme sur une journée, support PDF et kit stagiaire.',
          dueDate: d(75), showOnHome: true,
          steps: [] },
        { id: id('p2'), name: 'Rénover la salle de bain', domainId: 'maison',
          objective: 'Salle de bain utilisable avec douche à l’italienne', description: 'Travaux réalisés principalement par le conjoint, le week-end.',
          dueDate: d(120), showOnHome: true, ownerId: 'conjoint',
          chantier: { room: 'Salle de bain', budgetEst: 2500, otherSpent: 180, notes: 'Douche 90 × 120. Carrelage gris clair mat (exemple).',
            materials: [{ id: 'dm1', name: 'Carrelage 60 × 60', qty: 6, price: 32, bought: true }, { id: 'dm2', name: 'Mortier-colle', qty: 4, price: 18, bought: false },
              { id: 'dm3', name: 'Joint époxy', qty: 2, price: 24, bought: false }, { id: 'dm4', name: 'Kit d’étanchéité', qty: 1, price: 89, bought: false }] },
          steps: [] },
        { id: id('p3'), name: 'Clarifier mes finances pro', domainId: 'freya-salon',
          objective: 'Savoir chaque mois ce que je peux me verser', description: '', dueDate: null,
          showOnHome: false, steps: [] },
        { id: id('p4'), name: 'Reprendre le renforcement musculaire', domainId: 'bienetre',
          objective: '2 séances courtes par semaine', description: 'Sans pression : on vise la régularité, pas la performance.',
          dueDate: null, showOnHome: true, steps: [] }
      ];

      // ---------- Tâches ----------
      const T = (k, o) => Object.assign({ id: id(k) }, o);
      st.tasks = [
        // Routines de ménage (tâches qui reviennent toutes seules)
        T('m1', { title: 'Aspirateur salon et cuisine', domainId: 'maison', size: 'rapide', plannedDate: w(5), recurrence: { freq: 'weekly', interval: 1, weekdays: [6] }, routine: true }),
        T('m2', { title: 'Salle de bain', domainId: 'maison', ownerId: 'conjoint', size: 'rapide', plannedDate: w(6), recurrence: { freq: 'weekly', interval: 2, weekdays: [0] }, routine: true }),
        // Étapes des objectifs (ce sont de simples tâches liées à l'objectif)
        T('s1', { title: 'Définir le programme de la formation', domainId: 'freya-formation', projectId: id('p1'), status: 'terminee', doneAt: new Date(Date.now() - 6 * 864e5).toISOString(), createdAt: '2026-01-01T08:00:00Z' }),
        T('s3', { title: 'Fixer le tarif et les dates de la session', domainId: 'freya-formation', projectId: id('p1'), size: 'moyenne', createdAt: '2026-01-01T08:03:00Z' }),
        T('s4', { title: 'Ouvrir les inscriptions', domainId: 'freya-formation', projectId: id('p1'), size: 'moyenne', createdAt: '2026-01-01T08:04:00Z' }),
        T('s5', { title: 'Démolition', domainId: 'maison', projectId: id('p2'), ownerId: 'conjoint', status: 'terminee', doneAt: new Date(Date.now() - 20 * 864e5).toISOString(), createdAt: '2026-01-01T09:00:00Z' }),
        T('s6', { title: 'Plomberie', domainId: 'maison', projectId: id('p2'), ownerId: 'conjoint', size: 'grosse', createdAt: '2026-01-01T09:01:00Z' }),
        T('s7', { title: 'Poser le carrelage', domainId: 'maison', projectId: id('p2'), ownerId: 'conjoint', size: 'grosse', createdAt: '2026-01-01T09:02:00Z' }),
        T('s8', { title: 'Lister les charges fixes du salon', domainId: 'freya-salon', projectId: id('p3'), size: 'moyenne', createdAt: '2026-01-01T10:00:00Z' }),
        T('t1', { title: 'Rédiger le déroulé de la formation heure par heure', domainId: 'freya-formation', projectId: id('p1'), priority: 'haute', dueDate: d(4), durationMin: 90, energy: 'forte', plannedDate: today,
          subtasks: [{ id: id('st1'), title: 'Matin : théorie', done: true }, { id: id('st2'), title: 'Après-midi : pratique', done: false }] }),
        T('t2', { title: 'Créer le support PDF de la formation', domainId: 'freya-formation', projectId: id('p1'), priority: 'normale', dueDate: d(20), durationMin: 120, energy: 'forte', dependsOn: [id('t1')] }),
        T('t3', { title: 'Relancer le fournisseur pour la commande de gels', domainId: 'freya-salon', priority: 'haute', dueDate: d(1), durationMin: 10, energy: 'faible' }),
        T('t4', { title: 'Écrire le script du Reel « Les 3 erreurs de limage »', domainId: 'freya-salon', priority: 'normale', dueDate: d(6), durationMin: 45, energy: 'moyenne' }),
        T('t5', { title: 'Déclarer le chiffre d’affaires du mois (exemple)', domainId: 'finances', priority: 'haute', dueDate: d(2), durationMin: 30, energy: 'moyenne' }),
        T('t6', { title: 'Choisir le carrelage de la salle de bain', domainId: 'maison', projectId: id('p2'), ownerId: 'conjoint', priority: 'normale', dueDate: d(9), durationMin: 60 }),
        T('t7', { title: 'Acheter le mortier-colle', domainId: 'maison', projectId: id('p2'), ownerId: 'conjoint', priority: 'normale', durationMin: 45, dependsOn: [id('t6')] }),
        T('t8', { title: 'Remplir l’autorisation de sortie scolaire', domainId: 'famille', priority: 'haute', dueDate: d(3), durationMin: 10, energy: 'faible' }),
        T('t9', { title: 'Prendre rendez-vous chez le dentiste pour les enfants', domainId: 'famille', priority: 'normale', dueDate: d(14), durationMin: 10, energy: 'faible' }),
        T('t10', { title: 'Séance de renforcement 20 min', domainId: 'bienetre', projectId: id('p4'), priority: 'basse', durationMin: 20, energy: 'moyenne', plannedDate: today,
          recurrence: { freq: 'weekly', interval: 1, weekdays: [2, 4] } }),
        T('t11', { title: 'Ranger et désinfecter le poste de travail', domainId: 'freya-salon', priority: 'normale', durationMin: 15, energy: 'faible', plannedDate: today,
          recurrence: { freq: 'daily', interval: 1 } }),
        T('t12', { title: 'Répondre aux messages Instagram en attente', domainId: 'freya-salon', priority: 'normale', durationMin: 20, energy: 'faible', dueDate: d(0) }),
        T('t13', { title: 'Comparer deux assurances pro', domainId: 'finances', priority: 'basse', durationMin: 40, dueDate: d(30) }),
        T('t14', { title: 'Commander le cadeau d’anniversaire de mamie', domainId: 'famille', priority: 'normale', dueDate: d(8), durationMin: 20 }),
        // Notées en vitesse, sans domaine : elles restent simplement dans les tâches à faire.
        T('t15', { title: 'Idée : vidéo « avant / après » avec une cliente fidèle', inbox: true }),
        T('t16', { title: 'Penser à demander le devis du plombier', inbox: true }),
        T('t17', { title: 'Regarder les formations continues de printemps', inbox: true }),
        // Déjà terminée
        T('t18', { title: 'Mettre à jour les horaires sur Google', domainId: 'freya-salon', priority: 'normale', durationMin: 10, status: 'terminee', doneAt: new Date().toISOString() })
      ];

      // Tailles « au feeling » (seule la séance de sport garde une durée précise).
      st.tasks.forEach((t) => { if (t.durationMin && t.id !== id('t10')) { t.size = S.sizeFromMinutes(t.durationMin); t.durationMin = null; } });

      // ---------- Rendez-vous (agenda manuel) ----------
      const E = (k, o) => Object.assign({ id: id(k), who: ['moi'] }, o);
      const clientSlots = [
        [0, '09:30', '11:00', 'Cliente fictive — Julie (remplissage gel)'],
        [0, '14:00', '15:30', 'Cliente fictive — Sarah (pose complète)'],
        [1, '10:00', '11:30', 'Cliente fictive — Inès (nail art)'],
        [1, '15:00', '16:30', 'Cliente fictive — Léa (remplissage)'],
        [2, '09:30', '11:30', 'Cliente fictive — Manon (pose complète)'],
        [3, '14:00', '15:00', 'Cliente fictive — Chloé (dépose + soin)'],
        [4, '09:30', '11:00', 'Cliente fictive — Emma (remplissage)'],
        [4, '13:30', '15:30', 'Cliente fictive — Zoé (pose complète)']
      ];
      st.events = clientSlots.map((c, i) => E('c' + i, { date: w(c[0]), start: c[1], end: c[2], title: c[3], domainId: 'freya-salon', location: 'Salon' }));
      // Rendez-vous du jour, quel que soit le jour d'ouverture (pour que l'accueil ne soit jamais vide).
      if (U.weekday(today) === 0 || U.weekday(today) === 6) {
        st.events.push(E('we', { date: today, start: '10:30', end: '11:30', title: 'Marché avec les enfants (exemple)', domainId: 'famille', who: ['moi', 'conjoint'] }));
      } else {
        st.events.push(E('today', { date: today, start: '16:30', end: '17:15', title: 'Appel fournisseur (exemple)', domainId: 'freya-salon' }));
      }
      st.events.push(
        E('cheval', { date: w(0), start: '19:00', end: '21:00', title: 'Équitation', domainId: 'bienetre', location: 'Centre équestre', recurrence: { freq: 'weekly', interval: 1, weekdays: [1] } }),
        E('pedia', { date: d(2), start: '17:30', end: '18:00', title: 'Pédiatre — Enfant 1 (exemple)', domainId: 'famille', who: ['moi'], location: 'Cabinet médical' }),
        E('ecole', { date: d(5), allDay: true, start: null, end: null, title: 'Spectacle de l’école (exemple)', domainId: 'famille', who: ['moi', 'conjoint'] }),
        E('anniv', { date: d(10), allDay: true, start: null, end: null, title: 'Anniversaire de mamie (exemple)', domainId: 'famille', who: ['moi', 'conjoint'], recurrence: { freq: 'yearly', interval: 1 } })
      );

      // ---------- Bien-être (exemples) ----------
      const moodScores = [4, 3, 5, 2, 4, 4, 3, 5, 4, 2, 3, 4];
      st.wellbeing.moods.moi = {};
      moodScores.forEach((sc, i) => { st.wellbeing.moods.moi[d(-(i + 1))] = { score: sc, note: i === 3 ? 'Journée chargée (exemple)' : '', demo: true }; });
      st.wellbeing.periods.moi = [
        { id: id('r1'), start: d(-80), end: d(-76), note: '', demo: true },
        { id: id('r2'), start: d(-52), end: d(-48), note: '', demo: true },
        { id: id('r3'), start: d(-23), end: d(-19), note: '', demo: true }
      ];

      // Pesées fictives : une tous les 1 à 2 jours sur 6 semaines, légère baisse avec du bruit.
      st.wellbeing.weights.moi = {};
      for (let i = 42, k = 0; i >= 1; i -= (k++ % 3 === 0 ? 2 : 1)) {
        const noise = [0.3, -0.2, 0.1, 0.4, -0.3, 0, 0.2, -0.1][i % 8];
        st.wellbeing.weights.moi[d(-i)] = { kg: Math.round((66.4 - (42 - i) * 0.035 + noise) * 10) / 10, demo: true };
      }

      // Rendez-vous clientes passés et encaissés (fictifs) : pour voir les chiffres du salon.
      st.eventLog = {};
      const prenoms = ['Inès', 'Léa', 'Sarah', 'Camille', 'Julie', 'Manon', 'Chloé', 'Emma', 'Laura', 'Pauline', 'Inès', 'Léa'];
      const prestas = [['Remplissage', 45], ['Pose complète', 65], ['Nail art', 55], ['Dépose + soin', 30], ['Semi-permanent', 35]];
      const pays = ['cb', 'cb', 'especes', 'cb', 'especes'];
      for (let i = 1, n = 0; i <= 95; i++) {
        const day = d(-i); const wd = U.weekday(day);
        if (wd === 0 || wd === 1) continue;           // ni dimanche ni lundi
        const perDay = (i % 3) + 1;
        for (let j = 0; j < perDay; j++, n++) {
          const [presta, price] = prestas[(i + j) % prestas.length];
          const client = prenoms[(i * 3 + j) % prenoms.length];
          st.eventLog['demo_h' + n + '|' + day] = { title: `Cliente fictive — ${client} (${presta.toLowerCase()})`, client, domainId: 'freya-salon', date: day,
            amount: price, payment: i === 3 && j === 0 ? 'non_regle' : pays[(i + j) % pays.length], note: '', at: day + 'T18:00:00Z', demo: true };
        }
      }

      const mark = (x) => Object.assign(x, { demo: true });
      st.tasks = st.tasks.map((t) => mark(S.normTask(t)));
      st.events = st.events.map((e) => mark(S.normEvent(e)));
      st.projects = st.projects.map((p) => mark(S.normProject(p)));
      // Calendrier éditorial (fictif) : semaine 1 validée en partie, semaine 2 en cours, semaine 3 à peine commencée.
      const post = (k, date, o) => S.normPost(Object.assign({ id: id('po' + k), date, demo: true }, o));
      st.posts = [
        post(1, w(4), { subject: 'Ma tête quand une cliente dit « je ne touche jamais mes ongles »', format: 'humour', prep: 'pret', validated: true, validatedAt: new Date().toISOString(),
          script: 'Plan face caméra, regard blasé, texte à l’écran.', shots: ['Face caméra, regard blasé', 'Zoom sur les ongles rongés (main fictive)'], caption: 'On se reconnaît ? 😅' }),
        post(2, w(2), { subject: 'Les 3 erreurs de limage', format: 'face_camera', prep: 'pret', validated: true, validatedAt: new Date().toISOString(),
          script: '1. Limer en va-et-vient\n2. Limer trop court sur les côtés\n3. Oublier de nettoyer la poussière', shots: ['Face caméra intro', 'Gros plan lime', 'Avant / après'], equipment: 'Trépied, lampe annulaire' }),
        post(3, w(11), { subject: 'Avant / après d’une pose complète', format: 'realisation', prep: 'monte', shots: ['Photo avant', 'Photo après', 'Plan main qui bouge'] }),
        post(5, w(9), { subject: 'Gel ou capsules : comment choisir', format: 'carrousel', prep: 'idee', editing: ['5 slides', 'Couverture avec titre'] }),
        post(6, w(16), { subject: 'Démonstration : remplissage en accéléré', format: 'demonstration', prep: 'idee' }),
        post(7, w(-5), { subject: 'Pourquoi ton vernis s’écaille au bout de 3 jours', format: 'face_camera', prep: 'pret', validated: true, theme: 'Expertise ou formation', winner: true, winnerAt: new Date().toISOString() }),
        post(8, w(-3), { subject: 'Une matinée au salon en 20 secondes', format: 'reel', prep: 'pret', validated: true, theme: 'Salon et clientèle locale' }),
        post(9, null, { subject: 'Mes 3 outils indispensables', format: 'carrousel', theme: 'Expertise ou formation' }),
        post(10, null, { subject: 'Ce que je fais quand une cliente arrive en retard', format: 'humour', theme: 'Salon et clientèle locale' }),
        post(11, null, { subject: 'Combien de temps tient vraiment une pose ?', theme: 'Expertise ou formation' })
      ];
      // Cuisine (fictive) : 4 recettes et quelques repas prévus cette semaine.
      const R = (k, o) => Object.assign({ id: id('r' + k), servings: 4, tags: [], notes: [], prepAhead: null, favorite: false, demo: true, createdAt: '2026-01-01T09:00:00Z' }, o);
      const L = (txt) => txt.split('\n').map((x) => QG.kitchen.parseLine(x)).filter(Boolean);
      st.kitchen = S.emptyKitchen();
      st.kitchen.recipes = [
        R(1, { name: 'Poulet rôti et pommes de terre (exemple)', category: 'Plat', prepMin: 15, cookMin: 75, ingredients: L('1 poulet fermier\n1 kg de pommes de terre\n4 gousses d’ail\n2 c. à s. d’huile d’olive\nthym'),
          steps: 'Préchauffer le four à 200 °C.\nCouper les pommes de terre, les mettre autour du poulet avec l’ail et le thym.\nArroser d’huile, enfourner 1 h 15 en arrosant à mi-cuisson.', prepAhead: { text: 'Sortir le poulet du congélateur', daysBefore: 1 } }),
        R(2, { name: 'Gratin de pâtes au jambon (exemple)', category: 'Plat', prepMin: 15, cookMin: 25, ingredients: L('400 g de pâtes\n4 tranches de jambon\n50 cl de crème\n150 g d’emmental râpé'),
          steps: 'Cuire les pâtes.\nMélanger avec le jambon coupé et la crème.\nCouvrir de fromage, gratiner 20 min à 200 °C.' }),
        R(3, { name: 'Soupe de légumes (exemple)', category: 'Soupe', prepMin: 20, cookMin: 30, ingredients: L('3 carottes\n2 poireaux\n3 pommes de terre\n1 oignon\n1 l d’eau\n1 cube de bouillon'),
          steps: 'Éplucher et couper les légumes.\nCuire 30 min dans l’eau avec le bouillon.\nMixer.' }),
        R(4, { name: 'Gâteau au yaourt (exemple)', category: 'Gâteau / goûter', servings: 8, prepMin: 10, cookMin: 35, ingredients: L('1 pot de yaourt nature\n3 oeufs\n250 g de farine\n150 g de sucre\n1 sachet de levure\n50 ml d’huile'),
          steps: 'Mélanger le yaourt, le sucre et les œufs.\nAjouter la farine, la levure puis l’huile.\n35 min à 180 °C.' })
      ];
      const menu = (day, slot, v) => { (st.kitchen.menus[day] = st.kitchen.menus[day] || {})[slot] = Object.assign({ demo: true }, v); };
      menu(d(0), 'diner', { type: 'recipe', recipeId: id('r3'), servings: 4 });
      menu(d(1), 'diner', { type: 'recipe', recipeId: id('r1'), servings: 6 });
      menu(d(2), 'dejeuner', { type: 'leftover', fromDate: d(1), fromSlot: 'diner' });
      menu(d(2), 'diner', { type: 'recipe', recipeId: id('r2'), servings: 4 });
      menu(d(3), 'diner', { type: 'free', label: 'Pizza maison (soirée film)' });
      return st;
    }
  };
})(window.QG);
