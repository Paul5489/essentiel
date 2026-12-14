# Essentiel

Un traitement de texte et un tableur simples, installables comme une appli (PWA), qui fonctionnent sans connexion et n'envoient rien sur internet. Voir `docs/CAHIER_DES_CHARGES.md` et `docs/PLAN.md`.

## État

Étape 1 terminée : prototype jetable du module Texte dans `prototypes/texte/` (rapport : `docs/rapports/etape-1-prototype-texte.md`), SuperDoc 1 retenu. Étape 7 terminée (prototype Tableur, faite avant l’étape 2 ; HyperFormula 3.5 et documonster retenus) : `prototypes/tableur/`, rapport `docs/rapports/etape-7-prototype-tableur.md`. Prochaine étape : le socle de l’appli (étape 2). L’appli elle-même n’existe pas encore.

## Lancer le prototype Texte

```bash
cd prototypes/texte
npm install
npm run preparer   # fabrique les documents d'essai et copie le dictionnaire
npm run build
npm run preview    # http://localhost:5190 (et http://<adresse du Mac>:5190 sur le même Wi-Fi)
```

Tests automatiques (Chrome, Safari, taille iPhone) : `npm test`.

## Lancer le prototype Tableur

```bash
cd prototypes/tableur
npm install
python3 -m venv .venv && .venv/bin/pip install openpyxl   # pour fabriquer et vérifier les classeurs d'essai
.venv/bin/python scripts/fabriquer-xlsx.py
npm run build
npm run preview    # http://localhost:5191
```

Tests : `npm test` (logique) puis `npx playwright test` (interface).

## Mise en ligne

Pas encore : prévue à l'étape 2.

## Licence

AGPL-3.0.
