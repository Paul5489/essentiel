// Cœur du prototype : un classeur .xlsx lu par documonster, calculé par HyperFormula 3.5 en français,
// modifié cellule par cellule, puis réenregistré en gardant tout le reste du fichier.
import { HyperFormula, type CellValue } from 'hyperformula';
import { Cell, Chart, DefinedNames, Workbook, Worksheet } from 'documonster/excel';
import { fillChartCaches } from 'documonster/chart';
import { langueFrancaise, pourMoteur, versExcel, versFrancais } from './formules';

if (!HyperFormula.getRegisteredLanguagesCodes().includes('frFR')) HyperFormula.registerLanguage('frFR', langueFrancaise);

export const CONFIG = {
  licenseKey: 'gpl-v3',
  language: 'frFR',
  functionArgSeparator: ';',
  decimalSeparator: ',' as const,
  thousandSeparator: ' ' as const,
  dateFormats: ['DD/MM/YYYY', 'DD/MM/YY'],
  timeFormats: ['hh:mm', 'hh:mm:ss'],
  currencySymbol: ['€'],
  localeLang: 'fr-FR',
  // Numéros de jours identiques à Excel, qui compte un 29 février 1900 (qui n'a pas existé).
  leapYear1900: true,
  nullDate: { year: 1899, month: 12, day: 31 },
};

type Feuille = ReturnType<typeof Workbook.getWorksheets>[number];
export type Classeur = { wb: ReturnType<typeof Workbook.create>; hf: HyperFormula; feuilles: string[] };

const JOUR = 86_400_000;
const EPOQUE = Date.UTC(1899, 11, 30);
const versNumeroDeJour = (d: Date) => (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - EPOQUE) / JOUR
  + (d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds()) / 86400;

export function adresse(ligne: number, colonne: number) {
  let lettres = '';
  for (let c = colonne + 1; c > 0; c = Math.floor((c - 1) / 26)) lettres = String.fromCharCode(65 + ((c - 1) % 26)) + lettres;
  return `${lettres}${ligne + 1}`;
}

function contenuPourMoteur(ws: Feuille, a: string): unknown {
  const formule = Cell.getFormula(ws, a);
  if (formule) return pourMoteur(versFrancais('=' + formule));
  const v = Cell.getValue(ws, a);
  if (v instanceof Date) return versNumeroDeJour(v);
  if (typeof v === 'string') return v.startsWith('=') ? `'${v}` : v;
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  if (v && typeof v === 'object' && 'richText' in v) return (v as { richText: { text: string }[] }).richText.map((t) => t.text).join('');
  if (v && typeof v === 'object' && 'error' in v) return versFrancais(String((v as { error: string }).error));
  return null;
}

export async function ouvrir(octets: Uint8Array): Promise<Classeur> {
  const wb = await Workbook.read(octets);
  const feuilles = Workbook.getWorksheets(wb);
  const donnees: Record<string, unknown[][]> = {};
  for (const ws of feuilles) {
    const dim = Worksheet.getDimensions(ws);
    const lignes: unknown[][] = [];
    if (dim) for (let l = 1; l <= dim.bottom; l++) {
      const ligne: unknown[] = [];
      for (let c = 1; c <= dim.right; c++) ligne.push(contenuPourMoteur(ws, adresse(l - 1, c - 1)));
      lignes.push(ligne);
    }
    donnees[Worksheet.getName(ws)] = lignes;
  }
  const hf = HyperFormula.buildFromSheets(donnees as never, CONFIG as never);
  for (const { name, ranges } of DefinedNames.list(Workbook.getDefinedNames(wb))) {
    if (ranges.length === 1) hf.addNamedExpression(name, '=' + versFrancais(ranges[0]));
  }
  return { wb, hf, feuilles: feuilles.map((ws) => Worksheet.getName(ws)) };
}

const idFeuille = (c: Classeur, feuille: string) => c.hf.getSheetId(feuille)!;
const feuilleDoc = (c: Classeur, feuille: string) => Workbook.getWorksheet(c.wb, feuille)!;

/** Valeur calculée (nombre, texte, booléen, ou code d'erreur en français comme « #DIV/0! »). */
export function valeur(c: Classeur, feuille: string, a: string): number | string | boolean | null {
  const v: CellValue = c.hf.getCellValue(c.hf.simpleCellAddressFromString(a, idFeuille(c, feuille))!);
  if (v && typeof v === 'object') return v.value;
  return v as number | string | boolean | null;
}

/** Formule telle qu'affichée à l'utilisateur (français), ou undefined. */
export function formule(c: Classeur, feuille: string, a: string): string | undefined {
  const f = Cell.getFormula(feuilleDoc(c, feuille), a);
  return f ? versFrancais('=' + f) : undefined;
}

/** « 12 % » → « 12% », espaces insécables → espaces (HyperFormula ne comprend que « 12% »). */
export function normaliserSaisie(saisie: string): string {
  const s = saisie.replace(/[\u00a0\u202f]/g, ' ').trim();
  return /^[-+]?[\d ]+(?:,\d+)?\s+%$/.test(s) ? s.replace(/\s+%$/, '%') : s;
}

