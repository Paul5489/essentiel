import { expect, test } from 'vitest';
import { afficher } from '../src/tableur/affichage';

// Intl met une espace insécable (fine ou normale) : on la remplace pour comparer.
const a = (...args: Parameters<typeof afficher>) => afficher(...args).replace(/[  ]/g, ' ');

test.each([
  [2.5, '#,##0.00\\ "€"', '2,50 €'],
  [1234.5, '#,##0.00\\ "€"', '1 234,50 €'],
  [0.386956, '0%', '39 %'],
  [0.12345, '0.0%', '12,3 %'],
  [46357, 'dd/mm/yyyy', '01/12/2026'],
  [46357.5, 'dd/mm/yyyy hh:mm', '01/12/2026 12:00'],
  [1234.567, '#,##0.00', '1 234,57'],
  [1234.567, '0.00', '1234,57'],
  [13.5, 'General', '13,5'],
  [1 / 3, 'General', '0,3333333333'],
  [2026, 'General', '2026'],
] as [number, string, string][])('%s au format %s → %s', (v, format, attendu) => {
  expect(a(v, format)).toBe(attendu);
});

test('textes, booléens, vides et erreurs', () => {
  expect(a('Graines')).toBe('Graines');
  expect(a(true)).toBe('VRAI');
  expect(a(false)).toBe('FAUX');
  expect(a(null)).toBe('');
  expect(a('#DIV/0!')).toBe('#DIV/0!');
});
