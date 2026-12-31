/**
 * La guía maestra de evaluación de ofertas de César dentro de cada etapa.
 *
 * Llegó el 30/12/2026 y reemplaza a su documento 22: los mismos 55 requisitos
 * y factores, con más supuestos y resoluciones de 2026, y el Anexo N° 6 en la
 * evaluación económica. Las cinco fichas finales (rechazo, negociación y
 * bonificaciones) se cotejaron con el código, que ya decide así, y no van a
 * la consulta. `fichas-de-ofertas.generado.ts` trae las 56 (unos 13 000
 * caracteres cada una). Aquí se decide cuáles le tocan a un procedimiento:
 * solo los de los requisitos que sus Bases piden. Hasta el 11/12/2026 el
 * evaluador no tenía criterio alguno para los requisitos sanitarios, las
 * muestras, los catálogos ni los factores del Vaso de Leche: el modelo los
 * resolvía con su conocimiento general.
 *
 * El emparejamiento es por patrones y no por parecido de palabras: las
 * Bases escriben «Experiencia mínima de 24 meses como Residente» por
 * «experiencia del personal clave», y «Monto facturado acumulado» por
 * «experiencia del postor». Los nombres reales están en
 * `scripts/pruebas/fichas-de-ofertas.ts`.
 *
 * Lo que César respondió a una pregunta directa manda sobre la guía:
 * `CORRECCIONES` y `LO_POSTERIOR`.
 */
import type { Etapa } from './etapas';
import { criterioEnTexto, CRITERIOS, criteriosDe, REGLA_DE_POSICIONES } from '@/lib/normativa/criterios-resueltos';
import type { ExigenciaBases } from './motor';

const plano = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

type Regla = { id: string; si: RegExp; no?: RegExp };

const DIGEMID = /digemid|medicament|farmaceut|dispositivos? medicos?|buenas practicas de (?:manufactura|almacenamiento|distribucion)|\bbp[ma]\b|\bbpdt\b|protocolo de analisis|certificado de analisis/;
const PERSONAS = /personal|profesional|jefe|especialista|residente|supervisor|coordinador|responsable|agente|tecnico|operador|cargo/;

/**
 * En admisión un solo renglón puede pedir varias cosas («Registro
 * Sanitario y resolución del Plan HACCP»): valen todas las que coincidan.
 * En calificación y evaluación cada renglón es un requisito: la primera.
 */
