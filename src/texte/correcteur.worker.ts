// Correcteur français, en arrière-plan : nspell + dictionnaire Grammalecte (dictionary-fr, licence MPL-2.0).
import nspell from 'nspell';

const MOT = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu;
// Élision (l’, d’, qu’…) : on vérifie le mot qui suit, et on ne souligne que lui.
const ELISION = /^(?:[cdjlmnst]|qu|jusqu|lorsqu|puisqu|quoiqu)['’]/i;

let pret: Promise<ReturnType<typeof nspell>> | null = null;

self.onmessage = async (e: MessageEvent) => {
  if (e.data.type === 'init') {
    const { aff, dic } = e.data as { aff: string; dic: string };
    pret = Promise.all([aff, dic].map((url) => fetch(url).then((r) => r.text()))).then(([a, d]) => nspell(a, d));
    return;
  }
  const { id, segments, max } = e.data as { id: number; segments: { id: string; text: string }[]; max: number };
  const correcteur = await pret!;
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
  postMessage({ id, issues });
};
