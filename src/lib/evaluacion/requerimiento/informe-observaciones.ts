/**
 * El Word de las observaciones al requerimiento: solo las que el usuario
 * seleccionó (reunión con César del 27/11/2026: «selecciono las que
 * quiero… y descargo el Word»).
 *
 * La forma y el contenido son los de su documento 32 (28/12/2026): la
 * carátula, siete columnas y, en «Observación», el análisis entero por
 * apartados —Texto observado, Observación y consecuencia, Artículo y norma
 * que se vulnera, Posible vicio de nulidad, Comprobado contra la norma,
 * Dice / Debe decir y Decide el área usuaria—. Ya no van «Referencia»,
 * «Sustento fáctico», «Sustento jurídico» ni «Solicitud». Aquí no se resume
 * ni se reescribe nada: se traslada lo que la evaluación dejó.
 *
 * El proyecto de informe de la DEC lleva este mismo pliego como anexo
 * (`informe-de-la-dec.ts`).
 *
 * César, documento 24 (14/12/2026): la última columna «solo hace referencia
 * a los artículo de la Ley 32069 y su Reglamento, sin traer a colación […]
 * pronunciamientos, opiniones, resoluciones de tribunal…». Ahora los trae,
 * resumidos y separados de las normas. Las consultas van en su propio cuadro.
 */
