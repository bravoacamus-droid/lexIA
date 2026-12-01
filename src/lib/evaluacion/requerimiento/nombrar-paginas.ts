/** «la página 7», «las páginas 28 a 46 y 50». */
export function nombrarPaginas(paginas: number[]): string {
  const orden = [...new Set(paginas)].sort((a, b) => a - b);
  const rangos: Array<[number, number]> = [];
  for (const n of orden) {
    const ultimo = rangos[rangos.length - 1];
    if (ultimo && n === ultimo[1] + 1) ultimo[1] = n;
    else rangos.push([n, n]);
  }
  const partes = rangos.map(([a, b]) => (a === b ? `${a}` : b === a + 1 ? `${a} y ${b}` : `${a} a ${b}`));
  const texto = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}` : (partes[0] ?? '');
  return orden.length === 1 ? `la página ${texto}` : `las páginas ${texto}`;
}
