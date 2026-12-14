import { describe, expect, test } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { HyperFormula } from 'hyperformula';
import { ajouterGraphique, CONFIG, dessinGraphique, enregistrer, formule, inventaire, ouvrir, saisir, valeur } from '../src/classeur';

const FIXTURES = '../../tests/fixtures';
const lire = (nom: string) => new Uint8Array(readFileSync(`${FIXTURES}/${nom}`));
mkdirSync('test-results', { recursive: true });
type Description = { feuilles: Record<string, { cellules: Record<string, Record<string, unknown>>; [k: string]: unknown }>; noms: string[] };
function inspecter(octets: Uint8Array, nom: string): Description {
  const chemin = `test-results/${nom}`;
  writeFileSync(chemin, octets);
  return JSON.parse(execFileSync('.venv/bin/python', ['scripts/inspecter-xlsx.py', chemin], { encoding: 'utf8' }));
}

// Résultats calculés à la main pour tests/fixtures/essai-tableur.xlsx
const ATTENDUS: [string, number | string][] = [
  ['E4', 30], ['E5', 55.2], ['E6', 29.98], ['E7', 20], ['E8', 85], ['E10', 220.18], ['E11', 44.04], ['E12', 85],
  ['E13', 20], ['E14', 5], ['E15', 85.2], ['E16', 2], ['E17', 'oui'], ['E18', 85.2 / 220.18], ['E19', 2.5],
  ['E20', 'impossible'], ['E21', 22.02], ['E22', 46357], ['E23', 2026], ['E24', 'GRA'], ['E25', 'Graines et Terreau'],
  ['E26', 13.5], ['E27', 'a;b, c!'],
];

describe('ouvrir et calculer', () => {
  test('toutes les formules du budget sont calculées comme dans Excel', async () => {
    const c = await ouvrir(lire('essai-tableur.xlsx'));
    expect(c.feuilles).toEqual(['Budget', 'Tarifs']);
    for (const [a, attendu] of ATTENDUS) {
      const v = valeur(c, 'Budget', a);
      if (typeof attendu === 'number') expect(v, a).toBeCloseTo(attendu, 9);
      else expect(v, a).toBe(attendu);
    }
  });

  test('les formules s’affichent en français', async () => {
    const c = await ouvrir(lire('essai-tableur.xlsx'));
    expect(formule(c, 'Budget', 'E10')).toBe('=SOMME(E4:E8)');
    expect(formule(c, 'Budget', 'E19')).toBe('=RECHERCHEV("Graines";A4:E8;4;FAUX)');
    expect(formule(c, 'Budget', 'E21')).toBe('=ARRONDI(Tarifs!B2*E10;2)');
    expect(formule(c, 'Budget', 'E26')).toBe('=1,5+C4');
  });

  test('un nom défini (TotalRecettes) est compris', async () => {
    const c = await ouvrir(lire('essai-recu.xlsx'));
    expect(valeur(c, 'Suivi', 'F2')).toBe(645);
  });
});

describe('saisir en français', () => {
  test('nombres, formules, dates, pourcentages, erreurs', async () => {
    const c = await ouvrir(lire('essai-tableur.xlsx'));
    saisir(c, 'Budget', 'C4', '20');
    expect(valeur(c, 'Budget', 'E4')).toBe(50);
    expect(valeur(c, 'Budget', 'E10')).toBeCloseTo(240.18, 9);
    saisir(c, 'Budget', 'G1', '1,5');
    expect(valeur(c, 'Budget', 'G1')).toBe(1.5);
    saisir(c, 'Budget', 'G8', '1 234,5');
    expect(valeur(c, 'Budget', 'G8')).toBe(1234.5);
    saisir(c, 'Budget', 'G9', '12 %');
    expect(valeur(c, 'Budget', 'G9')).toBeCloseTo(0.12, 12);
    saisir(c, 'Budget', 'G2', '01/12/2026');
    expect(valeur(c, 'Budget', 'G2')).toBe(46357);
    saisir(c, 'Budget', 'G3', '12\u00a0%');
    expect(valeur(c, 'Budget', 'G3')).toBeCloseTo(0.12, 12);
    saisir(c, 'Budget', 'G4', '=somme(C4:C8;0,5)');
    expect(valeur(c, 'Budget', 'G4')).toBe(81.5);
    saisir(c, 'Budget', 'G5', '=RECHERCHEV("Terreau";A4:E8;4;FAUX)');
    expect(valeur(c, 'Budget', 'G5')).toBe(6.9);
    saisir(c, 'Budget', 'G6', '=1/0');
    expect(valeur(c, 'Budget', 'G6')).toBe('#DIV/0!');
    saisir(c, 'Budget', 'G7', '=MOYENNE.SI.ENS(E4:E8;B4:B8;"Jardin")');
    expect(valeur(c, 'Budget', 'G7'), 'fonction absente d’HyperFormula 3.5').toBe('#NOM?');
  });
});

