import { useEffect, useState } from 'react';
import { documentsRecents } from '../stockage/documents';
import type { Document } from '../stockage/db';
import { exporterTout, nouveau, ouvrirDocument, ouvrirUnFichier } from '../commandes';
import { dateLisible } from '../texte-simple';
import { IconeArchive, IconeLoupe, IconeOuvrir, IconeTableau, IconeTexte } from './icones';

export default function Accueil({ onChercher }: { onChercher: () => void }) {
  const [recherche, setRecherche] = useState('');
  const [documents, setDocuments] = useState<Document[] | null>(null);

  useEffect(() => {
    let annule = false;
    documentsRecents(recherche).then((d) => { if (!annule) setDocuments(d); });
    return () => { annule = true; };
  }, [recherche]);

  const installable = /iP(hone|ad)/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches;

  return (
    <div className="accueil">
      <header className="barre-haut">
        <h1 className="logo">Essentiel</h1>
        <button className="bouton" onClick={onChercher} aria-label="Que veux-tu faire ?" title="Cherche une action en tapant ce que tu veux faire (⌘K).">
          <IconeLoupe /><span>Que veux-tu faire ?</span>
        </button>
      </header>
      <main className="accueil-contenu">
        <div className="gros-boutons">
          <button className="gros-bouton" onClick={() => nouveau('texte')} title="Crée un document Word vide.">
            <IconeTexte /><span>Nouveau document</span>
          </button>
          <button className="gros-bouton" onClick={() => nouveau('tableur')} title="Crée un tableau Excel vide.">
            <IconeTableau /><span>Nouveau tableau</span>
          </button>
          <button className="gros-bouton" onClick={() => ouvrirUnFichier()} title="Ouvre un fichier .docx ou .xlsx de l’appareil.">
            <IconeOuvrir /><span>Ouvrir un fichier</span>
          </button>
        </div>

        <section aria-labelledby="titre-recents">
          <div className="entete-recents">
            <h2 id="titre-recents">Documents récents</h2>
            <input type="search" className="recherche" placeholder="Rechercher par nom" aria-label="Rechercher un document par nom"
              value={recherche} onChange={(e) => setRecherche(e.target.value)} />
          </div>
          {documents && documents.length === 0 && (
            <p className="vide">{recherche ? 'Aucun document ne porte ce nom.' : 'Aucun document pour l’instant. Crée-en un ou ouvre un fichier.'}</p>
          )}
          <ul className="liste-documents">
            {documents?.map((d) => (
              <li key={d.id}>
                <button className="ligne-document" onClick={() => ouvrirDocument(d.id)}>
                  {d.type === 'texte' ? <IconeTexte /> : <IconeTableau />}
                  <span className="nom-document">{d.nom}</span>
                  <span className="type-document">{d.type === 'texte' ? 'Texte' : 'Tableau'}</span>
                  <span className="date-document">{dateLisible(d.modifieLe)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <footer className="pied-accueil">
          <button className="bouton" onClick={() => exporterTout()} title="Enregistre tous tes documents dans un seul fichier .zip, pour faire une sauvegarde.">
            <IconeArchive /><span>Exporter tout</span>
          </button>
          {installable && (
            <p className="astuce">Pour installer Essentiel : touche Partager, puis « Sur l’écran d’accueil ».</p>
          )}
          <p className="astuce">
            Tes documents restent sur cet appareil. Logiciel libre (AGPL-3.0) :{' '}
            <a href="https://github.com/Paul5489/essentiel" target="_blank" rel="noreferrer">code source</a>.
          </p>
        </footer>
      </main>
    </div>
  );
}
