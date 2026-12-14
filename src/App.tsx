// Coquille de l'appli : accueil ou document (adresse #/doc/<id>), barre « Que veux-tu faire ? »,
// mise à jour proposée, fichiers ouverts par un double-clic dans le Finder (Chrome/Edge).
import { useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import Accueil from './ecrans/Accueil';
import EcranDocument, { type ApiEcranDocument } from './ecrans/EcranDocument';
import Palette from './ecrans/Palette';
import { Dialogues } from './ecrans/dialogue';
import { aller, exporterTout, importerFichier, nouveau, ouvrirDocument, ouvrirUnFichier } from './commandes';
import type { Action, Contexte } from './actions';

type Route = { ecran: 'accueil' } | { ecran: 'document'; id: string };
const lireRoute = (): Route => {
  const m = location.hash.match(/^#\/doc\/([\w-]+)$/);
  return m ? { ecran: 'document', id: m[1] } : { ecran: 'accueil' };
};

type FileLaunchParams = { files: FileSystemFileHandle[] };
declare global { interface Window { launchQueue?: { setConsumer: (f: (p: FileLaunchParams) => void) => void } } }

export default function App() {
  const [route, setRoute] = useState<Route>(lireRoute);
  const [palette, setPalette] = useState(false);
  const [contexte, setContexte] = useState<Contexte>('accueil');
  const ecran = useRef<ApiEcranDocument>(null);
  const { needRefresh: [miseAJour], updateServiceWorker } = useRegisterSW();

  useEffect(() => {
    const changer = async () => {
      await ecran.current?.quitter(); // rien n'est perdu en changeant d'écran
      setRoute(lireRoute());
    };
    addEventListener('hashchange', changer);
    return () => removeEventListener('hashchange', changer);
  }, []);

  useEffect(() => { if (route.ecran === 'accueil') setContexte('accueil'); }, [route]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(true); }
    };
    addEventListener('keydown', touche);
    return () => removeEventListener('keydown', touche);
  }, []);

  useEffect(() => {
    window.launchQueue?.setConsumer(async ({ files }) => {
      for (const poignee of files ?? []) {
        const id = await importerFichier(await poignee.getFile(), poignee);
        if (id) ouvrirDocument(id);
      }
    });
  }, []);

  function choisir(a: Action) {
    switch (a.id) {
      case 'nouveau-texte': void nouveau('texte'); break;
      case 'nouveau-tableur': void nouveau('tableur'); break;
      case 'ouvrir': void ouvrirUnFichier(); break;
      case 'exporter-tout': void exporterTout(); break;
      case 'accueil': aller('#/'); break;
      default: ecran.current?.executer(a.id);
    }
  }

  return (
    <div className="appli">
      {miseAJour && (
        <div className="bandeau mise-a-jour" role="status">
          <span>Une nouvelle version d’Essentiel est disponible.</span>
          <button className="bouton principal" onClick={() => updateServiceWorker(true)}>Mettre à jour</button>
        </div>
      )}
      {route.ecran === 'accueil'
        ? <Accueil onChercher={() => setPalette(true)} />
        : <EcranDocument key={route.id} ref={ecran} id={route.id} onChercher={() => setPalette(true)} onType={setContexte} />}
      {palette && <Palette contexte={contexte} onChoisir={choisir} onFermer={() => setPalette(false)} />}
      <Dialogues />
    </div>
  );
}
