/** Las cuentas de una lista por páginas. Sin pantalla, para probarlas. */

export const POR_PAGINA = 9;

export function tramo(total: number, pagina: number, porPagina = POR_PAGINA): { paginas: number; pagina: number; desde: number; hasta: number } {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  // Al borrar lo último de la última página, se retrocede sola.
  const p = Math.min(Math.max(1, pagina), paginas);
  return { paginas, pagina: p, desde: total === 0 ? 0 : (p - 1) * porPagina + 1, hasta: Math.min(p * porPagina, total) };
}

/** 1 2 3 … 9, con `null` donde va el hueco. Hasta siete, todas. */
export function numerosDePagina(pagina: number, paginas: number): Array<number | null> {
  if (paginas <= 7) return Array.from({ length: paginas }, (_, i) => i + 1);
  const cerca = [1, pagina - 1, pagina, pagina + 1, paginas].filter((n) => n >= 1 && n <= paginas);
  const ns = [...new Set(cerca)].sort((a, b) => a - b);
  return ns.flatMap((n, i) => {
    const antes = ns[i - 1];
    if (antes === undefined || n - antes === 1) return [n];
    return n - antes === 2 ? [n - 1, n] : [null, n];
  });
}

/** Sin tildes ni mayúsculas: «ampliacion» encuentra «Ampliación». */
export const plegar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
