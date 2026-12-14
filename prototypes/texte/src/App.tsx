import { useEffect, useRef, useState } from 'react';
import { SuperDoc } from 'superdoc';
import { createSuperDocUI } from 'superdoc/ui';
import 'superdoc/style.css';
import { fournisseurFrancais, mesures } from './correcteur';

const TYPE_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
// Pour prouver que le verrou réseau marche : ?telemetrie=1 réactive les statistiques de SuperDoc.
const TELEMETRIE = new URLSearchParams(location.search).has('telemetrie');

type Bouton = { id: string; libelle: string; aide: string; commande: string };
const MISE_EN_FORME: Bouton[] = [
  { id: 'gras', libelle: 'Gras', aide: 'Met le texte sélectionné en gras.', commande: 'bold' },
  { id: 'italique', libelle: 'Italique', aide: 'Penche le texte sélectionné.', commande: 'italic' },
  { id: 'souligne', libelle: 'Souligné', aide: 'Souligne le texte sélectionné.', commande: 'underline' },
  { id: 'puces', libelle: 'Puces', aide: 'Transforme les lignes en liste à puces.', commande: 'bullet-list' },
  { id: 'annuler', libelle: 'Annuler', aide: 'Annule la dernière modification.', commande: 'undo' },
  { id: 'retablir', libelle: 'Rétablir', aide: 'Refait ce qui vient d’être annulé.', commande: 'redo' },
];

declare global {
  interface Window { __essai?: { pret: boolean; pages: () => number; erreurs: string[]; mesures: typeof mesures } }
}

