/**
 * Las reglas fijas del documento 19 de César (`bases/reglas-fijas.ts`).
 *
 * Dos partes, sin modelo y sin escribir en la base:
 *   1. Casos armados: cada regla con un cuadro que la incumple y otro que
 *      la cumple.
 *   2. Las tres bases integradas reales (bienes, servicios, obras), leídas
 *      solo con la capa de texto del PDF: el cuadro se lee completo, suma
 *      100 y no salen avisos falsos.
 *
 * Uso: npx tsx scripts/pruebas/reglas-fijas-de-bases.ts
 */
import { existsSync, readFileSync } from 'node:fs';
import { leerBases } from '@/lib/evaluacion/bases/leer';
import { cotejarBases, identificarEstandar, perdonarLaTranscripcion, prepararBases, type BasesEstandar } from '@/lib/evaluacion/bases/cotejo';
import { partirEnCapitulos } from '@/lib/evaluacion/bases/capitulos';
import { capitulosDe, capitulosSinEncontrar, sinLoQueCubrenLosControles, sinLoQueMandaElEstandar } from '@/lib/evaluacion/bases/evaluar';
import type { HallazgoBases } from '@/lib/evaluacion/bases/tipos';
import { numeralAntes, paginasDeLasBases, ubicarEnCapitulo } from '@/lib/evaluacion/bases/ubicacion';
import { aplicarReglasFijas, leerCuadroResumen } from '@/lib/evaluacion/bases/reglas-fijas';
import { juntarContradicciones, juntarParejas, parejasPorPreguntar } from '@/lib/evaluacion/bases/repetidos';
import { comprobacionesDelDoc19, parteDelCapitulo, reglasDeLosFactores } from '@/lib/evaluacion/bases/doc19';
import { horasDeCapacitacion, topesDeHoras } from '@/lib/evaluacion/bases/capacitacion';
import type { CapituloDeLasBases } from '@/lib/evaluacion/bases/capitulos';
import { sinDocumentosAjenos } from '@/lib/evaluacion/bases/contraste-de-las-bases';
import { sinMarcado } from '@/lib/ai/sin-marcado';
import estandaresJson from '@/lib/evaluacion/bases/estandar.generado.json';

const ESTANDARES = estandaresJson as unknown as BasesEstandar[];

