/**
 * Los factores de evaluación de unas bases contra los que su formato permite.
 *
 * POR QUÉ (César, documento 32, 28/12/2026)
 *
 * Mandó una matriz de 35 factores por tipo de procedimiento, con cuál es
 * obligatorio, cuál facultativo y cuál no va, y pidió no repetir un juez por
 * factor: identificar los que traen las bases, ver los obligatorios que
 * faltan y activar solo las reglas de esos. Lo que se comprueba leyendo va
 * aquí, sin modelo; las reglas de criterio de cada factor siguen en
 * `doc19.ts`, que ya activa solo las de los factores presentes.
 *
 * LA MATRIZ SALE DEL FORMATO, NO DE UNA TABLA
 *
 * César advierte que su matriz «debe actualizarse cuando se modifiquen las
 * Bases Estándar y no utilizarse como una regla estática». Cada formato trae
 * su cuadro resumen, con sus factores, sus topes («[Máximo 5]») y quién los
 * evalúa: `matrizDelFormato` lo lee de ahí. Cotejada con la de César, solo
 * difiere en el nombre de un factor de la consultoría en general
 * («Capacitación al personal de la entidad contratante»).
 *
 * SUS REGLAS PARA NO EQUIVOCARSE
 *   · No inventar restricciones de evaluador, fórmulas ni tramos: solo las
 *     del formato.
 *   · Si las bases no dicen quién evalúa, no se concluye: se consulta.
 *   · No toda observación es una nulidad.
 *
 * LO QUE RESOLVIÓ EL OECE, LEÍDO EN LA BIBLIOTECA EL 28/12/2026
 *
 * De sus trece pronunciamientos hay doce; el 193-2026 no está y no se cita.
 * Cada uno va solo donde de verdad resuelve el punto (`PRECEDENTES`).
 */
import type { CapituloDeLasBases } from './capitulos';
import type { CuadroResumen, FactorDelCuadro, Incumplimiento } from './reglas-fijas';
import type { PrecedenteFijo } from './precedentes-fijos';
import type { HallazgoBases } from './tipos';
import { literal, renglon } from './renglon';
import { plegarConLongitud } from './similares-obras';
import { cuantiaDeclarada, importes } from './cuentas';
import { comparar, enSoles, exacto, por } from '../cuentas-exactas';

// ───────────── Los 35 factores ─────────────

export type FactorDeLaMatriz =
  | 'oferta_economica'
  | 'plazo_entrega'
  | 'plazo_prestacion'
  | 'experiencia_personal'
  | 'calificaciones_personal'
  | 'capacitacion_personal'
  | 'experiencia_postor'
  | 'calificaciones_postor'
  | 'certificaciones_postor'
  | 'capacitaciones_postor'
  | 'capacitacion_entidad'
  | 'social'
  | 'ambiental'
  | 'integridad'
  | 'garantia'
  | 'repuestos'
  | 'mejoras'
  | 'calidad'
  | 'riesgos'
  | 'procura'
  | 'planificacion'
  | 'tecnologia'
  | 'monitoreo'
  | 'seguridad'
  | 'bim'
  | 'metodologia'
  | 'propuesta_arquitectonica'
  | 'valores_nutricionales'
  | 'procesamiento'
  | 'componentes_nacionales'
  | 'preferencia'
  | 'casos_practicos'
  | 'entrevista';

/** En orden: el más específico primero. Sin la `i`: los rótulos van en mayúsculas. */
const NOMBRES: Array<[FactorDeLaMatriz, string, RegExp]> = [
  ['oferta_economica', 'Oferta económica', /OFERTA\s+ECON[ÓO]MICA/],
  ['plazo_entrega', 'Plazo de entrega', /PLAZO\s+DE\s+ENTREGA/],
  ['plazo_prestacion', 'Plazo de prestación', /PLAZO\s+DE\s+(?:LA\s+)?(?:PRESTACI[ÓO]N|EJECUCI[ÓO]N)/],
  ['experiencia_personal', 'Experiencia adicional del personal clave', /EXPERIENCIA\s+(?:ESPEC[ÍI]FICA\s+)?(?:ADICIONAL\s+)?DEL\s+PERSONAL(?:\s+CLAVE)?/],
  ['calificaciones_personal', 'Calificaciones adicionales del personal clave', /(?:CALIFICACIONES|FORMACI[ÓO]N\s+ACAD[ÉE]MICA)\s+(?:ADICIONAL(?:ES)?\s+)?DEL\s+PERSONAL(?:\s+CLAVE)?/],
  ['capacitacion_personal', 'Capacitación del personal clave', /CAPACITACI[ÓO]N(?:ES)?\s+(?:ADICIONAL(?:ES)?\s+)?DEL\s+PERSONAL\s+CLAVE/],
  ['experiencia_postor', 'Experiencia adicional del postor', /EXPERIENCIA\s+(?:ADICIONAL\s+)?DEL\s+POSTOR/],
  ['calificaciones_postor', 'Calificaciones adicionales del postor', /CALIFICACIONES\s+(?:ADICIONALES\s+)?DEL\s+POSTOR/],
  ['certificaciones_postor', 'Certificaciones adicionales del postor', /CERTIFICACIONES\s+(?:ADICIONALES\s+)?DEL\s+POSTOR/],
  ['capacitaciones_postor', 'Capacitaciones del postor', /CAPACITACI[ÓO]N(?:ES)?\s+DEL\s+POSTOR/],
  ['capacitacion_entidad', 'Capacitación al personal de la entidad contratante', /CAPACITACI[ÓO]N(?:ES)?(?:\s+AL\s+PERSONAL(?:\s+DE\s+LA\s+ENTIDAD)?(?:\s+CONTRATANTE)?)?(?![A-ZÁÉÍÓÚ]|\s+(?:DEL|Y|EN)\b)/],
  ['social', 'Sostenibilidad social', /SOSTENIBILIDAD\s+SOCIAL/],
  ['ambiental', 'Sostenibilidad ambiental', /SOSTENIBILIDAD\s+AMBIENTAL/],
  ['integridad', 'Integridad en la contratación pública', /INTEGRIDAD\s+EN\s+LA\s+CONTRATACI[ÓO]N/],
  ['garantia', 'Garantía comercial del postor', /GARANT[ÍI]A\s+COMERCIAL/],
  ['repuestos', 'Disponibilidad de servicios y repuestos', /DISPONIBILIDAD\s+DE\s+SERVICIOS/],
  ['mejoras', 'Mejoras', /\bMEJORAS?\s+(?:AL|A\s+LOS|A\s+LAS)\b/],
  ['calidad', 'Gestión de calidad', /GESTI[ÓO]N\s+DE\s+(?:LA\s+)?CALIDAD/],
  ['riesgos', 'Gestión de riesgos', /GESTI[ÓO]N\s+DE\s+RIESGOS/],
  ['procura', 'Gestión de procura', /GESTI[ÓO]N\s+DE\s+PROCURA/],
  ['planificacion', 'Planificación detallada', /PLANIFICACI[ÓO]N\s+DETALLADA/],
  ['tecnologia', 'Tecnología y métodos innovadores', /TECNOLOG[ÍI]A\s+Y\s+M[ÉE]TODOS/],
  ['monitoreo', 'Monitoreo y control', /MONITOREO\s+Y\s+CONTROL/],
  ['seguridad', 'Seguridad y salud', /SEGURIDAD\s+Y\s+SALUD/],
  ['bim', 'Plan de Ejecución BIM', /PLAN\s+DE\s+EJECUCI[ÓO]N\s+(?:DE\s+)?BIM|\bBEP\b/],
  ['metodologia', 'Metodología propuesta', /METODOLOG[ÍI]A\s+PROPUESTA/],
  ['propuesta_arquitectonica', 'Propuesta arquitectónica', /PROPUESTA\s+ARQUITECT[ÓO]NICA/],
  ['valores_nutricionales', 'Valores nutricionales', /VALORES?\s+NUTRICIONAL(?:ES)?/],
  ['procesamiento', 'Condiciones de procesamiento', /CONDICIONES\s+DE\s+PROCESAMIENTO/],
  ['componentes_nacionales', 'Porcentaje de componentes nacionales', /COMPONENTES?\s+NACIONAL(?:ES)?/],
  ['preferencia', 'Preferencia de los consumidores beneficiarios', /PREFERENCIA\s+DE\s+LOS\s+CONSUMIDORES/],
  ['casos_practicos', 'Resolución de casos prácticos por escrito', /CASOS?\s+PR[ÁA]CTICOS?/],
  ['entrevista', 'Entrevista', /\bENTREVISTA\b/],
];
const NOMBRE = new Map(NOMBRES.map(([k, n]) => [k, n]));

/** Qué factor es, por el nombre que le dan las bases. Null si no es ninguno. */
export const factorPorSuNombre = (nombre: string): FactorDeLaMatriz | null => NOMBRES.find(([, , re]) => re.test(nombre.toUpperCase()))?.[0] ?? null;

export interface FactorDelFormato {
  clave: FactorDeLaMatriz;
  nombre: string;
  caracter: 'obligatorio' | 'facultativo' | 'si_usa_bim';
  maximo?: number;
  minimo?: number;
  evaluador?: 'jurado' | 'cualquiera';
  /** Su fila, copiada del formato. */
  fila: string;
}

