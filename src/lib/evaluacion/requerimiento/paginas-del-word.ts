/**
 * Un Word leído por páginas, con la numeración que Word pone sola.
 *
 * POR QUÉ (César, documento 24, 14/12/2026)
 *
 * Un requerimiento en Word salía «Sin paginación (Word) · pares · Numeral 2
 * · Literal c)». «La página debe indicar de qué página del requerimiento
 * […] se encuentra, por lo que no debe decir sin paginación». Tres causas:
 *
 *   · La página. Word no la guarda como dato, pero al guardar deja una marca
 *     donde terminó cada hoja (`w:lastRenderedPageBreak`). Si está, se usa.
 *     Si no —lo descargado de A-LexIA, Google Docs o WPS—, se calcula con el
 *     tamaño de la hoja, los márgenes, la letra y las tablas, y se dice que
 *     es aproximada.
 *   · El numeral. «3.2.1» y «c)» suelen ser numeración automática: no están
 *     en el texto del párrafo, sino en las listas del documento.
 *   · Las tablas. Cada celda salía como un párrafo suelto, y la cantidad
 *     «2 pares» se tomaba por el numeral 2, «pares». Ahora la fila va junta:
 *     «| Guantes | 2 pares |».
 */
import JSZip from 'jszip';
import * as cheerio from 'cheerio';
import type { AnyNode, Element } from 'domhandler';

export interface WordPorPaginas {
  paginas: string[];
  /** Calculadas, porque el archivo no trae las marcas de Word. */
  estimadas: boolean;
}

const hijos = (n: Element, nombre?: string) => n.children.filter((c: AnyNode): c is Element => c.type === 'tag' && (!nombre || c.name === nombre));
const hijo = (n: Element | undefined, nombre: string) => (n ? hijos(n, nombre)[0] : undefined);
const val = (n: Element | undefined, atributo = 'w:val') => n?.attribs[atributo];
const num = (t: string | undefined) => (t === undefined || Number.isNaN(Number(t)) ? undefined : Number(t));

// ── Estilos ────────────────────────────────────────────────────────

interface Formato {
  /** Puntos. */
  letra: number;
  fuente: string;
  antes: number;
  despues: number;
  /** Múltiplo del alto de la letra, o puntos fijos. */
  interlineado: { multiplo: number } | { puntos: number };
  izquierda: number;
  derecha: number;
  juntar: boolean;
  saltoAntes: boolean;
  lista?: { id: string; nivel: number };
}

type Parcial = Partial<Formato>;

/** La del tema («minorHAnsi») es Calibri o Aptos: miden casi lo mismo. */
const fuenteDe = (n: Element | undefined) => val(n, 'w:ascii') ?? (val(n, 'w:asciiTheme') ? 'Calibri' : undefined);

function formatoDe(pPr: Element | undefined, rPr: Element | undefined): Parcial {
  const f: Parcial = {};
  const letra = num(val(hijo(rPr, 'w:sz')));
  if (letra) f.letra = letra / 2;
  const fuente = fuenteDe(hijo(rPr, 'w:rFonts'));
  if (fuente) f.fuente = fuente;
  const esp = hijo(pPr, 'w:spacing');
  const antes = num(val(esp, 'w:before'));
  const despues = num(val(esp, 'w:after'));
  const linea = num(val(esp, 'w:line'));
  if (antes !== undefined) f.antes = antes / 20;
  if (despues !== undefined) f.despues = despues / 20;
  if (linea) f.interlineado = /exact|atLeast/.test(val(esp, 'w:lineRule') ?? '') ? { puntos: linea / 20 } : { multiplo: linea / 240 };
  const sangria = hijo(pPr, 'w:ind');
  const izquierda = num(val(sangria, 'w:left') ?? val(sangria, 'w:start'));
  const derecha = num(val(sangria, 'w:right') ?? val(sangria, 'w:end'));
  if (izquierda !== undefined) f.izquierda = izquierda / 20;
  if (derecha !== undefined) f.derecha = derecha / 20;
  const juntar = hijo(pPr, 'w:contextualSpacing');
  if (juntar) f.juntar = !/^(0|false)$/.test(val(juntar) ?? '');
  const salto = hijo(pPr, 'w:pageBreakBefore');
  if (salto) f.saltoAntes = !/^(0|false)$/.test(val(salto) ?? '');
  const lista = hijo(pPr, 'w:numPr');
  const id = val(hijo(lista, 'w:numId'));
  if (id !== undefined) f.lista = { id, nivel: num(val(hijo(lista, 'w:ilvl'))) ?? 0 };
  return f;
}

