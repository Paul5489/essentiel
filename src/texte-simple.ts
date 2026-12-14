// Petits outils de texte et de dates, en français.

/** Minuscules, sans accents ni ligatures : « Été Œuvre » → « ete oeuvre ». */
export function normaliser(s: string): string {
  return s.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

const JOUR = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const HEURE = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** « aujourd'hui à 14:05 », « hier à 09:30 », sinon « 3 déc. 2026 à 14:05 ». */
export function dateLisible(ms: number, maintenant = Date.now()): string {
  const d = new Date(ms);
  const debutDuJour = new Date(maintenant);
  debutDuJour.setHours(0, 0, 0, 0);
  const heure = HEURE.format(d);
  if (ms >= debutDuJour.getTime()) return `aujourd’hui à ${heure}`;
  if (ms >= debutDuJour.getTime() - 86_400_000) return `hier à ${heure}`;
  return `${JOUR.format(d)} à ${heure}`;
}
