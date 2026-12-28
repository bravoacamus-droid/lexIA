/**
 * Los documentos como estructura, no como texto.
 *
 * POR QUÉ
 *
 * El requerimiento, el acta de evaluación y la carta de subsanación se
 * armaban como un `string` de Markdown y el Word se reconstruía de ahí.
 * Lo único que llegaba a Word era lo que el Markdown sabe expresar: una
 * tabla es una tabla y ya, sin anchos, sin celdas combinadas, sin saber
 * si era el cuadro de características del Bien N.° 02, la matriz de
 * trazabilidad de una subsanación o una advertencia que se retira antes
 * de firmar.
 *
 * Es exactamente lo que César viene señalando: «los formatos que están
 * en el Software aún no están de acuerdo a la estructura alcanzada».
 *
 * Quien arma un documento emite estas piezas; `word.ts` las compone con
 * las medidas de los modelos de César, y `markdown.ts` saca de ellas el
 * texto para la vista previa y la copia guardada. Una sola fuente: el
 * Markdown y el Word no pueden decir cosas distintas.
 *
 * Cada pieza guarda lo que hace falta para componer la página, no para
 * pintarla: el nivel de un título y su numeral, no su tamaño de letra.
 */

/** Con qué se marca cada elemento de una lista. Igual que en la plantilla. */
export type MarcaDePieza = 'vineta' | 'literal' | 'numero' | 'ninguno';

/** Un título del formato, con su numeración jerárquica. */
export interface PiezaTitulo {
  clase: 'titulo';
  /**
   * El encabezado y el subtítulo del documento no son apartados: van
   * centrados arriba y no se numeran.
   */
  rol?: 'encabezado' | 'subtitulo';
  /** 1 es el apartado; 2 su hija; 3 la hija de esta… */
  nivel: number;
  /**
   * El numeral ya escrito como en el formato —«IV.», «4.1», «A.»—.
   * Vacío en los títulos sueltos de un apartado. Ver `rotuloDeNumeral`.
   */
  numero?: string;
  texto: string;
  /**
   * Los apartados de los informes legales de César van subrayados y con
   * dos puntos: «I. BASE LEGAL:».
   */
  subrayado?: boolean;
}

/** Un párrafo corrido. Puede llevar **negritas** y *cursivas*. */
export interface PiezaParrafo {
  clase: 'parrafo';
  texto: string;
  /**
   * Justificado si no se dice otra cosa. La fecha de una carta va a la
   * derecha y el título de un anexo, centrado.
   */
  alineacion?: 'derecha' | 'centro' | 'izquierda';
  /**
   * Sin espacio detrás. El membrete de una carta —«Señores:», el nombre,
   * «Presente.-»— va en renglones seguidos, no en párrafos sueltos.
   */
  pegado?: boolean;
  /**
   * El numeral del párrafo —«1.1», «3.10»—, colgado a la izquierda con el
   * texto alineado detrás, como en los informes de la SUNARP de César.
   */
  numero?: string;
  /**
   * Una cita textual —el artículo del Reglamento, lo que dijo el área
   * usuaria—: en cursiva, con otra letra y sangrada por los dos lados.
   */
  cita?: boolean;
  /** Sangría de primera línea: los «Que, …» de una resolución. */
  sangriaPrimera?: boolean;
  /**
   * Al margen, aunque venga después de un apartado: el cierre de un
   * informe —«Es todo cuanto informo…», «Atentamente,»— no se sangra con
   * el último apartado.
   */
  margen?: boolean;
  /**
   * Corrido a la derecha: el bloque que identifica al recurrente en un
   * escrito («La empresa …, a usted respetuosamente digo:»).
   */
  desplazado?: boolean;
}

/**
 * El bloque que abre un informe o un memorándum: «PARA : …», «ASUNTO :
 * …», «REFERENCIA : a) … b) …». La etiqueta en negrita, los dos puntos
 * alineados en columna y el valor, de una o más líneas, detrás.
 */
