// Écran d'un document : éditeur (chargé à la demande), sauvegarde automatique, enregistrement, historique.
import { forwardRef, lazy, Suspense, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Document, TypeDocument } from '../stockage/db';
import {
  ajouterVersion, lireContenu, lireDocument, marquerOuvert, modifierDocument, restaurerVersion, sauvegarder,
} from '../stockage/documents';
import { ecrireDansLeFichier, enregistrementDirectPossible, fichierDepuis, MIME } from '../fichiers/fichiers';
import { messageAvertissement } from '../fichiers/inventaire';
import { aller, enregistrerAvecRepli } from '../commandes';
import { dateLisible } from '../texte-simple';
import { demander, informer } from './dialogue';
import Historique from './Historique';
import type { ApiEditeur } from './editeur';
import { IconeCopie, IconeEnregistrer, IconeHistorique, IconeLoupe, IconeRetour } from './icones';

const EditeurTexte = lazy(() => import('../texte/EditeurTexte'));
const EditeurTableur = lazy(() => import('../tableur/EditeurTableur'));
const DELAI_SAUVEGARDE = 2000;

export type ApiEcranDocument = { executer: (id: string) => boolean; quitter: () => Promise<void> };

export function nomDeCopie(nom: string) {
  const [, base, ext] = nom.match(/^(.*?)(\.[^.]+)?$/)!;
  return `${base} (copie)${ext ?? ''}`;
}

