/**
 * De una cláusula, la frase que se observa.
 *
 * César, documento 24 (14/12/2026): «En el texto observado debe [ir] la
 * parte que se está observando». Cuando la cita del modelo no estaba en la
 * cláusula, se mostraba el comienzo de la cláusula, que muchas veces es el
 * título y no lo observado.
 */
const palabras = (t: string) =>
  new Set(
    t
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9ñ%]+/)
      // Sin la terminación: «penalidades» y «penalidad» son la misma.
      .filter((w) => /\d/.test(w) || w.length >= 4)
      .map((w) => (w.length > 6 ? w.slice(0, 6) : w)),
  );

const TOPE = 350;

const cortar = (t: string) => {
  if (t.length <= TOPE) return t;
  const hasta = t.slice(0, TOPE);
  return `${hasta.slice(0, Math.max(hasta.lastIndexOf(' '), TOPE - 40)).trimEnd()}…`;
};

export function parteObservada(clausula: string, seBusca: string): string {
  const frases = clausula
    .split(/\n+|(?<=[.;:])\s+(?=[A-ZÁÉÍÓÚÑ0-9«"“•-])|\s*\|\s*/)
    .map((f) => f.replace(/\s+/g, ' ').trim())
    .filter((f) => f.length >= 15);
  const buscadas = palabras(seBusca);
  let mejor = -1;
  let puntos = 1;
  frases.forEach((f, i) => {
    const propias = palabras(f);
    const n = [...propias].filter((w) => buscadas.has(w)).length;
    if (n > puntos) [mejor, puntos] = [i, n];
  });
  if (mejor < 0) return cortar(clausula.replace(/\s+/g, ' ').trim());
  // «Plazo:» solo no dice nada: se lleva lo que le sigue.
  const frase = /[:]$/.test(frases[mejor]) && frases[mejor + 1] ? `${frases[mejor]} ${frases[mejor + 1]}` : frases[mejor];
  return cortar(frase);
}