let fallas = 0;
const ok = (c: unknown, t: string, detalle?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}`, c || detalle === undefined ? '' : detalle);
  if (!c) fallas++;
};

/** Unas bases mínimas: solo el capítulo de evaluación con su cuadro. */
function conCuadro(estandarId: string, cuadro: string, extra = '') {
  const texto = `${extra}\nCAPÍTULO IV EVALUACIÓN DE OFERTAS Los factores de evaluación son los siguientes. CUADRO RESUMEN FACTORES DE EVALUACIÓN ${cuadro}\nCAPÍTULO V PROFORMA DEL CONTRATO Conste por el presente documento.`;
  const desde = texto.indexOf('CAPÍTULO IV');
  const hasta = texto.indexOf('CAPÍTULO V PROFORMA');
  const capitulos = [{ numero: 4, rotulo: 'CAPÍTULO IV', titulo: 'EVALUACIÓN DE OFERTAS', estandar: '', bases: texto.slice(desde, hasta), desde }];
  return aplicarReglasFijas({ texto, capitulos, estandarId });
}
const ids = (r: ReturnType<typeof conCuadro>) => r.hallazgos.map((h) => h.id);

function casos() {
  console.log('\n— Casos armados —');

  // El cuadro de obras real, con las llamadas a pie de página pegadas.
  const obras = leerCuadroResumen(
    'CUADRO RESUMEN FACTORES DE EVALUACIÓN FACTORES DE EVALUACIÓN FACULTATIVOS PUNTAJE TIPO DE EVALUADOR A. EXPERIENCIA ESPECÍFICA ADICIONAL DEL PERSONAL CLAVE 40 COMITÉ/JURADO B. SOSTENIBILIDAD AMBIENTAL NO CORRESPONDE COMITÉ/JURADO27 F. GESTIÓN DE CALIDAD29 NO CORRESPONDE COMITÉ/JURADO G. MEJORA AL REQUERIMIENTO NO CORRESPONDE JURADO D. INTEGRIDAD EN LA CONTRATACION PÚBLICA 5 COMITÉ/JURADO M. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 55 COMITÉ/JURADO PUNTAJE TOTAL 100 puntos31',
  );
  ok(obras?.factores.length === 6, `cuadro de obras: 6 filas (${obras?.factores.length})`);
  ok(obras?.total === 100 && obras.completo, 'cuadro de obras: total 100 y leído completo');
  ok(obras?.factores.find((f) => /CALIDAD/.test(f.nombre))?.puntos === null, '«GESTIÓN DE CALIDAD29 NO CORRESPONDE»: la llamada 29 no es el puntaje');
  ok(obras?.factores[0].evaluador === 'comite_o_jurado', 'columna del evaluador: COMITÉ/JURADO');

  // ISO 9001 en el nombre no es un puntaje.
  const iso = leerCuadroResumen('CUADRO RESUMEN FACTORES DE EVALUACIÓN A. SISTEMA DE GESTIÓN DE LA CALIDAD ISO 9001 5 puntos B. PLAZO 95 puntos PUNTAJE TOTAL 100 puntos');
  ok(iso?.factores[0].puntos === 5, `«ISO 9001 5 puntos» → 5 (${iso?.factores[0].puntos})`);

  // 1. La suma.
  ok(!ids(conCuadro('be-8', 'A. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 50 puntos B. INTEGRIDAD EN LA CONTRATACIÓN PÚBLICA 5 puntos C. MEJORAS A LOS TÉRMINOS DE REFERENCIA 45 puntos PUNTAJE TOTAL 100 puntos')).includes('regla-suma-del-cuadro'), 'suma 100: sin hallazgo');
  const malSumado = conCuadro('be-8', 'A. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 50 puntos B. INTEGRIDAD EN LA CONTRATACIÓN PÚBLICA 5 puntos C. MEJORAS A LOS TÉRMINOS DE REFERENCIA 40 puntos PUNTAJE TOTAL 100 puntos');
  ok(malSumado.hallazgos.find((h) => h.id === 'regla-suma-del-cuadro')?.severidad === 'critico', 'suma 95 con total 100: crítico');

  // 2. La oferta económica.
  ok(ids(conCuadro('be-1', 'A. OFERTA ECONÓMICA 50 puntos B. PLAZO DE ENTREGA 50 puntos PUNTAJE TOTAL 100 puntos')).includes('regla-tope-oferta-economica'), 'bienes: oferta económica 50 > 40');
  ok(!ids(conCuadro('be-1', 'A. OFERTA ECONÓMICA 40 puntos B. PLAZO DE ENTREGA 60 puntos PUNTAJE TOTAL 100 puntos')).includes('regla-tope-oferta-economica'), 'bienes: oferta económica 40, sin hallazgo');
  ok(!ids(conCuadro('be-2', 'A. OFERTA ECONÓMICA 70 puntos B. PLAZO DE ENTREGA 30 puntos PUNTAJE TOTAL 100 puntos', 'Bien homologado según la ficha de homologación')).includes('regla-tope-oferta-economica'), 'LP abreviada con bien homologado: 70, sin hallazgo');
  const sinFicha = conCuadro('be-2', 'A. OFERTA ECONÓMICA 70 puntos B. PLAZO DE ENTREGA 30 puntos PUNTAJE TOTAL 100 puntos');
  ok(sinFicha.hallazgos.find((h) => h.id === 'regla-tope-oferta-economica')?.severidad === 'alto', 'LP abreviada con 70 sin homologación: alto (consulta)');

  // 3. NO CORRESPONDE.
  ok(ids(conCuadro('be-8', 'A. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 95 puntos B. SOSTENIBILIDAD SOCIAL NO CORRESPONDE C. INTEGRIDAD EN LA CONTRATACIÓN PÚBLICA 5 puntos PUNTAJE TOTAL 100 puntos')).includes('regla-factores-no-corresponde'), 'factor con NO CORRESPONDE: medio');

  // 4. Jurado.
  ok(ids(conCuadro('be-5', 'TIPO DE EVALUADOR A. GESTIÓN DE RIESGOS 30 COMITÉ B. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 70 COMITÉ/JURADO PUNTAJE TOTAL 100 puntos')).includes('regla-jurado-gestion_riesgos'), 'gestión de riesgos evaluada por el comité: crítico');
  ok(!ids(conCuadro('be-5', 'TIPO DE EVALUADOR A. GESTIÓN DE RIESGOS 30 JURADO B. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 70 COMITÉ/JURADO PUNTAJE TOTAL 100 puntos')).some((i) => i.startsWith('regla-jurado')), 'gestión de riesgos con jurado: sin hallazgo');

  // 5. Vaso de Leche.
  const pvl = conCuadro('be-3', 'A. OFERTA ECONÓMICA 40 puntos B. VALORES NUTRICIONALES 20 puntos C. CONDICIONES DE PROCESAMIENTO 20 puntos D. PORCENTAJES DE COMPONENTES NACIONALES 20 puntos PUNTAJE TOTAL 100 puntos');
  ok(pvl.hallazgos.find((h) => h.id === 'regla-factores-vaso-de-leche')?.titulo.includes('Preferencia'), 'Vaso de Leche sin «Preferencia de los consumidores»: crítico');
  ok(!ids(conCuadro('be-3', 'A. OFERTA ECONÓMICA 40 puntos B. VALORES NUTRICIONALES 20 puntos C. CONDICIONES DE PROCESAMIENTO 20 puntos E. PREFERENCIA DE LOS CONSUMIDORES BENEFICIARIOS 20 puntos PUNTAJE TOTAL 100 puntos', 'El producto debe ser 100 % de insumos nacionales.')).includes('regla-factores-vaso-de-leche'), 'Vaso de Leche 100 % nacional: componentes nacionales no se exige');

  // 6. Expertos.
  const expertos = conCuadro('be-16', 'A. RESOLUCIÓN DE CASOS PRÁCTICOS POR ESCRITO 15 puntos B. ENTREVISTA 20 puntos C. EXPERIENCIA DEL POSTOR EN LA ESPECIALIDAD 65 puntos PUNTAJE TOTAL 100 puntos');
  ok(ids(expertos).includes('regla-minimo-casos_practicos') && !ids(expertos).includes('regla-minimo-entrevista'), 'expertos: casos prácticos 15 < 20; entrevista 20 cumple');

  // 7. Arquitectónicos.
  ok(ids(conCuadro('be-7', 'A. PROPUESTA ARQUITECTÓNICA 70 puntos B. EXPERIENCIA ESPECÍFICA ADICIONAL DEL PERSONAL CLAVE 30 puntos PUNTAJE TOTAL 100 puntos')).includes('regla-minimo-propuesta-arquitectonica'), 'propuesta arquitectónica 70 < 80 en solo diseño');
  ok(!ids(conCuadro('be-7', 'A. PROPUESTA ARQUITECTÓNICA 60 puntos B. EXPERIENCIA ESPECÍFICA ADICIONAL DEL PERSONAL CLAVE 40 puntos PUNTAJE TOTAL 100 puntos', 'SISTEMA DE ENTREGA: diseño y construcción')).includes('regla-minimo-propuesta-arquitectonica'), 'propuesta arquitectónica 60 ≥ 50 en diseño y construcción');

  // 8. Monitoreo y control.
  ok(ids(conCuadro('be-12', 'TIPO DE EVALUADOR A. MONITOREO Y CONTROL 20 JURADO B. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 80 COMITÉ/JURADO PUNTAJE TOTAL 100 puntos', 'Elaboración del expediente técnico del proyecto')).includes('regla-monitoreo-fuera-de-supervision'), 'monitoreo y control en elaboración de expediente: crítico');
  ok(!ids(conCuadro('be-12', 'TIPO DE EVALUADOR A. MONITOREO Y CONTROL 20 JURADO B. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 80 COMITÉ/JURADO PUNTAJE TOTAL 100 puntos', 'Supervisión de la obra')).includes('regla-monitoreo-fuera-de-supervision'), 'monitoreo y control en supervisión: sin hallazgo');

  // Notas y corchetes.
  const notas = conCuadro('be-8', 'A. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 100 puntos PUNTAJE TOTAL 100 puntos', 'Importante para la entidad contratante En caso de... Esta nota debe ser eliminada una vez culminada la elaboración de las bases.');
  ok(notas.hallazgos.find((h) => h.id === 'regla-notas-para-la-entidad')?.titulo.includes('2 notas'), 'dos notas para la entidad: un solo hallazgo bajo');
  // La revisión del modelo que observa la segunda nota se descarta: la
  // regla ya la cubre (bases de obras, 07/12/2026).
  const textoConNotas = 'Importante para la entidad contratante En caso de... Esta nota debe ser eliminada una vez culminada la elaboración de las bases.';
  const delModelo = {
    id: 'cap-vi-1',
    titulo: 'Inclusión de instrucciones para la Entidad en el texto final de la proforma del contrato',
    enLasBases: 'Esta nota debe ser eliminada una vez culminada la elaboración de las bases.',
    analisis: '',
  } as unknown as HallazgoBases;
  const fijasDeNotas = conCuadro('be-8', 'A. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 100 puntos PUNTAJE TOTAL 100 puntos', textoConNotas);
  const textoCompleto = `${textoConNotas}\nCAPÍTULO IV EVALUACIÓN DE OFERTAS Los factores de evaluación son los siguientes. CUADRO RESUMEN FACTORES DE EVALUACIÓN A. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 100 puntos PUNTAJE TOTAL 100 puntos\nCAPÍTULO V PROFORMA DEL CONTRATO Conste por el presente documento.`;
  ok(sinLoQueCubrenLosControles([delModelo], fijasDeNotas.tramos, textoCompleto).length === 0, 'la revisión del modelo sobre otra nota sin eliminar no se repite');

  const corchetes = conCuadro('be-8', 'A. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 100 puntos PUNTAJE TOTAL 100 puntos [CONSIGNAR LOS SERVICIOS SIMILARES]');
  ok(ids(corchetes).includes('regla-corchetes-capitulo-4'), 'corchete [CONSIGNAR …] en el capítulo de evaluación: medio');
  ok(!ids(conCuadro('be-8', 'A. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD 100 puntos PUNTAJE TOTAL 100 puntos [40]')).includes('regla-corchetes-capitulo-4'), 'un valor llenado entre corchetes [40] no es un campo vacío');
}

const RAIZ = '2. DOCUMENTOS PARA PROCEDIMIENTOS DE SELECCIÓN/2. BASES LLENADAS';
const REALES: Array<{ nombre: string; ruta: string; esperado: string; esperadas: string[] }> = [
  // La fase 6 (28/12/2026) halla dos cosas más, vistas en el PDF: los
  // anexos sin los datos de la entidad y 20 puntos por la garantía mínima.
  { nombre: 'bienes (LP, ANIN)', ruta: `${RAIZ}/MODELO DE BIENES/BASES++INTEGRADASRRR_20260427_234320_130.pdf`, esperado: 'be-1', esperadas: ['regla-anexos-por-llenar', 'regla-notas-para-la-entidad', 'regla-tramos-garantia'] },
  { nombre: 'servicios (CPA 008-2026)', ruta: `${RAIZ}/MODELO DE SERVICIOS/2.- BASES INTEGRADAS CPA 008-2026[R][R][R].pdf`, esperado: 'be-9', esperadas: ['regla-anexos-por-llenar', 'regla-notas-para-la-entidad'] },
  {
    nombre: 'obras (LP abreviada)',
    ruta: `${RAIZ}/MODELO DE EJECUCIÓN DE OBRAS/9.+basesintegradaslicitacionpublicaabreviadadeobras+SEGUNDA+CONVOCATORIA_20260420_183112_651.pdf`,
    esperado: 'be-6',
    esperadas: ['regla-anexos-por-llenar', 'regla-factores-no-corresponde', 'regla-notas-para-la-entidad'],
  },
];

async function reales() {
  console.log('\n— Bases reales (solo la capa de texto) —');
  for (const r of REALES) {
    if (!existsSync(r.ruta)) {
      console.log(`· ${r.nombre}: no está en este equipo, se omite`);
      continue;
    }
    const admin = { storage: { from: () => ({ download: async () => ({ data: new Blob([readFileSync(r.ruta)]), error: null }) }) } } as never;
    const l = await leerBases(admin, 'x/bases.pdf', { transcribir: false });
    const b = prepararBases(l.texto);
    const estandar = identificarEstandar(b, ESTANDARES)[0].estandar;
    const capitulos = partirEnCapitulos(b, cotejarBases(b, estandar), await capitulosDe(estandar.id));
    const paginas = l.textoPaginas && l.textoPaginas.join('\n') === l.texto ? paginasDeLasBases(l.textoPaginas, l.folios) : undefined;
    const res = aplicarReglasFijas({ texto: b.texto, capitulos, estandarId: estandar.id, paginas });
    console.log(`· ${r.nombre} → ${estandar.id}; cuadro: ${res.cuadro?.factores.map((f) => `${f.nombre.slice(0, 30)}=${f.puntos ?? 'NC'}`).join(' | ')}`);
    for (const h of res.hallazgos) console.log(`    ${h.severidad.padEnd(7)} ${h.id} · ${h.titulo} · ${h.capitulo} · pág. ${h.pagina ?? '—'}`);
    ok(estandar.id === r.esperado, `${r.nombre}: estándar ${r.esperado}`);
    ok(res.cuadro?.completo && res.cuadro.total === 100, `${r.nombre}: cuadro leído completo con total 100`);
    const obtenidas = res.hallazgos.map((h) => h.id).sort();
    ok(JSON.stringify(obtenidas) === JSON.stringify([...r.esperadas].sort()), `${r.nombre}: solo ${r.esperadas.join(', ')} (salió: ${obtenidas.join(', ') || 'nada'})`);

    // El documento 19 en la revisión de cada capítulo (doc19.ts).
    const elegidos = (res.cuadro?.factores ?? []).filter((f) => f.puntos !== null);
    for (const f of elegidos) console.log(`    factor «${f.nombre}» → ${reglasDeLosFactores([f])[0]?.slice(0, 45) ?? "SIN REGLA"}`);
    const sinRegla = elegidos.filter((f) => reglasDeLosFactores([f]).length === 0).map((f) => f.nombre);
    ok(sinRegla.length === 0, `${r.nombre}: cada factor elegido tiene sus reglas${sinRegla.length ? ` (faltan: ${sinRegla.join(' | ')})` : ''}`);
    for (const c of capitulos.filter((c) => c.bases.length > 400)) {
      const extra = comprobacionesDelDoc19(c.titulo, estandar.id, res.cuadro?.factores);
      console.log(`    ${c.rotulo} (${parteDelCapitulo(c.titulo)}): +${extra.length} caracteres`);
    }
    const capIV = capitulos.find((c) => parteDelCapitulo(c.titulo) === 'evaluacion');
    ok(!!capIV && comprobacionesDelDoc19(capIV.titulo, estandar.id, res.cuadro?.factores).includes('Reglas de los factores'), `${r.nombre}: el Capítulo IV recibe las reglas de sus factores`);
  }
}

/**
 * Unas bases de Vaso de Leche escaneadas enteras (14/12/2026): cuatro
 * críticas de la Sección General y una de los factores que no eran, una
 * prueba que manda el propio estándar, y numerales sacados de una tabla.
 */
function basesEscaneadas() {
  console.log('\n— Bases escaneadas del Vaso de Leche —');

  // El puntaje por ítem.
  const fila = (nutri: string) =>
    `OBLIGATORIOS | PUNTAJE A. OFERTA ECONÓMICA | 40 puntos B. VALORES NUTRICIONALES | ${nutri} C. CONDICIONES DE PROCESAMIENTO | 15 puntos D. PORCENTAJES DE COMPONENTES NACIONALES | Ítem 2: 10 puntos E. PREFERENCIA DE LOS CONSUMIDORES BENEFICIARIOS | 15 puntos G. SOSTENIBILIDAD AMBIENTAL | 5 puntos H. INTEGRIDAD EN LA CONTRATACIÓN PÚBLICA | 5 puntos PUNTAJE TOTAL | 100 puntos¹⁸`;
  const bien = conCuadro('be-4', fila('Ítem 1: 20 puntos / Ítem 2: 10 puntos'));
  ok(bien.cuadro?.completo && bien.cuadro.total === 100 && bien.cuadro.factores.length === 7, 'el cuadro con columnas transcritas y puntaje por ítem se lee completo');
  ok(!ids(bien).includes('regla-factores-vaso-de-leche'), 'los factores de la Ley N° 27470 están: no se observa que falten');
  ok(!ids(bien).includes('regla-suma-del-cuadro'), 'cada ítem suma sus 100 puntos');
  const mal = conCuadro('be-4', fila('Ítem 1: 20 puntos / Ítem 2: 15 puntos'));
  ok(/suman 105 en el ítem 2/.test(mal.hallazgos.find((h) => h.id === 'regla-suma-del-cuadro')?.titulo ?? ''), 'si un ítem no suma 100, se dice cuál');
  const falta = conCuadro('be-4', 'A. OFERTA ECONÓMICA 40 puntos B. CONDICIONES DE PROCESAMIENTO 30 puntos C. PORCENTAJES DE COMPONENTES NACIONALES 10 puntos D. PREFERENCIA DE LOS CONSUMIDORES BENEFICIARIOS 20 puntos PUNTAJE TOTAL 100 puntos');
  ok(ids(falta).includes('regla-factores-vaso-de-leche'), 'si un factor obligatorio falta de verdad, se observa');

  // La Sección General transcrita: columnas alternadas, pie en medio y un título que se saltó.
  const regla = 'La presentación de consultas y observaciones se realiza en un plazo no menor a tres días hábiles contabilizados desde el día siguiente de la convocatoria.';
  const propia: BasesEstandar = {
    id: 'x',
    titulo: 'x',
    archivo: 'x',
    fijos: [
      'Las disposiciones de la sección general son comunes a todos los procedimientos de selección del mismo tipo.',
      'ETAPAS DEL PROCEDIMIENTO PARA EL SUMINISTRO DE INSUMOS',
      'Evaluación de ofertas técnicas y económicas',
      regla,
      'El contrato de consorcio debe contener la información indicada en el numeral 2.3.3 del Capítulo II de la Sección General de las presentes bases.',
    ].map((t, p) => ({ t, a: 'CAPÍTULO II', p, s: 'general' as const })),
  };
  const escaneo = (plazo: string) =>
    prepararBases(
      `Las disposiciones de la sección general son comunes a todos los procedimientos de selección del mismo tipo. d) Evaluación de | 1. La presentación de ofertas se realiza a través | Artículos 68 y 70 ofertas técnicas y | del SEACE de la Pladicop desde las 00:01 | del Reglamento económicas | hasta las 23:59 horas. La presentación de consultas y observaciones se realiza en un plazo no menor a ${plazo} hábiles contabilizados desde el día siguiente de la convocatoria. El contrato de consorcio debe contener la información indicada en el | Literal b) del numeral 88.1 del artículo 88 y el artículo 89 del Reglamento. LICITACIÓN PÚBLICA ABREVIADA PARA BIENES 11 numeral 2.3.3 del Capítulo II de la Sección General de las presentes bases.`,
    );
  const fuera = (b: ReturnType<typeof prepararBases>, escaneada: boolean) => perdonarLaTranscripcion(b, cotejarBases(b, propia), () => escaneada).filter((r) => r.estado !== 'esta');
  ok(fuera(escaneo('tres días'), true).length === 0, 'hoja escaneada con todo su texto: nada modificado ni omitido', fuera(escaneo('tres días'), true).map((r) => r.fijo.t));
  const cambiado = fuera(escaneo('un día'), true);
  ok(cambiado.length === 1 && cambiado[0].fijo.t === regla, 'un plazo cambiado en una hoja escaneada sí se observa');
  ok(fuera(escaneo('tres días'), false).length > 0, 'con capa de texto propia, el cotejo sigue igual de estricto');

  // La prueba de aceptabilidad la manda el Anexo N° 18.
  const h = (x: Partial<HallazgoBases>): HallazgoBases => ({ id: 'h', tipo: 'exigencia_no_prevista', severidad: 'alto', titulo: '', seccion: 'Específica', capitulo: 'CAPÍTULO III — REQUERIMIENTO', numeral: '3.3', enLasBases: '', analisis: '', norma: '', paraElProveedor: { tipo: 'observacion', solicitud: '' }, paraLaEntidad: '', origen: 'revision', avisos: [], ...x }) as HallazgoBases;
  const prueba = h({ titulo: 'Exigencia desproporcionada de prueba de aceptabilidad previa a la presentación de ofertas' });
  const contradice = h({ tipo: 'inconsistencia', titulo: 'Contradicción en la fecha de la prueba de aceptabilidad previa' });
  ok(sinLoQueMandaElEstandar([prueba, contradice], 'be-4').length === 1, 'la prueba de aceptabilidad previa no se observa; una contradicción en ella, sí');
  ok(sinLoQueMandaElEstandar([prueba], 'be-1').length === 1, 'fuera del Vaso de Leche, la regla no se aplica');

  // Las tres versiones del plazo, en una sola observación.
  const contrato = 'el plazo será de cinco (05) días calendario contados del día siguiente de suscrito el contrato';
  const orden = 'en un plazo máximo de CINCO (05) días hábiles luego de recibida la orden de compra respectiva';
  const plazos = juntarContradicciones([
    h({ id: 'a', tipo: 'inconsistencia', enLasBases: `Respecto de la primera remesa ${contrato}, para las siguientes se establecerá un cronograma.` }),
    h({ id: 'b', tipo: 'inconsistencia', severidad: 'critico', enLasBases: `Los bienes se entregarán en los almacenes ${orden}.` }),
    h({ id: 'c', tipo: 'inconsistencia', enLasBases: `${contrato}... ${orden}` }),
    h({ id: 'd', tipo: 'inconsistencia', enLasBases: 'Se requiere una garantía comercial de dos (2) meses por defectos de fabricación' }),
  ]);
  ok(plazos.map((x) => x.id).join() === 'c,d' && plazos[0].severidad === 'critico', 'tres observaciones del mismo plazo quedan en una, con la severidad mayor', plazos.map((x) => x.id));
  const cita = 'Los bienes se entregan en [INDICAR DIRECCIÓN EXACTA DEL LUGAR DE ENTREGA]';
  const tema = /corchete|consignar|sin\s+llenar|campo|\[(?:indicar|incluir|detallar|precisar|especificar|señalar)/i;
  ok(sinLoQueCubrenLosControles([h({ titulo: 'Nota de instrucción sin adaptar', enLasBases: cita })], [{ tramo: [25, 200], tema }], cita).length === 0, 'el corchete sin llenar no se repite con otro nombre');

  // Las cifras de una tabla no son numerales.
  const tabla = '3.1 FINALIDAD PÚBLICA Atender a los beneficiarios. 3.3 CONDICIONES DE CONTRATACIÓN a) Lugar. 2. CUADRO COMPARATIVO DE LA DISTRIBUCIÓN Hierro - mg | Min. 10.00 Yodo | Mín. 62.5 Energía Total | Fosfato Tricálcico | 5.02% | 2.12 Mix Vitamínico | Proteína Mín. 6.0 Se obtendrá por diferencia. CLÁUSULA ANTICORRUPCIÓN A la suscripción del contrato. El rotulado dirá Producto Peruano.';
  ok(numeralAntes(tabla, tabla.length) === '3.3', 'una cifra de la tabla nutricional no sale como numeral', numeralAntes(tabla, tabla.length));
  const u = ubicarEnCapitulo({ hallazgo: h({ numeral: '', enLasBases: 'El rotulado dirá Producto Peruano.' }), capitulo: tabla, desde: 0 });
  ok(u.numeral === '3.3', '«CLÁUSULA ANTICORRUPCIÓN» en el requerimiento no es una cláusula de la proforma', u.numeral);
}

/** El Capítulo II no se revisó y la proforma pasó por Capítulo IV: sus títulos venían en negrita (14/12/2026). */
async function negritasDeLaTranscripcion() {
  console.log('\n— Títulos en negrita de la transcripción —');
  const relleno = 'Texto del capítulo que sigue con sus reglas. '.repeat(15);
  const texto = `CAPÍTULO I GENERALIDADES ${relleno} **CAPÍTULO II** **DEL PROCEDIMIENTO DE SELECCIÓN** ${relleno} CAPÍTULO III REQUERIMIENTO ${relleno} ## CAPÍTULO IV EVALUACIÓN ${relleno} **CAPÍTULO V** **PROFORMA DEL CONTRATO** ${relleno} [CONSIGNAR EL NOMBRE DE LA ENTIDAD CONTRATANTE]`;
  const b = prepararBases(texto);
  const delEstandar = await capitulosDe('be-4');
  const caps = partirEnCapitulos(b, [], delEstandar);
  ok(caps.map((c) => c.numero).join() === '1,2,3,4,5', 'se encuentran los cinco capítulos', caps.map((c) => c.rotulo));
  ok(aplicarReglasFijas({ texto: b.texto, capitulos: caps, estandarId: 'be-4' }).hallazgos.every((h) => !/CAPÍTULO IV/.test(h.titulo)), 'los corchetes de la proforma no se le atribuyen al Capítulo IV');
  ok(capitulosSinEncontrar(delEstandar, caps).length === 0 && /CAPÍTULO II \(/.test(capitulosSinEncontrar(delEstandar, caps.filter((c) => c.numero !== 2)).join()), 'si falta un capítulo, se dice cuál no se revisó');
  ok(sinMarcado('**A. OFERTA** | 40 puntos <br><br>Po = <math>Mb x Pmax</math> / Mo') === 'A. OFERTA | 40 puntos   Po = Mb x Pmax / Mo' && sinMarcado('Mayor a 5 * 2 < 11 y > 3') === 'Mayor a 5 * 2 < 11 y > 3', 'se quitan las marcas de formato y no las cifras', sinMarcado('**A. OFERTA** | 40 puntos <br><br>Po = <math>Mb x Pmax</math> / Mo'));
}

