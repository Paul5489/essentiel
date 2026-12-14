import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { inventaire, messageAvertissement } from '../src/fichiers/inventaire';
import { archiver, nomDeLArchive } from '../src/fichiers/exporter-tout';
import { messageConversion } from '../src/fichiers/fichiers';
import { chercherActions } from '../src/actions';
import type { Document } from '../src/stockage/db';

const fixture = (nom: string) => new Uint8Array(readFileSync(`tests/fixtures/${nom}`));

describe('inventaire des fichiers reçus', () => {
  test('classeur avec des éléments non modifiables', () => {
    expect(inventaire(fixture('essai-recu.xlsx'), 'tableur')).toEqual([
      '1 mise en forme conditionnelle', '1 liste déroulante ou règle de validation',
      '1 tableau Excel mis en forme', '1 groupe de commentaires']);
    expect(inventaire(fixture('essai-tableur.xlsx'), 'tableur')).toEqual([]);
  });

  test('documents Word d’essai : rien de particulier', () => {
    expect(inventaire(fixture('essai-complet.docx'), 'texte')).toEqual([]);
    expect(inventaire(fixture('essai-revisions.docx'), 'texte')).toEqual([]);
  });

  test('document Word avec zones de texte, équation, macros', () => {
    const corps = '<w:document><w:txbxContent/><w:txbxContent/><m:oMath/></w:document>';
    const docx = zipSync({ 'word/document.xml': strToU8(corps), 'word/vbaProject.bin': new Uint8Array(3) });
    const elements = inventaire(docx, 'texte');
    expect(elements).toEqual(['des macros', '2 zones de texte', '1 équation']);
    expect(messageAvertissement(elements, 'texte')).toContain('enregistre plutôt une copie');
  });

  test('fichier abîmé', () => {
    expect(inventaire(new Uint8Array([1, 2, 3]), 'texte')).toEqual(['un contenu illisible (le fichier est peut-être abîmé)']);
  });
});

describe('formats à convertir', () => {
  test.each(['Lettre.doc', 'Notes.odt', 'Projet.pages', 'Compta.xls', 'Liste.numbers'])('%s', (nom) => {
    expect(messageConversion(nom)).toMatch(/ne sait pas ouvrir.*Exporter vers/);
  });
  test('.docx et .xlsx s’ouvrent normalement', () => {
    expect(messageConversion('Lettre.docx')).toBeUndefined();
    expect(messageConversion('Budget.xlsx')).toBeUndefined();
  });
});

describe('exporter tout', () => {
  const doc = (nom: string) => ({ nom } as Document);
  test('un .zip avec chaque document, noms en double distingués', () => {
    const zip = archiver([
      { doc: doc('Lettre.docx'), octets: strToU8('a') },
      { doc: doc('Budget.xlsx'), octets: strToU8('b') },
      { doc: doc('lettre.docx'), octets: strToU8('c') },
    ]);
    const contenu = unzipSync(zip);
    expect(Object.keys(contenu).sort()).toEqual(['Budget.xlsx', 'Lettre.docx', 'lettre (2).docx']);
  });
  test('nom de l’archive', () => {
    expect(nomDeLArchive(new Date(2026, 11, 4))).toBe('Essentiel – sauvegarde du 04-12-2026.zip');
  });
});

describe('« Que veux-tu faire ? »', () => {
  const premier = (demande: string, contexte: Parameters<typeof chercherActions>[1] = 'texte') =>
    chercherActions(demande, contexte)[0]?.id;
  test.each([
    ['mettre en gras', 'gras'], ['GRAS', 'gras'], ['souligner', 'souligne'], ['imprimer', 'imprimer'],
    ['pdf', 'imprimer'], ['nouveau tableau', 'nouveau-tableur'], ['nouvelle lettre', 'nouveau-texte'],
    ['revenir en arrière', 'historique'], ['ancienne version', 'historique'], ['sauvegarder', 'enregistrer'],
    ['enregistrer sous', 'enregistrer-copie'], ['ouvrir un fichier', 'ouvrir'], ['annuler', 'annuler'],
    ['exporter tout', 'exporter-tout'], ['liste à puces', 'puces'],
  ])('« %s » → %s', (demande, attendu) => expect(premier(demande)).toBe(attendu));

  test('selon l’endroit : « faire une somme » dans un tableau, pas dans un texte', () => {
    expect(premier('faire une somme', 'tableur')).toBe('somme');
    expect(premier('additionner', 'tableur')).toBe('somme');
    expect(chercherActions('faire une somme', 'texte').map((a) => a.id)).not.toContain('somme');
  });
  test('rien de pertinent : aucune proposition', () => {
    expect(chercherActions('zzz', 'texte')).toEqual([]);
  });
  test('sans rien taper : toutes les actions disponibles', () => {
    expect(chercherActions('', 'accueil').map((a) => a.id)).toEqual(['nouveau-texte', 'nouveau-tableur', 'ouvrir', 'exporter-tout']);
  });
});