export interface PiezaRotulo {
  clase: 'rotulo';
  etiqueta: string;
  lineas: string[];
  /**
   * Corrido a la derecha, como el rótulo «Expediente N.° / Escrito N.° /
   * Sumilla» de un escrito de apelación, que empieza a 5,5 cm.
   */
  desplazado?: boolean;
}

/** La raya que separa el rótulo del cuerpo del informe. */
export interface PiezaRaya {
  clase: 'raya';
}

/**
 * «**Plazo de entrega:** 30 días calendario».
 *
 * Va aparte del párrafo porque en el formato oficial la etiqueta y su
 * valor son una unidad: la etiqueta siempre en negrita, y el valor
 * detrás, en la misma línea.
 */
export interface PiezaCampo {
  clase: 'campo';
  etiqueta: string;
  valor: string;
  /** Cuando el dato falta y el documento lleva su hueco. */
  pendiente?: boolean;
}

/**
 * Una advertencia normativa que la plantilla incrusta.
 *
 * No es parte del requerimiento: es una instrucción para quien lo
 * redacta, y tiene que distinguirse a simple vista para poder retirarla
 * antes de remitir el expediente.
 */
export interface PiezaNota {
  clase: 'nota';
  texto: string;
}

/** Una enumeración del formato, con su encabezado si lo tiene. */
export interface PiezaLista {
  clase: 'lista';
  /** «Se considera información confidencial, sin carácter limitativo:» */
  encabezado?: string;
  marca: MarcaDePieza;
  elementos: string[];
  /** Por dónde sigue la numeración: una lista cortada por un cuadro continúa en d), no en a). */
  desde?: number;
}

/** Un cuadro del formato. */
export interface PiezaTabla {
  clase: 'tabla';
  /** El título de un cuadro repetible: «Bien N.° 02: Monitor». */
  titulo?: string;
  columnas: string[];
  filas: string[][];
  /**
   * Cuántas filas llevan algo escrito. Las vacías se emiten igual
   * cuando el formato exige el cuadro, pero conviene saberlo para
   * marcarlas.
   */
  conContenido: number;
}

/**
 * El cuadro de datos que abre el requerimiento: órgano, actividad del
 * POI, número de CMN y denominación. Dos columnas, la etiqueta en
 * negrita sobre fondo gris azulado, y sin número.
 */
export interface PiezaDatos {
  clase: 'datos';
  filas: Array<{ etiqueta: string; valor: string; pendiente?: boolean }>;
}

/** Una celda de un cuadro con forma propia. */
export interface CeldaCuadro {
  texto: string;
  /** Etiqueta o cabecera: fondo gris azulado y negrita, como en el modelo. */
  gris?: boolean;
  /**
   * El dato de una ficha de cabecera: el fondo crema (EEECE1) con el que
   * el modelo del acta distingue «[Nombre o razón social del postor]» de
   * su etiqueta.
   */
  crema?: boolean;
  negrita?: boolean;
  /** Cuántas columnas ocupa. */
  columnas?: number;
}

/**
 * Un cuadro que no es «cabecera y filas».
 *
 * El acta de César tiene cuadros que empiezan como ficha —«Nombre o razón
 * social del postor | [●]»— y siguen como tabla —«N.º | Aspecto |
 * Registro»—, con celdas que ocupan dos columnas. Una `PiezaTabla` no
 * puede decir eso.
 */
