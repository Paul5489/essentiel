// Copie le dictionnaire français (dictionary-fr, licence MPL-2.0) dans public/ pour le Web Worker.
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const source = join(ici, '../node_modules/dictionary-fr');
const cible = join(ici, '../public/dictionnaires');
mkdirSync(cible, { recursive: true });
copyFileSync(join(source, 'index.aff'), join(cible, 'fr.aff'));
copyFileSync(join(source, 'index.dic'), join(cible, 'fr.dic'));
copyFileSync(join(source, 'license'), join(cible, 'LICENCE-dictionnaire.txt'));
console.log('Dictionnaire copié dans public/dictionnaires/');