/** El cuadro resumen del formato: qué factores hay, con su tope y quién evalúa. */
export function matrizDelFormato(estandar: string): FactorDelFormato[] {
  const desde = estandar.lastIndexOf('CUADRO RESUMEN');
  if (desde < 0) return [];
  const hasta = estandar.indexOf('PUNTAJE TOTAL', desde);
  const cuadro = estandar.slice(desde + 14, hasta < 0 ? desde + 4_000 : hasta).replace(/⟦Instrucción para la Entidad:|⟧/g, ' ');
  const filas = NOMBRES.flatMap(([clave, nombre, re]) => {
    const m = cuadro.match(re);
    return m ? [{ clave, nombre, inicio: m.index ?? 0 }] : [];
  }).sort((a, b) => a.inicio - b.inicio);
  const facultativos = cuadro.search(/FACTOR(?:ES)?\s+DE\s+EVALUACI[ÓO]N\s+FACULTATIVOS?/);
  return filas.map((f, i) => {
    const fila = cuadro.slice(f.inicio, filas[i + 1]?.inicio ?? cuadro.length).replace(/\s+/g, ' ').trim();
    const tope = fila.match(/M[ÁA]XIMO\s+(\d{1,3})/i);
    const piso = fila.match(/M[ÍI]NIMO\s+\[?(\d{1,3})/i);
    const quien = fila.match(/(?:OFICIAL\s+DE\s+COMPRA|COMIT[ÉE])[^.]{0,20}JURADO|\bJURADO\b/i);
    return {
      clave: f.clave,
      nombre: f.nombre,
      caracter: f.clave === 'bim' ? 'si_usa_bim' : facultativos < 0 || f.inicio < facultativos ? 'obligatorio' : 'facultativo',
      ...(tope ? { maximo: Number(tope[1]) } : {}),
      ...(piso ? { minimo: Number(piso[1]) } : {}),
      ...(quien ? { evaluador: /COMIT|OFICIAL/i.test(quien[0]) ? ('cualquiera' as const) : ('jurado' as const) } : {}),
      fila: fila.replace(/\s*(?:FACTOR(?:ES)?\s+DE\s+EVALUACI[ÓO]N|[A-Z]\.)\s*[A-ZÁÉÍÓÚ ]*$/, '').slice(0, 160),
    };
  });
}

// ───────────── Quién evalúa ─────────────

export interface EvaluadorDesignado {
  quien: 'comite' | 'jurado' | 'oficial';
  inicio: number;
  frase: string;
}

/**
 * Que las bases manden un correo «al comité de selección» no lo designa:
 * suele ser un resto del modelo anterior. Solo cuenta que digan quién evalúa
 * o conduce. «Pueden ser oficial de compra, comité o jurado, según
 * corresponda» no designa a nadie.
 */
const ES_LA_REGLA_GENERAL = /\bpueden?\s+ser\b|en\s+(?:el\s+)?caso|segun\s+corresponda|\bcuando\b|\bsi\s+(?:la|el|se)\b|considere/;
const DESIGNA: Array<[EvaluadorDesignado['quien'], RegExp]> = [
  ['comite', /(?:tipo\s+de\s+evaluador|evaluador(?:es)?)\s*:?\s*(?:es\s+|sera\s+)?(?:el\s+|un\s+)?comite\b(?!\s*\/|\s*,|\s+o\s+jurado)|(?:a\s+cargo|conducid[oa]|evaluad[oa]s?)\s+(?:de\s+|del\s+|por\s+)(?:el\s+|un\s+)?comite\b(?!\s*\/|\s*,|\s+o\s+jurado)/g],
  ['jurado', /(?:tipo\s+de\s+evaluador|evaluador(?:es)?)\s*:?\s*(?:es\s+|sera\s+)?(?:el\s+|un\s+)?jurado\b|(?:a\s+cargo|conducid[oa]|evaluad[oa]s?)\s+(?:de\s+|del\s+|por\s+)(?:el\s+|un\s+)?jurado\b|\bjurado\s+(?:designado|conformado|integrado)\b/g],
  ['oficial', /(?:tipo\s+de\s+evaluador|evaluador(?:es)?)\s*:?\s*(?:es\s+|sera\s+)?(?:el\s+|un\s+)?oficial\s+de\s+compras?\b(?!\s*[/,])|(?:a\s+cargo|conducid[oa]|evaluad[oa]s?)\s+(?:de\s+|del\s+|por\s+)(?:el\s+|un\s+)?oficial\s+de\s+compras?\b/g],
];

/** A quién designan las bases para evaluar. Null si no lo dicen o si nombran a dos. */
export function evaluadorDesignado(texto: string): EvaluadorDesignado | null {
  const plano = plegarConLongitud(texto);
  const halladas = DESIGNA.flatMap(([quien, re]) =>
    [...plano.matchAll(re)]
      .filter((m) => !ES_LA_REGLA_GENERAL.test(plano.slice(Math.max(0, (m.index ?? 0) - 110), (m.index ?? 0) + m[0].length + 60)))
      .map((m) => {
        const i = m.index ?? 0;
        const [a, b] = renglon(texto, i, i + m[0].length);
        return { quien, inicio: i, frase: literal(texto, Math.max(a, i - 90), Math.min(b, i + m[0].length + 90)) };
      }),
  );
  return halladas.length && halladas.every((h) => h.quien === halladas[0].quien) ? halladas[0] : null;
}

// ───────────── El desarrollo de cada factor ─────────────

export interface DesarrolloDelFactor {
  clave: FactorDeLaMatriz;
  /** En el capítulo. */
  inicio: number;
  fin: number;
  texto: string;
}

/** Los apartados donde se desarrolla cada factor, antes del cuadro resumen. */
export function desarrolloDeLosFactores(capitulo: string, cuadroEn: number): DesarrolloDelFactor[] {
  const zona = capitulo.slice(0, cuadroEn < 0 ? capitulo.length : cuadroEn);
  const rotulos = NOMBRES.flatMap(([clave, , re]) =>
    [...zona.matchAll(new RegExp(re.source, 'g'))]
      // Un rótulo, y no una mención: detrás viene su metodología o su evaluación.
      .filter((m) => /^[^a-z]{0,140}?(?:METODOLOG[ÍI]A\s+PARA|Evaluaci[óo]n\s*:|Se\s+eval)/.test(zona.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 170)))
      .map((m) => ({ clave, inicio: m.index ?? 0 })),
  ).sort((a, b) => a.inicio - b.inicio);
  // «EVALUACIÓN DE LA OFERTA ECONÓMICA A. OFERTA ECONÓMICA»: el mismo rótulo dos veces.
  const propios = rotulos.filter((r, i) => !(rotulos[i + 1]?.clave === r.clave && rotulos[i + 1].inicio - r.inicio < 170));
  return propios.map((r, i) => {
    const fin = propios[i + 1]?.inicio ?? zona.length;
    return { ...r, fin, texto: zona.slice(r.inicio, fin) };
  });
}

// ───────────── Los tramos ─────────────

export interface TramoDePuntaje {
  /** Ninguno: «hasta 30 días». */
  desde: number | null;
  /** «Más de 3» no incluye el 3. */
  sinElDesde: boolean;
  /** Null si queda abierto: «más de 5 años», «de 31 a más». */
  hasta: number | null;
  sinElHasta: boolean;
  unidad: 'dias' | 'meses' | 'anos' | 'horas';
  puntos: number;
  inicio: number;
  frase: string;
}

const N = String.raw`(?:(?:[a-z]+\s+(?:y\s+[a-z]+\s+)?)?\(\s*0*(\d{1,4})\s*\)|\[?\s*0*(\d{1,4})\s*\]?)`;
const U = String.raw`(dias?|meses|mes|anos?|horas?)(?:\s+(?:calendarios?|habiles|lectivas|academicas))?`;
const PUNTAJE = String.raw`\s*[:=\-–]?\s*[\[(]?\s*0*(\d{1,3})(?:[.,]\d+)?\s*[\])]?\s*puntos?`;
const TRAMO = new RegExp(
  String.raw`\b(mas\s+de|menos\s+de|mayor(?:\s+a|\s+de)|de|desde|hasta)\s+${N}(?:\s*${U})?(?:\s*(hasta|a|y\s+hasta|y\s+menos\s+de|a\s+menos\s+de)\s+(?:${N}|\[?\s*(mas)\s*\]?))?(?:\s*,?\s*${U})?${PUNTAJE}`,
  'g',
);
const unidadDe = (u: string): TramoDePuntaje['unidad'] => (/^dia/.test(u) ? 'dias' : /^mes/.test(u) ? 'meses' : /^hora/.test(u) ? 'horas' : 'anos');

export function tramosDePuntaje(texto: string): TramoDePuntaje[] {
  const plano = plegarConLongitud(texto);
  return [...plano.matchAll(TRAMO)].flatMap((m) => {
    const [todo, como, a1, a2, u1, enlace, b1, b2, mas, u2, pts] = m;
    const u = u2 ?? u1;
    if (!u) return [];
    const a = Number(a1 ?? a2);
    const b = b1 ?? b2 ? Number(b1 ?? b2) : null;
    const soloTecho = !enlace && /^(?:menos|hasta)/.test(como);
    return [
      {
        desde: soloTecho ? null : a,
        sinElDesde: /^(?:mas|mayor)/.test(como),
        hasta: soloTecho ? a : mas || !enlace ? null : b,
        sinElHasta: soloTecho ? /^menos/.test(como) : /menos/.test(enlace ?? ''),
        unidad: unidadDe(u),
        puntos: Number(pts),
        inicio: m.index ?? 0,
        frase: literal(texto, m.index ?? 0, (m.index ?? 0) + todo.length),
      },
    ];
  });
}

/**
 * La última línea de la tabla del formato: «Plazo máximo previsto en el
 * requerimiento: [0] puntos». A veces trae también el plazo.
 */