import type { BloqueDePliego, Pieza, PiezaPliego } from '@/lib/documentos/piezas';
import { FORMATO_DOCUMENTO, piezasADocx } from '@/lib/documentos/word';
import type { HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { rangoDe } from '@/lib/evaluacion/bases/fuentes';
import type { Mejora } from '@/lib/evaluacion/mejora/tipos';
import { esConsulta } from './consultas';
import { discrepanciaEnTexto, unirDiscrepancias } from './discrepancias';
import { NOMBRE_VEREDICTO, separarFundamento, type CaratulaDelWord, type ContrasteDeObservacion } from './observaciones';

const NO_CORRESPONDE = 'No corresponde';
const SEVERIDAD: Record<string, string> = { critico: 'Crítico', alto: 'Alto', medio: 'Medio', bajo: 'Bajo' };

/** Una observación con lo que la rodea en la evaluación: su contraste y su corrección. */
export type ObservacionParaElWord = HallazgoDeAuditoria & {
  contraste?: ContrasteDeObservacion;
  mejora?: Mejora;
  /** El usuario editó lo que se pide después de generarse la corrección: manda lo suyo. */
  propuestaEditada?: boolean;
};

const oNo = (t: string | undefined) => (t && t.trim() ? t.trim() : NO_CORRESPONDE);
const punto = (t: string) => (/[.!?»)]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`);
const texto = (t: string, extra: Partial<Extract<BloqueDePliego, { clase: 'texto' }>> = {}): BloqueDePliego => ({ clase: 'texto', texto: t, ...extra });

function fechaLarga(iso?: string): string {
  const d = iso ? new Date(`${iso}T12:00:00`) : new Date();
  return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
}

type Fundamento = { norma: string; articulo?: string };

/** Un precedente trae su criterio («Pronunciamiento del OECE: …»); una norma, a lo más su artículo. */
const esPrecedente = (f: Fundamento) => !!f.articulo && !/^(Ley|Reglamento|art[íi]culo|numeral|literal|inciso)\b/i.test(f.articulo);

/** «Reglamento: exige que…»: una norma con lo que dice sobre el punto. */
const criterioDeLaNorma = (f: Fundamento) => /^(?:Ley|Reglamento)[^:]{0,40}:\s*(.+)$/is.exec(f.articulo ?? '')?.[1]?.trim();

const nombreDeLaNorma = (f: Fundamento) => (f.articulo && !esPrecedente(f) && !criterioDeLaNorma(f) ? `${f.norma}, ${f.articulo}` : f.norma).trim().replace(/[.;\s]+$/, '');

/** «numeral 44.6 del…» abre párrafo: «Numeral 44.6 del…». */
const enMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** El fundamento en el orden de César: lo que ya estaba antes, primero dentro de cada rango. */
function enJerarquia(h: HallazgoDeAuditoria): Fundamento[] {
  return (h.fundamento_normativo ?? [])
    .map((f, i) => ({ f, i, rango: rangoDe(esPrecedente(f) ? `${f.articulo!.split(':')[0]} ${f.norma}` : nombreDeLaNorma(f)) }))
    .sort((a, b) => a.rango - b.rango || a.i - b.i)
    .map((x) => x.f);
}

/**
 * «El numeral 44.6 del artículo 44 del Reglamento» y «Reglamento de la Ley
 * N° 32069 (D. S. N° 009-2025-EF), numeral 44.6» son la misma norma. Sin
 * artículo o numeral que comparar, vale el nombre completo.
 */
function claveDeLaNorma(nombre: string): string {
  const t = nombre.toLowerCase();
  const cuerpo = /reglamento/.test(t) ? 'reglamento' : /\bley\b/.test(t) && !/directiva|bases/.test(t) ? 'ley' : '';
  const leyes = Array.from(t.matchAll(/ley n[.°º ]*\s*(\d+)/g), (m) => m[1]);
  if (!cuerpo || leyes.some((n) => n !== '32069') || /directiva|bases est/.test(t)) return t;
  const sinNumeros = t.replace(/\(?(?:decreto supremo|d\.?\s?s\.?)[^,;)]*\)?/g, '').replace(/ley n[.°º ]*\s*\d+/g, '');
  const numerales = Array.from(sinNumeros.matchAll(/(?<![\d.])(\d{1,3}\.\d{1,2})(?![\d])/g), (m) => m[1]).sort();
  const articulos = Array.from(sinNumeros.matchAll(/art[íi]culos?\s+(\d{1,3})/g), (m) => m[1]).sort();
  const literales = Array.from(sinNumeros.matchAll(/(?:literal|inciso)\s+([a-zñ])\b/g), (m) => m[1]).sort();
  if (!numerales.length && !articulos.length) return t;
  // El artículo sale del numeral: «numeral 44.6» y «numeral 44.6 del artículo 44» son lo mismo.
  const deNumerales = new Set(numerales.map((n) => n.split('.')[0]));
  return [cuerpo, ...articulos.filter((a) => !deNumerales.has(a)), ...numerales, ...literales].join('|');
}

/** Las normas y las fuentes de una observación, sin repetir y separadas. */
export function resumenDeFuentes(h: HallazgoDeAuditoria): { normas: string[]; precedentes: string[] } {
  const unicos = (fs: Fundamento[], clave: (n: string) => string) => {
    const vistas = new Set<string>();
    return fs
      .map(nombreDeLaNorma)
      .filter((n) => n && !vistas.has(clave(n)) && vistas.add(clave(n)));
  };
  const todas = enJerarquia(h);
  return {
    normas: unicos(todas.filter((f) => !esPrecedente(f)), claveDeLaNorma),
    precedentes: unicos(todas.filter(esPrecedente), (n) => n.toLowerCase()),
  };
}

/** Cada fuente en su párrafo, con su criterio entero. */
function desarrolloDeFuentes(h: HallazgoDeAuditoria): string {
  const claveDe = (f: Fundamento) => (esPrecedente(f) ? nombreDeLaNorma(f).toLowerCase() : claveDeLaNorma(nombreDeLaNorma(f)));
  const todas = enJerarquia(h);
  // La norma sin comentario sobra si ya va con lo que dice sobre el punto.
  const vistas = new Set(todas.filter((f) => esPrecedente(f) || criterioDeLaNorma(f)).map(claveDe));
  const parrafos: string[] = [];
  for (const f of todas) {
    const nombre = enMayuscula(nombreDeLaNorma(f));
    if (!nombre) continue;
    const criterio = esPrecedente(f) ? (f.articulo ?? '').replace(/^[^:]{0,60}:\s*/, '') : criterioDeLaNorma(f);
    const linea = criterio ? `**${nombre}:** ${punto(criterio.replace(/\s*\n+\s*/g, ' '))}` : punto(nombre);
    // La misma norma se repite solo si dice algo distinto.
    const clave = criterio ? linea.toLowerCase() : claveDe(f);
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    parrafos.push(linea);
  }
  return parrafos.join('\n');
}

/** El texto del requerimiento, tal cual; si es una omisión, lo que falta. */
export function textoObservado(h: HallazgoDeAuditoria): string {
  const t = h.extracto_literal.trim();
  if (!t) return 'No figura en el requerimiento.';
  return /^\(omisi[óo]n\)/i.test(t) ? `No figura en el requerimiento: ${t.replace(/^\(omisi[óo]n\)\s*/i, '')}` : t;
}

/**
 * Lo que resultó de comprobar la observación contra la biblioteca. Las
 * advertencias —citas por verificar, criterios que se contradicen— se
 * conservan: nada pendiente se presenta como verificado.
 */
function comprobadoContraLaNorma(h: ObservacionParaElWord): string {
  const m = h.mejora;
  const partes: string[] = [];
  if (m?.motivo.trim()) partes.push(punto(m.motivo));
  if (m?.veredicto === 'descartar') partes.push('La normativa consultada no respalda modificar el requerimiento en este punto.');
  if (h.contraste) partes.push(`**${NOMBRE_VEREDICTO[h.contraste.veredicto]}.** ${punto(h.contraste.explicacion)}`);
  if (m?.avisos.length) partes.push(`**Citas pendientes de verificación:** ${m.avisos.map((a) => a.cita).join('; ')}.`);
  // Los criterios que se contradicen van los dos, con el que se aplica
  // (César, respuesta 3 al doc 18).
  for (const d of unirDiscrepancias(h.discrepancias, h.contraste?.discrepancia ? [h.contraste.discrepancia] : [])) partes.push(discrepanciaEnTexto(d));
  return partes.join('\n');
}

/** La corrección vigente: la última que generó A-LexIA o la que escribió el usuario. */
export function propuestaVigente(h: ObservacionParaElWord): { dice: string; debeDecir: string } | null {
  const m = h.mejora;
  if (m && !h.propuestaEditada) {
    if (m.veredicto === 'descartar') return null;
    if (m.textoMejorado.trim()) return { dice: m.textoOriginal.trim() || textoObservado(h), debeDecir: m.textoMejorado.trim() };
  }
  return h.recomendacion.trim() ? { dice: textoObservado(h), debeDecir: h.recomendacion.trim() } : null;
}

/**
 * Los controles por código cuentan los precedentes en su descripción y los
 * llevan también como norma. En la misma celda se leían dos veces.
 */
const sinPrecedentesRepetidos = (h: ObservacionParaElWord): ObservacionParaElWord =>
  h.fuentes?.length && h.fundamento_normativo?.some((f) => h.fuentes!.some((x) => x.numero === f.norma))
    ? { ...h, descripcion: h.descripcion.split(/\n{2,}/).filter((p) => !/^Qué han? resuelto [^\n]*:/.test(p)).join('\n\n') }
    : h;

/** La columna «Observación», con los apartados de César en su orden. */
export function apartadosDeLaObservacion(h: ObservacionParaElWord): BloqueDePliego[] {
  const { descripcion, competencia, nulidad } = separarFundamento(sinPrecedentesRepetidos(h));
  const titulo = punto(h.titulo);
  const fuentes = desarrolloDeFuentes(h);
  const comprobado = comprobadoContraLaNorma(h);
  const propuesta = propuestaVigente(h);
  const decide = !h.propuestaEditada && h.mejora?.veredicto === 'decide_area' ? h.mejora.decisionPendiente?.trim() : '';
  return [
    texto(textoObservado(h), { rotulo: 'Texto observado', literal: true }),
    texto([descripcion.toLowerCase().startsWith(h.titulo.trim().toLowerCase()) ? '' : titulo, descripcion, competencia ? `Efecto en la competencia: ${punto(competencia)}` : ''].filter(Boolean).join('\n'), {
      rotulo: 'Observación y consecuencia',
      raya: true,
    }),
    ...(fuentes ? [texto(fuentes, { rotulo: 'Artículo y norma que se vulnera', raya: true })] : []),
    ...(nulidad
      ? [
          texto(
            [
              `**Disposición:** ${punto(nulidad.disposicion)}`,
              `**Acto afectado:** ${punto(nulidad.acto)}`,
              `**Incidencia:** ${punto(nulidad.incidencia)}`,
              // César, doc 18: se advierte y nunca se declara.
              '**Evaluación de la autoridad competente:** Corresponde a la autoridad competente determinar si se configura el vicio, conforme al artículo 70 de la Ley N° 32069. Esta advertencia no declara la nulidad.',
            ].join('\n'),
            { rotulo: 'Posible vicio de nulidad', raya: true },
          ),
        ]
      : []),
    ...(comprobado ? [texto(comprobado, { rotulo: 'Comprobado contra la norma', raya: true })] : []),
    ...(propuesta ? [{ clase: 'comparacion' as const, ...propuesta }] : []),
    ...(decide ? [texto(punto(decide), { rotulo: 'Decide el área usuaria' })] : []),
  ];
}

const ubicacion = (h: HallazgoDeAuditoria, criticidad = ''): BloqueDePliego[][] => {
  const u = h.ubicacion_detalle;
  return [
    [texto(oNo(u?.capitulo), { literal: true }), ...(criticidad ? [texto(criticidad, { negrita: true })] : [])],
    [texto(oNo(u?.numeral), { literal: true })],
    [texto(oNo(u?.literal), { literal: true })],
    [texto(oNo(u?.pagina), { literal: true })],
  ];
};

/**
 * Los anchos de César, con un ajuste que él mismo pide en su regla i) (sin
 * «fragmentación de palabras por insuficiente ancho»): en Arial 10
 * «Numeral» en negrita no cabe en 1,4 cm, ni «ESPECIFICACIONES» en 3,3. El
 * total sigue siendo 26,7 cm.
 */
const COLUMNAS_DE_UBICACION = [
  { titulo: 'N.°', cm: 0.9, alineacion: 'centro' as const },
  { titulo: 'Capítulo o sección', cm: 3.8, alineacion: 'izquierda' as const },
  { titulo: 'Numeral', cm: 1.7, alineacion: 'centro' as const },
  { titulo: 'Literal', cm: 1.4, alineacion: 'centro' as const },
  { titulo: 'Página', cm: 1.4, alineacion: 'centro' as const },
];

/** En un Word sin las marcas de página que deja Word al guardar. */
export const NOTA_DE_PAGINAS =
  'La página se calculó a partir del documento Word y puede variar en una, según el equipo en que se abra. El capítulo, el numeral y el literal son los del documento.';

function columnaDeNormas(h: HallazgoDeAuditoria): BloqueDePliego[] {
  const { normas, precedentes } = resumenDeFuentes(h);
  if (!normas.length && !precedentes.length) return [texto(NO_CORRESPONDE)];
  const lista = (ts: string[]) => texto(ts.map((t) => `${enMayuscula(t)}.`).join('\n'), { vineta: true });
  return [
    ...(normas.length ? [texto('Disposiciones:', { negrita: true }), lista(normas)] : []),
    ...(precedentes.length ? [texto('Criterios y jurisprudencia:', { negrita: true }), lista(precedentes)] : []),
  ];
}

function tablaDeObservaciones(observaciones: ObservacionParaElWord[], titulo?: string): PiezaPliego['tablas'][number] {
  return {
    titulo,
    columnas: [...COLUMNAS_DE_UBICACION, { titulo: 'Observación', cm: 13.2 }, { titulo: 'Artículo y norma que se vulnera', cm: 4.3, alineacion: 'izquierda' }],
    filas: observaciones.map((h, i) => [[texto(String(i + 1), { negrita: true })], ...ubicacion(h, SEVERIDAD[h.severidad]), apartadosDeLaObservacion(h), columnaDeNormas(h)]),
  };
}

function tablaDeConsultas(consultas: ObservacionParaElWord[], titulo?: string): PiezaPliego['tablas'][number] {
  return {
    titulo,
    columnas: [...COLUMNAS_DE_UBICACION, { titulo: 'Texto materia de consulta', cm: 6.5 }, { titulo: 'Detalle de la consulta', cm: 11 }],
    filas: consultas.map((h, i) => [
      [texto(String(i + 1), { negrita: true })],
      ...ubicacion(h),
      [texto(h.extracto_literal.trim() || 'El requerimiento no lo precisa.', { literal: true })],
      [texto(`**${h.titulo.replace(/[.\s]+$/, '')}.** ${h.descripcion}`)],
    ]),
  };
}

export interface DatosDelPliego {
  denominacion: string;
  /** Las consultas también: van en su propio cuadro. */
  observaciones: ObservacionParaElWord[];
  caratula?: CaratulaDelWord;
  paginasEstimadas?: boolean;
  /** «ANEXO N.° 1», encima del título, cuando acompaña a un informe. */
  anexo?: string;
}

export function piezasDeObservaciones(d: DatosDelPliego): Pieza[] {
  const consultas = d.observaciones.filter(esConsulta);
  const observaciones = d.observaciones.filter((h) => !esConsulta(h));
  const c = d.caratula ?? {};
  const ambas = consultas.length > 0 && observaciones.length > 0;
  return [
    { clase: 'seccion', orientacion: 'horizontal', pliego: true },
    {
      clase: 'pliego',
      titulo: [
        ...(d.anexo ? [d.anexo] : []),
        consultas.length === 0 ? 'OBSERVACIONES AL REQUERIMIENTO' : observaciones.length === 0 ? 'CONSULTAS AL REQUERIMIENTO' : 'CONSULTAS Y OBSERVACIONES AL REQUERIMIENTO',
      ],
      // Los seis campos siempre: el que no se conoce queda en blanco para
      // escribirlo en el Word, y no se inventa (César, doc 32).
      datos: [
        { etiqueta: 'Denominación de la contratación', valor: d.denominacion },
        { etiqueta: 'Entidad', valor: c.entidad?.trim() ?? '' },
        { etiqueta: 'Dirigido a', valor: c.dirigidoA?.trim() ?? '' },
        { etiqueta: 'Elaborado por', valor: c.elaboradoPor?.trim() ?? '' },
        { etiqueta: 'Referencia', valor: c.referencia?.trim() ?? '' },
        { etiqueta: 'Fecha', valor: fechaLarga(c.fecha) },
      ],
      tablas: [
        ...(observaciones.length ? [tablaDeObservaciones(observaciones, ambas ? 'Observaciones' : undefined)] : []),
        ...(consultas.length ? [tablaDeConsultas(consultas, ambas ? 'Consultas' : undefined)] : []),
      ],
      ...(d.paginasEstimadas ? { nota: NOTA_DE_PAGINAS } : {}),
    },
  ];
}

export async function observacionesADocx(d: DatosDelPliego): Promise<Buffer> {
  return piezasADocx(piezasDeObservaciones(d), FORMATO_DOCUMENTO);
}
