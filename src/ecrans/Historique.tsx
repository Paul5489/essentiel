import { useEffect, useState } from 'react';
import { listerVersions } from '../stockage/documents';
import type { Version } from '../stockage/db';
import { dateLisible } from '../texte-simple';
import { demander } from './dialogue';

const MOTIFS: Record<Version['motif'], string> = {
  'ouverture': 'Fichier d’origine, tel qu’il a été ouvert',
  'création': 'Création du document',
  'enregistrement': 'Enregistré dans un fichier',
  'automatique': 'Sauvegarde automatique',
  'avant restauration': 'Avant le retour à une ancienne version',
};

export default function Historique({ docId, onRestaurer, onFermer }: {
  docId: string; onRestaurer: (num: number) => Promise<void>; onFermer: () => void;
}) {
  const [versions, setVersions] = useState<Version[]>();
  useEffect(() => { listerVersions(docId).then(setVersions); }, [docId]);

  async function restaurer(v: Version) {
    const choix = await demander({
      titre: 'Revenir à cette version ?',
      message: `Le document reprendra son état du ${dateLisible(v.creeLe)}. Son état actuel est gardé dans l’historique : tu pourras y revenir.`,
      boutons: [{ id: 'non', libelle: 'Annuler' }, { id: 'oui', libelle: 'Revenir à cette version', principal: true }],
    });
    if (choix === 'oui') await onRestaurer(v.num!);
  }

  return (
    <aside className="panneau" aria-labelledby="titre-historique">
      <div className="panneau-entete">
        <h2 id="titre-historique">Historique des versions</h2>
        <button className="bouton" onClick={onFermer}>Fermer</button>
      </div>
      <p className="aide">Les 20 dernières versions. Une version est gardée à l’ouverture d’un fichier, à chaque enregistrement et toutes les 10 minutes de travail.</p>
      {versions?.length === 0 && <p className="vide">Pas encore de version : elles apparaissent dès la première modification.</p>}
      <ul className="liste-versions">
        {versions?.map((v, i) => (
          <li key={v.num}>
            <div>
              <strong>{dateLisible(v.creeLe)}</strong>
              <span className="motif">{MOTIFS[v.motif]}{i === 0 ? ' (la plus récente)' : ''}</span>
            </div>
            <button className="bouton" onClick={() => restaurer(v)}>Revenir à cette version</button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
