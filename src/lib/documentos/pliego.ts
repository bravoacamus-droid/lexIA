/**
 * El pliego de observaciones en Word: la carátula y la tabla de siete
 * columnas, con el análisis de cada observación por apartados.
 *
 * César, documento 32 (28/12/2026): «debe estar listo para imprimir, sin
 * necesidad de estar realizando ajustes ni cambios». Las medidas, los
 * colores y el espaciado son los de su instrucción: A4 apaisado con 1,5 cm
 * de margen, Arial 10 (12 en el título), interlineado exacto de 12 puntos,
 * 5 detrás de cada párrafo, bordes de medio punto y solo dos azules.
 *
 * Tiene su propio compositor porque ninguna de esas medidas es la de los
 * demás formatos de la casa (`word.ts`), y porque una celda lleva aquí
 * párrafos, líneas divisorias y una tabla dentro.
 */
import { AlignmentType, BorderStyle, LineRuleType, Paragraph, ShadingType, SoftHyphen, Table, TableCell, TableLayoutType, TableRow, TextRun, VerticalAlign, WidthType } from 'docx';
import type { BloqueDePliego, PiezaPliego } from './piezas';

/** 1,5 cm, en veinteavos de punto. */
export const MARGEN_DEL_PLIEGO = 850;

const FUENTE = 'Arial';
const AZUL = 'CBD6E4';
const AZUL_CLARO = 'E3EBF3';
const LINEA = '404040';
const BORDE = { style: BorderStyle.SINGLE, size: 4, color: LINEA } as const;
const RAYA = { style: BorderStyle.SINGLE, size: 2, color: LINEA, space: 3 } as const;
const BORDES = { top: BORDE, bottom: BORDE, left: BORDE, right: BORDE, insideHorizontal: BORDE, insideVertical: BORDE };
/** Más estrecho que el de Word: en 1,4 cm tiene que caber «Página» en negrita. */
const MARGEN_CELDA = { top: 40, bottom: 0, left: 60, right: 60 };
const MARGEN_ANGOSTO = { ...MARGEN_CELDA, left: 10, right: 10 };
const ESPACIO = { before: 0, after: 100, line: 240, lineRule: LineRuleType.EXACT };

/** Un centímetro son 567 veinteavos de punto. */
const deCm = (cm: number) => Math.round(cm * 567);
const fondo = (color: string) => ({ type: ShadingType.CLEAR, fill: color, color: 'auto' });

/**
 * Dónde partir con guion las palabras que no caben en una columna de
 * 1,4 cm: sin esto Word las corta por cualquier letra («correspond|e»).
 */
const SILABAS: Record<string, string> = { corresponde: 'corres|ponde', paginación: 'pagina|ción', decimo: 'decimo|' };

/** Sin lo que Word no admite en un texto, y sin separar «N°» de su número al cambiar de línea. */
// eslint-disable-next-line no-control-regex
const limpio = (t: string) => t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/(N\.?[°º]) (?=\d)/g, '$1\u00A0');

function run(texto: string, extra: { bold?: boolean; italics?: boolean; size?: number; allCaps?: boolean } = {}): TextRun {
  const children: Array<string | SoftHyphen> = [];
  for (const parte of limpio(texto).split(/(corresponde|paginación|decimo(?=[a-z]{4}))/)) {
    const silabas = SILABAS[parte]?.split('|');
    if (silabas) children.push(silabas[0], new SoftHyphen(), ...(silabas[1] ? [silabas[1]] : []));
    else if (parte) children.push(parte);
  }
  return new TextRun({ children, font: FUENTE, size: 20, color: '000000', ...extra });
}

/**
 * Los tramos en **negrita** y *cursiva*. Lo copiado del requerimiento va
 * con `literal`: un «(*)» suyo no es una marca nuestra.
 */
function runs(texto: string, literal = false, bold = false): TextRun[] {
  if (literal) return [run(texto, { bold })];
  return texto
    .split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/)
    .filter(Boolean)
    .map((t) =>
      /^\*\*[^*]+\*\*$/.test(t) ? run(t.slice(2, -2), { bold: true }) : /^\*[^*\s][^*]*\*$/.test(t) ? run(t.slice(1, -1), { italics: true, bold }) : run(t, { bold }),
    );
}

