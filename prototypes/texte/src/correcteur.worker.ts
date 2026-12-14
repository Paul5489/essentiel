// Correcteur français, en arrière-plan (Web Worker) : nspell + dictionnaire Grammalecte (dictionary-fr).
import nspell from 'nspell';

const MOT = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu;
// Élision (l’, d’, qu’…) : on vérifie le mot qui suit, et on ne souligne que lui.
const ELISION = /^(?:[cdjlmnst]|qu|jusqu|lorsqu|puisqu|quoiqu)['’]/i;
const base = new URL('../dictionnaires/', self.location.href.replace(/assets\/.*$/, '')).href;

const pret = (async () => {
  const t0 = performance.now();
  const [aff, dic] = await Promise.all(['fr.aff', 'fr.dic'].map((f) => fetch(base + f).then((r) => r.text())));
  const correcteur = nspell(aff, dic);
  postMessage({ type: 'charge', ms: Math.round(performance.now() - t0) });
  return correcteur;
})();

self.onmessage = async (e: MessageEvent) => {
  const { id, segments, max } = e.data as { id: number; segments: { id: string; text: string }[]; max: number };
  const correcteur = await pret;
  const issues = [];
  for (const s of segments) {
    for (const m of s.text.matchAll(MOT)) {
      const prefixe = m[0].match(ELISION)?.[0] ?? '';
      const mot = m[0].slice(prefixe.length);
      if (mot.length < 2 || correcteur.correct(m[0]) || correcteur.correct(mot)) continue;
      const debut = m.index! + prefixe.length;
      issues.push({ segmentId: s.id, start: debut, end: debut + mot.length, kind: 'spelling', message: mot,
        replacements: correcteur.suggest(mot).slice(0, max) });
    }
  }
  postMessage({ type: 'resultat', id, issues });
};
