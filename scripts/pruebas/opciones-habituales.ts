#!/usr/bin/env tsx
/**
 * Pago, subcontratación y vicios ocultos propuestos según lo que se
 * contrata (respuestas de César del 22/12/2026). Sin base ni IA.
 *
 *   npx tsx scripts/pruebas/opciones-habituales.ts
 */
import { listarPlantillas, obtenerPlantilla } from '../../src/lib/generadores/plantillas';
import { normalizarRespuestas } from '../../src/lib/generadores/ensamblador';
import { loEvidente } from '../../src/lib/generadores/lo-que-ya-se-sabe';
import { controlesDelDocumento } from '../../src/lib/generadores/controles-del-documento';
import { datosDeTusRequerimientos } from '../../src/lib/generadores/datos-de-la-entidad';

let fallas = 0;
const ok = (cond: boolean, msg: string, extra?: unknown) => {
  console.log(`${cond ? '✅' : '❌'} ${msg}`);
  if (!cond) { fallas++; if (extra !== undefined) console.log('   ', JSON.stringify(extra)); }
};
const propone = (id: string, denominacion: string, relato = '', previas: Record<string, unknown> = {}) => {
  const p = obtenerPlantilla(id)!;
  const r = normalizarRespuestas(previas, denominacion, p);
  return Object.fromEntries(loEvidente(p, r, { denominacion, relato }).map((e) => [e.campo, e.valor])) as Record<string, string | undefined>;
};
const es = (r: Record<string, string | undefined>, espera: Record<string, string | undefined>, msg: string) =>
  ok(Object.entries(espera).every(([k, v]) => (v === undefined ? r[k] === undefined : (r[k] ?? '').includes(v))), msg, r);

console.log('\n— Bienes —');
es(propone('ps-bienes-general', 'Adquisición de una camioneta pick up', 'Una camioneta 4x4, con tanque de combustible de 80 litros. Se entrega en 30 días calendario.'),
  { modalidad_pago: 'suma_alzada', modalidad_pago_principal: 'un único pago', modalidad_pago_detalle: undefined, subcontratacion: 'permitida', vicios_ocultos_plazo: 'un (1) año', plazo_respuesta: undefined }, 'Camioneta: suma alzada, pago único, un año; el plazo de respuesta no se inventa');
es(propone('ps-bienes-general', 'Suministro de 5000 galones de combustible diésel', 'Se atiende según consumo durante 12 meses.'),
  { modalidad_pago: 'precios_unitarios', modalidad_pago_principal: 'pagos a cuenta', modalidad_pago_detalle: 'entrega parcial' }, 'Combustible: precios unitarios y pagos por entrega');
es(propone('ps-bienes-general', 'Suministro e instalación de un grupo electrógeno', 'Un grupo electrógeno.'), { modalidad_pago_principal: 'un único pago' }, '«Suministro e instalación» es una sola entrega');
es(propone('ps-bienes-general', 'Adquisición de útiles de escritorio', ''), { modalidad_pago: undefined, modalidad_pago_principal: undefined }, 'Sin cantidades ni entregas no se adivina el pago');
es(propone('ps-vaso-de-leche', 'Adquisición de insumos para el Programa del Vaso de Leche'), { modalidad_pago_principal: 'pagos a cuenta', vicios_ocultos_plazo: 'un (1) año' }, 'Vaso de Leche: pagos por entrega');

console.log('\n— Servicios y consultoría —');
es(propone('ps-servicios-general', 'Servicio de limpieza de la sede central', 'Por doce (12) meses.'), { modalidad_pago: 'suma_alzada', modalidad_pago_principal: 'pagos a cuenta', modalidad_pago_detalle: 'mensual' }, 'Limpieza por doce meses: pago mensual');
es(propone('ps-servicios-general', 'Servicio de mensajería', 'Unos 300 envíos estimados al mes, por doce (12) meses.'), { modalidad_pago: 'precios_unitarios', modalidad_pago_detalle: 'mensual' }, 'Mensajería: precios unitarios, cada mes');
es(propone('uit-tdr', 'Servicio de elaboración de un video institucional', 'Se pagará en un único pago.'), { modalidad_pago_principal: 'un único pago' }, 'Lo que se contó manda');
const doc = (n: number) => ({ tablas: { entregables: Array.from({ length: n }, (_, i) => [String(i + 1), `Informe ${i + 1}`, 'Contenido', `${(i + 1) * 20} días calendario`]) } });
es(propone('uit-tdr', 'Servicio de asesoría legal', '', doc(3)), { modalidad_pago_principal: 'pagos a cuenta', modalidad_pago_detalle: 'entregable' }, 'Tres entregables: pago por entregable');
es(propone('uit-tdr', 'Servicio de asesoría legal', '', doc(1)), { modalidad_pago_principal: 'un único pago', modalidad_pago_detalle: undefined }, 'Un solo informe: pago único');
es(propone('ps-expertos-gerentes', 'Contratación de evaluador experto'), { subcontratacion: 'prohibida' }, 'Evaluador experto: no cabe subcontratar');
es(propone('ps-expertos-gerentes', 'Contratación de gerente de proyecto'), { subcontratacion: undefined }, 'Gerente de proyecto: lo decide la Entidad');