/** Saisie de l'utilisateur, en français : « 12,5 », « =SOMME(A1:A3) », « 01/12/2026 », « 12 % », « bonjour ». */
export function saisir(c: Classeur, feuille: string, a: string, brut: string) {
  const saisie = normaliserSaisie(brut);
  const ws = feuilleDoc(c, feuille);
  const position = c.hf.simpleCellAddressFromString(a, idFeuille(c, feuille))!;
  if (saisie.startsWith('=')) {
    c.hf.setCellContents(position, [[pourMoteur(saisie)]]);
    Cell.setValue(ws, a, { formula: versExcel(saisie).slice(1) });
    return;
  }
  c.hf.setCellContents(position, [[saisie === '' ? null : saisie]]);
  const lu = c.hf.getCellValue(position);
  const type = c.hf.getCellValueDetailedType(position);
  Cell.setValue(ws, a, saisie === '' ? null : (lu as never));
  if (type === 'NUMBER_DATE' && !Cell.getNumFmt(ws, a)) Cell.setNumFmt(ws, a, 'dd/mm/yyyy');
  if (type === 'NUMBER_PERCENT' && !Cell.getNumFmt(ws, a)) Cell.setNumFmt(ws, a, '0%');
  if (type === 'NUMBER_CURRENCY' && !Cell.getNumFmt(ws, a)) Cell.setNumFmt(ws, a, '#,##0.00 "€"');
}

/** Résultats des formules recopiés dans le fichier (pour l'aperçu de l'iPhone, Numbers, et les graphiques). */
function recopierResultats(c: Classeur) {
  for (const nom of c.feuilles) {
    const ws = feuilleDoc(c, nom);
    const dim = Worksheet.getDimensions(ws);
    if (!dim) continue;
    for (let l = 0; l < dim.bottom; l++) for (let col = 0; col < dim.right; col++) {
      const a = adresse(l, col);
      const f = Cell.getFormula(ws, a);
      if (!f) continue;
      const v = valeur(c, nom, a);
      const resultat = typeof v === 'string' && v.startsWith('#') ? { error: versExcel('=' + v).slice(1) } : v;
      Cell.setValue(ws, a, { formula: f, result: resultat as never });
    }
    for (const g of Chart.list(ws)) fillChartCaches(Chart.getModel(g) as never, c.wb as never, ws as never);
  }
}

export async function enregistrer(c: Classeur): Promise<Uint8Array> {
  recopierResultats(c);
  return Workbook.toBuffer(c.wb);
}

export async function dessinGraphique(c: Classeur, feuille: string, n = 0): Promise<string | undefined> {
  recopierResultats(c);
  const g = Chart.list(feuilleDoc(c, feuille))[n];
  return g ? Chart.toSvg(g, { width: 520, height: 320 }) : undefined;
}

export function titreGraphique(c: Classeur, feuille: string, n = 0): string {
  const g = Chart.list(feuilleDoc(c, feuille))[n];
  const t = g ? Chart.getTitle(g) : undefined;
  return typeof t === 'string' ? t : '';
}

export function ajouterGraphique(c: Classeur, feuille: string, type: 'bar' | 'line' | 'pie', titre: string,
  categories: string, valeurs: string, plage: string) {
  const ref = (p: string) => `'${feuille.replace(/'/g, "''")}'!${p.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}`;
  Chart.place(feuilleDoc(c, feuille), plage, { type, ...(type === 'bar' ? { barDir: 'col' } : {}), title: titre,
    series: [{ name: titre, categories: ref(categories), values: ref(valeurs) }] } as never);
}

/**
 * Ce que contient un fichier reçu et qu'Essentiel ne sait pas modifier (lu directement dans le .xlsx,
 * indépendamment de documonster). documonster le conserve à l'enregistrement : on prévient, sans rien perdre.
 */
export async function inventaire(octets: Uint8Array): Promise<string[]> {
  const { unzipSync, strFromU8 } = await import('fflate');
  const parties = unzipSync(octets);
  const noms = Object.keys(parties);
  const compter = (motif: RegExp) => noms.filter((n) => motif.test(n)).length;
  const feuillesXml = noms.filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).map((n) => strFromU8(parties[n]));
  const dansFeuilles = (motif: RegExp) => feuillesXml.reduce((t, x) => t + (x.match(motif)?.length ?? 0), 0);
  const elements: [number, string][] = [
    [compter(/^xl\/vbaProject\.bin$/), 'des macros'],
    [compter(/^xl\/pivotTables\/.*\.xml$/), 'tableau(x) croisé(s) dynamique(s)'],
    [compter(/^xl\/externalLinks\/.*\.xml$/), 'liaison(s) vers d’autres fichiers'],
    [dansFeuilles(/<conditionalFormatting\b/g), 'mise(s) en forme conditionnelle(s)'],
    [dansFeuilles(/<dataValidation\b/g), 'liste(s) déroulante(s) ou règle(s) de validation'],
    [compter(/^xl\/tables\/.*\.xml$/), 'tableau(x) Excel mis en forme'],
    [compter(/^xl\/(comments|threadedComments\/).*\.xml$/), 'fichier(s) de commentaires'],
    [compter(/^xl\/media\//), 'image(s)'],
    [dansFeuilles(/<x14:sparklineGroup\b/g), 'groupe(s) de mini-graphiques'],
  ];
  return elements.filter(([n]) => n > 0).map(([n, libelle]) => n === 1 && libelle.startsWith('des ') ? libelle : `${n} ${libelle}`);
}
