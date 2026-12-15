// Vérifie l'appli publiée (https://paul5489.github.io/essentiel/) dans Chromium et WebKit :
// elle s'ouvre, crée un tableau qui calcule, aucune requête ne part ailleurs, et (Chromium) elle s'ouvre hors connexion.
import { chromium, webkit } from '@playwright/test';

const ADRESSE = process.env.ADRESSE ?? 'https://paul5489.github.io/essentiel/';
const origine = new URL(ADRESSE).origin;
let erreurs = 0;
for (const [nom, moteur] of [['Chromium', chromium], ['WebKit', webkit]]) {
  const navigateur = await moteur.launch();
  const contexte = await navigateur.newContext();
  const page = await contexte.newPage();
  const ailleurs = [];
  page.on('request', (r) => { if (!r.url().startsWith(origine) && !/^(data|blob):/.test(r.url())) ailleurs.push(r.url()); });
  await page.goto(ADRESSE);
  await page.getByRole('button', { name: 'Nouveau tableau' }).click();
  const barre = page.getByLabel('Barre de formule');
  await page.locator('td[data-cellule="A1"]').click(); await barre.fill('2'); await barre.press('Enter');
  await barre.fill('=A1*21'); await barre.press('Enter');
  const resultat = await page.locator('td[data-cellule="A2"]').innerText();
  let horsLigne = 'non testé';
  if (nom === 'Chromium') {
    await page.goto(ADRESSE);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await contexte.setOffline(true);
    await page.reload();
    horsLigne = (await page.getByRole('button', { name: 'Nouveau document' }).isVisible()) ? 'oui' : 'NON';
  }
  const ok = resultat === '42' && ailleurs.length === 0 && horsLigne !== 'NON';
  if (!ok) erreurs++;
  console.log(`${nom} : ${ok ? 'OK' : 'PROBLÈME'} — =A1*21 donne « ${resultat} », hors connexion : ${horsLigne}, requêtes ailleurs : ${ailleurs.length ? ailleurs.join(', ') : 'aucune'}`);
  await navigateur.close();
}
process.exit(erreurs ? 1 : 0);
