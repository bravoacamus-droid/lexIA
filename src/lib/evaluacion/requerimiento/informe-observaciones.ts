/**
 * El Word de las observaciones al requerimiento: solo las que el usuario
 * seleccionó (reunión con César del 27/11/2026: «selecciono las que
 * quiero… y descargo el Word»).
 *
 * La forma es la del pliego de César (modelo de formulación de consultas y
 * observaciones, documento 14; `src/lib/consultas/tipos.ts`): apaisado, una
 * fila por observación con N.°, capítulo, numeral, literal y página —«No
 * corresponde» cuando no hay, nunca en blanco—, el escrito con sus rótulos
 * (Referencia, 1. Sustento fáctico, 2. Sustento jurídico, 3. Solicitud) y
 * la norma que se vulnera. Sin encabezado: cada entidad pone el suyo.
 *
 * César, documento 24 (14/12/2026): la última columna «solo hace referencia
 * a los artículo de la Ley 32069 y su Reglamento, sin traer a colación […]
 * pronunciamientos, opiniones, resoluciones de tribunal, acuerdo de sala
 * plena, informes de vicios de nulidad». Los precedentes estaban, pero solo
 * en el sustento jurídico. Y las consultas van en su propio cuadro.
 */
import type { CeldaCuadro, Pieza } from '@/lib/documentos/piezas';
import { FORMATO_DOCUMENTO, piezasADocx } from '@/lib/documentos/word';
import type { HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { rangoDe } from '@/lib/evaluacion/bases/fuentes';
import { esConsulta } from './consultas';
import { discrepanciaEnTexto, unirDiscrepancias } from './discrepancias';
import { fundamentoCompleto, type CaratulaDelWord, type ContrasteDeObservacion } from './observaciones';

const NO_CORRESPONDE = 'No corresponde';
const SEVERIDAD: Record<string, string> = { critico: 'Crítico', alto: 'Alto', medio: 'Medio', bajo: 'Bajo' };
const SOLICITUD: Record<string, string> = {
  modificar: 'Modificar',
  suprimir: 'Suprimir',
  ampliar: 'Ampliar',
  precisar: 'Precisar',
  incorporar: 'Incorporar',
};

const celda = (texto: string, extra: Partial<CeldaCuadro> = {}): CeldaCuadro => ({ texto, ...extra });
const oNo = (t: string | undefined) => (t && t.trim() ? t.trim() : NO_CORRESPONDE);

function fechaLarga(iso?: string): string {
  const d = iso ? new Date(`${iso}T12:00:00`) : new Date();
  return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Un precedente trae su criterio («Pronunciamiento del OECE: …»); una norma, a lo más su artículo. */
const esPrecedente = (f: { norma: string; articulo?: string }) => !!f.articulo && !/^(Ley|Reglamento|art[íi]culo|numeral|literal|inciso)\b/i.test(f.articulo);

const nombreDeLaNorma = (f: { norma: string; articulo?: string }) =>
  f.articulo && !esPrecedente(f) && !/^(Ley|Reglamento):/i.test(f.articulo) ? `${f.norma}, ${f.articulo}` : f.norma;

/** El fundamento en el orden de César: lo que ya estaba antes, primero dentro de cada rango. */
function enJerarquia(h: HallazgoDeAuditoria): Array<{ norma: string; articulo?: string }> {
  return (h.fundamento_normativo ?? [])
    .map((f, i) => ({ f, i, rango: rangoDe(esPrecedente(f) ? `${f.articulo!.split(':')[0]} ${f.norma}` : nombreDeLaNorma(f)) }))
    .sort((a, b) => a.rango - b.rango || a.i - b.i)
    .map((x) => x.f);
}

/** La Ley, el Reglamento y las bases estándar, sin los precedentes. */
function soloNormas(h: HallazgoDeAuditoria): string[] {
  return enJerarquia(h)
    .filter((f) => !esPrecedente(f))
    .map(nombreDeLaNorma);
}

/**
 * «Artículo y norma que se vulnera»: la norma y los precedentes, uno por
 * línea, en el orden de César (Ley, Reglamento, bases estándar, Tribunal,
 * Sala Plena, opiniones, pronunciamientos, informes de vicio de nulidad).
 */
export function normaVulnerada(h: HallazgoDeAuditoria): string {
  const vistas = new Set<string>();
  return enJerarquia(h)
    .map((f) => nombreDeLaNorma(f).trim().replace(/[.;\s]+$/, ''))
    .filter((t) => t && !vistas.has(t.toLowerCase()) && vistas.add(t.toLowerCase()))
    .join(';\n');
}

/** Recorta en una oración completa: un criterio partido a la mitad no sustenta nada. */
function hastaLaOracion(t: string, tope: number): string {
  if (t.length <= tope) return t;
  const corte = t.slice(0, tope).search(/[.»](?=\s[^.»]*$)/);
  return corte > tope * 0.4 ? t.slice(0, corte + 1) : `${t.slice(0, tope).trimEnd()}…`;
}

/** Los precedentes de la biblioteca con su criterio. */
function sustentoJuridico(h: HallazgoDeAuditoria): string {
  const precedentes = enJerarquia(h).filter(esPrecedente);
  const norma = soloNormas(h).join('; ');
  const partes: string[] = [];
  if (norma) partes.push(norma + '.');
  for (const p of precedentes) {
    const criterio = (p.articulo ?? '').replace(/^[^:]+:\s*/, '');
    partes.push(`**${p.norma}**: ${hastaLaOracion(criterio, 900)}`);
  }
  // Los criterios que se contradicen van los dos, con el que se aplica
  // (César, respuesta 3 al doc 18).
  const delContraste = (h as { contraste?: ContrasteDeObservacion }).contraste?.discrepancia;
  for (const d of unirDiscrepancias(h.discrepancias, delContraste ? [delContraste] : [])) partes.push(discrepanciaEnTexto(d));
  return partes.join(' ') || 'Ley N° 32069 y su Reglamento.';
}

/** El sustento del Anexo N.° 1: por qué se observa y en qué se apoya. */
export const sustentoCompleto = (h: HallazgoDeAuditoria): string => `${fundamentoCompleto(h)}\n**Base normativa:** ${sustentoJuridico(h)}`;

function escrito(h: HallazgoDeAuditoria): string {
  const omision = /^\(omisi[óo]n\)/i.test(h.extracto_literal.trim());
  const referencia = omision
    ? `${h.titulo}. ${h.extracto_literal.replace(/^\(omisi[óo]n\)\s*/i, 'Se omite: ')}`
    : `${h.titulo}. El requerimiento dice: «${h.extracto_literal.trim()}»`;
  const solicitud = h.solicitud ? `${SOLICITUD[h.solicitud]}: ` : '';
  return [
    `**Referencia:** ${referencia}`,
    `**1. Sustento fáctico:** ${fundamentoCompleto(h)}`,
    `**2. Sustento jurídico:** ${sustentoJuridico(h)}`,
    `**3. Solicitud:** ${solicitud}${h.recomendacion}`,
  ].join('\n');
}

const ubicacion = (h: HallazgoDeAuditoria, debajo = ''): CeldaCuadro[] => {
  const u = h.ubicacion_detalle;
  return [celda(`${oNo(u?.capitulo)}${debajo ? `\n${debajo}` : ''}`), celda(oNo(u?.numeral)), celda(oNo(u?.literal)), celda(oNo(u?.pagina))];
};

const CABECERA_DE_UBICACION = ['Capítulo o sección', 'Numeral', 'Literal', 'Página'].map((t) => celda(t, { gris: true }));

/** En un Word sin las marcas de página que deja Word al guardar. */
export const NOTA_DE_PAGINAS =
  'La página se calculó a partir del documento Word y puede variar en una, según el equipo en que se abra. El capítulo, el numeral y el literal son los del documento.';

export function cuadroDeConsultas(consultas: HallazgoDeAuditoria[]): Pieza {
  return {
    clase: 'cuadro',
    proporciones: [4, 14, 7, 7, 6, 26, 36],
    partible: true,
    repetirCabecera: true,
    filas: [
      [celda('N.°', { gris: true }), ...CABECERA_DE_UBICACION, celda('Texto materia de consulta', { gris: true }), celda('Detalle de la consulta', { gris: true })],
      ...consultas.map((h, i) => [
        celda(String(i + 1)),
        ...ubicacion(h),
        celda(h.extracto_literal.trim() ? `«${h.extracto_literal.trim().replace(/^«|»$/g, '')}»` : 'El requerimiento no lo precisa.'),
        celda(`**${h.titulo.replace(/[.\s]+$/, '')}.** ${h.descripcion}`),
      ]),
    ],
  };
}

export function piezasDeObservaciones(d: {
  denominacion: string;
  /** Las consultas también: van en su propio cuadro. */
  observaciones: HallazgoDeAuditoria[];
  caratula?: CaratulaDelWord;
  paginasEstimadas?: boolean;
}): Pieza[] {
  const consultas = d.observaciones.filter(esConsulta);
  const observaciones = d.observaciones.filter((h) => !esConsulta(h));
  const c = d.caratula ?? {};
  const datos = [
    { etiqueta: 'Denominación de la contratación', valor: d.denominacion },
    ...(c.entidad?.trim() ? [{ etiqueta: 'Entidad', valor: c.entidad.trim() }] : []),
    ...(c.dirigidoA?.trim() ? [{ etiqueta: 'Dirigido a', valor: c.dirigidoA.trim() }] : []),
    ...(c.elaboradoPor?.trim() ? [{ etiqueta: 'Elaborado por', valor: c.elaboradoPor.trim() }] : []),
    ...(c.referencia?.trim() ? [{ etiqueta: 'Referencia', valor: c.referencia.trim() }] : []),
    { etiqueta: 'Fecha', valor: fechaLarga(c.fecha) },
  ];
  return [
    { clase: 'seccion', orientacion: 'horizontal' },
    {
      clase: 'titulo',
      rol: 'encabezado',
      nivel: 0,
      texto: consultas.length === 0 ? 'OBSERVACIONES AL REQUERIMIENTO' : observaciones.length === 0 ? 'CONSULTAS AL REQUERIMIENTO' : 'CONSULTAS Y OBSERVACIONES AL REQUERIMIENTO',
    },
    { clase: 'datos', filas: datos },
    ...(observaciones.length ? [...(consultas.length ? [subtitulo('Observaciones')] : []), cuadroDeObservaciones(observaciones)] : []),
    ...(consultas.length ? [...(observaciones.length ? [subtitulo('Consultas')] : []), cuadroDeConsultas(consultas)] : []),
    ...(d.paginasEstimadas ? [{ clase: 'parrafo' as const, texto: `*${NOTA_DE_PAGINAS}*` }] : []),
  ];
}

const subtitulo = (texto: string): Pieza => ({ clase: 'parrafo', texto: `**${texto}**`, alineacion: 'izquierda' });

function cuadroDeObservaciones(observaciones: HallazgoDeAuditoria[]): Pieza {
  return {
      clase: 'cuadro',
      proporciones: [4, 13, 7, 7, 6, 45, 18],
      partible: true,
      repetirCabecera: true,
      filas: [
        [
          celda('N.°', { gris: true }),
          ...CABECERA_DE_UBICACION,
          celda('Observación', { gris: true }),
          celda('Artículo y norma que se vulnera', { gris: true }),
        ],
        ...observaciones.map((h, i) => [
          celda(String(i + 1)),
          ...ubicacion(h, SEVERIDAD[h.severidad]),
          celda(escrito(h)),
          celda(normaVulnerada(h) || NO_CORRESPONDE),
        ]),
      ],
  };
}

export async function observacionesADocx(d: Parameters<typeof piezasDeObservaciones>[0]): Promise<Buffer> {
  return piezasADocx(piezasDeObservaciones(d), FORMATO_DOCUMENTO);
}
