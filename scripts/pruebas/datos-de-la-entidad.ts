/**
 * Prueba sin base ni IA: lo que un requerimiento nuevo trae de los
 * anteriores de la misma persona (`datos-de-la-entidad.ts`).
 *
 * El Sr. César puso de ejemplo un requerimiento con 57 apartados sin
 * completar y pidió que «todos los documentos aprendan de todo»
 * (17/12/2026). Los datos son inventados.
 *
 *   npx tsx scripts/pruebas/datos-de-la-entidad.ts
 */
import { obtenerPlantilla } from '../../src/lib/generadores/plantillas';
import { normalizarRespuestas, type RespuestasRequerimiento } from '../../src/lib/generadores/ensamblador';
import {
  datosDeTusRequerimientos,
  etiquetaDe,
  fechaDeHoy,
  pareceRelleno,
  tieneCampo,
} from '../../src/lib/generadores/datos-de-la-entidad';

let fallas = 0;
function ok(cond: boolean, msg: string, extra?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) {
    fallas++;
    if (extra !== undefined) console.log('   ', JSON.stringify(extra));
  }
}

// Texto de relleno de los requerimientos de prueba.
for (const t of ['HJHJJ', 'tttrtrtrtrtrtr', 'LJLJKJKJ', 'asdasd', 'xx', '...']) ok(pareceRelleno(t), `«${t}» es relleno`);
for (const t of ['Oficina de Administración', 'Juan Pérez Rojas', 'Jefe de la Unidad de Logística', 'Mesa de partes virtual', 'Correo electrónico'])
  ok(!pareceRelleno(t), `«${t}» no es relleno`);

const eett = obtenerPlantilla('uit-eett')!;
const tdr = obtenerPlantilla('ps-servicios-general')!;
ok(tieneCampo(eett, 'organo') && tieneCampo(eett, 'solicitante_nombre'), 'Las especificaciones técnicas piden el órgano y el solicitante');

const previo = (campos: Record<string, string>, tablas: Record<string, string[][]> = {}): Partial<RespuestasRequerimiento> => ({ campos, tablas });
const previos = [
  // El más reciente: de prueba, con relleno.
  previo({ organo: 'HJHJJ', solicitante_nombre: 'tttrtr', actividad_poi: 'Actividad 3' }),
  previo(
    { organo: 'Oficina de Administración', solicitante_nombre: 'Juan Pérez Rojas', solicitante_cargo: 'Jefe de la Unidad de Logística', lugar_entrega: 'Almacén central', numero_cmn: '0045' },
    { instituciones_arbitrales: [['1', 'Centro de Arbitraje de Prueba', '20100000001']] },
  ),
  previo({ organo: 'Gerencia antigua', solicitante_cargo: 'Cargo antiguo' }),
];
const nuevo = normalizarRespuestas({}, 'Adquisición de sillas', eett);
const h = datosDeTusRequerimientos(previos, eett, nuevo);
ok(h.campos.organo === 'Oficina de Administración', 'Trae el área usuaria más reciente que no es relleno', h.campos);
ok(h.campos.solicitante_nombre === 'Juan Pérez Rojas' && h.campos.solicitante_cargo === 'Jefe de la Unidad de Logística', 'Trae el solicitante y su cargo');
ok(!('lugar_entrega' in h.campos) && !('numero_cmn' in h.campos) && !('actividad_poi' in h.campos), 'No trae lo que cambia con cada contrato (lugar, CMN, POI)');
ok(h.ids.includes('organo') && h.ids.length === Object.keys(h.campos).length + Object.keys(h.tablas).length, 'Anota lo traído para avisarlo');

const conOrgano = normalizarRespuestas({ campos: { organo: 'Gerencia de Operaciones' } }, 'x', eett);
ok(!('organo' in datosDeTusRequerimientos(previos, eett, conOrgano).campos), 'No pisa lo que el requerimiento ya tiene');

const deServicio = datosDeTusRequerimientos(previos, tdr, normalizarRespuestas({}, 'x', tdr));
ok(JSON.stringify(deServicio.tablas.instituciones_arbitrales) === JSON.stringify([['1', 'Centro de Arbitraje de Prueba', '20100000001']]), 'Trae el cuadro de árbitros con su número y RUC', deServicio.tablas);
ok(!('instituciones_arbitrales' in h.tablas), 'Y no lo trae a un formato que no tiene ese cuadro');

ok(datosDeTusRequerimientos([], eett, nuevo).ids.length === 0, 'Sin requerimientos anteriores no trae nada');
ok(/^\d{2}\/\d{2}\/\d{4}$/.test(fechaDeHoy(new Date('2026-12-17T03:00:00Z'))) && fechaDeHoy(new Date('2026-12-17T03:00:00Z')) === '16/12/2026', 'La fecha de hoy es la de Lima, como la escriben las áreas usuarias');
ok(etiquetaDe(eett, 'organo').length > 3 && etiquetaDe(eett, 'organo') !== 'organo', 'Cada dato traído se avisa por su nombre en pantalla', etiquetaDe(eett, 'organo'));

// La marca de «ya se ofreció» sobrevive aunque no se haya traído nada:
// si no, al abrirlo otra vez se rellenaría lo que la persona borró.
ok(JSON.stringify(normalizarRespuestas({ heredados: [] }, 'x', eett).heredados) === '[]', 'Un requerimiento que ya recibió lo anterior queda marcado aunque no trajera nada');
ok(normalizarRespuestas({}, 'x', eett).heredados === undefined, 'Uno creado antes no tiene la marca: se le ofrece al abrirlo');

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ todo bien');
process.exit(fallas ? 1 : 0);
