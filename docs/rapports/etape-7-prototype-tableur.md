# Rapport de l'étape 7 : prototype Tableur

14 décembre 2026. Fait **avant l'étape 2** : c'était la deuxième grosse inconnue du projet.
Prototype jetable dans `prototypes/tableur/`, classeurs d'essai dans `tests/fixtures/`.

## En bref

**Le Tableur est faisable**, mais avec deux changements par rapport à la technique prévue :

1. **HyperFormula est devenu propriétaire le 2 décembre 2026** (version 4.0) : avec la clé gratuite, il affiche `#LIC!` au lieu des résultats. On reste sur la **version 3.5.0**, la dernière libre (GPL), figée. Choix de Paul du 14/12/2026.
2. **ExcelJS est à abandonner** : il **plante à l'ouverture** de tout fichier qui contient un graphique, n'est plus maintenu depuis 2023 et traîne 8 failles de sécurité connues. **documonster** (licence Apache, sans aucune dépendance, maintenu) fait tout mieux : il ouvre, conserve et crée les graphiques, et garde tout ce qu'Essentiel ne sait pas modifier.

## Ce qui marche (80 tests automatiques, tous réussis)

71 tests de logique (Vitest) et 9 tests d'interface (Chromium, WebKit, taille iPhone 13).

| Vérification | Résultat |
|---|---|
| Formules en français : `=SOMME(A1:A3;1,5)`, `=RECHERCHEV(…;FAUX)`, `=SI(…;"oui";"non")`, minuscules acceptées | ✅ |
| Traduction français ↔ format Excel (48 cas : textes contenant « ; », noms de feuilles avec espace ou apostrophe, erreurs, préfixes cachés `_xlfn.` des fonctions récentes, VRAI/FAUX) | ✅ aller-retour sans changement |
| Les 23 formules du budget d'essai, calculées comme dans Excel (totaux, moyenne arrondie, SOMME.SI, NB.SI, SI, RECHERCHEV, SIERREUR, autre feuille, dates, texte) | ✅ |
| Saisie à la française : « 1,5 », « 1 234,5 », « 12 % », « 01/12/2026 » | ✅ |
| Affichage à la française : « 2,50 € », « 39 % », « 01/12/2026 », « 1 234,57 » | ✅ |
| Enregistrer : formules au format Excel avec leurs résultats (pour l'aperçu de l'iPhone et Numbers), styles, cellules fusionnées, largeurs, volet figé, autres feuilles intacts | ✅ (vérifié par un deuxième logiciel, openpyxl) |
| Fichier reçu : mise en forme conditionnelle, liste déroulante, commentaire, tableau Excel, lien, nom défini, graphiques **conservés** après modification et enregistrement | ✅ |
| Avertissement à l'ouverture d'un fichier reçu (« Ce fichier contient… conservés… non modifiables ») | ✅ |
| Graphiques en barres, courbes et camembert **créés** ici, lus par un autre logiciel | ✅ |
| 10 000 lignes avec formules | ✅ chargées en 0,2 s, recalcul en 0,05 s (Mac) |
| Aucune connexion à internet (verrou réseau) | ✅ |

## Ce qui coince

