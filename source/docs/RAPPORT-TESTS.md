# Rapport de tests, version 2.2.0

31 tests unitaires et 45 contrôles dans un navigateur : tous réussis. Navigateur utilisé : Chromium, en simulation de téléphone et sur 8 tailles d'écran.

## Développé et testé
- 96 fiches identiques à la V1 (question, réponse, explication d'origine), comparées automatiquement au fichier V1.
- Aucune fiche sans bonne réponse, aucun leurre en double, aucun leurre accepté à l'écrit.
- FSRS (ts-fsrs) : intervalles croissants, erreur qui raccourcit, aucune échéance après l'examen.
- 7 types de question, Corps Mystère (4 niveaux), Chrono et sa pause, carnet d'erreurs.
- Examens : note, points négatifs, réponses multiples, interruption puis reprise.
- Boosters : 5 cartes différentes, stock, plafond, recyclage. Missions encaissées une seule fois.
- Migration V1, export, import, effacement.
- Atlas : toucher, recherche, isolation, couches, coloration par maîtrise. Les 100 structures et 38 zones interrogées sont visibles au départ de la question.
- Hors connexion, 3D comprise. Repli sans WebGL.
- Aucun débordement : 360, 390, 430, 673 (pliable ouvert), 820, 841, 844 (paysage) et 1280 px.
- Aucune erreur JavaScript pendant le parcours.

## Développé, non testé sur appareil réel
- Safari et iPhone, Samsung Z Fold, vibration, sons, lecteur d'écran, fluidité de la 3D sur un téléphone modeste.

## Partiel
- Explication du mauvais choix : affichée seulement si le terme figure dans le glossaire.
- Classement automatique des erreurs : proposition que l'étudiant peut corriger.
- Corps Mystère : niveaux 1 à 4 sur les 7 prévus.
- Fiches de l'atlas : sans vascularisation par muscle, testing, antagonistes ni applications cliniques.
- Signalements : enregistrés sur l'appareil, pas envoyés.

## Non développé
Phase 2 (suite) : animations biomécaniques, glisser-déposer, trajets.
Phase 3 : professeur IA, voix, import de cours. Demande un serveur et une API payante à l'usage.
Phase 4 : comptes, synchronisation, groupes, espace professeur. Demande une base de données.

## À valider par un enseignant
75 explications, les astuces, 28 fiches « complément », 5 fiches de repères palpatoires, les 104 fiches de l'atlas.

## Précision du recalage
Os de Z-Anatomy superposés aux nôtres : écart médian de 0,3 à 1,6 mm, 95 % des points sous 2,2 mm.

## Zones d'insertion
27 origines et 22 terminaisons, plaquées sur nos os (écart médian de 0,2 à 1,2 mm). Corrections et réserves :
- Piriforme : la source inverse droite et gauche. La zone du bon côté a été prise.
- Terminaisons du piriforme et du pectiné : fournies à gauche seulement, reportées à droite par symétrie.
- Ischio-jambiers : les facettes de la source sur la tubérosité ischiatique ne suivent pas la description classique. Une zone commune est montrée, sans question.
- Grand glutéal : partie iliaque de l'origine seulement. Biceps fémoral : chef court absent.
- Terminaisons absentes : muscles signalés « absente du modèle » dans l'atlas. Court adducteur : aucune zone.

Lisibilité : 38 questions × 5 angles mesurés, au moins 135 pixels de zone visibles à chaque fois (`scripts/mesure_zones.py`).

## Absent du modèle
Nerf glutéal inférieur, nerfs du piriforme et de l'obturateur interne reliés, petites branches musculaires. Aucun n'a été dessiné à la main.

## Bug connu
Aucun à ce jour.