const REGLAS: Record<Etapa, Regla[]> = {
  admision: [
    { id: 'dj_datos_postor', si: /datos (?:generales )?del postor|declaracion jurada datos/ },
    { id: 'pacto_integridad', si: /pacto (?:de )?integridad/ },
    { id: 'representacion', si: /representacion de quien|acredit\w+ (?:de )?la representacion|documento representacion|vigencia de poder/ },
    { id: 'promesa_consorcio', si: /promesa (?:formal )?(?:de )?consorcio/ },
    { id: 'desafectacion_impedimento', si: /desafectacion/ },
    { id: 'registro_sanitario', si: /registros? sanitarios?/, no: DIGEMID },
    { id: 'haccp', si: /haccp|analisis de peligros/ },
    { id: 'certificado_planta', si: /tecnico productivo|451 2006/ },
    { id: 'saneamiento_ambiental', si: /saneamiento ambiental|desinsectacion|desratizacion|fumigacion/ },
    { id: 'leche_cruda', si: /leche cruda|centros? de acopio|brucel|\bhato\b/ },
    { id: 'medicamentos_dispositivos', si: DIGEMID },
    { id: 'muestras', si: /\bmuestras?\b/ },
    { id: 'acreditacion_tecnica_bien', si: /folleto|catalogo|brochure|instructivo|fichas? tecnicas?|manual(?:es)? de|acreditacion tecnica|marca y modelo|caracteristicas tecnicas/ },
    { id: 'exoneracion_igv', si: /exoneracion (?:del )?igv|27037|amazonia/ },
    { id: 'anexo_6_bienes', si: /precio (?:de la )?oferta|oferta economica|detalle de precios|anexo n 0?6\b/ },
  ],
  calificacion: [
    // La guía no trae ficha de las condiciones del consorcio: siguen los criterios de agosto.
    { id: '', si: /consorci/, no: /experiencia del postor|capacidad legal|habilitacion/ },
    { id: 'capacitacion_personal_clave', si: /capacitacion/ },
    { id: 'formacion_academica', si: /formacion|titulo profesional|grado academico|colegiatura/ },
    { id: 'experiencia_postor', si: /experiencia (?:\w+ ){0,3}postor|monto facturado|facturacion/ },
    { id: 'experiencia_personal_clave', si: /experiencia/ },
    { id: 'infraestructura', si: /infraestructura|\blocal(?:es)?\b|almacen/ },
    { id: 'equipamiento', si: /equipamiento|maquinaria|equipos? |excavadora|volquete/ },
    { id: 'habilitacion', si: /habilitacion|capacidad legal|autorizacion|licencia|registro|inscripcion/ },
  ],
  evaluacion: [
    { id: 'anexo_6_economica', si: /precio (?:de la )?oferta|oferta economica|anexo n 0?6\b/ },
    { id: 'mejoras', si: /mejoras?/ },
    { id: 'costo_liquidacion', si: /costo de liquidacion/ },
    { id: 'capacitacion_personal_clave_factor', si: /capacitacion(?:es)? (?:\w+ ){0,2}personal clave/ },
    { id: 'capacitaciones_postor', si: /capacitacion(?:es)? (?:adicional(?:es)? )?del postor/ },
    { id: 'capacitacion_entidad', si: /capacitacion/ },
    { id: 'certificaciones_postor', si: /certificaciones? (?:adicional(?:es)? )?del postor/ },
    { id: 'calificaciones_postor', si: /calificacion(?:es)? (?:adicional(?:es)? )?del postor/ },
    { id: 'calificaciones_adicionales_personal', si: /calificacion(?:es)? .*personal|formacion .*personal/ },
    { id: 'experiencia_adicional_personal', si: /experiencia .*(?:personal|profesional)/ },
    { id: 'experiencia_adicional_postor', si: /experiencia/ },
    { id: 'plazo_entrega', si: /plazo (?:de )?entrega/ },
    { id: 'plazo_prestacion', si: /plazo (?:de |del )?(?:la )?(?:prestacion|ejecucion|servicio)/ },
    { id: 'sostenibilidad_social', si: /sostenibilidad social/ },
    { id: 'sostenibilidad_ambiental', si: /sostenibilidad ambiental/ },
    { id: 'integridad', si: /integridad/ },
    { id: 'garantia_comercial', si: /garantia comercial/ },
    { id: 'servicios_repuestos', si: /repuestos/ },
    { id: 'valores_nutricionales', si: /nutricional/ },
    { id: 'condiciones_procesamiento', si: /condiciones de procesamiento/ },
    { id: 'componentes_nacionales', si: /componentes? (?:nacional|de origen)|insumos? nacional|porcentajes? de componentes/ },
    { id: 'preferencia_consumidores', si: /preferencia/ },
    { id: 'gestion_riesgos', si: /gestion (?:de )?riesgos/ },
    { id: 'planificacion_detallada', si: /planificacion/ },
    { id: 'tecnologia_innovacion', si: /tecnologia|innovador/ },
    { id: 'sistema_gestion_calidad', si: /gestion (?:de )?(?:la )?calidad/ },
    { id: 'propuesta_arquitectonica', si: /arquitectonic/ },
    { id: 'metodologia', si: /metodologia/ },
    { id: 'seguridad_salud', si: /seguridad y salud/ },
    { id: 'monitoreo_control', si: /monitoreo/ },
    { id: 'bim_bep', si: /\bbim\b|\bbep\b/ },
    { id: 'gestion_procura', si: /procura/ },
    { id: 'casos_practicos', si: /casos? practicos?/ },
    { id: 'entrevista', si: /entrevista/ },
  ],
};

/** Los que en los criterios de agosto (`criterios.generado.ts`) tienen otro id. */
export const ID_EN_AGOSTO: Record<string, string> = { anexo_6_bienes: 'oferta_economica', anexo_6_economica: 'oferta_economica', exoneracion_igv: 'bonificacion_amazonia' };

/** Las fichas que tocan a un requisito. */
export function capitulosDe(etapa: Etapa, e: Pick<ExigenciaBases, 'id' | 'requisito'> & Partial<ExigenciaBases>): string[] {
  const nombre = plano(`${e.id} · ${e.requisito}`);
  const buscar = (texto: string) => {
    const coinciden = REGLAS[etapa].filter((r) => r.si.test(texto) && !r.no?.test(texto));
    return etapa === 'admision' ? coinciden : coinciden.slice(0, 1);
  };
  let reglas = buscar(nombre);
  // En admisión, «Documentación técnica del producto» solo dice qué es en
  // lo que se acredita con ella.
  if (reglas.length === 0 && etapa === 'admision' && !/declaracion jurada/.test(nombre)) reglas = buscar(plano(`${nombre} ${e.documento ?? ''}`));
  // El registro sanitario de un medicamento es del DIGEMID aunque el
  // renglón no lo diga: lo dice el numeral de las Bases.
  if (etapa === 'admision' && reglas.some((r) => r.id === 'registro_sanitario') && DIGEMID.test(plano(`${e.documento ?? ''} ${e.reglaBases ?? ''}`))) {
    reglas = [...reglas.filter((r) => r.id !== 'registro_sanitario'), ...REGLAS.admision.filter((r) => r.id === 'medicamentos_dispositivos')];
  }
  // «Experiencia de tres Especialistas»: solo es del postor si lo dice.
  if (etapa === 'evaluacion' && reglas[0]?.id === 'experiencia_adicional_postor' && PERSONAS.test(nombre) && !/postor/.test(nombre)) return ['experiencia_adicional_personal'];
  return [...new Set(reglas.map((r) => r.id))].filter(Boolean);
}

