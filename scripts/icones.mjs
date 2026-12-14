// Fabrique les icônes PNG de l'appli à partir de public/icone.svg (avec le Chromium de Playwright).
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const svg = readFileSync('public/icone.svg', 'utf8');
const navigateur = await chromium.launch();
const page = await navigateur.newPage();
for (const [taille, nom, marge] of [[180, 'icone-180.png', 0], [192, 'icone-192.png', 0], [512, 'icone-512.png', 0], [512, 'icone-512-masquable.png', 0.1]]) {
  await page.setViewportSize({ width: taille, height: taille });
  const interieur = Math.round(taille * (1 - 2 * marge));
  await page.setContent(`<html><body style="margin:0;background:#2357c6;display:grid;place-items:center;width:${taille}px;height:${taille}px">
    <div style="width:${interieur}px;height:${interieur}px">${svg.replace('<svg ', `<svg width="${interieur}" height="${interieur}" `)}</div></body></html>`);
  await page.screenshot({ path: `public/${nom}`, omitBackground: false });
  console.log(`public/${nom}`);
}
await navigateur.close();
