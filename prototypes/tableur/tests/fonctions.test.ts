// Inventaire : fonctions courantes d'Excel absentes d'HyperFormula 3.5 (pour le rapport).
import { test, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { HyperFormula } from 'hyperformula';
import '../src/classeur';
import { nomFrancais } from '../src/formules';

const COURANTES = `SUM AVERAGE MIN MAX COUNT COUNTA COUNTBLANK IF IFS IFERROR IFNA AND OR NOT XOR SWITCH ROUND ROUNDUP ROUNDDOWN
INT MOD ABS SQRT POWER PRODUCT SUMPRODUCT SUMIF SUMIFS COUNTIF COUNTIFS AVERAGEIF AVERAGEIFS MAXIFS MINIFS VLOOKUP HLOOKUP
XLOOKUP XMATCH LOOKUP INDEX MATCH CHOOSE OFFSET INDIRECT ROW ROWS COLUMN COLUMNS TRANSPOSE FILTER SORT SORTBY UNIQUE
SEQUENCE TODAY NOW DATE TIME YEAR MONTH DAY HOUR MINUTE SECOND WEEKDAY WEEKNUM ISOWEEKNUM EDATE EOMONTH DATEDIF DAYS
NETWORKDAYS WORKDAY DATEVALUE TIMEVALUE TEXT LEFT RIGHT MID LEN FIND SEARCH SUBSTITUTE REPLACE TRIM UPPER LOWER PROPER
CONCATENATE CONCAT TEXTJOIN VALUE REPT EXACT CHAR CODE CLEAN ISBLANK ISNUMBER ISTEXT ISERROR ISNA ISEVEN ISODD
MEDIAN MODE STDEV STDEV.S STDEV.P VAR LARGE SMALL RANK RANK.EQ PERCENTILE QUARTILE CEILING FLOOR MROUND RAND RANDBETWEEN
PMT FV PV NPV IRR RATE HYPERLINK LET LAMBDA TEXTBEFORE TEXTAFTER TEXTSPLIT`.split(/\s+/).filter(Boolean);

test('fonctions courantes absentes d’HyperFormula 3.5', () => {
  const presentes = new Set(HyperFormula.getRegisteredFunctionNames('enGB'));
  const absentes = COURANTES.filter((f) => !presentes.has(f));
  const lignes = absentes.map((f) => `${f} (${nomFrancais(f) ?? 'nom français à vérifier'})`);
  writeFileSync('test-results/fonctions-absentes.txt', lignes.join('\n'));
  console.log(`${COURANTES.length} fonctions courantes vérifiées, ${absentes.length} absentes :\n` + lignes.join(', '));
  expect(absentes.length).toBeLessThan(COURANTES.length);
});
