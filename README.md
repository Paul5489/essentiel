# Essentiel

Un traitement de texte et un tableur simples, installables comme une appli (PWA), qui fonctionnent sans connexion et n'envoient rien sur internet. Les documents restent sur l'appareil. Voir `docs/CAHIER_DES_CHARGES.md` et `docs/PLAN.md`.

En ligne : **https://paul5489.github.io/essentiel/** (sur iPhone : Safari › Partager › « Sur l'écran d'accueil »).

## Lancer l'appli sur le Mac

```bash
npm install
npm run dev        # http://localhost:5192 (et http://<adresse du Mac>:5192 sur le même Wi-Fi)
```

Version construite, comme en ligne (hors connexion compris) : `npm run build` puis `npm run preview`.

## Tests

```bash
npm test                 # logique (Vitest)
npm run test:interface   # interface dans Chromium, WebKit (Safari) et en taille iPhone (Playwright)
```

## Mettre en ligne

```bash
npm run publier
```

Le script refuse de publier si des modifications ne sont pas enregistrées dans Git ou si un test échoue, puis envoie le dossier construit sur la branche `gh-pages` (GitHub Pages). L'appli installée propose ensuite « Mettre à jour ».

Vérifier la version en ligne (Chromium et WebKit, hors connexion compris) : `node scripts/verifier-en-ligne.mjs`.

## Organisation

- `src/` : l'appli (`ecrans/` les écrans, `stockage/` la base interne, `fichiers/` ouvrir, enregistrer, exporter, `texte/` l'éditeur de texte avec SuperDoc 1, `tableur/` le tableur avec HyperFormula 3.5 et documonster).
- `tests/` : tests automatiques ; `tests/fixtures/` des documents d'essai au faux contenu.
- `prototypes/` : essais jetables des étapes 1 et 7 (rapports dans `docs/rapports/`). Pour les relancer : `npm install` puis `npm run preview` dans leur dossier (ports 5190 et 5191).
- `scripts/` : dictionnaire du correcteur, icônes, publication.

## Licence

AGPL-3.0 (voir `LICENSE`). Dictionnaire français : Grammalecte (MPL-2.0).
