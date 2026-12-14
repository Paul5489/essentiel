// Interface du prototype Tableur : ouvrir, voir les calculs en français, saisir, enregistrer, rien ne sort.
import { test, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

let externes: string[] = [];
test.beforeEach(async ({ page }) => {
  externes = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('http://localhost:5191/')) return route.continue();
    externes.push(url);
    return route.abort();
  });
});
test.afterEach(() => expect(externes, 'requêtes vers internet').toEqual([]));

const cellule = (page: Page, a: string) => page.locator(`td[data-cellule="${a}"]`);
const espaces = (s: string) => s.replace(/[  ]/g, ' ');

async function ouvrirBudget(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Essai budget' }).click();
  await page.waitForFunction(() => window.__essai?.pret);
}

async function taper(page: Page, a: string, texte: string) {
  await cellule(page, a).click();
  const barre = page.getByLabel('Barre de formule');
  await barre.fill(texte);
  await barre.press('Enter');
}

test('ouvre le budget : calculs et formats à la française, formules en français', async ({ page }, info) => {
  await ouvrirBudget(page);
  expect(espaces(await cellule(page, 'E10').innerText())).toBe('220,18 €');
  expect(espaces(await cellule(page, 'E18').innerText())).toBe('39 %');
  expect(await cellule(page, 'E22').innerText()).toBe('01/12/2026');
  expect(await cellule(page, 'E17').innerText()).toBe('oui');
  await cellule(page, 'E19').click();
  await expect(page.getByLabel('Barre de formule')).toHaveValue('=RECHERCHEV("Graines";A4:E8;4;FAUX)');
  await expect(page.getByRole('img', { name: 'Graphique de la feuille' })).toBeVisible();
  console.log(`[${info.project.name}] ${await page.locator('.etat').innerText()}`);
  await page.screenshot({ path: `test-results/tableur-${info.project.name}.png` });
});

test('saisir en français puis enregistrer : le fichier contient les formules au format Excel', async ({ page }, info) => {
  await ouvrirBudget(page);
  await taper(page, 'C4', '20');
  expect(espaces(await cellule(page, 'E10').innerText())).toBe('240,18 €');
  await taper(page, 'G4', '=SOMME(C4:C8;0,5)');
  expect(await cellule(page, 'G4').innerText()).toBe('81,5');
  await taper(page, 'G5', '=1/0');
  expect(await cellule(page, 'G5').innerText()).toBe('#DIV/0!');
  const [telechargement] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enregistrer' }).click()]);
  const chemin = `test-results/interface-${info.project.name}.xlsx`;
  await telechargement.saveAs(chemin);
  const d = JSON.parse(execFileSync('.venv/bin/python', ['scripts/inspecter-xlsx.py', chemin], { encoding: 'utf8' }));
  expect(d.feuilles.Budget.cellules.G4).toMatchObject({ valeur: '=SUM(C4:C8,0.5)', cache: '81.5' });
  expect(d.feuilles.Budget.cellules.C4.valeur).toBe('20');
  expect(d.feuilles.Budget.graphiques).toEqual(['BarChart']);
});

test('fichier reçu : l’appli prévient de ce qu’elle conserve sans pouvoir le modifier', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Essai reçu' }).click();
  await page.waitForFunction(() => window.__essai?.pret);
  await expect(page.getByRole('alert')).toContainText('mise(s) en forme conditionnelle(s)');
  await expect(page.getByRole('alert')).toContainText('conservés');
  expect(await cellule(page, 'F2').innerText()).toBe('645');
});
