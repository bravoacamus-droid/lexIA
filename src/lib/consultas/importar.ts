/**
 * Un pliego de consultas y observaciones leído de su Word.
 *
 * César pidió no transcribir: cargar el archivo de la formulación, o el
 * de la absolución, y que las filas aparezcan solas (doc 29, 21/12/2026).
 * Sus modelos son una tabla de siete u ocho columnas (N.°, Tipo, Sección,
 * Numeral, Literal, Página, Consulta u Observación y, según la cara,
 * «Artículo y norma» o «Precisión…»), con el escrito por tramos dentro de
 * la celda: «Referencia:», «1. Sustento Fáctico:»… o el veredicto y los
 * fundamentos numerados de una absolución.
 *
 * Lo que se observó en los ejemplos y se tolera aquí:
 *   · la absolución trae solo el N.° y la respuesta: tipo, sección,
 *     numeral, literal y página van vacíos;
 *   · la numeración es la del SEACE y puede saltar (1–21 y 24–30);
 *   · hay filas vacías;
 *   · una celda puede empezar con «Procedimiento: …» antes de la
 *     referencia.
 * Por código, sin modelo: lo que no se reconoce se avisa, no se inventa.
 */
import * as cheerio from 'cheerio';
import type { Element } from 'domhandler';
import { ROTULOS_ANTERIORES } from './apartados';
import {
  ROTULOS_DEL_ENCABEZADO,
  TRAMOS_DE_CONSULTA,
  TRAMOS_DE_OBSERVACION,
  type Decision,
  type Encabezado,
  type TipoFormulacion,
  terminoDeAclaracion,
  type Tramo,
  type Ubicacion,
} from './tipos';

export interface FilaImportada {
  numero: number;
  tipo: TipoFormulacion;
  /** Solo en el Excel del SEACE, que trae a todos los participantes. */
  participante?: string;
  ruc?: string;
  tema?: string;
  ubicacion: Ubicacion;
  cuerpo: Tramo[];
  normaVulnerada: string;
  absolucion?: { decision: Decision; termino?: string; fundamentos: Tramo[]; conclusion: string; precisionEnBases: string };
}

export interface PliegoImportado {
  cara: 'formulacion' | 'absolucion';
  encabezado: Encabezado;
  filas: FilaImportada[];
  /** Lo que no se pudo leer tal cual, para decírselo a la persona. */
  avisos: string[];
}

type Columna = 'participante' | 'ruc' | 'tema' | 'capitulo' | 'respuesta' | 'numero' | 'tipo' | 'seccion' | 'numeral' | 'literal' | 'pagina' | 'texto' | 'norma' | 'precision';

const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

function columnaDe(cabecera: string): Columna | null {
  const c = sinTildes(cabecera);
  if (/^n\s*[.°º]*$|^n[°º.]|^numero$|^item$|^nro\b/.test(c)) return 'numero';
  if (/razon social|^participante|^nombre del participante|^proveedor|^empresa/.test(c)) return 'participante';
  if (/^ruc\b/.test(c)) return 'ruc';
  if (/^tema\b/.test(c)) return 'tema';
  if (c.startsWith('capitulo')) return 'capitulo';
  // «Análisis respecto de la consulta u observación» no es la consulta.
  if (/^analisis\b|^respuesta\b/.test(c)) return 'respuesta';
  if (c.startsWith('tipo') && !c.includes('fuente')) return 'tipo';
  if (c.startsWith('seccion')) return 'seccion';
  if (c.startsWith('numeral')) return 'numeral';
  if (c.startsWith('literal')) return 'literal';
  if (c.startsWith('pag') || c.startsWith('folio')) return 'pagina';
  if (c.startsWith('precision')) return 'precision';
  if (c.includes('norma que se vulnera') || c.startsWith('articulo')) return 'norma';
  if (c.includes('consulta') || c.includes('observacion') || c.includes('absolucion') || c === 'detalle' || c === 'texto presentado') return 'texto';
  return null;
}

/** Un párrafo de la celda: su texto con las negritas como `**`, y si era viñeta. */
interface Linea {
  texto: string;
  vineta: boolean;
  nivel: number;
}