1. **14 fonctions courantes d'Excel manquent à HyperFormula 3.5** (sur 133 vérifiées) : `MOYENNE.SI.ENS`, `RECHERCHE`, `RANG`, `EQUATION.RANG`, `MODE`, `CONCAT`, `INDIRECT`, `EQUIVX`, `TRIERPAR`, `LET`, `LAMBDA`, `TEXTE.AVANT`, `TEXTE.APRES`, `FRACTIONNER.TEXTE`. Elles affichent `#NOM?`, mais restent intactes dans le fichier. HyperFormula permet d'ajouter nos propres fonctions : on pourra ajouter les plus utiles à l'étape 10.
2. **`TEXTE(1234,5;"0,00")` donne « 1235,00 »** au lieu de « 1234,50 » : les formats français ne sont pas compris par la fonction TEXTE de la version 3.5. C'est corrigé seulement dans la 4.0 propriétaire, donc à corriger nous-mêmes (étape 10).
3. **Certains noms français d'HyperFormula diffèrent de ceux d'Excel** (`MAX.SI` au lieu de `MAX.SI.ENS`, `FILTER` au lieu de `FILTRE`, `SI.MULTIPLE` vide) : corrigé par un dictionnaire maison. La liste complète des 422 noms reste à comparer à celle de Microsoft (étape 10).
4. **VRAI et FAUX écrits seuls** (`RECHERCHEV(…;FAUX)`, partout dans les fichiers Excel) ne sont compris par HyperFormula qu'avec des parenthèses : le traducteur les ajoute en coulisses.
5. **Le dessin des graphiques par documonster est approximatif** : pas de titre, nombres à l'anglaise (« 0.1 »), et parfois les noms à la place des montants sur l'axe vertical. **Je recommande de dessiner nous-mêmes** les barres, courbes et camemberts (simple), et de laisser documonster les **enregistrer** dans le fichier, ce qu'il fait bien. Avantage : les graphiques seraient visibles dans Excel et Numbers, ce que ton cahier des charges notait comme « un plus ».
6. **documonster est jeune** (version 0.34, un seul auteur principal). Il est très complet et sous licence Apache : en cas d'abandon, on garde la dernière version. Il faudra figer sa version, comme pour SuperDoc et HyperFormula.
7. Non testé dans ce prototype : copier-coller avec Excel ou Numbers, CSV, impression, très gros fichiers reçus, fichiers faits par le vrai Excel. C'est prévu aux étapes 8 et 9 ; les fichiers d'essai sont fabriqués par openpyxl, plus simples que ceux d'Excel.

## Licences et versions (vérifiées le 14 décembre 2026)

- HyperFormula **3.5.0** : GPL-3.0 (double licence, on utilise la GPL avec la clé `gpl-v3`). **Jamais la 4.0** (propriétaire).
- documonster 0.34.0 : Apache-2.0, aucune dépendance.
- Dépendances d'HyperFormula : chevrotain (Apache-2.0), tiny-emitter (MIT).
- ExcelJS 4.4.0 (MIT) : testé puis **déconseillé**.
- Outils de test : Vitest 5.1.2 (MIT), Playwright 1.66.0 (Apache-2.0), openpyxl 3.1.5 (MIT, en Python, pour fabriquer les fichiers d'essai et servir de deuxième avis).

## Décisions prises avec Paul (14 décembre 2026)

1. **HyperFormula 3.5.0**, figée (la 4.0 est propriétaire).
2. **documonster à la place d'ExcelJS** pour lire et écrire les .xlsx.
3. **Graphiques dessinés par Essentiel**, enregistrés dans le fichier par documonster.

## Notes techniques (pour les prochaines sessions)

- `src/formules.ts` : traducteur `versExcel` / `versFrancais` / `pourMoteur` ; dictionnaire `langueFrancaise` (celui d'HyperFormula corrigé) appris par HyperFormula sous le code `frFR`.
- `src/classeur.ts` : `ouvrir` (documonster → HyperFormula), `saisir`, `valeur`, `formule`, `enregistrer` (recopie les résultats dans le fichier, remplit les données des graphiques), `inventaire` (lit directement le .xlsx), `ajouterGraphique`.
- Réglages d'HyperFormula pour Excel : `leapYear1900: true` **et** `nullDate: 31/12/1899` (Excel compte un 29 février 1900 qui n'a pas existé). Sans les deux, les dates sont décalées d'un jour.
- « 12 % » (avec espace) doit devenir « 12% » avant d'être donné à HyperFormula (`normaliserSaisie`).
- Les graphiques d'openpyxl rangent les catégories en nombres (`numRef`) : `scripts/fabriquer-xlsx.py` les remet en texte (`strRef`), comme Excel.
- Taille : environ 555 Ko compressés pour l'essentiel, plus des morceaux chargés au besoin.
