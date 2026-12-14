// Traduction des formules entre le français (ce que tape l'utilisateur, ce que calcule HyperFormula)
// et le format enregistré dans les .xlsx (noms anglais, « , » entre arguments, « . » décimal).
// Les formules peuvent commencer ou non par « = » : il est conservé tel quel.
import frFR from 'hyperformula/es/i18n/languages/frFR.js';

// Corrections du dictionnaire d'HyperFormula 3.5 : ses noms français diffèrent parfois de ceux d'Excel.
// HyperFormula apprend ce dictionnaire corrigé (`langueFrancaise`), pour comprendre les noms tapés comme dans Excel.
const CORRECTIONS: Record<string, string> = {
  SWITCH: 'SI.MULTIPLE', // traduction vide dans HyperFormula 3.5
  FILTER: 'FILTRE',
  MAXIFS: 'MAX.SI.ENS',
  MINIFS: 'MIN.SI.ENS',
};
// Fonctions d'Excel absentes d'HyperFormula 3.5 : traduites pour l'enregistrement, mais non calculées (#NOM?).
const ABSENTES: Record<string, string> = {
  CONCAT: 'CONCAT', AVERAGEIFS: 'MOYENNE.SI.ENS', RANK: 'RANG', INDIRECT: 'INDIRECT', LET: 'LET', LAMBDA: 'LAMBDA',
  SORTBY: 'TRIERPAR', XMATCH: 'EQUIVX',
};

export const langueFrancaise = { ...frFR, functions: { ...(frFR.functions as Record<string, string>), ...CORRECTIONS } };

const EN_VERS_FR = new Map<string, string>();
const FR_VERS_EN = new Map<string, string>();
for (const [en, fr] of Object.entries({ ...langueFrancaise.functions, ...ABSENTES })) {
  if (!fr) continue;
  EN_VERS_FR.set(en, fr);
  if (!FR_VERS_EN.has(fr)) FR_VERS_EN.set(fr, en);
}
for (const [en, fr] of Object.entries({ ...CORRECTIONS, ...ABSENTES })) FR_VERS_EN.set(fr, en);

// Fonctions apparues après Excel 2007 : Excel les enregistre avec le préfixe « _xlfn. ».
const PREFIXE_XLFN = new Set([
  'IFNA', 'IFS', 'SWITCH', 'MAXIFS', 'MINIFS', 'CONCAT', 'TEXTJOIN', 'XLOOKUP', 'XMATCH', 'UNIQUE', 'SEQUENCE',
  'RANDARRAY', 'SORTBY', 'LET', 'LAMBDA', 'DAYS', 'ISOWEEKNUM', 'CEILING.MATH', 'FLOOR.MATH', 'STDEV.S', 'STDEV.P',
  'VAR.S', 'VAR.P', 'RANK.EQ', 'RANK.AVG', 'PERCENTILE.INC', 'PERCENTILE.EXC', 'QUARTILE.INC', 'QUARTILE.EXC',
  'MODE.SNGL', 'NORM.DIST', 'NORM.INV', 'NORM.S.DIST', 'NORM.S.INV', 'FORECAST.LINEAR', 'CHOOSECOLS', 'CHOOSEROWS',
  'TAKE', 'DROP', 'VSTACK', 'HSTACK', 'TEXTBEFORE', 'TEXTAFTER', 'TEXTSPLIT', 'XOR', 'NUMBERVALUE', 'UNICHAR',
  'UNICODE', 'FORMULATEXT', 'ISFORMULA', 'SHEET', 'SHEETS', 'ARABIC', 'BASE', 'DECIMAL', 'PDURATION', 'RRI',
  'COMBINA', 'PERMUTATIONA', 'GAMMA', 'GAUSS', 'PHI', 'COT', 'COTH', 'CSC', 'CSCH', 'SEC', 'SECH', 'ACOT', 'ACOTH',
  'BITAND', 'BITOR', 'BITXOR', 'BITLSHIFT', 'BITRSHIFT', 'T.DIST', 'T.INV', 'CHISQ.DIST', 'CHISQ.INV',
]);
const PREFIXE_XLWS = new Set(['FILTER', 'SORT']); // « _xlfn._xlws.FILTER »

const ERREURS_EN_VERS_FR: Record<string, string> = {
  '#NULL!': '#NUL!', '#DIV/0!': '#DIV/0!', '#VALUE!': '#VALEUR!', '#REF!': '#REF!', '#NAME?': '#NOM?',
  '#NUM!': '#NOMBRE!', '#N/A': '#N/A', '#SPILL!': '#PROPAGATION!', '#CALC!': '#CALC!',
};
const ERREURS_FR_VERS_EN = Object.fromEntries(Object.entries(ERREURS_EN_VERS_FR).map(([en, fr]) => [fr, en]));
const ERREUR = /^#(?:NULL!|NUL!|DIV\/0!|VALUE!|VALEUR!|REF!|NAME\?|NOM\?|NUM!|NOMBRE!|N\/A|SPILL!|PROPAGATION!|CALC!)/i;

type Langue = 'fr' | 'en';
type Jeton =
  | { type: 'texte' | 'feuille' | 'crochet' | 'accolade' | 'erreur' | 'nombre' | 'separateur' | 'autre'; v: string }
  | { type: 'nom'; v: string; fonction: boolean };

const NOMBRE = { en: /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/, fr: /^(?:\d+(?:,\d*)?|,\d+)(?:[eE][+-]?\d+)?/ };
const NOM = /^[\p{L}_\\$][\p{L}\p{N}_.$]*/u;

