// Fournisseur de correction pour SuperDoc (« proofing ») : délègue au Web Worker, chargé à la première demande.
let travailleur: Worker | null = null;
let suivant = 0;
const enAttente = new Map<number, (issues: unknown[]) => void>();

function demarrer() {
  if (travailleur) return travailleur;
  travailleur = new Worker(new URL('./correcteur.worker.ts', import.meta.url), { type: 'module' });
  const base = new URL(`${import.meta.env.BASE_URL}dictionnaires/`, location.href).href;
  travailleur.postMessage({ type: 'init', aff: `${base}fr.aff`, dic: `${base}fr.dic` });
  travailleur.onmessage = (e) => { enAttente.get(e.data.id)?.(e.data.issues); enAttente.delete(e.data.id); };
  return travailleur;
}

export const fournisseurFrancais = {
  id: 'nspell-fr',
  getCapabilities: () => ({ issueKinds: ['spelling'], supportsSuggestions: true, requiresNetwork: false }),
  check: (requete: { segments: { id: string; text: string }[]; maxSuggestions?: number }) =>
    new Promise<{ issues: unknown[] }>((resoudre) => {
      const id = ++suivant;
      enAttente.set(id, (issues) => resoudre({ issues }));
      demarrer().postMessage({ id, segments: requete.segments.map((s) => ({ id: s.id, text: s.text })), max: requete.maxSuggestions ?? 5 });
    }),
};
