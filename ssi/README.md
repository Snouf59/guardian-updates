# Simulateur SSI – QSE NORD

Application web gratuite pour entraîner le personnel à **conduire un système de sécurité incendie (SSI)** : lire la centrale, faire lever le doute, décider (évacuer ou non), réarmer dans le bon ordre, tracer.

- Gratuite, sans compte, sans cookie, sans mesure d’audience. Les résultats restent sur l’appareil.
- S’installe sur l’écran d’accueil (application web progressive) et fonctionne hors connexion.
- Hébergement GitHub Pages, publiée avec le reste du site.

Adresse une fois publiée : `https://snouf59.github.io/guardian-updates/ssi/`
Accès direct : `…/ssi/#sim` (simulateur), `…/ssi/#quiz` (quiz)

## Contenu

| Onglet | Contenu |
|---|---|
| Apprendre | 9 fiches : rôle du SSI, catégories A à E, vocabulaire, voyants, niveaux d’accès, conduite à tenir, ordre de réarmement, dérangements et mises hors service, réglementation. Étiquettes *Obligation / Norme / Bonne pratique / Retour terrain*. |
| Simulateur | Façade ECS + CMSI d’un SSI de catégorie A générique (6 zones, 7 DAS, temporisation, évacuation, niveaux d’accès 1 et 2), actions terrain, sons (buzzer et signal d’évacuation), mode **guidé** ou **évaluation** avec notation et débriefing. |
| Quiz | 20 questions expliquées (quiz rapide de 10 ou complet). Seuil de réussite 80 %. |
| Bilan | Relevé des résultats par stagiaire, imprimable ou en PDF. |

### Scénarios

| Scénario | Niveau | Ce qu’on travaille |
|---|---|---|
| Alarme au restaurant | Débutant | Fausse alarme : levée de doute, suppression de la cause, ordre de réarmement |
| Feu dans la réserve | Débutant | Feu confirmé : 18, évacuation sans attendre la temporisation, porte chaude, personne à mobilité réduite, accueil des secours |
| Déclencheur manuel enfoncé | Intermédiaire | Réarmement impossible tant que le DM n’est pas réarmé sur place ; ne pas mettre hors service |
| Dérangement ligne parking | Intermédiaire | Jaune ≠ feu ; mainteneur, rondes compensatoires, traçabilité |
| Travaux par point chaud | Confirmé | Permis de feu, neutralisation d’une seule zone, surveillance pendant et après, remise en service |

Notation : chaque critère a un poids ; certains sont **critiques** (ex. réarmer sans levée de doute, ne pas évacuer sur feu confirmé). *Acquis* = aucun critère critique manqué et au moins 70 % des points.

## Usage en formation (suggestion)

1. Fiches « Apprendre » en salle (projection) : 20 à 30 min.
2. Scénarios 1 et 2 en mode guidé, en binôme sur téléphone ou tablette.
3. Mises en situation sur la **centrale réelle** du site avec la notice constructeur (indispensable).
4. Scénarios en mode évaluation + quiz : impression du relevé pour le dossier de formation.

## Limites

Le SSI simulé est **générique**. Libellés, touches, niveaux d’accès, durée de temporisation, procédure de réarmement des DAS varient selon les fabricants et les installations. Le simulateur enseigne une logique, il ne remplace ni la prise en main de l’installation réelle ni une formation encadrée, et ne forme pas au SSIAP. Le relevé n’est pas une attestation de formation.

## Fichiers

- `js/engine.js` : moteur du simulateur (sans interface, testé).
- `js/scenarios.js` : site fictif, scénarios, critères d’évaluation. **C’est ici qu’on ajoute un scénario** (ou qu’on adapte les zones à un site client).
- `js/learn.js`, `js/quiz.js` : contenus pédagogiques.
- `js/app.js` : interface ; `js/audio.js` : sons ; `js/store.js` : résultats locaux.

## Développement local

```bash
node tools/test-ssi.mjs            # tests du moteur et des scénarios
python3 -m http.server 8000        # puis http://localhost:8000/ssi/
```
