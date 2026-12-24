#!/usr/bin/env tsx
/**
 * Mantenimiento vial: solo el plan, solo la prestación o los dos, y lo que el
 * nombre dice de la vía (v5 de César, 15/12/2026). Con nombres inventados. Sin
 * base ni IA.
 *
 *   npx tsx scripts/pruebas/encargo-vial.ts
 */
import { clasificar } from '../../src/lib/generadores/clasificar';
import { controlesDelDocumento } from '../../src/lib/generadores/controles-del-documento';
import { preguntaDelEncargo } from '../../src/lib/generadores/encargo';
import { detectarEncargoVial, longitudEn, podriaSerObra, tipoDeMantenimiento, viaEn, type EncargoVial } from '../../src/lib/generadores/encargo-vial';
import { ensamblarRequerimiento, normalizarRespuestas } from '../../src/lib/generadores/ensamblador';
import { loEvidente } from '../../src/lib/generadores/lo-que-ya-se-sabe';
import { decidirPorNaturaleza } from '../../src/lib/generadores/naturaleza';
import { obtenerPlantilla } from '../../src/lib/generadores/plantillas';
import { tipoPorId } from '../../src/lib/generadores/rutas';

let fallas = 0;
const ok = (c: unknown, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) { fallas++; if (extra !== undefined) console.log('   ', JSON.stringify(extra)); }
};

console.log('— Qué comprende —');
const CASOS: Array<[string, string, EncargoVial | null]> = [
  ['Servicio de mantenimiento rutinario del camino vecinal Uno – Dos', '', 'ejecucion'],
  ['Servicio de ejecución del mantenimiento periódico de la carretera departamental XX-101', '', 'ejecucion'],
  ['Servicio de mantenimiento vial', '', 'ejecucion'],
  ['Elaboración del plan de gestión vial de la carretera Uno – Dos', '', 'plan'],
  ['Servicio de elaboración del plan de mantenimiento vial para el mantenimiento del camino vecinal Uno – Dos', '', 'plan'],
  ['Diseño de la operación y mantenimiento de la red vial departamental de Ejemplo', '', 'plan'],
  ['Elaboración del plan de gestión vial y ejecución del mantenimiento periódico del camino vecinal Uno – Dos', '', 'plan_y_ejecucion'],
  ['Elaboración del plan de gestión vial y mantenimiento rutinario de caminos vecinales', '', 'plan_y_ejecucion'],
  ['Mantenimiento rutinario del camino vecinal Uno – Dos, incluye la elaboración del plan de gestión vial', '', 'plan_y_ejecucion'],
  ['Mantenimiento rutinario del camino vecinal Uno – Dos conforme al plan de gestión vial aprobado', '', 'ejecucion'],
  ['Mantenimiento vial del camino vecinal Uno – Dos que no incluye el diseño de la operación y mantenimiento', '', 'ejecucion'],
  ['Mantenimiento rutinario del camino vecinal Uno – Dos', 'El contratista elaborará primero el plan de gestión vial y luego hará los trabajos.', 'plan_y_ejecucion'],
  ['Mantenimiento rutinario del camino vecinal Uno – Dos', 'Ya contamos con el plan de gestión vial, elaborado en 2026.', 'ejecucion'],
  ['Mantenimiento rutinario del camino vecinal Uno – Dos', 'No incluye elaborar el plan de gestión vial.', 'ejecucion'],
  ['Mantenimiento rutinario del camino vecinal Uno – Dos', 'El contratista presentará un plan de trabajo.', 'ejecucion'],
  ['Servicio de gestión, mejoramiento y conservación vial por niveles de servicio del corredor vial Uno – Dos', '', null],
  ['Servicio de conservación vial por niveles de servicio de la carretera Uno – Dos', '', null],
  ['Servicio de consultoría de elaboración de expediente para el mantenimiento periódico de la carretera Uno – Dos', '', null],
  ['Responsable técnico para el mantenimiento del camino vecinal Uno – Dos', '', null],
  ['Consultoría para la elaboración del plan de gestión vial de la carretera Uno – Dos', '', 'plan'],
  ['Supervisión del mantenimiento periódico de la carretera Uno – Dos', '', null],
  ['Servicio de mantenimiento de camionetas', '', null],
];
for (const [d, r, e] of CASOS) {
  const hay = detectarEncargoVial(d, r);
  ok(hay === e, `${e ?? 'no se decide'}: ${d.slice(0, 80)}${r ? ` / ${r.slice(0, 45)}` : ''}`, hay);
}

