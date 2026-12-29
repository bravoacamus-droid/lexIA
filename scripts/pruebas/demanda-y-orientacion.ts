/**
 * La cantidad calculada, qué hacer con «Aún no lo sé» y el reparto de las
 * entregas cuando cambia el total (guía maestra de César, 28/12/2026).
 * Sin red ni base:
 *   npx tsx scripts/pruebas/demanda-y-orientacion.ts
 */
import { repartoIgual } from '../../src/lib/generadores/controles-del-documento';
import { calcularDemanda, cantidadCalculada, demandaVacia, sustentoDeLaCantidad } from '../../src/lib/generadores/demanda';
import { condicionesPorDefecto, ensamblarRequerimiento, respuestasVacias } from '../../src/lib/generadores/ensamblador';
import { entrevistaVacia, preguntasPendientes } from '../../src/lib/generadores/entrevista-adaptativa';
import { expedienteVacio } from '../../src/lib/generadores/fichas/expediente';
import { relatoDelExpediente } from '../../src/lib/generadores/fichas/reglas';
import { ExpedienteSchema } from '../../src/lib/generadores/fichas/tipos';
import { orientar } from '../../src/lib/generadores/orientacion';
import { listarPlantillas, obtenerPlantilla } from '../../src/lib/generadores/plantillas';

let fallos = 0;
function ok(cond: boolean, que: string, extra?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${que}${cond || extra === undefined ? '' : ` → ${JSON.stringify(extra)}`}`);
  if (!cond) fallos++;
}
const d = (x: Partial<ReturnType<typeof demandaVacia>>) => ({ ...demandaVacia(), ...x });

console.log('\n— Cuánto hace falta —');
{
  const c = calcularDemanda(d({ usuarios: '60', porUsuario: '2', reserva: '10', existencias: '20', entregas: '5' }));
  ok(c.neta === 105 && /60 × 2 = 120 \+ 10 de reserva − 20 en almacén − 5 por recibir = 105/.test(c.cuenta), 'demanda + reserva − existencias − por recibir', c);
  ok(calcularDemanda(d({ usuarios: '60', porUsuario: '2' })).neta === null, 'sin saber qué hay en almacén no se da una cantidad');
  ok(calcularDemanda(d({ usuarios: '60', porUsuario: '2', existencias: '0' })).neta === 120, 'cero existencias es un dato');
  const sobra = calcularDemanda(d({ usuarios: '10', porUsuario: '1', existencias: '30' }));
  ok(sobra.neta === 0 && sobra.notas.some((n) => /alcanza/.test(n)), 'nunca baja de cero, y dice que ya alcanza', sobra);
  ok(calcularDemanda(d({ usuarios: '3', porUsuario: '0.1', existencias: '0' })).neta === 0.3, 'tres por 0,1 es 0,3 exacto');
  ok(calcularDemanda(d({ usuarios: '1,500', porUsuario: '1', existencias: '0' })).neta === 1500, '«1,500» son mil quinientos');
  ok(/solo un número/.test(calcularDemanda(d({ usuarios: 'unos 20', porUsuario: '1', existencias: '0' })).faltan[0] ?? ''), 'lo que no es un número se dice, no se adivina');
}

console.log('\n— Llega al documento —');
{
  const demanda = d({ usuarios: '60', porUsuario: '2', existencias: '20', fuente: 'Inventario del almacén' });
  const item = { id: 'i1', nombre: 'Silla giratoria', cantidad: cantidadCalculada(calcularDemanda(demanda)), unidad: 'unidad', demanda, resultados: {}, decisiones: {} };
  const ex = { ...expedienteVacio(), objeto: 'bienes' as const, que: 'Sillas', items: [item] };
  ok(ExpedienteSchema.safeParse(ex).success, 'el expediente guarda el cálculo');
  ok(/= 100 .*Fuente: Inventario del almacén/.test(relatoDelExpediente(ex)), 'el sustento de la cantidad va con el relato', relatoDelExpediente(ex));
  ok(sustentoDeLaCantidad({ ...item, cantidad: '90' }) === null, 'si después se cambió la cantidad a mano, la cuenta ya no la sustenta');
  ok(!/Cómo se calculó/.test(relatoDelExpediente({ ...ex, items: [{ ...item, demanda: undefined }] })), 'sin cálculo, nada');
}

console.log('\n— De 120 a 150 en tres entregas —');
{
  const vaso = obtenerPlantilla('ps-vaso-de-leche')!;
  const con = (total: string, partes: string[]) => ({
    ...respuestasVacias(),
    condiciones: condicionesPorDefecto(vaso),
    tablas: { items: [['1', total, 'kg', 'Producto']], cronograma_entregas: partes.map((c, i) => [String(i + 1), `${30 * (i + 1)} días`, c, 'kg']) },
  });
  const r = con('150', ['40', '40', '40']);
  const nuevo = repartoIgual(vaso, r);
  ok(nuevo?.cada === 50 && nuevo.filas.every((f) => f[2] === '50') && nuevo.filas[1][1] === '60 días', 'cada una pasa de 40 a 50 y lo demás queda igual', nuevo);
  const q = preguntasPendientes(vaso, r, entrevistaVacia(), ensamblarRequerimiento(vaso, r, { cuantia: 100000 }).avisos).find((x) => x.tipo === 'contraste');
  ok(q?.destino.clase === 'reparto' && /3 entregas iguales de 50/.test(q.opciones?.[0]?.texto ?? ''), 'se ofrece con un botón', q);
  const listo = { ...r, tablas: { ...r.tablas, [nuevo!.tabla]: nuevo!.filas } };
  ok(!ensamblarRequerimiento(vaso, listo, { cuantia: 100000 }).avisos.some((a) => a.validacion === 'R10'), 'al repartir, las cuentas cuadran');
  ok(repartoIgual(vaso, con('150', ['50', '40', '30'])) === null, 'si las entregas eran distintas, lo decide la persona');
  ok(repartoIgual(vaso, con('100', ['40', '40', '40'])) === null, 'si no sale exacto, también');
}

console.log('\n— «Aún no lo sé» —');
{
  const malas: string[] = [];
  let cuantas = 0;
  const generales = new Set<string>();
  for (const p of listarPlantillas())
    for (const q of preguntasPendientes(p, { ...respuestasVacias(), condiciones: condicionesPorDefecto(p) })) {
      const o = orientar(q);
      cuantas++;
      if (!o.averigua || !o.cambia || /art[ií]culo|\bley n|\d+ ?%.*UIT/i.test(o.averigua + o.cambia)) malas.push(q.id);
      if (o === orientar({ ...q, id: 'campo:otro_dato' })) generales.add(q.id);
    }
  ok(cuantas > 100 && malas.length === 0, `las ${cuantas} preguntas de todos los formatos tienen orientación, sin citar normas`, malas);
  console.log(`   con la orientación general de su tema: ${[...generales].join(', ')}`);
}

console.log(fallos ? `\n❌ ${fallos} fallos` : '\n✅ Todo correcto');
process.exit(fallos ? 1 : 0);