function textoConNegritas($: cheerio.CheerioAPI, el: Element): string {
  const copia = $(el).clone();
  copia.find('ul, ol').remove();
  copia.find('strong, b').each((_, b) => {
    const t = $(b).text();
    $(b).replaceWith(t.trim() ? `**${t.trim()}**${/\s$/.test(t) ? ' ' : ''}` : t);
  });
  return copia
    .text()
    // El guion opcional que A-LexIA pone en las palabras largas.
    .replace(/\u00AD/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\*\*\s*\*\*/g, '')
    .trim();
}

function lineasDeCelda($: cheerio.CheerioAPI, td: Element): Linea[] {
  const lineas: Linea[] = [];
  const recorrer = (nodos: Element[], nivel: number) => {
    for (const n of nodos) {
      const tag = n.tagName.toLowerCase();
      if (tag === 'p' || /^h\d$/.test(tag)) {
        // La viñeta del Word de A-LexIA va escrita («▪»), no es una lista.
        const t = textoConNegritas($, n);
        const sinMarca = t.replace(/^(?:\*\*)?▪(?:\*\*)?\s*/, '');
        if (sinMarca) lineas.push({ texto: sinMarca, vineta: sinMarca !== t, nivel });
      } else if (tag === 'ul' || tag === 'ol') {
        $(n)
          .children('li')
          .each((_, li) => {
            const t = textoConNegritas($, li);
            if (t) lineas.push({ texto: t, vineta: true, nivel });
            recorrer($(li).children('ul, ol').toArray() as Element[], nivel + 1);
          });
      } else if (tag === 'table') {
        // Un cuadro dentro de la celda: cada fila como una línea.
        $(n)
          .find('tr')
          .each((_, tr) => {
            const t = $(tr)
              .children('td, th')
              .toArray()
              .map((c) => $(c).text().replace(/\s+/g, ' ').trim())
              .join(' | ');
            if (t.replace(/[|\s]/g, '')) lineas.push({ texto: t, vineta: false, nivel });
          });
      } else {
        recorrer($(n).children().toArray() as Element[], nivel);
      }
    }
  };
  recorrer($(td).children().toArray() as Element[], 0);
  if (!lineas.length) {
    const t = $(td).text().replace(/\s+/g, ' ').trim();
    if (t) lineas.push({ texto: t, vineta: false, nivel: 0 });
  }
  return lineas;
}

const plano = (t: string) => t.replace(/\*\*/g, '');

/** «**Rótulo:** resto» o «Rótulo: resto» al principio de una línea. */
function rotuloAlInicio(texto: string): { rotulo: string; resto: string } | null {
  const conNegrita = texto.match(/^\*\*([^*]{2,120}?):?\*\*\s*:?\s*(.*)$/s);
  if (conNegrita) return { rotulo: conNegrita[1].trim().replace(/:$/, ''), resto: conNegrita[2].trim() };
  return null;
}

const ROTULOS_DEL_ESCRITO: Array<{ patron: RegExp; rotulo: string }> = [
  { patron: /^referencia\b/, rotulo: 'Referencia' },
  { patron: /^consulta\b/, rotulo: ROTULOS_ANTERIORES.consulta },
  { patron: /^(1\.?\s*)?sustento factico\b/, rotulo: ROTULOS_ANTERIORES.factico },
  { patron: /^(2\.?\s*)?sustento juridico\b/, rotulo: ROTULOS_ANTERIORES.juridico },
  { patron: /^3\.?\s*solicitud\b/, rotulo: ROTULOS_ANTERIORES.solicitud },
  // Los de César, documento 32 (28/12/2026), con o sin su número.
  { patron: /^(\d\.?\s*)?que dicen las bases\b/, rotulo: TRAMOS_DE_OBSERVACION[1] },
  { patron: /^(\d\.?\s*)?que dice la norma\b/, rotulo: TRAMOS_DE_OBSERVACION[2] },
  { patron: /^(\d\.?\s*)?por que no se cumple\b/, rotulo: TRAMOS_DE_OBSERVACION[3] },
  { patron: /^(\d\.?\s*)?por que conviene aclararlo\b/, rotulo: TRAMOS_DE_CONSULTA[3] },
  { patron: /^(\d\.?\s*)?que puede pasar si queda asi\b/, rotulo: TRAMOS_DE_OBSERVACION[4] },
  { patron: /^(\d\.?\s*)?solicitud\b/, rotulo: TRAMOS_DE_OBSERVACION[5] },
];

