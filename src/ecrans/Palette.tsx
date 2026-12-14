// Barre « Que veux-tu faire ? » (⌘K, ou la loupe sur iPhone/iPad).
import { useEffect, useRef, useState } from 'react';
import { chercherActions, type Action, type Contexte } from '../actions';

export default function Palette({ contexte, onChoisir, onFermer }: {
  contexte: Contexte; onChoisir: (a: Action) => void; onFermer: () => void;
}) {
  const [demande, setDemande] = useState('');
  const [rang, setRang] = useState(0);
  const boite = useRef<HTMLDialogElement>(null);
  const resultats = chercherActions(demande, contexte);

  useEffect(() => { boite.current?.showModal(); }, []);
  useEffect(() => setRang(0), [demande]);

  function choisir(a?: Action) {
    if (!a) return;
    onFermer();
    onChoisir(a);
  }

  return (
    <dialog ref={boite} className="palette" aria-label="Que veux-tu faire ?" onCancel={(e) => { e.preventDefault(); onFermer(); }}
      onClick={(e) => { if (e.target === boite.current) onFermer(); }}>
      <input autoFocus className="palette-champ" placeholder="Que veux-tu faire ? (ex. : nouveau tableau, imprimer)"
        aria-label="Que veux-tu faire ?" value={demande} onChange={(e) => setDemande(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setRang((r) => Math.min(r + 1, resultats.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setRang((r) => Math.max(r - 1, 0)); }
          if (e.key === 'Enter') { e.preventDefault(); choisir(resultats[rang]); }
        }} />
      <ul className="palette-liste" role="listbox" aria-label="Actions proposées">
        {resultats.map((a, i) => (
          <li key={a.id} role="option" aria-selected={i === rang}>
            <button className={i === rang ? 'palette-action choisie' : 'palette-action'} onClick={() => choisir(a)}
              onMouseEnter={() => setRang(i)}>
              <span>{a.libelle}</span>{a.raccourci && <kbd>{a.raccourci}</kbd>}
            </button>
          </li>
        ))}
        {resultats.length === 0 && <li className="vide">Aucune action ne correspond. Essaie d’autres mots.</li>}
      </ul>
    </dialog>
  );
}
