// Ce qu'un fichier reçu contient et qu'Essentiel ne sait pas modifier (lu directement dans le .docx / .xlsx).
import { strFromU8, unzipSync } from 'fflate';
import type { TypeDocument } from '../stockage/db';

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

export function inventaire(octets: Uint8Array, type: TypeDocument): string[] {
  let parties: Record<string, Uint8Array>;
  try {
    parties = unzipSync(octets);
  } catch {
    return ['un contenu illisible (le fichier est peut-être abîmé)'];
  }
  const noms = Object.keys(parties);
  const compter = (motif: RegExp) => noms.filter((n) => motif.test(n)).length;
  const xml = (motif: RegExp) => noms.filter((n) => motif.test(n)).map((n) => strFromU8(parties[n])).join('\n');
  const occurrences = (texte: string, motif: RegExp) => texte.match(motif)?.length ?? 0;
  const elements: [number, string][] = [];

  if (type === 'tableur') {
    const feuilles = xml(/^xl\/worksheets\/sheet\d+\.xml$/);
    elements.push(
      [compter(/^xl\/vbaProject\.bin$/), 'des macros'],
      [compter(/^xl\/pivotTables\/.*\.xml$/), 'tableau croisé dynamique|tableaux croisés dynamiques'],
      [compter(/^xl\/externalLinks\/.*\.xml$/), 'liaison vers un autre fichier|liaisons vers d’autres fichiers'],
      [occurrences(feuilles, /<conditionalFormatting\b/g), 'mise en forme conditionnelle|mises en forme conditionnelles'],
      [occurrences(feuilles, /<dataValidation\b/g), 'liste déroulante ou règle de validation|listes déroulantes ou règles de validation'],
      [compter(/^xl\/tables\/.*\.xml$/), 'tableau Excel mis en forme|tableaux Excel mis en forme'],
      [compter(/^xl\/(comments\d*\.xml|comments\/.*\.xml|threadedComments\/.*\.xml)$/), 'groupe de commentaires|groupes de commentaires'],
      [compter(/^xl\/media\//), 'image|images'],
      [occurrences(feuilles, /<x14:sparklineGroup\b/g), 'groupe de mini-graphiques|groupes de mini-graphiques'],
    );
  } else {
    const corps = xml(/^word\/(document|header\d*|footer\d*)\.xml$/);
    elements.push(
      [compter(/^word\/vbaProject\.bin$/), 'des macros'],
      [occurrences(corps, /<w:txbxContent\b/g), 'zone de texte|zones de texte'],
      [occurrences(corps, /<m:oMath\b/g), 'équation|équations'],
      [compter(/^word\/charts\/chart\d+\.xml$/), 'graphique|graphiques'],
      [compter(/^word\/diagrams\/data\d+\.xml$/), 'schéma SmartArt|schémas SmartArt'],
      [compter(/^word\/embeddings\//), 'objet intégré (feuille Excel, PDF…)|objets intégrés (feuilles Excel, PDF…)'],
    );
  }
  return elements.filter(([n]) => n > 0).map(([n, libelle]) => {
    if (libelle.startsWith('des ')) return libelle;
    const [un, plusieurs] = libelle.split('|');
    return pluriel(n, un, plusieurs);
  });
}

/** Phrase affichée à l'ouverture d'un fichier reçu. */
export function messageAvertissement(elements: string[], type: TypeDocument): string {
  const liste = elements.join(', ');
  return type === 'tableur'
    ? `Ce fichier contient ${liste}. Essentiel les garde à l’enregistrement, mais ne sait pas les modifier.`
    : `Ce document contient ${liste}. Essentiel ne sait pas les modifier et pourrait les abîmer : pour ne rien perdre, enregistre plutôt une copie.`;
}