type Alineacion = 'centro' | 'izquierda' | 'justificado';
const ALINEAR = { centro: AlignmentType.CENTER, izquierda: AlignmentType.LEFT, justificado: AlignmentType.JUSTIFIED } as const;

const parrafo = (children: TextRun[], o: { alineacion?: Alineacion; pegado?: boolean; raya?: boolean; vineta?: boolean } = {}) =>
  new Paragraph({
    alignment: ALINEAR[o.alineacion ?? 'justificado'],
    spacing: ESPACIO,
    keepNext: o.pegado,
    // La viñeta va escrita, como en los demás documentos de la casa.
    ...(o.vineta ? { indent: { left: 200, hanging: 200 }, tabStops: [{ type: 'left' as const, position: 200 }] } : {}),
    // La línea divisoria es el borde del propio párrafo: nada que mover ni borrar aparte.
    // Word junta los párrafos seguidos con el mismo borde y solo pinta el
    // primero: `between` es la línea entre dos apartados de un párrafo.
    ...(o.raya ? { border: { top: RAYA, between: RAYA } } : {}),
    children: o.vineta ? [run('▪\t'), ...children] : children,
  });

const lineas = (t: string) =>
  t
    .split(/\n+/)
    .map((x) => x.trim())
    .filter(Boolean);

function tablaDiceDebeDecir(dice: string, debeDecir: string, ancho: number): Table {
  const mitad = Math.floor(ancho / 2);
  const celda = (children: Paragraph[], sombra?: string) =>
    new TableCell({ width: { size: mitad, type: WidthType.DXA }, margins: MARGEN_CELDA, verticalAlign: VerticalAlign.TOP, ...(sombra ? { shading: fondo(sombra) } : {}), children });
  const cuerpo = (t: string) => {
    const p = lineas(t).map((l) => parrafo(runs(l, true)));
    return p.length ? p : [parrafo([run('')])];
  };
  return new Table({
    width: { size: mitad * 2, type: WidthType.DXA },
    columnWidths: [mitad, mitad],
    layout: TableLayoutType.FIXED,
    borders: BORDES,
    rows: [
      new TableRow({ cantSplit: true, children: ['DICE', 'DEBE DECIR'].map((t) => celda([parrafo([run(t, { bold: true })], { alineacion: 'centro', pegado: true })], AZUL_CLARO)) }),
      new TableRow({ cantSplit: false, children: [celda(cuerpo(dice)), celda(cuerpo(debeDecir))] }),
    ],
  });
}

/** Lo que va dentro de una celda. `ancho` es el de la columna. */
function contenido(bloques: BloqueDePliego[], ancho: number, alineacion?: Alineacion): Array<Paragraph | Table> {
  const salida: Array<Paragraph | Table> = [];
  bloques.forEach((b) => {
    if (b.clase === 'comparacion') {
      salida.push(tablaDiceDebeDecir(b.dice, b.debeDecir, ancho - MARGEN_CELDA.left - MARGEN_CELDA.right));
      // Word exige un párrafo después de una tabla dentro de una celda, y
      // así lo que sigue no queda pegado al borde.
      salida.push(new Paragraph({ spacing: { before: 0, after: 0, line: 80, lineRule: LineRuleType.EXACT }, children: [] }));
      return;
    }
    const partes = lineas(b.texto ?? '');
    const raya = b.raya;
    if (b.rotulo) {
      const rotulo = run(`${b.rotulo.replace(/:$/, '')}:`, { bold: true });
      // El rótulo va en la misma línea si su contenido es un solo párrafo;
      // si son varios, encima y pegado al primero, para que no quede solo
      // al pie de una hoja.
      if (partes.length === 1) {
        salida.push(parrafo([rotulo, run(' '), ...runs(partes[0], b.literal)], { alineacion, raya }));
        return;
      }
      salida.push(parrafo([rotulo], { alineacion: 'izquierda', pegado: true, raya }));
    }
    partes.forEach((t, k) => salida.push(parrafo(runs(t, b.literal, b.negrita), { alineacion, vineta: b.vineta, raya: raya && !b.rotulo && k === 0 })));
  });
  return salida.length ? salida : [parrafo([run('')])];
}