/** Si la línea abre un tramo del escrito («Referencia:», «1. Sustento Fáctico:»…). */
function aperturaDeTramo(texto: string): { rotulo: string; resto: string } | null {
  const sin = plano(texto);
  const dosPuntos = sin.indexOf(':');
  const cabeza = sinTildes(dosPuntos >= 0 ? sin.slice(0, dosPuntos) : sin);
  for (const r of ROTULOS_DEL_ESCRITO) {
    if (r.patron.test(cabeza) && cabeza.length <= r.rotulo.length + 4) {
      // El resto conserva sus negritas: se corta en el primer «:» del
      // texto original, cerrando el `**` del rótulo si lo tenía.
      const corte = texto.indexOf(':');
      const resto = corte >= 0 ? texto.slice(corte + 1).replace(/^\*\*/, '').trim() : '';
      return { rotulo: r.rotulo, resto };
    }
  }
  return null;
}

/** Una viñeta «**Nombre de la norma:** lo que dispone». */
function vineta(texto: string): { titulo?: string; texto: string } {
  const r = rotuloAlInicio(texto);
  return r && r.resto ? { titulo: r.rotulo, texto: r.resto } : { texto: plano(texto) };
}

/** El escrito de una consulta u observación, partido en sus tramos. */
export function tramosDelEscrito(lineas: Linea[]): Tramo[] {
  const tramos: Tramo[] = [];
  let actual: Tramo | null = null;
  for (const l of lineas) {
    const apertura = l.vineta ? null : aperturaDeTramo(l.texto);
    if (apertura) {
      actual = { rotulo: apertura.rotulo, parrafos: apertura.resto ? [apertura.resto] : [] };
      tramos.push(actual);
      continue;
    }
    if (!actual) {
      // Lo que va antes de la referencia («Procedimiento: …») queda como
      // un tramo sin rótulo, que la persona puede borrar.
      actual = { rotulo: null, parrafos: [] };
      tramos.push(actual);
    }
    if (l.vineta) (actual.vinetas ??= []).push(vineta(l.texto));
    else actual.parrafos.push(l.texto);
  }
  return tramos;
}

const VEREDICTO: Array<[RegExp, Decision]> = [
  [/^no se acoge\b/, 'no_acoge'],
  [/^se acoge parcialmente\b/, 'acoge_parcialmente'],
  [/^se acoge\b/, 'acoge'],
  [/^se (?:aclara|precisa|confirma|absuelve)\b/, 'aclara'],
];
const CIERRE = /^(en consecuencia|por lo expuesto|por tanto|por consiguiente|en ese sentido, se (ratifica|acoge|mantiene))/;

/** La absolución de una fila: veredicto, fundamentos y cierre. */
export function absolucionDeLaCelda(lineas: Linea[]): { decision: Decision; termino?: string; fundamentos: Tramo[]; conclusion: string; tipo?: TipoFormulacion } | null {
  if (!lineas.length) return null;
  const primera = sinTildes(plano(lineas[0].texto));
  const veredicto = VEREDICTO.find(([p]) => p.test(primera));
  if (!veredicto) return null;
  const tipo: TipoFormulacion | undefined = /la consulta/.test(primera) ? 'consulta' : /la observacion/.test(primera) ? 'observacion' : undefined;
  // «Se precisa y se confirma la consulta formulada…»: el término se conserva (César, doc 30, pregunta 7).
  const termino = terminoDeAclaracion(primera.match(/^se (?:aclara|precisa|confirma)(?:(?:,| y| e) (?:se )?(?:aclara|precisa|confirma)\b)*/)?.[0]);
  const fundamentos: Tramo[] = [];
  const cierre: string[] = [];
  let actual: Tramo | null = null;
  for (const l of lineas.slice(1)) {
    const sin = plano(l.texto);
    if (cierre.length || (!l.vineta && CIERRE.test(sinTildes(sin)))) {
      cierre.push(sin);
      continue;
    }
    // «1. Rótulo: desarrollo» o «**Rótulo:** desarrollo» abre un fundamento.
    const numerado = sin.match(/^\d+[.)]\s*([^:]{2,120}):\s*(.*)$/s);
    const rotulado = l.nivel === 0 ? (numerado ? { rotulo: numerado[1].trim(), resto: numerado[2].trim() } : rotuloAlInicio(l.texto)) : null;
    if (rotulado && (l.vineta || numerado || l.texto.startsWith('**'))) {
      actual = { rotulo: rotulado.rotulo, parrafos: rotulado.resto ? [rotulado.resto] : [] };
      fundamentos.push(actual);
      continue;
    }
    if (!actual) {
      actual = { rotulo: null, parrafos: [] };
      fundamentos.push(actual);
    }
    if (l.vineta) (actual.vinetas ??= []).push(vineta(l.texto));
    else actual.parrafos.push(l.texto);
  }
  return { decision: veredicto[1], termino, fundamentos, conclusion: cierre.join(' '), tipo };
}

