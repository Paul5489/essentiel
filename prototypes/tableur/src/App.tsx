import { useEffect, useRef, useState } from 'react';
import { Cell, Column, Workbook, Worksheet } from 'documonster/excel';
import { adresse, ajouterGraphique, dessinGraphique, enregistrer, formule, inventaire, ouvrir, saisir, titreGraphique, valeur, type Classeur } from './classeur';
import { afficher, estFormatDate } from './affichage';

declare global { interface Window { __essai?: { pret: boolean; erreurs: string[] } } }
const lettre = (col: number) => adresse(0, col).replace(/\d+$/, '');
const couleur = (argb?: string) => (argb && argb.length === 8 ? `#${argb.slice(2)}` : undefined);

export default function App() {
  const classeur = useRef<Classeur | null>(null);
  const [nom, setNom] = useState('');
  const [feuille, setFeuille] = useState('');
  const [selection, setSelection] = useState('A1');
  const [saisie, setSaisie] = useState('');
  const [version, setVersion] = useState(0);
  const [alertes, setAlertes] = useState<string[]>([]);
  const [dessin, setDessin] = useState<string>();
  const [numeroGraphique, setNumeroGraphique] = useState(0);
  const [etat, setEtat] = useState('Aucun classeur ouvert');
  const champ = useRef<HTMLInputElement>(null);

  useEffect(() => {
    window.__essai = { pret: false, erreurs: [] };
    addEventListener('securitypolicyviolation', (e) => window.__essai!.erreurs.push(`verrou: ${e.blockedURI}`));
  }, []);

  async function charger(octets: Uint8Array, nomFichier: string) {
    window.__essai!.pret = false;
    const t0 = performance.now();
    const c = await ouvrir(octets);
    classeur.current = c;
    setNom(nomFichier);
    setFeuille(c.feuilles[0]);
    setAlertes(await inventaire(octets));
    choisir('A1', c, c.feuilles[0]);
    setNumeroGraphique(0);
    setDessin(await dessinGraphique(c, c.feuilles[0]));
    setEtat(`Ouvert et calculé en ${Math.round(performance.now() - t0)} ms`);
    setVersion((v) => v + 1);
    window.__essai!.pret = true;
  }

  async function ouvrirEssai(nomEssai: string) {
    const r = await fetch(`${import.meta.env.BASE_URL}essais/${nomEssai}`);
    await charger(new Uint8Array(await r.arrayBuffer()), nomEssai);
  }

  function texteDeSaisie(c: Classeur, f: string, a: string) {
    const fx = formule(c, f, a);
    if (fx) return fx;
    const v = valeur(c, f, a);
    const format = Cell.getNumFmt(Workbook.getWorksheet(c.wb, f)!, a) ?? '';
    if (typeof v === 'number') return estFormatDate(format) ? afficher(v, 'dd/mm/yyyy') : afficher(v, format.includes('%') ? '0.##########%' : 'General');
    return v === null ? '' : afficher(v);
  }

  function choisir(a: string, c = classeur.current!, f = feuille) {
    setSelection(a);
    setSaisie(texteDeSaisie(c, f, a));
  }

  async function valider() {
    const c = classeur.current;
    if (!c) return;
    saisir(c, feuille, selection, saisie);
    setDessin(await dessinGraphique(c, feuille, numeroGraphique));
    setVersion((v) => v + 1);
    const [, col, ligne] = selection.match(/^([A-Z]+)(\d+)$/)!;
    choisir(`${col}${Number(ligne) + 1}`);
  }

  async function telecharger() {
    const c = classeur.current;
    if (!c) return;
    const octets = await enregistrer(c);
    const fichier = new File([octets as BlobPart], nom.replace(/\.xlsx$/i, '') + ' (Essentiel).xlsx',
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const lien = document.createElement('a');
    lien.href = URL.createObjectURL(fichier);
    lien.download = fichier.name;
    lien.click();
    setTimeout(() => URL.revokeObjectURL(lien.href), 10_000);
    setEtat(`Enregistré : ${fichier.name} (${Math.round(fichier.size / 1024)} Ko)`);
  }

  async function graphiqueDesTotaux() {
    const c = classeur.current;
    if (!c || feuille !== 'Budget') return setEtat('Le bouton « Graphique » marche sur la feuille Budget de l’essai.');
    ajouterGraphique(c, 'Budget', 'pie', 'Répartition des dépenses', 'A4:A8', 'E4:E8', 'G20:N34');
    setNumeroGraphique(1);
    setDessin(await dessinGraphique(c, 'Budget', 1));
    setEtat('Camembert ajouté (il sera dans le fichier enregistré)');
  }

  const c = classeur.current;
  const ws = c && feuille ? Workbook.getWorksheet(c.wb, feuille) : undefined;
  const dim = ws ? Worksheet.getDimensions(ws) : undefined;
  const nbLignes = Math.max((dim?.bottom ?? 0) + 5, 30);
  const nbColonnes = Math.min(Math.max((dim?.right ?? 0) + 2, 8), 26);

  return (
    <div className="appli" data-version={version}>
      <header className="barre" role="toolbar" aria-label="Barre d’outils">
        <label className="bouton" title="Ouvre un fichier .xlsx de l’appareil.">Ouvrir
          <input type="file" accept=".xlsx" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) await charger(new Uint8Array(await f.arrayBuffer()), f.name);
          }} />
        </label>
        <button className="bouton" onClick={() => ouvrirEssai('essai-tableur.xlsx')} title="Ouvre le budget d’essai.">Essai budget</button>
        <button className="bouton" onClick={() => ouvrirEssai('essai-recu.xlsx')} title="Ouvre un fichier « reçu » avec des éléments non gérés.">Essai reçu</button>
        <button className="bouton" onClick={graphiqueDesTotaux} disabled={!c} title="Ajoute un camembert des totaux.">Graphique</button>
        <button className="bouton" onClick={telecharger} disabled={!c} title="Télécharge le classeur au format Excel.">Enregistrer</button>
      </header>
      <p className="etat" role="status">{nom && <strong>{nom} — </strong>}{etat}</p>
      {alertes.length > 0 && (
        <div className="alerte" role="alert">
          Ce fichier contient {alertes.join(', ')}. Ils sont <strong>conservés</strong> à l’enregistrement, mais ne
          peuvent pas être modifiés dans Essentiel.
        </div>
      )}
      <div className="formule">
        <span className="nom-cellule">{selection}</span>
        <input ref={champ} aria-label="Barre de formule" value={saisie} disabled={!c}
          onChange={(e) => setSaisie(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); valider(); } }} />
        <button className="bouton" onClick={valider} disabled={!c}>OK</button>
      </div>
      <main className="grille">
        {ws && c && (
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
                    const v = valeur(c, feuille, a);
                    const police = Cell.getFont(ws, a);
                    const fond = Cell.getFill(ws, a) as { pattern?: string; fgColor?: { argb?: string } } | undefined;
                    const aligne = Cell.getAlignment(ws, a)?.horizontal;
                    return (
                      <td key={col} data-cellule={a} className={a === selection ? 'choisie' : undefined}
                        onClick={() => { choisir(a); champ.current?.focus(); }}
                        style={{
                          fontWeight: police?.bold ? 700 : undefined,
                          color: couleur(police?.color?.argb),
                          background: fond?.pattern === 'solid' ? couleur(fond.fgColor?.argb) : undefined,
                          textAlign: aligne === 'center' ? 'center' : typeof v === 'number' ? 'right' : undefined,
                        }}>
                        {afficher(v, Cell.getNumFmt(ws, a))}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </main>
      {c && (
        <nav className="onglets" aria-label="Feuilles">
          {c.feuilles.map((f) => (
            <button key={f} className={f === feuille ? 'onglet actif' : 'onglet'}
              onClick={async () => { setFeuille(f); choisir('A1', c, f); setNumeroGraphique(0); setDessin(await dessinGraphique(c, f)); }}>{f}</button>
          ))}
        </nav>
      )}
      {dessin && (
        <figure className="dessin">
          {c && <figcaption>{titreGraphique(c, feuille, numeroGraphique)}</figcaption>}
          <img alt="Graphique de la feuille" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(dessin)}`} />
        </figure>
      )}
    </div>
  );
}
