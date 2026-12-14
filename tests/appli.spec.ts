// Tests de l'appli complète (étape 2) dans Chromium, WebKit et en taille iPhone.
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';

// Toute requête vers internet est bloquée et notée : le test échoue si la liste n'est pas vide.
let externes: string[] = [];
test.beforeEach(async ({ page, isMobile }) => {
  externes = [];
  if (isMobile) {
    // Menu Partager simulé. Comme sur un vrai iPhone quand le fichier a mis du temps à être préparé,
    // le premier essai est refusé : l'appli doit alors proposer un bouton « Partager ».
    await page.addInitScript(() => {
      let essais = 0;
      const w = window as unknown as { __partage?: { nom: string; octets: number[] } };
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
      Object.defineProperty(navigator, 'share', { configurable: true, value: async ({ files }: { files: File[] }) => {
        if (essais++ === 0) throw new DOMException('Le toucher est trop ancien', 'NotAllowedError');
        w.__partage = { nom: files[0].name, octets: Array.from(new Uint8Array(await files[0].arrayBuffer())) };
      } });
    });
  }
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('http://localhost:5192/')) return route.continue();
    externes.push(url);
    return route.abort();
  });
  // Sans l'accès direct aux fichiers (Chrome), on passe par le sélecteur classique et le téléchargement,
  // que Playwright sait piloter. L'accès direct est à vérifier à la main sur le Mac.
  await page.addInitScript(() => {
    delete (window as { showOpenFilePicker?: unknown }).showOpenFilePicker;
    delete (window as { showSaveFilePicker?: unknown }).showSaveFilePicker;
  });
});
test.afterEach(() => expect(externes, 'requêtes vers internet').toEqual([]));

const fixture = (nom: string) => `tests/fixtures/${nom}`;
const cellule = (page: Page, a: string) => page.locator(`td[data-cellule="${a}"]`);
const espaces = (s: string) => s.replace(/[  ]/g, ' ');

async function ouvrirFichier(page: Page, chemin: string) {
  const [selecteur] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Ouvrir un fichier/ }).click()]);
  await selecteur.setFiles(chemin);
}

async function taper(page: Page, a: string, texte: string) {
  await cellule(page, a).click();
  const barre = page.getByLabel('Barre de formule');
  await barre.fill(texte);
  await barre.press('Enter');
}

async function attendreSauvegarde(page: Page) {
  await expect(page.locator('.titre-document .etat')).toContainText('Modifications gardées', { timeout: 15_000 });
}

/** Mac : un téléchargement. iPhone : le menu Partager (simulé), après la fenêtre « Fichier prêt ». */
async function telecharger(page: Page, bouton: RegExp) {
  const mobile = await page.evaluate(() => /iPhone/.test(navigator.userAgent));
  if (mobile) {
    await page.getByRole('button', { name: bouton }).first().click();
    await expect(page.getByRole('dialog')).toContainText('est prêt');
    await page.getByRole('dialog').getByRole('button', { name: 'Partager' }).click();
    const partage = await page.waitForFunction(() => (window as unknown as { __partage?: unknown }).__partage);
    const { nom, octets } = (await partage.jsonValue()) as { nom: string; octets: number[] };
    await page.evaluate(() => { delete (window as unknown as { __partage?: unknown }).__partage; });
    return { nom, octets: new Uint8Array(octets) };
  }
  const [t] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: bouton }).first().click()]);
  return { nom: t.suggestedFilename(), octets: new Uint8Array(readFileSync(await t.path())) };
}

test('accueil : trois gros boutons et la liste des documents récents', async ({ page }, info) => {
  await page.goto('/');
  for (const nom of ['Nouveau document', 'Nouveau tableau', 'Ouvrir un fichier']) await expect(page.getByRole('button', { name: nom })).toBeVisible();
  await expect(page.getByText('Aucun document pour l’instant')).toBeVisible();
  await page.screenshot({ path: `test-results/accueil-${info.project.name}.png` });
});

test('nouveau tableau : saisie, sauvegarde automatique, retrouvé dans les récents', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nouveau tableau' }).click();
  await taper(page, 'A1', '2');
  await taper(page, 'A2', '=A1*3');
  await expect(cellule(page, 'A2')).toHaveText('6');
  await attendreSauvegarde(page);
  await page.getByRole('button', { name: /Accueil/ }).click();
  await page.getByRole('button', { name: /Tableau sans titre\.xlsx/ }).click();
  await expect(cellule(page, 'A2')).toHaveText('6');
  await cellule(page, 'A2').click();
  await expect(page.getByLabel('Barre de formule')).toHaveValue('=A1*3');
});

test('nouveau document : le texte tapé est gardé', async ({ page }) => {
  await page.goto('/?vue=pages');
  await page.getByRole('button', { name: 'Nouveau document' }).click();
  await expect(page.locator('.superdoc-page, .ProseMirror').first()).toBeVisible({ timeout: 30_000 });
  await attendreSauvegarde(page);
  await page.locator('.superdoc-page, .zone-texte.lecture .ProseMirror').first().click();
  await page.keyboard.type('Bonjour Essentiel');
  await attendreSauvegarde(page);
  await page.reload();
  await expect(page.getByText('Bonjour Essentiel').first()).toBeVisible({ timeout: 30_000 });
});