/** La sección como la guarda la base: «General» o «Específica». */
function seccionDe(texto: string, avisos: string[], numero: number): Ubicacion['seccion'] {
  const s = sinTildes(texto);
  if (!s || s.startsWith('espec')) return 'Específica';
  if (s.startsWith('gener')) return 'General';
  avisos.push(`Fila ${numero}: la sección «${texto}» quedó como «Específica»; corrígela si hace falta.`);
  return 'Específica';
}

/** Lee el Word. No toca la base. */
export async function leerPliegoDeWord(buffer: Buffer): Promise<PliegoImportado> {
  const mammoth = (await import('mammoth')).default;
  const { value: html } = await mammoth.convertToHtml({ buffer });
  const $ = cheerio.load(html);
  const avisos: string[] = [];

  // La tabla de las solicitudes es la que tiene «Tipo» y «Numeral» en la cabecera.
  const tablas = $('table').toArray() as Element[];
  let principal: Element | null = null;
  let columnas: Array<Columna | null> = [];
  for (const t of tablas) {
    const cabecera = $(t).find('tr').first().children('td, th').toArray().map((c) => columnaDe($(c).text()));
    if (cabecera.includes('tipo') && cabecera.includes('numeral') && cabecera.includes('texto')) {
      principal = t;
      columnas = cabecera;
      break;
    }
  }

  // El título, no el cuerpo: una observación puede hablar de «la absolución de consultas».
  const fuera = $('body').clone();
  if (principal) fuera.find('table').eq(tablas.indexOf(principal)).remove();
  const cara: PliegoImportado['cara'] = /absolucion de consultas/.test(sinTildes(fuera.text())) || columnas.includes('precision') ? 'absolucion' : 'formulacion';
  const encabezado = encabezadoDelDocumento($, principal);
  if (!principal) {
    return { cara, encabezado, filas: [], avisos: ['No se encontró la tabla de consultas y observaciones (con las columnas Tipo, Numeral y Consulta u Observación).'] };
  }

  const filas: FilaImportada[] = [];
  const vistos = new Set<number>();
  $(principal)
    .find('tr')
    .slice(1)
    .each((i, tr) => {
      const celdas = $(tr).children('td, th').toArray() as Element[];
      const valor = (c: Columna) => {
        const k = columnas.indexOf(c);
        return k >= 0 && celdas[k] ? $(celdas[k]).text().replace(/\s+/g, ' ').trim() : '';
      };
      const k = columnas.indexOf('texto');
      const lineas = k >= 0 && celdas[k] ? lineasDeCelda($, celdas[k]) : [];
      if (!lineas.length) return; // la fila vacía de los modelos
      let numero = Number.parseInt(valor('numero'), 10);
      if (!Number.isFinite(numero) || numero <= 0 || vistos.has(numero)) {
        const nuevo = Math.max(0, ...vistos, ...filas.map((f) => f.numero)) + 1;
        avisos.push(`La fila ${i + 1} ${Number.isFinite(numero) && numero > 0 ? `repetía el N.° ${numero}` : 'no tenía N.°'}: quedó como ${nuevo}.`);
        numero = nuevo;
      }
      vistos.add(numero);
      const tipoEscrito = sinTildes(valor('tipo'));
      const ubicacion: Ubicacion = {
        seccion: seccionDe(valor('seccion'), avisos, numero),
        numeral: valor('numeral'),
        literal: valor('literal'),
        pagina: valor('pagina'),
        capitulo: valor('capitulo'),
      };
      const participante = valor('participante');
      if (cara === 'absolucion') {
        const a = absolucionDeLaCelda(lineas);
        if (!a) avisos.push(`Fila ${numero}: no empieza por «Se acoge», «Se acoge parcialmente» o «No se acoge»; elige la decisión a mano.`);
        filas.push({
          numero,
          tipo: tipoEscrito.startsWith('consulta') ? 'consulta' : tipoEscrito.startsWith('observ') ? 'observacion' : (a?.tipo ?? 'observacion'),
          participante,
          ubicacion,
          // Sin veredicto, lo que hay en la celda es la solicitud por absolver.
          cuerpo: a ? [] : tramosDelEscrito(lineas),
          normaVulnerada: '',
          // Sin veredicto reconocible la fila entra sin absolución: la
          // decisión no se adivina.
          absolucion: a ? { decision: a.decision, termino: a.termino, fundamentos: a.fundamentos, conclusion: a.conclusion, precisionEnBases: valor('precision') } : undefined,
        });
        return;
      }
      const cuerpo = tramosDelEscrito(lineas);
      const tipo: TipoFormulacion = tipoEscrito.startsWith('consulta')
        ? 'consulta'
        : tipoEscrito.startsWith('observ')
          ? 'observacion'
          : cuerpo.some((t) => t.rotulo === ROTULOS_ANTERIORES.consulta || t.rotulo === TRAMOS_DE_CONSULTA[3])
            ? 'consulta'
            : 'observacion';
      filas.push({ numero, tipo, participante, ubicacion, cuerpo, normaVulnerada: valor('norma') });
    });

  if (!filas.length) avisos.push('La tabla no tenía filas con texto.');
  return { cara, encabezado, filas, avisos };
}

