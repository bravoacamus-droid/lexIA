/**
 * Las listas por páginas y el color de cada sección (César, reunión del
 * 28/12/2026). Sin red ni base.
 *   npx tsx scripts/pruebas/listas-por-paginas.ts
 */
import { numerosDePagina, plegar, tramo } from '../../src/lib/listas/paginas';
import { familiaDeLaRuta } from '../../src/lib/navegacion/familia-de-la-ruta';

let mal = 0;
function ok(cond: boolean, que: string) {
  console.log(`${cond ? '✅' : '❌'} ${que}`);
  if (!cond) mal++;
}
const ver = (p: number, n: number) => numerosDePagina(p, n).map((x) => x ?? '…').join(' ');

ok(JSON.stringify(tramo(14, 1, 9)) === JSON.stringify({ paginas: 2, pagina: 1, desde: 1, hasta: 9 }), '14 fichas: dos páginas, la primera de 1 a 9');
ok(tramo(14, 2, 9).hasta === 14, 'la última página termina en la última ficha');
ok(tramo(9, 2, 9).pagina === 1, 'si al borrar se vacía la última página, retrocede');
ok(tramo(0, 1, 9).desde === 0 && tramo(0, 1, 9).paginas === 1, 'sin fichas no se dice «de 1 a 0»');
ok(ver(1, 3) === '1 2 3', 'tres páginas: 1 2 3');
ok(ver(1, 12) === '1 2 … 12', 'doce páginas, en la primera');
ok(ver(6, 12) === '1 … 5 6 7 … 12', 'doce páginas, en medio');
ok(ver(4, 12) === '1 2 3 4 5 … 12', 'un hueco de una sola página se escribe');
ok(plegar('Ampliación').includes('ampliacion'), 'se busca sin tildes');
ok(familiaDeLaRuta('/revisor-tdr/abc') === 'evaluar' && familiaDeLaRuta('/evaluador') === 'evaluar', 'las evaluaciones son violeta');
ok(familiaDeLaRuta('/generador/expedientes/1') === 'generar', 'los generadores son verdes');
ok(familiaDeLaRuta('/chat') === 'neutra' && familiaDeLaRuta('/app') === 'neutra', 'lo demás conserva el azul');

console.log(mal ? `\n${mal} con error` : '\nTodo bien');
process.exit(mal ? 1 : 0);
