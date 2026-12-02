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
  /** «7», o «Sin paginación (Word)» para un Word. */
  pagina: string;
  /** «3.2.1», o «No corresponde». */
  numeral: string;
  /** «b)», o «No corresponde». */
  literal: string;
  /** El rótulo del numeral más cercano hacia arriba («PENALIDADES»), si lo hay. */
  rotulo: string;
  texto: string;
}

const NO_CORRESPONDE = 'No corresponde';
const MARCA_DE_PAGINA = /^\[\[PÁGINA (\d+)\]\]$/;
// «3.2.1 Alcance», «3.2.1. Alcance», «10. PENALIDADES», «III. CONFORMIDAD»
const NUMERAL = /^\s*((?:\d{1,2}(?:\.\d{1,2}){0,4})\.?|[IVX]{1,5}\.)\s+(\S.{0,200})$/;
// «a) …», «b. …», «c.- …»
const LITERAL = /^\s*([a-zñ])(?:\)|\.-?|\s*-)\s+(\S.*)$/i;
const TOPE_POR_CLAUSULA = 3_000;
// Un título dentro de una fila de tabla: «| 3.4.1 REQUISITOS DE CALIFICACIÓN |».
// Con punto en el número: un «01 | Torre grúa» es una fila, no un numeral.
const NUMERAL_EN_TABLA = /^\s*\|?\s*(\d{1,2}(?:\.\d{1,2}){1,4})\.?\s+([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ ,]{7,})(?:\||$)/;

export function segmentarRequerimiento(texto: string, opciones: { conPaginas: boolean }): Clausula[] {
  const salida: Clausula[] = [];
  let pagina = opciones.conPaginas ? '1' : 'Sin paginación (Word)';
  let numeral = NO_CORRESPONDE;
  let rotulo = '';
  let literal = NO_CORRESPONDE;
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
      if (t) salida.push({ pagina: desde, numeral, literal, rotulo, texto: t });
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

  for (const linea of texto.split(/\r?\n/)) {
    const marca = MARCA_DE_PAGINA.exec(linea.trim());
    if (marca) {
      pagina = marca[1];
      continue;
    }
    // La fila de una tabla transcrita («20 | EGK 552 | MITSUBISHI») no es
    // un numeral ni un literal (CPA 008-2026, 01/12/2026).
    if (linea.includes('|')) {
      const t = NUMERAL_EN_TABLA.exec(linea);
      if (t) {
        cerrar();
        numeral = t[1];
        literal = NO_CORRESPONDE;
        rotulo = t[2].trim();
      }
      agregar(linea);
      continue;
    }
    const n = NUMERAL.exec(linea);
    // Un número suelto al inicio de una línea de una tabla («2 unidades»)
    // no es un numeral: se exige que lo siga texto con alguna letra.
    if (n && /[A-Za-zÁÉÍÓÚÑáéíóúñ]{3,}/.test(n[2]) && !/^\d+\s*(?:unid|und|%|soles|d[ií]as)/i.test(`${n[1]} ${n[2]}`)) {
      cerrar();
      numeral = n[1].replace(/\.$/, '');
      literal = NO_CORRESPONDE;
      rotulo = n[2].length <= 90 ? n[2].trim() : rotulo;
      agregar(linea);
      continue;
    }
    const l = LITERAL.exec(linea);
    if (l && numeral !== NO_CORRESPONDE) {
      cerrar();
      literal = `${l[1].toLowerCase()})`;
      agregar(linea);
      continue;
    }
    agregar(linea);
  }
  cerrar();
  return salida;
}

/** «Pág. 7 · Numeral 3.2.1 · Literal b) — PENALIDADES». */
export function dondeEsta(c: Clausula): string {
  return `Pág. ${c.pagina} · Numeral ${c.numeral} · Literal ${c.literal}${c.rotulo ? ` — ${c.rotulo}` : ''}`;
}
