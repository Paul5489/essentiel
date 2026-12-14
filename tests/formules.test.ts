import { describe, expect, test } from 'vitest';
import { pourMoteur, versExcel, versFrancais } from '../src/tableur/formules';

// [français tel que tapé, format enregistré dans le .xlsx]
const PAIRES: [string, string][] = [
  ['=SOMME(A1:A10)', '=SUM(A1:A10)'],
  ['=SOMME(1,5;2)', '=SUM(1.5,2)'],
  ['=MOYENNE(A1:A3;10;0,25)', '=AVERAGE(A1:A3,10,0.25)'],
  ['=SI(A1>0;"oui";"non")', '=IF(A1>0,"oui","non")'],
  ['=RECHERCHEV("Graines";A4:E8;4;FAUX)', '=VLOOKUP("Graines",A4:E8,4,FALSE)'],
  ['=NB.SI(B4:B8;"Jardin")', '=COUNTIF(B4:B8,"Jardin")'],
  ['=SOMME.SI(B4:B8;"Jardin";E4:E8)', '=SUMIF(B4:B8,"Jardin",E4:E8)'],
  ['=SIERREUR(1/0;"impossible")', '=IFERROR(1/0,"impossible")'],
  ['=ARRONDI(MOYENNE(E4:E8);2)', '=ROUND(AVERAGE(E4:E8),2)'],
  ['=ARRONDI(Tarifs!B2*E10;2)', '=ROUND(Tarifs!B2*E10,2)'],
  ["=SOMME('Mes ventes; 2026'!A1:A3)", "=SUM('Mes ventes; 2026'!A1:A3)"],
  ["=SOMME('L''été'!A1;1)", "=SUM('L''été'!A1,1)"],
  ['=CONCATENER("a;b, c";"!")', '=CONCATENATE("a;b, c","!")'],
  ['=CONCATENER("il a dit ""bonjour""";",")', '=CONCATENATE("il a dit ""bonjour""",",")'],
  ['=MAJUSCULE(GAUCHE(A4;3))', '=UPPER(LEFT(A4,3))'],
  ['=ANNEE(DATE(2026;12;1))', '=YEAR(DATE(2026,12,1))'],
  ['=SI(ESTERREUR(A1);#N/A;A1)', '=IF(ISERROR(A1),#N/A,A1)'],
  ['=SI(A1=#DIV/0!;0;1)', '=IF(A1=#DIV/0!,0,1)'],
  ['=SI(A1=#VALEUR!;0;1)', '=IF(A1=#VALUE!,0,1)'],
  ['=SI(A1=#NOM?;0;1)', '=IF(A1=#NAME?,0,1)'],
  ['=$A$1*B$2+$C3', '=$A$1*B$2+$C3'],
  ['=A1&" €"', '=A1&" €"'],
  ['=10%*A1', '=10%*A1'],
  ['=1,5E+3', '=1.5E+3'],
  ['=SOMME(A:A)', '=SUM(A:A)'],
  ['=SOMME(1:3)', '=SUM(1:3)'],
  ['=SOMME(TotalRecettes)', '=SUM(TotalRecettes)'],
  ['=SI.CONDITIONS(A1>10;"grand";VRAI;"petit")', '=_xlfn.IFS(A1>10,"grand",TRUE,"petit")'],
  ['=SI.MULTIPLE(A1;1;"un";"autre")', '=_xlfn.SWITCH(A1,1,"un","autre")'],
  ['=RECHERCHEX(2;A1:A3;B1:B3)', '=_xlfn.XLOOKUP(2,A1:A3,B1:B3)'],
  ['=JOINDRE.TEXTE(", ";VRAI;A1:A3)', '=_xlfn.TEXTJOIN(", ",TRUE,A1:A3)'],
  ['=FILTRE(A1:B5;B1:B5>2)', '=_xlfn._xlws.FILTER(A1:B5,B1:B5>2)'],
  ['=NB.SI.ENS(A1:A5;">0";B1:B5;"<10")', '=COUNTIFS(A1:A5,">0",B1:B5,"<10")'],
  ['=SOMME.SI.ENS(C1:C5;A1:A5;">0")', '=SUMIFS(C1:C5,A1:A5,">0")'],
  ['=ARRONDI.SUP(A1;0)+ARRONDI.INF(A2;0)', '=ROUNDUP(A1,0)+ROUNDDOWN(A2,0)'],
  ['=AUJOURDHUI()-A1', '=TODAY()-A1'],
  ['=SI(ET(A1>0;OU(B1<2;NON(C1)));1;0)', '=IF(AND(A1>0,OR(B1<2,NOT(C1))),1,0)'],
  ['=INDEX(A1:C3;EQUIV("x";A1:A3;0);2)', '=INDEX(A1:C3,MATCH("x",A1:A3,0),2)'],
  ['=VRAI', '=TRUE'],
  ['=MAX.SI.ENS(A1:A5;B1:B5;">2")+MIN.SI.ENS(A1:A5;B1:B5;"<9")', '=_xlfn.MAXIFS(A1:A5,B1:B5,">2")+_xlfn.MINIFS(A1:A5,B1:B5,"<9")'],
  ['=SI.NON.DISP(RECHERCHEV(1;A:B;2;FAUX);0)', '=_xlfn.IFNA(VLOOKUP(1,A:B,2,FALSE),0)'],
  ['=Tableau1[Montant]', '=Tableau1[Montant]'],
];

describe('traduction des formules', () => {
  test.each(PAIRES)('%s → %s', (fr, en) => {
    expect(versExcel(fr)).toBe(en);
    expect(versFrancais(en)).toBe(fr);
  });

  test('aller-retour sans changement', () => {
    for (const [fr, en] of PAIRES) {
      expect(versFrancais(versExcel(fr))).toBe(fr);
      expect(versExcel(versFrancais(en))).toBe(en);
    }
  });

  test('minuscules acceptées à la saisie', () => {
    expect(versExcel('=somme(a1:a3;2,5)')).toBe('=SUM(a1:a3,2.5)');
    expect(versExcel('=recherchev("x";A1:B3;2;faux)')).toBe('=VLOOKUP("x",A1:B3,2,FALSE)');
  });

  test('pour le moteur : VRAI et FAUX seuls reçoivent des parenthèses', () => {
    expect(pourMoteur('=RECHERCHEV("x";A1:B3;2;FAUX)')).toBe('=RECHERCHEV("x";A1:B3;2;FAUX())');
    expect(pourMoteur('=SI(A1;VRAI;FAUX())')).toBe('=SI(A1;VRAI();FAUX())');
  });

  test('un nom de feuille ou de plage n’est pas pris pour un booléen ou une fonction', () => {
    expect(versFrancais('=VRAI!A1+FAUX!B2')).toBe('=VRAI!A1+FAUX!B2');
    expect(versExcel('=SOMME(Ventes!A1:A3)')).toBe('=SUM(Ventes!A1:A3)');
  });

  test('les chiffres d’une référence ne sont pas pris pour des nombres', () => {
    expect(versExcel('=A1,5')).toBe('=A1,5'); // « , » après une référence n’est pas une virgule décimale
    expect(versFrancais('=SUM(A10,B2.5)')).toBe('=SOMME(A10;B2.5)');
  });

  test('fonction inconnue : laissée telle quelle', () => {
    expect(versExcel('=TOTO(1;2)')).toBe('=TOTO(1,2)');
    expect(versFrancais('=_xlfn.ANCHORARRAY(A1)')).toBe('=ANCHORARRAY(A1)');
  });
});
