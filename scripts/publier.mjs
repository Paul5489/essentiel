// Publie l'appli sur GitHub Pages : https://paul5489.github.io/essentiel/ (branche gh-pages du dépôt Paul5489/essentiel).
// Refuse de publier si des modifications ne sont pas enregistrées dans Git, ou si un test échoue.
import { execSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const lancer = (commande, options = {}) => execSync(commande, { stdio: 'inherit', ...options });
const lire = (commande) => execSync(commande, { encoding: 'utf8' }).trim();

if (lire('git status --porcelain')) {
  console.error('Des modifications ne sont pas enregistrées dans Git (commit) : publication refusée.');
  process.exit(1);
}
lancer('npx vitest run');
lancer('npm run build', { env: { ...process.env, BASE_URL: '/essentiel/' } });

const dossier = mkdtempSync(join(tmpdir(), 'essentiel-publication-'));
try {
  cpSync('dist', dossier, { recursive: true });
  writeFileSync(join(dossier, '.nojekyll'), '');
  const version = lire('git rev-parse --short HEAD');
  lancer('git init -q -b gh-pages', { cwd: dossier });
  lancer('git add -A', { cwd: dossier });
  lancer(`git -c user.name=Paul -c user.email=196360979+Paul5489@users.noreply.github.com commit -q -m "Publication de ${version}"`, { cwd: dossier });
  lancer('git -c credential.helper= -c "credential.helper=!gh auth git-credential" push -q -f https://github.com/Paul5489/essentiel.git gh-pages', { cwd: dossier });
  console.log(`Publié : https://paul5489.github.io/essentiel/ (version ${version})`);
} finally {
  rmSync(dossier, { recursive: true, force: true });
}
