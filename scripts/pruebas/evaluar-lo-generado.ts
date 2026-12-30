/**
 * Prueba sin red ni base: el requerimiento generado pasa a la evaluación con
 * sus datos puestos, y lo que quedó fuera del documento guarda su motivo
 * (guía maestra de César, 28/12/2026).
 *
 *   npx tsx scripts/pruebas/evaluar-lo-generado.ts
 */
import { textoDelWord } from '../../src/lib/evaluacion/mejora/control-de-cambios';
import { requerimientoADocx } from '../../src/lib/generadores/documento';
import { ensamblarRequerimiento, normalizarRespuestas } from '../../src/lib/generadores/ensamblador';
import { paraEvaluar } from '../../src/lib/generadores/evaluar-lo-generado';
import { apartadosFuera, motivosDeLaGeneracion, reparoDelMotivo } from '../../src/lib/generadores/fuera-del-documento';
import { condicionesPorApartado } from '../../src/lib/generadores/indice';
import { listarPlantillas, obtenerPlantilla } from '../../src/lib/generadores/plantillas';

let fallas = 0;
function ok(cond: boolean, msg: string, extra?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) {
    fallas++;
    if (extra !== undefined) console.log('   ', JSON.stringify(extra));
  }
}

async function main() {
  console.log('\n— Con qué se evalúa —');
  const de = (id: string) => paraEvaluar(obtenerPlantilla(id)!);
  ok(de('uit-tdr').regimen === 'menor_8uit' && de('uit-tdr').objeto === 'servicios', 'Un contrato menor se evalúa como contrato menor');
  ok(de('ps-bienes-general').regimen === 'seleccion' && de('ps-bienes-general').objeto === 'bienes', 'Un procedimiento de selección, como tal');
  ok(de('ps-servicios-consultoria').objeto === 'servicios' && de('ps-consultoria-obras').objeto === 'consultoria_obras', 'La consultoría en general es servicio; la de obras va aparte');
  ok(de('cat-bienes').regimen === null, 'En catálogo electrónico se pregunta: el evaluador no lo distingue');
  ok(listarPlantillas().every((p) => paraEvaluar(p).objeto), 'Todos los formatos tienen su objeto');

  console.log('\n— El Word que se evalúa se puede leer —');
  const p = obtenerPlantilla('ps-servicios-general')!;
  const r = normalizarRespuestas({}, 'Servicio de limpieza de oficinas de ejemplo', p);
  const texto = await textoDelWord(await requerimientoADocx(ensamblarRequerimiento(p, r, {}).piezas, p));
  ok(texto.length > 3000 && /limpieza de oficinas de ejemplo/i.test(texto), 'El evaluador lee el Word generado, con su denominación', texto.length);

  console.log('\n— Lo que quedó fuera —');
  const repetidos: string[] = [];
  const huerfanos: string[] = [];
  for (const x of listarPlantillas()) {
    const vacias = normalizarRespuestas({}, 'Contratación de ejemplo', x);
    for (const g of condicionesPorApartado(x.secciones)) for (const c of g.condiciones) vacias.condiciones[c.id] = false;
    const ids = apartadosFuera(x, vacias).map((f) => f.id);
    if (new Set(ids).size !== ids.length) repetidos.push(x.id);
    // Con todo encendido no queda nada fuera.
    for (const k of Object.keys(vacias.condiciones)) vacias.condiciones[k] = true;
    const quedan = apartadosFuera(x, vacias);
    if (quedan.length) huerfanos.push(`${x.id}: ${quedan.map((f) => f.id).join(', ')}`);
  }
  ok(repetidos.length === 0, 'Ningún apartado sale dos veces', repetidos);
  ok(huerfanos.length === 0, 'Con todo incluido, no queda nada fuera', huerfanos.slice(0, 4));
  const conHija = listarPlantillas()
    .flatMap((x) => x.secciones.flatMap(function planas(s): Array<{ x: typeof x; s: typeof s }> { return [{ x, s }, ...(s.subsecciones ?? []).flatMap(planas)]; }))
    .find(({ s }) => s.condicion && s.subsecciones?.some((h) => h.condicion && h.condicion !== s.condicion));
  if (conHija) {
    const { x, s } = conHija;
    const rr = normalizarRespuestas({}, 'Contratación de ejemplo', x);
    for (const g of condicionesPorApartado(x.secciones)) for (const c of g.condiciones) rr.condiciones[c.id] = c.id !== s.condicion;
    const hija = s.subsecciones!.find((h) => h.condicion && h.condicion !== s.condicion)!;
    rr.condiciones[hija.condicion!] = false;
    const ids = apartadosFuera(x, rr).map((f) => f.id);
    ok(ids.includes(s.condicion!) && !ids.includes(hija.condicion!), 'Descartado un apartado, no se pregunta por lo que tiene dentro', ids);
  }

  console.log('\n— El motivo —');
  for (const t of ['No sé', 'no lo sé todavía', 'Aún no se define', 'Falta el dato', 'Por definir', 'El relato no lo menciona', 'No tenemos la información', 'Se desconoce']) ok(!!reparoDelMotivo(t), `«${t}» no es un motivo`);
  for (const t of ['No corresponde', 'No aplica.', 'N/A', '-']) ok(!!reparoDelMotivo(t), `«${t}» repite la decisión`);
  for (const t of ['El encargo se limita a un estudio digital y no comprende instalación de equipos', 'No se requiere instalación: el bien se entrega listo para usar', 'La entrega es única', 'No se contempla capacitación porque el personal ya usa el mismo equipo', '']) ok(reparoDelMotivo(t) === null, `«${t || '(vacío)'}» se acepta`);
  const m = motivosDeLaGeneracion({ a: 'Lo que escribí yo' }, [
    { id: 'a', razon: 'Otra razón' },
    { id: 'b', razon: 'La compra no incluye instalación.' },
    { id: 'c', razon: 'Lo descartaste tú.' },
    { id: 'd', razon: 'El relato no lo menciona.' },
  ]);
  ok(m.a === 'Lo que escribí yo' && m.b === 'La compra no incluye instalación.' && !m.c && !m.d, 'La generación deja su motivo sin pisar el de la persona ni guardar lo que no lo es', m);
  const guardado = normalizarRespuestas({ motivos: { x: 'El bien no se instala' } }, 'Ejemplo', p);
  ok(guardado.motivos?.x === 'El bien no se instala', 'El motivo se conserva al guardar');
  ok(!ensamblarRequerimiento(p, guardado, {}).markdown.includes('El bien no se instala'), 'El motivo no sale en el documento');

  console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ Todo en orden');
  process.exit(fallas ? 1 : 0);
}
void main();