export interface PiezaCuadro {
  clase: 'cuadro';
  /**
   * Letra propia, en medios puntos. Los anexos del acta, con una columna
   * por requisito, van en Arial 7 en el modelo.
   */
  tamano?: number;
  /** Proporciones de las columnas; se reparten sobre el ancho disponible. */
  proporciones: number[];
  filas: CeldaCuadro[][];
  /**
   * Las filas pueden seguir en la página siguiente. En la ficha del acta
   * no —una fila es un dato y no se parte—, pero en un cuadro de textos
   * largos, como el «Dice / Debe decir», una fila que no cabe entera en
   * lo que queda de hoja saltaba a la siguiente y dejaba media en blanco.
   */
  partible?: boolean;
  /** La primera fila, la de los rótulos, se repite arriba de cada hoja. */
  repetirCabecera?: boolean;
}

/**
 * El cuadro de firmas con que cierra un acta: una fila en blanco para
 * firmar y debajo el nombre y el cargo de cada uno.
 */
export interface PiezaFirmas {
  clase: 'firmas';
  personas: Array<{ nombre?: string; cargo?: string }>;
}

/** La firma de una carta: la línea, el nombre, el cargo y la entidad. */
export interface PiezaFirma {
  clase: 'firma';
  nombre: string;
  cargo?: string;
  entidad?: string;
  /**
   * Centrada si no se dice otra cosa. Los informes y memorándums de César
   * firman a la izquierda.
   */
  alineacion?: 'izquierda' | 'centro';
}

/**
 * A partir de aquí, otra hoja: los anexos del acta van apaisados, como en
 * el modelo, porque llevan una columna por requisito.
 */
export interface PiezaSeccion {
  clase: 'seccion';
  orientacion: 'horizontal' | 'vertical';
  /**
   * La hoja del pliego de observaciones: 1,5 cm de margen y «Pág. X de Y»
   * al pie, contando desde ella (César, documento 32, 28/12/2026).
   */
  pliego?: boolean;
}

/** Un trozo de una celda del pliego: un apartado con su rótulo, o el «Dice / Debe decir». */
export type BloqueDePliego =
  | {
      clase: 'texto';
      /** «Texto observado», en negrita y con dos puntos. */
      rotulo?: string;
      /** Un párrafo por línea. */
      texto?: string;
      /** Copiado de un documento: sus asteriscos no son negritas. */
      literal?: boolean;
      negrita?: boolean;
      vineta?: boolean;
      /** Con la línea fina que lo separa del apartado anterior. */
      raya?: boolean;
    }
  | { clase: 'comparacion'; dice: string; debeDecir: string };

/**
 * El pliego de observaciones del documento 32 de César: el título sobre
 * azul, la carátula y sus tablas. Lo compone `pliego.ts`.
 */
export interface PiezaPliego {
  clase: 'pliego';
  /** Una línea por elemento. */
  titulo: string[];
  /** La nomenclatura (11 puntos, en negrita) y el objeto, centrados bajo el título. */
  encabezado?: { nomenclatura: string; objeto: string };
  datos: Array<{ etiqueta: string; valor: string }>;
  /** El ancho de la columna de las etiquetas; 6,4 cm si no se dice. */
  etiquetaCm?: number;
  tablas: Array<{
    titulo?: string;
    columnas: Array<{ titulo: string; cm: number; alineacion?: 'centro' | 'izquierda' | 'justificado'; /** Con el margen de la celda al mínimo: en 1,5 cm no cabe «Numeral» en negrita. */ angosta?: boolean }>;
    filas: BloqueDePliego[][][];
  }>;
  nota?: string;
}

/** Un hueco que el área usuaria todavía no ha resuelto. */
export interface PiezaPendiente {
  clase: 'pendiente';
  etiqueta: string;
}

export type Pieza =
  | PiezaTitulo
  | PiezaParrafo
  | PiezaCampo
  | PiezaRotulo
  | PiezaRaya
  | PiezaNota
  | PiezaLista
  | PiezaTabla
  | PiezaDatos
  | PiezaCuadro
  | PiezaFirmas
  | PiezaFirma
  | PiezaSeccion
  | PiezaPliego
  | PiezaPendiente;

/**
 * La marca que el usuario o el modelo hayan puesto delante de un
 * elemento: «- », «3. », «b) ». La pone el documento, no el texto.
 */
