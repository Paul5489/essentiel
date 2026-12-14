import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, test } from 'vitest';
import { Base, MAX_VERSIONS } from '../src/stockage/db';
import {
  ajouterVersion, creerDocument, documentIdentique, documentsRecents, importerDocument, lireContenu, listerVersions, marquerOuvert,
  restaurerVersion, sauvegarder, tousLesContenus, typeDepuisNom, utiliserBase,
} from '../src/stockage/documents';
import { dateLisible, normaliser } from '../src/texte-simple';

const octets = (texte: string) => new TextEncoder().encode(texte);
const texte = (o?: Uint8Array) => (o ? new TextDecoder().decode(o) : undefined);
let n = 0;
beforeEach(() => utiliserBase(new Base(`essai-${++n}`)));

describe('documents', () => {
  test('nouveau document : nom libre et unique', async () => {
    const a = await creerDocument('texte');
    const b = await creerDocument('texte');
    const c = await creerDocument('tableur');
    expect([a.nom, b.nom, c.nom]).toEqual(['Sans titre.docx', 'Sans titre 2.docx', 'Tableau sans titre.xlsx']);
    expect(a.recu).toBe(false);
  });

  test('fichier ouvert : l’état d’origine est gardé comme première version', async () => {
    const d = await importerDocument('Budget.xlsx', octets('origine'), { avertissements: ['1 tableau(x) Excel'] });
    expect(d).toMatchObject({ type: 'tableur', recu: true, avertissements: ['1 tableau(x) Excel'] });
    expect(texte(await lireContenu(d.id))).toBe('origine');
    const versions = await listerVersions(d.id);
    expect(versions.map((v) => [v.motif, texte(v.octets)])).toEqual([['ouverture', 'origine']]);
  });

  test('rouvrir le même fichier reprend le document (avec ses modifications)', async () => {
    const d = await importerDocument('Lettre.docx', octets('origine'));
    await sauvegarder(d.id, octets('modifié dans Essentiel'));
    expect((await documentIdentique('Lettre.docx', octets('origine')))?.id).toBe(d.id);
    expect((await documentIdentique('Lettre.docx', octets('modifié dans Essentiel')))?.id).toBe(d.id);
    expect(await documentIdentique('Lettre.docx', octets('autre version'))).toBeUndefined();
    expect(await documentIdentique('Autre.docx', octets('origine'))).toBeUndefined();
  });

  test('formats refusés', async () => {
    expect(typeDepuisNom('a.DOCX')).toBe('texte');
    expect(typeDepuisNom('a.doc')).toBeUndefined();
    await expect(importerDocument('vieux.doc', octets('x'))).rejects.toThrow('non pris en charge');
  });

  test('sauvegarde automatique : contenu remplacé, une version au plus toutes les 10 minutes', async () => {
    const d = await creerDocument('texte', 0);
    await sauvegarder(d.id, octets('v1'), 1_000);
    await sauvegarder(d.id, octets('v2'), 60_000);
    await sauvegarder(d.id, octets('v3'), 11 * 60_000);
    expect(texte(await lireContenu(d.id))).toBe('v3');
    expect((await listerVersions(d.id)).map((v) => [v.motif, texte(v.octets)])).toEqual([
      ['automatique', 'v3'], ['création', 'v1']]);
  });

  test(`historique limité aux ${MAX_VERSIONS} dernières versions`, async () => {
    const d = await creerDocument('texte', 0);
    for (let i = 1; i <= 25; i++) await ajouterVersion(d.id, octets(`v${i}`), 'enregistrement', i);
    const versions = await listerVersions(d.id);
    expect(versions).toHaveLength(MAX_VERSIONS);
    expect(texte(versions[0].octets)).toBe('v25');
    expect(texte(versions.at(-1)!.octets)).toBe('v6');
  });

  test('l’historique d’un document ne touche pas celui des autres', async () => {
    const a = await creerDocument('texte', 0);
    const b = await creerDocument('texte', 0);
    for (let i = 1; i <= 25; i++) await ajouterVersion(a.id, octets(`a${i}`), 'enregistrement', i);
    await ajouterVersion(b.id, octets('b1'), 'enregistrement', 1);
    expect(await listerVersions(b.id)).toHaveLength(1);
  });

  test('restaurer une version garde d’abord l’état actuel (rien n’est perdu)', async () => {
    const d = await importerDocument('Lettre.docx', octets('origine'), { maintenant: 0 });
    await sauvegarder(d.id, octets('modifié'), 5_000);
    const origine = (await listerVersions(d.id)).find((v) => v.motif === 'ouverture')!;
    await restaurerVersion(d.id, origine.num!, 10_000);
    expect(texte(await lireContenu(d.id))).toBe('origine');
    expect((await listerVersions(d.id)).map((v) => [v.motif, texte(v.octets)])).toEqual([
      ['avant restauration', 'modifié'], ['ouverture', 'origine']]);
  });

  test('documents récents : le dernier ouvert d’abord, recherche sans accents', async () => {
    const a = await importerDocument('Été 2026.docx', octets('a'), { maintenant: 1 });
    await importerDocument('Budget.xlsx', octets('b'), { maintenant: 2 });
    await importerDocument('Compte rendu.docx', octets('c'), { maintenant: 3 });
    await marquerOuvert(a.id, 4);
    expect((await documentsRecents()).map((d) => d.nom)).toEqual(['Été 2026.docx', 'Compte rendu.docx', 'Budget.xlsx']);
    expect((await documentsRecents('ete')).map((d) => d.nom)).toEqual(['Été 2026.docx']);
    expect((await documentsRecents('COMPTE ren')).map((d) => d.nom)).toEqual(['Compte rendu.docx']);
  });

  test('exporter tout : chaque document avec son contenu actuel', async () => {
    const a = await importerDocument('A.docx', octets('a0'));
    await sauvegarder(a.id, octets('a1'));
    await importerDocument('B.xlsx', octets('b0'));
    await creerDocument('texte'); // encore vide : rien à exporter
    const tout = await tousLesContenus();
    expect(tout.map(({ doc, octets: o }) => [doc.nom, texte(o)]).sort()).toEqual([['A.docx', 'a1'], ['B.xlsx', 'b0']]);
  });
});

describe('texte', () => {
  test('normaliser', () => expect(normaliser('Été Œuvre ÇA')).toBe('ete oeuvre ca'));
  test('dates lisibles', () => {
    const maintenant = new Date(2026, 11, 14, 15, 0).getTime();
    expect(dateLisible(new Date(2026, 11, 14, 14, 5).getTime(), maintenant)).toBe('aujourd’hui à 14:05');
    expect(dateLisible(new Date(2026, 11, 13, 9, 30).getTime(), maintenant)).toBe('hier à 09:30');
    expect(dateLisible(new Date(2026, 11, 3, 14, 5).getTime(), maintenant)).toBe('3 déc. 2026 à 14:05');
  });
});
