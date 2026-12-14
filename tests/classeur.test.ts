// Calcul, saisie et enregistrement des classeurs (sans outil extérieur : documonster relit le fichier).
import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { annuler, classeurVide, enregistrer, formule, ouvrir, retablir, saisir, valeur } from '../src/tableur/classeur';

const lire = (nom: string) => new Uint8Array(readFileSync(`tests/fixtures/${nom}`));
const ATTENDUS: [string, number | string][] = [
  ['E4', 30], ['E10', 220.18], ['E11', 44.04], ['E15', 85.2], ['E16', 2], ['E17', 'oui'], ['E18', 85.2 / 220.18],
  ['E19', 2.5], ['E20', 'impossible'], ['E21', 22.02], ['E22', 46357], ['E23', 2026], ['E24', 'GRA'],
  ['E25', 'Graines et Terreau'], ['E26', 13.5], ['E27', 'a;b, c!'],
];

describe('classeur', () => {
  test('calcule le budget d’essai comme Excel', async () => {
    const c = await ouvrir(lire('essai-tableur.xlsx'));
    for (const [a, attendu] of ATTENDUS) {
      const v = valeur(c, 'Budget', a);
      if (typeof attendu === 'number') expect(v, a).toBeCloseTo(attendu, 9);
      else expect(v, a).toBe(attendu);
    }
    expect(formule(c, 'Budget', 'E19')).toBe('=RECHERCHEV("Graines";A4:E8;4;FAUX)');
  });

  test('saisir, enregistrer, rouvrir', async () => {
    const c = await ouvrir(lire('essai-tableur.xlsx'));
    saisir(c, 'Budget', 'C4', '20');
    saisir(c, 'Budget', 'G4', '=SOMME(C4:C8;0,5)');
    saisir(c, 'Budget', 'G5', '12 %');
    const r = await ouvrir(await enregistrer(c));
    expect(valeur(r, 'Budget', 'E10')).toBeCloseTo(240.18, 9);
    expect(valeur(r, 'Budget', 'G4')).toBe(81.5);
    expect(formule(r, 'Budget', 'G4')).toBe('=SOMME(C4:C8;0,5)');
    expect(valeur(r, 'Budget', 'G5')).toBeCloseTo(0.12, 12);
  });

  test('classeur vide', async () => {
    const c = await ouvrir(await classeurVide());
    expect(c.feuilles).toEqual(['Feuille 1']);
    saisir(c, 'Feuille 1', 'A1', '2');
    saisir(c, 'Feuille 1', 'A2', '=A1*3');
    expect(valeur(c, 'Feuille 1', 'A2')).toBe(6);
  });

  test('annuler et rétablir, y compris dans le fichier enregistré', async () => {
    const c = await ouvrir(lire('essai-tableur.xlsx'));
    saisir(c, 'Budget', 'C4', '20');
    saisir(c, 'Budget', 'G4', '=SOMME(C4:C8)');
    expect(annuler(c)).toBe(true);
    expect(valeur(c, 'Budget', 'G4')).toBe(null);
    expect(annuler(c)).toBe(true);
    expect(valeur(c, 'Budget', 'E4')).toBe(30);
    expect(retablir(c)).toBe(true);
    const r = await ouvrir(await enregistrer(c));
    expect(valeur(r, 'Budget', 'C4')).toBe(20);
    expect(valeur(r, 'Budget', 'G4')).toBe(null);
    expect(formule(r, 'Budget', 'E19')).toBe('=RECHERCHEV("Graines";A4:E8;4;FAUX)');
  });
});