const MARCA_ESCRITA = /^(?:[-*•]|\d+[.)]|[a-z]{1,2}\))\s+/i;

/** Los renglones de un texto, sin la marca que traigan. */
/**
 * Un texto partido entre lo que son cuadros (renglones `| … |`) y lo que
 * no. Un apartado que el formato pone en lista puede traer un cuadro
 * copiado del proyecto: cada fila salía como una viñeta con barras (las
 * actividades de mensajería del Sr. César, 17/12/2026).
 */
export function tramosConCuadros(texto: string): Array<{ cuadro: boolean; texto: string }> {
  const out: Array<{ cuadro: boolean; texto: string }> = [];
  for (const linea of texto.split('\n')) {
    const cuadro = /^\s*\|.*\|\s*$/.test(linea);
    const ultimo = out[out.length - 1];
    if (ultimo && ultimo.cuadro === cuadro) ultimo.texto += `\n${linea}`;
    else out.push({ cuadro, texto: linea });
  }
  return out.filter((t) => t.texto.trim());
}

export function elementosDeLista(texto: string): string[] {
  return texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.replace(MARCA_ESCRITA, ''));
}

/**
 * Un texto libre —lo que escribe el área usuaria, lo que redacta el
 * modelo, el texto de una opción— convertido en piezas.
 *
 * Cada renglón es un párrafo, como lo era en el Word que salía del
 * Markdown. Los renglones seguidos que empiezan por una marca de lista
 * se juntan en una lista, con la marca que traían: «- » es viñeta,
 * «1. » número, «a) » literal.
 */
export function textoAPiezas(texto: string): Pieza[] {
  const piezas: Pieza[] = [];
  let lista: PiezaLista | null = null;
  // Un cuadro escrito como filas «| a | b |» —el que trae el proyecto del
  // área usuaria, leído del Word con sus cuadros— sale como tabla y no
  // como renglones con barras (TDR de mensajería del Sr. César, 17/12/2026).
  let cuadro: string[][] | null = null;
  const cerrarCuadro = () => {
    if (cuadro && cuadro.length > 0) {
      // Todas las filas con el mismo ancho: el Word dibuja tantas columnas
      // como tenga la cabecera y una celda de más se perdería.
      const ancho = Math.max(...cuadro.map((f) => f.length));
      const [columnas, ...filas] = cuadro.map((f) => Array.from({ length: ancho }, (_, i) => f[i] ?? ''));
      piezas.push({ clase: 'tabla', columnas, filas, conContenido: filas.length });
    }
    cuadro = null;
  };

  for (const bruto of texto.split('\n')) {
    const linea = bruto.trim();
    if (/^\|.*\|$/.test(linea) && linea.length > 2) {
      lista = null;
      // La línea separadora «| --- | --- |» no es una fila.
      if (/^\|(\s*:?-{3,}:?\s*\|)+$/.test(linea)) continue;
      const celdas = linea.slice(1, -1).split('|').map((c) => c.trim());
      (cuadro ??= []).push(celdas);
      continue;
    }
    cerrarCuadro();
    if (!linea) {
      lista = null;
      continue;
    }
    const marca: MarcaDePieza | null = /^[-*•]\s+/.test(linea)
      ? 'vineta'
      : /^\d+[.)]\s+/.test(linea)
        ? 'numero'
        : /^[a-z]{1,2}\)\s+/i.test(linea)
          ? 'literal'
          : null;

    if (marca === null) {
      lista = null;
      piezas.push({ clase: 'parrafo', texto: linea });
      continue;
    }
    if (!lista || lista.marca !== marca) {
      lista = { clase: 'lista', marca, elementos: [] };
      piezas.push(lista);
    }
    lista.elementos.push(linea.replace(MARCA_ESCRITA, ''));
  }
  cerrarCuadro();
  return piezas;
}