export function loQueDaElMinimo(texto: string): { valor: number | null; unidad: TramoDePuntaje['unidad'] | null; puntos: number | null; frase: string } | null {
  const plano = plegarConLongitud(texto);
  const m = plano.match(new RegExp(String.raw`(?:plazo|tiempo|periodo)\s+(?:maximo|minimo)\s+(?:previsto|exigido)\s+en\s+el\s+requerimiento\s*:?(?:\s*\(?\s*${N}\s*${U}\s*\)?)?(?:${PUNTAJE})?`));
  if (!m || (!m[3] && !m[4])) return null;
  const i = m.index ?? 0;
  return { valor: m[3] ? Number(m[1] ?? m[2]) : null, unidad: m[3] ? unidadDe(m[3]) : null, puntos: m[4] ? Number(m[4]) : null, frase: literal(texto, i, i + m[0].length) };
}

const NOMBRE_DE_UNIDAD: Record<TramoDePuntaje['unidad'], [string, string]> = { dias: ['día', 'días'], meses: ['mes', 'meses'], anos: ['año', 'años'], horas: ['hora', 'horas'] };
const cuanto = (n: number, u: TramoDePuntaje['unidad']) => `${n} ${NOMBRE_DE_UNIDAD[u][n === 1 ? 0 : 1]}`;

interface DefectoDeLosTramos {
  tipo: 'premia_el_minimo' | 'sin_puntaje' | 'hueco' | 'superpuestos';
  texto: string;
}

/**
 * Los tramos contra lo que ya exige el requerimiento. `menosEsMejor` en los
 * plazos: ahí se cuentan días enteros. En años, meses u horas, los valores
 * son continuos: tras «hasta 3» sigue «más de 3».
 */
export function defectosDeLosTramos(tramos: TramoDePuntaje[], exigido: number | null, menosEsMejor: boolean): DefectoDeLosTramos[] {
  const conPuntos = tramos.filter((t) => t.puntos > 0);
  if (conPuntos.length === 0 || new Set(tramos.map((t) => t.unidad)).size > 1) return [];
  const u = conPuntos[0].unidad;
  const fuera: DefectoDeLosTramos[] = [];
  if (menosEsMejor) {
    const enteros = conPuntos
      .map((t) => ({ a: t.desde === null ? 0 : t.desde + (t.sinElDesde ? 1 : 0), b: t.hasta === null ? Infinity : t.hasta - (t.sinElHasta ? 1 : 0), frase: t.frase }))
      .sort((x, y) => x.a - y.a);
    const ultimo = enteros[enteros.length - 1];
    if (exigido !== null) {
      const deMas = enteros.filter((x) => x.b >= exigido);
      if (deMas.length) fuera.push({ tipo: 'premia_el_minimo', texto: `el requerimiento da un plazo de ${cuanto(exigido, u)}, y ${enumerar(deMas.map((x) => `«${x.frase}»`))} ${deMas.length === 1 ? 'da' : 'dan'} puntaje a quien no lo reduce` });
      else if (ultimo.b < exigido - 1)
        fuera.push({ tipo: 'sin_puntaje', texto: `el requerimiento da un plazo de ${cuanto(exigido, u)}, pero el último tramo llega solo a ${cuanto(ultimo.b, u)}: quien ofrece de ${ultimo.b + 1} a ${cuanto(exigido - 1, u)} mejora el plazo y no recibe puntaje` });
    }
    for (const [i, x] of enteros.entries()) {
      const y = enteros[i + 1];
      if (!y) break;
      if (y.a <= x.b) fuera.push({ tipo: 'superpuestos', texto: `«${x.frase}» y «${y.frase}» se superponen: ${cuanto(y.a, u)} está en los dos` });
      else if (y.a > x.b + 1) fuera.push({ tipo: 'hueco', texto: `entre «${x.frase}» y «${y.frase}» quedan sin puntaje ${y.a - x.b === 2 ? cuanto(x.b + 1, u) : `de ${x.b + 1} a ${cuanto(y.a - 1, u)}`}` });
    }
    return fuera;
  }
  const orden = conPuntos.filter((t) => t.desde !== null).sort((x, y) => x.desde! - y.desde!);
  const primero = orden[0];
  if (primero && exigido !== null) {
    if (primero.desde! < exigido || (primero.desde === exigido && !primero.sinElDesde))
      fuera.push({ tipo: 'premia_el_minimo', texto: `el requerimiento ya exige ${cuanto(exigido, u)}, y «${primero.frase}» da puntaje por cumplir lo mínimo` });
    // «De 4 años a más» sobre un mínimo de 3 cuenta un año entero de mejora.
    else if (primero.desde! > exigido && !(!primero.sinElDesde && primero.desde === exigido + 1))
      fuera.push({ tipo: 'sin_puntaje', texto: `el requerimiento exige ${cuanto(exigido, u)}, pero el primer tramo empieza en «${primero.frase}»: quien ofrece más de ${cuanto(exigido, u)} y no llega ahí supera lo mínimo y no recibe puntaje` });
  }
  for (const [i, x] of orden.entries()) {
    const y = orden[i + 1];
    if (!y || x.hasta === null) continue;
    if (y.desde! < x.hasta || (y.desde === x.hasta && !y.sinElDesde && !x.sinElHasta)) fuera.push({ tipo: 'superpuestos', texto: `«${x.frase}» y «${y.frase}» se superponen` });
    // De enteros en enteros («de 13 a 18») no hay hueco.
    else if (y.desde! > x.hasta && !(!y.sinElDesde && y.desde === x.hasta + 1)) fuera.push({ tipo: 'hueco', texto: `entre «${x.frase}» y «${y.frase}» hay valores sin puntaje` });
  }
  return fuera;
}

// ───────────── Lo que exige el requerimiento ─────────────

/** El valor, si el requerimiento da uno solo: con varios no se sabe cuál es el del factor. */
const unico = (xs: number[]) => (new Set(xs).size === 1 ? xs[0] : null);
const cifras = (plano: string, re: RegExp) => [...plano.matchAll(re)].map((m) => Number(m[1]));
const TRAS_REQUISITOS = /requisitos?\s+de\s+calificacion/;

interface DelRequerimiento {
  plazo: number | null;
  /** En meses. */
  garantia: number | null;
  /** Hay capítulo del requerimiento y en ningún lado fija un período. */
  sinGarantia: boolean;
  horas: number | null;
  /** Los años de experiencia del personal clave. */
  anos: number | null;
}

export function loQueExigeElRequerimiento(capitulos: CapituloDeLasBases[], tramosDelPlazo: TramoDePuntaje[] = []): DelRequerimiento {
  const texto = (n: number) => plegarConLongitud(capitulos.find((c) => c.numero === n && !/EVALUACI/.test(c.titulo))?.bases ?? '');
  const generalidades = texto(1);
  const cap3 = texto(3);
  const corte = [...cap3.matchAll(new RegExp(TRAS_REQUISITOS.source, 'g'))].map((m) => m.index ?? 0).find((i) => i > 400) ?? cap3.length;
  const requerimiento = cap3.slice(0, corte);
  const calificacion = cap3.slice(corte);
  const piso = Math.min(...tramosDelPlazo.map((t) => t.desde ?? t.hasta ?? Infinity));
  const plazos = [generalidades, requerimiento]
    .map((t) => cifras(t, /plazo\s+(?:maximo\s+)?de\s+(?:la\s+)?(?:entrega|prestacion|ejecucion)\b[^.;]{0,220}?(\d{1,4})\s*\)?\s*(?:dias?)\b/g))
    // El plan de trabajo o el primer entregable también tienen plazo: los
    // que quedan por debajo de los tramos no son el del factor.
    .map((xs) => unico(xs.filter((n) => n > piso)))
    .filter((n): n is number => n !== null);
  const garantias = [...requerimiento.matchAll(/garantia\s+(?:comercial|del\s+(?:postor|contratista|bien|equipo|servicio|fabricante))\b[^.;]{0,260}?(\d{1,3})\s*\)?\s*(meses|mes|anos?)\b/g)].map((m) => Number(m[1]) * (/^an/.test(m[2]) ? 12 : 1));
  const deCapacitacion = [...requerimiento.matchAll(/capacitacion\b[^.;]{0,240}?(\d{1,3})\s*\)?\s*horas\b/g)].filter((m) => !/personal\s+clave|\bprofesional|certificado\s+de\s+capacitacion/.test(requerimiento.slice(Math.max(0, (m.index ?? 0) - 80), (m.index ?? 0) + m[0].length)));
  const delPersonal = calificacion.search(/experiencia\s+del\s+personal\s+clave/);
  const zona = delPersonal < 0 ? '' : calificacion.slice(delPersonal, delPersonal + 3_000).split(/acreditacion\s*:/)[0];
  return {
    plazo: plazos.length ? unico(plazos) : null,
    garantia: unico(garantias),
    sinGarantia: requerimiento.length > 1_500 && !/garantia[^.;]{0,300}\b(?:mes|meses|anos?)\b/.test(cap3),
    horas: unico(deCapacitacion.map((m) => Number(m[1]))),
    anos: unico(cifras(zona, /(\d{1,2})\s*\)?\s*anos?\b/g)),
  };
}

// ───────────── Los precedentes ─────────────

const p = (numero: string, criterio: string): PrecedenteFijo => ({ tipo: 'pronunciamiento', numero, criterio });

