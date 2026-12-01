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
import { citaEnElFragmento } from '@/lib/evaluacion/requerimiento/cita-textual';
import { fila, leerRespuestaDelJuez, planificarRevision, sinCodigos, unirHallazgos, type ControlPorRevisar } from '@/lib/evaluacion/requerimiento/evaluar-indice';
import {
  CAPITULOS,
  CONTROLES,
  GRUPOS,
  aplicaAlObjeto,
  capituloDelControl,
  capituloDelHallazgo,
  cerrarEstados,
  controlPorId,
  esControlObligatorio,
} from '@/lib/evaluacion/requerimiento/indice-maestro';
import { segmentarRequerimiento } from '@/lib/evaluacion/requerimiento/segmentar';
import { fusionarConElContraste, normalizarAuditoria, sinOmisiones, type HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { esDelRegimenAnterior, juntar, parejasPosibles } from '@/lib/evaluacion/requerimiento/depurar';
import { completarEscaneadas } from '@/lib/evaluacion/requerimiento/leer-paginas';
import { nombrarPaginas } from '@/lib/evaluacion/requerimiento/nombrar-paginas';
import { MARCO_GENERAL, citaComprobada, fundamentoComprobado, normaComprobada, sinDeclararNulidad } from '@/lib/evaluacion/requerimiento/normas';
import { fundamentarConLaBiblioteca } from '@/lib/evaluacion/bases/biblioteca';
import { extractPdfText, textoPorPagina } from '@/lib/ai/pdf';
import { PDFDocument } from 'pdf-lib';
import { promptDeAuditoriaTdr } from '@/lib/ai/evaluator-prompts';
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
const obligatorios = (r: Regimen, o: ObjetoDeContratacion) => CONTROLES.filter((c) => esControlObligatorio(c, r, o)).map((c) => c.id).join();
ok(obligatorios('menor_8uit', 'servicios') === '3.7.1,4.2.1,4.3.1', 'contrato menor: mora, conformidad y pago, como hasta hoy');
ok(obligatorios('seleccion', 'bienes') === '1.2.2,1.2.3,2.1.1,3.7.1,4.2.1,4.3.1', 'selección: además, finalidad, objetivos (Ley 46.1) y alcance (Regl. 44.2)');
ok(!esControlObligatorio(controlPorId('3.7.2')!, 'seleccion', 'servicios'), 'otras penalidades no es obligatorio (son facultativas)');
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
ok(estadoDe('2.2.9') === 'no_previsto' && estadoDe('6.3.3') === 'no_previsto', 'BIM y consorcio sin cláusulas: «No previsto», no «Omitido»');
ok(estadoDe('1.1.3') === 'no_verificable' && !!plan.resueltos.find((r) => r.id === '1.1.3')?.falta, 'sin CMN: «No verificable», y dice qué falta');
ok(['4.2.1', '4.3.1', '1.2.3'].every((id) => enJuez.some((i) => i.control.id === id && i.obligatorio && i.clausulas.length === 0)), 'los obligatorios sin cláusulas van al juez');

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
  ['topes del Reglamento en un contrato menor', '11. PENALIDADES\nF = 0.25 de mora. Las penalidades llegan hasta el 20% del monto del contrato.', 'servicios', 'menor_8uit'],
];
for (const [nombre, t, objeto, regimen] of limpios) {
  const r = calcular(t, objeto, regimen);
  ok(r.length === 0, `${nombre}${r.length ? ` → ${r.join(', ')}` : ''}`);
}
const calculado = calcularDelRequerimiento(partir('[[PÁGINA 9]]\n9. FORMA DE PAGO\na) El pago se realizará dentro de los quince (15) días hábiles siguientes a la conformidad.'), { regimen: 'seleccion', objeto: 'servicios' })[0];
ok(calculado?.ubicacion_detalle?.pagina === '9' && calculado.ubicacion_detalle.literal === 'a)' && calculado.control === '4.3.1', 'el cálculo trae página, literal y control');

