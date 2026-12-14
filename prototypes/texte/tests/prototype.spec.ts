// Tests du prototype Texte (étape 1) : ouverture, modification, enregistrement, réouverture,
// révisions conservées, correcteur français, verrou réseau, PDF.
import { test, expect, type Page, type Download } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';

type Docx = Record<string, string>;
function lireDocx(chemin: string): Docx {
  const zip = unzipSync(new Uint8Array(readFileSync(chemin)));
  return Object.fromEntries(Object.entries(zip).map(([nom, octets]) =>
    [nom, /\.(xml|rels)$/.test(nom) ? strFromU8(octets) : `(${octets.length} octets)`]));
}
const parties = (docx: Docx, motif: RegExp) => Object.keys(docx).filter((n) => motif.test(n)).map((n) => docx[n]).join('\n');

// Toute requête vers une autre adresse que l'appli est bloquée ET notée : le test échoue si la liste n'est pas vide.
let externes: string[] = [];
test.beforeEach(async ({ page }) => {
  externes = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('http://localhost:5190/')) return route.continue();
    externes.push(url);
    return route.abort();
  });
});
test.afterEach(() => expect(externes, 'requêtes vers internet').toEqual([]));

async function ouvrirEssai(page: Page, bouton: string) {
  await page.getByRole('button', { name: bouton, exact: true }).click();
  await page.waitForFunction(() => window.__essai?.pret, null, { timeout: 60_000 });
  await expect(page.locator('.superdoc-page').first()).toBeVisible();
}

async function enregistrer(page: Page): Promise<Docx> {
  const [telechargement]: [Download, unknown] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Enregistrer' }).click()]);
  return lireDocx(await telechargement.path());
}

test('ouvre le document complet : pages, en-tête, pied de page numéroté, tableau, image', async ({ page }, info) => {
  await page.goto('/?vue=pages');
  await ouvrirEssai(page, 'Essai');
  const pages = page.locator('.superdoc-page');
  await expect(pages).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    await expect(pages.nth(i).locator('.superdoc-page-header')).toContainText('Association des jardins partagés');
    await expect(pages.nth(i).locator('.superdoc-page-footer')).toContainText(`Page ${i + 1} sur 3`);
  }
  await expect(page.locator('.superdoc-table-fragment')).toContainText('École voisine');
  await expect(page.locator('.superdoc-page img')).toHaveCount(1);
  console.log(`[${info.project.name}] ${await page.locator('.etat').innerText()}`);
  const largeurs = await page.evaluate(() => ({
    fenetre: innerWidth, page: Math.round(document.querySelector('.superdoc-page')!.getBoundingClientRect().width),
    defilementHorizontal: document.querySelector('.document')!.scrollWidth > document.querySelector('.document')!.clientWidth,
  }));
  console.log(`[${info.project.name}] largeurs`, JSON.stringify(largeurs));
  await page.screenshot({ path: `test-results/ouverture-${info.project.name}.png` });
});

test('modifie, met en gras, enregistre et rouvre sans rien perdre', async ({ page }, info) => {
  await page.goto('/?vue=pages');
  await ouvrirEssai(page, 'Essai');
  await page.locator('.superdoc-page').first().getByText('Compte rendu de la réunion d’automne').click();
  await page.keyboard.press('End');
  const ajout = ' version Essentiel';
  await page.keyboard.type(ajout);
  for (let i = 0; i < 'Essentiel'.length; i++) await page.keyboard.press('Shift+ArrowLeft');
  await page.getByRole('button', { name: 'Gras' }).click();
  await expect(page.locator('.superdoc-page').first()).toContainText('réunion d’automne version Essentiel');

  const docx = await enregistrer(page);
  const corps = docx['word/document.xml'];
  expect(corps).toContain('version ');
  expect(corps, 'le mot ajouté est en gras').toMatch(/<w:r>(?:(?!<\/w:r>).)*<w:b(?:\s[^>]*)?\/>(?:(?!<\/w:r>).)*Essentiel<\/w:t>/s);
  expect(corps).toContain('Fin du compte rendu.');
  expect(parties(docx, /^word\/header\d*\.xml$/)).toContain('Association des jardins partagés');
  const pied = parties(docx, /^word\/footer\d*\.xml$/);
  expect(pied).toMatch(/PAGE/);
  expect(pied).toMatch(/NUMPAGES/);
  expect((corps.match(/<w:tr[ >]/g) ?? []).length, 'lignes du tableau').toBe(4);
  expect(corps).toContain('D9E8D0');
  expect(Object.keys(docx).some((n) => n.startsWith('word/media/'))).toBe(true);
  expect(corps).toContain('<w:numPr>');
  writeFileSync(`test-results/enregistre-${info.project.name}.json`, JSON.stringify(Object.keys(docx), null, 1));

  await page.getByRole('button', { name: 'Rouvrir' }).click();
  await page.waitForFunction(() => window.__essai?.pret, null, { timeout: 60_000 });
  await expect(page.locator('.superdoc-page')).toHaveCount(3);
  await expect(page.locator('.superdoc-page').first()).toContainText('réunion d’automne version Essentiel');
  await expect(page.locator('.superdoc-page').nth(2).locator('.superdoc-page-footer')).toContainText('Page 3 sur 3');
});

