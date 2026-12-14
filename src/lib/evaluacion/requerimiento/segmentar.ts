/**
 * Parte un requerimiento en cláusulas: cada numeral y literal con su
 * página.
 *
 * POR QUÉ (Fase 1, reunión con César del 27/11/2026)
 *
 * El auditor general lee el documento entero y decide qué observar; lo que
 * no ve, no se contrasta con nada. Para que cada cláusula pase por la
 * biblioteca hay que poder tomarlas una por una y saber dónde está cada
 * una («¿qué página, qué numeral, qué literal?»). Aquí se hace por las
 * marcas del propio texto, sin modelo: «3.2.1 …», «a) …», «b. …», y las
 * marcas [[PÁGINA n]] que pone el procesador al leer el PDF.
 *
 * Una cláusula que cruza de página se parte ahí: así cada trozo dice
 * su página y la cita de un hallazgo cae en la suya. Antes era la última
 * que se había visto al cerrar la cláusula, y en un requerimiento de obras
 * (LP abreviada 01-2026, 02/12/2026) un texto de la página 57 salió como
 * de la 58 y del numeral 3.3.20, porque el título «3.4.1 REQUISITOS…»
 * venía en una fila de tabla y no se reconocía.
 */

export interface Clausula {
  /** «7». «Sin paginación» solo si el archivo no se pudo leer por páginas. */
  pagina: string;
  /** El apartado principal, con su número: «3. CONDICIONES DE CONTRATACIÓN». */
  capitulo: string;
  /** «3.2.1», o «No corresponde». */
  numeral: string;
  /** «b)», o «No corresponde». */
  literal: string;
  /** El rótulo del numeral más cercano hacia arriba («PENALIDADES»), si lo hay. */
  rotulo: string;
  texto: string;
}

const NO_CORRESPONDE = 'No corresponde';
/** Todo en mayúsculas: «FINALIDAD PÚBLICA». */
const ES_TITULO = /^[^a-záéíóúñ]{5,}$/;
const MARCA_DE_PAGINA = /^\[\[PÁGINA (\d+)\]\]$/;
// «3.2.1 Alcance», «3.2.1. Alcance», «10. PENALIDADES», «III. CONFORMIDAD»
const NUMERAL = /^\s*((?:\d{1,2}(?:\.\d{1,2}){0,4})\.?|[IVX]{1,5}\.)\s+(\S.{0,200})$/;
/** «CAPÍTULO III – REQUERIMIENTO», «SECCIÓN ESPECÍFICA». */
const CAPITULO = /^\s*\|?\s*((?:CAP[ÍI]TULO\s+[IVX\d]+|SECCI[ÓO]N\s+[A-ZÁÉÍÓÚÑ]+)\b[^|]{0,120})/;
/**
 * Una cantidad no es un numeral. «2 pares» salió como el numeral 2 del
 * capítulo «pares» (César, documento 24, 14/12/2026): era la celda de
 * cantidades de los guantes.
 */
const CANTIDAD =
  /^\d+\s*(?:\(\w+\)\s*)?(?:%|unid|und|uni\b|par(?:es)?\b|soles|d[ií]as?|mes(?:es)?\b|a[ñn]os?\b|horas?|hrs?\b|minutos|veces|personas?|operari[oa]s?|agentes?|turnos?|cajas?|bolsas?|paquetes?|rollos?|galon|litros?|lts?\b|kilos?|kg|gramos|gr\b|metros?|m[23²³]?\b|cm|mm|juegos?|kits?|docenas?|millar|cient|frascos?|botellas?|sacos?|baldes?|equipos?\b|puntos?|copias?|ejemplar)/i;
/** «31.7 cm ancho x 76.5 cm altura», en la fila de un anexo: tampoco es un numeral (14/12/2026). */
const MEDIDA = /^\d+[.,]\d+\s*(?:cm|mm|m[23²³]?|ml|kg|gr?|lts?)\b/;
// «a) …», «b. …», «c.- …»
const LITERAL = /^\s*([a-zñ])(?:\)|\.-?|\s*-)\s+(\S.*)$/i;
const TOPE_POR_CLAUSULA = 3_000;
// Un título dentro de una fila de tabla: «| 3.4.1 REQUISITOS DE CALIFICACIÓN |».
// Con punto en el número: un «01 | Torre grúa» es una fila, no un numeral.
const NUMERAL_EN_TABLA = /^\s*\|?\s*(\d{1,2}(?:\.\d{1,2}){1,4})\.?\s+([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ ,]{7,})(?:\||$)/;

