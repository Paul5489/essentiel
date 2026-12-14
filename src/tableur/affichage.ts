// Affichage d'une valeur calculée selon le format de la cellule, à la française (« 2,50 € », « 39 % », « 01/12/2026 »).
const decimales = (format: string) => (format.match(/\.(0+)/)?.[1].length ?? 0);
const EPOQUE = Date.UTC(1899, 11, 30);

export function estFormatDate(format: string) {
  return /(^|[^"\\])(d{1,4}|y{2,4})/i.test(format.replace(/"[^"]*"/g, ''));
}

export function dateDepuisNumero(n: number): Date {
  return new Date(EPOQUE + Math.round(n * 86_400_000));
}

export function afficher(v: number | string | boolean | null | undefined, format = 'General'): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'VRAI' : 'FAUX';
  if (typeof v === 'string') return v;
  if (!Number.isFinite(v)) return '#NOMBRE!';
  const f = format || 'General';
  if (estFormatDate(f)) {
    const d = dateDepuisNumero(v);
    const avecHeure = /h/i.test(f);
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC',
      ...(avecHeure ? { hour: '2-digit', minute: '2-digit' } : {}),
    }).format(d).replace(',', '');
  }
  if (f.includes('%')) {
    const n = decimales(f);
    return new Intl.NumberFormat('fr-FR', { style: 'percent', minimumFractionDigits: n, maximumFractionDigits: n }).format(v);
  }
  if (f.includes('€')) {
    const n = decimales(f);
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: n, maximumFractionDigits: n }).format(v);
  }
  if (/[0#]/.test(f) && f !== 'General') {
    const n = decimales(f);
    return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: n, maximumFractionDigits: n, useGrouping: f.includes(',') }).format(v);
  }
  return new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 10, useGrouping: false }).format(v);
}