console.log('— La vía —');
ok(longitudEn('camino vecinal Uno – Dos, L=12.852 km') === '12.852 km', 'L= con decimales');
ok(longitudEn('tramo: Uno-Dos con una longitud = 18+500 km') === '18.500 km', 'la longitud escrita como progresiva');
ok(longitudEn('de 12.5 km de longitud') === '12.5 km' && longitudEn('(L- 22.46Km)') === '22.46 km', 'otras formas de escribirla');
ok(longitudEn('Uno (km 0+000) – Dos (km 12+974)') === null, 'las progresivas no son la longitud');
ok(longitudEn('Tramo I, L=3 km; Tramo II, L=5 km') === null, 'dos longitudes: ninguna');
ok(longitudEn('queda a 5 km de la ciudad') === null, 'una distancia no es la longitud');
ok(tipoDeMantenimiento('mantenimiento periódico y rutinario del camino') === 'Rutinario y periódico', 'los dos tipos');
ok(tipoDeMantenimiento('servicio de mantenimiento vial rutinario del camino') === 'Rutinario' && tipoDeMantenimiento('mantenimiento vial') === null, 'uno o ninguno');
ok(viaEn('Mantenimiento periódico del camino vecinal: Uno – Dos, L=12.852 km, distrito de Ejemplo') === 'el camino vecinal: Uno – Dos, distrito de Ejemplo', 'la vía, sin su longitud', viaEn('Mantenimiento periódico del camino vecinal: Uno – Dos, L=12.852 km, distrito de Ejemplo'));
ok(viaEn('Mantenimiento de la carretera (Uno – Dos, Longitud 11.10 km)') === 'la carretera (Uno – Dos)' && viaEn('Mantenimiento de la carretera Uno – Dos (L=3 km)') === 'la carretera Uno – Dos', 'los paréntesis quedan cerrados', [viaEn('Mantenimiento de la carretera (Uno – Dos, Longitud 11.10 km)'), viaEn('Mantenimiento de la carretera Uno – Dos (L=3 km)')]);
ok(viaEn('Servicio de mantenimiento rutinario de caminos vecinales') === null, 'sin nombrar cuál, no se propone');
ok(podriaSerObra('Mantenimiento y rehabilitación de la carretera Uno – Dos') === 'rehabilitacion' && podriaSerObra('Gestión, mejoramiento y conservación vial por niveles de servicio') === null, 'avisa si puede ser obra, salvo por niveles de servicio');

