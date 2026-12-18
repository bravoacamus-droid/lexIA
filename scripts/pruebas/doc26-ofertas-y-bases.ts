/**
 * Documento 26 de César (18/12/2026), lo que va por código:
 *   · la calificación por requisito y lo que no se califica en obras (3);
 *   · el precio, en la admisión solo en bienes (5);
 *   · el certificado emitido antes de terminar el período (7);
 *   · la empresa integrada por personas con discapacidad (9);
 *   · el Capítulo II y el III de las bases en dos partes cada uno (10).
 *
 * Sin red, sin IA y sin base: empresas y textos inventados.
 *
 * Uso: npx tsx scripts/pruebas/doc26-ofertas-y-bases.ts
 */
import { apartarPorObjeto, grupoDeCalificacion } from '../../src/lib/evaluacion/calificacion-por-requisito';
import { CAP_II_ADMISION, CAP_II_PROCEDIMIENTO, CAP_III_CALIFICACION, CAP_III_REQUERIMIENTO, ordenarSecciones, seccionDelHallazgo, seccionesDelCapitulo } from '../../src/lib/evaluacion/bases/secciones';
import { condicionDeDiscapacidad } from '../../src/lib/evaluacion/discapacidad';
import { etapasFinales, type OfertaEconomica } from '../../src/lib/evaluacion/economica';
import type { FichaRequisito, ResultadoEtapa, ResultadoPostor } from '../../src/lib/evaluacion/etapas';
import type { LecturaBases } from '../../src/lib/evaluacion/motor';
import { emitidoAntesDelFin, observacionDeCargo } from '../../src/lib/evaluacion/personal';
import { apartarPrecio, esRequisitoDePrecio, ofertaRectificada } from '../../src/lib/evaluacion/precio';
import { perfilDelProcedimiento } from '../../src/lib/evaluacion/procedimiento';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

const ficha = (id: string, x: Partial<FichaRequisito> = {}): FichaRequisito => ({ id, requisito: `Requisito ${id}`, reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: 'Consta en la oferta.', jurisprudencia: [], resultado: 'cumple', confianza: 'alta', ...x });

console.log('── 2. Cada requisito de calificación en su grupo ──');
const grupos: Array<[string, ReturnType<typeof grupoDeCalificacion>]> = [
  ['Acreditar un monto facturado acumulado equivalente a S/ 500,000.00 en la ejecución de obras en la especialidad', 'experiencia_postor'],
  ['Experiencia del postor en la especialidad', 'experiencia_postor'],
  ['Residente de Obra: Título profesional de Ingeniero Civil.', 'formacion_academica'],
  ['Residente de Obra: Experiencia efectiva mínima de 24 meses, computados desde la colegiatura, como Residente', 'experiencia_personal_clave'],
  ['Capacitación del personal clave: 120 horas lectivas en gestión de obras', 'capacitacion_personal_clave'],
  ['Equipamiento mínimo obligatorio: estación total, nivel topográfico, excavadora sobre orugas', 'equipamiento'],
  ['Infraestructura estratégica: almacén de 100 m2', 'infraestructura'],
  ['Condiciones para consorciados: número máximo de consorciados: 2 integrantes', 'consorcio'],
  ['Capacidad legal: habilitación para prestar el servicio', 'capacidad_legal'],
  ['Algo que no encaja en ninguno', 'otros'],
];
for (const [texto, grupo] of grupos) ok(grupoDeCalificacion(texto) === grupo, `«${texto.slice(0, 60)}…» → ${grupo}`);

