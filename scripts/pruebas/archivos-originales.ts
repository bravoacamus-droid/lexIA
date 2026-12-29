/**
 * Los archivos originales se guardan 30 días (César, 28/12/2026). Sin red ni
 * base: el almacenamiento es uno de mentira, en memoria.
 *   npx tsx scripts/pruebas/archivos-originales.ts
 */
import { agruparPartes, avisoDeOriginales, cuandoSeBorran, DESDE_QUE_SE_AVISA, diasQueQuedan, nombreDelOriginal, porVencer, subidoEn, venceEn } from '../../src/lib/archivos/plazo-originales';
import { borrarOriginalesVencidos, originalesDeEvaluacion } from '../../src/lib/archivos/originales';

let mal = 0;
function ok(cond: boolean, que: string) {
  console.log(`${cond ? '✅' : '❌'} ${que}`);
  if (!cond) mal++;
}
const DIA = 86_400_000;
const t0 = DESDE_QUE_SE_AVISA + 10 * DIA;

ok(subidoEn(`u/evaluations/${t0}-bases.pdf`) === t0, 'la fecha de subida sale del nombre');
ok(subidoEn('u/evaluations/bases-1781574844920.pdf') === null, 'un número en medio del nombre no es la fecha');
ok(venceEn(t0) === t0 + 30 * DIA, 'vence a los 30 días');
ok(venceEn(t0 - 200 * DIA) === DESDE_QUE_SE_AVISA + 30 * DIA, 'lo anterior a la regla cuenta desde que se avisa, no se borra el primer día');
ok(!porVencer(6) && porVencer(5) && porVencer(1) && !porVencer(0), 'se avisa en rojo los últimos cinco días');
ok(diasQueQuedan(venceEn(t0), t0 + 27 * DIA) === 3, 'al día 27 quedan tres');
ok(cuandoSeBorran(3) === 'Se borran en 3 días' && cuandoSeBorran(1, true) === 'Se borra en menos de un día', 'cómo se dice');
ok(/en 3 días/.test(avisoDeOriginales(new Date(t0).toISOString(), t0 + 27 * DIA) ?? ''), 'la lista avisa');
ok(avisoDeOriginales(new Date(t0).toISOString(), t0 + 10 * DIA) === null, 'la lista no avisa antes de tiempo');
ok(avisoDeOriginales(new Date(DESDE_QUE_SE_AVISA - DIA).toISOString(), DESDE_QUE_SE_AVISA + 27 * DIA) === null, 'una evaluación anterior a la regla ya no tenía archivos: no se avisa');
ok(nombreDelOriginal(`u/evaluations/${t0}-TDR._Servicio-parte2.pdf`) === 'TDR. Servicio.pdf', 'el nombre, sin la fecha ni la parte');
ok(nombreDelOriginal(`u/consultas/x/${t0}-bases-integradas.pdf`) === 'bases-integradas.pdf', 'un nombre con guiones queda entero');

const e = originalesDeEvaluacion({
  bases_file_path: `u/evaluations/${t0}-bases-parte1.pdf`,
  bases_partes: [`u/evaluations/${t0}-bases-parte1.pdf`, `u/evaluations/${t0}-bases-parte2.pdf`, `u/evaluations/${t0 + 5}-pliego.pdf`],
  offer_files: [{ name: 'Oferta uno.pdf', path: 'u/evaluations/a.pdf' }, { name: 'Oferta dos.pdf', path: 'u/evaluations/b.pdf', partes: ['u/evaluations/b.pdf', 'u/evaluations/c.pdf'] }],
  archivos: [{ nombre: 'subsanación.pdf', rutas: ['u/evaluations/s.pdf'] }],
});
ok(e.map((o) => `${o.nombre}:${o.rutas.length}`).join(' | ') === 'bases.pdf:2 | pliego.pdf:1 | Oferta uno.pdf:1 | Oferta dos.pdf:2 | subsanación.pdf:1', 'bases partidas, pliego, ofertas y subsanación, cada uno una vez');
ok(agruparPartes([]).length === 0, 'sin archivos no hay grupos');

/** Un almacenamiento de mentira: la lista por carpetas, como la da Supabase. */
function almacen(rutas: string[]) {
  const quedan = new Set(rutas);
  const bucket = {
    list: async (carpeta: string, o: { limit: number; offset?: number }) => {
      const pre = carpeta ? `${carpeta}/` : '';
      const m = new Map<string, boolean>();
      for (const r of quedan) if (r.startsWith(pre)) m.set(r.slice(pre.length).split('/')[0], !r.slice(pre.length).includes('/'));
      const data = [...m].map(([name, archivo]) => ({ name, id: archivo ? name : null, created_at: new Date(t0).toISOString() }));
      return { data: data.slice(o.offset ?? 0, (o.offset ?? 0) + o.limit), error: null };
    },
    remove: async (r: string[]) => ({ data: r.filter((x) => quedan.delete(x)), error: null }),
  };
  return { quedan, cliente: { storage: { from: () => bucket } } as never };
}

async function borrado() {
  const viejo = t0 - 5 * DIA;
  const nuevo = t0 + 20 * DIA;
  const muchos = Array.from({ length: 620 }, (_, i) => `u2/evaluations/${viejo}-oferta${i}.pdf`);
  const a = almacen([
    `u1/evaluations/${viejo}-bases.pdf`,
    `u1/evaluations/${nuevo}-bases.pdf`,
    `u1/consultas/p1/informe/${viejo}-informe.pdf`,
    `u1/generador/r1/${viejo}-proyecto.docx`,
    `u1/soporte/${viejo}-captura.png`,
    ...muchos,
  ]);
  const r = await borrarOriginalesVencidos(a.cliente, { ahora: t0 + 26 * DIA });
  ok(r.borrados === 623 && !r.error, `borra los vencidos, también en subcarpetas y con más de una página (${r.borrados})`);
  ok(a.quedan.has(`u1/evaluations/${nuevo}-bases.pdf`), 'lo reciente se queda');
  ok(a.quedan.has(`u1/soporte/${viejo}-captura.png`), 'los adjuntos de soporte no se tocan');
  const b = almacen([`u1/tdr-audit/${DESDE_QUE_SE_AVISA - 100 * DIA}-tdr.docx`]);
  ok((await borrarOriginalesVencidos(b.cliente, { ahora: DESDE_QUE_SE_AVISA + DIA })).borrados === 0, 'los requerimientos que ya estaban guardados no se borran el primer día');
}

borrado().then(() => {
  console.log(mal ? `\n${mal} con error` : '\nTodo bien');
  process.exit(mal ? 1 : 0);
});