export const PRECEDENTES_DE_FACTORES = {
  noPrevisto: [
    p('Pronunciamiento N° 165-2026/OECE-DSAT', 'Se suprimieron dos factores de una obra, «Certificaciones del personal clave» y «Capacitación», porque su contenido no estaba delimitado como lo piden las bases estándar, y se redistribuyó su puntaje.'),
  ],
  evaluador: [
    p('Pronunciamiento N° 294-2026/OECE-DSAT', '«Monitoreo y control» estaba a cargo de un comité: se suprimió y sus puntos pasaron a la experiencia del personal clave.'),
  ],
  guia: [
    p('Pronunciamiento N° 275-2026/OECE-DSAT', 'Había jurado, pero faltaba la guía de puntuación para riesgos, planificación y tecnología: se incorporó con sus niveles de 100, 75, 50, 25 y 0 %.'),
  ],
  plazo: [
    p('Pronunciamiento N° 199-2026/OECE-DSAT', 'El plazo era de 120 días y el último tramo llegaba a 110: se corrigió «hasta 119». También se retiró una exigencia que las bases estándar no piden para acreditarlo.'),
  ],
  experienciaDelPersonal: [
    p('Pronunciamiento N° 248-2026/OECE-DSAT', 'Si el requerimiento fija una experiencia mínima, el factor solo considera períodos mayores a ese mínimo, y los cargos y trabajos se describen igual en las dos partes.'),
  ],
  mitadDelPersonal: [
    p('Pronunciamiento N° 290-2026/OECE-DSAT', 'La Entidad había cambiado el umbral del personal clave al integrar las bases y volvió al 50 % o más, el de las bases estándar.'),
  ],
  vasoDeLeche: [
    p('Pronunciamiento N° 274-2026/OECE-DSAT', 'Los factores de la Ley N° 27470 estaban dentro de «Mejoras a las especificaciones técnicas»: se separaron como factores independientes.'),
  ],
  capacitacion: [
    p('Pronunciamiento N° 729-2026/OECE-DSAT', 'El requerimiento pedía dos horas y el factor empezaba en «más de 3»: se cambió a «más de 2», y se igualaron la materia y el perfil del capacitador.'),
  ],
} satisfies Record<string, PrecedenteFijo[]>;

// ───────────── Las reglas ─────────────

const REGLAMENTO = 'Reglamento de la Ley N° 32069';
const FORMATO = 'Bases estándar — capítulo de evaluación y cuadro resumen de factores de evaluación';
const OBLIGATORIAS = `${REGLAMENTO}, numeral 73.3 del artículo 73 (los factores obligatorios y facultativos, según el objeto y la modalidad, son los que incluyen las bases estándar)`;
const NOMBRE_DEL_EVALUADOR = { comite: 'un comité', jurado: 'un jurado', oficial: 'un oficial de compra' } as const;
const enumerar = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : (xs[0] ?? ''));
const comoLista = (xs: string[]) => xs.map((x) => `• ${x.charAt(0).toUpperCase()}${x.slice(1)}.`).join('\n');
const cualUno = (f: { nombre: string }) => `«${f.nombre}»`;
const NIVELES = /nivel\s+de\s+solidez|100\s*%[\s\S]{0,900}75\s*%[\s\S]{0,900}50\s*%[\s\S]{0,900}25\s*%/i;
const CON_GUIA = /gu[íi]a\s+de\s+puntuaci[óo]n/i;
/** Se puntúan por niveles, con la guía, en los formatos que la traen. */
const POR_NIVELES: FactorDeLaMatriz[] = ['riesgos', 'procura', 'planificacion', 'tecnologia', 'monitoreo'];

/** Dice que se usará BIM. «Consignar si se va a emplear» y «en caso de» no lo dicen. */
export function usaBim(plano: string): { si: number | null; no: boolean } {
  let si: number | null = null;
  let no = false;
  for (const m of plano.matchAll(/\bbim\b/g)) {
    const i = m.index ?? 0;
    const [a, b] = [Math.max(0, i - 150), i + 110];
    const cerca = plano.slice(a, b);
    if (/consignar|en\s+(?:el\s+)?caso|de\s+corresponder|si\s+se\s+va|de\s+ser\s+el|supuesto\s+en\s+el\s+que|\bsi\s+(?:el|la)\s+(?:objeto|contratacion)|de\s+optarse|informacion\s+bim\s+de\s+quien|guia\s+nacional\s+bim/.test(cerca)) continue;
    if (/\bno\s+(?:se\s+)?(?:emple\w*|utiliz\w*|us\w*|aplic\w*|contempl\w*|requier\w*|corresponde|considera\w*)|sin\s+(?:la\s+)?metodologia/.test(cerca)) no = true;
    else if (/(?:se\s+(?:emple|utiliz|usa|aplic|desarroll|implement|requier)\w*|obligatori\w*|deber[a]\w*|mediante|bajo|uso\s+de)\b[^.;]{0,90}\bbim\b|\bbim\b[^.;]{0,80}(?:obligatori|sera\s|deber|se\s+(?:emple|utiliz|aplic|implement))|requisitos\s+de\s+intercambio/.test(cerca)) si ??= i;
  }
  return { si, no };
}

export interface PeticionDeFactores {
  texto: string;
  capitulos: CapituloDeLasBases[];
  cuadro: CuadroResumen | null;
  /** Se leyeron todas las páginas: solo entonces se dice que algo falta. */
  completo?: boolean;
}

