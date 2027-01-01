# Mon QG — Notes techniques

Ces notes s'adressent à toute personne (ou IA) qui reprendrait le code.

## Choix techniques

- **Vanilla JS, en scripts classiques** (pas de modules ES) : les modules sont bloqués sur `file://`. Or l'application doit s'ouvrir d'un double-clic, sans serveur. Tout est rangé sous un objet global `QG`.
- **Pas de dépendances, pas de compilation, pas de CDN** : l'application fonctionne hors ligne et ne contacte aucun service.
- **localStorage**, sous la clé `monqg:data` : un seul document JSON (environ 100 Ko pour des centaines de tâches). Les copies de sécurité sont dans `monqg:copies` (5 au maximum). En cas d'échec de lecture, les données brutes sont copiées dans `monqg:illisible:<horodatage>` et l'application passe en lecture seule.
- **Dates** stockées en `AAAA-MM-JJ` et heures en `HH:MM`. Le calcul se fait en UTC « calendaire », ce qui évite les problèmes de changement d'heure. Le « maintenant » est toujours lu dans le fuseau `Europe/Paris` via `Intl`.
- **Rendu** : chaque vue renvoie une chaîne HTML (`render`), puis branche ses écouteurs (`mount`). Les actions globales passent par `data-action="…"` → `QG.actions[...]`. Chaque modification passe par `QG.store.commit()`, qui enregistre puis réaffiche.
- **Multi-onglets** : l'évènement `storage` recharge l'état venu d'un autre onglet au lieu de l'écraser.

## Modèle de données (`schemaVersion: 1`)

```
state = {
  schemaVersion, meta: { createdAt, lastSavedAt, lastExportAt, rev },
  settings: { theme, currentPerson, people[], domains[], availability{personne:{0..6:{active,start,end}}}, lunch, planner },
  tasks[]:    { id, title, description, domainId, projectId, ownerId, priority, dueDate, plannedDate, size (rapide|moyenne|grosse, schéma v2), durationMin (facultatif, minuté),
                status (a_faire|en_cours|en_attente|terminee), subtasks[], recurrence, dependsOn[], energy,
                inbox, starDate, postponeCount, seriesId, demo, createdAt, updatedAt, doneAt },
  events[]:   { id, title, date, start, end, allDay, location, notes, domainId, who[], recurrence, exceptions[], demo },
  projects[]: { id, name, domainId, objective, description, dueDate, steps[], progressMode, progress, nextAction,
                showOnHome, status, demo },
  plans:      { "AAAA-MM-JJ|personne": { items[], free[], unplaced[], excluded[], stats, notes[], sig } },
  dayNotes:   { "AAAA-MM-JJ": { meal } },
  wellbeing:  { moods{personne:{date:{score 1..5, note}}}, moodSkips, periods{personne:[{id,start,end,note}]},
                cycleEnabled{personne:bool}, showCycleOnHome, askMoodOnHome }
}
recurrence = { freq: daily|weekly|monthly|yearly, interval, weekdays[], until, anchor }
```

**Règle d'évolution** : `store.migrate()` complète les champs manquants par fusion et ne supprime jamais un champ inconnu. Une copie de sécurité est créée quand `schemaVersion` change. Une nouvelle phase ajoute donc des clés (`freya`, `editorial`, `recipes`…) sans casser les anciennes.

## Tests

```
node tests/unit.js                 # 33 tests de logique (dates, récurrences, stockage, import, planification)
node tests/e2e.js [dossier]        # 19 parcours dans Chromium (Playwright), dont la persistance après fermeture
node tests/smoke.js [dossier]      # captures de tous les écrans, sur ordinateur et sur mobile
```

Les tests e2e et smoke nécessitent Playwright (`npm i playwright`, plus un Chromium). Ils ne sont pas nécessaires pour utiliser l'application.

## Préparer la phase 4 (synchronisation)