function fermant(s: string, debut: number, ouvrant: string, ferme: string): number {
  let profondeur = 0;
  for (let i = debut; i < s.length; i++) {
    if (s[i] === '"') { i = finDeTexte(s, i, '"') - 1; continue; }
    if (s[i] === ouvrant) profondeur++;
    else if (s[i] === ferme && --profondeur === 0) return i + 1;
  }
  return s.length;
}
function finDeTexte(s: string, debut: number, guillemet: string): number {
  let i = debut + 1;
  while (i < s.length) {
    if (s[i] === guillemet) {
      if (s[i + 1] === guillemet) { i += 2; continue; }
      return i + 1;
    }
    i++;
  }
  return s.length;
}

function decouper(formule: string, langue: Langue): Jeton[] {
  const jetons: Jeton[] = [];
  let i = 0;
  const sep = langue === 'fr' ? ';' : ',';
  while (i < formule.length) {
    const reste = formule.slice(i);
    const c = formule[i];
    let fin: number;
    if (c === '"') { fin = finDeTexte(formule, i, '"'); jetons.push({ type: 'texte', v: formule.slice(i, fin) }); }
    else if (c === "'") { fin = finDeTexte(formule, i, "'"); jetons.push({ type: 'feuille', v: formule.slice(i, fin) }); }
    else if (c === '[') { fin = fermant(formule, i, '[', ']'); jetons.push({ type: 'crochet', v: formule.slice(i, fin) }); }
    else if (c === '{') { fin = fermant(formule, i, '{', '}'); jetons.push({ type: 'accolade', v: formule.slice(i, fin) }); }
    else if (c === '#' && ERREUR.test(reste)) { const m = reste.match(ERREUR)![0]; fin = i + m.length; jetons.push({ type: 'erreur', v: m }); }
    else if (NOMBRE[langue].test(reste) && !/[\p{L}\p{N}_.$]/u.test(formule[i - 1] ?? '')) {
      const m = reste.match(NOMBRE[langue])![0]; fin = i + m.length; jetons.push({ type: 'nombre', v: m });
    }
    else if (NOM.test(reste)) {
      const m = reste.match(NOM)![0];
      fin = i + m.length;
      const suite = formule.slice(fin).trimStart();
      jetons.push({ type: 'nom', v: m, fonction: suite.startsWith('(') });
    }
    else if (c === sep) { fin = i + 1; jetons.push({ type: 'separateur', v: c }); }
    else { fin = i + 1; jetons.push({ type: 'autre', v: c }); }
    i = fin;
  }
  return jetons;
}

const BOOLEENS_FR: Record<string, string> = { VRAI: 'TRUE', FAUX: 'FALSE' };
const BOOLEENS_EN: Record<string, string> = { TRUE: 'VRAI', FALSE: 'FAUX' };
function estBooleen(j: Jeton[], k: number, table: Record<string, string>): boolean {
  const jeton = j[k];
  return jeton.type === 'nom' && !jeton.fonction && jeton.v.toUpperCase() in table
    && !(j[k + 1]?.type === 'autre' && (j[k + 1].v === '!' || j[k + 1].v === ':'));
}

/** Français → format Excel (pour l'enregistrement dans le .xlsx). */
export function versExcel(formule: string): string {
  const j = decouper(formule, 'fr');
  return j.map((jeton, k) => {
    switch (jeton.type) {
      case 'separateur': return ',';
      case 'nombre': return jeton.v.replace(',', '.');
      case 'erreur': return ERREURS_FR_VERS_EN[jeton.v.toUpperCase()] ?? jeton.v;
      case 'nom': {
        const haut = jeton.v.toUpperCase();
        if (jeton.fonction) {
          const en = FR_VERS_EN.get(haut) ?? haut;
          return (PREFIXE_XLWS.has(en) ? '_xlfn._xlws.' : PREFIXE_XLFN.has(en) ? '_xlfn.' : '') + en;
        }
        return estBooleen(j, k, BOOLEENS_FR) ? BOOLEENS_FR[haut] : jeton.v;
      }
      default: return jeton.v;
    }
  }).join('');
}

/**
 * Format Excel → français. Avec `pourMoteur`, VRAI et FAUX seuls deviennent VRAI() et FAUX(),
 * car HyperFormula 3.5 ne les reconnaît qu'avec des parenthèses.
 */
export function versFrancais(formule: string, { pourMoteur = false } = {}): string {
  const j = decouper(formule, 'en');
  return j.map((jeton, k) => {
    switch (jeton.type) {
      case 'separateur': return ';';
      case 'nombre': return jeton.v.replace('.', ',');
      case 'erreur': return ERREURS_EN_VERS_FR[jeton.v.toUpperCase()] ?? jeton.v;
      case 'nom': {
        const haut = jeton.v.toUpperCase();
        if (jeton.fonction) {
          const en = haut.replace(/^_XLFN\.(?:_XLWS\.)?/, '');
          return EN_VERS_FR.get(en) ?? en;
        }
        if (estBooleen(j, k, BOOLEENS_EN)) return BOOLEENS_EN[haut] + (pourMoteur ? '()' : '');
        return jeton.v;
      }
      default: return jeton.v;
    }
  }).join('');
}

/** Ce que l'utilisateur a tapé (français) → ce que calcule HyperFormula. */
export const pourMoteur = (formuleFr: string) => versFrancais(versExcel(formuleFr), { pourMoteur: true });

/** Nom français d'une fonction Excel (anglais), ou undefined. */
export const nomFrancais = (en: string) => EN_VERS_FR.get(en.toUpperCase());
export const nomAnglais = (fr: string) => FR_VERS_EN.get(fr.toUpperCase());