console.log('\n── 3. En obras y consultoría de obra no se califican equipamiento ni infraestructura ──');
const exigencias = [
  { requisito: 'Experiencia del postor en la especialidad' },
  { requisito: 'Equipamiento mínimo obligatorio: retroexcavadora y volquetes' },
  { requisito: 'Infraestructura estratégica: almacén' },
];
const enObra = apartarPorObjeto('obra', exigencias);
ok(enObra.exigencias.length === 1 && enObra.apartadas.length === 2, 'obra: solo la experiencia va al modelo; los otros dos quedan aparte');
ok(apartarPorObjeto('consultoria_obra', exigencias).apartadas.length === 2, 'consultoría de obra: igual');
ok(apartarPorObjeto('servicios', exigencias).apartadas.length === 0, 'servicios: se califican los tres');
ok(apartarPorObjeto('bienes', exigencias).apartadas.length === 0, 'bienes: se califican los tres');

console.log('\n── 5. El precio: en la admisión solo si la económica es simultánea ──');
const precioMal = ficha('oferta_economica', { requisito: 'Precio de la oferta', resultado: 'no_cumple', hallazgo: 'El monto en letras no coincide con la suma de los subtotales.' });
const admision = [ficha('dj', { requisito: 'Declaración jurada de datos del postor' }), precioMal];
const enBienes = apartarPrecio(admision, true);
ok(enBienes.fichas.length === 2 && !enBienes.precio, 'bienes: el precio sigue en la admisión');
const enServicios = apartarPrecio(admision, false);
ok(enServicios.fichas.length === 1 && enServicios.precio === precioMal, 'servicios: el precio sale de la admisión y se guarda aparte');
ok(esRequisitoDePrecio(ficha('x', { requisito: 'Anexo N° 6 - Precio de la oferta' })), '«Anexo N° 6 - Precio de la oferta» es el precio');
ok(!esRequisitoDePrecio(ficha('x', { requisito: 'Declaración jurada de veracidad', documentoPresentado: 'Anexo N° 6' })), 'una declaración jurada no lo es aunque lo presentado diga «Anexo N° 6»');

const etapa = (e: ResultadoEtapa['etapa'], fichas: FichaRequisito[]): ResultadoEtapa => ({ etapa: e, fichas, resultado: 'cumple', subsanaciones: [], fundamento: '', ...(e === 'evaluacion' ? { puntaje: 80 } : {}) });
const postor = (nombre: string, extra: Partial<ResultadoPostor> = {}): ResultadoPostor => ({
  postor: nombre,
  etapas: [etapa('admision', [ficha('a1')]), etapa('calificacion', [ficha('c1')]), etapa('evaluacion', [ficha('f1', { puntaje: 80, puntajeMaximo: 100 })])],
  puntajeTecnico: 80,
  resultadoFinal: 'Evaluado',
  ...extra,
});
const TEXTO_SERVICIOS = 'BASES INTEGRADAS CONCURSO PÚBLICO ABREVIADO PARA SERVICIOS N.° 002-2026 Contratación del servicio de limpieza';
const lectura: LecturaBases = {
  procedimiento: { numero: 'CP-ABR-2-2026', denominacion: 'Servicio de limpieza', objeto: 'Servicios', cuantiaMonto: 100_000 },
  admision: [],
  calificacion: [],
  factores: [],
  puntajeTecnicoMinimo: 70,
  evaluacionEconomica: { tipo: 'posterior', puntajeMaximo: 100 } as LecturaBases['evaluacionEconomica'],
  advertencias: [],
};
const perfil = perfilDelProcedimiento(lectura, TEXTO_SERVICIOS);
ok(perfil.economica.tipo !== 'simultanea', `el servicio tiene económica ${perfil.economica.tipo}, no simultánea`);
const malSumado = postor('ALFA SERVICIOS', { precioDeLaOferta: precioMal });
const bien = postor('BETA LIMPIEZA', { precioDeLaOferta: ficha('oferta_economica', { requisito: 'Precio de la oferta' }) });
const montos = new Map<string, OfertaEconomica | null>([
  ['ALFA SERVICIOS', { monto: 95_000, moneda: 'PEN', cita: '' }],
  ['BETA LIMPIEZA', { monto: 98_000, moneda: 'PEN', cita: '' }],
]);
const finales = etapasFinales([malSumado, bien], montos, lectura, perfil);
ok(/Anexo N° 6\) no es válida: El monto en letras/.test(malSumado.descalificadoEconomica ?? ''), `el Anexo N° 6 mal sumado descalifica en la económica: «${malSumado.descalificadoEconomica}»`);
ok(malSumado.etapas[0].resultado === 'cumple', 'y la admisión no se toca: siguió a la calificación');
ok(!bien.descalificadoEconomica && bien.accedeEconomica && !malSumado.accedeEconomica, 'la otra oferta sigue en la económica');
ok(finales.descalificados?.some((d) => d.postor === 'ALFA SERVICIOS'), 'y la descalificada consta para el acta');
const rectificado = postor('GAMA', { precioDeLaOferta: ficha('oferta_economica', { montoRectificado: 90_500 }) });
ok(ofertaRectificada(rectificado, { monto: 91_000, moneda: 'PEN', cita: '' })?.monto === 90_500, 'el total rectificado también se toma del precio apartado');

