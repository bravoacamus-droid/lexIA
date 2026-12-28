/**
 * Días y meses de la experiencia, contados por código (César, 28/12/2026:
 * de cada certificado, «cuántos días fueron en dicha prestación, fecha de
 * inicio y fecha de fin», y cuánto computa cada persona).
 *
 * Es puro: lo usan el análisis (`personal.ts`) y la pantalla.
 */

const DIA = 86_400_000;

/** «01/02/2020» o «2020-02-01» → día; null si la fecha no está completa. */
export function dia(f: unknown): Date | null {
  const t = String(f ?? '').replace(/^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/, '$3/$2/$1');
  const m = t.match(/^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\s*$/);
  if (!m) return null;
  // «31/12/19»: el año de dos dígitos es de este siglo si no pasa de hoy.
  // Sin fecha, el período se contaba con los meses que dijo el modelo.
  let anio = Number(m[3]);
  if (m[3].length === 2) anio += 2000 + anio <= new Date().getUTCFullYear() ? 2000 : 1900;
  const d = new Date(Date.UTC(anio, Number(m[2]) - 1, Number(m[1])));
  return Number.isNaN(d.getTime()) ? null : d;
}

type Periodo = { desde?: unknown; hasta?: unknown };

/**
 * Los días de varios períodos, con el primero y el último incluidos, y una
 * sola vez los que se traslapan. Null si a alguno le falta una fecha.
 */
export function diasSinTraslape(periodos: Periodo[]): number | null {
  const ps = periodos.map((p) => ({ a: dia(p.desde)?.getTime(), b: dia(p.hasta)?.getTime() }));
  if (!ps.length || ps.some((p) => p.a === undefined || p.b === undefined || p.b < p.a)) return null;
  const orden = ps.map((p) => ({ a: p.a!, b: p.b! + DIA })).sort((x, y) => x.a - y.a);
  let total = 0;
  let fin = -Infinity;
  for (const p of orden) {
    total += Math.max(0, p.b - Math.max(p.a, fin));
    fin = Math.max(fin, p.b);
  }
  return Math.round(total / DIA);
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** 30,4 meses → «2 años, 6 meses y 12 días»: el mes de treinta días es el de la cuenta de las Bases. */
export function enTiempo(meses: number): string {
  const dias = Math.round(meses * 30);
  const partes = [
    dias >= 360 ? plural(Math.floor(dias / 360), 'año', 'años') : '',
    Math.floor((dias % 360) / 30) ? plural(Math.floor((dias % 360) / 30), 'mes', 'meses') : '',
    dias % 30 ? plural(dias % 30, 'día', 'días') : '',
  ].filter(Boolean);
  return partes.length ? partes.join(', ').replace(/, ([^,]*)$/, ' y $1') : '0 días';
}