console.log('— El asistente —');
const tipo = (t: string, via: 'seleccion' | 'menor' = 'seleccion') => clasificar(t, { via }).tipo;
ok(tipo('Mantenimiento periódico de la carretera departamental XX-101') === 'P07', 'carretera → mantenimiento vial');
ok(tipo('Elaboración del plan de gestión vial de la carretera Uno – Dos') === 'P07', 'el plan de gestión vial también, no una consultoría');
ok(tipo('Conservación de la trocha Uno – Dos') === 'P07', 'conservación de una trocha');
ok(tipo('Mantenimiento rutinario del camino vecinal Uno – Dos', 'menor') === 'M02', 'como contrato menor, el formato de servicios');
ok(tipo('Alquiler de maquinaria para el mantenimiento de caminos vecinales') === 'P05', 'alquilar maquinaria no es mantenimiento vial');
ok(clasificar('Adquisición de materiales para el mantenimiento vial', { via: 'seleccion' }).objeto === 'bienes', 'comprar materiales tampoco');
ok(clasificar('Elaboración del expediente técnico: Mejoramiento de la carretera Uno – Dos', { via: 'seleccion' }).tipo === 'P10', 'un expediente técnico sigue siendo consultoría de obra');
ok(clasificar('Servicio de consultoría de elaboración de expediente para el mantenimiento periódico de la carretera Uno – Dos', { via: 'seleccion' }).objeto === 'consultoria', 'elaborar el expediente del mantenimiento es consultoría');
ok(tipo('Consultoría para la elaboración del plan de gestión vial de la carretera Uno – Dos') === 'P07', 'pero el plan de gestión vial sigue en mantenimiento vial');
ok(tipo('Mantenimiento de vehículos de la municipalidad') === 'P05', 'vehículos: servicio en general');
const p07 = tipoPorId('P07')!;
ok(/levantamiento complementario/.test(preguntaDelEncargo(p07, 'Elaboración del plan de gestión vial del camino Uno – Dos').pregunta), 'la pregunta es la del plan');
ok(preguntaDelEncargo(p07, 'Conservación por definir').pregunta === p07.pregunta, 'sin saber cuál, la pregunta general');

console.log('— El documento —');
const plantilla = obtenerPlantilla('ps-mantenimiento-vial')!;
function armar(denominacion: string, relato: string, extra: { redacciones?: Record<string, string>; tablas?: Record<string, string[][]> } = {}) {
  const r = normalizarRespuestas(extra, denominacion, plantilla);
  const n = decidirPorNaturaleza(plantilla, denominacion, detectarEncargoVial(denominacion, relato));
  for (const [id, d] of Object.entries(n.condiciones)) r.condiciones[id] = d.valor;
  for (const e of loEvidente(plantilla, r, { denominacion, relato })) {
    if (e.destino === 'opciones') r.opciones[e.campo] = e.valor;
    else if (e.destino === 'tablas') r.tablas[e.campo] = e.filas!;
    else r.campos[e.campo] = e.valor;
  }
  const doc = ensamblarRequerimiento(plantilla, r, { cuantia: 500000 });
  return { r, n, md: doc.markdown, avisos: controlesDelDocumento(plantilla, r, `# REQUERIMIENTO\n**${denominacion}**\n\n# 1. FINALIDAD`, () => true).filter((a) => a.validacion === 'encargo_vial') };
}
const PARTIDAS = /ejecutar la totalidad de las partidas/;
const UBICACION = 'En el distrito de Ejemplo, provincia de San Ejemplo, departamento de Prueba.';

const plan = armar('Elaboración del plan de gestión vial del camino vecinal Uno – Dos', `${UBICACION} Dura 90 días calendario.`);
ok(plan.r.opciones.encargo_vial === 'plan' && plan.r.opciones.sistema_entrega === 'diseno_operacion', 'plan: su sistema es el diseño de la operación y mantenimiento');
ok(!PARTIDAS.test(plan.md) && !/periodo de valorización/i.test(plan.md), 'plan: sin partidas que ejecutar ni periodo de valorización');
ok(/por cada entregable/.test(plan.md) && !/mensual/.test(plan.r.campos.modalidad_pago_detalle ?? ''), 'plan: se paga por entregable', plan.r.campos.modalidad_pago_detalle);
ok(plan.r.opciones.modalidad_pago === 'suma_alzada' && !plan.r.campos.otra_documentacion_pago, 'plan: suma alzada y sin sustento de valorizaciones');