/**
 * Frases de la guía que chocan con lo que César respondió a una pregunta
 * directa. La guía pone la copia ilegible de una conformidad o certificado como
 * subsanable; el Tribunal tiene dos posiciones y César pidió mostrarlas las dos
 * (30/12/2026): el punto sale de esos renglones y entra con `SIEMPRE`. El ISO
 * 37001 ya lo unificó la Sala Plena.
 */
export const CORRECCIONES: Array<{ id: string; dice: string; ahora: string }> = [
  { id: 'experiencia_postor', dice: 'Error de escritura en el anexo, copia ilegible o dato incompleto', ahora: 'Error de escritura en el anexo o dato incompleto' },
  { id: 'capacitacion_personal_clave', dice: 'Certificado presentado con copia ilegible, error de transcripción', ahora: 'Certificado presentado con error de transcripción' },
  { id: 'equipamiento', dice: 'con error formal, copia ilegible o anexo faltante', ahora: 'con error formal o anexo faltante' },
  { id: 'infraestructura', dice: 'Documento ilegible, página faltante', ahora: 'Página faltante' },
  { id: 'formacion_academica', dice: 'QR inoperativo o diploma ilegible', ahora: 'QR inoperativo' },
  { id: 'capacitacion_personal_clave_factor', dice: 'Copia ilegible, error de digitación', ahora: 'Error de digitación' },
  { id: 'integridad', dice: 'sobre la cual existen decisiones discrepantes', ahora: 'que el Acuerdo de Sala Plena N° 005-2026/TCP ya unificó' },
];

const textoVigente = (id: string, texto: string) => CORRECCIONES.filter((c) => c.id === id).reduce((t, c) => t.replace(c.dice, () => c.ahora), texto);

/** Lo que rige por encima de las matrices, según la etapa. */
const LO_POSTERIOR: Record<Etapa, string> = {
  admision:
    'César, 30/12/2026: si la estructura de costos o el desagregado del precio no cuadra, hay dos posiciones del Tribunal (están abajo): expón las dos, no prefieras ninguna y deja el requisito en "revision_humana". El Anexo N° 6 con el precio solo en números, si es uno y claro, es "cumple": no hay nada que subsanar (Resolución N° 3920-2026-TCP-S2).',
  calificacion:
    'César, 30/12/2026, manda sobre las matrices: si de una copia ilegible depende que se cumpla lo exigido, hay dos posiciones del Tribunal (están abajo): expón las dos y deja el requisito en "revision_humana". El compromiso de alquiler sin la firma de quien alquila no acredita la disponibilidad ni se subsana: "no_cumple". Lo mismo si falta la firma de un copropietario; que falte la del postor que toma el bien no lo invalida, si las Bases no la piden (Resolución N° 5119-2026-TCP-S1).',
  evaluacion:
    'César, 29/12/2026: el sustento de un factor que está sin terminar («espacio reservado», «captura pendiente») o que es simulado no acredita nada: 0 puntos definitivos, no provisionales, diciendo la frase y la página. César, 30/12/2026, manda sobre las matrices: si de una copia ilegible depende el puntaje, hay dos posiciones del Tribunal (están abajo): expón las dos, pon los puntos que se alcanzan sin ese documento y deja el factor en "revision_humana". César, 11/12/2026: el documento que acredita un factor y que el postor no adjuntó no se subsana, aunque lo haya declarado y ya existiera: 0 puntos por él. Solo se subsana un defecto formal de un documento que ya obra en la oferta (art. 78 del Reglamento). César, 14/12/2026: si las Bases piden constancia de siembra para el factor de componentes nacionales, vale la de la Gerencia o Dirección Regional de Agricultura de un gobierno regional; cada insumo nacional declarado que se siembra necesita la suya y solo cuenta la proporción del insumo acreditado; el que no se siembra (fosfato, vitaminas, minerales) se acredita con la declaración jurada, que se presume veraz salvo prueba en contrario. César, 30/12/2026: todo 0 y todo puntaje menor al máximo dicen su motivo concreto: qué documento se revisó y en qué página, qué piden las Bases y en qué no coinciden. «NO» o «difiere de lo solicitado» no motivan y anulan la evaluación (Resoluciones N° 5423-2026-TCP-S2, N° 3889-2026-TCP-S3, N° 3099-2026-TCP-S5, N° 68-2026-TCP-S6 y N° 7189-2025-TCP-S4). Tampoco se exige lo que las Bases no piden.',
};