// ── Lo que dice el juez, comprobado ──
console.log('\nLa respuesta del juez');
const clausulas = partir('[[PÁGINA 5]]\n5. OTRAS PENALIDADES\na) Se aplicarán las penalidades que la entidad considere pertinentes durante el servicio.');
const item = (id: string, obligatorio = false, n = 1): ControlPorRevisar => ({ control: controlPorId(id)!, obligatorio, clausulas: clausulas.slice(0, n) });
const precedentes = [{ id: 'f1', document_id: 'd1', tipo: 'pronunciamiento', numero: 'Pronunciamiento N° 242-2026/OECE-DSAT', content: 'En ese sentido, las otras penalidades deben consignar sus supuestos de aplicación y su forma de cálculo.' }];
const iLiteral = clausulas.findIndex((c) => c.literal === 'a)') + 1;
const base = { clausula: `C${iLiteral}`, titulo: 'Otras penalidades sin supuestos', severidad: 'alto', extracto_literal: 'Se aplicarán las penalidades que la entidad considere pertinentes', descripcion: 'd', recomendacion: 'r', solicitud: 'precisar' };
const leer = (crudo: object, items: ControlPorRevisar[]) => leerRespuestaDelJuez(crudo, { grupo: 'penalidades', items, clausulas, precedentes });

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
ok(sinCodigos('Se exige licencia C2 y concreto F210.') === 'Se exige licencia C2 y concreto F210.', 'no toca lo que no es un código interno');
const r2 = leer({ controles: [], hallazgos: [{ ...base, control: '3.7.2', clausula: null, extracto_literal: 'No hay otras penalidades' }] }, [item('3.7.2')]);
ok(r2.hallazgos.length === 0, 'una omisión en un control facultativo no se observa');
const r3 = leer({ controles: [{ id: '3.7.1', estado: 'omitido', motivo: 'm' }], hallazgos: [{ ...base, control: '3.7.1', clausula: null, extracto_literal: 'No dice nada de la mora' }] }, [item('3.7.1', true)]);
ok(r3.controles[0].estado === 'omitido' && r3.hallazgos[0].extracto_literal.startsWith('(omisión)'), 'la omisión de un obligatorio sí, aunque el tema salga de paso');
const estados = (estado: string, i: ControlPorRevisar) => leer({ controles: [{ id: i.control.id, estado, motivo: 'm' }], hallazgos: [] }, [i]).controles[0];
ok(estados('con_observacion', item('3.7.2')).estado === 'no_evaluado', '«Con observación» sin hallazgo: «No evaluado»');
ok(estados('omitido', item('3.7.2')).estado === 'no_previsto', '«Omitido» en un facultativo: «No previsto»');
ok(estados('conforme', item('4.2.1', true, 0)).estado === 'no_evaluado', '«Conforme» sin cláusulas: «No evaluado»');
ok(!!estados('no_verificable', item('6.1.2')).falta, '«No verificable» siempre dice qué falta');
ok(leer({}, [item('3.7.1'), item('3.7.2')]).controles.every((c) => c.estado === 'no_evaluado'), 'si el juez no responde, nada queda «Conforme»');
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

const ctx = { regimen: 'seleccion' as const, objeto: 'servicios' as const };
const cerrados = cerrarEstados([{ id: '3.3.1', estado: 'conforme', motivo: 'bien', clausulas: 2 }, { id: '1.1.3', estado: 'no_verificable', motivo: 'm', falta: 'CMN', clausulas: 0 }], [{ control: '3.3.1', extracto_literal: 'plazo' }], ctx);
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
  hallazgos: [h({ id: 'indice', control: '3.11.3', categoria: 'otro', extracto_literal: '(omisión) Falta otra cosa' })],
  cobertura: [],
  controles: [{ id: '3.3.1', estado: 'conforme', motivo: 'bien', clausulas: 1 }],
});
ok(fusion.hallazgos.length === 4, 'dos omisiones de controles distintos no se juntan aunque compartan categoría');
ok(fusion.controles?.[0].estado === 'con_observacion', 'al fusionar se cierran los estados');
const vieja = fusionarConElContraste(auditado, { hallazgos: [], cobertura: [] });
ok(!('controles' in vieja), 'sin índice (una evaluación anterior), no aparecen controles');