/**
 * Los repetidos entre la revisión y los 60 controles (`bases/repetidos.ts`),
 * sin el modelo: qué parejas se preguntan y cómo se juntan.
 */
function repetidos() {
  console.log('\n— Repetidos (bases de obras, 07/12/2026) —');
  const h = (x: Partial<HallazgoBases> & Pick<HallazgoBases, 'id' | 'titulo'>): HallazgoBases => ({
    tipo: 'inconsistencia',
    severidad: 'alto',
    seccion: 'Específica',
    capitulo: 'CAPÍTULO III — REQUERIMIENTO',
    numeral: '3.3.6',
    pagina: '33',
    enLasBases: '',
    analisis: '',
    norma: '',
    paraElProveedor: { tipo: 'observacion', solicitud: '' },
    paraLaEntidad: '',
    origen: 'revision',
    avisos: [],
    ...x,
  });
  const lista = [
    h({ id: 'cap-iii-1', titulo: 'Contradicción entre la modalidad de pago a suma alzada y el sistema de precios unitarios', enLasBases: 'El sistema de contratación es a suma alzada', enElEstandar: 'SISTEMA DE CONTRATACIÓN' }),
    h({ id: 'tema-4-3-1-1', control: '4.3.1', titulo: 'Contradicción en la modalidad de pago', enLasBases: 'el pago se efectuará por precios unitarios', fuentes: [{ tipo: 'pronunciamiento', numero: 'Pronunciamiento N° 1-2026/OECE', criterio: 'x', documentId: 'd1' }] as HallazgoBases['fuentes'] }),
    h({ id: 'cap-iii-2', titulo: 'Plazo de ejecución sin unidad', numeral: '3.3', pagina: '30', enLasBases: 'plazo de 120' }),
    h({ id: 'control-1', titulo: 'Quedan 22 notas', origen: 'control', numeral: '3.3.6', pagina: '33' }),
  ];
  const parejas = parejasPorPreguntar(lista);
  ok(parejas.some(([a, b]) => a === 0 && b === 1), 'se pregunta por las dos «contradicciones en la modalidad de pago» (misma página y numeral)');
  ok(!parejas.some(([a, b]) => a === 3 || b === 3), 'los controles propios no entran');
  ok(!parejas.some(([a, b]) => (a === 2 || b === 2)), 'otra página y otro numeral: no se pregunta');
  const juntos = juntarParejas(lista, [[0, 1]]);
  const quedo = juntos.find((x) => /modalidad de pago/.test(x.titulo))!;
  ok(juntos.length === 3, `quedan 3 de 4 (${juntos.length})`);
  ok(quedo.control === '4.3.1' && quedo.fuentes?.length === 1 && !!quedo.enElEstandar, 'el que queda conserva el control, el precedente y el texto del estándar');
}