console.log('\n── 7. Certificado emitido antes de terminar el período ──');
ok(!!emitidoAntesDelFin({ emitido: '25/06/2025', hasta: '30/06/2025' }), 'emitido el 25/06 por un período hasta el 30/06: incongruente');
ok(emitidoAntesDelFin({ emitido: '30/06/2025', hasta: '30/06/2025' }) === null, 'emitido el último día: vale');
ok(emitidoAntesDelFin({ emitido: '15/07/2025', hasta: '30/06/2025' }) === null, 'emitido después: vale');
ok(emitidoAntesDelFin({ emitido: '', hasta: '30/06/2025' }) === null, 'sin fecha de emisión: no se presume nada');
const obs = observacionDeCargo({
  cargo: 'Residente de obra',
  profesional: 'Profesional de prueba',
  exigidos: 24,
  conObra: 18,
  delTipo: 18,
  total: 30,
  sinObra: [],
  otroTipo: [],
  incongruentes: [{ empleador: 'CONSTRUCTORA DEMO', folio: '45', meses: 12, motivo: emitidoAntesDelFin({ emitido: '25/06/2025', hasta: '30/06/2025' })! }],
});
ok(obs?.noCumple === true && /no se computa el certificado de CONSTRUCTORA DEMO \(folio 45\), que fue emitido el 25\/06\/2025/.test(obs.observacion) && /7837-2026-TCP-S4/.test(obs.observacion), `sin ese certificado no llega a lo exigido: «${obs?.observacion.slice(0, 140)}…»`);

console.log('\n── 9. Empresa integrada por personas con discapacidad ──');
const pagina = (n: number, t: string) => `=== Página ${n} ===\n${t}`;
const completa = condicionDeDiscapacidad(
  [
    pagina(3, 'Anexo N° 1. Declaramos ser una empresa promocional de personas con discapacidad.'),
    pagina(7, 'CONSTANCIA. La Dirección Regional de Trabajo y Promoción del Empleo hace constar que la empresa DEMO S.A.C. está inscrita como empresa promocional de personas con discapacidad.'),
    pagina(8, 'PLANILLA ELECTRÓNICA - PLAME. Periodo noviembre 2026.'),
    pagina(9, 'REMYPE - Registro Nacional de la Micro y Pequeña Empresa. Constancia de acreditación.'),
  ].join('\n'),
);
ok(completa.invoca && completa.completa && /pág\. 7/.test(completa.texto) && /pág\. 8/.test(completa.texto) && /pág\. 9/.test(completa.texto), `con los tres documentos la acredita: «${completa.texto.slice(0, 120)}…»`);
const sinPlanilla = condicionDeDiscapacidad([pagina(3, 'Somos una MYPE integrada por personas con discapacidad.'), pagina(9, 'Constancia de REMYPE.')].join('\n'));
ok(sinPlanilla.invoca && !sinPlanilla.completa && /constancia de la Autoridad Administrativa de Trabajo/.test(sinPlanilla.texto) && /planilla/.test(sinPlanilla.texto), `sin constancia ni planilla no la acredita: «${sinPlanilla.texto}»`);
ok(!condicionDeDiscapacidad(pagina(1, 'Oferta de una empresa cualquiera.')).invoca, 'la que no la invoca no se marca');