export function reglasDeLaMatriz({ texto, capitulos, cuadro, completo = true }: PeticionDeFactores): Incumplimiento[] {
  const cap = capitulos.find((c) => /EVALUACI/i.test(c.titulo));
  if (!cap?.estandar || !cuadro) return [];
  const formato = matrizDelFormato(cap.estandar);
  if (formato.length === 0) return [];
  const fuera: Incumplimiento[] = [];
  const delFormato = new Map(formato.map((f) => [f.clave, f]));
  const permitidos = formato.map((f) => f.nombre).join('; ');
  const elegidos = cuadro.factores.filter((f) => f.puntos !== null).map((f) => ({ f, clave: factorPorSuNombre(f.nombre) }));
  const de = (k: FactorDeLaMatriz) => elegidos.find((x) => x.clave === k)?.f;
  const cuadroEnElCapitulo = cuadro.inicio - cap.desde;
  const apartados = desarrolloDeLosFactores(cap.bases, cuadroEnElCapitulo);
  const apartadoDe = (k: FactorDeLaMatriz) => apartados.filter((a) => a.clave === k);
  const enTexto = (a: DesarrolloDelFactor, offset = 0) => cap.desde + a.inicio + offset;

  // 1. Factor que el formato no prevé.
  for (const { f, clave } of elegidos) {
    if (clave ? delFormato.has(clave) : !cuadro.completo || !/[A-ZÁÉÍÓÚ]{5,}/.test(f.nombre) || /^(?:EVALUACI[ÓO]N|PUNTAJE|M[ÍI]NIMO|M[ÁA]XIMO|TOTAL|FACTOR)/.test(f.nombre)) continue;
    // «Desempeño del proveedor» tiene su propia regla.
    if (/DESEMPE[ÑN]O/i.test(f.nombre)) continue;
    fuera.push({
      id: `regla-factor-no-permitido-${clave ?? f.inicio}`,
      tipo: 'exigencia_no_prevista',
      severidad: 'critico',
      titulo: `El factor «${f.nombre}» no está entre los que permiten las bases estándar`,
      posicion: f.inicio,
      enLasBases: f.fila,
      enElEstandar: `Factores que prevé el formato: ${permitidos}.`,
      analisis: `Las bases asignan ${f.puntos} ${f.puntos === 1 ? 'punto' : 'puntos'} a «${f.nombre}». El cuadro resumen de las bases estándar de este procedimiento no lo contempla. La Entidad puede elegir entre los factores facultativos del formato, pero no añadir otros: el puntaje quedaría repartido con una regla que el formato no autoriza.`,
      norma: `${OBLIGATORIAS}; ${FORMATO}`,
      solicitud: `Se solicita suprimir el factor «${f.nombre}», que no está previsto en las bases estándar aplicables, y redistribuir su puntaje entre los factores permitidos.`,
      paraLaEntidad: `Suprimir «${f.nombre}» y redistribuir sus ${f.puntos} puntos entre los factores que prevé el formato, de modo que sumen 100.`,
      precedentes: PRECEDENTES_DE_FACTORES.noPrevisto,
    });
  }

  // 2. Más puntos de los que admite el formato. La oferta económica tiene
  //    su propia regla, con la excepción de los bienes homologados.
  for (const { f, clave } of elegidos) {
    const tope = clave && clave !== 'oferta_economica' ? delFormato.get(clave)?.maximo : undefined;
    if (tope === undefined || f.puntos! <= tope) continue;
    fuera.push({
      id: `regla-tope-del-factor-${clave}`,
      tipo: 'modificacion_indebida',
      severidad: 'alto',
      titulo: `«${f.nombre}» tiene ${f.puntos} puntos y el máximo es ${tope}`,
      posicion: f.inicio,
      enLasBases: f.fila,
      enElEstandar: delFormato.get(clave!)!.fila,
      analisis: `Las bases estándar fijan para este factor un máximo de ${tope} puntos. Las bases le asignan ${f.puntos}: ${f.puntos! - tope} de más, que cambian el peso de los demás factores y pueden cambiar el orden de prelación.`,
      norma: `${OBLIGATORIAS}; ${FORMATO}`,
      solicitud: `Se solicita reducir el puntaje de «${f.nombre}» a ${tope} puntos como máximo y redistribuir los ${f.puntos! - tope} restantes entre los factores permitidos.`,
      paraLaEntidad: `Fijar «${f.nombre}» en ${tope} puntos como máximo y repartir los ${f.puntos! - tope} excedentes entre otros factores permitidos.`,
    });
  }
  // Cada mejora tiene además su propio tope.
  if (/Mejora\s+[“"]?[1n][”"]?\s*:\s*\[Como\s+m[áa]ximo\s+10\]/i.test(cap.estandar)) {
    for (const a of apartadoDe('mejoras')) {
      const altas = [...a.texto.matchAll(/Mejora\s+(?:N[°º.]*\s*)?0?(\d{1,2})\s*:\s*\[?\s*(\d{1,3})\s*\]?\s*puntos/gi)].filter((m) => Number(m[2]) > 10);
      if (altas.length === 0) continue;
      fuera.push({
        id: 'regla-tope-de-cada-mejora',
        tipo: 'modificacion_indebida',
        severidad: 'alto',
        titulo: `Una mejora tiene ${altas[0][2]} puntos y el máximo por cada una es 10`,
        posicion: enTexto(a, altas[0].index),
        enLasBases: altas.map((m) => m[0].replace(/\s+/g, ' ')).join('; '),
        enElEstandar: 'Mejora 1: [Como máximo 10] puntos; Mejora 2: [Como máximo 10] puntos',
        analisis: 'Las bases estándar limitan a 10 puntos lo que vale cada mejora. Con más, una sola mejora pesa lo que el formato reserva para varias.',
        norma: `${OBLIGATORIAS}; ${FORMATO}`,
        solicitud: 'Se solicita ajustar el puntaje de cada mejora a 10 puntos como máximo, conforme a las bases estándar.',
        paraLaEntidad: 'Fijar cada mejora en 10 puntos como máximo y redistribuir el resto.',
      });
    }
  }

  // 3. El evaluador. El formato reserva unos factores al jurado; otros los
  //    evalúa cualquiera, salvo que se puntúen con la guía.
  const designado = evaluadorDesignado(texto.slice(0, cap.desde) + ' '.repeat(cap.bases.length) + texto.slice(cap.desde + cap.bases.length));
  const delJurado = elegidos.filter(({ f, clave }) => {
    if (!clave || f.evaluador === 'comite' || f.evaluador === 'oficial') return false; // ya lo dice `regla-jurado`
    if (delFormato.get(clave)?.evaluador === 'jurado') return true;
    return delFormato.get(clave)?.evaluador === 'cualquiera' && apartadoDe(clave).some((a) => /seg[úu]n\s+la\s+gu[íi]a\s+de\s+puntuaci/i.test(a.texto));
  });
  // Las prácticas sociales o ambientales con guía son una opción entre
  // varias: si no se sabe quién evalúa, no bastan para preguntar.
  const sinDecirlo = ({ f, clave }: (typeof delJurado)[number]) => f.evaluador !== 'jurado' && delFormato.get(clave!)?.evaluador === 'jurado';
  if (delJurado.length > 0 && designado && designado.quien !== 'jurado') {
    const quien = NOMBRE_DEL_EVALUADOR[designado.quien];
    fuera.push({
      id: 'regla-evaluador-incompatible',
      tipo: 'modificacion_indebida',
      severidad: 'critico',
      titulo: `Las bases designan a ${quien}, y ${delJurado.length === 1 ? `«${delJurado[0].f.nombre}» lo evalúa` : `${delJurado.length} factores los evalúa`} solo un jurado`,
      posicion: delJurado[0].f.inicio,
      enLasBases: `${delJurado.map(({ f }) => f.fila).join('; ')}. En otra parte: «${designado.frase}»`,
      enElEstandar: delJurado.map(({ clave }) => delFormato.get(clave!)!.fila).join('; '),
      analisis: `Las bases estándar reservan ${enumerar(delJurado.map(({ f }) => cualUno(f)))} a un jurado: se puntúan con una guía que aplica cada experto y se promedia. Las bases dicen que evalúa ${quien}, que no puede usarla.`,
      norma: `${FORMATO}, columna «Tipo de evaluador»; ${OBLIGATORIAS}`,
      solicitud: `Se solicita adecuar el tipo de evaluador al que exigen las bases estándar para ${enumerar(delJurado.map(({ f }) => cualUno(f)))} o, si evaluará ${quien}, suprimir ${delJurado.length === 1 ? 'ese factor' : 'esos factores'} y redistribuir su puntaje.`,
      paraLaEntidad: `Designar un jurado o suprimir ${delJurado.length === 1 ? 'el factor' : 'los factores'} y repartir su puntaje entre los que puede evaluar ${quien}.`,
      precedentes: PRECEDENTES_DE_FACTORES.evaluador,
    });
  } else if (delJurado.some(sinDecirlo) && !designado) {
    const sinDecir = delJurado.filter(sinDecirlo);
    fuera.push({
      id: 'regla-evaluador-no-identificado',
      tipo: 'por_precisar',
      severidad: 'medio',
      titulo: `Las bases no dicen quién evalúa ${sinDecir.length === 1 ? `«${sinDecir[0].f.nombre}»` : `${sinDecir.length} factores que corresponden a un jurado`}`,
      posicion: sinDecir[0].f.inicio,
      enLasBases: sinDecir.map(({ f }) => f.fila).join('; '),
      enElEstandar: sinDecir.map(({ clave }) => delFormato.get(clave!)!.fila).join('; '),
      analisis: `Que ${enumerar(sinDecir.map(({ f }) => cualUno(f)))} ${sinDecir.length === 1 ? 'proceda' : 'procedan'} depende de que evalúe un jurado. Las bases no lo precisan: antes de concluir hay que ver el documento que designa a los evaluadores.`,
      norma: `${FORMATO}, columna «Tipo de evaluador»`,
      solicitud: `Se consulta quién evaluará ${enumerar(sinDecir.map(({ f }) => cualUno(f)))}. Si no es un jurado, se solicita suprimir ${sinDecir.length === 1 ? 'el factor' : 'los factores'} y redistribuir su puntaje.`,
      paraLaEntidad: 'Consignar en las bases el tipo de evaluador designado y comprobar que sea un jurado.',
      tipoDeSolicitud: 'consulta',
    });
  }

  // 4. La guía de puntuación, que se incorpora si algún factor la usa.
  if (completo && CON_GUIA.test(cap.estandar)) {
    const usan = elegidos.filter(({ clave }) => clave && ((POR_NIVELES.includes(clave) && delFormato.get(clave)?.evaluador === 'jurado') || apartadoDe(clave).some((a) => CON_GUIA.test(a.texto))));
    if (usan.length > 0 && !NIVELES.test(cap.bases)) {
      const a = apartadoDe(usan[0].clave!)[0];
      fuera.push({
        id: 'regla-guia-de-puntuacion',
        tipo: 'omision',
        severidad: 'alto',
        titulo: `Falta la guía de puntuación para ${usan.length === 1 ? `«${usan[0].f.nombre}»` : `${usan.length} factores`}`,
        posicion: a ? enTexto(a) : usan[0].f.inicio,
        enLasBases: usan.map(({ f }) => f.fila).join('; '),
        enElEstandar: '4.1.1. GUÍA DE PUNTUACIÓN PARA FACTORES DE EVALUACIÓN — Nivel de solidez: 100 %, 75 %, 50 %, 25 % y 0 %, con la descripción de cada uno.',
        analisis: `${enumerar(usan.map(({ f }) => cualUno(f)))} se ${usan.length === 1 ? 'puntúa' : 'puntúan'} según la solidez de la propuesta. Sin la guía, el postor no sabe qué diferencia un nivel de otro ni el jurado cómo sustentar el puntaje que da.`,
        norma: `Bases estándar — acápite 4.1.1, guía de puntuación para factores de evaluación; ${OBLIGATORIAS}`,
        solicitud: 'Se solicita incorporar la guía de puntuación prevista en las bases estándar, con la descripción de cada nivel, y precisar los aspectos y la documentación que se valorarán en cada factor.',
        paraLaEntidad: 'Incorporar el acápite 4.1.1 del formato y, en cada factor que la usa, los aspectos mínimos y los documentos que se valoran.',
        precedentes: PRECEDENTES_DE_FACTORES.guia,
      });
    }
  }

  // 5. Dos factores facultativos como mínimo, donde el formato lo exige.
  const facultativos = elegidos.filter(({ clave }) => !clave || !['obligatorio', 'si_usa_bim'].includes(delFormato.get(clave)?.caracter ?? 'facultativo'));
  if (cuadro.completo && /m[íi]nimo\s+(?:de\s+)?dos\s+factores/i.test(cap.estandar) && facultativos.length < 2) {
    fuera.push({
      id: 'regla-minimo-de-factores',
      tipo: 'omision',
      severidad: 'alto',
      titulo: facultativos.length === 1 ? 'Las bases eligen un solo factor de evaluación facultativo, y se exigen dos' : 'Las bases no eligen factores de evaluación facultativos, y se exigen dos',
      posicion: cuadro.inicio,
      enLasBases: elegidos.map(({ f }) => f.fila).join('; '),
      enElEstandar: 'Obligatoriamente deben considerarse mínimo dos factores de evaluación.',
      analisis: 'Las bases estándar de este procedimiento obligan a considerar por lo menos dos factores. Con menos, casi todo el puntaje técnico depende de una sola condición y las ofertas no se distinguen por su calidad.',
      norma: `${FORMATO}; ${OBLIGATORIAS}`,
      solicitud: 'Se solicita incorporar por lo menos dos de los factores de evaluación facultativos que prevén las bases estándar y redistribuir el puntaje.',
      paraLaEntidad: 'Elegir por lo menos dos factores facultativos del formato, según la estrategia de contratación, y repartir entre ellos el puntaje.',
    });
  }

  // 6. El Plan de Ejecución BIM: obligatorio si se usa BIM.
  const bim = delFormato.get('bim');
  if (bim) {
    const antes = plegarConLongitud(texto.slice(0, cap.desde));
    const { si, no } = usaBim(antes);
    const soloSupervision = /supervision/.test(antes.slice(0, 40_000)) && !/elaboracion\s+del?\s+expediente\s+tecnico|estudio\s+definitivo|formulacion\s+y\s+evaluacion/.test(antes.slice(0, 40_000));
    if (si !== null && !no && !de('bim') && cuadro.completo && !soloSupervision) {
      const [a, b] = renglon(texto, si, si + 3);
      fuera.push({
        id: 'regla-bim-omitido',
        tipo: 'omision',
        severidad: 'critico',
        titulo: 'Se usará BIM y falta el factor obligatorio «Plan de Ejecución BIM»',
        posicion: cuadro.inicio,
        enLasBases: `«${literal(texto, a, Math.min(b, a + 320))}». Factores del cuadro: ${elegidos.map(({ f }) => f.nombre).join('; ')}.`,
        enElEstandar: `FACTOR DE EVALUACIÓN OBLIGATORIO EN CASO DE USAR BIM: ${bim.fila}`,
        analisis: 'El requerimiento incorpora la metodología BIM. En ese caso las bases estándar obligan a evaluar el Plan de Ejecución BIM, que muestra cómo responderá el postor a los requisitos de intercambio de información. Las bases no lo incluyen.',
        norma: `${FORMATO}, «Factor de evaluación obligatorio en caso de usar BIM»; ${OBLIGATORIAS}`,
        solicitud: 'Se solicita incorporar el factor de evaluación «Plan de Ejecución BIM», obligatorio cuando se usa esa metodología, y adecuar el cuadro de puntajes.',
        paraLaEntidad: 'Incorporar el factor con la metodología del formato, publicar los requisitos de intercambio de información (EIR) y ajustar el cuadro para que sume 100.',
      });
    } else if (si === null && de('bim')) {
      fuera.push({
        id: 'regla-bim-sin-uso',
        tipo: 'por_sustentar',
        severidad: 'medio',
        titulo: 'Se puntúa el Plan de Ejecución BIM y el requerimiento no dice que se usará BIM',
        posicion: de('bim')!.inicio,
        enLasBases: de('bim')!.fila,
        enElEstandar: `FACTOR DE EVALUACIÓN OBLIGATORIO EN CASO DE USAR BIM: ${bim.fila}`,
        analisis: `Este factor corresponde solo si la contratación usa BIM. ${no ? 'El requerimiento dice que no se empleará.' : 'El requerimiento no lo menciona, ni trae los requisitos de intercambio de información con los que se compara el plan.'}`,
        norma: `${FORMATO}, «Factor de evaluación obligatorio en caso de usar BIM»`,
        solicitud: 'Se consulta si la contratación empleará la metodología BIM. De ser así, se solicita incorporarla en el requerimiento con sus requisitos de intercambio de información; si no, suprimir el factor y redistribuir su puntaje.',
        paraLaEntidad: 'Definir en el requerimiento si se usa BIM. Si no, suprimir el factor y repartir sus puntos.',
        tipoDeSolicitud: 'consulta',
      });
    }
  }

  // 7. El cuadro y el desarrollo, uno contra otro.
  const cuerpo = cap.bases.slice(0, Math.max(0, cuadroEnElCapitulo));
  if (completo && cuadro.completo && apartados.length >= 2) {
    const sinDesarrollo = elegidos.filter(({ clave }) => clave && delFormato.has(clave) && clave !== 'oferta_economica' && !new RegExp(NOMBRES.find(([k]) => k === clave)![2].source, 'i').test(cuerpo));
    const sinPuntaje = [...new Set(apartados.map((a) => a.clave))].filter((k) => delFormato.has(k) && !new RegExp(NOMBRES.find(([x]) => x === k)![2].source, 'i').test(cap.bases.slice(Math.max(0, cuadroEnElCapitulo))));
    if (sinDesarrollo.length + sinPuntaje.length > 0) {
      const partes = [
        ...sinDesarrollo.map(({ f }) => `«${f.nombre}» tiene ${f.puntos} puntos en el cuadro y no se desarrolla: no se sabe qué se evalúa ni cómo se acredita`),
        ...sinPuntaje.map((k) => `«${NOMBRE.get(k)}» se desarrolla en el capítulo y no está en el cuadro: no se sabe cuánto vale`),
      ];
      fuera.push({
        id: 'regla-cuadro-y-desarrollo',
        tipo: 'inconsistencia',
        severidad: 'alto',
        titulo: 'El cuadro resumen y el desarrollo de los factores no coinciden',
        posicion: sinDesarrollo[0]?.f.inicio ?? enTexto(apartadoDe(sinPuntaje[0])[0]),
        enLasBases: sinDesarrollo.length ? sinDesarrollo.map(({ f }) => f.fila).join('; ') : literal(cap.bases, apartadoDe(sinPuntaje[0])[0].inicio, apartadoDe(sinPuntaje[0])[0].inicio + 220),
        analisis: `Cada factor debe estar en los dos sitios, con el mismo puntaje:\n${comoLista(partes)}`,
        norma: `${FORMATO}; ${REGLAMENTO}, artículo 73`,
        solicitud: 'Se solicita que cada factor del cuadro resumen tenga su evaluación, su acreditación y su metodología de puntaje, y que todo factor desarrollado figure en el cuadro.',
        paraLaEntidad: 'Completar o retirar lo que falta, de modo que el cuadro y el desarrollo tengan los mismos factores y puntajes.',
      });
    }
  }
  const veces = new Map<FactorDeLaMatriz, FactorDelCuadro[]>();
  for (const { f, clave } of elegidos) if (clave && clave !== 'mejoras') veces.set(clave, [...(veces.get(clave) ?? []), f]);
  for (const [clave, fs] of veces) {
    if (fs.length < 2 || fs.some((f) => f.porItem || /[ÍI]TEM|CUADRO|PAQUETE|LOTE/i.test(f.nombre))) continue;
    fuera.push({
      id: `regla-factor-repetido-${clave}`,
      tipo: 'inconsistencia',
      severidad: 'alto',
      titulo: `«${NOMBRE.get(clave)}» está ${fs.length} veces en el cuadro de factores`,
      posicion: fs[1].inicio,
      enLasBases: fs.map((f) => f.fila).join('; '),
      analisis: 'El mismo mérito no puede puntuarse dos veces. Repetido, no se sabe cuál de los puntajes vale y el factor pesa más de lo que el formato le reconoce.',
      norma: `${FORMATO}; ${REGLAMENTO}, artículo 73`,
      solicitud: `Se solicita dejar una sola vez el factor «${NOMBRE.get(clave)}», con su puntaje, y ajustar el cuadro resumen.`,
      paraLaEntidad: 'Dejar una sola fila para el factor y redistribuir lo que sobre.',
    });
  }

  // 8. Los tramos, contra lo que ya exige el requerimiento.
  fuera.push(...reglasDeLosTramos({ capitulos, apartados, cap, elegidos: elegidos.flatMap((x) => (x.clave ? [x.clave] : [])), completo }));

  // 9. El umbral del personal clave, en los formatos que lo fijan.
  const personal = apartadoDe('experiencia_personal')[0];
  if (personal && /50\s*%\s+o\s+m[áa]s\s+del\s+n[úu]mero/i.test(cap.estandar)) {
    const m = personal.texto.match(/(\d{1,3})\s*%\s+o\s+m[áa]s\s+del\s+n[úu]mero\s+de\s+personas/i);
    if (m && Number(m[1]) !== 50) {
      fuera.push({
        id: 'regla-mitad-del-personal-clave',
        tipo: 'modificacion_indebida',
        severidad: 'alto',
        titulo: `El puntaje por el personal clave se da desde el ${m[1]} %, y las bases estándar lo fijan en el 50 %`,
        posicion: enTexto(personal, m.index),
        enLasBases: literal(personal.texto, m.index ?? 0, (m.index ?? 0) + 160),
        enElEstandar: 'Si el 50 % o más del número de personas consideradas en el listado del personal clave supera el requisito de experiencia específica: […] puntos.',
        analisis: `El formato fija el porcentaje y solo deja completar los cargos y los puntos. Con el ${m[1]} %, un postor que las bases estándar premian con el puntaje máximo recibe menos.`,
        norma: `${OBLIGATORIAS}; ${FORMATO}`,
        solicitud: 'Se solicita restituir el umbral del 50 % o más del personal clave previsto en las bases estándar.',
        paraLaEntidad: 'Volver al 50 % o más, que no es un campo editable del formato.',
        precedentes: PRECEDENTES_DE_FACTORES.mitadDelPersonal,
      });
    }
  }

  // 10. La experiencia adicional del postor: más que lo pedido para
  //     calificar y no más de tres veces la cuantía.
  const postor = apartadoDe('experiencia_postor')[0];
  if (postor && /TRES\s+VECES\s+LA\s+CUANT|tres\s+veces\s+la\s+cuant/i.test(cap.estandar)) {
    const plano = plegarConLongitud(postor.texto);
    const e = plano.search(/equivalente\s+a/);
    const [pedido] = e < 0 ? [] : importes(plano, e, e + 120);
    const cuantia = cuantiaDeclarada(plegarConLongitud(texto));
    if (pedido && cuantia && comparar(pedido.valor, por(cuantia.valor, exacto(3))) > 0) {
      fuera.push({
        id: 'regla-experiencia-adicional-excesiva',
        tipo: 'restriccion_injustificada',
        severidad: 'critico',
        titulo: 'La experiencia adicional del postor supera tres veces la cuantía',
        posicion: enTexto(postor, e),
        enLasBases: literal(postor.texto, Math.max(0, e - 60), pedido.fin + 40),
        enElEstandar: 'Un monto que debe superar el requerido como requisito de calificación y no ser superior a tres veces la cuantía de la contratación o del ítem.',
        analisis: `Se piden ${enSoles(pedido.valor)} para el puntaje máximo. La cuantía es de ${enSoles(cuantia.valor)} y tres veces la cuantía son ${enSoles(por(cuantia.valor, exacto(3)))}.`,
        norma: `${FORMATO}; ${OBLIGATORIAS}`,
        solicitud: `Se solicita reducir el monto de la experiencia adicional a ${enSoles(por(cuantia.valor, exacto(3)))} como máximo, que es tres veces la cuantía.`,
        paraLaEntidad: 'Fijar un monto mayor que el requisito de calificación y no superior a tres veces la cuantía, y revisar los tramos.',
      });
    }
  }

  // 11. Los factores de la Ley N° 27470 dentro de «Mejoras».
  const mejora = apartadoDe('mejoras').find((a) => /valores?\s+nutricional|condici[óo]n(?:es)?\s+de\s+procesamiento|componentes?\s+nacional|preferencia\s+de\s+los\s+consumidores/i.test(a.texto));
  if (mejora && /vaso\s+de\s+leche/i.test(texto.slice(0, 60_000))) {
    fuera.push({
      id: 'regla-vaso-de-leche-en-mejoras',
      tipo: 'modificacion_indebida',
      severidad: 'critico',
      titulo: 'Los factores del Programa del Vaso de Leche están dentro de «Mejoras»',
      posicion: enTexto(mejora),
      enLasBases: literal(mejora.texto, 0, 320),
      analisis: 'Los valores nutricionales, las condiciones de procesamiento, el porcentaje de componentes nacionales y la preferencia de los consumidores son factores que exige la ley, cada uno con su puntaje. Como parte de las mejoras parecen facultativos y no se distingue cuánto vale cada uno.',
      norma: 'Ley N° 27470, artículo 4, numeral 4.1; bases estándar del Programa del Vaso de Leche — cuadro resumen',
      solicitud: 'Se solicita desarrollar cada factor de la Ley N° 27470 de forma independiente, con su metodología y su puntaje, fuera del factor «Mejoras».',
      paraLaEntidad: 'Separar los cuatro factores de la Ley N° 27470, cada uno con su fila en el cuadro.',
      precedentes: PRECEDENTES_DE_FACTORES.vasoDeLeche,
    });
  }
  // La revisión del modelo cita el desarrollo del factor, y la regla, su
  // fila del cuadro: sin esto, lo mismo salía dos veces (prueba con IA del
  // 28/12/2026, «Gestión de riesgos» en unas bases de servicios).
  return fuera.map((i) => {
    if (i.posicion < cuadro.inicio) return i;
    const suyos = elegidos
      .filter(({ f }) => i.enLasBases.includes(f.fila))
      .map(({ f }) => cuerpo.search(new RegExp(f.nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'))))
      .filter((x) => x >= 0)
      .map((x) => cap.desde + x);
    return suyos.length ? { ...i, otras: [...(i.otras ?? []), ...suyos] } : i;
  });
}

const DE_LOS_TRAMOS: Array<{ clave: FactorDeLaMatriz; que: string; precedentes: PrecedenteFijo[] }> = [
  { clave: 'plazo_entrega', que: 'el plazo de entrega', precedentes: PRECEDENTES_DE_FACTORES.plazo },
  { clave: 'plazo_prestacion', que: 'el plazo de prestación', precedentes: PRECEDENTES_DE_FACTORES.plazo },
  { clave: 'garantia', que: 'la garantía comercial', precedentes: [] },
  { clave: 'capacitacion_entidad', que: 'la capacitación', precedentes: PRECEDENTES_DE_FACTORES.capacitacion },
  { clave: 'experiencia_personal', que: 'la experiencia del personal clave', precedentes: PRECEDENTES_DE_FACTORES.experienciaDelPersonal },
];

function reglasDeLosTramos(o: { capitulos: CapituloDeLasBases[]; apartados: DesarrolloDelFactor[]; cap: CapituloDeLasBases; elegidos: FactorDeLaMatriz[]; completo: boolean }): Incumplimiento[] {
  const fuera: Incumplimiento[] = [];
  for (const { clave, que, precedentes } of DE_LOS_TRAMOS) {
    if (!o.elegidos.includes(clave)) continue;
    const suyos = o.apartados.filter((a) => a.clave === clave);
    for (const [i, a] of suyos.entries()) {
      const tramos = tramosDePuntaje(a.texto);
      const plazo = clave.startsWith('plazo');
      const exige = loQueExigeElRequerimiento(o.capitulos, plazo ? tramos : []);
      const enMeses = tramos[0]?.unidad === 'meses';
      const linea = plazo || clave === 'garantia' ? loQueDaElMinimo(a.texto) : null;
      const leido =
        plazo ? exige.plazo : clave === 'garantia' ? (exige.garantia === null ? null : enMeses ? exige.garantia : exige.garantia / 12) : clave === 'capacitacion_entidad' ? exige.horas : exige.anos;
      const unidad = plazo ? 'dias' : clave === 'garantia' ? (enMeses ? 'meses' : 'anos') : clave === 'capacitacion_entidad' ? 'horas' : 'anos';
      // Si el requerimiento no se deja leer, vale el que el propio factor dice.
      const minimo = leido ?? (linea?.unidad === unidad ? linea.valor : null);
      // Las horas pueden ser fijas y puntuarse las personas; y el mismo
      // factor puede estar desarrollado para dos ítems: ahí no se compara.
      const comparables = tramos.filter((t) => t.unidad === unidad);
      const defectos = defectosDeLosTramos(comparables, suyos.length === 1 ? minimo : null, plazo);
      if (linea?.puntos) defectos.unshift({ tipo: 'premia_el_minimo', texto: `«${linea.frase}» da puntaje por cumplir lo que ya exige el requerimiento; en las bases estándar esa línea vale 0 puntos${comparables.some((t) => t.puntos === linea.puntos) ? `. Si esos ${linea.puntos} puntos son el total del factor, están en el lugar equivocado` : ''}` });
      if (defectos.length > 0) {
        const premia = defectos.some((d) => d.tipo === 'premia_el_minimo');
        fuera.push({
          id: `regla-tramos-${clave}${i ? `-${i + 1}` : ''}`,
          tipo: premia ? 'modificacion_indebida' : 'inconsistencia',
          severidad: premia ? 'alto' : 'medio',
          titulo: premia
            ? `Se da puntaje por ${que} sin mejorar lo que ya exige el requerimiento`
            : defectos.some((d) => d.tipo === 'sin_puntaje')
              ? `Los tramos de ${que} dejan sin puntaje mejoras sobre lo mínimo`
              : `Los tramos de ${que} ${defectos[0].tipo === 'hueco' ? 'dejan valores sin puntaje' : 'se superponen'}`,
          posicion: o.cap.desde + a.inicio + (comparables[0]?.inicio ?? 0),
          enLasBases: [...comparables.map((t) => t.frase), ...(linea?.puntos ? [linea.frase] : [])].join('; '),
          ...(linea?.puntos ? { enElEstandar: `Plazo ${plazo ? 'máximo' : 'mínimo'} previsto en el requerimiento: [0] puntos` } : {}),
          analisis: `Un factor premia lo que supera el requerimiento, y cada valor posible debe tener un solo puntaje. Aquí:\n${comoLista(defectos.map((d) => d.texto))}`,
          norma: `Bases estándar — factor «${NOMBRE.get(clave)}»; ${REGLAMENTO}, artículo 73`,
          solicitud: `Se solicita corregir los tramos de ${que} para que empiecen justo por encima de lo que exige el requerimiento, sin saltos ni superposiciones, y para que cumplir solo lo mínimo no dé puntaje.`,
          paraLaEntidad: `Rehacer los tramos de ${que} desde el mínimo del requerimiento${suyos.length === 1 && minimo !== null ? ` (${cuanto(minimo, unidad)})` : ''}: el primer tramo empieza donde ese mínimo termina, y cada uno sigue al anterior.`,
          precedentes,
        });
      }
      // Lo que el capacitador puede tener, según la advertencia del formato.
      if (clave === 'capacitacion_entidad' && /experiencia\s+no\s+mayor\s+de\s+dos/i.test(o.cap.estandar)) {
        const sinAviso = a.texto.replace(/Las\s+calificaciones\s+del\s+capacitador\s+que\s+se\s+pueden\s+requerir[\s\S]{0,420}?contratad[oa]s?\.?/gi, (m) => ' '.repeat(m.length));
        const plano = plegarConLongitud(sinAviso);
        const m = plano.match(/(?:capacitador|expositor|instructor|ponente|docente)\w*[^;]{0,260}?(?:\b0*([3-9]|1\d)\s*\)?\s*anos?\b|\b(maestria|magister|doctorado|grado\s+de\s+maestro)\b)/);
        if (m) {
          const at = m.index ?? 0;
          fuera.push({
            id: 'regla-perfil-del-capacitador',
            tipo: 'restriccion_injustificada',
            severidad: 'alto',
            titulo: m[1] ? `Al capacitador se le piden ${m[1]} años de experiencia, y el máximo es dos` : 'Al capacitador se le pide un grado mayor que el que permiten las bases estándar',
            posicion: o.cap.desde + a.inicio + at,
            enLasBases: literal(a.texto, at, at + m[0].length),
            enElEstandar: 'Las calificaciones del capacitador que se pueden requerir son el grado académico de bachiller o título profesional, así como, de ser el caso, experiencia no mayor de dos años, vinculada a la materia de la capacitación.',
            analisis: 'Las bases estándar limitan lo que se puede pedir a quien dictará la capacitación. Pedir más encarece la oferta y puede dejar sin puntaje a quien cumple el formato.',
            norma: `Bases estándar — factor «${NOMBRE.get(clave)}», advertencia sobre el perfil del capacitador`,
            solicitud: 'Se solicita ajustar el perfil del capacitador a lo que permiten las bases estándar: bachiller o título profesional y, de ser el caso, no más de dos años de experiencia.',
            paraLaEntidad: 'Pedir bachiller o título profesional y, si hace falta, hasta dos años de experiencia en la materia.',
          });
        }
      }
      if (clave === 'garantia' && i === 0 && o.completo && exige.sinGarantia && comparables.length > 0) {
        fuera.push({
          id: 'regla-garantia-sin-minimo',
          tipo: 'por_precisar',
          severidad: 'alto',
          titulo: 'Se puntúa la garantía comercial y el requerimiento no fija un período mínimo',
          posicion: o.cap.desde + a.inicio + comparables[0].inicio,
          enLasBases: comparables.map((t) => t.frase).join('; '),
          enElEstandar: 'Se evalúa en función al tiempo de garantía comercial ofertada, el cual debe superar el tiempo mínimo de garantía exigido en el requerimiento.',
          analisis: 'El factor premia lo que supera la garantía mínima del requerimiento. Si el requerimiento no la fija, no hay con qué comparar y todos los tramos pueden discutirse.',
          norma: `Bases estándar — factor «${NOMBRE.get(clave)}»; ${REGLAMENTO}, artículo 73`,
          solicitud: 'Se solicita precisar en el requerimiento el período mínimo de garantía comercial y ajustar los tramos del factor para que empiecen por encima de él.',
          paraLaEntidad: 'Fijar en el requerimiento el período mínimo y desde cuándo se cuenta, y revisar los tramos con ese dato.',
        });
      }
    }
  }
  return fuera;
}

/** Qué cubre cada regla, para no repetir lo que diga la revisión del modelo. */
export const TEMAS_DE_LA_MATRIZ: Array<[RegExp, RegExp]> = [
  [/^regla-factor-no-permitido/, /no\s+(?:est[áa]\s+)?(?:previst|contemplad|permitid|prev[ée]|contempla)|ajeno/i],
  [/^regla-tope-de/, /m[áa]xim|tope|exced|supera/i],
  [/^regla-evaluador/, /jurado|comit[ée]|evaluador/i],
  [/^regla-guia/, /gu[íi]a|nivel|solidez/i],
  [/^regla-minimo-de-factores/, /dos\s+factores|m[íi]nimo/i],
  [/^regla-bim/, /\bbim\b|\bbep\b/i],
  [/^regla-cuadro-y-desarrollo/, /cuadro|desarroll/i],
  [/^regla-factor-repetido/, /repet|duplic|dos\s+veces/i],
  [/^regla-tramos/, /tramo|rango|intervalo|puntaj|m[íi]nim|escala/i],
  [/^regla-perfil-del-capacitador/, /capacitador|expositor|perfil/i],
  [/^regla-garantia-sin/, /garant[íi]a/i],
  [/^regla-mitad/, /50|porcentaje|umbral/i],
  [/^regla-experiencia-adicional/, /tres\s+veces|cuant[íi]a|monto/i],
  [/^regla-vaso-de-leche-en/, /mejora|nutricional|27470/i],
];

// ───────────── La tabla de los factores ─────────────

export type ResultadoDelFactor =
  | 'Conforme'
  | 'Incumplimiento normativo'
  | 'Inconsistencia'
  | 'Factor obligatorio omitido'
  | 'Factor no permitido'
  | 'Evaluador incompatible'
  | 'Requiere sustento o precisión'
  | 'Sin revisar';

export interface FilaDeFactor {
  nombre: string;
  /** Los puntos de las bases; null si el factor falta. */
  puntos: number | null;
  caracter: 'Obligatorio' | 'Facultativo' | 'Obligatorio si se usa BIM' | 'No previsto';
  maximo?: number;
  minimo?: number;
  evaluador?: 'Jurado' | 'Comité o jurado';
  resultado: ResultadoDelFactor;
  /** Los hallazgos que lo tocan. */
  hallazgos: string[];
}

const CARACTER = { obligatorio: 'Obligatorio', facultativo: 'Facultativo', si_usa_bim: 'Obligatorio si se usa BIM' } as const;

function resultadoDe(hs: HallazgoBases[], revisado: boolean): ResultadoDelFactor {
  if (hs.some((h) => h.id.startsWith('regla-factor-no-permitido'))) return 'Factor no permitido';
  if (hs.some((h) => /^regla-(?:jurado|evaluador-incompatible)/.test(h.id))) return 'Evaluador incompatible';
  if (hs.length === 0) return revisado ? 'Conforme' : 'Sin revisar';
  const pesan = hs.filter((h) => !['por_sustentar', 'por_precisar'].includes(h.tipo) && h.paraElProveedor.tipo === 'observacion');
  if (pesan.length === 0) return 'Requiere sustento o precisión';
  return pesan.every((h) => h.tipo === 'inconsistencia') ? 'Inconsistencia' : 'Incumplimiento normativo';
}

/**
 * Cada factor de las bases, con lo que dice el formato y el resultado de la
 * revisión. «Conforme» solo si el capítulo se revisó entero.
 */
export function tablaDeFactores(o: { cuadro: CuadroResumen | null; estandar: string; hallazgos: HallazgoBases[]; revisado: boolean }): FilaDeFactor[] {
  const formato = matrizDelFormato(o.estandar);
  if (!o.cuadro || formato.length === 0) return [];
  const delFormato = new Map(formato.map((f) => [f.clave, f]));
  const elegidos = o.cuadro.factores.filter((f) => f.puntos !== null);
  const suyos = o.hallazgos.filter((h) => /EVALUACI/i.test(h.capitulo));
  /** De qué factores trata: los del título y, si no nombra ninguno, el de su cita si es uno solo. */
  const factoresDe = (h: HallazgoBases): string[] => {
    const nombres = (t: string) => elegidos.filter((f) => t.toUpperCase().includes(f.nombre.toUpperCase()) || (factorPorSuNombre(f.nombre) && factoresNombrados(t).includes(factorPorSuNombre(f.nombre)!))).map((f) => f.nombre);
    if (/^regla-(?:evaluador|guia|cuadro-y)/.test(h.id)) return nombres(h.enLasBases);
    const delTitulo = nombres(h.titulo);
    if (delTitulo.length) return delTitulo;
    const deLaCita = nombres(h.enLasBases);
    return deLaCita.length === 1 ? deLaCita : [];
  };
  const porFactor = suyos.map((h) => ({ h, de: factoresDe(h) }));
  const fila = (f: FactorDelCuadro): FilaDeFactor => {
    const clave = factorPorSuNombre(f.nombre);
    const x = clave ? delFormato.get(clave) : undefined;
    const hs = porFactor.filter((y) => y.de.includes(f.nombre)).map((y) => y.h);
    return {
      // «CAPACIDAD TÉCNICA Y PROFESIONAL B.1 EXPERIENCIA…»: el rótulo del grupo sobra.
      nombre: f.nombre.replace(/^.*\b[A-Z]\.\d\.?\s+(?=\S)/, ''),
      puntos: f.puntos,
      caracter: x ? CARACTER[x.caracter] : 'No previsto',
      // En la licitación abreviada de bienes homologados la oferta económica
      // llega a 70: el tope lo dice su propia regla, con esa excepción.
      ...(x?.maximo !== undefined && !(clave === 'oferta_economica' && /setenta\s*\(70\)/i.test(o.estandar)) ? { maximo: x.maximo } : {}),
      ...(x?.minimo !== undefined ? { minimo: x.minimo } : {}),
      ...(x?.evaluador ? { evaluador: x.evaluador === 'jurado' ? ('Jurado' as const) : ('Comité o jurado' as const) } : {}),
      resultado: resultadoDe(hs, o.revisado),
      hallazgos: hs.map((h) => h.id),
    };
  };
  const omitidos = suyos
    .filter((h) => h.tipo === 'omision' && /^regla-(?:bim-omitido|factores-vaso|minimo-(?!de-factores))/.test(h.id))
    .flatMap((h) =>
      formato
        .filter((f) => f.caracter !== 'facultativo' && !elegidos.some((e) => factorPorSuNombre(e.nombre) === f.clave) && h.titulo.toUpperCase().includes(NOMBRES.find(([k]) => k === f.clave)![1].toUpperCase().replace(/^PORCENTAJE /, '')))
        .map((f): FilaDeFactor => ({ nombre: f.nombre, puntos: null, caracter: CARACTER[f.caracter], ...(f.minimo !== undefined ? { minimo: f.minimo } : {}), resultado: 'Factor obligatorio omitido', hallazgos: [h.id] })),
    );
  return [...elegidos.map(fila), ...omitidos];
}

const factoresNombrados = (t: string) => {
  const mayus = t.toUpperCase();
  return NOMBRES.filter(([k, , re]) => (k === 'capacitacion_entidad' ? /CAPACITACI[ÓO]N(?!\s+DEL)/.test(mayus) : re.test(mayus))).map(([k]) => k);
};
