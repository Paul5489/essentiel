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

/** Classeur vide, avec une feuille. */
export async function classeurVide(): Promise<Uint8Array> {
  const wb = Workbook.create();
  Workbook.addWorksheet(wb, 'Feuille 1');
  return Workbook.toBuffer(wb);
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

/** Recopie dans le fichier le contenu de cellules changées par le moteur (annuler, rétablir). */
function synchroniser(c: Classeur, changements: { address?: { sheet: number; row: number; col: number } }[]) {
  for (const ch of changements) {
    if (!ch.address) continue;
    const nom = c.hf.getSheetName(ch.address.sheet);
    if (!nom) continue;
    const ws = feuilleDoc(c, nom);
    const a = adresse(ch.address.row, ch.address.col);
    const contenu = c.hf.getCellSerialized(ch.address);
    if (typeof contenu === 'string' && contenu.startsWith('=')) Cell.setValue(ws, a, { formula: versExcel(contenu).slice(1) });
    else Cell.setValue(ws, a, (contenu === '' ? null : contenu) as never);
  }
}

export function annuler(c: Classeur): boolean {
  if (!c.hf.isThereSomethingToUndo()) return false;
  synchroniser(c, c.hf.undo() as never);
  return true;
}

export function retablir(c: Classeur): boolean {
  if (!c.hf.isThereSomethingToRedo()) return false;
  synchroniser(c, c.hf.redo() as never);
  return true;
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