export default function App() {
  const hote = useRef<HTMLDivElement>(null);
  const instance = useRef<any>(null);
  const ui = useRef<any>(null);
  const dernier = useRef<File | null>(null);
  const [etat, setEtat] = useState('Aucun document ouvert');
  const [nom, setNom] = useState('');
  const [aDernier, setADernier] = useState(false);
  // « Pages » = mise en page A4 comme Word ; « Lecture » = texte qui s'adapte à la largeur (petit écran).
  const vueDemandee = new URLSearchParams(location.search).get('vue');
  const vue = useRef<'print' | 'web'>(vueDemandee === 'pages' ? 'print' : vueDemandee === 'lecture' ? 'web' : innerWidth < 700 ? 'web' : 'print');
  const [libelleVue, setLibelleVue] = useState(vue.current);
  const fichierOuvert = useRef<File | null>(null);

  useEffect(() => {
    window.__essai = { pret: false, pages: () => document.querySelectorAll('.superdoc-page').length, erreurs: [], mesures };
    addEventListener('securitypolicyviolation', (e) => window.__essai!.erreurs.push(`verrou: ${e.blockedURI}`));
    return () => fermer();
  }, []);

  function fermer() {
    try { ui.current?.destroy?.(); } catch { /* rien */ }
    try { instance.current?.destroy?.(); } catch { /* rien */ }
    ui.current = null;
    instance.current = null;
  }

  function ouvrir(fichier: File) {
    fermer();
    fichierOuvert.current = fichier;
    window.__essai!.pret = false;
    const zone = document.createElement('div');
    zone.id = 'editeur';
    hote.current!.replaceChildren(zone);
    setNom(fichier.name);
    setEtat('Ouverture…');
    const t0 = performance.now();
    instance.current = new SuperDoc({
      selector: zone,
      document: fichier,
      documentMode: 'editing',
      viewOptions: { layout: vue.current },
      telemetry: { enabled: TELEMETRIE },
      proofing: { enabled: true, provider: fournisseurFrancais, defaultLanguage: 'fr-FR', timeoutMs: 30_000 },
      user: { name: 'Moi', email: 'moi@exemple.invalid' },
      onReady: () => {
        window.__essai!.pret = true;
        setEtat(`Prêt (ouvert en ${Math.round(performance.now() - t0)} ms)`);
      },
      onException: ({ error }: any) => {
        window.__essai!.erreurs.push(String(error?.message ?? error));
        setEtat(`Erreur : ${error?.message ?? error}`);
      },
    } as any);
    ui.current = createSuperDocUI({ superdoc: instance.current });
  }

  async function ouvrirEssai(nomEssai: string) {
    const reponse = await fetch(`${import.meta.env.BASE_URL}essais/${nomEssai}`);
    ouvrir(new File([await reponse.blob()], nomEssai, { type: TYPE_DOCX }));
  }

  async function exporter(): Promise<File | null> {
    if (!instance.current) return null;
    const blob: Blob = await instance.current.export({ triggerDownload: false, commentsType: 'external' });
    const fichier = new File([blob], nom.replace(/\.docx$/i, '') + ' (Essentiel).docx', { type: TYPE_DOCX });
    dernier.current = fichier;
    setADernier(true);
    return fichier;
  }

  async function changerVue() {
    vue.current = vue.current === 'print' ? 'web' : 'print';
    setLibelleVue(vue.current);
    if (!instance.current || !fichierOuvert.current) return;
    // Pas de changement de vue « à chaud » dans SuperDoc : on rouvre le contenu actuel dans l'autre vue.
    const blob: Blob = await instance.current.export({ triggerDownload: false, commentsType: 'external' });
    ouvrir(new File([blob], fichierOuvert.current.name, { type: TYPE_DOCX }));
  }

  async function enregistrer() {
    const fichier = await exporter();
    if (!fichier) return;
    const lien = document.createElement('a');
    lien.href = URL.createObjectURL(fichier);
    lien.download = fichier.name;
    lien.click();
    setTimeout(() => URL.revokeObjectURL(lien.href), 10_000);
    setEtat(`Enregistré : ${fichier.name} (${Math.round(fichier.size / 1024)} Ko)`);
  }

  async function partager() {
    const fichier = await exporter();
    if (!fichier) return;
    if (navigator.canShare?.({ files: [fichier] })) {
      try { await navigator.share({ files: [fichier] }); setEtat('Partagé'); } catch { setEtat('Partage annulé'); }
    } else {
      setEtat('« Partager » n’est pas disponible ici (il faut le https) : utilise « Enregistrer ».');
    }
  }

  return (
    <div className="appli">
      <header className="barre" role="toolbar" aria-label="Barre d’outils">
        <label className="bouton" title="Ouvre un fichier .docx de l’appareil.">
          Ouvrir
          <input type="file" accept=".docx" hidden onChange={(e) => e.target.files?.[0] && ouvrir(e.target.files[0])} />
        </label>
        <button className="bouton" title="Ouvre le document d’essai complet." onClick={() => ouvrirEssai('essai-complet.docx')}>Essai</button>
        <button className="bouton" title="Ouvre le document d’essai avec commentaire et modifications suivies." onClick={() => ouvrirEssai('essai-revisions.docx')}>Essai révisions</button>
        <span className="separateur" />
        {MISE_EN_FORME.map((b) => (
          <button key={b.id} className="bouton" title={b.aide} data-commande={b.commande}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => ui.current?.toolbar?.execute?.(b.commande)}>{b.libelle}</button>
        ))}
        <span className="separateur" />
        <button className="bouton" title="Télécharge le document au format Word." onClick={enregistrer}>Enregistrer</button>
        <button className="bouton" title="Envoie le document vers une autre appli (Fichiers, Mail…)." onClick={partager}>Partager</button>
        <button className="bouton" title="Rouvre le dernier fichier enregistré, pour vérifier qu’il n’a rien perdu." disabled={!aDernier}
          onClick={() => dernier.current && ouvrir(dernier.current)}>Rouvrir</button>
        <button className="bouton" title="Imprime le document ou l’enregistre en PDF." onClick={() => window.print()}>Imprimer / PDF</button>
        <button className="bouton" title="Passe de l’affichage en pages A4 à un affichage qui s’adapte à l’écran, et inversement."
          onClick={changerVue}>{libelleVue === 'print' ? 'Vue : Pages' : 'Vue : Lecture'}</button>
      </header>
      <p className="etat" role="status">{nom && <strong>{nom} — </strong>}{etat}</p>
      <main ref={hote} className={libelleVue === 'web' ? 'document lecture' : 'document'} />
    </div>
  );
}
