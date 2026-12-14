// Fenêtres de dialogue : `demander({...})` renvoie l'identifiant du bouton choisi (undefined si fermé).
// Un bouton peut porter une `action` exécutée pendant le toucher lui-même (nécessaire pour le menu Partager d'iOS).
import { useEffect, useRef, useSyncExternalStore } from 'react';

export type Bouton = { id: string; libelle: string; principal?: boolean; action?: () => void };
type Demande = { titre: string; message: string; boutons: Bouton[]; resoudre: (id?: string) => void };

let courante: Demande | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((f) => f());

export function demander(options: Omit<Demande, 'resoudre'>): Promise<string | undefined> {
  courante?.resoudre(undefined);
  return new Promise((resoudre) => {
    courante = { ...options, resoudre: (id) => { courante = null; prevenir(); resoudre(id); } };
    prevenir();
  });
}

export const informer = (titre: string, message: string) => demander({ titre, message, boutons: [{ id: 'ok', libelle: 'J’ai compris', principal: true }] });

export function Dialogues() {
  const d = useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f); }, () => courante);
  const boite = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (d && boite.current && !boite.current.open) boite.current.showModal();
    if (!d && boite.current?.open) boite.current.close();
  }, [d]);
  return (
    <dialog ref={boite} className="dialogue" aria-labelledby="dialogue-titre" onCancel={(e) => { e.preventDefault(); d?.resoudre(undefined); }}>
      {d && (
        <>
          <h2 id="dialogue-titre">{d.titre}</h2>
          <p>{d.message}</p>
          <div className="dialogue-boutons">
            {d.boutons.map((b) => (
              <button key={b.id} className={b.principal ? 'bouton principal' : 'bouton'} autoFocus={b.principal}
                onClick={() => { b.action?.(); d.resoudre(b.id); }}>{b.libelle}</button>
            ))}
          </div>
        </>
      )}
    </dialog>
  );
}
