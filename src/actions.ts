// Barre « Que veux-tu faire ? » : les actions de l'appli, avec des mots du français courant pour les trouver.
import { normaliser } from './texte-simple';

export type Contexte = 'accueil' | 'texte' | 'tableur';
export type Action = {
  id: string;
  libelle: string;
  motsCles: string[];
  contextes: Contexte[];
  raccourci?: string;
};

const PARTOUT: Contexte[] = ['accueil', 'texte', 'tableur'];
const DOCUMENT: Contexte[] = ['texte', 'tableur'];

export const ACTIONS: Action[] = [
  { id: 'nouveau-texte', libelle: 'Nouveau document', contextes: PARTOUT,
    motsCles: ['créer', 'nouveau', 'nouvelle', 'lettre', 'texte', 'word', 'page blanche', 'rédiger', 'écrire'] },
  { id: 'nouveau-tableur', libelle: 'Nouveau tableau', contextes: PARTOUT,
    motsCles: ['créer', 'nouveau', 'tableur', 'excel', 'calcul', 'feuille de calcul', 'budget', 'liste', 'chiffres'] },
  { id: 'ouvrir', libelle: 'Ouvrir un fichier', contextes: PARTOUT,
    motsCles: ['ouvrir', 'charger', 'importer', 'fichier', 'document reçu', 'pièce jointe'] },
  { id: 'accueil', libelle: 'Revenir à l’accueil', contextes: DOCUMENT,
    motsCles: ['accueil', 'retour', 'fermer', 'quitter', 'liste', 'documents récents', 'menu'] },
  { id: 'enregistrer', libelle: 'Enregistrer', contextes: DOCUMENT, raccourci: '⌘S',
    motsCles: ['enregistrer', 'sauvegarder', 'sauver', 'garder', 'fichier', 'partager', 'télécharger'] },
  { id: 'enregistrer-copie', libelle: 'Enregistrer une copie', contextes: DOCUMENT,
    motsCles: ['copie', 'enregistrer sous', 'dupliquer', 'autre nom', 'nouveau fichier', 'exporter'] },
  { id: 'historique', libelle: 'Historique des versions', contextes: DOCUMENT,
    motsCles: ['historique', 'versions', 'ancienne version', 'revenir en arrière', 'restaurer', 'récupérer', 'perdu'] },
  { id: 'exporter-tout', libelle: 'Exporter tout', contextes: PARTOUT,
    motsCles: ['exporter', 'sauvegarde', 'archive', 'zip', 'tous les documents', 'copie de sécurité', 'backup'] },
  { id: 'imprimer', libelle: 'Imprimer ou enregistrer en PDF', contextes: ['texte'], raccourci: '⌘P',
    motsCles: ['imprimer', 'impression', 'pdf', 'papier', 'imprimante'] },
  { id: 'gras', libelle: 'Mettre en gras', contextes: ['texte'], raccourci: '⌘B', motsCles: ['gras', 'épais', 'foncé', 'bold'] },
  { id: 'italique', libelle: 'Mettre en italique', contextes: ['texte'], raccourci: '⌘I', motsCles: ['italique', 'penché', 'incliné'] },
  { id: 'souligne', libelle: 'Souligner', contextes: ['texte'], raccourci: '⌘U', motsCles: ['souligner', 'souligné', 'trait'] },
  { id: 'puces', libelle: 'Liste à puces', contextes: ['texte'], motsCles: ['liste', 'puces', 'énumération', 'tirets'] },
  { id: 'vue', libelle: 'Changer de vue (pages ou lecture)', contextes: ['texte'],
    motsCles: ['vue', 'pages', 'lecture', 'affichage', 'petit écran', 'zoom'] },
  { id: 'annuler', libelle: 'Annuler', contextes: DOCUMENT, raccourci: '⌘Z', motsCles: ['annuler', 'défaire', 'erreur', 'retour arrière'] },
  { id: 'retablir', libelle: 'Rétablir', contextes: DOCUMENT, raccourci: '⌘⇧Z', motsCles: ['rétablir', 'refaire'] },
  { id: 'somme', libelle: 'Faire une somme', contextes: ['tableur'],
    motsCles: ['somme', 'additionner', 'total', 'addition', 'ajouter les nombres', 'faire le total'] },
];

/** Actions trouvées pour une demande en français courant, les plus pertinentes d'abord. */
export function chercherActions(demande: string, contexte: Contexte, actions = ACTIONS): Action[] {
  const mots = normaliser(demande).split(/[\s'’-]+/).filter((m) => m.length > 1 || /\d/.test(m));
  const disponibles = actions.filter((a) => a.contextes.includes(contexte));
  if (mots.length === 0) return disponibles;
  const notees = disponibles.map((a) => {
    const libelle = normaliser(a.libelle);
    const termes = [libelle, ...a.motsCles.map(normaliser)];
    const morceaux = termes.flatMap((t) => t.split(/[\s'’-]+/));
    let note = 0;
    for (const m of mots) {
      if (morceaux.some((t) => t === m)) note += 3;
      else if (morceaux.some((t) => t.startsWith(m) && m.length >= 2)) note += 2;
      else if (m.length >= 4 && morceaux.some((t) => t.startsWith(m.slice(0, -1)))) note += 1; // « sommes », « imprime »
      else note -= 2;
    }
    if (termes.some((t) => t.includes(normaliser(demande).trim()))) note += 2;
    return { a, note };
  });
  return notees.filter((n) => n.note > 0).sort((x, y) => y.note - x.note).map((n) => n.a);
}