function caratula(p: PiezaPliego, ancho: number): Table {
  const etiqueta = deCm(p.etiquetaCm ?? 6.4);
  const celda = (texto: string, w: number, gris: boolean) =>
    new TableCell({
      width: { size: w, type: WidthType.DXA },
      margins: { ...MARGEN_CELDA, left: 100, right: 100 },
      verticalAlign: VerticalAlign.TOP,
      ...(gris ? { shading: fondo(AZUL_CLARO) } : {}),
      children: [parrafo(runs(texto, true, gris), { alineacion: gris ? 'izquierda' : 'justificado' })],
    });
  return new Table({
    width: { size: ancho, type: WidthType.DXA },
    columnWidths: [etiqueta, ancho - etiqueta],
    layout: TableLayoutType.FIXED,
    borders: BORDES,
    rows: p.datos.map((d) => new TableRow({ cantSplit: true, children: [celda(`${d.etiqueta}:`, etiqueta, true), celda(d.valor, ancho - etiqueta, false)] })),
  });
}

function titulo(p: PiezaPliego, ancho: number): Table {
  return new Table({
    width: { size: ancho, type: WidthType.DXA },
    columnWidths: [ancho],
    layout: TableLayoutType.FIXED,
    borders: BORDES,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: ancho, type: WidthType.DXA },
            shading: fondo(AZUL),
            margins: { ...MARGEN_CELDA, top: 100 },
            children: p.titulo.map((t) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { ...ESPACIO, line: 280 }, children: [run(t.toUpperCase(), { bold: true, size: 24 })] })),
          }),
        ],
      }),
    ],
  });
}

export function componerPliego(p: PiezaPliego, ancho: number): Array<Paragraph | Table> {
  // Dos tablas seguidas sin nada en medio, Word las junta en una.
  const separador = () => new Paragraph({ spacing: { ...ESPACIO, after: 0, line: 160 }, children: [] });
  const centrado = (t: string, extra: { bold?: boolean; size?: number; allCaps?: boolean } = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { ...ESPACIO, ...(extra.size ? { line: 260 } : {}) }, keepNext: true, children: [run(t, extra)] });
  const e = p.encabezado;
  const salida: Array<Paragraph | Table> = [
    titulo(p, ancho),
    separador(),
    ...(e?.nomenclatura ? [centrado(e.nomenclatura, { bold: true, size: 22 })] : []),
    ...(e?.objeto ? [centrado(e.objeto, { allCaps: true })] : []),
    caratula(p, ancho),
  ];
  for (const t of p.tablas) {
    const cm = t.columnas.reduce((s, c) => s + c.cm, 0);
    const anchos = t.columnas.map((c) => Math.round((c.cm / cm) * ancho));
    anchos[anchos.length - 1] += ancho - anchos.reduce((s, a) => s + a, 0);
    salida.push(separador());
    if (t.titulo) salida.push(parrafo([run(t.titulo, { bold: true })], { alineacion: 'izquierda', pegado: true }));
    salida.push(
      new Table({
        width: { size: ancho, type: WidthType.DXA },
        columnWidths: anchos,
        layout: TableLayoutType.FIXED,
        borders: BORDES,
        rows: [
          new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: t.columnas.map(
              (c, i) =>
                new TableCell({
                  width: { size: anchos[i], type: WidthType.DXA },
                  shading: fondo(AZUL),
                  margins: c.angosta ? MARGEN_ANGOSTO : MARGEN_CELDA,
                  verticalAlign: e ? VerticalAlign.CENTER : VerticalAlign.TOP,
                  children: [parrafo([run(c.titulo, { bold: true })], { alineacion: 'centro' })],
                }),
            ),
          }),
          ...t.filas.map(
            (f) =>
              new TableRow({
                cantSplit: false,
                children: f.map(
                  (bloques, i) =>
                    new TableCell({
                      width: { size: anchos[i], type: WidthType.DXA },
                      margins: t.columnas[i].angosta ? MARGEN_ANGOSTO : MARGEN_CELDA,
                      verticalAlign: VerticalAlign.TOP,
                      children: contenido(bloques, anchos[i], t.columnas[i].alineacion),
                    }),
                ),
              }),
          ),
        ],
      }),
    );
  }
  if (p.nota) salida.push(separador(), parrafo([run(p.nota, { italics: true })]));
  return salida;
}