const BASE: Formato = { letra: 10, fuente: 'Times New Roman', antes: 0, despues: 0, interlineado: { multiplo: 1 }, izquierda: 0, derecha: 0, juntar: false, saltoAntes: false };

function leerEstilos(xml: string | undefined): (id: string | undefined) => Formato {
  const $ = cheerio.load(xml ?? '<w:styles/>', { xml: true });
  const raiz = $('w\\:styles')[0] as Element | undefined;
  const porDefecto = hijo(raiz, 'w:docDefaults');
  const base: Formato = { ...BASE, ...formatoDe(hijo(hijo(porDefecto, 'w:pPrDefault'), 'w:pPr'), hijo(hijo(porDefecto, 'w:rPrDefault'), 'w:rPr')) };
  const estilos = new Map<string, Element>();
  let normal = '';
  for (const e of raiz ? hijos(raiz, 'w:style') : []) {
    if (e.attribs['w:type'] !== 'paragraph') continue;
    estilos.set(e.attribs['w:styleId'], e);
    if (/^(1|true)$/.test(e.attribs['w:default'] ?? '')) normal = e.attribs['w:styleId'];
  }
  const listos = new Map<string, Formato>();
  const resolver = (id: string, vueltas = 0): Formato => {
    const ya = listos.get(id);
    if (ya) return ya;
    const e = estilos.get(id);
    if (!e || vueltas > 12) return base;
    const padre = val(hijo(e, 'w:basedOn'));
    const f = { ...(padre ? resolver(padre, vueltas + 1) : base), ...formatoDe(hijo(e, 'w:pPr'), hijo(e, 'w:rPr')) };
    listos.set(id, f);
    return f;
  };
  return (id) => resolver(id && estilos.has(id) ? id : normal);
}

// ── Numeración automática ──────────────────────────────────────────

interface Nivel {
  desde: number;
  formato: string;
  texto: string;
}

