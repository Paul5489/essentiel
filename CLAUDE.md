# Essentiel : règles du projet

## Qui je suis
- Débutant en programmation : je ne lis pas le code, je teste l'appli et je fais des retours.
- Parle-moi en français simple. Si tu emploies un mot technique, explique-le en une phrase.
- Avant toute décision importante (bibliothèque, architecture, suppression de fichiers, fonction en plus), présente-moi les options avec ta recommandation et attends ma réponse.
- Dis-moi franchement quand une demande est une mauvaise idée, trop compliquée ou risquée. Ne me donne pas raison par politesse.

## Le projet
- « Essentiel » : une web app installable (PWA) avec deux modules, Texte (un Word simplifié) et Tableur (un Excel simplifié).
- Appareils : Mac (Chrome ou Edge en priorité, Safari en secours), iPhone et iPad (Safari, appli ajoutée à l'écran d'accueil).
- À relire au début de chaque étape : docs/CAHIER_DES_CHARGES.md (le quoi), docs/PLAN.md (les étapes), docs/IDEES.md (les idées pour plus tard).

## Les 5 règles d'or
1. Simplicité : une fonction absente du cahier des charges n'existe pas. Une idée en plus va dans docs/IDEES.md, pas dans le code.
2. Zéro perte de données : sauvegarde automatique, historique des versions, jamais d'écrasement d'un fichier reçu sans mon accord, jamais de suppression silencieuse d'un élément d'un document.
3. Confidentialité : mes documents (certains contiennent des données personnelles) ne quittent jamais l'appareil. Aucun appel réseau à part le chargement de l'appli : pas de statistiques, pas de télémétrie des bibliothèques, pas de polices ni de scripts chargés depuis internet, pas de service tiers.
4. Une étape à la fois : ne commence jamais l'étape suivante du plan sans mon feu vert.
5. Tout ce qui calcule ou convertit un fichier a des tests automatiques.

## Façon de travailler
- Après chaque série de modifications : lance les tests et vérifie que l'appli démarre sans erreur dans Chromium ET dans WebKit (le moteur de Safari), avec Playwright, y compris en taille iPhone.
- À la fin de chaque étape :
  1. fais un commit Git avec un message clair en français ;
  2. coche l'étape dans docs/PLAN.md ;
  3. donne-moi 5 à 10 vérifications concrètes à faire moi-même sur le Mac et sur l'iPhone/iPad ;
  4. dis-moi ce qui reste imparfait.
- Ne mets jamais de vrais documents dans le projet ni dans Git. Pour les tests, fabrique de faux documents sans données personnelles dans tests/fixtures/.
- Ne modifie rien en dehors du dossier du projet.
- Si tu bloques deux fois sur le même problème, arrête-toi et explique-moi la situation au lieu de tourner en rond.
- Avant d'installer une bibliothèque, vérifie sa version actuelle, sa licence et qu'elle est maintenue. Uniquement du libre et gratuit (MIT, Apache, BSD, ISC, GPL, AGPL ; SIL OFL pour les polices ; MPL-2.0 pour les dictionnaires, accord du 14/12/2026) : jamais de licence « non commerciale », d'essai ou de fonction payante.
- Tiens à jour un README.md qui explique en quelques lignes comment lancer l'appli et la mettre en ligne.

## Technique (décidée : ne change rien sans m'en parler)
- TypeScript + Vite + React. PWA (vite-plugin-pwa) : fonctionne hors connexion et prévient quand une nouvelle version est disponible.
- Texte : SuperDoc (édition native du .docx : pages, en-têtes, pieds de page, tableaux), avec notre propre barre d'outils.
  - **Uniquement SuperDoc 1.x** (étiquette npm « legacy », version figée, ex. `superdoc@1.47.7`), choix du 14/12/2026. **Jamais SuperDoc 2** : il installe `@superdoc/docx-engine`, sous licence propriétaire (redistribution interdite). Après chaque installation, vérifier que `node_modules/@superdoc/docx-engine` n'existe pas.
  - Toujours `telemetry: { enabled: false }` (activée par défaut dans SuperDoc), plus le verrou réseau (Content-Security-Policy `connect-src 'self'`).
  - Correcteur : fournisseur de correction de SuperDoc (`proofing.provider`) avec nspell + dictionnaire Grammalecte (`dictionary-fr`, MPL-2.0) dans un Web Worker. Le correcteur du navigateur ne peut pas souligner en vue Pages (zone de saisie cachée).
  - Petit écran (iPhone) : vue « Lecture » d'office (`viewOptions: { layout: 'web' }`), vue Pages par un bouton. Décidé avec moi le 14/12/2026.
  - Détails et pièges : docs/rapports/etape-1-prototype-texte.md.
- Tableur : HyperFormula (licenseKey « gpl-v3 », langue frFR, séparateur « ; », virgule décimale) + une grille faite maison. Lecture/écriture .xlsx avec **documonster** (Apache-2.0, version figée, ex. `documonster@0.34.0`), choix du 14/12/2026 : ExcelJS plante dès qu'un fichier contient un graphique.
  - **Uniquement HyperFormula 3.5.0** (version figée, GPL), choix du 14/12/2026. **Jamais HyperFormula 4.x** : propriétaire depuis le 02/12/2026 (avec la clé `gpl-v3`, les fonctions renvoient `#LIC!`).
  - Graphiques : dessinés par Essentiel (barres, courbes, camembert), enregistrés dans le .xlsx par documonster (visibles dans Excel et Numbers). Choix du 14/12/2026.
  - Détails et pièges (dates, VRAI/FAUX, noms français, fonctions manquantes) : docs/rapports/etape-7-prototype-tableur.md.
- Fichiers : enregistrement direct dans le fichier sur Chrome/Edge (File System Access API) ; sur Safari (Mac), iPhone et iPad, ouverture par le sélecteur de fichiers (Finder sur Mac, app Fichiers sur iPhone/iPad) et enregistrement via « Partager » ou téléchargement (la bibliothèque browser-fs-access peut aider).
- Stockage interne : IndexedDB avec Dexie (choix du 14/12/2026) : brouillons, versions, documents récents, en demandant au navigateur un stockage persistant.
- Tests : Vitest pour la logique, Playwright (Chromium + WebKit, profil iPhone) pour l'interface.
- Licence du projet : AGPL-3.0, compatible avec SuperDoc et HyperFormula.
- Mise en ligne : GitHub Pages, dépôt public `Paul5489/essentiel` (accord du 14/12/2026), adresse https://paul5489.github.io/essentiel/, commande `npm run publier`. Commits avec l'adresse anonyme `196360979+Paul5489@users.noreply.github.com`, jamais l'e-mail personnel.
