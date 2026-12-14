// Documents : création, contenu courant (sauvegarde automatique), historique (20 dernières versions), récents.
// Rien n'est jamais effacé sans action explicite : restaurer une version garde d'abord l'état actuel.
import { db as dbParDefaut, MAX_VERSIONS, type Base, type Document, type MotifVersion, type TypeDocument } from './db';
import { normaliser } from '../texte-simple';

export const EXTENSION: Record<TypeDocument, string> = { texte: '.docx', tableur: '.xlsx' };
const INTERVALLE_AUTOMATIQUE = 10 * 60_000; // une version automatique au plus toutes les 10 minutes

let db: Base = dbParDefaut;
/** Pour les tests : utiliser une autre base. */
export function utiliserBase(base: Base) { db = base; }

const nouvelId = () => (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

export function typeDepuisNom(nom: string): TypeDocument | undefined {
  const ext = nom.toLowerCase().match(/\.[a-z0-9]+$/)?.[0];
  return ext === '.docx' ? 'texte' : ext === '.xlsx' ? 'tableur' : undefined;
}

async function nomLibre(base: string, ext: string): Promise<string> {
  const pris = new Set((await db.documents.toArray()).map((d) => d.nom.toLowerCase()));
  if (!pris.has(`${base}${ext}`.toLowerCase())) return `${base}${ext}`;
  for (let n = 2; ; n++) if (!pris.has(`${base} ${n}${ext}`.toLowerCase())) return `${base} ${n}${ext}`;
}

/** Nouveau document vide (le contenu est écrit par l'éditeur à sa première sauvegarde). */
export async function creerDocument(type: TypeDocument, maintenant = Date.now()): Promise<Document> {
  const doc: Document = {
    id: nouvelId(), type, recu: false, creeLe: maintenant, modifieLe: maintenant, ouvertLe: maintenant,
    nom: await nomLibre(type === 'texte' ? 'Sans titre' : 'Tableau sans titre', EXTENSION[type]),
  };
  await db.documents.add(doc);
  return doc;
}

/** Document ouvert depuis un fichier : l'état d'origine est gardé comme première version. */
export async function importerDocument(nom: string, octets: Uint8Array, options: {
  poignee?: FileSystemFileHandle; avertissements?: string[]; maintenant?: number;
} = {}): Promise<Document> {
  const type = typeDepuisNom(nom);
  if (!type) throw new Error(`Format non pris en charge : ${nom}`);
  const maintenant = options.maintenant ?? Date.now();
  const doc: Document = {
    id: nouvelId(), nom, type, recu: true, creeLe: maintenant, modifieLe: maintenant, ouvertLe: maintenant,
    ...(options.poignee ? { poignee: options.poignee } : {}),
    ...(options.avertissements?.length ? { avertissements: options.avertissements } : {}),
  };
  await db.transaction('rw', db.documents, db.contenus, db.versions, async () => {
    await db.documents.add(doc);
    await db.contenus.put({ id: doc.id, octets, modifieLe: maintenant });
    await db.versions.add({ docId: doc.id, octets, creeLe: maintenant, motif: 'ouverture' });
  });
  return doc;
}

export const lireDocument = (id: string) => db.documents.get(id);

const memesOctets = (a?: Uint8Array, b?: Uint8Array) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Un fichier déjà ouvert dans Essentiel (même nom, et même contenu que la version d'origine ou que la version actuelle) :
 * on reprend ce document (avec ses modifications) au lieu d'en créer un deuxième.
 */
export async function documentIdentique(nom: string, octets: Uint8Array): Promise<Document | undefined> {
  const memeNom = (await db.documents.toArray()).filter((d) => d.nom === nom);
  for (const doc of memeNom) {
    if (memesOctets(await lireContenu(doc.id), octets)) return doc;
    const origine = (await listerVersions(doc.id)).find((v) => v.motif === 'ouverture');
    if (memesOctets(origine?.octets, octets)) return doc;
  }
  return undefined;
}
export const lireContenu = async (id: string) => (await db.contenus.get(id))?.octets;

export async function marquerOuvert(id: string, maintenant = Date.now()) {
  await db.documents.update(id, { ouvertLe: maintenant });
}

export async function modifierDocument(id: string, changements: Partial<Omit<Document, 'id'>>) {
  await db.documents.update(id, changements);
}

/** Ajoute une version et ne garde que les MAX_VERSIONS plus récentes. */
export async function ajouterVersion(docId: string, octets: Uint8Array, motif: MotifVersion, maintenant = Date.now()) {
  await db.transaction('rw', db.versions, async () => {
    await db.versions.add({ docId, octets, creeLe: maintenant, motif });
    const toutes = await db.versions.where('[docId+creeLe]').between([docId, -Infinity], [docId, Infinity]).primaryKeys();
    const enTrop = toutes.length - MAX_VERSIONS;
    if (enTrop > 0) await db.versions.bulkDelete(toutes.slice(0, enTrop) as number[]);
  });
}

/**
 * Sauvegarde automatique du contenu courant. Ajoute aussi une version « automatique » si la dernière
 * date de plus de 10 minutes (ainsi l'historique garde des étapes même sans enregistrer).
 */
export async function sauvegarder(docId: string, octets: Uint8Array, maintenant = Date.now()) {
  await db.contenus.put({ id: docId, octets, modifieLe: maintenant });
  await db.documents.update(docId, { modifieLe: maintenant });
  const [derniere] = await listerVersions(docId);
  if (!derniere) await ajouterVersion(docId, octets, 'création', maintenant);
  else if (maintenant - derniere.creeLe >= INTERVALLE_AUTOMATIQUE) await ajouterVersion(docId, octets, 'automatique', maintenant);
}

/** Versions d'un document, la plus récente d'abord. */
export async function listerVersions(docId: string) {
  return (await db.versions.where('[docId+creeLe]').between([docId, -Infinity], [docId, Infinity]).toArray()).reverse();
}

/** Remet une ancienne version comme contenu courant, après avoir gardé l'état actuel dans l'historique. */
export async function restaurerVersion(docId: string, num: number, maintenant = Date.now()) {
  const version = await db.versions.get(num);
  if (!version || version.docId !== docId) throw new Error('Version introuvable');
  const actuel = await lireContenu(docId);
  if (actuel) await ajouterVersion(docId, actuel, 'avant restauration', maintenant);
  await db.contenus.put({ id: docId, octets: version.octets, modifieLe: maintenant + 1 });
  await db.documents.update(docId, { modifieLe: maintenant + 1 });
}

/** Documents récents (le dernier ouvert d'abord), filtrés par nom. */
export async function documentsRecents(recherche = ''): Promise<Document[]> {
  const mots = normaliser(recherche).split(/\s+/).filter(Boolean);
  const tous = await db.documents.orderBy('ouvertLe').reverse().toArray();
  return tous.filter((d) => mots.every((m) => normaliser(d.nom).includes(m)));
}

/** Pour « Exporter tout » : chaque document avec son contenu actuel. */
export async function tousLesContenus(): Promise<{ doc: Document; octets: Uint8Array }[]> {
  const docs = await db.documents.toArray();
  const resultat = [];
  for (const doc of docs) {
    const octets = await lireContenu(doc.id);
    if (octets) resultat.push({ doc, octets });
  }
  return resultat;
}
