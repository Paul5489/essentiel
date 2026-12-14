# Rapport de l'étape 1 : prototype Texte (SuperDoc)

14 décembre 2026. Prototype jetable dans `prototypes/texte/`, documents d'essai dans `tests/fixtures/`.

## En bref

**SuperDoc 1 convient pour le module Texte.** Il ouvre, modifie et réenregistre un .docx sans rien perdre de ce qu'on a testé (en-tête, pied de page numéroté, tableau, image, listes, commentaires, modifications suivies), dans Chrome et dans Safari, en ordinateur comme en taille iPhone. Rien n'est envoyé sur internet.

Mais attention : **seule la version 1 de SuperDoc est utilisable.** La version 2, la version actuelle, dépend d'un moteur propriétaire. Il reste aussi à essayer sur ton vrai iPhone (voir « À vérifier par toi »).

## La surprise : SuperDoc 2 n'est plus entièrement libre

- SuperDoc 2.40.0 (la version actuelle) installe un « moteur » à part, `@superdoc/docx-engine`, sous **licence propriétaire**. Il est interdit de le redistribuer (donc de publier l'appli en ligne avec), et sa licence est « acceptée » du seul fait d'installer SuperDoc. Contraire à ta règle : **je ne l'ai pas installé**.
- **SuperDoc 1.47.7** (étiquette « legacy ») est **100 % AGPL-3.0**, sans ce moteur. Il est encore corrigé : la dernière version est sortie aujourd'hui. Les nouveautés vont dans la version 2 seulement, et la version 1 finira par ne plus être mise à jour. Le jour où ça arrive, on garde la dernière version : un code libre ne peut pas nous être retiré.

## Ce qui marche (19 tests automatiques, tous réussis)

Testé dans Chromium (le moteur de Chrome), WebKit (le moteur de Safari) et WebKit en taille iPhone 13.

| Vérification | Résultat |
|---|---|
| Ouvrir le document d'essai (3 pages) | ✅ en 0,1 à 0,2 seconde |
| En-tête sur chaque page | ✅ |
| Pied de page « Page 1 sur 3 », « Page 2 sur 3 », « Page 3 sur 3 » | ✅ |
| Tableau avec bordures et fond coloré | ✅ |
| Image | ✅ (passe en page 2 quand elle ne tient plus en page 1, comme dans Word) |
| Titres, listes numérotées et à puces, gras, italique, couleur, surlignage | ✅ |
| Taper du texte, le mettre en gras avec **notre** bouton | ✅ |
| Enregistrer puis rouvrir : rien de perdu | ✅ (texte ajouté, gras, en-tête, pied de page, tableau, image, listes) |
| Document reçu : commentaire et modifications suivies affichés **et** conservés à l'enregistrement | ✅ |
| Correcteur français | ✅ souligne exactement les 4 fautes volontaires (« paragrafe », « fotes », « ortografe », « tesster »), aucun mot juste souligné, propose « paragraphe », « orthographe », « tester » |
| PDF (Chromium) | ✅ 3 pages, identiques à l'écran |
| Vue « Lecture » sur petit écran : le texte s'adapte à la largeur | ✅ et le fichier enregistré garde sa mise en page A4 |
| Aucune connexion à internet | ✅ même en réactivant exprès les statistiques de SuperDoc, le verrou réseau les a bloquées |

## Ce qui coince

1. **Statistiques activées par défaut dans SuperDoc.** À chaque ouverture d'un document, il envoie à son éditeur l'adresse de la page, le navigateur, la taille de l'écran et un identifiant du document (pas son contenu). **Réglé** : envoi coupé dans la configuration, plus un **verrou réseau** qui interdit au navigateur tout contact avec une autre adresse que celle de l'appli. Le test prouve que le verrou bloque l'envoi même s'il est réactivé.
2. **Le correcteur demande un dictionnaire sous licence MPL-2.0.** C'est le seul dictionnaire français libre de bonne qualité, celui de Grammalecte et Firefox. La MPL-2.0 est libre et gratuite, compatible avec l'AGPL, mais elle n'est pas dans ta liste : **ton accord est nécessaire.** Il est lourd : environ 1 seconde de chargement sur le Mac (fait en arrière-plan) et beaucoup de mémoire. Sur iPhone, c'est le point à surveiller.
3. **Sur iPhone, la vue « Pages » est trop large** (la page A4 déborde de l'écran). D'où la vue « Lecture », choisie d'office sur petit écran, avec un bouton pour passer de l'une à l'autre. En vue Lecture, le soulignement des fautes est celui de Safari ou de l'iPhone, et non celui de SuperDoc. Je n'ai pas pu le tester automatiquement.
4. **Une partie de l'interface de SuperDoc est en anglais** (panneau des commentaires : « IMPORTED », « Replaced… with… », dates à l'américaine) et ne se traduit pas par un réglage. Dans l'appli finale, on fera notre propre panneau, en français.
5. **Appli lourde** : 5,8 Mo de code (1,7 Mo une fois compressé). Pas gênant une fois l'appli installée (elle reste dans l'appareil), mais le premier chargement sur iPhone prendra quelques secondes.
6. **La police Calibri n'est pas sur ton Mac** : SuperDoc la remplace par une police voisine. Les lignes peuvent donc tomber un peu différemment de Word. C'est prévu à l'étape 3 (polices Carlito, etc.).
7. **Tester avec Word est impossible ici** (Word n'est pas sur le Mac). Les documents d'essai sont fabriqués par un programme, plus simples que de vrais fichiers Word. L'étape 6 (compatibilité) devra en tester de plus variés.

## Licences et versions (vérifiées le 14 décembre 2026)

- SuperDoc 1.47.7 : AGPL-3.0, maintenu. **Version figée** : on ne passera jamais à la 2.
- nspell 2.1.5 (vérification de l'orthographe) : MIT. Plus de nouvelles versions depuis 2022, mais il est simple et stable.
- dictionary-fr 3.0.0 (dictionnaire Grammalecte) : MPL-2.0, **à valider avec toi**.
- Tout le reste de ce qui est embarqué : MIT, ISC, BSD, Apache, ou encore plus permissif (MIT-0, CC0, BlueOak). Aucune licence non commerciale, d'essai ou payante.
- Outils de développement : Vite 8.4.3, React 19.3.1, Playwright 1.66.0, docx 9.16.2 (pour fabriquer les documents d'essai), tous libres.

## Essais de Paul (14 décembre 2026)

- Mac (Safari) : le prototype marche.
- iPhone (Safari, par le Wi-Fi) : le prototype marche. Saisie au clavier, soulignement des fautes et « Enregistrer » (fichier dans Fichiers › Téléchargements) essayés : tout a marché.
- Au premier essai, « ça ne marche pas sur Safari » venait seulement du fait que le serveur du prototype n'était pas lancé.

## Décisions prises avec Paul (14 décembre 2026)

1. **SuperDoc 1 est gardé** pour le module Texte, version figée, jamais la version 2.
2. **Licence MPL-2.0 acceptée pour les dictionnaires** : correcteur nspell + dictionnaire Grammalecte.
3. **Vue Lecture d'office sur iPhone**, vue Pages accessible par un bouton.

## Notes techniques (pour les prochaines sessions)

- `new SuperDoc({ selector, document, documentMode: 'editing', viewOptions: { layout: 'print' | 'web' }, telemetry: { enabled: false }, proofing: { enabled: true, provider } })`, barre d'outils maison par `createSuperDocUI({ superdoc }).toolbar.execute('bold' | 'italic' | 'underline' | 'bullet-list' | 'undo' | 'redo' | …)` (liste : `BUILT_IN_COMMAND_IDS` dans `superdoc/dist/super-editor/src/headless-toolbar/types.d.ts`).
- Enregistrement : `await superdoc.export({ triggerDownload: false, commentsType: 'external' })` renvoie un Blob .docx.
- En vue Pages, la vraie zone de saisie est cachée hors de l'écran et les pages visibles sont dessinées par SuperDoc. Le correcteur du navigateur ne peut donc pas souligner : il faut le « fournisseur » de SuperDoc (`proofing.provider`, ici `nspell` dans un Web Worker). En vue Lecture, la zone de saisie est visible (`spellcheck`, `lang="fr"`).
- Pas de changement de vue « à chaud » : on exporte puis on rouvre dans l'autre vue.
- Le code de SuperDoc contient aussi l'adresse d'un service d'IA (fonction non utilisée) et un lien vers pdf.js sur un CDN (afficheur PDF non utilisé) : tous deux bloqués par le verrou réseau.
- Impression : règles `@media print` dans `src/app.css` (sans elles, une page blanche s'ajoute à la fin).