const prompt = promptDeAuditoriaTdr({ regimen: 'seleccion', objeto: 'servicios', conPaginas: true });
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
  { controles: [{ id: '4.2.1', estado: 'omitido', motivo: 'm' }], hallazgos: [{ ...base, control: '4.2.1', clausula: null, extracto_literal: 'Falta la conformidad' }] },
  { grupo: 'conformidad', items: [item('4.2.1', true, 0)], clausulas, precedentes, sinLeer: 'las páginas 28 a 46' },
);
ok(r4.hallazgos.length === 0 && r4.controles[0].estado === 'no_verificable' && r4.controles[0].falta === 'las páginas 28 a 46', 'con páginas sin leer no se reporta «Omitido»');
ok(sinOmisiones(auditado).hallazgos.length === auditado.hallazgos.length - 1, 'tampoco las omisiones del auditor');
ok(/NO SE PUDIERON LEER las páginas 28 a 46/.test(promptDeAuditoriaTdr({ regimen: 'seleccion', objeto: 'servicios', conPaginas: true, ilegibles: Array.from({ length: 19 }, (_, i) => 28 + i) })), 'el auditor sabe qué páginas faltan');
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
const dosControles = cerrarEstados([{ id: '6.3.2', estado: 'conforme', motivo: 'm', clausulas: 1 }], juntos, ctx);
ok(dosControles[0].estado === 'con_observacion', 'el segundo control también queda «Con observación»');
const pagoDoble = fusionarConElContraste(
  { ...normalizarAuditoria({ hallazgos: [{ titulo: 'Pago', control: '4.3.2', extracto_literal: '(omisión) Falta el pago' }] }), ...{ regimen: 'seleccion' as const } },
  { hallazgos: [h({ control: '4.3.1', extracto_literal: '(omisión) No dice cuándo se paga' })], cobertura: [] },
);
ok(pagoDoble.hallazgos.length === 1 && pagoDoble.hallazgos[0].tambien?.join() === '4.3.2', '«falta el pago» en 4.3.1 y 4.3.2 es una sola omisión');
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
ok(((await fundar('', false)).get('1') ?? []).length === 1, 'la evaluación de bases sigue igual (no exige la frase)');

// ── El Word y la edición ──
console.log('\nEl Word y la edición');
const conNulidad = h({
  descripcion: 'El plazo es incierto.',
  competencia: 'Quedan fuera los talleres a más de 7 km',
  posible_nulidad: { disposicion: 'art. 119', acto: 'la convocatoria', incidencia: 'no se puede costear' },
});
const word = JSON.stringify(piezasDeObservaciones({ denominacion: 'Servicio', observaciones: [conNulidad] }));
ok(/Efecto en la competencia: Quedan fuera/.test(word) && /para evaluación de la autoridad competente conforme al artículo 70/.test(word), 'el Word lleva la competencia y el posible vicio, sin declararlo');
const editado = conEdicion(conNulidad, { campos: { descripcion: 'Mi fundamento.' }, version: 1, editadoEn: '', historial: [] });
ok(fundamentoCompleto(editado) === 'Mi fundamento.', 'si el usuario edita el fundamento, manda su texto y no se agrega el de la IA');
const soloTitulo = conEdicion(conNulidad, { campos: { titulo: 'Otro' }, version: 1, editadoEn: '', historial: [] });
ok(!!soloTitulo.posible_nulidad, 'si solo cambia el título, la posible nulidad se conserva');
ok(fundamentoCompleto(h({ descripcion: 'Solo esto.' })) === 'Solo esto.', 'sin competencia ni nulidad, el fundamento queda igual');

console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ todo bien');
process.exit(fallas ? 1 : 0);
})();