/**
 * Las horas de capacitación contra la bases estándar (respuesta 6b de
 * César, 10/12/2026), con el texto real de cada estándar.
 */
async function capacitacion() {
  console.log('\n— Horas de capacitación (respuesta 6b, 10/12/2026) —');
  const estandarDe = async (id: string, numero: number) => (await capitulosDe(id))[numero - 1].texto;
  const cap = (numero: number, titulo: string, estandar: string, bases: string): CapituloDeLasBases => ({
    numero,
    rotulo: `CAPÍTULO ${['', 'I', 'II', 'III', 'IV'][numero]}`,
    titulo,
    estandar,
    bases,
    desde: 0,
  });
  const ids = (c: CapituloDeLasBases, id: string) => horasDeCapacitacion([c], id).map((h) => `${h.id.replace(/-\d+$/, '')}:${h.severidad}`);

  const s3 = await estandarDe('be-9', 3);
  ok(JSON.stringify(topesDeHoras(s3).map((t) => [t.claveDelApartado, t.maximo])) === '[["DEL PERSONAL CLAVE",120]]', 'servicios, Cap. III: tope de 120 horas leído del estándar');
  const servicios = (horas: string) =>
    cap(3, 'REQUERIMIENTO', s3, `3.2 REQUISITOS DE CALIFICACIÓN\nC.2.2 CAPACITACIÓN DEL PERSONAL CLAVE\nRequisitos:\n${horas} en gestión de residuos sólidos del personal clave requerido como Supervisor.\nAcreditación:\nSe acredita con copia simple de certificados.\nC.3. EQUIPAMIENTO ESTRATÉGICO\nRequisitos:\nUn camión de 300 horas de uso.`);
  ok(ids(servicios('Ciento cincuenta (150) horas'), 'be-9').join() === 'regla-capacitacion-tope-3:critico', 'servicios: 150 horas en la calificación → crítico');
  ok(ids(servicios('120 horas'), 'be-9').length === 0, 'servicios: 120 horas, justo el tope → nada');
  ok(ids(servicios('80 horas'), 'be-9').length === 0, 'servicios: 80 horas → nada (y las 300 horas del equipamiento no cuentan)');

  const c4 = await estandarDe('be-10', 4);
  ok(topesDeHoras(c4).some((t) => t.maximo === 360 && /PERSONAL CLAVE/.test(t.apartado)), 'consultoría, Cap. IV: tope de 360 horas del factor');
  const consultoria = (alto: number) =>
    cap(4, 'EVALUACIÓN DE OFERTAS', c4, `C.3\nCAPACITACIÓN DEL PERSONAL CLAVE\nEvaluación:\nSe evalúa en función del tiempo de capacitación del Jefe de proyecto.\n20 puntos\nMás de ${alto} horas:\n10 puntos\nMás de 100 hasta ${alto} horas\n5 puntos\nD.\nSOSTENIBILIDAD SOCIAL\nSe evalúa.`);
  ok(ids(consultoria(400), 'be-10').join() === 'regla-capacitacion-tope-4:alto', 'consultoría: tramo de más de 400 horas → alto');
  ok(ids(consultoria(360), 'be-10').length === 0, 'consultoría: tramo de más de 360 horas → nada');

  const e4 = await estandarDe('be-16', 4);
  ok(topesDeHoras(e4).some((t) => t.minimo === 80), 'expertos, Cap. IV: mínimo de 80 horas por capacitación');
  const expertos = (n: string) =>
    cap(4, 'EVALUACIÓN DE OFERTAS', e4, `F. CAPACITACIONES DEL POSTOR\nEvaluación:\nSe evalúa las capacitaciones.\nAdvertencia\nLas capacitaciones deben contar, como mínimo, con ${n} horas debidamente acreditadas.\n10 puntos`);
  ok(ids(expertos('sesenta (60)'), 'be-16').join() === 'regla-capacitacion-minimo-4:alto', 'expertos: mínimo rebajado a 60 horas → alto');
  ok(ids(expertos('ochenta (80)'), 'be-16').length === 0, 'expertos: 80 horas como el estándar → nada');

  const o3 = await estandarDe('be-6', 3);
  const obras = cap(3, 'REQUERIMIENTO', o3, `3.2 REQUISITOS DE CALIFICACIÓN\nB.2 CAPACITACIÓN DEL PERSONAL CLAVE\n100 horas en seguridad de obra del residente.\nB.3 EXPERIENCIA DEL PERSONAL CLAVE\nResidente: 2 años.`);
  ok(ids(obras, 'be-6').join() === 'regla-capacitacion-no-prevista:critico', 'obras: capacitación del personal clave como requisito de calificación → no prevista, crítico');
  const obrasTdr = cap(3, 'REQUERIMIENTO', o3, `3.1 TÉRMINOS DE REFERENCIA\nEl residente acreditará capacitación en seguridad.\n3.2 REQUISITOS DE CALIFICACIÓN\nB.3 EXPERIENCIA DEL PERSONAL CLAVE\nResidente: 2 años.`);
  ok(ids(obrasTdr, 'be-6').length === 0, 'obras: la capacitación mencionada en el requerimiento, sin título en la calificación → nada');
}