console.log('\n— Obras y consultoría de obras —');
es(propone('ps-obras-solo-construccion', 'Mejoramiento de la I.E. N° 1'), { vicios_ocultos_plazo: 'siete (7) años', modalidad_pago: undefined }, 'Obra: siete años; la modalidad depende de los metrados');
es(propone('ps-consultoria-obras', 'Elaboración del expediente técnico del puente'), { plazo_responsabilidad: 'tres (3) años', modalidad_pago: undefined }, 'Expediente técnico: tres años');
es(propone('ps-consultoria-obras', 'Supervisión de la ejecución de la obra del puente'), { plazo_responsabilidad: 'siete (7) años', modalidad_pago: 'tarifas' }, 'Supervisión de obra: siete años y tarifas');
es(propone('ps-consultoria-obras', 'Supervisión de la elaboración del expediente técnico del puente'), { plazo_responsabilidad: undefined, modalidad_pago: 'tarifas' }, 'Supervisar un expediente no es supervisar la obra');
ok(!/artículo 130 del Reglamento/.test(JSON.stringify(obtenerPlantilla('ps-consultoria-obras'))), 'La consultoría de obras cita el artículo 161, no el 130');

console.log('\n— En todos los formatos —');
for (const p of listarPlantillas()) {
  const yaDicho = { opciones: { modalidad_pago: 'esquema_mixto', subcontratacion: 'prohibida' }, campos: { vicios_ocultos_plazo: 'dos (2) años', plazo_responsabilidad: 'diez (10) años', modalidad_pago_principal: 'un único pago' } };
  const r = propone(p.id, 'Servicio de limpieza', 'Por doce (12) meses, a demanda.', yaDicho);
  const pisa = ['modalidad_pago', 'subcontratacion', 'vicios_ocultos_plazo', 'plazo_responsabilidad', 'modalidad_pago_principal', 'modalidad_pago_detalle', 'plazo_respuesta'].filter((k) => r[k] !== undefined);
  if (pisa.length) ok(false, `${p.id}: no pisa lo decidido`, pisa);
}
ok(true, 'Revisados los formatos: lo ya decidido no se toca');

console.log('\n— Avisos bajo el mínimo de la Ley —');
const avisa = (id: string, titulo: string, previas: Record<string, unknown>) => {
  const p = obtenerPlantilla(id)!;
  return controlesDelDocumento(p, normalizarRespuestas(previas, titulo, p), `# REQUERIMIENTO\n\n**${titulo}**\n\n## 1. FINALIDAD`, () => false).filter((a) => a.validacion === 'minimos_de_ley').length;
};
ok(avisa('ps-bienes-general', 'Compra de laptops', { campos: { vicios_ocultos_plazo: 'seis (6) meses' } }) === 1, 'Seis meses en bienes: avisa');
ok(avisa('ps-bienes-general', 'Compra de laptops', { campos: { vicios_ocultos_plazo: 'doce (12) meses' } }) === 0, 'Doce meses: no');
ok(avisa('ps-consultoria-obras', 'Supervisión de la obra del puente', { opciones: { modalidad_pago: 'suma_alzada' }, campos: { plazo_responsabilidad: 'tres (3) años' } }) === 2, 'Supervisión a suma alzada y por tres años: dos avisos');
ok(avisa('ps-consultoria-obras', 'Elaboración del expediente técnico del puente', { opciones: { modalidad_pago: 'suma_alzada' }, campos: { plazo_responsabilidad: 'tres (3) años' } }) === 0, 'Expediente técnico a suma alzada y tres años: sin avisos');

console.log('\n— El plazo de respuesta se trae del anterior —');
const traer = (v: string) => datosDeTusRequerimientos([{ campos: { plazo_respuesta: v } }], obtenerPlantilla('ps-bienes-general')!, { campos: {}, tablas: {} }).campos.plazo_respuesta;
ok(traer('5') === '5' && traer('cinco (5) días calendario') === 'cinco (5) días calendario', 'Se trae el de la Entidad');
ok(traer('asdasd') === undefined, 'El relleno, no');

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ Todo bien');
process.exit(fallas ? 1 : 0);
