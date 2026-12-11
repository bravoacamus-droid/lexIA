#!/usr/bin/env tsx
/**
 * Convierte el documento 22 de César («PARA EVALUAR LAS OFERTAS - III») en
 * datos: un capítulo por requisito o factor, con su matriz de supuestos.
 *
 * POR QUÉ ASÍ
 *
 * El 22 son 5 000 líneas: no cabe en cada consulta ni haría bien, porque
 * el modelo mezclaría la regla del registro sanitario con la de la
 * garantía comercial. Como los criterios de agosto
 * (`generar-criterios-evaluacion.ts`), se trocea POR REQUISITO y a cada
 * procedimiento solo le llegan los capítulos de lo que sus Bases piden
 * (`src/lib/evaluacion/matrices-doc22.ts`).
 *
 * QUÉ SE QUITA
 *
 *   · Los formatos de salida («Ítem → numeral → folio…», «Usa Puntaje
 *     otorgado, 0 puntos…»): A-LexIA tiene su ficha y su acta.
 *   · Las frases que el propio documento marca sin verificar («quedaron
 *     pendientes de cotejo», «sin confirmación en su texto íntegro»): traen
 *     números de resolución que el modelo citaría como si fueran firmes.
 *
 * Lo quitado se imprime entero con `--quitado`, para poder revisarlo.
 *
 * Uso: npx tsx scripts/generar-matrices-doc22.ts [--quitado]
 */
import { writeFile } from 'node:fs/promises';
import mammoth from 'mammoth';

const ORIGEN = 'docs/22. PARA EVALUAR LAS OFERTAS - A-LexIA III.docx';
const DESTINO = 'src/lib/evaluacion/matrices-doc22.generado.ts';

type Etapa = 'admision' | 'calificacion' | 'evaluacion';

/**
 * Dónde empieza cada capítulo: la primera línea de su bloque, escrita a
 * mano. Detectarlos por la forma confunde «1. Determina…» de un capítulo
 * con las listas internas. `id` es el de `criterios.generado.ts` cuando el
 * requisito ya existía. Sin `id`: no va al modelo, con el motivo al lado.
 */
