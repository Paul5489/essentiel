// Ouvrir et enregistrer des fichiers sur l'appareil.
// Chrome/Edge (Mac) : directement dans le fichier (File System Access API).
// Safari (Mac) : téléchargement. iPhone/iPad : menu « Partager » (→ « Enregistrer dans Fichiers »), sinon téléchargement.
import { fileOpen, fileSave, supported as accesDirect } from 'browser-fs-access';
import type { TypeDocument } from '../stockage/db';

export const MIME: Record<TypeDocument, string> = {
  texte: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  tableur: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
const MIME_ZIP = 'application/zip';

export const enregistrementDirectPossible = accesDirect;
export const estAppareilApple = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Formats qu'Essentiel n'ouvre pas, et l'appli qui sait les convertir. */
const A_CONVERTIR: Record<string, { appli: string; format: string }> = {
  '.doc': { appli: 'Pages', format: 'Word (.docx)' }, '.odt': { appli: 'Pages', format: 'Word (.docx)' },
  '.pages': { appli: 'Pages', format: 'Word (.docx)' }, '.rtf': { appli: 'Pages', format: 'Word (.docx)' },
  '.xls': { appli: 'Numbers', format: 'Excel (.xlsx)' }, '.ods': { appli: 'Numbers', format: 'Excel (.xlsx)' },
  '.numbers': { appli: 'Numbers', format: 'Excel (.xlsx)' },
};

export function messageConversion(nom: string): string | undefined {
  const ext = nom.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? '';
  const c = A_CONVERTIR[ext];
  if (!c) return undefined;
  return `« ${nom} » est dans un format qu’Essentiel ne sait pas ouvrir. Ouvre-le dans ${c.appli}, puis choisis `
    + `Fichier › Exporter vers › ${c.format.split(' ')[0]} (sur iPhone : ⋯ › Exporter › ${c.format.split(' ')[0]}), `
    + `et ouvre le nouveau fichier ${c.format} dans Essentiel.`;
}

const estAnnulation = (e: unknown) => (e as Error)?.name === 'AbortError';

const EXTENSIONS_ACCEPTEES = ['.docx', '.xlsx', ...Object.keys(A_CONVERTIR)];

/**
 * Sélecteur classique (Safari, iPhone, iPad). Safari ne l'ouvre que pendant le toucher lui-même :
 * `input.click()` doit être appelé sans attendre quoi que ce soit avant.
 */
function choisirParSelecteur(): Promise<File | undefined> {
  return new Promise((resoudre) => {
    const champ = document.createElement('input');
    champ.type = 'file';
    champ.accept = [...EXTENSIONS_ACCEPTEES, MIME.texte, MIME.tableur].join(',');
    champ.style.display = 'none';
    const fin = (f?: File) => { champ.remove(); resoudre(f); };
    champ.addEventListener('change', () => fin(champ.files?.[0]), { once: true });
    champ.addEventListener('cancel', () => fin(undefined), { once: true });
    document.body.append(champ);
    champ.click();
  });
}

/**
 * Choisir un fichier à ouvrir. Renvoie undefined si l'utilisateur annule.
 * À appeler directement dans le gestionnaire du toucher ou du clic, sans `await` avant.
 */
export async function choisirFichier(): Promise<{ fichier: File; poignee?: FileSystemFileHandle } | undefined> {
  if (!accesDirect) {
    const fichier = await choisirParSelecteur();
    return fichier ? { fichier } : undefined;
  }
  try {
    const fichier = await fileOpen({ description: 'Documents', mimeTypes: [MIME.texte, MIME.tableur], extensions: EXTENSIONS_ACCEPTEES });
    return { fichier, poignee: fichier.handle ?? undefined };
  } catch (e) {
    if (estAnnulation(e)) return undefined;
    throw e;
  }
}

/** Écrit dans le fichier d'origine (Chrome/Edge). Renvoie false si l'autorisation est refusée. */
export async function ecrireDansLeFichier(poignee: FileSystemFileHandle, contenu: Blob): Promise<boolean> {
  type AvecPermission = FileSystemFileHandle & {
    queryPermission?: (o: { mode: string }) => Promise<string>; requestPermission?: (o: { mode: string }) => Promise<string>;
  };
  const p = poignee as AvecPermission;
  const etat = await p.queryPermission?.({ mode: 'readwrite' });
  if (etat !== 'granted' && (await p.requestPermission?.({ mode: 'readwrite' })) !== 'granted') return false;
  const flux = await poignee.createWritable();
  await flux.write(contenu);
  await flux.close();
  return true;
}

export type ResultatEnregistrement = { mode: 'fichier' | 'partage' | 'telechargement'; poignee?: FileSystemFileHandle };

/** Le menu Partager d'iOS ne s'ouvre que juste après un toucher : le fichier doit être prêt avant. */
export function partagePossible(fichier: File) {
  return estAppareilApple() && !!navigator.canShare?.({ files: [fichier] });
}

/**
 * Enregistrer sous un nouveau nom : boîte « Enregistrer » (Chrome/Edge), menu Partager (iPhone/iPad),
 * sinon téléchargement. Renvoie undefined si l'utilisateur annule.
 */
export async function enregistrerSous(fichier: File): Promise<ResultatEnregistrement | undefined> {
  try {
    if (partagePossible(fichier) && !accesDirect) {
      await navigator.share({ files: [fichier] });
      return { mode: 'partage' };
    }
    if (!accesDirect) { telecharger(fichier); return { mode: 'telechargement' }; }
    const extension = fichier.name.match(/\.[a-z0-9]+$/i)?.[0] ?? '';
    const poignee = await fileSave(fichier, { fileName: fichier.name, extensions: [extension], mimeTypes: [fichier.type || MIME_ZIP] });
    return { mode: 'fichier', poignee: poignee ?? undefined };
  } catch (e) {
    if (estAnnulation(e)) return undefined;
    throw e;
  }
}

/** Téléchargement classique (Safari sur Mac) : le fichier arrive dans Téléchargements. */
function telecharger(fichier: File) {
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(fichier);
  lien.download = fichier.name;
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(lien.href), 60_000);
}

export const fichierDepuis = (octets: Uint8Array, nom: string, type: string) => new File([octets as BlobPart], nom, { type });