test('document reçu : commentaire et modifications suivies conservés', async ({ page }, info) => {
  await page.goto('/?vue=pages');
  await ouvrirEssai(page, 'Essai révisions');
  const premiere = page.locator('.superdoc-page').first();
  await expect(premiere).toContainText('augmenté de 10 %');
  await expect(premiere).toContainText('maintenu');
  await page.screenshot({ path: `test-results/revisions-${info.project.name}.png` });
  const docx = await enregistrer(page);
  const corps = docx['word/document.xml'];
  expect(corps).toMatch(/<w:ins [^>]*w:author="Relecteur fictif"/);
  expect(corps).toMatch(/<w:del [^>]*w:author="Relecteur fictif"/);
  expect(parties(docx, /^word\/comments\.xml$/)).toContain('Peut-on préciser la date ?');
  expect(corps).toContain('commentRangeStart');
});

test('correcteur français : les fautes volontaires sont soulignées', async ({ page }, info) => {
  await page.goto('/?vue=pages');
  await ouvrirEssai(page, 'Essai');
  const soulignes = page.locator('.superdoc-page .sd-proofing-spelling');
  await expect.poll(() => soulignes.count(), { timeout: 45_000 }).toBeGreaterThanOrEqual(4);
  const mots = await soulignes.allInnerTexts();
  console.log(`[${info.project.name}] mots soulignés :`, mots.join(', '),
    `| chargement du dictionnaire : ${await page.evaluate(() => window.__essai?.mesures.chargementMs)} ms`);
  for (const faute of ['paragrafe', 'fotes', 'ortografe', 'tesster']) expect(mots).toContain(faute);
  await soulignes.first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/correcteur-${info.project.name}.png` });
});

test('verrou réseau : même si les statistiques de SuperDoc sont réactivées, rien ne sort', async ({ page }) => {
  await page.goto('/?vue=pages&telemetrie=1');
  await ouvrirEssai(page, 'Essai');
  await page.waitForTimeout(3000);
  const bloques = await page.evaluate(() => window.__essai?.erreurs.filter((e) => e.startsWith('verrou:')) ?? []);
  console.log('bloqué par le verrou :', bloques);
  expect(bloques.some((e) => e.includes('superdoc.dev'))).toBe(true);
  // afterEach vérifie qu'aucune requête n'a atteint le réseau.
});

test('PDF : même nombre de pages qu’à l’écran (Chromium)', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium' || info.project.name !== 'chromium', 'page.pdf() n’existe que dans Chromium');
  await page.goto('/?vue=pages');
  await ouvrirEssai(page, 'Essai');
  await page.emulateMedia({ media: 'print' });
  const pdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true });
  writeFileSync('test-results/essai.pdf', pdf);
  const nbPages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  console.log('pages du PDF :', nbPages);
  expect(nbPages).toBe(3);
});

test('vue Lecture (petit écran) : le texte tient dans la largeur et le fichier enregistré garde sa mise en page', async ({ page }, info) => {
  await page.goto('/?vue=lecture');
  await page.getByRole('button', { name: 'Essai', exact: true }).click();
  await page.waitForFunction(() => window.__essai?.pret, null, { timeout: 60_000 });
  await expect(page.getByText('Compte rendu de la réunion d’automne').first()).toBeVisible();
  const debordement = await page.evaluate(() => {
    const d = document.querySelector('.document')!;
    return d.scrollWidth - d.clientWidth;
  });
  console.log(`[${info.project.name}] débordement horizontal en vue Lecture : ${debordement} px`);
  expect(debordement).toBeLessThanOrEqual(2);
  await page.screenshot({ path: `test-results/lecture-${info.project.name}.png` });
  const docx = await enregistrer(page);
  expect(docx['word/settings.xml'] ?? '').not.toMatch(/<w:view /);
  expect(parties(docx, /^word\/header\d*\.xml$/)).toContain('Association des jardins partagés');
  expect(parties(docx, /^word\/footer\d*\.xml$/)).toMatch(/NUMPAGES/);
  expect(docx['word/document.xml']).toMatch(/<w:pgSz [^>]*w:w="11906"/);
});