const eje = armar('Servicio de mantenimiento rutinario del camino vecinal Uno – Dos, L=12.5 km', `${UBICACION} Por 12 meses.`);
ok(eje.r.opciones.sistema_entrega === 'no_aplica' && PARTIDAS.test(eje.md), 'prestación: «No aplica», como el formato, y con sus partidas');
ok(/El periodo de valorización es mensual\./.test(eje.md) && /pagos a cuenta, por valorizaciones mensuales\./.test(eje.md), 'prestación: se valoriza y paga cada mes', eje.r.campos);
ok(JSON.stringify(eje.r.tablas.datos_tramo) === JSON.stringify([['Tipo de mantenimiento', 'Rutinario'], ['Longitud', '12.5 km'], ['Ubicación', 'distrito de Ejemplo, provincia de San Ejemplo, departamento de Prueba']]), 'prestación: tipo, longitud y ubicación en su cuadro', eje.r.tablas.datos_tramo);
ok(eje.r.campos.lugar_servicio === 'el camino vecinal Uno – Dos, distrito de Ejemplo, provincia de San Ejemplo, departamento de Prueba', 'prestación: dónde se presta', eje.r.campos.lugar_servicio);
ok(eje.r.opciones.modalidad_pago === 'suma_alzada' && eje.r.opciones.forma_contratacion === 'item_unico', 'rutinario: suma alzada e ítem único', eje.r.opciones);
ok(eje.n.condiciones.tiene_gestion_calidad?.valor && eje.n.condiciones.tiene_anexos?.valor && !plan.n.condiciones.tiene_gestion_calidad, 'la gestión de la calidad, cuando se ejecuta');

const dos = armar('Elaboración del plan de gestión vial y ejecución del mantenimiento periódico del camino vecinal Uno – Dos', 'Plan en 30 días calendario y mantenimiento en 150 días calendario.');
ok(dos.r.opciones.encargo_vial === 'plan_y_ejecucion' && !dos.r.opciones.sistema_entrega && !dos.r.opciones.modalidad_pago, 'los dos: el sistema y la modalidad los decide la Entidad', dos.r.opciones);
ok(PARTIDAS.test(dos.md) && /plan de gestión vial, con su conformidad, y la prestación/.test(dos.md), 'los dos: partidas y un pago por componente');

const viejo = ensamblarRequerimiento(plantilla, normalizarRespuestas({}, 'Conservación por definir', plantilla), { cuantia: 1 });
ok(PARTIDAS.test(viejo.markdown), 'un documento anterior, sin elegir, no pierde sus partidas');

console.log('— Avisos —');
const mal = armar('Elaboración del plan de gestión vial del camino vecinal Uno – Dos', '', { tablas: { entregables: [['1', 'Valorización mensual', 'Cada mes', 'Sustento']] }, redacciones: { antecedentes: 'La vía necesita mantenimiento.' } });
ok(mal.avisos.some((a) => /por entregable/.test(a.mensaje)), 'plan con valorizaciones');
ok(mal.avisos.some((a) => /situación actual/.test(a.mensaje)), 'sin la situación actual de la vía');
ok(mal.avisos.some((a) => a.mensaje === 'En los datos de la vía falta: tipo de mantenimiento, longitud, ubicación.'), 'qué dato de la vía falta', mal.avisos.map((a) => a.mensaje));
ok(armar('Mantenimiento rutinario del camino vecinal Uno – Dos, L=3 km', UBICACION, { redacciones: { antecedentes: 'Según el inventario vial de 2026, la vía está en regular estado.' } }).avisos.length === 0, 'con el inventario vial, sin avisos');
ok(armar('Elaboración del plan de gestión vial y mantenimiento rutinario del camino vecinal Uno – Dos', '', { tablas: { entregables: [['1', 'Informe mensual', 'Cada mes', 'Avance']] } }).avisos.some((a) => /no está entre los entregables/.test(a.mensaje)), 'incluye el plan y no lo pide como entregable');
ok(armar('Mantenimiento y rehabilitación del camino vecinal Uno – Dos', '').avisos.some((a) => /una obra/.test(a.mensaje)), 'puede ser una obra');

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ Todo bien');
process.exit(fallas ? 1 : 0);
