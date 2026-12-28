/** Del último punto, viñeta o salto al siguiente: el renglón donde está una expresión. */
export function renglon(texto: string, a: number, b: number): [number, number] {
  const antes = texto.slice(Math.max(0, a - 260), a);
  const corte = [...antes.matchAll(/[.;✓•|\n]\s+/g)].pop();
  const inicio = a - antes.length + (corte ? (corte.index ?? 0) + corte[0].length : 0);
  const despues = texto.slice(b, b + 260);
  const fin = despues.search(/[.;✓•|\n](?:\s|$)/);
  return [inicio, fin < 0 ? Math.min(texto.length, b + 160) : b + fin + (despues[fin] === '.' ? 1 : 0)];
}

export const literal = (texto: string, a: number, b: number) => texto.slice(a, b).replace(/\s+/g, ' ').trim();
