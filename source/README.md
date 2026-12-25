# KineCards MI 2.0

Application de révision d'anatomie du bassin et du membre inférieur (Bloc 1 kinésithérapie). Web, installable, utilisable hors connexion, sans compte.

## Démarrer
    npm install
    npm run dev       # développement
    npm test          # 29 tests unitaires
    npm run build     # produit dist/, prêt à héberger
    python3 tests/parcours.py   # parcours complet dans Chromium (Playwright requis)

`dist/` est un site statique : GitHub Pages, Replit (déploiement statique) ou tout hébergeur HTTPS conviennent.
Publié à la **même adresse** que la V1, il reprend la progression V1 au premier lancement.

## Organisation
| Dossier | Rôle |
|---|---|
| `src/data` | Contenu : `content.json` (généré), fiches de l'atlas, sources |
| `src/engine` | Moteurs sans interface : FSRS, séances, examens, jeu, stockage, migration |
| `src/three` | Moteur 3D et mise en scène des questions |
| `src/ui` | Écrans |
| `scripts` | Génération du contenu, du modèle 3D, des illustrations et du service worker |
| `v1` | Sauvegarde de la V1 et son empreinte SHA-256 |

## Ajouter un cours
1. Ajouter les fiches **à la fin** de leur chapitre dans `scripts/v1-data.js`, et une ligne au même rang dans `scripts/explications.mjs`.
2. `npm run content && npm test && npm run build`.

Les identifiants (`OC-001`…) suivent l'ordre dans le chapitre : ne jamais insérer ni supprimer une fiche au milieu, sinon la progression se décale.

## Données
Tout est dans le navigateur (IndexedDB, repli localStorage). Aucun envoi, aucun traceur, aucune clé API.

## Licences
Application, code source et modèles : **CC BY-SA 4.0** (voir `LICENSE.md`), comme le demande Z-Anatomy pour toute application qui intègre ses modèles. Le fichier `membre-inferieur.glb` vient de BodyParts3D.
