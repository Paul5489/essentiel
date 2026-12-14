// Éditeur de tableau provisoire (la vraie grille arrive à l'étape 8) : formules en français, calcul par HyperFormula 3.5.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Cell, Column, Workbook, Worksheet } from 'documonster/excel';
import { adresse, annuler, classeurVide, enregistrer, formule, ouvrir, retablir, saisir, valeur, type Classeur } from './classeur';
import { afficher, estFormatDate } from './affichage';
import type { ApiEditeur, ProprietesEditeur } from '../ecrans/editeur';
import './tableur.css';

const lettre = (col: number) => adresse(0, col).replace(/\d+$/, '');
const couleur = (argb?: string) => (argb && argb.length === 8 ? `#${argb.slice(2)}` : undefined);

export default forwardRef<ApiEditeur, ProprietesEditeur>(function EditeurTableur({ octets, onModifie, onPret }, ref) {
  const [classeur, setClasseur] = useState<Classeur>();
  const [feuille, setFeuille] = useState('');
  const [selection, setSelection] = useState('A1');
  const [saisie, setSaisie] = useState('');
  const [, setVersion] = useState(0);
  const champ = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let annule = false;
    (async () => {
      const neuf = !octets;
      const c = await ouvrir(octets ?? (await classeurVide()));
      if (annule) return;
      setClasseur(c);
      setFeuille(c.feuilles[0]);
      setSaisie(texteDeSaisie(c, c.feuilles[0], 'A1'));
      onPret?.();
      if (neuf) onModifie();
    })();
    return () => { annule = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function texteDeSaisie(c: Classeur, f: string, a: string) {
    const fx = formule(c, f, a);
    if (fx) return fx;
    const v = valeur(c, f, a);
    const format = Cell.getNumFmt(Workbook.getWorksheet(c.wb, f)!, a) ?? '';
    if (typeof v === 'number') return estFormatDate(format) ? afficher(v, 'dd/mm/yyyy') : afficher(v, format.includes('%') ? '0.##########%' : 'General');
    return v === null ? '' : afficher(v);
  }

  function choisir(a: string, f = feuille) {
    setSelection(a);
    if (classeur) setSaisie(texteDeSaisie(classeur, f, a));
  }

  function deplacer(lignes: number, colonnes: number) {
    const [, col, ligne] = selection.match(/^([A-Z]+)(\d+)$/)!;
    const numCol = [...col].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
    choisir(adresse(Math.max(0, Number(ligne) - 1 + lignes), Math.max(0, numCol + colonnes)));
  }

  function valider(lignes = 1, colonnes = 0) {
    if (!classeur) return;
    saisir(classeur, feuille, selection, saisie);
    setVersion((v) => v + 1);
    onModifie();
    deplacer(lignes, colonnes);
  }

  function rafraichir() {
    setVersion((v) => v + 1);
    if (classeur) setSaisie(texteDeSaisie(classeur, feuille, selection));
    onModifie();
  }

  useImperativeHandle(ref, () => ({
    exporter: () => enregistrer(classeur!),
    executer: (id) => {
      if (!classeur) return false;
      if (id === 'annuler') { if (annuler(classeur)) rafraichir(); return true; }
      if (id === 'retablir') { if (retablir(classeur)) rafraichir(); return true; }
      if (id === 'somme') { setSaisie('=SOMME()'); setTimeout(() => { champ.current?.focus(); champ.current?.setSelectionRange(7, 7); }); return true; }
      return false;
    },
  }), [classeur, feuille, selection]);

  if (!classeur) return <div className="chargement" role="status">Ouverture du tableau…</div>;
  const ws = Workbook.getWorksheet(classeur.wb, feuille)!;
  const dim = Worksheet.getDimensions(ws);
  const nbLignes = Math.max((dim?.bottom ?? 0) + 10, 40);
  const nbColonnes = Math.min(Math.max((dim?.right ?? 0) + 3, 10), 26);

  return (
    <div className="editeur-tableur">
      <div className="formule">
        <span className="nom-cellule" aria-label="Cellule choisie">{selection}</span>
        <input ref={champ} aria-label="Barre de formule" value={saisie} autoCapitalize="off" autoCorrect="off" spellCheck={false}
          onChange={(e) => setSaisie(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); valider(e.shiftKey ? -1 : 1, 0); }
            else if (e.key === 'Tab') { e.preventDefault(); valider(0, e.shiftKey ? -1 : 1); }
            else if (e.key === 'Escape') setSaisie(texteDeSaisie(classeur, feuille, selection));
          }} />
        <button className="bouton" onClick={() => valider()}>OK</button>
      </div>
      <div className="grille">
        <table>
          <thead>
            <tr><th />{Array.from({ length: nbColonnes }, (_, col) => {
              const largeur = Column.getWidth(ws, lettre(col));
              return <th key={col} style={{ minWidth: largeur ? Math.round(largeur * 7 + 5) : 72 }}>{lettre(col)}</th>;
            })}</tr>
          </thead>
          <tbody>
            {Array.from({ length: nbLignes }, (_, l) => (
              <tr key={l}>
                <th>{l + 1}</th>
                {Array.from({ length: nbColonnes }, (_, col) => {
                  const a = adresse(l, col);
                  const v = valeur(classeur, feuille, a);
                  const police = Cell.getFont(ws, a);
                  const fond = Cell.getFill(ws, a) as { pattern?: string; fgColor?: { argb?: string } } | undefined;
                  const aligne = Cell.getAlignment(ws, a)?.horizontal;
                  return (
                    <td key={col} data-cellule={a} className={a === selection ? 'choisie' : undefined}
                      onClick={() => { choisir(a); champ.current?.focus(); }}
                      style={{
                        fontWeight: police?.bold ? 700 : undefined,
                        fontStyle: police?.italic ? 'italic' : undefined,
                        color: couleur(police?.color?.argb),
                        background: fond?.pattern === 'solid' ? couleur(fond.fgColor?.argb) : undefined,
                        textAlign: aligne === 'center' ? 'center' : aligne === 'right' || (typeof v === 'number' && aligne !== 'left') ? 'right' : undefined,
                      }}>
                      {afficher(v, Cell.getNumFmt(ws, a))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {classeur.feuilles.length > 1 && (
        <nav className="onglets" aria-label="Feuilles">
          {classeur.feuilles.map((f) => (
            <button key={f} className={f === feuille ? 'onglet actif' : 'onglet'} onClick={() => { setFeuille(f); choisir('A1', f); }}>{f}</button>
          ))}
        </nav>
      )}
    </div>
  );
});