- Ajouter dans `store.js` un adaptateur (par exemple Supabase) appelé depuis `save()` et `load()`. Les vues n'ont pas à changer.
- Les droits l’utilisatrice/le conjoint devront être contrôlés **côté serveur** (règles d'accès par ligne), jamais par le seul filtrage de l'interface.
- Ajouter un `service-worker.js` une fois l'application hébergée en HTTPS (le manifeste est déjà présent).

## Version 1.2

- **Schéma v2** : `size` remplace les minutes au quotidien. La migration convertit `durationMin` en taille (≤ 20 min → rapide, ≤ 75 → moyenne, au-delà → grosse) et garde l'ancienne valeur dans `legacyDurationMin`. Une copie de sécurité est prise automatiquement avant migration.
- **Planification par moments** : le moteur place toujours les tâches dans les créneaux libres (pour respecter la marge de 70 %), mais l'accueil les affiche regroupées par moment (`planner.moments`). Une tâche plus longue que le plus grand créneau libre est écartée dès la sélection, pour ne pas consommer le budget du jour.
- **Polices** : Nunito (texte), Fraunces (titres) et Caveat (touches manuscrites), sous licence libre SIL Open Font License, stockées dans `fonts/` (aucun appel à Internet).
- **Schéma v3 (objectifs simplifiés)** : les étapes d'un objectif sont désormais des tâches (`projectId`). La migration convertit les anciennes `steps` et la `nextAction` en tâches, sans doublon (comparaison des titres), et garde l'original dans `legacySteps`. La prochaine étape et l'avancement sont calculés (`store.nextStep`, `store.projectProgress`).
- **Rendez-vous réalisés** : `eventLog["<idRendezVous>|<date>"] = { title, domainId, date, amount, payment, note, at }`. Le titre et le domaine sont copiés pour que les encaissements restent connus même si le rendez-vous est supprimé (base du chiffre d'affaires de la phase 2).

## Version 1.3 (phase 2a)

- `js/business.js` : calculs du salon (`QG.business`) et du poids (`QG.weight`), sans affichage, testés dans `tests/unit.js`.
- `js/charts.js` : graphiques SVG maison (barres, courbe). Couleur de série validée pour le daltonisme et le contraste : #7B4FA3 (clair) et #A97FD0 (sombre) ; points bruts en gris de contexte.
- `business` : `revenueTarget`, `socialRate` et `extra` (autres encaissements), par domaine. Domaines : nouveau champ `pro`.
- `wellbeing.weights[personne][date] = { kg }`, `wellbeing.weightGoal[personne]`.
- Le chiffre d'affaires ne compte que les rendez-vous cochés « fait » avec un tarif, hors « pas encore réglé ». La comparaison d'un mois en cours se fait à la même date du mois précédent.

## Version 1.4

- `ui.timeSelect` : listes d'heures de 30 en 30 minutes (06:00 à 23:30) à la place des champs heure du navigateur ; une heure hors grille déjà enregistrée reste proposée.
- Rendez-vous pro : fin = début + 1 h 30 tant que la fin n'a pas été touchée à la main ; la cliente suit le titre tant qu'elle n'a pas été modifiée (`business.guessClient`).
- Modes de règlement limités à CB et espèces (`store.PAY_MODES`). Les anciennes saisies chèque / virement restent comptées dans le total (« dont … »).
- `wellbeing.food[personne][date] = { meals: { petitdej, dejeuner, diner, encas }, drinks: { eau, cafe, the, tisane }, other }`. Un jour vide est supprimé.
- Tests navigateur : après un échec, la page est rechargée. C'était la cause des échecs « en cascade » (une fenêtre restée ouverte bloquait les parcours suivants).

## Version 1.5

- Personnes : enfant 1 et enfant 2 ajoutés (`kid: true`) par la migration s'ils manquent. Ils peuvent porter des tâches et des routines, mais n'apparaissent pas dans « Je suis » (`ui.adultOptions`). Leurs routines s'affichent sur l'accueil des adultes.
- Routines : plusieurs jours par semaine (`weekdays`), alternance via `task.rotation = [id1, id2]` : `completeTask` donne la tâche suivante à la personne suivante.
- Repas : `wellbeing.foodGoals[personne] = [{ id, type: 'drink'|'tag'|'check', key, cmp: 'min'|'max', n, label }]`, étiquettes par repas `food[...].tags[repas] = ['legumes', 'proteines']`, cases `checks`. Un jour sans saisie n'a pas de score. « Tisane » remplacée par « Ice tea zéro » (les tisanes déjà notées restent affichées ce jour-là).
- 3 priorités : une tâche « priorité haute » sans aucune date redevient proposable (bug introduit en v1.2).
- Cliente : `business.guessClient` reprend le titre entier sans « rendez-vous / RDV / cliente ». La migration répare les clientes enregistrées « vous ».
- Conflit horaire : signalé seulement si le créneau est nouveau ou modifié.
- Freya : onglets `?onglet=salon|formation|reseaux` (`tabs` dans spaces.js).
- Ajout de tâche : pastilles `ui.chipRadios` (un 2e clic décoche).
- Accueil : ordre rendez-vous, routines, échéances, lien repas, temps libre, objectifs, bien-être. « Pour démarrer en douceur » retiré de l'accueil (la fonction `planner.easyStart` reste disponible).

## Version 1.6 (phase 2b : calendrier éditorial)

- `posts[]` : `{ id, date, format, subject, script, shots[], equipment, caption, cover, editing[], notes, prep, validated, validatedAt, demo }`. `validated` n'est jamais mis à vrai par le code sans clic de l’utilisatrice ; l'import le force à faux.
- `settings.editorial` : `rhythm [{ wd, alt, theme }]`, `validateDaysBefore` (7), `checkWeekday` (4 = jeudi), `avoidWeekdays` ([1] = lundi), `ownerId`.
- `js/editorial.js` (logique pure, testée) : `weeks`, `check`, `prepPlan`, `themeOf`. Vue : `js/views/editorial.js`, branchée sur l'onglet `?onglet=reseaux` de Freya.
- Tâches de préparation : `task.postId`, `task.postKind` (tournage, montage, legende), `task.avoidWeekdays`. `store.syncPostTasks` crée ou met à jour sans doublon et garde les cases déjà cochées. Le planificateur ignore une tâche un jour listé dans `avoidWeekdays`.
- Nouveau domaine `freya-reseaux` ajouté par la migration s'il manque.
- Import : clé `publications` (ou `posts`) ; un texte collé contenant un bloc ```json … ``` est accepté.

## v1.7 — banque d'idées, posts gagnants, mode de la semaine

- `post.date` peut être `null` : c'est une idée (banque d'idées). `store.syncPostTasks` ne crée rien sans date. Nouveaux champs : `theme`, `winner`, `winnerAt`, `variantOf`.
- `editorial.js` : `ideas`, `published`, `winners`, `freeSlots` (créneaux libres des 3 semaines, thème demandé d'abord), `variantOf`.
- Import : une publication sans date est acceptée (idée) ; clé de doublon `idée|sujet`.
- `settings.weekModes` : `"personne:lundi" → "chargee" | "vacances"` (absent = normale). `planner.weekMode`, `planner.setWeekMode`.
  - Chargée : taux de remplissage divisé par 2, nombre maximum de tâches divisé par 2 (arrondi au-dessus).
  - Vacances : seules les tâches étoilées ou planifiées ce jour-là (hors routines et préparation des posts) ; pas de priorités suggérées ; routines repliées sur l'accueil.
  - Le mode entre dans la signature du programme : changer de mode déclenche un recalcul.

## v1.8 — carnet « Mes assiettes »

- `js/views/food.js` réécrit : par repas, `wellbeing.food[qui][date].tags[repas]` = liste parmi maison, legumes, proteines, pouce, plaisir, saute (« saute » exclusif) ; `meals[repas]` = un mot facultatif.
- Objectifs (`wellbeing.foodGoals`) et boissons (`drinks`, `other`) ne sont plus affichés ni modifiés, mais restent dans les données et les sauvegardes. Un jour qui contient d'anciennes boissons n'est pas effacé.
- v1.8.1 : retour au journal écrit (`meals[repas]`, texte libre). Les pastilles de la v1.8 (`tags`) ne sont plus affichées mais restent dans les données. `QG.food.aiText(qui, jour, nbJours)` prépare le journal + la consigne d'estimation des calories pour ChatGPT / Claude.
- v1.9 : `js/review.js` (`QG.review`, logique pure : `day` = liste du jour = 3 priorités + programme + routines du jour + tâches faites aujourd'hui qui en faisaient partie ; `week` = bilan d'une semaine lundi-dimanche, heure de Paris) et `js/views/review.js` (`QG.reviewUI` : anneau, tuiles, fenêtre « Ma semaine en bref », carte d'accueil vendredi-lundi). Cocher une tâche : classe `is-completing`, 380 ms d'animation (immédiat si « réduire les animations »), puis `completeTask`.
- v2.0 : `QG.reviewUI.tiles` (grille `.bento` : bandeau, anneau, semaine, encaissé du mois via `QG.business.month`). `RV.fresh` (remis à vrai à chaque changement d'écran) déclenche l'entrée animée une seule fois ; `RV.prev` sert de point de départ aux chiffres. `ui.motionOK()`, `ui.sparks(x, y)`, `ui.countUp(root)`. Réglage `settings.motion` : auto | on | off (attribut `data-motion` sur `<html>`).
- v2.1 : accueil construit par `js/views/home.js` (`QG.home` : hero, stories, ring, priorities, day, cash, routines, reseaux, meals, mood, dues, animate). La photo du bandeau est dans `localStorage['monqg:photo']` (JPEG réduit à 1800 px), hors des sauvegardes JSON. Les anciennes cartes (post-it, bento v2.0, carte bilan) ne sont plus utilisées sur l'accueil.

## v2.2 — Bloc Salon (flux iCal)

- `js/salon-feed.js` (`QG.salonFeed`) : lit un flux iCal (lignes repliées, échappements, heures UTC converties à l'heure de Paris, journées entières, blocages, annulations ignorées). Le titre « Cliente – Prestation » est coupé au premier tiret entouré d'espaces.
- Stockage séparé : `monqg:salonFeed` (lien privé) et `monqg:salonCache` (rendez-vous lus, sans téléphone). Aucun des deux n'est dans `monqg:data`, donc ni dans les sauvegardes ni dans les copies automatiques.
- Rechargement : au démarrage (`QG.start`), puis au retour sur l'onglet si le dernier essai date de plus de 30 min. En cas d'échec, l'affichage garde la dernière lecture et l'indique.
- Limite : un fichier ouvert depuis le disque a l'origine `null`. La lecture n'est possible que si le serveur répond avec `Access-Control-Allow-Origin`. Sinon : import manuel d'un fichier .ics (Réglages).
- Tests : 3 tests de logique avec un flux fictif ; parcours navigateur vérifié à part sur le vrai flux (lecture refusée par le serveur, puis lecture autorisée simulée), sans écrire le lien dans le dépôt.

## v2.3 — Polices et page « Mes tâches »

- Polices locales (`fonts/`, licence OFL, voir `fonts/LICENCES.txt`). Variables CSS : `--font-title` (selon `settings.titleFont`, appliqué par `html[data-titlefont]`), `--font-body` (Jost), `--font-script` (Pinyon Script). Les anciennes règles `--font-hand` utilisent maintenant l'italique de la police des titres.
- `QG.taskCard` : carte de tâche du tableau. `QG.taskRow` reste utilisé par la vue liste, l'onglet « Faites » et les autres écrans.
- Actions ajoutées : `task-classify` (domaine d'un geste, avec Annuler), `task-col` (onglet de colonne sur téléphone), `task-search-open`.
- Paramètres de route : `vue=liste`, `tout_<colonne>=1` (afficher toutes les cartes d'une colonne), `cherche=1`.
- `ui.domainIcon(id)` : icône par domaine, partagée.

## v2.4 — Style commun

- `ui.pageHead({ eyebrow, title, stats, actions })` : en-tête de toutes les pages (Agenda, Objectifs, Réglages, espaces).
- `QG.quickBubbles(preset)` : options de saisie rapide en bulles, partagées par « Mes tâches » et le bouton +.
- Couche CSS « v2.4 » en fin de `style.css` : cartes, titres de section, onglets, boutons. Elle surcharge les anciennes règles sans les supprimer.
- `QG.recur.eventsOn` ajoute les rendez-vous du flux (`id: 'salon:<uid>'`, `salon: true`, lecture seule) pour la personne principale. Les blocages et les rendez-vous sur plusieurs jours sont affichés « toute la journée ». Les actions `event-edit` et `event-done` ouvrent une fiche en lecture seule pour ces identifiants.

## v3.22 — Nos envies, finances privées, personnes en double

- `js/wishes-data.js` (`QG.wishes`, logique pure) et `js/views/wishes.js`. `state.famWishes = { items, cats, gone }` : listes communes (espace famille). `state.wishes = { items, cats, order }` : listes privées et ordre d'affichage (espace personnel). `D.migrate` range les anciennes envies du bon côté ; les listes créées avant la v3.22 restent privées.
- Synchro : `famWishes` est fusionné envie par envie (`MERGED`, `at` le plus récent gagne, `gone` = suppressions). Les autres parties gardent la règle « dernière version ».
- Envie → agenda : tâche avec `wishId`. Domaine `famille` pour une liste commune, `perso` pour une liste privée. Cocher la tâche ne coche pas l'envie.
- `finance` et `settings.horse` ne sont plus partagés (`RETIRED`) : copie privée enregistrée chez la personne `moi`, puis fiche retirée de l'espace commun ; effacés des appareils des autres membres. `js/sheet-feed.js` supprimé.
- `S.fixPeople` : une fiche par personne, données rattachées (`S.remapIds`). Un envoi d'une ancienne version qui rajoute des doublons est nettoyé sans être renvoyé.
- Chantiers : `S.goals()` les exclut des objectifs, `S.isWorksTask()` exclut leurs étapes et achats du ménage. Un objectif du domaine Maison créé depuis Objectifs reste un objectif (`chantier: null`).
- `index.html` : les fichiers portent `?v=3.31.1`. Changer ce numéro à chaque publication, pour que le navigateur ne mélange pas deux versions.

## v3.23 — Horaires partagés, prénoms, cuisine

- `js/work-hours.js` (`QG.workHours`) : `state.workHours[personne]` = une plage par jour, sans détail, sur 90 jours. Calculée sur l'appareil qui lit l'agenda du salon, seule partie envoyée dans l'espace famille. Désactivable : `settings.shareHours = false`.
- `S.applyIdMap` et `S.remapPeopleIds` passent par `S.remapIds`, qui ne convertit jamais un texte écrit (prénom, titre, note). `S.restoreNames` répare les prénoms remplacés par un identifiant.
- `kitchen.prefs.cook` vaut `conjoint` par défaut ; un repas ne garde `cook` que s'il diffère du réglage.

## v3.24 — Posts Instagram enregistrés, bouger un peu

- `js/insta.js` (`QG.insta`) lit l'export Instagram (.zip, .json ancien et nouveau format, .html) sur l'appareil. `state.insta` est privé : `items` à trier (600 au plus), `seen` = codes déjà triés ou écartés, pour qu'un réimport ne les ramène pas. Page `#/insta` (`js/views/insta.js`).
- Une idée ou une envie issue d'un post garde `link`, affiché seulement s'il passe `QG.insta.safeLink`.
- `js/views/moves.js` : `wellbeing.moves[personne]` (renfo, marche). Ni série ni pénalité.

## v3.25 — Checklist du soir

- `js/views/evening.js` (`QG.evening`) : `wellbeing.evening[personne]`, privé. Carte sur l'accueil de 20 h à 4 h (après minuit, c'est encore la veille). Seul le dernier soir est gardé.

## v3.25.1 — Espace commun vidé à l'arrivée d'un membre

- Cause : avec une connexion lente, le téléphone qui rejoignait l'espace envoyait son état vide avant d'avoir reçu les données communes.
- `push(false)` n'envoie une partie qu'après l'avoir reçue du serveur (`ready`) ; `Y.join` suspend tout échange (`joining`) ; lectures initiales avec `source: 'server'`.
- Réception : si plus rien du commun n'est présent (`Y.wiped`, partie par partie, 3 éléments au moins), on garde le nôtre et on le renvoie. `Y.rescue` reprend les données dans les copies de sécurité, une fois par copie.
- Test : `tests/firebase/rejoindre-e2e.js`.

## v3.26 — Menu des membres invités

- `QG.isMember()` : compte membre d'un espace famille sans en être la personne principale. `MEMBER` dans `js/app.js` liste ses pages ; les autres adresses ramènent à l'agenda. Changer de personne affichée ne change pas le menu.

## v3.27 — Batterie

- `js/drums.js` (`QG.drums`) : `state.drums` est commun (prix, mois réglés). Séances = rendez-vous « Batterie » du conjoint ; une absence est une date dans `exceptions`. Seules les séances passées comptent dans le total.
- Série créée une fois (`made`) depuis le compte principal. Carte dans Finances, page `#/batterie` pour le conjoint.

## v3.27.1

- Tâches de cuisine : identifiant tiré de `kitchenRef`, identique sur tous les appareils ; `syncTasks` retire les doublons déjà créés.
- `QG.kitchen.cleanOnce` : fusion unique des recettes strictement identiques. Les autres passent par « Recettes en double ».
- Une séance de batterie (rendez-vous ou tâche) est toujours partagée, même si le conjoint la note pour lui seul.

## v3.28 — Agenda commun

- Tout rendez-vous est dans l'espace commun, sauf domaine pro, rendez-vous d'une cliente (`client`) ou cadenas (`lock: true`).
- Couleur par personne : `settings.people[].color`, sinon les valeurs par défaut de `ui.personColor`. `ui.evStyle` donne la bande (plusieurs couleurs si plusieurs personnes).
- Deux rendez-vous au même moment ne sont en conflit que s'ils ont une personne en commun. Le programme du jour reste calculé par personne.

## v3.29 — Hors vacances scolaires

- `recurrence.hol = { zone, from }` : aucune occurrence pendant les vacances de la zone, à partir de `from` (jour où la case a été cochée) ; le passé ne change pas.
- Batterie : `drums.hol` indique que le réglage a été posé. Il l'est une fois si `settings.schoolZone` est connue, sinon depuis la carte.

- Synchronisation : `tasks`, `events`, `projects` et `kitchen` sont fusionnés élément par élément (`Y.merge3`), avec les empreintes de la dernière version en ligne connue (`monqg:sync:base:<uid>`). L'envoi passe par une transaction : si la partie a changé en ligne, on fusionne puis on renvoie. Test : `tests/firebase/simultane-e2e.js`.
- Palette des rendez-vous plus franche ; `ui.vivid` convertit les anciennes teintes à l'affichage.

## v3.29.1

- Import Instagram : lecture directe du format actuel (`label_values`, intitulés français), vérifiée sur un vrai export. L’ancien lecteur reste en secours.

## v3.30 — Recettes rangées

- Livre de recettes : `par=repas` (défaut), `par=ingredient` ou `par=az`, et `groupe=` pour n'afficher qu'un groupe. `K.mealOf` part de la catégorie ; `K.mainOf` devine l'ingrédient principal (nom, puis ingrédients), sauf si `recipe.main` a été choisi à la main.

## v3.31 — Rayons du livre de recettes

- Remplace le rangement de la v3.30. Page d'ouverture : six rayons (`K.MEALS`), la grille reste cachée (`data-lazy`) jusqu'à une recherche ou une sélection. `rayon=` ouvre un rayon, `groupe=` filtre un sous-groupe (`K.subOf`), `par=az` montre tout.
- La catégorie enregistrée n'est pas réécrite : `K.mealOf` et `K.catLabel` la ramènent à un seul intitulé. `catSet` indique un choix fait à la main dans la fiche.
- Tâche « Renouveler mes idées de posts » : toutes les 4 semaines, créée une seule fois sur le compte principal (`settings.editorial.ideasTask`).

## v3.31.1

- Vue Jour sous 700 px : `.day-list` remplace la grille horaire ; rendez-vous et tâches proposées mêlés par heure, sur toute la largeur.