/** Qué criterios de `criterios-resueltos.ts` tocan a cada etapa. */
const CRITERIOS_DE_LA_ETAPA: Record<Etapa, string[]> = {
  admision: ['hito_del_plazo', 'estructura_de_costos', 'letras_y_precios_unitarios'],
  calificacion: ['licencia_infraestructura', 'monto_contratado', 'declaracion_de_reorganizacion'],
  evaluacion: ['monto_contratado', 'iso_37001', 'hito_del_plazo', 'estructura_de_costos', 'letras_y_precios_unitarios'],
};

/** Los que no dependen del requisito: cualquier documento puede venir ilegible. */
const SIEMPRE = CRITERIOS.filter((c) => c.id === 'copia_ilegible');

/** Los estados de la guía en los cuatro resultados de la ficha. */
const ESTADOS: Record<Etapa, string> = {
  admision: `  Admitido, Cumple → "cumple" · Subsanable → "subsanable" · No admitido → "no_cumple"
  No aplica → "cumple", diciendo en el hallazgo que no es exigible y por qué`,
  calificacion: `  Cumple → "cumple" · Pendiente de subsanación → "subsanable" · No cumple, corresponde descalificar → "no_cumple"
  No aplica en calificación → "cumple", diciendo en el hallazgo en qué etapa se acredita y por qué`,
  evaluacion: `  Puntaje otorgado o parcial → "cumple" con sus puntos · 0 puntos → "no_cumple" con puntaje 0 · Subsanable → "subsanable" con los puntos ya acreditados`,
};

/** El bloque de matrices para la consulta de una etapa. Vacío si nada coincide. */
export function matricesParaEtapa(etapa: Etapa, exigencias: ExigenciaBases[]): string {
  const ids = [...new Set(exigencias.flatMap((e) => capitulosDe(etapa, e)))];
  // Los puntos en que las salas se contradicen y que César ya revisó (doc
  // 30, 22/12/2026): mandan sobre la matriz si dicen otra cosa.
  const deCesar = [...SIEMPRE, ...criteriosDe(exigencias.map((e) => `${e.requisito} ${e.reglaBases ?? ''} ${e.documento ?? ''}`).join('\n'), CRITERIOS_DE_LA_ETAPA[etapa])];
  if (ids.length === 0) return '';
  // Import diferido: son 700 KB que no hacen falta al solo leer las Bases.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { FICHAS_DE_OFERTAS } = require('./fichas-de-ofertas.generado') as typeof import('./fichas-de-ofertas.generado');
  const bloques = FICHAS_DE_OFERTAS.filter((m) => m.etapa === etapa && ids.includes(m.id)).map((m) => `### ${m.titulo}\n\n${textoVigente(m.id, m.texto)}`);
  return `═══════════════════════════════════════════════════════
MATRICES DE DECISIÓN DE ESTOS REQUISITOS (guía de evaluación de ofertas de César)
═══════════════════════════════════════════════════════
Cada renglón es «supuesto → criterio y resultado». Ubica el supuesto que
corresponde a lo que presentó el postor y aplica su criterio. Si no hay un
supuesto igual, razona con el más cercano y dilo.

· Son criterios para resolver, no requisitos nuevos: lo que se exige son
  las Bases Integradas. No pidas un documento porque la matriz lo nombre.
· Si una matriz difiere de un caso semilla, prevalece la matriz.
· Sus estados van en "resultado" así:
${ESTADOS[etapa]}
  Verificación pendiente, Posible vicio o Revisión de bases, Criterio controvertido → "revision_humana"
· No copies el rótulo «guía» ni «matriz» en la ficha: cita la norma, las Bases o la resolución.${LO_POSTERIOR[etapa] ? `\n· ${LO_POSTERIOR[etapa]}` : ''}
· ${REGLA_DE_POSICIONES}${deCesar.map((c) => `\n· ${criterioEnTexto(c)}${c.unificado ? '' : ` ${c.regla}`}`).join('')}

${bloques.join('\n\n---\n\n')}`;
}