console.log('\n── 10. El Capítulo II y el III de las bases, en dos partes ──');
const h = (capitulo: string, x: { control?: string; numeral?: string; titulo?: string } = {}) => ({ seccion: 'Específica' as const, capitulo, numeral: x.numeral ?? '', titulo: x.titulo ?? 'Hallazgo', control: x.control });
ok(seccionDelHallazgo(h('CAPÍTULO III — REQUERIMIENTO', { control: '6.1.2' })) === CAP_III_CALIFICACION, 'un control del 6 (experiencia del postor) va a los requisitos de calificación');
ok(seccionDelHallazgo(h('CAPÍTULO III — REQUERIMIENTO', { control: '3.1.1' })) === CAP_III_REQUERIMIENTO, 'uno del 3 se queda en el requerimiento');
ok(seccionDelHallazgo(h('Capítulo III — Requerimiento y requisitos', { numeral: '3.2', titulo: 'Plazo de la experiencia' })) === CAP_III_CALIFICACION, 'el numeral 3.2 sin control: calificación');
ok(seccionDelHallazgo(h('CAPÍTULO III', { titulo: 'El equipamiento estratégico pide marca' })) === CAP_III_CALIFICACION, 'por el título: equipamiento estratégico');
ok(seccionDelHallazgo(h('CAPÍTULO III — REQUERIMIENTO', { numeral: '3.1', titulo: 'Plazo de entrega' })) === CAP_III_REQUERIMIENTO, 'el plazo de entrega es requerimiento');
ok(seccionDelHallazgo(h('CAPÍTULO II — DEL PROCEDIMIENTO DE SELECCIÓN', { numeral: '2.2.1.1', titulo: 'Documentos' })) === CAP_II_ADMISION, 'el 2.2.1.1 va a los requisitos de admisión');
ok(seccionDelHallazgo(h('CAPÍTULO II — DEL PROCEDIMIENTO DE SELECCIÓN', { numeral: '2.5', titulo: 'Perfeccionamiento del contrato' })) === CAP_II_PROCEDIMIENTO, 'el perfeccionamiento se queda en el procedimiento');
ok(seccionDelHallazgo(h('CAPÍTULO IV — EVALUACIÓN')) === 'CAPÍTULO IV — EVALUACIÓN', 'los otros capítulos no cambian');
ok(seccionDelHallazgo({ ...h('CAPÍTULO III'), seccion: 'General' }) === 'Sección General', 'la Sección General sigue igual');
ok(seccionDelHallazgo(h(CAP_III_CALIFICACION, { titulo: 'Añadida por el usuario' })) === CAP_III_CALIFICACION, 'lo que el usuario añade en una parte se queda en ella');
const orden = ordenarSecciones(['Sección General', 'CAPÍTULO IV — EVALUACIÓN', ...seccionesDelCapitulo('CAPÍTULO III — REQUERIMIENTO Y REQUISITOS'), ...seccionesDelCapitulo('CAPÍTULO II — DEL PROCEDIMIENTO'), 'CAPÍTULO I — GENERALIDADES']);
ok(
  JSON.stringify(orden) === JSON.stringify(['Sección General', 'CAPÍTULO I — GENERALIDADES', CAP_II_PROCEDIMIENTO, CAP_II_ADMISION, CAP_III_REQUERIMIENTO, CAP_III_CALIFICACION, 'CAPÍTULO IV — EVALUACIÓN']),
  `los botones van en el orden de las bases: ${orden.join(' | ')}`,
);

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ Todo en orden');
process.exit(fallas ? 1 : 0);