const CAPITULOS: Array<{ desde: string; id?: string; etapa?: Etapa; titulo?: string }> = [
  { desde: 'Declaración Jurada de Datos del Postor (Anexo N.º 1)', id: 'dj_datos_postor', etapa: 'admision', titulo: 'Declaración jurada de datos del postor (Anexo N° 1)' },
  { desde: 'Pacto de Integridad (Anexo N.º 2)', id: 'pacto_integridad', etapa: 'admision', titulo: 'Pacto de integridad (Anexo N° 2)' },
  { desde: 'Documento de Acreditación de Representación', id: 'representacion', etapa: 'admision', titulo: 'Acreditación de la representación' },
  { desde: 'Promesa Formal de Consorcio (Anexo N.º 4)', id: 'promesa_consorcio', etapa: 'admision', titulo: 'Promesa de consorcio (Anexo N° 4)' },
  { desde: 'Declaración Jurada de Desafectación del Impedimento (Anexo N.º 5)', id: 'desafectacion_impedimento', etapa: 'admision', titulo: 'Desafectación del impedimento (Anexo N° 5)' },
  { desde: 'Acreditación Técnica Excepcional de las Especificaciones Técnicas', id: 'acreditacion_tecnica_bien', etapa: 'admision', titulo: 'Acreditación técnica excepcional del bien (catálogos, folletos, autorizaciones)' },
  { desde: 'Acreditación Técnica Excepcional de las Especificaciones Técnicas', id: 'muestras', etapa: 'admision', titulo: 'Muestras físicas del bien' },
  { desde: 'Requisitos Sanitarios y Habilitaciones Obligatorias Según Tipo de Bien', id: 'registro_sanitario', etapa: 'admision', titulo: 'Registro Sanitario vigente del producto (DIGESA)' },
  { desde: 'Requisitos Sanitarios y Habilitaciones Obligatorias Según Tipo de Bien', id: 'haccp', etapa: 'admision', titulo: 'Validación Técnica Oficial del Plan HACCP (DIGESA)' },
  { desde: 'Requisitos Sanitarios y Habilitaciones Obligatorias Según Tipo de Bien', id: 'certificado_planta', etapa: 'admision', titulo: 'Certificado Técnico Productivo de Planta' },
  { desde: 'Requisitos Sanitarios y Habilitaciones Obligatorias Según Tipo de Bien', id: 'saneamiento_ambiental', etapa: 'admision', titulo: 'Certificado de Saneamiento Ambiental' },
  { desde: 'Requisitos Sanitarios y Habilitaciones Obligatorias Según Tipo de Bien', id: 'leche_cruda', etapa: 'admision', titulo: 'Leche cruda de vaca y documentos sanitarios' },
  { desde: 'Requisitos Sanitarios y Habilitaciones Obligatorias Según Tipo de Bien', id: 'medicamentos_dispositivos', etapa: 'admision', titulo: 'Medicamentos, dispositivos médicos y productos sanitarios (DIGEMID)' },
  { desde: 'Oferta Económica y Detalle de Precios (Anexo N.º 6)', id: 'anexo_6_bienes', etapa: 'admision', titulo: 'Anexo N° 6 y detalle de precios en la admisión de bienes' },
  { desde: 'REQUISITO DE CALIFICACIÓN', id: 'habilitacion', etapa: 'calificacion', titulo: 'Capacidad legal (habilitación)' },
  { desde: 'Experiencia del Postor en la Especialidad: Declaración Jurada', id: 'experiencia_postor', etapa: 'calificacion', titulo: 'Experiencia del postor en la especialidad' },
  { desde: 'Personal Clave: Formación Académica', id: 'formacion_academica', etapa: 'calificacion', titulo: 'Formación académica del personal clave' },
  { desde: 'Experiencia del Personal Clave: Certificados', id: 'experiencia_personal_clave', etapa: 'calificacion', titulo: 'Experiencia del personal clave' },
  { desde: 'Capacitación del Personal Clave', id: 'capacitacion_personal_clave', etapa: 'calificacion', titulo: 'Capacitación del personal clave' },
  { desde: 'Equipamiento Estratégico: Documentos', id: 'equipamiento', etapa: 'calificacion', titulo: 'Equipamiento estratégico' },
  { desde: 'Infraestructura Estratégica: Documentos', id: 'infraestructura', etapa: 'calificacion', titulo: 'Infraestructura estratégica' },
  { desde: 'FATORES DE EVALUACIÓN TÉCNICA', id: 'plazo_entrega', etapa: 'evaluacion', titulo: 'Plazo de entrega' },
  { desde: 'PLAZO DE PRESTACIÓN DEL SERVICIO', id: 'plazo_prestacion', etapa: 'evaluacion', titulo: 'Plazo de prestación del servicio' },
  { desde: 'SOSTENIBILIDAD SOCIAL', id: 'sostenibilidad_social', etapa: 'evaluacion', titulo: 'Sostenibilidad social' },
  { desde: 'SOSTENIBILIDAD AMBIENTAL', id: 'sostenibilidad_ambiental', etapa: 'evaluacion', titulo: 'Sostenibilidad ambiental' },
  { desde: 'INTEGRIDAD EN LA CONTRATACIÓN PÚBLICA', id: 'integridad', etapa: 'evaluacion', titulo: 'Integridad en la contratación pública' },
  { desde: 'GARANTÍA COMERCIAL DEL POSTOR', id: 'garantia_comercial', etapa: 'evaluacion', titulo: 'Garantía comercial del postor' },
  { desde: 'DISPONIBILIDAD DE SERVICIOS Y REPUESTOS', id: 'servicios_repuestos', etapa: 'evaluacion', titulo: 'Disponibilidad de servicios y repuestos' },
  { desde: 'CAPACITACIÓN AL PERSONAL DE LA ENTIDAD CONTRATANTE', id: 'capacitacion_entidad', etapa: 'evaluacion', titulo: 'Capacitación al personal de la entidad contratante' },
  { desde: 'MEJORAS A LAS ESPECIFICACIONES TÉCNICAS', id: 'mejoras', etapa: 'evaluacion', titulo: 'Mejoras a las especificaciones técnicas o a los términos de referencia' },
  { desde: 'VALORES NUTRICIONALES', id: 'valores_nutricionales', etapa: 'evaluacion', titulo: 'Valores nutricionales' },
  { desde: 'CONDICIONES DE PROCESAMIENTO', id: 'condiciones_procesamiento', etapa: 'evaluacion', titulo: 'Condiciones de procesamiento' },
  { desde: 'PORCENTAJES DE COMPONENTES', id: 'componentes_nacionales', etapa: 'evaluacion', titulo: 'Porcentajes de componentes nacionales' },
  { desde: 'PREFERENCIA DE LOS CONSUMIDORES BENEFICIARIOS', id: 'preferencia_consumidores', etapa: 'evaluacion', titulo: 'Preferencia de los consumidores beneficiarios' },
  { desde: 'EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD', id: 'experiencia_adicional_postor', etapa: 'evaluacion', titulo: 'Experiencia adicional del postor, gerentes y expertos' },
  { desde: 'EXPERIENCIA ADICIONAL DEL PERSONAL CLAVE', id: 'experiencia_adicional_personal', etapa: 'evaluacion', titulo: 'Experiencia adicional del personal clave' },
  { desde: 'GESTIÓN DE RIESGOS', id: 'gestion_riesgos', etapa: 'evaluacion', titulo: 'Gestión de riesgos' },
  { desde: 'PLANIFICACIÓN DETALLADA', id: 'planificacion_detallada', etapa: 'evaluacion', titulo: 'Planificación detallada' },
  { desde: 'TECNOLOGÍA Y MÉTODOS INNOVADORES', id: 'tecnologia_innovacion', etapa: 'evaluacion', titulo: 'Tecnología y métodos innovadores' },
  { desde: 'SISTEMA DE GESTIÓN DE LA CALIDAD', id: 'sistema_gestion_calidad', etapa: 'evaluacion', titulo: 'Sistema de gestión de la calidad y gestión de calidad' },
  { desde: 'PROPUESTA ARQUITECTÓNICA', id: 'propuesta_arquitectonica', etapa: 'evaluacion', titulo: 'Propuesta arquitectónica' },
  { desde: 'METODOLOGÍA PROPUESTA', id: 'metodologia', etapa: 'evaluacion', titulo: 'Metodología propuesta' },
  { desde: 'CALIFICACIONES ADICIONALES DEL PERSONAL CLAVE', id: 'calificaciones_adicionales_personal', etapa: 'evaluacion', titulo: 'Calificaciones adicionales del personal clave' },
  { desde: 'CAPACITACIÓN DEL PERSONAL CLAVE', id: 'capacitacion_personal_clave_factor', etapa: 'evaluacion', titulo: 'Capacitación del personal clave' },
  { desde: 'SEGURIDAD Y SALUD', id: 'seguridad_salud', etapa: 'evaluacion', titulo: 'Seguridad y salud' },
  { desde: 'MONITOREO Y CONTROL', id: 'monitoreo_control', etapa: 'evaluacion', titulo: 'Monitoreo y control' },
  { desde: 'PLAN DE EJECUCIÓN BIM (BEP)', id: 'bim_bep', etapa: 'evaluacion', titulo: 'Plan de ejecución BIM (BEP)' },
  { desde: 'GESTIÓN DE PROCURA', id: 'gestion_procura', etapa: 'evaluacion', titulo: 'Gestión de procura' },
  { desde: 'RESOLUCIÓN DE CASOS PRÁCTICOS POR ESCRITO', id: 'casos_practicos', etapa: 'evaluacion', titulo: 'Resolución de casos prácticos por escrito' },
  { desde: 'ENTREVISTA', id: 'entrevista', etapa: 'evaluacion', titulo: 'Entrevista' },
  { desde: 'CALIFICACIONES ADICIONALES DEL POSTOR', id: 'calificaciones_postor', etapa: 'evaluacion', titulo: 'Calificaciones adicionales del postor' },
  { desde: 'CERTIFICACIONES ADICIONALES DEL POSTOR', id: 'certificaciones_postor', etapa: 'evaluacion', titulo: 'Certificaciones adicionales del postor' },
  { desde: 'CAPACITACIONES DEL POSTOR', id: 'capacitaciones_postor', etapa: 'evaluacion', titulo: 'Capacitaciones del postor' },
  // La oferta económica la resuelve el código (`economica.ts`, `precio.ts`).
  { desde: 'FACTORES DE EVALUACIÓN ECONÓMICA' },
  { desde: 'Declaración Jurada de Cumplimiento de Condiciones para la Exoneración del IGV', id: 'exoneracion_igv', etapa: 'admision', titulo: 'Exoneración del IGV en la Amazonía' },
  { desde: 'Costo de Liquidación del Contrato', id: 'costo_liquidacion', etapa: 'evaluacion', titulo: 'Costo de liquidación del contrato de contingencia' },
  // Rechazo, negociación, bonificaciones y buena pro: por código, con las
  // respuestas de César del 10 y 11/12/2026 (`limites-y-bonificaciones.ts`).
  { desde: 'NEGOCIACIÓN Y RECHAZO DE OFERTAS' },
];