export default forwardRef<ApiEcranDocument, { id: string; onChercher: () => void; onType: (t: TypeDocument) => void }>(
  function EcranDocument({ id, onChercher, onType }, ref) {
    const [doc, setDoc] = useState<Document | null>();
    const [octets, setOctets] = useState<Uint8Array>();
    const [cle, setCle] = useState(0);
    const [historique, setHistorique] = useState(false);
    const [etat, setEtat] = useState('');
    const editeur = useRef<ApiEditeur>(null);
    const aSauver = useRef(false);
    const minuteur = useRef<number>(undefined);
    const enCours = useRef<Promise<void> | null>(null);

    useEffect(() => {
      let annule = false;
      (async () => {
        const d = await lireDocument(id);
        if (annule) return;
        if (!d) { setDoc(null); return; }
        await marquerOuvert(id);
        setOctets(await lireContenu(id));
        setDoc(d);
        onType(d.type);
        if (d.enregistreLe) setEtat(`Enregistré dans un fichier ${dateLisible(d.enregistreLe)}`);
      })();
      return () => { annule = true; };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]);

    const sauvegarderMaintenant = useCallback(async () => {
      clearTimeout(minuteur.current);
      if (enCours.current) await enCours.current;
      if (!aSauver.current || !editeur.current) return;
      aSauver.current = false;
      enCours.current = (async () => {
        try {
          await sauvegarder(id, await editeur.current!.exporter());
          setEtat(`Modifications gardées ${dateLisible(Date.now())}`);
        } catch (e) {
          aSauver.current = true;
          setEtat(`La sauvegarde automatique a échoué (${(e as Error).message}). Réessai à la prochaine modification.`);
        }
      })();
      await enCours.current;
      enCours.current = null;
    }, [id]);

    const onModifie = useCallback(() => {
      aSauver.current = true;
      setEtat('Modification en cours…');
      clearTimeout(minuteur.current);
      minuteur.current = window.setTimeout(sauvegarderMaintenant, DELAI_SAUVEGARDE);
    }, [sauvegarderMaintenant]);

    // Fermer l'appli, changer d'appli, verrouiller l'iPhone : on garde tout de suite.
    useEffect(() => {
      const garder = () => { if (document.visibilityState === 'hidden') void sauvegarderMaintenant(); };
      document.addEventListener('visibilitychange', garder);
      addEventListener('pagehide', sauvegarderMaintenant);
      return () => {
        document.removeEventListener('visibilitychange', garder);
        removeEventListener('pagehide', sauvegarderMaintenant);
      };
    }, [sauvegarderMaintenant]);

    /** Le contenu à enregistrer. Si l'éditeur finit de s'ouvrir, rien n'a pu changer : on prend le dernier état gardé. */
    async function contenuActuel(): Promise<Uint8Array | undefined> {
      clearTimeout(minuteur.current);
      if (enCours.current) await enCours.current;
      if (!editeur.current) return lireContenu(id);
      const o = await editeur.current.exporter();
      aSauver.current = false;
      await sauvegarder(id, o);
      return o;
    }

    async function apresEnregistrement(o: Uint8Array, message: string) {
      const maintenant = Date.now();
      await ajouterVersion(id, o, 'enregistrement', maintenant);
      await modifierDocument(id, { enregistreLe: maintenant });
      setEtat(message);
    }

    async function enregistrer(copie = false): Promise<void> {
      try {
        await enregistrerSansFiltre(copie);
      } catch (e) {
        await informer('Enregistrement impossible', `Le fichier n’a pas pu être enregistré (${(e as Error).message}). Ton travail reste gardé dans Essentiel.`);
      }
    }

    async function enregistrerSansFiltre(copie: boolean): Promise<void> {
      if (!doc) return;
      const o = await contenuActuel();
      if (!o) { await informer('Un instant', 'Le document est encore en train de s’ouvrir. Réessaie dans une seconde.'); return; }
      const d = (await lireDocument(id))!;
      const nom = copie ? nomDeCopie(d.nom) : d.nom;
      const fichier = fichierDepuis(o, nom, MIME[d.type]);

      if (!copie && d.poignee && enregistrementDirectPossible) {
        if (d.recu && !d.accordRemplacement) {
          const alertes = d.avertissements?.length ? `${messageAvertissement(d.avertissements, d.type)} ` : '';
          const choix = await demander({
            titre: 'Remplacer le fichier d’origine ?',
            message: `« ${d.nom} » vient d’un fichier de ton ordinateur. ${alertes}Veux-tu remplacer ce fichier par ta version, ou enregistrer une copie à côté ?`,
            boutons: [
              { id: 'annuler', libelle: 'Annuler' },
              { id: 'copie', libelle: 'Enregistrer une copie', principal: !!alertes },
              { id: 'remplacer', libelle: 'Remplacer le fichier', principal: !alertes },
            ],
          });
          if (choix === 'copie') return enregistrerSansFiltre(true);
          if (choix !== 'remplacer') return;
          await modifierDocument(id, { accordRemplacement: true });
        }
        if (await ecrireDansLeFichier(d.poignee, fichier)) {
          await apresEnregistrement(o, `Enregistré dans « ${d.nom} » ${dateLisible(Date.now())}`);
          return;
        }
      }

      const r = await enregistrerAvecRepli(fichier);
      if (!r) return;
      if (r.poignee) {
        await modifierDocument(id, { poignee: r.poignee, nom: r.poignee.name, accordRemplacement: true });
        setDoc((await lireDocument(id))!);
      }
      const messages = {
        fichier: `Enregistré dans « ${r.poignee?.name ?? nom} » ${dateLisible(Date.now())}`,
        partage: 'Envoyé par le menu Partager',
        telechargement: `Téléchargé : « ${nom} » est dans tes Téléchargements`,
      };
      await apresEnregistrement(o, messages[r.mode]);
    }

    async function restaurer(num: number) {
      if (aSauver.current) await sauvegarderMaintenant();
      await restaurerVersion(id, num);
      setOctets(await lireContenu(id));
      setCle((k) => k + 1);
      setHistorique(false);
      setEtat('Ancienne version rétablie (l’état précédent est gardé dans l’historique)');
    }

    function executer(action: string): boolean {
      if (action === 'enregistrer') { void enregistrer(); return true; }
      if (action === 'enregistrer-copie') { void enregistrer(true); return true; }
      if (action === 'historique') { setHistorique(true); return true; }
      return editeur.current?.executer(action) ?? false;
    }

    useImperativeHandle(ref, () => ({ executer, quitter: sauvegarderMaintenant }));

    useEffect(() => {
      const touche = (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void enregistrer(e.shiftKey); }
      };
      addEventListener('keydown', touche);
      return () => removeEventListener('keydown', touche);
    });

    if (doc === null) {
      return (
        <div className="introuvable">
          <p>Ce document n’existe plus dans Essentiel.</p>
          <button className="bouton principal" onClick={() => aller('#/')}>Revenir à l’accueil</button>
        </div>
      );
    }
    if (!doc) return <div className="chargement" role="status">Ouverture…</div>;
    const Editeur = doc.type === 'texte' ? EditeurTexte : EditeurTableur;

    return (
      <div className="ecran-document">
        <header className="barre-haut">
          <button className="bouton" onClick={() => aller('#/')} aria-label="Accueil" title="Revenir à l’accueil (tout est gardé automatiquement).">
            <IconeRetour /><span>Accueil</span>
          </button>
          <div className="titre-document">
            <strong title={doc.nom}>{doc.nom}</strong>
            <span className="etat" role="status">{etat}</span>
          </div>
          <button className="bouton" onClick={() => enregistrer()} aria-label="Enregistrer" title="Enregistre le document dans un fichier (⌘S).">
            <IconeEnregistrer /><span>Enregistrer</span>
          </button>
          <button className="bouton" onClick={() => enregistrer(true)} aria-label="Copie" title="Enregistre une copie sous un autre nom (⌘⇧S).">
            <IconeCopie /><span>Copie</span>
          </button>
          <button className="bouton" onClick={() => setHistorique(true)} aria-label="Historique" title="Montre les versions précédentes, pour revenir en arrière.">
            <IconeHistorique /><span>Historique</span>
          </button>
          <button className="bouton" onClick={onChercher} title="Cherche une action en tapant ce que tu veux faire (⌘K)." aria-label="Que veux-tu faire ?">
            <IconeLoupe />
          </button>
        </header>
        {doc.avertissements && doc.avertissements.length > 0 && (
          <div className="bandeau" role="alert">
            <span>{messageAvertissement(doc.avertissements, doc.type)}</span>
            <button className="bouton" onClick={() => enregistrer(true)}>Enregistrer une copie</button>
          </div>
        )}
        <Suspense fallback={<div className="chargement" role="status">Chargement de l’éditeur…</div>}>
          <Editeur key={cle} ref={editeur} octets={octets} onModifie={onModifie} />
        </Suspense>
        {historique && <Historique docId={id} onRestaurer={restaurer} onFermer={() => setHistorique(false)} />}
      </div>
    );
  },
);
