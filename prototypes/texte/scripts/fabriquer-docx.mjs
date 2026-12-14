// Fabrique les documents d'essai (faux contenu, aucune donnée personnelle).
// Sortie : tests/fixtures/ (à la racine du projet) + public/essais/ (pour les ouvrir depuis le prototype).
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AlignmentType, BorderStyle, CommentRangeEnd, CommentRangeStart, CommentReference, DeletedTextRun,
  Document, Footer, Header, HeadingLevel, ImageRun, InsertedTextRun, LevelFormat, Packer, PageBreak,
  PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
} from 'docx';

const ici = dirname(fileURLToPath(import.meta.url));
const sorties = [join(ici, '../../../tests/fixtures'), join(ici, '../public/essais')];

// --- Petite image PNG fabriquée à la main (dégradé bleu-vert avec un cadre) ---
function png(largeur, hauteur) {
  const lignes = [];
  for (let y = 0; y < hauteur; y++) {
    const ligne = Buffer.alloc(1 + largeur * 3);
    for (let x = 0; x < largeur; x++) {
      const bord = x < 4 || y < 4 || x >= largeur - 4 || y >= hauteur - 4;
      ligne[1 + x * 3] = bord ? 30 : Math.round(40 + (x / largeur) * 60);
      ligne[2 + x * 3] = bord ? 30 : Math.round(120 + (y / hauteur) * 100);
      ligne[3 + x * 3] = bord ? 30 : 200;
    }
    lignes.push(ligne);
  }
  const bloc = (type, donnees) => {
    const t = Buffer.from(type, 'ascii');
    const l = Buffer.alloc(4); l.writeUInt32BE(donnees.length);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc32(Buffer.concat([t, donnees])) >>> 0);
    return Buffer.concat([l, t, donnees, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largeur, 0); ihdr.writeUInt32BE(hauteur, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8 bits, RVB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc('IHDR', ihdr), bloc('IDAT', deflateSync(Buffer.concat(lignes))), bloc('IEND', Buffer.alloc(0)),
  ]);
}

// --- Faux texte (inventé) ---
const PHRASES = [
  'Le comité des jardins partagés se réunit chaque premier mardi du mois dans la salle des fêtes.',
  'Les parcelles sont attribuées pour une saison, du printemps jusqu’aux premières gelées.',
  'Chaque membre apporte ses propres outils, mais la brouette et l’arrosoir collectifs restent disponibles.',
  'Les récoltes en surplus sont déposées sur l’étagère de l’entrée, où chacun peut se servir librement.',
  'Un panneau d’affichage indique les tâches de la semaine : désherbage, paillage, arrosage des semis.',
  'En cas de sécheresse, l’arrosage est limité au début de matinée et à la fin de journée.',
];
const paragraphe = (n) => new Paragraph({
  spacing: { after: 160 },
  children: [new TextRun(Array.from({ length: 4 }, (_, i) => PHRASES[(n + i) % PHRASES.length]).join(' '))],
});

const A4 = { size: { width: 11906, height: 16838 }, margin: { top: 1418, bottom: 1418, left: 1418, right: 1418, header: 709, footer: 709 } };
const styles = { default: { document: { run: { font: 'Calibri', size: 22 } } } };
const numerotation = {
  config: [{
    reference: 'numeros',
    levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START,
      style: { paragraph: { indent: { left: 720, hanging: 360 } } } }],
  }],
};
const entete = new Header({ children: [new Paragraph({
  alignment: AlignmentType.RIGHT,
  children: [new TextRun({ text: 'Association des jardins partagés – Compte rendu', italics: true, color: '555555' })],
})] });
const pied = new Footer({ children: [new Paragraph({
  alignment: AlignmentType.CENTER,
  children: [new TextRun({ children: ['Page ', PageNumber.CURRENT, ' sur ', PageNumber.TOTAL_PAGES] })],
})] });

const bordure = { style: BorderStyle.SINGLE, size: 4, color: '888888' };
const bordures = { top: bordure, bottom: bordure, left: bordure, right: bordure };
const cellule = (texte, fond) => new TableCell({
  borders: bordures,
  width: { size: 3000, type: WidthType.DXA },
  ...(fond ? { shading: { type: ShadingType.CLEAR, fill: fond, color: 'auto' } } : {}),
  children: [new Paragraph({ children: [new TextRun({ text: texte, bold: Boolean(fond) })] })],
});
const tableau = new Table({
  width: { size: 9000, type: WidthType.DXA },
  columnWidths: [3000, 3000, 3000],
  rows: [
    new TableRow({ tableHeader: true, children: ['Parcelle', 'Responsable', 'Surface (m²)'].map((t) => cellule(t, 'D9E8D0')) }),
    ...[['A1', 'Équipe du lundi', '12,5'], ['A2', 'Équipe du jeudi', '8'], ['B1', 'École voisine', '20']]
      .map((l) => new TableRow({ children: l.map((t) => cellule(t)) })),
  ],
});