const decodificar = (t: string) =>
  t.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const limpiar = (t: string) => decodificar(t).replace(/[‐‑]/g, '-').replace(/\s+/g, ' ').trim();

/** El documento en líneas: una por párrafo, viñeta o fila de tabla. */
function enLineas(html: string): string[] {
  const salida: string[] = [];
  for (const trozo of html.split(/(<table[\s\S]*?<\/table>)/)) {
    if (trozo.startsWith('<table')) {
      for (const [, fila] of trozo.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
        const celdas = [...fila.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => limpiar(c[1].replace(/<\/(p|li)>/g, ' ')));
        if (celdas.some(Boolean)) salida.push(`| ${celdas.filter(Boolean).join(' → ')}`);
      }
    } else {
      for (const l of trozo.replace(/<li>/g, '\n- ').replace(/<\/(p|li|h\d|ul|ol)>/g, '\n').replace(/<br\s*\/?>/g, '\n').split('\n')) {
        const t = limpiar(l);
        if (t && t !== '-') salida.push(t);
      }
    }
  }
  return salida;
}

const sinVineta = (l: string) => l.replace(/^(?:- )+/, '');

/** Encabezados de tabla y rótulos que no dicen nada fuera del Word. */
const DE_FORMATO = [
  /^Instrucción (unificada )?para A-LexIA Facilita/,
  /^(Formato de s|S)alida\b/,
  /^Usa (Admitida|Puntaje|Cumple|bonificaci|el (resultado|estado))|^Utiliza Puntaje/,
  /^(Por (cada )?(oferta|ítem|mérito)[^.→]{0,60}(registra|consigna)|Registra por (oferta|cargo)|Registro (para el acta|mínimo)|Formato para el acta|Para el acta)\b/,
  /^\| (Supuesto|Resultado|Hallazgo|Objeto|Fuente)[^→]{0,40} → (Criterio|Acción|Cuándo|Decisión|Regla|Resultado|Consecuencia|Verificación)[^→.]{0,60}$/,
];
/** Lo que el propio documento 22 declara sin verificar. */
const SIN_VERIFICAR =
  /pendientes? de (?:cotejo|corroboraci[óo]n)|qued(?:[óo]|an?|aron) (?:sin (?:verificaci[óo]n|confirm|corrobor|cotej|verificar en)|pendientes? (?:de )?(?:verificar|cotejar|corroborar|cotejo|corroboraci))|no (?:pude verificar|identifiqu[ée]|se identificaron)|^Antes de programar|los adjuntos|Los insumos atribuyen|(?:citad|atribuid|descrit)\w+ en los insumos|atribuyen los insumos|resoluciones aportadas|material aportado|referencias aportadas|-2026-TCP, entre otras/i;