const romano = (n: number): string => {
  const t: Array<[number, string]> = [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let r = '';
  for (const [v, s] of t) while (n >= v) (r += s), (n -= v);
  return r;
};
const letraDe = (n: number): string => String.fromCharCode(97 + ((n - 1) % 26)).repeat(Math.ceil(n / 26));

function escribir(n: number, formato: string): string {
  if (formato === 'lowerLetter') return letraDe(n);
  if (formato === 'upperLetter') return letraDe(n).toUpperCase();
  if (formato === 'lowerRoman') return romano(n).toLowerCase();
  if (formato === 'upperRoman') return romano(n);
  if (formato === 'decimalZero') return String(n).padStart(2, '0');
  return String(n);
}

/** Devuelve, párrafo a párrafo y en orden, la marca que Word muestra: «3.2.1.», «c)». */
function numerador(xml: string | undefined): (lista: { id: string; nivel: number } | undefined) => string {
  if (!xml) return () => '';
  const $ = cheerio.load(xml, { xml: true });
  const raiz = $('w\\:numbering')[0] as Element | undefined;
  const nivelesDe = (n: Element) =>
    new Map(
      hijos(n, 'w:lvl').map((l): [number, Nivel] => [
        Number(l.attribs['w:ilvl']),
        { desde: num(val(hijo(l, 'w:start'))) ?? 1, formato: val(hijo(l, 'w:numFmt')) ?? 'decimal', texto: val(hijo(l, 'w:lvlText')) ?? '' },
      ]),
    );
  const abstractos = new Map((raiz ? hijos(raiz, 'w:abstractNum') : []).map((a) => [a.attribs['w:abstractNumId'], nivelesDe(a)]));
  const listas = new Map<string, { abstracto: string; niveles: Map<number, Nivel>; reinicios: Map<number, number> }>();
  for (const n of raiz ? hijos(raiz, 'w:num') : []) {
    const abstracto = val(hijo(n, 'w:abstractNumId')) ?? '';
    const niveles = new Map(abstractos.get(abstracto) ?? []);
    const reinicios = new Map<number, number>();
    for (const o of hijos(n, 'w:lvlOverride')) {
      const k = Number(o.attribs['w:ilvl']);
      const desde = num(val(hijo(o, 'w:startOverride')));
      if (desde !== undefined) reinicios.set(k, desde);
      for (const [i, l] of nivelesDe(o)) niveles.set(i, l);
    }
    listas.set(n.attribs['w:numId'], { abstracto, niveles, reinicios });
  }
  // Las listas que comparten definición siguen una misma cuenta, salvo que
  // una diga que empieza de nuevo.
  const cuentas = new Map<string, number[]>();
  const empezadas = new Set<string>();
  return (p) => {
    const l = p && p.id !== '0' ? listas.get(p.id) : undefined;
    const nivel = l?.niveles.get(p!.nivel);
    if (!l || !nivel) return '';
    const cuenta = cuentas.get(l.abstracto) ?? [];
    cuentas.set(l.abstracto, cuenta);
    if (!empezadas.has(p!.id)) {
      empezadas.add(p!.id);
      for (const [k, desde] of l.reinicios) cuenta[k] = desde - 1;
    }
    cuenta[p!.nivel] = (cuenta[p!.nivel] ?? nivel.desde - 1) + 1;
    cuenta.length = p!.nivel + 1;
    if (nivel.formato === 'bullet' || nivel.formato === 'none') return '';
    return nivel.texto
      .replace(/%(\d)/g, (_, d) => {
        const k = Number(d) - 1;
        const otro = l.niveles.get(k);
        return escribir(cuenta[k] ?? otro?.desde ?? 1, otro?.formato ?? 'decimal');
      })
      .trim();
  };
}

// ── El texto y su alto ─────────────────────────────────────────────

const ANGOSTAS = /[iljtfrI.,;:'|!()\[\]\s-]/;
const ANCHAS = /[mwMW@%]/;
/** El ancho medio de cada letra frente a Arial. */
const DE_LA_FUENTE: Array<[RegExp, number, number]> = [
  // fuente, ancho, alto de línea
  [/narrow/i, 0.82, 1.15],
  [/calibri|carlito|aptos/i, 0.9, 1.22],
  [/times|garamond|cambria/i, 0.9, 1.15],
  [/verdana|tahoma/i, 1.12, 1.21],
];
const medidas = (fuente: string) => DE_LA_FUENTE.find(([r]) => r.test(fuente)) ?? [/./, 1, 1.15];

function anchoDe(texto: string, letra: number, fuente: string): number {
  let w = 0;
  for (const c of texto) w += ANCHAS.test(c) ? 0.84 : ANGOSTAS.test(c) ? 0.29 : /[A-ZÁÉÍÓÚÑ]/.test(c) ? 0.69 : 0.55;
  // El 3 % es lo que se pierde al no partir palabras. Medido con ocho Word
  // reales de 3 a 236 páginas: en los de menos de 70, casi todo cae en su
  // página o en la de al lado (14/12/2026).
  return w * letra * medidas(fuente)[1] * 1.03;
}

interface Parrafo {
  texto: string;
  alto: number;
  lineas: number;
  formato: Formato;
  estilo: string;
  /** Marcas de Word dentro del párrafo, y si la primera va antes del texto. */
  marcas: number;
  marcaAlInicio: boolean;
  saltos: number;
  saltoAlInicio: boolean;
}

const EMU = 12_700;

/** Lee un documento de Word y lo reparte en páginas. */
export async function wordPorPaginas(docx: Buffer): Promise<WordPorPaginas> {
  const zip = await JSZip.loadAsync(docx);
  const leer = async (ruta: string) => (zip.file(ruta) ? zip.file(ruta)!.async('string') : undefined);
  const [documento, estilosXml, listasXml, app] = await Promise.all([
    leer('word/document.xml'),
    leer('word/styles.xml'),
    leer('word/numbering.xml'),
    leer('docProps/app.xml'),
  ]);
  if (!documento) return { paginas: [], estimadas: true };
  const $ = cheerio.load(documento, { xml: true });
  const cuerpo = $('w\\:body')[0] as Element | undefined;
  if (!cuerpo) return { paginas: [], estimadas: true };
  const estiloDe = leerEstilos(estilosXml);
  const marcaDe = numerador(listasXml);

  function leerParrafo(p: Element, ancho: number): Parrafo {
    const pPr = hijo(p, 'w:pPr');
    const estilo = val(hijo(pPr, 'w:pStyle')) ?? '';
    const propio = formatoDe(pPr, undefined);
    const heredado = estiloDe(estilo);
    const formato: Formato = { ...heredado, ...propio };
    // «numId» en el párrafo y el nivel en el estilo, o al revés.
    if (propio.lista && heredado.lista && !hijo(hijo(pPr, 'w:numPr'), 'w:ilvl')) formato.lista = { id: propio.lista.id, nivel: heredado.lista.nivel };
    let texto = '';
    let marcas = 0;
    let saltos = 0;
    let marcaAlInicio = false;
    let saltoAlInicio = false;
    let imagenes = 0;
    let letra = 0;
    const visitar = (n: Element) => {
      for (const h of hijos(n)) {
        if (h.name === 'w:t') texto += h.children.map((c) => (c.type === 'text' ? (c as unknown as { data: string }).data : '')).join('');
        else if (h.name === 'w:tab') texto += '\t';
        else if (h.name === 'w:noBreakHyphen') texto += '-';
        else if (h.name === 'w:lastRenderedPageBreak') {
          if (marcas++ === 0 && !texto.trim()) marcaAlInicio = true;
        } else if (h.name === 'w:br') {
          if (h.attribs['w:type'] !== 'page') texto += '\n';
          else if (saltos++ === 0 && !texto.trim()) saltoAlInicio = true;
        } else if (h.name === 'wp:inline') {
          imagenes += (num(hijo(h, 'wp:extent')?.attribs.cy) ?? 0) / EMU;
        } else if (h.name === 'w:rPr') {
          const sz = num(val(hijo(h, 'w:sz')));
          if (sz) letra = Math.max(letra, sz / 2);
          const fuente = fuenteDe(hijo(h, 'w:rFonts'));
          if (fuente) formato.fuente = fuente;
        } else if (!['w:pPr', 'w:del', 'w:instrText', 'mc:Fallback', 'wp:anchor', 'w:txbxContent', 'w:pict'].includes(h.name)) visitar(h);
      }
    };
    visitar(p);
    if (!letra) letra = num(val(hijo(hijo(pPr, 'w:rPr'), 'w:sz'))) && !texto.trim() ? num(val(hijo(hijo(pPr, 'w:rPr'), 'w:sz')))! / 2 : formato.letra;
    formato.letra = letra;
    const marca = marcaDe(formato.lista);
    const conMarca = marca && texto.trim() ? `${marca} ${texto.trim()}` : texto;
    const util = Math.max(40, ancho - formato.izquierda - formato.derecha);
    const lineas = conMarca.split('\n').reduce((s, l) => s + Math.max(1, Math.ceil(anchoDe(l, letra, formato.fuente) / util)), 0);
    const altoDeLinea = 'puntos' in formato.interlineado ? Math.max(formato.interlineado.puntos, 1) : letra * medidas(formato.fuente)[2] * formato.interlineado.multiplo;
    return { texto: conMarca.replace(/[ \t]+/g, ' ').trim(), alto: lineas * altoDeLinea + imagenes, lineas, formato, estilo, marcas, marcaAlInicio, saltos, saltoAlInicio };
  }

  // Cada bloque con lo que ocupa; las secciones cambian la hoja.
  interface Bloque {
    texto: string;
    alto: number;
    partible: boolean;
    antes: number;
    despues: number;
    estilo: string;
    juntar: boolean;
    marcas: number;
    marcaAlInicio: boolean;
    saltoAntes: boolean;
    saltoDespues: boolean;
    hoja: Hoja;
  }
  interface Hoja {
    ancho: number;
    alto: number;
    nueva: boolean;
  }
  const hojaDe = (s: Element | undefined): Hoja => {
    const t = hijo(s, 'w:pgSz');
    const m = hijo(s, 'w:pgMar');
    const p = (n: Element | undefined, a: string, si: number) => Math.abs((num(n?.attribs[a]) ?? si) / 20);
    const columnas = num(val(hijo(s, 'w:cols'), 'w:num')) ?? 1;
    const ancho = p(t, 'w:w', 11_906) - p(m, 'w:left', 1_440) - p(m, 'w:right', 1_440);
    return { ancho: ancho / columnas, alto: (p(t, 'w:h', 16_838) - p(m, 'w:top', 1_440) - p(m, 'w:bottom', 1_440)) * columnas, nueva: val(hijo(s, 'w:type')) !== 'continuous' };
  };
  const elementos: Element[] = [];
  const aplanar = (n: Element) => {
    for (const h of hijos(n)) {
      if (h.name === 'w:p' || h.name === 'w:tbl' || h.name === 'w:sectPr') elementos.push(h);
      else if (h.name === 'w:sdt') aplanar(hijo(h, 'w:sdtContent') ?? h);
      else if (h.name === 'w:ins' || h.name === 'w:customXml') aplanar(h);
    }
  };
  aplanar(cuerpo);
  // La sección la describe su último párrafo: se asigna de atrás adelante.
  const hojas: Hoja[] = new Array(elementos.length);
  const finDeSeccion = new Set<number>();
  let hoja = hojaDe(undefined);
  for (let i = elementos.length - 1; i >= 0; i--) {
    const e = elementos[i];
    const s = e.name === 'w:sectPr' ? e : e.name === 'w:p' ? hijo(hijo(e, 'w:pPr'), 'w:sectPr') : undefined;
    if (s) {
      if (e.name === 'w:p' && hoja.nueva) finDeSeccion.add(i);
      hoja = hojaDe(s);
    }
    hojas[i] = hoja;
  }

  const bloques: Bloque[] = [];
  const deParrafo = (p: Parrafo, h: Hoja, finSeccion: boolean): Bloque => ({
    texto: p.texto,
    alto: p.alto,
    partible: p.lineas > 1,
    antes: p.formato.antes,
    despues: p.formato.despues,
    estilo: p.estilo,
    juntar: p.formato.juntar,
    marcas: p.marcas,
    marcaAlInicio: p.marcaAlInicio,
    saltoAntes: p.formato.saltoAntes || p.saltoAlInicio,
    saltoDespues: (p.saltos > 0 && !p.saltoAlInicio) || finSeccion,
    hoja: h,
  });
  const deTabla = (t: Element, h: Hoja, ancho: number) => {
    const columnas = hijos(hijo(t, 'w:tblGrid') ?? t, 'w:gridCol').map((g) => (num(g.attribs['w:w']) ?? 0) / 20);
    const total = columnas.reduce((a, b) => a + b, 0) || ancho;
    for (const fila of hijos(t, 'w:tr')) {
      let col = 0;
      let altoDeFila = (num(val(hijo(hijo(fila, 'w:trPr'), 'w:trHeight'))) ?? 0) / 20;
      const celdas = hijos(fila, 'w:tc').map((tc) => {
        const tcPr = hijo(tc, 'w:tcPr');
        const abarca = num(val(hijo(tcPr, 'w:gridSpan'))) ?? 1;
        const w = columnas.slice(col, col + abarca).reduce((a, b) => a + b, 0) || total / Math.max(1, hijos(fila, 'w:tc').length);
        col += abarca;
        const parrafos: Parrafo[] = [];
        const meter = (n: Element) => {
          for (const x of hijos(n)) {
            if (x.name === 'w:p') parrafos.push(leerParrafo(x, Math.max(20, w - 10.8)));
            else if (['w:tbl', 'w:tr', 'w:tc', 'w:sdt', 'w:sdtContent', 'w:ins'].includes(x.name)) meter(x);
          }
        };
        meter(tc);
        altoDeFila = Math.max(altoDeFila, parrafos.reduce((s, p) => s + p.alto + p.formato.antes + p.formato.despues, 0));
        return parrafos;
      });
      const llenas = celdas.map((c) => c.filter((p) => p.texto)).filter((c) => c.length);
      const marcas = Math.max(0, ...celdas.map((c) => c.reduce((s, p) => s + p.marcas, 0)));
      const comun = { alto: altoDeFila + 0.5, partible: altoDeFila > 40, antes: 0, despues: 0, estilo: 'tabla', juntar: false, marcas, marcaAlInicio: celdas.some((c) => c[0]?.marcaAlInicio), saltoAntes: false, saltoDespues: false, hoja: h };
      // Una fila de datos va en una línea. Una fila que es en realidad un
      // apartado entero (los formatos con todo dentro de una tabla) va
      // párrafo a párrafo, para que se vean sus numerales y literales.
      const largo = llenas.flat().reduce((s, p) => s + p.texto.length, 0);
      if (llenas.length > 1 && largo <= 600 && llenas.every((c) => c.length <= 3)) {
        bloques.push({ ...comun, texto: `| ${llenas.map((c) => c.map((p) => p.texto.replace(/\n/g, ' ')).join(' ')).join(' | ')} |` });
        continue;
      }
      const parrafos = llenas.flat();
      if (!parrafos.length) bloques.push({ ...comun, texto: '' });
      parrafos.forEach((p, i) =>
        bloques.push({ ...comun, texto: p.texto, alto: comun.alto / parrafos.length, marcas: 0, marcaAlInicio: i === 0 && comun.marcaAlInicio, ...(i === (comun.marcaAlInicio ? 0 : parrafos.length - 1) ? { marcas } : {}) }),
      );
    }
  };
  elementos.forEach((e, i) => {
    if (e.name === 'w:p') bloques.push(deParrafo(leerParrafo(e, hojas[i].ancho), hojas[i], finDeSeccion.has(i)));
    else if (e.name === 'w:tbl') deTabla(e, hojas[i], hojas[i].ancho);
  });

  const declaradas = num(/<Pages>(\d+)<\/Pages>/.exec(app ?? '')?.[1]);
  const marcas = bloques.reduce((s, b) => s + b.marcas, 0);
  const conMarcas = marcas > 0;
  const numeroDe = conMarcas ? porMarcas(bloques) : porMedida(bloques);
  // El total que Word anotó al guardar corrige lo que se desvía la cuenta.
  const ultima = Math.max(1, ...numeroDe);
  const ajuste = declaradas && declaradas > 1 && ultima > 1 && declaradas !== ultima ? (declaradas - 1) / (ultima - 1) : 1;
  const paginas: string[][] = [];
  bloques.forEach((b, i) => {
    if (!b.texto) return;
    const n = 1 + Math.round((numeroDe[i] - 1) * ajuste);
    while (paginas.length < n) paginas.push([]);
    paginas[n - 1].push(b.texto);
  });
  return { paginas: paginas.map((p) => p.join('\n\n')), estimadas: !conMarcas || Math.abs(ajuste - 1) > 0.05 };
}

/** La página donde EMPIEZA cada bloque, por las marcas que dejó Word. */
function porMarcas(bloques: Array<{ marcas: number; marcaAlInicio: boolean }>): number[] {
  let pagina = 1;
  return bloques.map((b) => {
    const aqui = b.marcaAlInicio ? pagina + 1 : pagina;
    pagina += b.marcas;
    return aqui;
  });
}

/** Lo mismo, acumulando lo que ocupa cada bloque. */
function porMedida(
  bloques: Array<{ alto: number; partible: boolean; antes: number; despues: number; estilo: string; juntar: boolean; saltoAntes: boolean; saltoDespues: boolean; hoja: { alto: number } }>,
): number[] {
  let pagina = 1;
  let y = 0;
  return bloques.map((b, i) => {
    const previo = bloques[i - 1];
    const pegado = b.juntar && previo?.estilo === b.estilo;
    if (b.saltoAntes && y > 0) (pagina++, (y = 0));
    const antes = y === 0 || pegado ? 0 : b.antes;
    const queda = b.hoja.alto - y - antes;
    if (b.alto > queda && (!b.partible || queda < 30) && y > 0) (pagina++, (y = 0));
    else y += antes;
    const aqui = pagina;
    y += b.alto;
    while (y > b.hoja.alto) (pagina++, (y -= b.hoja.alto));
    const sigue = bloques[i + 1];
    if (!(sigue?.juntar && b.juntar && sigue.estilo === b.estilo)) y += b.despues;
    if (b.saltoDespues) (pagina++, (y = 0));
    return aqui;
  });
}

/** El texto con la marca de página que leen el auditor y el índice. */
export const conMarcasDePagina = (paginas: string[]): string => paginas.map((t, i) => `[[PÁGINA ${i + 1}]]\n${t}`).join('\n\n');
