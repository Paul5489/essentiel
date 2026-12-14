// Ce que l'écran d'un document attend d'un éditeur (Texte ou Tableur).
export type ApiEditeur = {
  /** Le contenu actuel, au format du fichier (.docx ou .xlsx). */
  exporter: () => Promise<Uint8Array>;
  /** Exécute une action de la barre « Que veux-tu faire ? ». Renvoie false si l'éditeur ne la connaît pas. */
  executer: (id: string) => boolean;
};

export type ProprietesEditeur = {
  /** Contenu à ouvrir ; absent pour un document neuf. */
  octets?: Uint8Array;
  /** Appelé à chaque modification (l'écran déclenche la sauvegarde automatique). */
  onModifie: () => void;
  /** Appelé quand le document est affiché. */
  onPret?: () => void;
};