/**
 * Los signos que el SEACE no guarda (comillas y guiones largos) salen en su
 * Excel como «¿». Se reponen solo donde no puede ser una pregunta: entre
 * espacios, un guion; y alrededor de un texto sin «?», comillas.
 */
export const signosDelSeace = (t: string): string =>
  t.replace(/ ¿ /g, ' – ').replace(/(^|[\s(])¿([^¿?\n]{1,300}?)¿(?=[\s.,;:)]|$)/g, '$1«$2»');

/** Sobra cuando las filas se suman a un pliego que ya tiene sus datos. */
export const SIN_PROCEDIMIENTO = 'El Excel del SEACE no trae el nombre del procedimiento: complétalo en «Datos del procedimiento».';

/**
 * El Excel que la entidad descarga del SEACE con las consultas y
 * observaciones de todos los participantes (César mandó dos el 22/12/2026;
 * doc 30, pregunta 8): una fila por solicitud, con la numeración del SEACE.
 * Sirve para absolverlas; no trae el nombre del procedimiento. También lee
 * una matriz propia o un CSV con esos títulos (prototipo de César): hacen
 * falta al menos el tipo y el texto.
 */
export function leerPliegoDeHoja(hoja: string[][]): PliegoImportado {
  const encabezado: Encabezado = { procedimiento: '', numeroProcedimiento: '', objeto: '' };
  const avisos: string[] = [];
  const k = hoja.slice(0, 15).findIndex((f) => {
    const c = f.map(columnaDe);
    return c.includes('tipo') && c.includes('texto');
  });
  if (k < 0) {
    return { cara: 'absolucion', encabezado, filas: [], avisos: ['No se encontró la fila de títulos: hacen falta al menos las columnas «Tipo» y «Consulta u observación».'] };
  }
  const columnas = hoja[k].map(columnaDe);
  const filas: FilaImportada[] = [];
  const vistos = new Set<number>();
  for (const f of hoja.slice(k + 1)) {
    const crudo = (c: Columna) => signosDelSeace((f[columnas.indexOf(c)] ?? '').replace(/\r\n?/g, '\n'));
    // Un punto suelto es como se llena en el SEACE un campo obligatorio que no aplica.
    const valor = (c: Columna) => crudo(c).replace(/\s+/g, ' ').trim().replace(/^[.\-–]$/, '');
    const lineas: Linea[] = crudo('texto').split('\n').map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean).map((texto) => ({ texto, vineta: false, nivel: 0 }));
    if (!lineas.length) continue;
    let numero = Number.parseInt(valor('numero'), 10);
    if (!Number.isFinite(numero) || numero <= 0 || vistos.has(numero)) numero = Math.max(0, ...vistos) + 1;
    vistos.add(numero);
    filas.push({
      numero,
      tipo: sinTildes(valor('tipo')).startsWith('consulta') ? 'consulta' : 'observacion',
      participante: valor('participante'),
      ruc: valor('ruc').match(/\b\d{11}\b/)?.[0] ?? '',
      tema: valor('tema').slice(0, 300),
      ubicacion: { seccion: seccionDe(valor('seccion'), avisos, numero), numeral: valor('numeral'), literal: valor('literal'), pagina: valor('pagina'), capitulo: valor('capitulo') },
      cuerpo: tramosDelEscrito(lineas),
      normaVulnerada: valor('norma'),
    });
  }
  if (filas.length) avisos.push(SIN_PROCEDIMIENTO);
  else avisos.push('El Excel no tiene filas con texto.');
  return { cara: 'absolucion', encabezado, filas, avisos };
}

