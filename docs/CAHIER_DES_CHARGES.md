# Cahier des charges : Essentiel

## 1. Le but
Un traitement de texte et un tableur simples pour mes documents de travail et personnels, que j'échange dans les deux sens avec des personnes qui utilisent Word et Excel.
Ce qui m'agace dans Word et Excel : la complexité et la difficulté à trouver ce que je veux faire. Essentiel doit être l'inverse : peu de fonctions, toutes faciles à trouver.

## 2. L'interface
- Une seule barre d'outils toujours visible, une quinzaine de boutons au maximum, chacun avec une icône ET un mot en français. Pas de ruban, pas de sous-menus en cascade.
- Les options d'un objet n'apparaissent que quand on s'en sert (ex. : les boutons de tableau quand le curseur est dans un tableau).
- Barre « Que veux-tu faire ? » (⌘K sur Mac, bouton loupe sur iPhone/iPad) : je tape en français courant (« numéro de page », « mettre en gras », « trier », « faire une somme ») et elle propose l'action. Avec des synonymes.
- Une info-bulle d'une phrase simple sur chaque bouton.
- Raccourcis Mac habituels : ⌘S, ⌘Z, ⌘⇧Z, ⌘B, ⌘I, ⌘U, ⌘P, ⌘F.
- Design sobre et aéré, mode clair/sombre automatique.
- Mac : souris et clavier. iPad : tactile (zones de touche de 44 px minimum). iPhone : petit écran, on vise la lecture et les petites retouches.

## 3. L'écran d'accueil
- Trois gros boutons : « Nouveau document », « Nouveau tableau », « Ouvrir un fichier ».
- La liste des documents récents (nom, type, date), avec une recherche par nom.

## 4. Fichiers et sécurité
- Formats : .docx pour le texte ; .xlsx et .csv pour le tableur. Pas de format maison.
- Pour partager un texte : Word (.docx), lisible et modifiable dans Word, Pages, LibreOffice et Google Docs ; PDF, lisible partout.
- Les anciens formats et ceux d'autres logiciels (.doc, .odt, .pages) ne s'ouvrent pas : un message clair explique comment les convertir en .docx (par exemple avec Pages).
- Mac (Chrome/Edge) : ⌘S enregistre directement dans le fichier ; si possible, un double-clic sur un .docx/.xlsx dans le Finder l'ouvre dans Essentiel.
- Safari (Mac), iPhone et iPad : ouvrir depuis le Finder (Mac) ou l'app Fichiers (iPhone/iPad) ; enregistrer via « Partager → Enregistrer dans Fichiers » ou par téléchargement.
- Sauvegarde automatique du brouillon toutes les quelques secondes : fermer l'appli par erreur ne fait rien perdre.
- Historique : les 20 dernières versions de chaque document, consultables et restaurables.
- Fichier reçu : à l'ouverture, détecter ce que l'appli ne sait pas gérer (macros, tableaux croisés dynamiques, zones de texte, objets inconnus…), me le lister clairement et proposer « Enregistrer une copie ». Jamais de perte silencieuse.
- Un bouton « Exporter tout » : une archive de tous mes documents, pour faire une sauvegarde.
- Rien ne sort de l'appareil, et l'appli fonctionne sans connexion.

## 5. Module Texte
Base :
- Styles : Titre 1, Titre 2, Titre 3, Texte normal.
- Gras, italique, souligné, couleur du texte, surlignage ; taille ; alignement (gauche, centré, droite, justifié) ; interligne ; listes à puces et numérotées ; retrait.
- Polices : une liste courte (6 au maximum), plus celles des documents reçus. Embarquer des polices libres « métriquement compatibles » (Carlito pour Calibri, Caladea pour Cambria, Liberation Sans pour Arial, Liberation Serif pour Times New Roman), pour que les lignes et les pages tombent au même endroit que dans Word, sur Mac comme sur iPhone.
- Annuler/rétablir, rechercher/remplacer, compteur de mots, correcteur orthographique français.
- Exposant et indice (« 1er », « m² », « H₂O »).
- Liens : insérer, modifier et retirer un lien vers une page web.
- Coller sans mise en forme, et un bouton « Effacer la mise en forme ».
- Zoom : agrandir ou réduire l'affichage.

Mise en page :
- Affichage en pages A4 avec marges, comme dans Word ; orientation portrait/paysage ; 3 réglages de marges (normales, étroites, larges).
- En-têtes et pieds de page, numéros de page (« Page 3 sur 12 »), saut de page.
- Export PDF et impression identiques à l'écran.

Tableaux et images :
- Insérer un tableau, ajouter/supprimer des lignes et des colonnes, bordures simples, couleur de fond des cellules.
- Insérer une image (depuis Fichiers ou Photos), la redimensionner, l'aligner.

Documents reçus : les commentaires et les modifications suivies sont affichés et conservés, sans boutons pour en créer.

Hors sujet : modèles, sommaire automatique, publipostage, création de commentaires, collaboration en temps réel.

## 6. Module Tableur
Grille :
- Fluide jusqu'à 10 000 lignes sur Mac ; en-têtes A, B, C… et 1, 2, 3…
- Sélection à la souris, au doigt et au clavier ; saisie directe ; barre de formule ; poignée de recopie ; copier/coller, y compris avec Excel, Numbers ou un e-mail.
- Annuler/rétablir ; insérer/supprimer des lignes et des colonnes ; largeur des colonnes ; figer la première ligne.

Calculs :
- Formules en français comme dans Excel en français : =SOMME(A1:A10), séparateur « ; », virgule décimale.
- Fonctions de base (SOMME, MOYENNE, MIN, MAX, NB, SI, ARRONDI) et avancées : recherche (RECHERCHEV…), comptage et somme sous condition (NB.SI, SOMME.SI…), dates, texte, SIERREUR. Signale-moi les fonctions courantes d'Excel qui manqueraient.
- Dans le fichier .xlsx, les formules sont enregistrées au format standard d'Excel : un fichier créé ici s'ouvre correctement dans Excel, et inversement.
- Aide : quand je tape « = », proposer les fonctions avec une phrase d'explication et un exemple. Un assistant « Insérer une fonction » où je décris mon besoin en français (« compter les cellules qui contiennent oui ») et qui propose la bonne fonction.
- Les erreurs (#DIV/0!, #REF!, #NOM?…) expliquées en français simple.

Mise en forme :
- Formats : nombre, euros, pourcentage, date (JJ/MM/AAAA), texte.
- Gras, italique, couleur du texte, couleur de fond, alignement, bordures simples, retour à la ligne automatique.

Plusieurs feuilles : des onglets en bas (ajouter, renommer, supprimer, déplacer) et des formules entre feuilles.

Tri et filtres : trier selon une colonne en gardant les lignes entières ; filtres sur la ligne d'en-tête (cases à cocher par valeur, « contient… ») ; bouton « Effacer les filtres ».

Graphiques : barres, courbes, camembert, créés à partir d'une sélection et mis à jour automatiquement, avec titre et légende. Ils doivent survivre à l'enregistrement et à la réouverture ; les voir aussi dans Excel serait un plus (à étudier avant de coder, en m'expliquant les limites).

Fichiers : ouvrir/enregistrer .xlsx (valeurs, formules, mises en forme, largeurs, feuilles, cellules fusionnées) ; importer/exporter .csv ; export PDF et impression (A4, portrait/paysage, ajusté à la largeur).

Hors sujet : tableaux croisés dynamiques, macros, mise en forme conditionnelle, validation des données, liaisons entre fichiers, collaboration en temps réel.
