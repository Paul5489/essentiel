// Base interne (IndexedDB, avec Dexie) : documents, contenu courant (brouillon), historique des versions.
import Dexie, { type EntityTable } from 'dexie';

export type TypeDocument = 'texte' | 'tableur';

export type Document = {
  id: string;
  nom: string; // nom du fichier, avec l'extension (« Budget.xlsx »)
  type: TypeDocument;
  creeLe: number;
  modifieLe: number; // dernière modification du contenu
  ouvertLe: number; // pour les documents récents
  enregistreLe?: number; // dernier enregistrement dans un fichier (⌘S, Partager, téléchargement)
  recu: boolean; // ouvert depuis un fichier existant (et non créé dans Essentiel)
  accordRemplacement?: boolean; // l'utilisateur a accepté de remplacer le fichier d'origine
  avertissements?: string[]; // éléments que l'appli conserve sans savoir les modifier
  poignee?: FileSystemFileHandle; // Chrome/Edge : le fichier sur le disque, pour enregistrer directement dedans
};

export type Contenu = { id: string; octets: Uint8Array; modifieLe: number };

export type MotifVersion = 'ouverture' | 'enregistrement' | 'automatique' | 'avant restauration' | 'création';
export type Version = { num?: number; docId: string; octets: Uint8Array; creeLe: number; motif: MotifVersion };

export const MAX_VERSIONS = 20;

export class Base extends Dexie {
  documents!: EntityTable<Document, 'id'>;
  contenus!: EntityTable<Contenu, 'id'>;
  versions!: EntityTable<Version, 'num'>;

  constructor(nom = 'essentiel') {
    super(nom);
    this.version(1).stores({
      documents: 'id, ouvertLe',
      contenus: 'id',
      versions: '++num, docId, [docId+creeLe]',
    });
  }
}

export const db = new Base();

/** Demande au navigateur de ne pas effacer nos données quand l'appareil manque de place. */
export async function demanderStockagePersistant(): Promise<boolean> {
  try {
    if (await navigator.storage?.persisted?.()) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