/**
 * La denominación, la nomenclatura y el objeto: los párrafos entre la banda
 * del título y la tabla. «CONCURSO PÚBLICO … N° 006-2026-…» en una línea y
 * el objeto en la siguiente, como en los modelos.
 */
function encabezadoDelDocumento($: cheerio.CheerioAPI, tabla: Element | null): Encabezado {
  const parrafos: string[] = [];
  for (const el of $('body').children().toArray() as Element[]) {
    if (el === tabla) break;
    if (el.tagName.toLowerCase() === 'table') {
      // La carátula del documento 32: «Entidad contratante: | …».
      for (const tr of $(el).find('tr').toArray()) {
        const [etiqueta, valor] = $(tr).children('td, th').toArray().map((c) => $(c).text().replace(/\s+/g, ' ').trim());
        const r = (etiqueta ?? '').replace(/:$/, '');
        if (valor && Object.values(ROTULOS_DEL_ENCABEZADO).some((x) => sinTildes(x) === sinTildes(r))) parrafos.push(`${r}: ${valor}`);
      }
      continue;
    }
    if (el.tagName.toLowerCase() !== 'p') continue;
    const t = $(el).text().replace(/\s+/g, ' ').trim();
    if (t && !/^(formulacion|absolucion|observaciones y\/o)/.test(sinTildes(t))) parrafos.push(t);
  }
  // «Participante: …», «Entidad contratante: …», «Bases de referencia: …»:
  // las líneas rotuladas que escribe `documento.ts` (y «Entidad: …» a mano).
  const rotuladas = new Set<string>();
  const rotulada = (...rotulos: string[]) => {
    const r = new RegExp(`^(?:${rotulos.join('|')})\\s*:\\s*`, 'i');
    const p = parrafos.find((x) => r.test(sinTildes(x)));
    if (!p) return '';
    rotuladas.add(p);
    return p.replace(/^[^:]*:\s*/, '').trim();
  };
  const participante = rotulada(sinTildes(ROTULOS_DEL_ENCABEZADO.participante));
  const entidad = rotulada(sinTildes(ROTULOS_DEL_ENCABEZADO.entidad), 'entidad');
  const referenciaBases = rotulada(sinTildes(ROTULOS_DEL_ENCABEZADO.referenciaBases));
  rotulada(sinTildes(ROTULOS_DEL_ENCABEZADO.fecha));
  const vacio: Encabezado = { procedimiento: '', numeroProcedimiento: '', objeto: '', participante, entidad, referenciaBases };
  const resto = parrafos.filter((p) => !rotuladas.has(p));
  if (!resto.length) return vacio;
  const [linea, ...demas] = resto;
  const n = linea.match(/^(.*?)\s+N\s*[°º.]+\s*(\S.*)$/i);
  return {
    ...vacio,
    procedimiento: (n ? n[1] : linea).trim(),
    numeroProcedimiento: n ? n[2].trim() : '',
    objeto: demas.join(' ').trim(),
  };
}
