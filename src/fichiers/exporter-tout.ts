// « Exporter tout » : un .zip avec chaque document dans son dernier état.
import { zipSync } from 'fflate';
import type { Document } from '../stockage/db';

export function nomDeLArchive(maintenant = new Date()): string {
  const j = String(maintenant.getDate()).padStart(2, '0');
  const m = String(maintenant.getMonth() + 1).padStart(2, '0');
  return `Essentiel – sauvegarde du ${j}-${m}-${maintenant.getFullYear()}.zip`;
}

/** Deux documents de même nom deviennent « Lettre.docx » et « Lettre (2).docx ». */
export function archiver(documents: { doc: Document; octets: Uint8Array }[]): Uint8Array {
  const fichiers: Record<string, Uint8Array> = {};
  const pris = new Set<string>();
  for (const { doc, octets } of documents) {
    const [, base, ext] = doc.nom.match(/^(.*?)(\.[^.]+)?$/)!;
    let nom = doc.nom;
    for (let n = 2; pris.has(nom.toLowerCase()); n++) nom = `${base} (${n})${ext ?? ''}`;
    pris.add(nom.toLowerCase());
    fichiers[nom] = octets;
  }
  return zipSync(fichiers, { level: 6 });
}
