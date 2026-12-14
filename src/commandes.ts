// Actions communes à tout l'appli : créer, ouvrir, enregistrer un fichier, tout exporter.
import { demanderStockagePersistant, type Document } from './stockage/db';
import {
  creerDocument, documentIdentique, importerDocument, marquerOuvert, modifierDocument, tousLesContenus, typeDepuisNom,
} from './stockage/documents';
import { choisirFichier, enregistrerSous, estAppareilApple, fichierDepuis, messageConversion, type ResultatEnregistrement } from './fichiers/fichiers';
import { inventaire } from './fichiers/inventaire';
import { archiver, nomDeLArchive } from './fichiers/exporter-tout';
import { demander, informer } from './ecrans/dialogue';
import type { TypeDocument } from './stockage/db';

export const aller = (chemin: string) => { location.hash = chemin; };
export const ouvrirDocument = (id: string) => aller(`#/doc/${id}`);

export async function nouveau(type: TypeDocument) {
  const doc = await creerDocument(type);
  void demanderStockagePersistant();
  ouvrirDocument(doc.id);
}

export async function importerFichier(fichier: File, poignee?: FileSystemFileHandle): Promise<string | undefined> {
  const conversion = messageConversion(fichier.name);
  if (conversion) { await informer('Format non pris en charge', conversion); return undefined; }
  const type = typeDepuisNom(fichier.name);
  if (!type) { await informer('Format non pris en charge', `Essentiel ouvre les documents Word (.docx) et les tableaux Excel (.xlsx). « ${fichier.name} » n’en est pas un.`); return undefined; }
  const octets = new Uint8Array(await fichier.arrayBuffer());
  const existant = await documentIdentique(fichier.name, octets);
  if (existant) {
    await marquerOuvert(existant.id);
    if (poignee) await modifierDocument(existant.id, { poignee });
    return existant.id;
  }
  const doc = await importerDocument(fichier.name, octets, { poignee, avertissements: inventaire(octets, type) });
  void demanderStockagePersistant();
  return doc.id;
}

export async function ouvrirUnFichier() {
  const choix = await choisirFichier();
  if (!choix) return;
  const id = await importerFichier(choix.fichier, choix.poignee);
  if (id) ouvrirDocument(id);
}

/**
 * Enregistrer sous (boîte « Enregistrer », Partager ou téléchargement). Sur iPhone, le menu Partager refuse de
 * s'ouvrir si le fichier a mis trop longtemps à être préparé : on propose alors un bouton « Partager ».
 */
export async function enregistrerAvecRepli(fichier: File): Promise<ResultatEnregistrement | undefined> {
  try {
    return await enregistrerSous(fichier);
  } catch (e) {
    if ((e as Error)?.name !== 'NotAllowedError' || !estAppareilApple()) throw e;
    let resultat: ResultatEnregistrement | undefined;
    const choix = await demander({
      titre: 'Fichier prêt',
      message: `« ${fichier.name} » est prêt. Touche « Partager », puis « Enregistrer dans Fichiers » (ou l’appli de ton choix).`,
      boutons: [
        { id: 'annuler', libelle: 'Annuler' },
        { id: 'partager', libelle: 'Partager', principal: true,
          action: () => { navigator.share({ files: [fichier] }).catch(() => undefined); resultat = { mode: 'partage' }; } },
      ],
    });
    return choix === 'partager' ? resultat : undefined;
  }
}

export async function exporterTout() {
  const contenus = await tousLesContenus();
  if (contenus.length === 0) { await informer('Rien à exporter', 'Tu n’as encore aucun document dans Essentiel.'); return; }
  const fichier = fichierDepuis(archiver(contenus), nomDeLArchive(), 'application/zip');
  const resultat = await enregistrerAvecRepli(fichier);
  if (resultat?.mode === 'telechargement') await informer('Sauvegarde téléchargée', `« ${fichier.name} » est dans tes Téléchargements (${contenus.length} document${contenus.length > 1 ? 's' : ''}).`);
}

export type { Document };
