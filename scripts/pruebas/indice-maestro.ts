/**
 * El índice maestro del requerimiento (César, doc 18, 01/12/2026): los 60
 * controles, los cálculos y las reglas con que se comprueba al juez.
 *
 * No llama a Gemini ni a la base. La corrida con un documento real está en
 * `auditoria-requerimiento.ts`.
 *
 * Uso: npx tsx scripts/pruebas/indice-maestro.ts
 */
import { calcularDelRequerimiento } from '@/lib/evaluacion/requerimiento/calculos';
import { citaEnElFragmento, sinCodigos } from '@/lib/evaluacion/requerimiento/cita-textual';
import { aTiempo, fila, leerRespuestaDelJuez, planificarRevision, unirHallazgos, type ControlPorRevisar } from '@/lib/evaluacion/requerimiento/evaluar-indice';
import {
  CAPITULOS,
  CONTROLES,
  GRUPOS,
  NOMBRE_ESTADO,
  aplicaAlObjeto,
  capituloDelControl,
  capituloDelHallazgo,
  cerrarEstados,
  controlPorId,
} from '@/lib/evaluacion/requerimiento/indice-maestro';
import { segmentarRequerimiento } from '@/lib/evaluacion/requerimiento/segmentar';
import { fusionarConElContraste, normalizarAuditoria, sinOmisiones, type HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { aplicarConfirmacion, leerConfirmacion } from '@/lib/evaluacion/requerimiento/confirmar-omisiones';
import { REVISAR_EN_MENORES, controlSegunRegimen, reglasDelRegimen } from '@/lib/evaluacion/requerimiento/contratos-menores';
import { CRITERIO_NO_UNIFORME, SIN_DETERMINAR, discrepanciaEnTexto, etiquetaDelCriterio, pertinenciaDe, leerDiscrepancia, permiteLoObservado, revisarAplicable, soloPorLaFecha, unirDiscrepancias } from '@/lib/evaluacion/requerimiento/discrepancias';
import { ContrasteZ } from '@/lib/evaluacion/requerimiento/esquemas';
import { seCompletaEnElResto, sirveElHallazgo, sistemaDelJuez as juezDeBases } from '@/lib/evaluacion/requerimiento/contrastar';
import { TEMAS } from '@/lib/evaluacion/requerimiento/comprobaciones';
import { EXIGIBLES, dependeDeLoNoLeido, estaSinCompletar, exigiblesDe, siNoLoTrata, soloFaltaDetalle } from '@/lib/evaluacion/requerimiento/exigibles';
import { esDelRegimenAnterior, juntar, parejasPosibles } from '@/lib/evaluacion/requerimiento/depurar';
import { completarEscaneadas } from '@/lib/evaluacion/requerimiento/leer-paginas';
import { nombrarPaginas } from '@/lib/evaluacion/requerimiento/nombrar-paginas';
import { MARCO_GENERAL, articulosCitados, marcoGeneral, citaComprobada, fundamentoComprobado, normaComprobada, sinDeclararNulidad } from '@/lib/evaluacion/requerimiento/normas';
import { fundamentarConLaBiblioteca } from '@/lib/evaluacion/bases/biblioteca';
import { extractPdfText, textoPorPagina } from '@/lib/ai/pdf';
import { PDFDocument } from 'pdf-lib';
import { promptDeAuditoriaTdr, promptDelResumen } from '@/lib/ai/evaluator-prompts';
import { conEdicion, fundamentoCompleto } from '@/lib/evaluacion/requerimiento/observaciones';
import { piezasDeObservaciones } from '@/lib/evaluacion/requerimiento/informe-observaciones';
import type { ObjetoDeContratacion, Regimen } from '@/lib/evaluacion/requerimiento/comprobaciones';

void (async () => {
let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};
const partir = (t: string) => segmentarRequerimiento(t, { conPaginas: true });
const calcular = (t: string, objeto: ObjetoDeContratacion, regimen: Regimen = 'seleccion') =>
  calcularDelRequerimiento(partir(`[[PÁGINA 4]]\n${t}`), { regimen, objeto }).map((h) => h.id);

// ── La matriz ──
console.log('La matriz');
ok(CONTROLES.length === 60, `60 controles (${CONTROLES.length})`);
ok(new Set(CONTROLES.map((c) => c.id)).size === 60, 'sin códigos repetidos');
const porCapitulo = CAPITULOS.map((k) => CONTROLES.filter((c) => capituloDelControl(c.id) === k.n).length);
ok(porCapitulo.join() === '8,16,17,6,5,8', `por capítulo, los del documento: ${porCapitulo.join(', ')}`);
ok(controlPorId('3.8') && controlPorId('5.4'), 'incluye los numerales sin subnumeral (3.8 y 5.4)');
ok(CONTROLES.every((c) => c.revisar.length > 0 && GRUPOS.some((g) => g.id === c.grupo)), 'todos dicen qué se revisa y tienen grupo');
ok(GRUPOS.every((g) => CONTROLES.some((c) => c.grupo === g.id)), 'ningún grupo vacío');
ok(CONTROLES.every((c) => !c.reconocer.global), 'ninguna expresión con /g (guardaría su posición entre llamadas)');

// ── Respuesta 1: «Omitido» es que falta un contenido exigible ──
const exigidos = (r: Regimen | null, o: ObjetoDeContratacion | null) => CONTROLES.flatMap((c) => exigiblesDe(c.id, r, o).map((e) => e.id)).join();
ok(EXIGIBLES.every((e) => controlPorId(e.control) && e.id.startsWith(`${e.control}/`)) && new Set(EXIGIBLES.map((e) => e.id)).size === EXIGIBLES.length, 'cada contenido exigible es de un control que existe');
ok(
  EXIGIBLES.every((e) => (e.regimen ?? (['seleccion', 'menor_8uit'] as Regimen[])).every((r) => citaComprobada(e.sustento, r))),
  'cada uno tiene su norma, y es de las de su régimen',
);
ok(exigidos('seleccion', 'servicios') === '1.2.2/a,1.2.3/a,2.1.1/a,3.1.1/a,3.3.1/a,3.4.1/a,6.1.1/a', 'selección, servicios: finalidad, objetivo, alcance, modalidad de pago, plazo, lugar y la habilitación obligatoria');
ok(exigidos('seleccion', 'obras') === '1.2.2/a,1.2.3/a,2.2.3/a,3.1.1/a,3.2.1/a,3.3.1/a,6.1.1/a', 'selección, obras: con sistema de entrega y, si no es solo construcción, objetivos funcionales (154.3)');
ok(exigidos('menor_8uit', 'bienes') === '1.2.2/a,1.2.3/a,2.1.1/a,3.6.1/a,3.10.1/a,3.11.3/a,3.11.3/b,6.1.1/b', 'contrato menor: finalidad, objetivo, alcance y las cláusulas del 227.5 y 229.3');
ok(exigidos(null, null) === '1.2.2/a,1.2.3/a', 'sin régimen ni objeto solo se exige lo que no depende de ellos');
ok((['3.7.1', '3.7.2', '4.2.1', '4.3.1'] as const).every((id) => !exigiblesDe(id, 'seleccion', 'servicios').length && !exigiblesDe(id, 'menor_8uit', 'servicios').length), 'mora, otras penalidades, conformidad y pago no salen «Omitido» en esta etapa');

// ── Respuesta 2: los contratos menores, con sus reglas ──
const enMenor = CONTROLES.map((c) => controlSegunRegimen(c, 'menor_8uit'));
ok(Object.keys(REVISAR_EN_MENORES).every((id) => controlPorId(id)), 'las reglas de contratos menores son de controles que existen');
ok(
  ['Cumple', 'Omitido', 'Observado', 'No aplica', 'No verificable'].every((n) => Object.values(NOMBRE_ESTADO).includes(n)) &&
    NOMBRE_ESTADO.conforme === 'Cumple' && NOMBRE_ESTADO.con_observacion === 'Observado' && NOMBRE_ESTADO.no_corresponde === 'No aplica',
  'los estados son los cinco de César',
);
ok(/riesgo concreto, pide el mínimo indispensable/.test(REVISAR_EN_MENORES['6.1.2'].join()) && /condición del requerimiento/.test(REVISAR_EN_MENORES['5.3.1'].join()), 'contrato menor: riesgo, mínimo indispensable y perfil como condición del requerimiento');
ok(/1 UIT/.test(REVISAR_EN_MENORES['5.1.1'].join()) && /literal c del artículo 24/.test(REVISAR_EN_MENORES['5.1.1'].join()), 'contrato menor: la excepción del RNP hasta 1 UIT');
ok(/226\.1/.test(reglasDelRegimen('menor_8uit')) && /bonificaciones/.test(reglasDelRegimen('menor_8uit')) && /un solo tope/.test(reglasDelRegimen('menor_8uit')), 'contrato menor: reglas internas (226.1), lo exclusivo de selección y un solo tope');
const ajeno = enMenor.filter((c) => /estrategia de contrataci[óo]n|seg[úu]n la base est|son las de la base|la de la base|factores? de evaluaci|postor(?:es)?\b|veces la cuant[íi]a/i.test(c.revisar.join(' ')) || /estrategia|bases?\b/i.test((c.evidencia ?? []).join(' ')));
ok(
  ajeno.filter((c) => !c.soloPara).length === 0,
  `un contrato menor no se revisa con bases ni estrategia de contratación${ajeno.length ? ` (${ajeno.map((c) => c.id).join(', ')})` : ''}`,
);
const articulosEnMenor = enMenor.filter((c) => !c.soloPara).flatMap((c) => [...c.revisar.join(' ').matchAll(/\b(?:art(?:[íi]culo|s?\.)\s*)(\d{2,3})\b|\b(\d{2,3})\.\d\b/g)].map((m) => `${c.id}:${m[1] ?? m[2]}`));
const fueraDeLista = articulosEnMenor.filter((x) => ![24, 34, 46, 60, 67, 69, 81, 120, 144, 145, 226, 227, 228, 229, 330].includes(Number(x.split(':')[1])));
ok(fueraDeLista.length === 0, `ni con artículos de los procedimientos de selección${fueraDeLista.length ? `: ${fueraDeLista.join(', ')}` : ''}`);
ok(['6.1.2', '6.2.1', '6.2.2', '5.3.1'].every((id) => /necesario para ejecutar la prestación y proporcional/.test(controlSegunRegimen(controlPorId(id)!, 'menor_8uit').revisar.join())), 'experiencia y personal: necesidad y proporcionalidad');
ok(/229\.2/.test(controlSegunRegimen(controlPorId('3.7.1')!, 'menor_8uit').revisar.join()) && /conciliación/.test(controlSegunRegimen(controlPorId('3.10.1')!, 'menor_8uit').revisar.join()), 'penalidades por el 229.2 y controversias por conciliación');
ok(controlSegunRegimen(controlPorId('6.1.2')!, 'seleccion') === controlPorId('6.1.2'), 'en selección los controles no cambian');
ok(citaComprobada('numeral 229.2 del artículo 229 del Reglamento', 'menor_8uit') && !citaComprobada('numeral 229.2 del artículo 229 del Reglamento', 'seleccion'), 'el 229.2 se cita solo en contratos menores');
ok(!citaComprobada('numeral 119.2 del artículo 119 del Reglamento', 'menor_8uit') && !citaComprobada('artículo 44 del Reglamento', 'menor_8uit') && !citaComprobada('artículo 70 de la Ley', 'menor_8uit'), 'y en ellos no se citan el 119, el 44 ni el 70');
ok(marcoGeneral('menor_8uit').every((m) => citaComprobada(m.split(':')[0], 'menor_8uit')), 'todo su marco general está en su lista');
ok(/siempre null/.test(reglasDelRegimen('menor_8uit')) && !/229/.test(reglasDelRegimen('seleccion')), 'cada régimen recibe sus reglas');
ok(!aplicaAlObjeto(controlPorId('2.2.6')!, 'servicios') && aplicaAlObjeto(controlPorId('2.2.6')!, 'bienes'), 'envase y embalaje, solo en bienes');
ok(!aplicaAlObjeto(controlPorId('3.11.2')!, 'bienes') && aplicaAlObjeto(controlPorId('3.11.2')!, 'obras'), 'liquidación, solo en obras y consultoría de obras');
const todoElTexto = CONTROLES.flatMap((c) => c.revisar).join('\n');
ok(!/nulo de pleno derecho|insubsanable/i.test(todoElTexto), 'ningún control declara la nulidad');
ok(!/(?:Resoluci[óo]n|Pronunciamiento|Opini[óo]n|IVN)[^\n]{0,12}N[.°º]/i.test(todoElTexto), 'ningún precedente escrito a mano: salen de la biblioteca');
ok(/tres centros/.test(controlPorId('3.10.1')!.revisar.join()) && !/dos a cinco|2 a 5/.test(todoElTexto), 'JPRD: tres centros (D.S. 001-2026-EF)');
ok(capituloDelHallazgo({ control: '5.1.1', categoria: 'otro' }) === 5 && capituloDelHallazgo({ categoria: 'conformidad' }) === 4, 'capítulo por control o, si no hay, por categoría');

const tabla = partir('[[PÁGINA 45]]\n2. ANEXO\nRelación de vehículos de la sede:\n20 | EGK 552 | MITSUBISHI | L200\n21 | EGK 411 | MITSUBISHI | NATIVA');
ok(tabla.length === 1 && tabla[0].numeral === '2', 'las filas de una tabla no se toman como numerales');
ok(controlPorId('1.2.3')!.reconocer.test('1. OBJETO DE LA CONTRATACION'), 'el objetivo se busca también en «objeto de la contratación»');
ok(/plazo máximo de un \(1\) año/.test(controlPorId('3.11.1')!.revisar.join()), 'vicios ocultos: la fórmula de las bases estándar no se observa');

// ── El plan ──
console.log('\nEl plan');
const tdr = partir(`[[PÁGINA 1]]
1. DENOMINACIÓN DE LA CONTRATACIÓN
Servicio de mantenimiento de ascensores de la sede central.
2. FINALIDAD PÚBLICA
Garantizar el traslado seguro de usuarios y trabajadores.
3. PENALIDADES
a) Penalidad por mora conforme al Reglamento.`);
const plan = planificarRevision(tdr, { regimen: 'seleccion', objeto: 'servicios' });
const enJuez = [...plan.porGrupo.values()].flat();
const estadoDe = (id: string) => plan.resueltos.find((r) => r.id === id)?.estado;
ok(plan.resueltos.length + enJuez.length === 60, 'cada control está en un solo lado: el código o el juez');
ok(estadoDe('2.2.6') === 'no_corresponde' && estadoDe('2.1.2') === 'no_corresponde', 'lo de bienes u obras no corresponde en un servicio');
ok(estadoDe('2.2.9') === 'no_corresponde' && estadoDe('6.3.3') === 'no_corresponde', 'BIM y consorcio en un servicio, sin cláusulas: «No aplica» (no se activan)');
ok(estadoDe('2.2.11') === 'no_verificable' && /riesgos/.test(plan.resueltos.find((r) => r.id === '2.2.11')!.falta!), 'seguros sin cláusulas: «No verificable», y dice qué dato falta');
const combinaciones = (['seleccion', 'menor_8uit', null] as Array<Regimen | null>).flatMap((regimen) => (['bienes', 'servicios', 'consultoria_obras', 'obras', null] as Array<ObjetoDeContratacion | null>).map((objeto) => ({ regimen, objeto })));
ok(
  combinaciones.every((x) => planificarRevision([], x).resueltos.every((r) => ['no_verificable', 'no_corresponde'].includes(r.estado) && !!r.motivo && (r.estado !== 'no_verificable' || !!r.falta))),
  'en todos los regímenes y objetos: nunca «No previsto», y «No verificable» siempre dice qué falta',
);
ok(
  combinaciones.every((x) => ['3.3.1', '4.2.1', '4.3.1'].every((id) => planificarRevision([], x).resueltos.find((r) => r.id === id)?.estado !== 'no_corresponde')),
  'plazo, conformidad y pago (controles principales) nunca salen «No aplica»',
);
ok(siNoLoTrata('2.2.9', 'seleccion', 'obras').estado === 'no_verificable' && siNoLoTrata('3.9.2', 'seleccion', 'obras').estado === 'no_verificable' && siNoLoTrata('3.9.2', 'seleccion', 'bienes').estado === 'no_corresponde', 'en obras, BIM y el incentivo no se descartan sin sus documentos');
ok(estadoDe('1.1.3') === 'no_verificable' && !!plan.resueltos.find((r) => r.id === '1.1.3')?.falta, 'sin CMN: «No verificable», y dice qué falta');
ok(['1.2.3', '3.1.1', '3.3.1'].every((id) => enJuez.some((i) => i.control.id === id && i.exigibles.length > 0 && i.clausulas.length === 0)), 'lo exigible sin cláusulas va al juez');
ok(estadoDe('4.2.1') === 'no_verificable' && /No es una omisión/.test(plan.resueltos.find((r) => r.id === '4.2.1')!.motivo) && estadoDe('4.3.1') === 'no_verificable', 'conformidad y pago sin tratar: se comprueban en las bases o el contrato');
const planMenor = planificarRevision(tdr, { regimen: 'menor_8uit', objeto: 'servicios' });
const juezMenor = [...planMenor.porGrupo.values()].flat();
const enPlanMenor = (id: string) => planMenor.resueltos.find((r) => r.id === id);
ok(enPlanMenor('4.2.1')?.estado === 'no_verificable' && /229\.4/.test(enPlanMenor('4.2.1')!.motivo) && /229\.4/.test(enPlanMenor('4.3.1')!.motivo), 'contrato menor: si no los trata, dice qué norma los completa');
ok(['3.10.1', '3.11.3'].every((id) => juezMenor.some((i) => i.control.id === id && i.exigibles.length > 0)), 'contrato menor: las cláusulas exigibles van al juez');
ok(enPlanMenor('3.6.1')?.estado === 'no_corresponde', 'la cláusula de garantías no se exige si no hay pago anticipado');
ok(enPlanMenor('3.3.1')?.estado === 'no_verificable' && /228\.5/.test(enPlanMenor('3.3.1')!.motivo), 'contrato menor: el inicio del plazo lo completa el 228.5');
const sinPenal = planificarRevision(partir('[[PÁGINA 1]]\n1. FINALIDAD PÚBLICA\nAtender a los usuarios de la sede.'), { regimen: 'menor_8uit', objeto: 'bienes' });
ok(['3.7.1', '3.7.2'].every((id) => /facultativo \(numeral 229\.2/.test(sinPenal.resueltos.find((r) => r.id === id)?.motivo ?? '')), 'contrato menor sin penalidades: no es una omisión (229.2)');
ok(juezMenor.some((i) => i.control.id === '6.1.1'), 'la habilitación va siempre al juez: puede faltar sin que nada la nombre');
ok(['[CONSIGNAR EL PLAZO DE ENTREGA]', 'Plazo: ________ días', 'Ejemplo de redacción: El plazo es de 30 días', '[Indicar la finalidad pública]', 'Esta nota debe ser eliminada una vez culminada', 'En este caso podría considerarse lo siguiente', '[…]'].every(estaSinCompletar), 'reconoce campos vacíos, notas de llenado y ejemplos');
ok(!['El plazo de entrega es de treinta (30) días calendario.', 'La finalidad pública es atender a los usuarios [Anexo 1].', 'Se indicará el lugar de entrega, por ejemplo, el almacén central.', '[DATO POR CONFIRMAR]'].some(estaSinCompletar), 'y no confunde un texto ya completado');
ok(!/228|229|144/.test(siNoLoTrata('4.2.1', null).motivo), 'sin régimen no se afirma qué norma lo completa');

// ── Los cálculos ──
console.log('\nLos cálculos: lo que deben observar');
ok(calcular('D. PARTICIPACIÓN EN CONSORCIO\n6.1 Requisitos\nEl número máximo de consorciados es de tres (3) integrantes. El porcentaje mínimo de participación de cada consorciado es de 40%.', 'servicios').includes('calculo_consorcio_suma'), 'consorcio: 3 × 40 % = 120 %');
const conMayor = '7. CONSORCIO\nEl porcentaje mínimo de participación de cada consorciado es de 40%. El porcentaje mínimo de participación en la ejecución del contrato, para el integrante del consorcio que acredite mayor experiencia, es de 30%.';
ok(calcular(conMayor, 'obras').includes('calculo_consorcio_mayor_experiencia'), 'consorcio: 30 % de quien acredita más y 40 % de cada uno');
ok(calcular('8. VICIOS OCULTOS\nEl contratista es responsable por los vicios ocultos por un plazo de seis (6) meses contado desde la conformidad.', 'bienes').includes('calculo_vicios_ocultos'), 'vicios ocultos: 6 meses en bienes');
ok(calcular('8. VICIOS OCULTOS\nEl plazo de responsabilidad por vicios ocultos es de cinco (5) años desde la recepción.', 'obras').includes('calculo_vicios_ocultos'), 'vicios ocultos: 5 años en obras');
ok(calcular('9. FORMA DE PAGO\nEl pago se realizará dentro de los quince (15) días hábiles siguientes a la conformidad.', 'servicios').includes('calculo_plazo_de_pago'), 'pago a 15 días hábiles');
ok(calcular('9. FORMA DE PAGO\nEl pago se realizará dentro de los quince (15) días hábiles siguientes a la conformidad.', 'servicios', 'menor_8uit').includes('calculo_plazo_de_pago'), 'el plazo de pago es de la Ley: también en contratos menores');
ok(calcular('10. CONFORMIDAD\nLa conformidad será emitida por el área usuaria en un plazo de treinta (30) días.', 'servicios').includes('calculo_plazo_de_conformidad'), 'conformidad a 30 días');
ok(calcular('11. PENALIDAD POR MORA\nF = 0.25 para plazos mayores a sesenta (60) días; F = 0.40 para plazos menores o iguales.', 'servicios').includes('calculo_factor_f'), 'mora: F = 0.25 en servicios');
ok(calcular('11. PENALIDADES\nLas penalidades se aplican hasta un máximo de veinte por ciento (20%) del monto del contrato.', 'bienes').includes('calculo_tope_de_penalidades'), 'penalidades hasta 20 %');
ok(calcular('12. ADELANTOS\nSe otorgará un adelanto directo de hasta el 40% del monto del contrato.', 'servicios').includes('calculo_adelanto_directo'), 'adelanto directo de 40 %');
ok(calcular('13. PERSONAL CLAVE\nJefe de proyecto con capacitación mínima de 300 horas en gestión.', 'servicios').includes('calculo_horas_de_capacitacion'), 'capacitación de 300 horas en servicios');
ok(calcular('14. EXPERIENCIA DEL POSTOR EN LA ESPECIALIDAD\nMonto facturado acumulado durante los ocho (8) años anteriores a la fecha de la presentación de ofertas.', 'bienes').includes('calculo_periodo_de_experiencia'), 'experiencia de 8 años en bienes');

console.log('\nLos cálculos: lo que NO deben observar');
const limpios: Array<[string, string, ObjetoDeContratacion, Regimen?]> = [
  ['consorcio 2 × 40 %', 'El número máximo de consorciados es de 2. El porcentaje mínimo de participación de cada consorciado es de 40%.', 'servicios'],
  ['vicios ocultos de un (1) año', '8. VICIOS OCULTOS\nEl contratista es responsable por la calidad ofrecida y por los vicios ocultos por un plazo no menor de un (1) año.', 'servicios'],
  ['vicios ocultos de doce (12) meses', '8. VICIOS OCULTOS\nEl plazo de responsabilidad por vicios ocultos es de doce (12) meses.', 'bienes'],
  ['garantía comercial de 6 meses junto a vicios ocultos', '8. GARANTÍA\nEl proveedor es responsable de la garantía comercial por seis (6) meses. Los vicios ocultos se rigen por la Ley.', 'bienes'],
  ['vicios ocultos de 3 años en un expediente técnico', '8. VICIOS OCULTOS\nLa responsabilidad por vicios ocultos es de tres (3) años.', 'consultoria_obras'],
  ['pago a 10 días hábiles, prorrogable 5', '9. PAGO\nEl pago se realiza dentro de los diez (10) días hábiles siguientes a la conformidad, prorrogables por cinco (5) días hábiles.', 'servicios'],
  ['conformidad a 7 días y a 20 con pruebas', '10. CONFORMIDAD\nLa conformidad se emite en un plazo de siete (7) días. Si hay pruebas, la conformidad se emite en un plazo de veinte (20) días.', 'bienes'],
  ['plazo de subsanación de 30 días', '10. CONFORMIDAD\nDe haber observaciones antes de emitir la conformidad, se otorga un plazo para subsanar de hasta 30 días.', 'servicios'],
  ['F = 0.40', '11. PENALIDAD POR MORA\nF = 0.40', 'servicios'],
  ['F = 0.15 en obras', '11. PENALIDAD POR MORA\nF = 0.15 para plazos mayores a 120 días.', 'obras'],
  ['tope de 10 %', '11. PENALIDADES\nLa suma de las penalidades no debe exceder el diez por ciento (10%) del monto vigente del contrato.', 'servicios'],
  ['adelanto directo de 30 %', '12. ADELANTOS\nAdelanto directo de hasta 30% del monto del contrato original.', 'servicios'],
  ['120 horas de capacitación', '13. PERSONAL CLAVE\nJefe con capacitación de 120 horas.', 'servicios'],
  ['300 horas en consultoría de obras (otra base)', '13. PERSONAL CLAVE\nJefe con capacitación de 300 horas.', 'consultoria_obras'],
  ['capacitación que se da a la entidad', '13. CAPACITACIÓN\nComo prestación accesoria, un especialista brindará capacitación de 200 horas al personal de la entidad.', 'servicios'],
  ['10 años en bienes', '14. EXPERIENCIA DEL POSTOR\nMonto facturado durante los diez (10) años anteriores a la fecha de la presentación de ofertas.', 'bienes'],
  ['25 años en mantenimiento vial', '14. EXPERIENCIA DEL POSTOR\nMonto facturado durante los veinticinco años anteriores a la fecha de presentación de ofertas.', 'servicios'],
  ['F = 0.25 en un contrato menor', '11. PENALIDADES\nF = 0.25 de mora.', 'servicios', 'menor_8uit'],
  ['lo que cuesta cada penalidad no es el tope de la suma', '11. OTRAS PENALIDADES\nPor cada día de retraso se aplicará hasta el 15% del monto del contrato. Las penalidades por informe se calculan con un máximo de 20% del monto del entregable.', 'servicios', 'menor_8uit'],
  ['ni en un procedimiento de selección', '11. OTRAS PENALIDADES\nOtras penalidades: hasta 25% de la UIT por ocurrencia, según el monto del contrato.', 'servicios'],
  ['penalidades hasta 10 % en un contrato menor', '11. PENALIDADES\nLa suma de las penalidades no puede exceder el 10% del monto del contrato menor.', 'servicios', 'menor_8uit'],
  ['adelanto de 40 % en un contrato menor (lo ve el juez)', '12. ADELANTOS\nAdelanto directo de hasta 40% del monto del contrato.', 'servicios', 'menor_8uit'],
  ['consorcio, capacitación y años de experiencia en un contrato menor', '6. REQUISITOS\nEl número máximo de consorciados es de 3. El porcentaje mínimo de participación de cada consorciado es de 40%. Jefe con capacitación de 300 horas. Experiencia del postor durante los ocho (8) años anteriores a la fecha de presentación de ofertas.', 'servicios', 'menor_8uit'],
];
for (const [nombre, t, objeto, regimen] of limpios) {
  const r = calcular(t, objeto, regimen);
  ok(r.length === 0, `${nombre}${r.length ? ` → ${r.join(', ')}` : ''}`);
}
const topeMenor = calcularDelRequerimiento(partir('[[PÁGINA 4]]\n11. PENALIDADES\nLas penalidades se aplican hasta un máximo de veinte por ciento (20%) del monto del contrato.'), { regimen: 'menor_8uit', objeto: 'servicios' })[0];
ok(topeMenor?.id === 'calculo_tope_de_penalidades' && topeMenor.fundamento_normativo?.[0].norma === 'numeral 229.2 del artículo 229 del Reglamento' && /contrato menor/.test(topeMenor.descripcion), 'contrato menor: penalidades hasta 20 % se observa con el 229.2');
const confMenor = calcularDelRequerimiento(partir('[[PÁGINA 4]]\n10. CONFORMIDAD\nLa conformidad será emitida por el área usuaria en un plazo de treinta (30) días.'), { regimen: 'menor_8uit', objeto: 'bienes' })[0];
ok(confMenor?.id === 'calculo_plazo_de_conformidad' && /229\.4/.test(confMenor.fundamento_normativo![0].norma) && citaComprobada(confMenor.fundamento_normativo![0].norma, 'menor_8uit'), 'contrato menor: conformidad a 30 días, por el 144.3 y el 229.4');
const calculado = calcularDelRequerimiento(partir('[[PÁGINA 9]]\n9. FORMA DE PAGO\na) El pago se realizará dentro de los quince (15) días hábiles siguientes a la conformidad.'), { regimen: 'seleccion', objeto: 'servicios' })[0];
ok(calculado?.ubicacion_detalle?.pagina === '9' && calculado.ubicacion_detalle.literal === 'a)' && calculado.control === '4.3.1', 'el cálculo trae página, literal y control');

// ── Lo que dice el juez, comprobado ──
console.log('\nLa respuesta del juez');
const clausulas = partir('[[PÁGINA 5]]\n5. OTRAS PENALIDADES\na) Se aplicarán las penalidades que la entidad considere pertinentes durante el servicio.');
const item = (id: string, regimen: Regimen | null = null, n = 1): ControlPorRevisar => ({
  control: controlSegunRegimen(controlPorId(id)!, regimen),
  exigibles: exigiblesDe(id, regimen, 'servicios'),
  clausulas: clausulas.slice(0, n),
});
const precedentes = [{ id: 'f1', document_id: 'd1', tipo: 'pronunciamiento', numero: 'Pronunciamiento N° 242-2026/OECE-DSAT', content: 'En ese sentido, las otras penalidades deben consignar sus supuestos de aplicación y su forma de cálculo.' }];
const iLiteral = clausulas.findIndex((c) => c.literal === 'a)') + 1;
const base = { clausula: `C${iLiteral}`, titulo: 'Otras penalidades sin supuestos', severidad: 'alto', extracto_literal: 'Se aplicarán las penalidades que la entidad considere pertinentes', descripcion: 'd', recomendacion: 'r', solicitud: 'precisar' };
const leer = (crudo: object, items: ControlPorRevisar[], regimen: Regimen | null = null) => leerRespuestaDelJuez(crudo, { grupo: 'penalidades', items, clausulas, precedentes, regimen });

const r1 = leer(
  {
    controles: [{ id: '3.7.2', estado: 'conforme', motivo: 'bien' }],
    hallazgos: [
      { ...base, control: '3.7.2', fuentes: [{ codigo: 'F1', criterio: 'Deben tener supuestos.', cita: 'las otras penalidades deben consignar sus supuestos de aplicación', aplicabilidad: 'Mismo régimen y objeto.' }, { codigo: 'F9', criterio: 'inventado' }], posible_nulidad: { disposicion: 'artículo 119 del Reglamento', acto: '', incidencia: 'x' } },
      { ...base, control: '9.9.9' },
    ],
  },
  [item('3.7.2')],
);
ok(r1.hallazgos.length === 1, 'descarta un hallazgo de un control que no existe');
ok(r1.hallazgos[0].fuentes?.length === 1 && /Aplicación al caso/.test(r1.hallazgos[0].fuentes![0].criterio), 'solo cita lo que tuvo delante, y dice por qué aplica');
ok(!r1.hallazgos[0].posible_nulidad, 'sin acto afectado no hay «posible nulidad»');
ok(r1.hallazgos[0].ubicacion_detalle?.pagina === '5' && r1.hallazgos[0].ubicacion_detalle.literal === 'a)', 'la ubicación sale de la cláusula');
ok(r1.controles[0].estado === 'con_observacion', 'con un hallazgo no puede quedar «Conforme»');
const sinFrase = leer({ hallazgos: [{ ...base, control: '3.7.2', fuentes: [{ codigo: 'F1', criterio: 'Prohíbe las otras penalidades.', cita: 'se prohíbe establecer otras penalidades en el requerimiento' }] }] }, [item('3.7.2')]);
ok(sinFrase.hallazgos.length === 1 && sinFrase.hallazgos[0].fuentes?.length === 0, 'un precedente real al que se le atribuye una frase que no tiene no se cita');
const fr = 'El plazo máximo de responsabilidad del contratista es de UN (1) AÑO contado a partir de la conformidad otorgada.';
ok(citaEnElFragmento('«El plazo  máximo de responsabilidad del contratista es de un (1) año»', fr).startsWith('El plazo'), 'la frase vale aunque cambien espacios, comillas o mayúsculas');
ok(!citaEnElFragmento('no debe consignarse plazo máximo de responsabilidad', fr) && !citaEnElFragmento('plazo máximo', fr) && !citaEnElFragmento('El plazo máximo … a partir de la conformidad otorgada', fr) && !citaEnElFragmento(undefined, fr), 'no vale si no está, si es muy corta o si pega dos partes');
ok(sinCodigos('La modalidad se encuentra establecida en C1 y es coherente (C2, C3).') === 'La modalidad se encuentra establecida y es coherente.', 'quita los códigos internos de los textos');
ok(sinCodigos('Cumple el contenido exigible 1.2.3/a y también (3.11.3/b).') === 'Cumple el contenido exigible y también.', 'ni los de los contenidos exigibles');
ok(!controlPorId('2.2.11')!.reconocer.test('Garantizar el traslado seguro de usuarios') && controlPorId('2.2.11')!.reconocer.test('seguro de accidentes personales'), '«traslado seguro de usuarios» no es una póliza');
ok(sinCodigos('Se exige licencia C2 y concreto F210.') === 'Se exige licencia C2 y concreto F210.', 'no toca lo que no es un código interno');
const r2 = leer({ controles: [], hallazgos: [{ ...base, control: '3.7.2', clausula: null, extracto_literal: 'No hay otras penalidades' }] }, [item('3.7.2')]);
ok(r2.hallazgos.length === 0, 'algo que falta y no es exigible no se observa');
function dosFaltanAntes(): HallazgoDeAuditoria[] {
  return leer({ hallazgos: [falta('3.11.3', '3.11.3/a')] }, [item('3.11.3', 'menor_8uit')], 'menor_8uit').hallazgos;
}
const falta = (control: string, exigible: string, extra: object = {}) => ({ ...base, control, clausula: null, exigible, extracto_literal: 'No lo dice', norma: 'Artículo 49 del Reglamento', ...extra });
const r3 = leer({ controles: [{ id: '1.2.3', estado: 'omitido', motivo: 'm' }], hallazgos: [falta('1.2.3', '1.2.3/a'), falta('1.2.3', '1.2.3/a')] }, [item('1.2.3', 'seleccion')], 'seleccion');
ok(r3.hallazgos.length === 1 && r3.controles[0].estado === 'omitido' && r3.hallazgos[0].extracto_literal.startsWith('(omisión)'), 'lo exigible que falta sale «Omitido», una sola vez y aunque el tema salga de paso');
ok(r3.hallazgos[0].fundamento_normativo?.[0].norma === 'numeral 46.1 del artículo 46 de la Ley' && /Lo exige: numeral 46\.1/.test(r3.controles[0].motivo), 'la norma que lo exige la pone el código, no el modelo');
ok(leer({ hallazgos: [falta('1.2.3', ''), falta('1.2.3', '3.3.1/a'), falta('1.2.3', 'título')] }, [item('1.2.3', 'seleccion')], 'seleccion').hallazgos.length === 0, 'sin el código de un contenido exigible de ese control, no se observa');
const colgada = (titulo: string, control: string) => leer({ hallazgos: [{ ...base, control, titulo }] }, [item(control, 'menor_8uit')], 'menor_8uit').hallazgos.length;
ok(colgada('Omisión de los documentos para el pago', '4.3.2') === 0, 'una omisión colgada de una cláusula que trata otra cosa no se observa');
ok(colgada('Omisión de los supuestos y de la forma de cálculo', '3.7.2') === 1, 'y sí, si esa cláusula regula el tema a medias');
ok(!controlPorId('4.3.2')!.reconocer.test('Acreditar un monto facturado acumulado') && controlPorId('4.3.2')!.reconocer.test('Presentar la factura y el informe'), '«monto facturado» no son los documentos para el pago');
const cumpleCon = (cita: string) => leer({ controles: [{ id: '1.2.3', estado: 'conforme', motivo: 'm', cita }] }, [item('1.2.3', 'seleccion', 0)], 'seleccion').controles[0].estado;
ok(cumpleCon('Se aplicarán las penalidades que la entidad considere pertinentes') === 'conforme', 'sin cláusulas reconocidas, «Cumple» vale con una frase del texto');
ok(cumpleCon('El objetivo es atender mejor a los usuarios de la sede') === 'no_evaluado', 'y no con una frase que no está');
const sinLlenar = fusionarConElContraste(
  normalizarAuditoria({ hallazgos: [{ titulo: 'Texto sin completar', control: '3.11.3', extracto_literal: '[CONSIGNAR LA CLÁUSULA]' }, { titulo: 'Otro', control: '3.11.3', extracto_literal: 'se prohíbe subcontratar sin motivo' }] }),
  { hallazgos: dosFaltanAntes(), cobertura: [] },
);
ok(sinLlenar.hallazgos.filter((x) => !x.omision).length === 1, 'el «[CONSIGNAR…]» de algo ya omitido no se repite; lo demás se conserva');
ok(leer({ hallazgos: [falta('3.1.1', '3.1.1/a')] }, [item('3.1.1', 'menor_8uit')], 'menor_8uit').hallazgos.length === 0, 'la modalidad de pago no es exigible en un contrato menor');
const garantia = (condicion_cita: string) => leer({ hallazgos: [falta('3.6.1', '3.6.1/a', { condicion_cita })] }, [item('3.6.1', 'menor_8uit')], 'menor_8uit').hallazgos.length;
ok(garantia('Se realizará un pago anticipado del total del servicio') === 0 && garantia('') === 0, 'la garantía no se exige si el pago anticipado no está en el texto');
ok(garantia('Se aplicarán las penalidades que la entidad considere pertinentes') === 1, 'y sí, si la condición se ve en el requerimiento');
const dosFaltan = leer({ hallazgos: [falta('3.11.3', '3.11.3/a'), falta('3.11.3', '3.11.3/b')] }, [item('3.11.3', 'menor_8uit')], 'menor_8uit');
ok(dosFaltan.hallazgos.length === 2 && dosFaltan.controles[0].estado === 'omitido' && parejasPosibles(dosFaltan.hallazgos).length === 0, 'contrato menor: anticorrupción y resolución son dos contenidos distintos');
const conNul = { ...base, control: '3.7.2', posible_nulidad: { disposicion: 'numeral 46.3 del artículo 46 de la Ley', acto: 'la convocatoria', incidencia: 'restringe la competencia' } };
ok(!!leer({ hallazgos: [conNul] }, [item('3.7.2', 'seleccion')], 'seleccion').hallazgos[0].posible_nulidad && !leer({ hallazgos: [conNul] }, [item('3.7.2', 'menor_8uit')], 'menor_8uit').hallazgos[0].posible_nulidad, 'en un contrato menor no se muestra «posible nulidad»');
ok(leer({ hallazgos: [{ ...base, control: '3.7.2', norma: 'numeral 119.2 del artículo 119 del Reglamento' }] }, [item('3.7.2', 'menor_8uit')], 'menor_8uit').hallazgos[0].fundamento_normativo?.[0].norma === 'Reglamento de la Ley N° 32069', 'ni artículos de los procedimientos de selección');

// Antes de decir que falta, se busca en todo el documento.
const documento = '1. OBJETO DE LA CONTRATACIÓN\nContratar el mantenimiento de los vehículos para conservarlos en óptimas condiciones de uso.\n2. PLAZO\n365 días.';
const pedidos = exigiblesDe('1.2.3', 'seleccion', 'servicios').concat(exigiblesDe('3.1.1', 'seleccion', 'servicios'));
const confirmar = (contenidos: unknown) => leerConfirmacion({ contenidos }, pedidos, documento);
const hallada = confirmar([{ id: '1.2.3/a', esta: 'si', cita: 'Contratar el mantenimiento de los vehículos para conservarlos' }, { id: '3.1.1/a', esta: 'no', cita: '' }, { id: '9.9/a', esta: 'no' }]);
ok(hallada.get('1.2.3/a')?.resultado === 'esta' && hallada.get('3.1.1/a')?.resultado === 'falta' && hallada.size === 2, 'encuentra el objetivo aunque el título diga «objeto», y confirma lo que sí falta');
ok(confirmar([{ id: '1.2.3/a', esta: 'si', cita: 'El objetivo general es mejorar la atención de los usuarios' }]).size === 0 && leerConfirmacion(null, pedidos, documento).size === 0, 'si dice que está pero no lo muestra, o no responde, no se afirma nada');
const vacio1 = leerConfirmacion({ contenidos: [{ id: '1.2.3/a', esta: 'si', cita: 'Objetivo de la contratación: [CONSIGNAR EL OBJETIVO]' }] }, pedidos, 'Objetivo de la contratación: [CONSIGNAR EL OBJETIVO]');
ok(vacio1.size === 0, 'un campo sin completar no acredita el contenido');
const remite = leerConfirmacion({ contenidos: [{ id: '1.2.3/a', esta: 'en_otro_documento', cita: 'El objetivo se detalla en el Anexo N° 5', documento: 'Anexo N° 5' }] }, pedidos, 'El objetivo se detalla en el Anexo N° 5, que se adjunta.');
const r5 = leer({ hallazgos: [falta('1.2.3', '1.2.3/a'), falta('3.1.1', '3.1.1/a')] }, [item('1.2.3', 'seleccion'), item('3.1.1', 'seleccion')], 'seleccion');
const tras = aplicarConfirmacion(r5.hallazgos, r5.controles, hallada);
ok(tras.hallazgos.length === 1 && tras.hallazgos[0].control === '3.1.1' && tras.controles[1].estado === 'omitido', 'solo queda la omisión confirmada');
ok(tras.controles[0].estado === 'no_evaluado' && /No falta: el documento dice «Contratar/.test(tras.controles[0].motivo), 'lo que sí estaba no se observa ni se da por conforme: pide revisarlo');
const trasRemitir = aplicarConfirmacion(r5.hallazgos.slice(0, 1), r5.controles.slice(0, 1), remite);
ok(trasRemitir.hallazgos.length === 0 && trasRemitir.controles[0].estado === 'no_verificable' && trasRemitir.controles[0].falta === 'Anexo N° 5', 'si está en un anexo que no se tiene: «No verificable», y dice cuál');
const sinConfirmar = aplicarConfirmacion(r5.hallazgos, r5.controles, new Map());
ok(sinConfirmar.hallazgos.length === 0 && sinConfirmar.controles.every((c) => c.estado === 'no_evaluado'), 'si no se pudo confirmar, no se afirma que falta');
const estados = (estado: string, i: ControlPorRevisar) => leer({ controles: [{ id: i.control.id, estado, motivo: 'm' }], hallazgos: [] }, [i]).controles[0];
ok(estados('con_observacion', item('3.7.2')).estado === 'no_evaluado', '«Con observación» sin hallazgo: «No evaluado»');
ok(estados('omitido', item('3.6.1')).estado === 'no_corresponde', '«Omitido» en algo facultativo: «No aplica»');
const habil = (condicion_cita: string) => leer({ hallazgos: [falta('6.1.1', '6.1.1/b', { condicion_cita })] }, [item('6.1.1', 'menor_8uit', 0)], 'menor_8uit');
ok(habil('las otras penalidades deben consignar sus supuestos de aplicación').controles[0].estado === 'omitido', 'una habilitación obligatoria que falta sale «Omitido», si se ve la norma que la exige');
ok(habil('La ley sectorial exige una autorización para esta actividad').hallazgos.length === 0, 'y no, si nada muestra que una norma la exija');
ok(estados('omitido', item('1.2.3', 'seleccion')).estado === 'no_evaluado', '«Omitido» sin decir qué falta: «No evaluado»');
ok(estados('conforme', item('1.2.3', 'seleccion', 0)).estado === 'no_evaluado', '«Conforme» sin cláusulas: «No evaluado»');
ok(!!estados('no_verificable', item('6.1.2')).falta, '«No verificable» siempre dice qué falta');
ok(leer({}, [item('3.7.1'), item('3.7.2')]).controles.every((c) => c.estado === 'no_evaluado'), 'si el juez no responde, nada queda «Cumple»');
ok(leer({ hallazgos: [null, 'x', { control: '3.7.2' }], controles: [null] }, [item('3.7.2')]).hallazgos.length === 0, 'una respuesta mal formada no rompe la evaluación');

// ── Unir y cerrar ──
console.log('\nUnir y cerrar');
const h = (p: Partial<HallazgoDeAuditoria>): HallazgoDeAuditoria => ({
  id: 'x', categoria: 'forma_de_pago', severidad: 'medio', titulo: 't', ubicacion: '', extracto_literal: '', descripcion: '', recomendacion: '', ...p,
});
const cita = 'El pago se realizará dentro de los quince (15) días hábiles siguientes a la conformidad.';
const unido = unirHallazgos(
  [h({ id: 'juez', control: '4.3.1', severidad: 'critico', extracto_literal: cita, fundamento_normativo: [{ norma: 'P-1', articulo: 'Pronunciamiento: criterio' }] })],
  [h({ id: 'calc', control: '4.3.1', severidad: 'alto', extracto_literal: cita, fundamento_normativo: [{ norma: 'numeral 67.3' }] })],
);
ok(unido.length === 1 && unido[0].id === 'calc' && unido[0].severidad === 'critico' && unido[0].fundamento_normativo?.length === 2, 'el cálculo manda y conserva los precedentes del juez');

const cerrados = cerrarEstados([{ id: '3.3.1', estado: 'conforme', motivo: 'bien', clausulas: 2 }, { id: '1.1.3', estado: 'no_verificable', motivo: 'm', falta: 'CMN', clausulas: 0 }], [{ control: '3.3.1' }]);
ok(cerrados[0].estado === 'con_observacion' && cerrados[1].estado === 'no_verificable', 'lo que observa el auditor cambia el estado del control');

const auditado = normalizarAuditoria({
  hallazgos: [
    { titulo: 'SCTR', control: '2.2.11', categoria: 'otro', extracto_literal: '(omisión) No precisa la cobertura' },
    { titulo: 'Plazo', control: '3.3.1', categoria: 'otro', extracto_literal: 'hasta agotar el monto contratado por la entidad', posible_nulidad: { disposicion: 'numeral 46.4 del artículo 46 de la Ley', acto: 'b', incidencia: 'c' } },
    { titulo: 'Sin control', control: '99', categoria: 'otro', extracto_literal: 'x' },
  ],
});
ok(auditado.hallazgos[1].categoria === 'plazos_insustentables' && !!auditado.hallazgos[1].posible_nulidad, 'el hallazgo del auditor toma la categoría de su control');
ok(!auditado.hallazgos[2].control, 'un control inventado por el auditor se descarta');
const fusion = fusionarConElContraste({ ...auditado, regimen: 'seleccion', objeto_contratacion: 'servicios' }, {
  hallazgos: [h({ id: 'indice', control: '3.11.3', categoria: 'otro', extracto_literal: '(omisión) Falta otra cosa', omision: { id: '3.11.3/a', contenido: 'c', sustento: 's' } })],
  cobertura: [],
  controles: [{ id: '3.3.1', estado: 'conforme', motivo: 'bien', clausulas: 1 }],
});
ok(fusion.hallazgos.length === 3 && !fusion.hallazgos.some((x) => x.titulo === 'SCTR'), 'las omisiones del auditor no se muestran: solo las exigibles del índice');
ok(cerrarEstados([{ id: '3.11.3', estado: 'con_observacion', motivo: 'm', clausulas: 2 }], [...fusion.hallazgos, { control: '3.11.3' }])[0].estado === 'omitido', 'si falta algo exigible es «Omitido», aunque tenga otras observaciones');
ok(!normalizarAuditoria({ hallazgos: [{ titulo: 'x', extracto_literal: 'y', posible_nulidad: { disposicion: 'numeral 46.4 del artículo 46 de la Ley', acto: 'b', incidencia: 'c' } }] }, 'menor_8uit').hallazgos[0].posible_nulidad, 'el auditor tampoco muestra «posible nulidad» en un contrato menor');
ok(normalizarAuditoria({ hallazgos: [{ titulo: 'x', extracto_literal: 'y', fundamento_normativo: [{ norma: 'Reglamento de la Ley N° 32069', articulo: 'numeral 44.6 del artículo 44' }] }] }, 'menor_8uit').hallazgos[0].fundamento_normativo?.[0].articulo === undefined, 'ni cita el artículo 44 del Reglamento en él');
ok(fusion.controles?.[0].estado === 'con_observacion', 'al fusionar se cierran los estados');
const vieja = fusionarConElContraste(auditado, { hallazgos: [], cobertura: [] });
ok(!('controles' in vieja), 'sin índice (una evaluación anterior), no aparecen controles');

const prompt = promptDeAuditoriaTdr({ regimen: 'seleccion', objeto: 'servicios', conPaginas: true });
const promptMenor = promptDeAuditoriaTdr({ regimen: 'menor_8uit', objeto: 'servicios', conPaginas: true });
ok(/NO reportes que falta/.test(prompt) && !/repórtalo como omisión/.test(prompt), 'el auditor ya no reporta omisiones');
ok(/numeral 229\.2/i.test(promptMenor) && !/119\.2|44\.6|artículo 70 de la Ley\)\. Si no hay/.test(promptMenor) && !/229\.2/.test(prompt), 'el auditor recibe las reglas de su régimen');
ok(prompt.includes('3.7.2 Otras penalidades') && !prompt.includes('2.2.6 Envase'), 'el auditor recibe solo los controles del objeto');
ok(prompt.includes('[DATO POR CONFIRMAR]') && prompt.includes('No declares la nulidad'), 'el auditor no inventa datos ni declara la nulidad');

// ── Artículos comprobados ──
console.log('\nArtículos');
for (const t of [
  'numeral 46.3 del artículo 46 de la Ley N° 32069',
  'artículo 119 del Reglamento de la Ley N° 32069',
  'artículos 46 de la Ley y 44 del Reglamento',
  'literal c) del numeral 69.2 del artículo 69 de la Ley',
  'Ley N° 32069, artículo 67',
  'artículos 213 y 215 del Reglamento',
]) ok(citaComprobada(t), `vale: ${t}`);
for (const t of [
  'Ley N° 32069, artículo 20 (Formulación del Requerimiento)',
  'Artículo 49 del Reglamento de la Ley N° 32069',
  'Artículo 46 del Reglamento de la Ley N° 32069',
  'Artículo 29 de la Ley N° 32069',
  'artículo 46 de la Ley N° 30225',
  'artículo 46 de la Ley N° 28976',
  'Principios de Libertad de Concurrencia y Competencia',
]) ok(!citaComprobada(t), `no vale: ${t}`);
ok(normaComprobada('Artículo 49 del Reglamento de la Ley N° 32069') === 'Reglamento de la Ley N° 32069', 'sin comprobar, queda la norma sin artículo');
ok(normaComprobada('Ley N° 26790') === 'Ley N° 26790' && normaComprobada('artículo 16 de la Ley N° 30225') === '', 'una norma sectorial se conserva; la ley anterior no se cita como fundamento');
ok(MARCO_GENERAL.every((m) => citaComprobada(m.split(':')[0])), 'todo el marco general está en la lista');
const delControl = CONTROLES.flatMap((c) => c.revisar).flatMap((r) => [...r.matchAll(/(?:\(|de la |del |, )(?:arts?\. |art\. )?(\d{2,3}\.\d)\b/g)].map((m) => m[1]));
ok(delControl.length > 10, `los controles citan numerales (${delControl.length})`);
const filas = fundamentoComprobado([{ norma: 'Ley N° 32069', articulo: '20' }, { norma: 'Ley N° 32069' }, { norma: 'Reglamento de la Ley N° 32069', articulo: 'numeral 144.3 del artículo 144' }]);
ok(filas.length === 2 && !filas[0].articulo && !!filas[1].articulo, 'el auditor: quita «artículo 20», no lo repite y conserva el 144.3');
ok(!/viciando|es nulo|insubsanable|acarrea la nulidad/i.test(sinDeclararNulidad('viciando de nulidad las bases; es nulo de pleno derecho; vicio insubsanable; acarrea la nulidad')), 'pasa a condicional lo que declara la nulidad');
ok(sinDeclararNulidad('podría generar la nulidad') === 'podría generar la nulidad' && sinDeclararNulidad('Posible vicio de nulidad') === 'Posible vicio de nulidad', 'no toca lo que ya es condicional');

// ── Conformidad, pago y nulidad (respuesta de César del 01/12/2026) ──
console.log('\nConformidad, pago y nulidad');
for (const [control, titulo] of [
  ['4.2.1', 'Omisión de procedimiento de subsanación de observaciones'],
  ['4.2.1', 'No se precisa el plazo para otorgar la conformidad'],
  ['4.3.1', 'Falta el plazo de pago'],
  ['4.3.2', 'No se indica qué documentos se presentan para el pago'],
]) ok(soloFaltaDetalle(control, titulo), `no se observa: «${titulo}»`);
for (const [control, titulo] of [
  ['4.2.1', 'Plazo de conformidad de 30 días, mayor al máximo legal'],
  ['4.2.1', 'Omisión de procedimiento de subsanación de observaciones y asignación indebida de conformidad'],
  ['4.2.1', 'Falta de claridad sobre quién otorga la conformidad'],
  ['4.3.1', 'No se establece un plazo de pago coherente: 10 y 30 días'],
  ['4.3.1', 'Omite los intereses legales y excluye su pago'],
  ['4.3.2', 'Exigencia indebida de presentar la conformidad'],
  ['4.2.2', 'Falta de criterios para aceptar las pruebas'],
  ['3.7.2', 'Falta la forma de cálculo de las otras penalidades'],
]) ok(!soloFaltaDetalle(control, titulo), `sí se observa: «${titulo}»`);
ok(!soloFaltaDetalle(undefined, 'Falta el plazo de pago'), 'sin control no se descarta nada');
for (const [regimen, documento] of [['seleccion', /bases|proforma/], ['menor_8uit', /orden de compra/]] as const) {
  const r = leer({ controles: [{ id: '4.2.1', estado: 'con_observacion', motivo: 'm' }], hallazgos: [{ ...base, control: '4.2.1', titulo: 'Omisión del procedimiento de subsanación' }] }, [item('4.2.1', regimen)], regimen);
  ok(r.hallazgos.length === 0 && r.controles[0].estado === 'no_verificable' && documento.test(r.controles[0].falta ?? ''), `${regimen}: si solo falta detalle, «No verificable» y qué documento hace falta (${r.controles[0].falta})`);
}
const conOtro = leer({ hallazgos: [{ ...base, control: '4.2.1', titulo: 'Omisión del procedimiento de subsanación' }, { ...base, control: '4.2.1', titulo: 'La conformidad la otorga un área distinta' }] }, [item('4.2.1', 'seleccion')], 'seleccion');
ok(conOtro.hallazgos.length === 1 && conOtro.controles[0].estado === 'con_observacion', 'si además hay un problema real, queda «Observado» solo por ese');
ok(normalizarAuditoria({ hallazgos: [{ control: '4.3.1', titulo: 'Falta el plazo de pago', extracto_literal: 'y' }, { control: '4.3.1', titulo: 'Plazo de pago de 30 días, mayor al legal', extracto_literal: 'y' }] }, 'seleccion').hallazgos.length === 1, 'el auditor tampoco lo observa, y conserva lo contrario a la norma');
const dePago = (extracto_literal: string, recomendacion: string, descripcion = 'd') => normalizarAuditoria({ hallazgos: [{ control: '4.3.1', titulo: 'Plazo de pago contrario a la Ley', extracto_literal, descripcion, recomendacion }] }, 'seleccion').hallazgos.length;
ok(dePago('paga dentro de los diez días hábiles siguientes de otorgada la conformidad', 'Establecer diez (10) días calendario.') === 0, 'no observa los 10 días hábiles: es el plazo de la Ley (67.3)');
ok(dePago('paga dentro de los treinta días hábiles siguientes', 'Fijar un máximo de diez (10) días hábiles.') === 1, 'sí observa 30 días hábiles');
ok(dePago('paga dentro de los treinta días hábiles siguientes', 'Cambiar los días calendario del numeral 8 por diez (10) días hábiles.') === 1, 'ni descarta una contradicción que deja los días hábiles');
ok(dePago('la valorización se paga en diez días hábiles', 'Fijar los días calendario del Reglamento.') === 1, 'las valorizaciones de obra tienen su propio plazo');
ok(leer({ hallazgos: [{ ...base, control: '4.3.1', titulo: 'Plazo de pago en días hábiles', extracto_literal: 'diez días hábiles', recomendacion: 'Diez días calendario.' }] }, [item('4.3.1', 'seleccion')], 'seleccion').hallazgos.length === 0, 'el juez tampoco');
ok((['seleccion', 'menor_8uit', null] as const).every((r) => /máximo 10 días HÁBILES, no calendario/.test(reglasDelRegimen(r))), 'todos reciben lo que dice la norma, no solo su número');
ok((['seleccion', 'menor_8uit', null] as const).every((r) => /no diga o no detalle NO se observa/.test(reglasDelRegimen(r)) && /bases ya publicadas o integradas/.test(reglasDelRegimen(r))), 'jueces, auditor y contraste conocen la regla, en todos los regímenes');

ok(marcoGeneral('seleccion').some((m) => /^Numeral 44\.7/.test(m)) && !marcoGeneral('menor_8uit').some((m) => /44\.7/.test(m)), 'el 44.7, en los procedimientos de selección');
ok(marcoGeneral('menor_8uit').some((m) => /^Numeral 227\.2.*antes de solicitar cotizaciones/.test(m)) && !marcoGeneral('seleccion').some((m) => /227\.2/.test(m)), 'el 227.2, en los contratos menores y antes de solicitar cotizaciones');

const sinNulidadEnMenor = (x: string) => sinDeclararNulidad(x, 'menor_8uit');
for (const [entrada, esperado] of [
  ['La suma llega al 15 %, lo que podría generar la nulidad del contrato.', 'La suma llega al 15 %.'],
  ['Excede el tope del numeral 229.2. Esto acarrea la nulidad del contrato según el 71.1 de la Ley.', 'Excede el tope del numeral 229.2.'],
  ['Contraviene la Ley N° 32069. La nulidad la declara la entidad. Debe corregirse.', 'Contraviene la Ley N° 32069. Debe corregirse.'],
  ['Restringe la competencia, con riesgo de nulidad conforme al numeral 71.1 de la Ley, y encarece el servicio.', 'Restringe la competencia, y encarece el servicio.'],
  ['Posible vicio de nulidad por exigir una marca', 'Posible incumplimiento de la norma por exigir una marca'],
  ['El requisito podría ser nulo', 'El requisito podría incumplir la norma'],
  ['La experiencia de S.A. Empresa es válida, según el art. 46 de la Ley.', 'La experiencia de S.A. Empresa es válida, según el art. 46 de la Ley.'],
]) ok(sinNulidadEnMenor(entrada) === esperado, `contrato menor: «${entrada.slice(0, 60)}» → «${sinNulidadEnMenor(entrada)}»`);
const conTexto = leer({ controles: [], hallazgos: [{ ...base, control: '3.7.2', titulo: 'Penalidades con vicio de nulidad', descripcion: 'No tienen supuestos. Podrían generar la nulidad.', recomendacion: 'Precisarlas, pudiendo evitar así la nulidad.', competencia: 'Desalienta cotizar. Hay riesgo de nulidad.' }] }, [item('3.7.2', 'menor_8uit')], 'menor_8uit').hallazgos[0];
ok(!!conTexto && !/nulidad/i.test([conTexto.titulo, conTexto.descripcion, conTexto.recomendacion, conTexto.competencia].join(' ')) && /No tienen supuestos/.test(conTexto.descripcion), 'contrato menor: ningún texto del juez habla de nulidad, y el problema se conserva');
ok(!/nulidad/i.test(JSON.stringify(normalizarAuditoria({ hallazgos: [{ titulo: 'Vicio de nulidad', descripcion: 'Es grave. Genera la nulidad del contrato.', extracto_literal: 'y' }] }, 'menor_8uit').hallazgos)), 'ni los del auditor');
ok(/nulidad/i.test(sinDeclararNulidad('Posible vicio de nulidad', 'seleccion')), 'en los procedimientos de selección el posible vicio se sigue advirtiendo');
ok(/solicitar cotizaciones/.test(promptDelResumen('menor_8uit')) && !/cotizaciones/.test(promptDelResumen('seleccion')), 'el resumen de un contrato menor no habla de publicar');

// ── Página y numeral de cada trozo (LP abreviada de obras 01-2026, 02/12/2026) ──
console.log('\nPágina y numeral de cada trozo');
{
  const relleno = (n: number) => Array.from({ length: n }, (_, i) => `Texto de la cláusula, línea ${i + 1}, con bastante contenido para llenar.`).join('\n');
  const largo = segmentarRequerimiento(
    `[[PÁGINA 50]]\n3.3.20 OTRAS PENALIDADES\n${relleno(30)}\n[[PÁGINA 57]]\nDieciocho (18) meses como Especialista en Instalaciones Eléctricas\n[[PÁGINA 58]]\nFin.`,
    { conPaginas: true },
  );
  const deLa57 = largo.find((c) => c.texto.includes('Dieciocho'));
  ok(largo[0].pagina === '50', `el primer trozo es de la página donde empieza (${largo[0].pagina})`);
  ok(deLa57?.pagina === '57' && deLa57.numeral === '3.3.20', `lo que está en la página 57 dice 57, aunque la cláusula empiece en la 50 (${deLa57?.pagina})`);
  ok(largo.every((c) => c.texto.length <= 3_000) && largo.map((c) => c.texto).join(' ').includes('Fin.'), 'ningún trozo pasa de 3 000 caracteres y no se pierde texto');
  const tabla = segmentarRequerimiento(
    '[[PÁGINA 50]]\n3.3.20 OTRAS PENALIDADES\nTexto de la penalidad por inasistencia.\n[[PÁGINA 55]]\n| 3.4.1 REQUISITOS DE CALIFICACIÓN OBLIGATORIOS |\n| 01 | TORRE GRÚA | 1 |\nDieciocho (18) meses como Especialista en Instalaciones Eléctricas',
    { conPaginas: true },
  );
  const req = tabla.find((c) => c.texto.includes('Dieciocho'));
  ok(req?.numeral === '3.4.1' && req.rotulo === 'REQUISITOS DE CALIFICACIÓN OBLIGATORIOS' && req.pagina === '55', `un título en una fila de tabla abre su numeral (${req?.numeral}, pág. ${req?.pagina})`);
  ok(tabla.filter((c) => c.numeral === '01').length === 0, 'y la fila «01 | TORRE GRÚA» no');
}

// ── Repetidos de la misma página (LP abreviada de obras 01-2026) ──
console.log('\nRepetidos de la misma página');
const enPagina = (titulo: string, pagina: string, numeral: string): HallazgoDeAuditoria => ({
  id: titulo,
  categoria: 'otro',
  severidad: 'alto',
  titulo,
  ubicacion: '',
  ubicacion_detalle: { pagina, capitulo: 'c', numeral, literal: 'No corresponde' },
  extracto_literal: `en la página ${pagina}, numeral ${numeral}, cita propia de «${titulo}»`,
  descripcion: 'd',
  recomendacion: 'r',
});
const sonPareja = (a: HallazgoDeAuditoria, b: HallazgoDeAuditoria) => parejasPosibles([a, b]).length === 1;
ok(sonPareja(enPagina('Cobro ilegal del 1% del valor referencial por elaboración de liquidación de oficio', '55', 'No corresponde'), enPagina('Fijación arbitraria del 1% del valor referencial por elaboración de liquidación por la Entidad', '55', '3.3.23')), 'compara el cobro del 1 %');
ok(sonPareja(enPagina('Exigencia desproporcionada de Torre Grúa como equipamiento estratégico', '58', 'C'), enPagina('Exigencia desproporcionada de equipamiento estratégico', '58', '3.4.2')), 'y la torre grúa');
ok(!sonPareja(enPagina('Restricción geográfica desproporcionada del radio de ubicación del taller', '50', '1'), enPagina('Restricción geográfica desproporcionada de 7 km para la ubicación del taller', '25', '3.3')), 'el taller a 7 km está en dos páginas: son dos cláusulas por corregir');
ok(!sonPareja(enPagina('Exigencia desproporcionada de experiencia del personal', '58', 'B'), enPagina('Exigencia desproporcionada de equipamiento estratégico', '58', 'C')), 'dos exigencias distintas no se comparan por empezar igual');
ok(!sonPareja(enPagina('Plazo indeterminado de ejecución contractual', 'Sin paginación (Word)', '1'), enPagina('Plazo indeterminado de ejecución contractual', 'Sin paginación (Word)', '2')), 'en un Word sin páginas no basta con el título');

// ── Páginas sin leer ──
console.log('\nPáginas sin leer');
ok(nombrarPaginas([28, 29, 30, 46]) === 'las páginas 28 a 30 y 46' && nombrarPaginas([7]) === 'la página 7' && nombrarPaginas([2, 3]) === 'las páginas 2 y 3', 'nombra las páginas');
const larga = 'Texto propio de la página, con contenido suficiente para no parecer escaneada. '.repeat(8);
const doc = [larga, 'CABECERA 2', larga, '', 'CABECERA 5 '.repeat(20)];
const conImagen = async (_: Buffer, ps: number[]) => new Set(ps.filter((n) => n === 2 || n === 5));
const vacio = Buffer.alloc(0);
const l1 = await completarEscaneadas(doc, vacio, { limiteMs: 1_000, conImagen, transcribir: async (_, d, f) => Array.from({ length: f - d + 1 }, (_x, i) => `=== Página ${d + i} ===\n${d + i === 4 ? '[página sin texto legible]' : 'La conformidad la otorga el área usuaria en siete días. '.repeat(6)}`).join('\n') });
ok(l1.transcritas.join() === '2,5' && l1.ilegibles.length === 0, 'transcribe las escaneadas, incluida una con otra cabecera; una hoja en blanco no es ilegible');
ok(l1.paginas[1].startsWith('La conformidad'), 'la transcripción reemplaza a la cabecera suelta');
const l2 = await completarEscaneadas(doc, vacio, { limiteMs: 1_000, conImagen, transcribir: async () => { throw new Error('sin servicio'); } });
ok(l2.ilegibles.join() === '2,5', 'si la transcripción falla, dice qué páginas no leyó');
const tL = Date.now();
const l3 = await completarEscaneadas(doc, vacio, { limiteMs: 100, conImagen, transcribir: () => new Promise<string>(() => {}) });
ok(l3.ilegibles.join() === '2,5' && Date.now() - tL < 1_500, 'si la transcripción se cuelga, sigue al acabarse el tiempo');
const planSinLeer = planificarRevision(tdr, { regimen: 'seleccion', objeto: 'servicios', ilegibles: [28, 29] });
const sinPrever = planSinLeer.resueltos.filter((r) => r.estado === 'no_previsto');
ok(sinPrever.length === 0 && planSinLeer.resueltos.find((r) => r.id === '2.2.9')?.falta === 'las páginas 28 y 29', 'con páginas sin leer: «No verificable», y dice cuáles');
const r4 = leerRespuestaDelJuez(
  { controles: [{ id: '3.3.1', estado: 'omitido', motivo: 'm' }], hallazgos: [falta('3.3.1', '3.3.1/a')] },
  { grupo: 'modalidad_y_plazos', items: [item('3.3.1', 'seleccion', 0)], clausulas, precedentes, sinLeer: 'las páginas 28 a 46', regimen: 'seleccion' },
);
ok(r4.hallazgos.length === 0 && r4.controles[0].estado === 'no_verificable' && r4.controles[0].falta === 'las páginas 28 a 46', 'con páginas sin leer no se reporta «Omitido»');
ok(sinOmisiones(auditado).hallazgos.length === auditado.hallazgos.length - 1, 'tampoco las omisiones del auditor');
ok(/NO SE PUDIERON LEER las páginas 28 a 46/.test(promptDeAuditoriaTdr({ regimen: 'seleccion', objeto: 'servicios', conPaginas: true, ilegibles: Array.from({ length: 19 }, (_, i) => 28 + i) })), 'el auditor sabe qué páginas faltan');
// Una omisión unida a otra cláusula (LP abreviada de obras 01-2026, 01/12/2026).
const obs = (titulo: string, solicitud: string, descripcion: string, extracto_literal = 'cita del requerimiento') => ({ titulo, solicitud, descripcion, extracto_literal });
for (const h of [
  obs('Ambigüedad en las condiciones, porcentajes y procedimiento para el otorgamiento de adelantos', 'precisar', 'Sin embargo, no se precisa expresamente si se otorgarán dichos adelantos, ni se establecen los porcentajes.'),
  obs('Omisión de condiciones y sustentación de seguros exigidos', 'precisar', 'Exige seguros sin precisar la cobertura.'),
  obs('Deficiencia en las condiciones del plan de control de calidad', 'precisar', 'Sin embargo, no se establecen los criterios, métodos ni frecuencia.'),
  obs('Indeterminación de métodos y criterios de aceptación en ensayos de materiales', 'precisar', 'Podrá realizar ensayos sin indicar las normas técnicas aplicables.'),
]) ok(dependeDeLoNoLeido(h), `páginas sin leer, no se afirma: «${h.titulo.slice(0, 70)}»`);
for (const h of [
  obs('Contradicción entre la modalidad de suma alzada y el sistema de precios unitarios', 'precisar', 'No se precisa cuál rige.'),
  obs('Contradicción en la ubicación geográfica de la obra', 'precisar', 'Dice Lircay y Huancavelica.'),
  obs('Cobro ilegal del 1% del valor referencial por elaboración de liquidación de oficio', 'suprimir', 'La norma no establece ese cobro.'),
  obs('Exigencia desproporcionada de equipamiento estratégico', 'modificar', 'El área usuaria no sustenta la torre grúa.'),
  obs('Exclusión de la carrera de Ingeniería Civil', 'ampliar', 'No contempla carreras afines.'),
  obs('Exigencia de documentos preexistentes en la entidad y fórmulas abiertas para el pago', 'modificar', 'No se definen los otros documentos.'),
  obs('Falta completar el porcentaje de adelanto', 'precisar', 'No se ha consignado.', 'Adelanto directo: [CONSIGNAR PORCENTAJE]'),
]) ok(!dependeDeLoNoLeido(h), `y esto sí: «${h.titulo.slice(0, 70)}»`);
const sinLeerTodo = (hs: object[]) =>
  leerRespuestaDelJuez(
    { controles: [{ id: '3.7.2', estado: 'con_observacion', motivo: 'm' }], hallazgos: hs },
    { grupo: 'penalidades', items: [item('3.7.2', 'seleccion')], clausulas, precedentes, sinLeer: 'las páginas 44 a 51', regimen: 'seleccion' },
  );
const dudoso = sinLeerTodo([{ ...base, control: '3.7.2', titulo: 'Ambigüedad en las otras penalidades', descripcion: 'No se establecen sus supuestos.', solicitud: 'precisar' }]);
ok(dudoso.hallazgos.length === 0 && dudoso.controles[0].estado === 'no_verificable' && dudoso.controles[0].falta === 'las páginas 44 a 51', 'el control queda «No verificable» y dice qué páginas faltan');
ok(sinLeerTodo([{ ...base, control: '3.7.2', titulo: 'Penalidad desproporcionada', descripcion: 'd', solicitud: 'modificar' }]).hallazgos.length === 1, 'un problema que sí se ve se sigue observando');
ok(leer({ hallazgos: [{ ...base, control: '3.7.2', titulo: 'Ambigüedad en las otras penalidades', descripcion: 'No se establecen sus supuestos.' }] }, [item('3.7.2', 'seleccion')], 'seleccion').hallazgos.length === 1, 'si se leyó todo, no cambia nada');
const delAuditorSinLeer = (ilegibles?: number[]) =>
  fusionarConElContraste(
    { ...normalizarAuditoria({ hallazgos: [{ ...obs('Ambigüedad en los adelantos', 'precisar', 'No se precisan los porcentajes.') }, { ...obs('Cobro ilegal del 1%', 'suprimir', 'd') }] }, 'seleccion'), ...(ilegibles ? { paginas_ilegibles: ilegibles } : {}) },
    { hallazgos: [], cobertura: [] },
  ).hallazgos.map((h) => h.titulo).join('|');
ok(delAuditorSinLeer([48]) === 'Cobro ilegal del 1%' && delAuditorSinLeer().includes('adelantos'), 'lo mismo con el auditor');

// Bases: lo que regulan la forma de pago y la proforma no es una omisión.
const PROFORMA = 'CLÁUSULA CUARTA: DEL PAGO LA ENTIDAD CONTRATANTE se obliga a pagar la contraprestación. CLÁUSULA NOVENA: La conformidad de la prestación se regula por lo dispuesto en el artículo 144 del Reglamento.';
ok(seCompletaEnElResto('conformidad', PROFORMA) && seCompletaEnElResto('forma_de_pago', PROFORMA), 'reconoce la conformidad y el pago en la proforma');
ok(seCompletaEnElResto('conformidad', 'CLÁUSULA DÉCIMA: CONFORMIDAD La conformidad de la obra es dada con la suscripción del Acta de Recepción de Obra.'), 'también en la de obras');
ok(!seCompletaEnElResto('penalidades', PROFORMA) && !seCompletaEnElResto('conformidad', 'Otro texto.') && !seCompletaEnElResto('conformidad', undefined), 'pero no otros temas, ni si no están');
const enBases = (tema: string, titulo: string, alcance: object, solicitud = 'incorporar') => sirveElHallazgo({ tema, titulo, extracto_literal: 'x', descripcion: 'd', solicitud }, alcance);
ok(!enBases('conformidad', 'Omisión del procedimiento y plazo para subsanar observaciones a la prestación', { seCompleta: true }), 'no observa que falte el trámite de subsanación (CPA 008-2026)');
ok(!enBases('conformidad', 'Incompletitud y omisión de plazos y procedimiento para la conformidad', { seCompleta: true }), 'ni un procedimiento «incompleto»');
ok(enBases('conformidad', 'Conformidad otorgada por un área distinta al área usuaria', { seCompleta: true }) && enBases('conformidad', 'Omisión del procedimiento', {}), 'sí lo contrario a la norma, y la omisión si nada la completa');
ok(enBases('penalidades', 'Omisión de la tabla de otras penalidades', { seCompleta: false }) && !enBases('penalidades', 'Omisión de la tabla de otras penalidades', { sinLeer: 'la página 26' }), 'con páginas sin leer, tampoco otras omisiones');
const temaDePago = TEMAS.find((t) => t.id === 'forma_de_pago')!;
ok(/se regula en el resto de las bases/.test(juezDeBases(temaDePago, {}, false, { seCompleta: true })) && /NO SE PUDIERON LEER la página 26/.test(juezDeBases(temaDePago, {}, false, { sinLeer: 'la página 26' })) && !/resto de las bases|NO SE PUDIERON/.test(juezDeBases(temaDePago, {}, true)), 'y se le dice al juez solo cuando corresponde');

// Los grupos no esperan los precedentes sin límite.
ok((await aTiempo(1_000, 'sin', async () => 'con')) === 'con' && (await aTiempo(0, 'sin', async () => 'con')) === 'sin', 'con tiempo usa los precedentes; sin tiempo, no los busca');
let vencioDespues = false;
const tarde = await aTiempo(20, 'sin', async (vencio) => {
  await new Promise((r) => setTimeout(r, 80));
  vencioDespues = vencio();
  return 'con';
});
await new Promise((r) => setTimeout(r, 100));
ok(tarde === 'sin' && vencioDespues, 'si tardan, sigue sin ellos y avisa para no empezar otra búsqueda');

// El mismo archivo leído dos veces, como en la ruta.
const pdf = await PDFDocument.create();
for (const t of ['Uno', 'Dos']) pdf.addPage().drawText(`Pagina ${t}. ${'Texto de prueba. '.repeat(5)}`, { x: 20, y: 400, size: 10 });
const bytes = await pdf.save();
const archivo = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
await extractPdfText(archivo, { detectScanned: false });
const dosVeces = await textoPorPagina(archivo).catch(() => []);
ok(dosVeces.length === 2 && archivo.byteLength > 0, 'el mismo PDF se puede leer dos veces (en producción se perdían las páginas)');

// ── Repetidos y régimen anterior ──
console.log('\nRepetidos y régimen anterior');
const lugar = { pagina: '50', capitulo: 'c', numeral: '1', literal: 'No corresponde' };
const taller = 'El taller deberá ubicarse en un radio no mayor de 7 km de la sede';
const lista = [
  h({ id: 'a', control: '6.3.2', categoria: 'equipamiento_restrictivo', severidad: 'alto', extracto_literal: taller, ubicacion_detalle: lugar }),
  h({ id: 'b', control: '3.4.1', categoria: 'otro', severidad: 'critico', extracto_literal: `1. ${taller}`, ubicacion_detalle: lugar, fuentes: [{ tipo: 'pronunciamiento', numero: 'P', documentId: 'd', criterio: 'c' }] }),
  h({ id: 'c', control: '3.3.1', extracto_literal: 'El plazo de ejecución será de 365 días calendario', ubicacion_detalle: { ...lugar, pagina: '25', numeral: '3.3' } }),
  h({ id: 'd', control: '4.2.1', extracto_literal: '(omisión) Falta la conformidad' }),
  h({ id: 'e', control: '3.5.1', extracto_literal: '(omisión) Faltan los entregables' }),
];
ok(JSON.stringify(parejasPosibles(lista)) === '[[0,1]]', 'solo compara los que comparten cita, lugar o capítulo de la omisión');
const juntos = juntar(lista, [[0, 1]]);
ok(juntos.length === 4 && juntos[0].id === 'b' && juntos[0].tambien?.join() === '6.3.2', 'queda el que trae precedentes y conserva los dos controles');
ok(lista[1].tambien === undefined, 'no modifica la lista original');
ok(juntar(lista, [[0, 1], [1, 2], [0, 2]]).length === 3, 'una cadena de repetidos no rompe nada');
const dosControles = cerrarEstados([{ id: '6.3.2', estado: 'conforme', motivo: 'm', clausulas: 1 }], juntos);
ok(dosControles[0].estado === 'con_observacion', 'el segundo control también queda «Con observación»');
const ficha = (date: string | null, norma: string) => ({ number: 'x', date, ai_summary: { questions: [{ key: 'normativa_aplicada', answer: norma }] } });
ok(esDelRegimenAnterior(ficha('2024-06-24', '')), 'un pronunciamiento de 2024 es del régimen anterior');
ok(esDelRegimenAnterior(ficha('2025-05-22', 'TUO de la Ley N° 30225 y su Reglamento')), 'la Resolución 3591-2025 (mayo de 2025) también: aplicó la Ley 30225');
ok(!esDelRegimenAnterior(ficha('2026-04-17', 'Ley N.º 32069')) && !esDelRegimenAnterior({ number: 'x', date: '2026-01-01', ai_summary: null }), 'uno de 2026 no, y sin ficha no se inventa');

let dentro = 0;
let maximo = 0;
const orden: number[] = [];
const enFila = fila(2);
await Promise.all(
  [1, 2, 3, 4, 5].map((n) =>
    enFila(async () => {
      orden.push(n);
      maximo = Math.max(maximo, ++dentro);
      await new Promise((listo) => setTimeout(listo, 10));
      dentro--;
      if (n === 2) throw new Error('x');
    }).catch(() => {}),
  ),
);
ok(maximo === 2 && orden.join() === '1,2,3,4,5', 'las búsquedas van de a pocas, en orden, y un error no traba la fila');

// ── Respuesta 3: criterios que se contradicen ──
console.log('\nCriterios que se contradicen');
const DOCS: Record<string, { tipo: string; numero: string; documentId: string; texto: string }> = {
  F1: { tipo: 'pronunciamiento', numero: 'Pronunciamiento A-2025', documentId: 'a', texto: 'Se dispone que no corresponde exigir la licencia de funcionamiento a nombre del postor.' },
  F2: { tipo: 'resolucion_tce', numero: 'Resolución B-2026', documentId: 'b', texto: 'La Sala considera que resulta válido exigir la licencia de funcionamiento a nombre del postor.' },
  F3: { tipo: 'ley', numero: 'artículo 46 de la Ley', documentId: 'c', texto: 'permite exigir la licencia de funcionamiento a nombre del postor' },
};
DOCS.F4 = { tipo: 'acuerdo_sala_plena', numero: 'Acuerdo de Sala Plena C-2026', documentId: 'e', texto: '15. Se acuerda que resulta válido exigir la licencia de funcionamiento a nombre del postor.' };
const observa = { codigo: 'F1', hechos: 'Servicio con local alquilado, en la etapa de consultas', postura: 'observa', sostiene: 'No corresponde exigirla a nombre del postor', cita: 'no corresponde exigir la licencia de funcionamiento a nombre del postor' };
const permite = { codigo: 'F2', hechos: 'Servicio con local propio, en la calificación', postura: 'permite', sostiene: 'Es válido exigirla a nombre del postor', cita: 'resulta válido exigir la licencia de funcionamiento a nombre del postor' };
const porHechos = 'En este caso el local puede ser alquilado, como en los hechos del pronunciamiento. La resolución trata un local propio del postor.';
const disc = (extra: object = {}) =>
  leerDiscrepancia({ punto: 'la titularidad de la licencia', criterios: [observa, permite], aplicable: 'F1', razon: 'hechos', explicacion: porHechos, ...extra }, (c) => DOCS[c]);
const d1 = disc()!;
ok(d1.criterios.length === 2 && d1.aplicable === 'Pronunciamiento A-2025' && d1.razon === 'hechos', 'muestra los dos criterios y cuál se aplica, con su razón');
ok(!permiteLoObservado(d1) && permiteLoObservado(disc({ aplicable: 'F2' })!), 'sabe si el que se aplica respalda la observación o permite lo observado');
for (const [nombre, extra] of [
  ['la razón es la fecha', { aplicable: 'F2', razon: 'fecha', explicacion: 'Se aplica la resolución porque es la más reciente de las dos.' }],
  ['dice «hechos», pero solo explica la fecha', { aplicable: 'F2', razon: 'hechos', explicacion: 'Prevalece la resolución porque es más reciente y fue emitida después.' }],
  ['una resolución «por ser vinculante»', { aplicable: 'F2', razon: 'vinculante' }],
  ['no da una razón', { aplicable: 'F2', razon: null }],
  ['no da una explicación', { explicacion: '' }],
  ['el aplicable no es ninguno de los dos', { aplicable: 'F9' }],
  ['no se puede determinar', { aplicable: null, razon: null, explicacion: 'x' }],
] as Array<[string, object]>) {
  const d = disc(extra);
  ok(d?.criterios.length === 2 && !d.aplicable && !d.razon && d.explicacion === SIN_DETERMINAR, `${nombre}: muestra los dos y no elige`);
}
ok(!soloPorLaFecha('Es posterior y aplica la Ley N° 32069, que es la norma vigente para este caso.'), 'mencionar la fecha junto con una razón de fondo sí vale');
for (const [nombre, criterios] of [
  ['una frase que el documento no dice', [observa, { ...permite, cita: 'se permite siempre exigir cualquier licencia al postor' }]],
  ['los dos opinan lo mismo', [observa, { ...permite, postura: 'observa' }]],
  ['el mismo documento dos veces', [observa, { ...observa, postura: 'permite' }]],
  ['la Ley no es un criterio', [observa, { ...permite, codigo: 'F3', cita: DOCS.F3.texto }]],
  ['un código que no existe', [observa, { ...permite, codigo: 'F8' }]],
  ['no dice los hechos de uno', [observa, { ...permite, hechos: '' }]],
  ['un solo criterio', [observa]],
] as Array<[string, object[]]>) ok(disc({ criterios }) === undefined, `no es una contradicción: ${nombre}`);
ok(leerDiscrepancia(null, (c) => DOCS[c]) === undefined && leerDiscrepancia({ criterios: 'x' }, (c) => DOCS[c]) === undefined, 'una respuesta mal formada no rompe nada');
const conAnterior = (razon: 'norma_vigente' | 'hechos') => revisarAplicable({ ...d1, razon, criterios: d1.criterios.map((c, i) => (i === 0 ? { ...c, regimenAnterior: true, pertinencia: 'El análisis de proporcionalidad es el mismo' } : c)) });
ok(!revisarAplicable({ ...d1, criterios: d1.criterios.map((c, i) => (i === 0 ? { ...c, regimenAnterior: true } : c)) }).aplicable, 'sin justificar su pertinencia, un antecedente de la Ley 30225 no se aplica');
ok(!conAnterior('norma_vigente').aplicable && conAnterior('hechos').aplicable === d1.aplicable, 'uno de la Ley 30225 no se aplica «por la norma vigente», pero sí puede por los hechos');
const conSalaPlena = (aplicable: string, razon: string) => revisarAplicable(disc({ criterios: [observa, { ...permite, codigo: 'F4', fundamento: '15' }], aplicable, razon })!);
ok(conSalaPlena('F4', 'vinculante').aplicable === 'Acuerdo de Sala Plena C-2026', 'un acuerdo de Sala Plena se aplica por ser vinculante');
ok(!conSalaPlena('F1', 'jerarquia').aplicable && conSalaPlena('F1', 'hechos').aplicable === 'Pronunciamiento A-2025', 'contra él no vale la jerarquía; sí, que no corresponda a los hechos del caso');
ok(conSalaPlena('F4', 'vinculante').criterios[1].fundamento === '15' && !disc({ criterios: [{ ...observa, fundamento: '99' }, permite] })!.criterios[0].fundamento, 'el número del fundamento solo se muestra si se ve en el fragmento');
ok(/observancia obligatoria/.test(etiquetaDelCriterio(conSalaPlena('F4', 'vinculante').criterios[1])) && /caso concreto/.test(etiquetaDelCriterio(d1.criterios[1])), 'cada criterio muestra su fuerza jurídica');
ok(/No se justificó/.test(pertinenciaDe({ ...d1.criterios[0], regimenAnterior: true })) && pertinenciaDe(d1.criterios[0]) === '', 'un antecedente de la Ley 30225 muestra su pertinencia o avisa que falta');
ok(!/F1/.test(disc({ explicacion: `${porHechos} Prima sobre la otra (F1).` })!.explicacion), 'sin códigos internos en la explicación');
ok(unirDiscrepancias([d1], [disc()!], undefined).length === 1, 'la misma contradicción no se repite');
const enWord = discrepanciaEnTexto(d1);
ok(/Pronunciamiento A-2025/.test(enWord) && /Resolución B-2026/.test(enWord) && /Criterio aplicable: \*\*Pronunciamiento A-2025\*\*, por los hechos del caso/.test(enWord), 'el Word lleva los dos y el que se aplica');
ok(discrepanciaEnTexto(disc({ aplicable: null })!).includes('Criterio no uniforme — requiere revisión jurídica') && CRITERIO_NO_UNIFORME.startsWith('Criterio no uniforme'), 'o registra «Criterio no uniforme — requiere revisión jurídica»');
ok(JSON.stringify(piezasDeObservaciones({ denominacion: 'S', observaciones: [h({ discrepancias: [d1] })] })).includes('Criterios que se contradicen'), 'van en «Comprobado contra la norma»');

const delJuez = leerRespuestaDelJuez(
  {
    controles: [{ id: '3.7.2', estado: 'con_observacion', motivo: 'm' }],
    hallazgos: [{ ...base, control: '3.7.2' }],
    discrepancias: [
      { control: '3.7.2', clausula: base.clausula, punto: 'p', criterios: [observa, permite], aplicable: 'F1', razon: 'hechos', explicacion: porHechos },
      { control: '9.9.9', criterios: [observa, permite] },
    ],
  },
  { grupo: 'penalidades', items: [item('3.7.2')], clausulas, precedentes: [DOCS.F1, DOCS.F2].map((x) => ({ id: x.numero, document_id: x.documentId, tipo: x.tipo, numero: x.numero, content: x.texto })) },
);
ok(delJuez.hallazgos[0].discrepancias?.length === 1 && delJuez.controles[0].discrepancias?.length === 1, 'la del juez va en su observación y en su control');
ok(juntar([h({ id: 'a', discrepancias: [d1] }), h({ id: 'b' })], [[0, 1]])[0].discrepancias?.length === 1, 'al juntar repetidos no se pierde');
const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const paraGuardar = { veredicto: 'compatible', explicacion: 'e', fuentes: [], propuesta: { titulo: 't', descripcion: 'd', recomendacion: 'r', solicitud: 'precisar' }, en: 'x', discrepancia: { ...d1, criterios: d1.criterios.map((c, i) => ({ ...c, documentId: uuid(i) })) } };
ok(!!ContrasteZ.parse(paraGuardar).discrepancia, 'la de un contraste propio se guarda');

// ── El límite de tiempo de la biblioteca ──
console.log('\nLímite de tiempo');
const problema = (id: string) => ({ id, titulo: 't', texto: 'x', analisis: 'a', norma: '' });
const clienteFalso = { rpc: async () => ({ data: [], error: null }), from: () => ({ select: () => ({ in: async () => ({ data: [] }) }) }) } as never;
const tB = Date.now();
const cortado = await fundamentarConLaBiblioteca(clienteFalso, [problema('1'), problema('2')], {
  limiteMs: 300,
  dependencias: { embeber: async () => [0], elegir: () => new Promise(() => {}) },
});
ok(Date.now() - tB < 2_000 && cortado.size === 0, 'si el modelo se cuelga, la búsqueda de precedentes termina a tiempo');

const unFragmento = { chunk_id: 'k', document_id: 'd', content: fr, doc_type: 'pronunciamiento', doc_number: 'Pronunciamiento N° 452-2025/OECE-DSAT', doc_title: 't' };
const clienteConUno = { ...(clienteFalso as object), rpc: async (_: string, a: { filter_type: string }) => ({ data: a.filter_type === 'pronunciamiento' ? [unFragmento] : [], error: null }) } as never;
const fundar = (cita: string, exigirCita: boolean) =>
  fundamentarConLaBiblioteca(clienteConUno, [problema('1')], {
    exigirCita,
    dependencias: {
      embeber: async () => [0],
      elegir: async (_s, p) => {
        const codigo = /\[(F\d+)\] pronunciamiento/.exec(p)?.[1] ?? 'F1';
        return { texto: JSON.stringify({ observaciones: [{ id: '1', fuentes: [{ f: codigo, criterio: 'No debe consignarse plazo máximo', cita }] }] }), entrada: 0, salida: 0 };
      },
    },
  });
ok(((await fundar('no debe consignarse un plazo máximo de responsabilidad', true)).get('1') ?? []).length === 0, 'la biblioteca también descarta la frase que el Pronunciamiento 452-2025 no dice');
const buena = ((await fundar('El plazo máximo de responsabilidad del contratista es de UN (1) AÑO', true)).get('1') ?? [])[0];
ok(/Texto citado: «El plazo máximo/.test(buena?.criterio ?? ''), 'y muestra la frase cuando sí está');
const opuestas: unknown[] = [];
const dosFragmentos = (tipo: string) => (tipo === 'pronunciamiento' ? [{ ...unFragmento, document_id: 'a', content: DOCS.F1.texto }] : tipo === 'resolucion_tce' ? [{ ...unFragmento, chunk_id: 'k2', document_id: 'b', doc_type: 'resolucion_tce', doc_number: 'Resolución B-2026', content: DOCS.F2.texto }] : []);
await fundamentarConLaBiblioteca({ ...(clienteFalso as object), rpc: async (_: string, a: { filter_type: string }) => ({ data: dosFragmentos(a.filter_type), error: null }) } as never, [problema('1')], {
  exigirCita: true,
  alDiscrepar: (_id, d) => opuestas.push(d),
  dependencias: {
    embeber: async () => [0],
    elegir: async (s, p) => {
      const cod = (tipo: string) => new RegExp(`\\[(F\\d+)\\] ${tipo}`).exec(p)?.[1];
      ok(/CRITERIOS QUE SE CONTRADICEN/.test(s) && /POR SÍ SOLA, NO DECIDE/.test(s), 'la búsqueda por hallazgo también pide los criterios contrarios');
      return { texto: JSON.stringify({ observaciones: [{ id: '1', fuentes: [], discrepancia: { punto: 'p', criterios: [{ ...observa, codigo: undefined, f: cod('pronunciamiento') }, { ...permite, codigo: undefined, f: cod('resolucion_tce') }], aplicable: cod('pronunciamiento'), razon: 'hechos', explicacion: porHechos } }] }), entrada: 0, salida: 0 };
    },
  },
});
ok(opuestas.length === 1, 'y los entrega comprobados');
ok(((await fundar('', false)).get('1') ?? []).length === 1, 'la evaluación de bases sigue igual (no exige la frase)');

// ── El Word y la edición ──
console.log('\nEl Word y la edición');
const conNulidad = h({
  descripcion: 'El plazo es incierto.',
  competencia: 'Quedan fuera los talleres a más de 7 km',
  posible_nulidad: { disposicion: 'art. 119', acto: 'la convocatoria', incidencia: 'no se puede costear' },
});
const word = JSON.stringify(piezasDeObservaciones({ denominacion: 'Servicio', observaciones: [conNulidad] }));
ok(/Efecto en la competencia: Quedan fuera/.test(word) && /Corresponde a la autoridad competente determinar si se configura el vicio, conforme al artículo 70/.test(word), 'el Word lleva la competencia y el posible vicio, sin declararlo');
const editado = conEdicion(conNulidad, { campos: { descripcion: 'Mi fundamento.' }, version: 1, editadoEn: '', historial: [] });
ok(fundamentoCompleto(editado) === 'Mi fundamento.', 'si el usuario edita el fundamento, manda su texto y no se agrega el de la IA');
const soloTitulo = conEdicion(conNulidad, { campos: { titulo: 'Otro' }, version: 1, editadoEn: '', historial: [] });
ok(!!soloTitulo.posible_nulidad, 'si solo cambia el título, la posible nulidad se conserva');
ok(fundamentoCompleto(h({ descripcion: 'Solo esto.' })) === 'Solo esto.', 'sin competencia ni nulidad, el fundamento queda igual');

console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ todo bien');
process.exit(fallas ? 1 : 0);
})();