// 1) Document complet : en-tête, pied de page numéroté, titres, listes, tableau, image, 3 pages
const complet = new Document({
  creator: 'Essentiel (document d’essai)',
  title: 'Document d’essai complet',
  styles,
  numbering: numerotation,
  sections: [{
    properties: { page: A4 },
    headers: { default: entete },
    footers: { default: pied },
    children: [
      new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun('Compte rendu de la réunion d’automne')] }),
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('1. Ordre du jour')] }),
      ...['Bilan de la saison', 'Nouvelles parcelles', 'Questions diverses'].map((t) =>
        new Paragraph({ numbering: { reference: 'numeros', level: 0 }, children: [new TextRun(t)] })),
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('2. Bilan de la saison')] }),
      new Paragraph({ children: [
        new TextRun('Mise en forme : '), new TextRun({ text: 'gras', bold: true }), new TextRun(', '),
        new TextRun({ text: 'italique', italics: true }), new TextRun(', '),
        new TextRun({ text: 'souligné', underline: {} }), new TextRun(', '),
        new TextRun({ text: 'en rouge', color: 'C00000' }), new TextRun(', '),
        new TextRun({ text: 'surligné', highlight: 'yellow' }), new TextRun('.'),
      ] }),
      new Paragraph({ children: [new TextRun('Ce paragrafe contient des fotes d’ortografe volontaires pour tesster le correcteur.')] }),
      ...[0, 1, 2, 3].map(paragraphe),
      new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun('Répartition des parcelles')] }),
      tableau,
      new Paragraph({ text: '' }),
      ...['Semis de printemps', 'Entretien des allées', 'Fête des récoltes'].map((t) =>
        new Paragraph({ bullet: { level: 0 }, children: [new TextRun(t)] })),
      new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun('Plan du jardin')] }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [
        new ImageRun({ type: 'png', data: png(320, 180), transformation: { width: 320, height: 180 },
          altText: { title: 'Plan', description: 'Image d’essai', name: 'plan' } }),
      ] }),
      ...[4, 5, 0, 1].map(paragraphe),
      new Paragraph({ children: [new PageBreak()] }),
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('3. Questions diverses')] }),
      ...[2, 3, 4, 5, 0, 1].map(paragraphe),
      new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'Fin du compte rendu.', italics: true })] }),
    ],
  }],
});

// 2) Document « reçu » avec commentaire et modifications suivies
const quand = new Date('2026-12-01T10:00:00Z');
const revisions = new Document({
  creator: 'Essentiel (document d’essai)',
  title: 'Document d’essai avec révisions',
  styles,
  comments: { children: [{ id: 0, author: 'Relecteur fictif', initials: 'RF', date: quand,
    children: [new Paragraph({ children: [new TextRun('Peut-on préciser la date ?')] })] }] },
  sections: [{
    properties: { page: A4 },
    headers: { default: entete },
    footers: { default: pied },
    children: [
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Document relu par un collègue')] }),
      new Paragraph({ children: [
        new TextRun('La prochaine réunion aura lieu '),
        new CommentRangeStart(0), new TextRun('au début du mois prochain'), new CommentRangeEnd(0),
        new TextRun({ children: [new CommentReference(0)] }),
        new TextRun('.'),
      ] }),
      new Paragraph({ children: [
        new TextRun('Le budget des semences est '),
        new DeletedTextRun({ text: 'maintenu', id: 1, author: 'Relecteur fictif', date: quand.toISOString() }),
        new InsertedTextRun({ text: 'augmenté de 10 %', id: 2, author: 'Relecteur fictif', date: quand.toISOString() }),
        new TextRun(' pour l’année prochaine.'),
      ] }),
      paragraphe(1),
    ],
  }],
});

for (const [nom, doc] of [['essai-complet.docx', complet], ['essai-revisions.docx', revisions]]) {
  const octets = await Packer.toBuffer(doc);
  for (const dossier of sorties) {
    mkdirSync(dossier, { recursive: true });
    writeFileSync(join(dossier, nom), octets);
  }
  console.log(`${nom} : ${(octets.length / 1024).toFixed(1)} Ko`);
}
