# Mon QG

Tableau de bord personnel, familial et professionnel : tâches, agenda et planner, routines, cuisine, travaux, bien-être, finances.

- Application web en HTML, CSS et JavaScript, sans étape de compilation. Elle fonctionne aussi hors ligne, ouverte depuis le fichier `index.html`.
- Les données restent dans le navigateur. La synchronisation entre appareils, facultative, passe par Firebase (Authentication et Firestore), avec des règles qui limitent chaque compte à son propre espace (`docs/regles-firestore.txt`).
- La configuration Firebase de `js/firebase-config.js` est publique par nature : ce n'est pas un secret.
- Aucune donnée personnelle, aucun lien privé et aucune clé secrète ne se trouvent dans ce dépôt.

Guide d'utilisation : `docs/guide.html`. Notes techniques : `docs/TECHNIQUE.md`.
Tests : `node tests/unit.js`, `node tests/e2e.js` (Playwright), `tests/firebase/` (simulateur Firebase).