const quitado: string[] = [];

function depurar(lineas: string[]): string {
  const salida: string[] = [];
  for (const l of lineas) {
    const t = sinVineta(l);
    const flechas = (t.match(/→/g) ?? []).length;
    if (DE_FORMATO.some((r) => r.test(t)) || (!l.startsWith('|') && flechas >= 3)) {
      quitado.push(`[formato] ${t}`);
      continue;
    }
    if (!SIN_VERIFICAR.test(t)) {
      salida.push(l);
      continue;
    }
    // Por frases: el mismo párrafo suele traer el criterio firme y el que no.
    const frases = t.split(/(?<=[a-záéíóúñ0-9)»]{2}\.)\s+(?=[A-ZÁÉÍÓÚÑ«¿])|(?<=\.)\s+(?=En particular,|Esta |Estas |El |Usa )/);
    const firmes = frases.filter((f) => !SIN_VERIFICAR.test(f));
    frases.filter((f) => SIN_VERIFICAR.test(f)).forEach((f) => quitado.push(`[sin verificar] ${f}`));
    const resto = firmes.join(' ').trim();
    // Un rótulo suelto («Alcance de los precedentes.») no se queda.
    if (resto.replace(/^\| /, '').length > 60) salida.push(l.startsWith('- ') ? `- ${resto}` : resto);
  }
  return salida.join('\n');
}

