// Éditeur de texte : SuperDoc 1 (jamais la version 2, voir CLAUDE.md), statistiques coupées, correcteur français.
// Barre d'outils provisoire : la vraie arrive à l'étape 3.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { SuperDoc } from 'superdoc';
import { createSuperDocUI } from 'superdoc/ui';
import 'superdoc/style.css';
import { fournisseurFrancais } from './correcteur';
import type { ApiEditeur, ProprietesEditeur } from '../ecrans/editeur';
import './texte.css';

const MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
type Vue = 'print' | 'web';

const BOUTONS: { id: string; libelle: string; aide: string; commande: string }[] = [
  { id: 'gras', libelle: 'Gras', aide: 'Met le texte sélectionné en gras (⌘B).', commande: 'bold' },
  { id: 'italique', libelle: 'Italique', aide: 'Penche le texte sélectionné (⌘I).', commande: 'italic' },
  { id: 'souligne', libelle: 'Souligné', aide: 'Souligne le texte sélectionné (⌘U).', commande: 'underline' },
  { id: 'puces', libelle: 'Puces', aide: 'Transforme les lignes en liste à puces.', commande: 'bullet-list' },
  { id: 'annuler', libelle: 'Annuler', aide: 'Annule la dernière modification (⌘Z).', commande: 'undo' },
  { id: 'retablir', libelle: 'Rétablir', aide: 'Refait ce qui vient d’être annulé (⌘⇧Z).', commande: 'redo' },
];

export default forwardRef<ApiEditeur, ProprietesEditeur>(function EditeurTexte({ octets, onModifie, onPret }, ref) {
  const hote = useRef<HTMLDivElement>(null);
  const instance = useRef<any>(null);
  const ui = useRef<any>(null);
  const contenu = useRef<Uint8Array | undefined>(octets);
  const rappels = useRef({ onModifie, onPret });
  rappels.current = { onModifie, onPret };
  const [vue, setVue] = useState<Vue>(() => (innerWidth < 700 ? 'web' : 'print'));

  async function exporter(): Promise<Uint8Array> {
    const blob: Blob = await instance.current.export({ triggerDownload: false, commentsType: 'external' });
    return new Uint8Array(await blob.arrayBuffer());
  }

  useEffect(() => {
    const zone = document.createElement('div');
    hote.current!.replaceChildren(zone);
    const neuf = !contenu.current;
    instance.current = new SuperDoc({
      selector: zone,
      ...(contenu.current ? { document: new File([contenu.current as BlobPart], 'document.docx', { type: MIME }) } : {}),
      documentMode: 'editing',
      viewOptions: { layout: vue },
      telemetry: { enabled: false },
      proofing: { enabled: true, provider: fournisseurFrancais, defaultLanguage: 'fr-FR', timeoutMs: 30_000 },
      user: { name: 'Moi', email: 'moi@essentiel.invalid' },
      onEditorUpdate: () => rappels.current.onModifie(),
      onReady: () => {
        rappels.current.onPret?.();
        if (neuf) rappels.current.onModifie(); // un document neuf est gardé tout de suite
      },
    } as never);
    ui.current = createSuperDocUI({ superdoc: instance.current });
    return () => {
      try { ui.current?.destroy?.(); } catch { /* déjà détruit */ }
      try { instance.current?.destroy?.(); } catch { /* déjà détruit */ }
    };
  }, [vue]);

  async function changerVue() {
    contenu.current = await exporter(); // pas de changement de vue « à chaud » dans SuperDoc
    setVue((v) => (v === 'print' ? 'web' : 'print'));
  }

  function executer(id: string): boolean {
    const bouton = BOUTONS.find((b) => b.id === id);
    if (bouton) { ui.current?.toolbar?.execute?.(bouton.commande); return true; }
    if (id === 'imprimer') { print(); return true; }
    if (id === 'vue') { void changerVue(); return true; }
    return false;
  }

  useImperativeHandle(ref, () => ({ exporter, executer }));

  return (
    <div className="editeur-texte">
      <div className="barre-outils" role="toolbar" aria-label="Mise en forme">
        {BOUTONS.map((b) => (
          <button key={b.id} className="bouton" title={b.aide} onMouseDown={(e) => e.preventDefault()}
            onClick={() => executer(b.id)}>{b.libelle}</button>
        ))}
        <button className="bouton" title="Imprime le document ou l’enregistre en PDF (⌘P)." onClick={() => print()}>Imprimer</button>
        <button className="bouton" title="Passe des pages A4 à un affichage adapté à l’écran, et inversement."
          onClick={changerVue}>{vue === 'print' ? 'Vue : Pages' : 'Vue : Lecture'}</button>
      </div>
      <div ref={hote} className={vue === 'web' ? 'zone-texte lecture' : 'zone-texte'} />
    </div>
  );
});