export function segmentarRequerimiento(texto: string, opciones: { conPaginas: boolean }): Clausula[] {
  const salida: Clausula[] = [];
  let pagina = opciones.conPaginas ? '1' : 'Sin paginación';
  let numeral = NO_CORRESPONDE;
  let capitulo = '';
  let rotulo = '';
  let literal = NO_CORRESPONDE;
  /** El literal que contiene la lista numerada en curso. */
  let letra = '';
  /** El último ítem de la lista dentro de un numeral; `null` si aún no hay numerales con punto. */
  let item: number | null = null;
  /** Las líneas de la cláusula, cada una con su página. */
  let actual: Array<{ linea: string; pagina: string }> = [];
  const agregar = (linea: string) => actual.push({ linea, pagina });

  const cerrar = () => {
    const lineas = actual;
    actual = [];
    if (lineas.map((x) => x.linea).join('\n').replace(/[ \t]+/g, ' ').trim().length < 15) return;
    // Trozos por líneas enteras y sin cruzar de página.
    let trozo: string[] = [];
    let desde = lineas[0].pagina;
    const guardar = () => {
      const t = trozo.join('\n').replace(/[ \t]+/g, ' ').trim();
      trozo = [];
      if (t) salida.push({ pagina: desde, capitulo, numeral, literal, rotulo, texto: t });
    };
    for (const { linea, pagina: p } of lineas) {
      const largo = trozo.reduce((s, x) => s + x.length + 1, 0);
      if (trozo.length > 0 && (p !== desde || largo + linea.length > TOPE_POR_CLAUSULA)) guardar();
      if (trozo.length === 0) desde = p;
      if (linea.length <= TOPE_POR_CLAUSULA) {
        trozo.push(linea);
        continue;
      }
      for (let i = 0; i < linea.length; i += TOPE_POR_CLAUSULA) {
        trozo.push(linea.slice(i, i + TOPE_POR_CLAUSULA));
        guardar();
        desde = p;
      }
    }
    guardar();
  };

  /** Solo el primer nivel («5.», «IV.») cambia de capítulo. */
  const alNumeral = (n: string, titulo: string) => {
    numeral = n;
    literal = NO_CORRESPONDE;
    letra = '';
    item = n.includes('.') ? 0 : null;
    if (!/^(?:\d{1,2}|[IVX]{1,5})$/.test(n)) return;
    capitulo = titulo.length <= 120 ? `${n}. ${titulo.replace(/[:.\s]+$/, '')}` : `${n}.`;
  };

  for (const linea of texto.split(/\r?\n/)) {
    const marca = MARCA_DE_PAGINA.exec(linea.trim());
    if (marca) {
      pagina = marca[1];
      continue;
    }
    const cap = CAPITULO.exec(linea);
    if (cap && cap[1] === cap[1].toUpperCase()) {
      cerrar();
      capitulo = cap[1].replace(/\s+/g, ' ').trim();
      numeral = NO_CORRESPONDE;
      literal = NO_CORRESPONDE;
      letra = '';
      item = null;
      rotulo = capitulo;
      agregar(linea);
      continue;
    }
    // La fila de una tabla transcrita («20 | EGK 552 | MITSUBISHI») no es
    // un numeral ni un literal (CPA 008-2026, 01/12/2026).
    if (linea.includes('|')) {
      const t = NUMERAL_EN_TABLA.exec(linea);
      if (t) {
        cerrar();
        alNumeral(t[1], t[2].trim());
        rotulo = t[2].trim();
      }
      agregar(linea);
      continue;
    }
    const n = NUMERAL.exec(linea);
    // Un número suelto al inicio de una línea de una tabla («2 unidades»)
    // no es un numeral: se exige que lo siga texto con alguna letra.
    // Un entero sin punto («2 Guantes de nitrilo») solo es numeral si lo que
    // sigue es un título.
    const sinPunto = n && /^\d+$/.test(n[1]);
    if (n && /[A-Za-zÁÉÍÓÚÑáéíóúñ]{3,}/.test(n[2]) && !CANTIDAD.test(`${n[1]} ${n[2]}`) && !MEDIDA.test(`${n[1]} ${n[2]}`) && (!sinPunto || ES_TITULO.test(n[2])) && !(/^\d+\.?$/.test(n[1]) && n[2].startsWith('('))) {
      cerrar();
      // «6. Documentación que acredite…» es el sexto documento del numeral
      // 5.8, literal b), y no el capítulo 6 (14/12/2026). Los capítulos que
      // siguen a una lista así van en mayúsculas.
      if (item !== null && n[1] === `${item + 1}.` && !ES_TITULO.test(n[2])) {
        item++;
        literal = letra ? `${letra}, ítem ${item}` : `ítem ${item}`;
        agregar(linea);
        continue;
      }
      alNumeral(n[1].replace(/\.$/, ''), n[2].trim());
      rotulo = n[2].length <= 90 ? n[2].trim() : rotulo;
      agregar(linea);
      continue;
    }
    const l = LITERAL.exec(linea);
    if (l && numeral !== NO_CORRESPONDE) {
      cerrar();
      literal = `${l[1].toLowerCase()})`;
      letra = literal;
      if (item !== null) item = 0;
      agregar(linea);
      continue;
    }
    agregar(linea);
  }
  cerrar();
  return salida;
}

/**
 * Dónde está, para la tarjeta y el Word. El capítulo es el apartado
 * principal y, si el numeral tiene título propio, también ese: «5.
 * CONDICIONES DE CONTRATACIÓN — PENALIDADES».
 */
export function ubicacionDe(c: Clausula, siNoHay: string): { pagina: string; capitulo: string; numeral: string; literal: string } {
  const titulo = c.rotulo.replace(/[:.\s]+$/, '');
  const capitulo = c.capitulo && titulo && !c.capitulo.includes(titulo) ? `${c.capitulo} — ${titulo}` : c.capitulo || titulo;
  return { pagina: c.pagina, capitulo: capitulo || siNoHay, numeral: c.numeral, literal: c.literal };
}

/** «Pág. 7 · Numeral 3.2.1 · Literal b) — PENALIDADES». */
export function dondeEsta(c: Clausula): string {
  return `Pág. ${c.pagina} · Numeral ${c.numeral} · Literal ${c.literal}${c.rotulo ? ` — ${c.rotulo}` : ''}`;
}