test('ouvrir un .docx reçu, l’enregistrer : un vrai fichier Word complet', async ({ page }) => {
  await page.goto('/');
  await ouvrirFichier(page, fixture('essai-complet.docx'));
  await expect(page.getByText('Compte rendu de la réunion d’automne').first()).toBeVisible({ timeout: 30_000 });
  const { nom, octets } = await telecharger(page, /^Enregistrer$/);
  expect(nom).toBe('essai-complet.docx');
  const parties = unzipSync(octets);
  expect(strFromU8(parties['word/document.xml'])).toContain('Fin du compte rendu.');
  expect(Object.keys(parties).some((n) => n.startsWith('word/media/'))).toBe(true);
  await page.getByRole('button', { name: /Historique/ }).click();
  await expect(page.getByText('Fichier d’origine, tel qu’il a été ouvert')).toBeVisible();
  await expect(page.getByText('Enregistré dans un fichier')).toBeVisible();
});

test('fichier reçu avec des éléments non modifiables : bandeau et copie proposée', async ({ page }) => {
  await page.goto('/');
  await ouvrirFichier(page, fixture('essai-recu.xlsx'));
  const bandeau = page.getByRole('alert');
  await expect(bandeau).toContainText('1 mise en forme conditionnelle');
  await expect(bandeau).toContainText('les garde à l’enregistrement');
  const { nom, octets } = await telecharger(page, /Enregistrer une copie/); // même avant la fin de l'ouverture
  expect(nom).toBe('essai-recu (copie).xlsx');
  expect(Object.keys(unzipSync(octets))).toContain('xl/tables/table1.xml');
});

test('historique : revenir à la version d’origine sans perdre la version modifiée', async ({ page }) => {
  await page.goto('/');
  await ouvrirFichier(page, fixture('essai-tableur.xlsx'));
  await expect(cellule(page, 'E10')).toBeVisible();
  expect(espaces(await cellule(page, 'E10').innerText())).toBe('220,18 €');
  await taper(page, 'C4', '20');
  expect(espaces(await cellule(page, 'E10').innerText())).toBe('240,18 €');
  await attendreSauvegarde(page);
  await page.getByRole('button', { name: /Historique/ }).click();
  const origine = page.locator('.liste-versions li', { hasText: 'Fichier d’origine' });
  await origine.getByRole('button', { name: 'Revenir à cette version' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Revenir à cette version' }).click();
  await expect(cellule(page, 'E10')).toHaveText(/^220,18\s€$/);
  await page.getByRole('button', { name: /Historique/ }).click();
  await expect(page.getByText('Avant le retour à une ancienne version')).toBeVisible();
});

test('exporter tout : un .zip avec tous les documents', async ({ page }) => {
  await page.goto('/');
  await ouvrirFichier(page, fixture('essai-tableur.xlsx'));
  await expect(cellule(page, 'E10')).toBeVisible();
  await page.getByRole('button', { name: /Accueil/ }).click();
  await ouvrirFichier(page, fixture('essai-revisions.docx'));
  await expect(page.getByText('Document relu par un collègue').first()).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: /Accueil/ }).click();
  const { nom, octets } = await telecharger(page, /Exporter tout/);
  expect(nom).toMatch(/^Essentiel – sauvegarde du \d\d-\d\d-\d{4}\.zip$/);
  expect(Object.keys(unzipSync(octets)).sort()).toEqual(['essai-revisions.docx', 'essai-tableur.xlsx']);
});

test('« Que veux-tu faire ? » : ⌘K puis « nouveau tableau »', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page.getByText('Aucun document pour l’instant')).toBeVisible();
  if (isMobile) await page.getByRole('button', { name: /Que veux-tu faire/ }).click();
  else await page.keyboard.press('ControlOrMeta+k');
  await page.getByRole('textbox', { name: 'Que veux-tu faire ?' }).fill('nouveau tableau');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Barre de formule')).toBeVisible();
});

test('format ancien (.doc) : message clair pour le convertir', async ({ page }) => {
  await page.goto('/');
  const [selecteur] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Ouvrir un fichier/ }).click()]);
  await selecteur.setFiles({ name: 'Vieille lettre.doc', mimeType: 'application/msword', buffer: Buffer.from('x') });
  await expect(page.getByRole('dialog')).toContainText('ne sait pas ouvrir');
  await expect(page.getByRole('dialog')).toContainText('Pages');
});

test('hors connexion : l’appli s’ouvre sans réseau (Chromium)', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'service worker piloté seulement dans Chromium par Playwright');
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Nouveau tableau' })).toBeVisible();
  await page.getByRole('button', { name: 'Nouveau document' }).click();
  await expect(page.locator('.superdoc-page, .ProseMirror').first()).toBeVisible({ timeout: 30_000 });
  await context.setOffline(false);
});