/** Respuesta 5 de César (10/12/2026): la estrategia, la evidencia de mercado y el pliego no se suben. */
function documentosAjenos() {
  console.log('\n— Documentos que no vienen con las bases (respuesta 5, 10/12/2026) —');
  const r = sinDocumentosAjenos([
    { id: 'a', estado: 'no_verificable', motivo: '', falta: 'la estrategia de contratación', clausulas: 1 },
    { id: 'b', estado: 'no_verificable', motivo: '', falta: 'la estrategia de contratación; la estructura de costos, en consultoría de obras', clausulas: 1 },
    { id: 'c', estado: 'no_verificable', motivo: '', falta: 'el expediente técnico aprobado', clausulas: 1 },
    { id: 'd', estado: 'no_verificable', motivo: '', falta: 'la indagación de mercado; el pliego de absolución de consultas', clausulas: 1 },
    { id: 'e', estado: 'conforme', motivo: 'ok', clausulas: 1 },
  ]);
  ok(r[0].estado === 'no_corresponde' && /estrategia/.test(r[0].motivo) && !r[0].falta, 'solo la estrategia → No aplica, y dice con qué se comprueba');
  ok(r[1].estado === 'no_verificable' && r[1].falta === 'la estructura de costos, en consultoría de obras', 'estrategia y estructura de costos → sigue No verificable, solo por la estructura');
  ok(r[2].estado === 'no_verificable', 'el expediente técnico sigue siendo No verificable');
  ok(r[3].estado === 'no_corresponde', 'indagación de mercado y pliego de absolución → No aplica');
  ok(r[4].estado === 'conforme', 'lo demás no cambia');
}

void (async () => {
  casos();
  documentosAjenos();
  await capacitacion();
  await negritasDeLaTranscripcion();
  repetidos();
  basesEscaneadas();
  await reales();
  console.log(fallas ? `\n${fallas} fallas` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})();