describe('enregistrer', () => {
  test('modifier puis enregistrer : formules au format Excel, résultats, et rien d’autre ne change', async () => {
    const origine = inspecter(lire('essai-tableur.xlsx'), 'origine.xlsx');
    const c = await ouvrir(lire('essai-tableur.xlsx'));
    saisir(c, 'Budget', 'C4', '20');
    saisir(c, 'Budget', 'G4', '=SOMME(C4:C8;0,5)');
    saisir(c, 'Budget', 'G5', '=RECHERCHEV("Terreau";A4:E8;4;FAUX)');
    const apres = inspecter(await enregistrer(c), 'modifie.xlsx');
    const b = apres.feuilles.Budget;
    expect(b.cellules.E4).toMatchObject({ valeur: '=C4*D4', cache: '50' });
    expect(b.cellules.G4).toMatchObject({ valeur: '=SUM(C4:C8,0.5)', cache: '81.5' });
    expect(b.cellules.G5).toMatchObject({ valeur: '=VLOOKUP("Terreau",A4:E8,4,FALSE)', cache: '6.9' });
    expect(b.cellules.E17.cache).toBe('oui');
    for (const [a, avant] of Object.entries(origine.feuilles.Budget.cellules)) {
      if (a === 'C4') continue;
      const { cache: _1, ...reste } = avant;
      const { cache: _2, ...resteApres } = b.cellules[a];
      expect(resteApres, a).toEqual(reste);
    }
    for (const k of ['fusions', 'largeurs', 'fige', 'graphiques']) expect(b[k], k).toEqual(origine.feuilles.Budget[k]);
    expect(apres.feuilles.Tarifs.cellules).toEqual(origine.feuilles.Tarifs.cellules);

    const rouvert = await ouvrir(readFileSync('test-results/modifie.xlsx'));
    expect(valeur(rouvert, 'Budget', 'E10')).toBeCloseTo(240.18, 9);
    expect(valeur(rouvert, 'Budget', 'G4')).toBe(81.5);
  });

  test('fichier reçu : ce qu’Essentiel ne gère pas est conservé', async () => {
    const origine = inspecter(lire('essai-recu.xlsx'), 'recu-origine.xlsx');
    const c = await ouvrir(lire('essai-recu.xlsx'));
    saisir(c, 'Suivi', 'B2', '130');
    const apres = inspecter(await enregistrer(c), 'recu-modifie.xlsx');
    const s = apres.feuilles.Suivi;
    for (const k of ['graphiques', 'mise_en_forme_conditionnelle', 'validations', 'commentaires', 'tableaux', 'liens', 'fusions'])
      expect(s[k], k).toEqual(origine.feuilles.Suivi[k]);
    expect(apres.noms).toEqual(['TotalRecettes']);
    expect(s.cellules.F2.cache).toBe('655');
  });

  test('inventaire des éléments non modifiables d’un fichier reçu', async () => {
    expect(await inventaire(lire('essai-recu.xlsx'))).toEqual([
      '1 mise(s) en forme conditionnelle(s)', '1 liste(s) déroulante(s) ou règle(s) de validation',
      '1 tableau(x) Excel mis en forme', '1 fichier(s) de commentaires']);
    expect(await inventaire(lire('essai-tableur.xlsx'))).toEqual([]);
  });
});

describe('graphiques', () => {
  test('le graphique du fichier est dessiné avec les valeurs calculées', async () => {
    const c = await ouvrir(lire('essai-tableur.xlsx'));
    const svg = (await dessinGraphique(c, 'Budget'))!;
    writeFileSync('test-results/graphique-budget.svg', svg);
    const hauteurs = [...svg.matchAll(/<rect x="[\d.]+" y="[\d.]+" width="46.94" height="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(hauteurs).toHaveLength(5);
    // hauteurs proportionnelles aux totaux 30 ; 55,2 ; 29,98 ; 20 ; 85
    expect(hauteurs[1] / hauteurs[4]).toBeCloseTo(55.2 / 85, 2);
  });

  test('barres, courbes et camembert créés ici sont lus par un autre logiciel', async () => {
    const c = await ouvrir(lire('essai-tableur.xlsx'));
    ajouterGraphique(c, 'Budget', 'bar', 'Dépenses (barres)', 'A4:A8', 'E4:E8', 'G20:N34');
    ajouterGraphique(c, 'Budget', 'line', 'Dépenses (courbe)', 'A4:A8', 'E4:E8', 'G36:N50');
    ajouterGraphique(c, 'Budget', 'pie', 'Dépenses (camembert)', 'A4:A8', 'E4:E8', 'G52:N66');
    const octets = await enregistrer(c);
    writeFileSync('test-results/graphiques-essentiel.xlsx', octets);
    expect(inspecter(octets, 'graphiques.xlsx').feuilles.Budget.graphiques).toEqual(['BarChart', 'BarChart', 'LineChart', 'PieChart']);
    const rouvert = await ouvrir(octets);
    for (const n of [1, 2, 3]) {
      const svg = (await dessinGraphique(rouvert, 'Budget', n))!;
      writeFileSync(`test-results/graphique-cree-${n}.svg`, svg);
      expect(svg).toContain('Graines');
      expect(svg).toContain('Goûter');
    }
  });
});

describe('performances', () => {
  test('10 000 lignes avec formules', () => {
    const lignes = Array.from({ length: 10_000 }, (_, i) => [`Poste ${i + 1}`, i % 7, (i % 13) + 0.5, `=B${i + 1}*C${i + 1}`, `=SI(D${i + 1}>20;"gros";"petit")`, `=SOMME($D$1:D${i + 1})`]);
    let t = performance.now();
    const hf = HyperFormula.buildFromSheets({ Feuille: lignes }, CONFIG as never);
    const construction = performance.now() - t;
    t = performance.now();
    hf.setCellContents({ sheet: 0, row: 0, col: 1 }, [[100]]);
    const recalcul = performance.now() - t;
    console.log(`10 000 lignes × 6 colonnes : construction ${Math.round(construction)} ms, recalcul après une modification ${Math.round(recalcul)} ms`);
    expect(hf.getCellValue({ sheet: 0, row: 9999, col: 5 })).toBeGreaterThan(0);
    expect(construction).toBeLessThan(15_000);
  });
});