function resolucionesDe(texto: string): string[] {
  return [...new Set([...texto.matchAll(/(\d{2,5}-20\d\d-TC[EP](?:-S\d+)?)/g)].map((m) => m[1]))];
}

async function main() {
  const { value } = await mammoth.convertToHtml({ path: ORIGEN }, { convertImage: mammoth.images.imgElement(async () => ({ src: '' })) });
  const lineas = enLineas(value);

  // Cada capítulo se busca después del anterior: hay rótulos repetidos.
  const inicios: number[] = [];
  let desde = 0;
  for (const c of CAPITULOS) {
    const i = lineas.findIndex((l, k) => k >= desde && sinVineta(l).replace(/^\| /, '').startsWith(c.desde));
    if (i < 0) throw new Error(`No se encontró el capítulo «${c.desde}» (${c.id ?? 'sin id'})`);
    inicios.push(i);
    desde = i + 1;
  }

  const total = lineas.join('\n').length;
  const trozos = CAPITULOS.map((_, k) => lineas.slice(inicios[k], inicios[k + 1] ?? lineas.length));
  const cubierto = lineas.slice(0, inicios[0]).join('\n').length + 1 + trozos.map((t) => t.join('\n').length + 1).reduce((a, b) => a + b, 0) - 1;
  if (cubierto !== total) throw new Error(`El troceo pierde texto: ${cubierto} de ${total}`);

  const matrices = CAPITULOS.flatMap((c, k) => {
    if (!c.id) return [];
    const texto = depurar(trozos[k].slice(1));
    return [{ etapa: c.etapa!, id: c.id, titulo: c.titulo!, texto, resoluciones: resolucionesDe(texto) }];
  });
  for (const m of matrices) {
    const filas = (m.texto.match(/^\| /gm) ?? []).length;
    console.log(`${m.etapa.padEnd(13)} ${m.id.padEnd(38)} ${String(m.texto.length).padStart(6)} caracteres · ${filas} supuestos · ${m.resoluciones.length} resoluciones`);
    if (m.texto.length < 4000 || filas < 5) throw new Error(`${m.id}: capítulo sospechosamente corto`);
  }
  console.log(`\n${matrices.length} capítulos · ${quitado.length} líneas o frases quitadas`);
  if (process.argv.includes('--quitado')) console.log(quitado.join('\n'));

  await writeFile(
    DESTINO,
    `/**
 * GENERADO por scripts/generar-matrices-doc22.ts. No editar a mano.
 *
 * Documento 22 de César: los supuestos de cada requisito y factor, con su
 * resultado. Se regenera desde el Word.
 */
export interface MatrizDoc22 {
  etapa: 'admision' | 'calificacion' | 'evaluacion';
  id: string;
  titulo: string;
  texto: string;
  resoluciones: string[];
}

export const MATRICES: MatrizDoc22[] = ${JSON.stringify(matrices, null, 2)};
`,
    'utf8',
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
