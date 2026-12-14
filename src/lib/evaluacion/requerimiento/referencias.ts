/**
 * Las referencias internas del requerimiento: anexos y numerales a los que
 * remite, numeración repetida e ítems repetidos en un cuadro.
 *
 * POR QUÉ (César, 14/12/2026, requerimiento de un servicio de limpieza)
 *
 * Detalló cinco errores que la evaluación no vio o vio a medias: la
 * estructura de costos se busca en el Anexo N.° 4 y está en el N.° 2; el
 * Anexo N.° 4 no existe; se remite al numeral 6.14 por los requisitos del
 * personal y el 6.14 trata de la anticorrupción; hay dos numerales 5.10, y
 * dos ítems 28 en el Anexo N.° 1. Pide corregirlos y publicar la versión
 * completa.
 *
 * Contar y buscar lo hace el código. Lo único que no puede decidir es si el
 * numeral o el anexo al que se remite trata de lo que dice la frase: esas
 * parejas van al modelo (`lectura-de-conjunto.ts`), con el título de cada
 * uno. «En el Anexo N.° 4 se muestra la fachada», y el 4 es el registro de
 * asistencia: la fachada está en el 5.
 */

export interface Remision {
  /** El numeral donde está la remisión. */
  desde: string;
  pagina: string;
  frase: string;
  /** «numeral 6.14», «Anexo N.° 4». */
  destino: string;
  /** El título de lo que hay ahí. */
  titulo: string;
}

export interface ErrorDeReferencia {
  clase: 'anexo_inexistente' | 'numeral_inexistente' | 'numeral_ajeno' | 'numeracion_repetida' | 'item_repetido';
  /** Para la lista de la observación, en una oración. */
  texto: string;
  /** Literal, para ubicarlo. */
  frase: string;
  pagina: string;
}

const plano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();

const PAGINA = /^\[\[PÁGINA (\d+)\]\]$/;
const ANEXO = String.raw`anexos?\s*(?:N[.°ºo]*\s*)?0*(\d{1,2})(?!\d)`;
const TITULO_DE_ANEXO = new RegExp(String.raw`^[\s|]*${ANEXO}\s*[-–—:.|]*\s*(.{0,110})$`, 'i');
const EN_LA_LISTA = new RegExp(String.raw`^[\s|]*[•·\-–*▪]\s*${ANEXO}\s*[:.–-]\s*(\p{L}.{5,110})$`, 'iu');
const MENCION_DE_ANEXO = new RegExp(ANEXO, 'gi');
/** Los anexos que el postor presenta con su oferta son de las bases, no del requerimiento. */
const ANEXO_DE_LAS_BASES = /experiencia del postor|reorganizaci[óo]n societaria|en su oferta|en la oferta|declaraci[óo]n jurada|promesa de consorcio|micro (?:o|y) peque[ñn]a|oferta econ[óo]mica/i;
/** Un anexo o un numeral de otra norma o de otro documento no es de este. */
const DE_OTRO = /^\W{0,3}(?:\([^)]{0,40}\)\s*)?(?:del?|de\s+las?|de\s+los)\s+(?:la\s+|el\s+|las\s+|los\s+)?(?:art[íi]culo|ley|reglamento|directiva|decreto|bases|resoluci[óo]n|norma|NTP|TUO|c[óo]digo|contrato|gu[íi]a|lineamientos|texto)/i;
/** La línea de un índice: «Anexo N.° 4 ......... 25». */
const DE_UN_INDICE = /(?:\.{3,}|…|\t)\s*\d{1,3}\s*$/;
const NUMERAL = /^[\s|]*(\d{1,2}(?:\.\d{1,2}){1,4})\.?\s+([A-ZÁÉÍÓÚÑ(«"][^|]{2,140})/;
const MENCION_DE_NUMERAL = /\bnumeral(?:es)?\s+(\d{1,2}(?:\.\d{1,2}){1,4})\b/gi;

/** La oración que contiene la posición, sin pasar de 260 caracteres. */
function oracionEn(linea: string, i: number): string {
  const desde = Math.max(linea.lastIndexOf('. ', i) + 1, linea.lastIndexOf('|', i) + 1, i - 170, 0);
  const punto = linea.slice(i).search(/\.\s+[A-ZÁÉÍÓÚÑ]|\||$/);
  return linea.slice(desde, Math.min(i + punto + 1, i + 150)).replace(/\s+/g, ' ').trim();
}

interface Linea {
  t: string;
  pagina: string;
  numeral: string;
  zona: string;
}

/** La oración de una mención. En un PDF cada renglón es una línea: se junta con el anterior y el siguiente. */
function fraseEntera(lineas: Linea[], i: number, donde: number): string {
  const l = lineas[i];
  if (l.t.includes('|') || l.t.length > 160) return oracionEn(l.t, donde);
  const antes = lineas[i - 1];
  const previa = antes && antes.numeral === l.numeral && !/[.:|]$/.test(antes.t) && antes.t.length > 40 ? `${antes.t} ` : '';
  const sigue = lineas[i + 1];
  const despues = sigue && sigue.numeral === l.numeral && !/\.$/.test(l.t) && l.t.length > 40 ? ` ${sigue.t}` : '';
  return oracionEn(previa + l.t + despues, previa.length + donde);
}

const COMUNES = new Set(['para', 'segun', 'como', 'anexo', 'servicio', 'contratacion', 'formato', 'modelo', 'cuadro']);
const palabras = (t: string) => plano(t).split(' ').filter((p) => p.length >= 5 && !COMUNES.has(p));

export function revisarReferencias(texto: string): { errores: ErrorDeReferencia[]; parejas: Remision[] } {
  const lineas: Linea[] = [];
  const anexos = new Map<string, string>();
  /** Los títulos de la lista de anexos: «• Anexo N.º 4: Formato de control…». */
  const enLaLista = new Map<string, string>();
  let cortado = '';
  const numerales = new Map<string, Array<{ titulo: string; pagina: string; zona: string }>>();
  let pagina = '1';
  let numeral = '';
  /** El anexo en que se está: sus numerales empiezan otra vez desde 1. */
  let zona = '';
  for (const cruda of texto.split(/\r?\n/)) {
    const t = cruda.trim();
    const p = PAGINA.exec(t);
    if (p) {
      pagina = p[1];
      continue;
    }
    if (!t || DE_UN_INDICE.test(t)) continue;
    // El título que sigue en el otro renglón: «…del personal supervisor de / limpieza».
    if (cortado && /^\p{Ll}/u.test(t) && !/\.$/.test(enLaLista.get(cortado)!)) enLaLista.set(cortado, `${enLaLista.get(cortado)} ${t}`.slice(0, 160));
    cortado = '';
    const item = EN_LA_LISTA.exec(t);
    if (item && !enLaLista.has(item[1])) {
      enLaLista.set(item[1], item[2].replace(/[|\s]+$/, '').trim());
      cortado = item[1];
    }
    const a = TITULO_DE_ANEXO.exec(t);
    // «ANEXO N.° 2 – ESTRUCTURA DE COSTOS», no «Anexo N.° 2, donde se indica…».
    if (a && !/^[,;)]|\b(?:se|debe|deben|ser[áa]|donde|seg[úu]n|conforme|adjunt[oa])\b/i.test(a[2]) && !DE_OTRO.test(` ${a[2]}`)) {
      zona = `Anexo N.° ${a[1]}`;
      if (!anexos.get(a[1])) anexos.set(a[1], a[2].replace(/x{4,}|[|\s]+$/gi, '').trim());
      numeral = '';
      lineas.push({ t, pagina, numeral: zona, zona });
      continue;
    }
    // El título de un anexo suele ir en el renglón siguiente.
    if (zona && lineas.at(-1)?.numeral === zona && !anexos.get(zona.slice(9)) && t.length <= 110) anexos.set(zona.slice(9), t.replace(/\|/g, ' ').trim());
    const n = NUMERAL.exec(t);
    if (n && !/^(?:soles|m2|m²|kg|metros)\b/i.test(n[2])) {
      numeral = n[1];
      const titulo = n[2].split(/[:.](?:\s|$)/)[0].replace(/\s+/g, ' ').trim();
      numerales.set(n[1], [...(numerales.get(n[1]) ?? []), { titulo, pagina, zona }]);
    }
    lineas.push({ t, pagina, numeral: numeral || zona, zona });
  }

  const errores: ErrorDeReferencia[] = [];
  const parejas: Remision[] = [];
  const donde = (l: { numeral: string }) => (l.numeral ? (/^\d/.test(l.numeral) ? `El numeral ${l.numeral}` : `El ${l.numeral}`) : 'El requerimiento');
  const yaDicho = new Set<string>();
  const anotar = (clave: string, e: ErrorDeReferencia) => {
    if (yaDicho.has(clave)) return;
    yaDicho.add(clave);
    errores.push(e);
  };

  const mayor = Math.max(0, ...[...anexos.keys()].map(Number));
  for (const [i, l] of lineas.entries()) {
    const esTitulo = TITULO_DE_ANEXO.test(l.t) && /^Anexo/.test(l.numeral) && l.t.length <= 130;
    // Si el documento no trae ningún anexo, van aparte: no es un error.
    if (anexos.size > 0 && !esTitulo) {
      for (const m of l.t.matchAll(MENCION_DE_ANEXO)) {
        const resto = l.t.slice(m.index! + m[0].length);
        if (Number(m[1]) === 0 || DE_OTRO.test(resto)) continue;
        const frase = fraseEntera(lineas, i, m.index!);
        if (anexos.has(m[1])) {
          const titulo = enLaLista.get(m[1]) || anexos.get(m[1]);
          if (titulo && !EN_LA_LISTA.test(l.t) && !ANEXO_DE_LAS_BASES.test(frase) && palabras(frase).length >= 2) parejas.push({ desde: l.numeral, pagina: l.pagina, frase, destino: `Anexo N.° ${m[1]}`, titulo });
          continue;
        }
        if (Number(m[1]) > mayor + 3 || ANEXO_DE_LAS_BASES.test(frase)) continue;
        // ¿Lo que se busca está en otro anexo? «estructura de costos».
        const deLaFrase = new Set(palabras(frase));
        const otro = [...anexos].find(([, titulo]) => {
          const suyas = palabras(titulo);
          return suyas.length > 0 && suyas.filter((w) => deLaFrase.has(w)).length >= Math.min(2, suyas.length);
        });
        anotar(`anexo ${m[1]} ${otro?.[0] ?? ''} ${otro ? '' : l.numeral}`, {
          clase: 'anexo_inexistente',
          frase,
          pagina: l.pagina,
          texto: otro
            ? `${donde(l)} remite al Anexo N.° ${m[1]} («${frase}»), pero ese contenido está en el Anexo N.° ${otro[0]} (${otro[1]}).`
            : `${donde(l)} menciona el Anexo N.° ${m[1]} («${frase}»), que no está en el documento.`,
        });
      }
    }
    for (const m of l.t.matchAll(MENCION_DE_NUMERAL)) {
      if (DE_OTRO.test(l.t.slice(m.index! + m[0].length))) continue;
      const destino = numerales.get(m[1]);
      const frase = fraseEntera(lineas, i, m.index!);
      if (destino) {
        if (m[1] !== l.numeral) parejas.push({ desde: l.numeral, pagina: l.pagina, frase, destino: `numeral ${m[1]}`, titulo: destino.map((d) => d.titulo).join(' / ') });
      } else if ([...numerales.keys()].filter((k) => k.split('.')[0] === m[1].split('.')[0]).length >= 3) {
        // Solo si de ese apartado se reconocieron varios: si no, puede ser
        // que su numeración no se haya leído.
        anotar(`numeral ${m[1]}`, { clase: 'numeral_inexistente', frase, pagina: l.pagina, texto: `${donde(l)} remite al numeral ${m[1]} («${frase}»), que no existe en el documento.` });
      }
    }
  }

  const repetidos: ErrorDeReferencia[] = [];
  for (const [n, veces] of numerales) {
    for (const z of new Set(veces.map((v) => v.zona))) {
      const titulos = veces.filter((v) => v.zona === z).filter((v, i, xs) => xs.findIndex((x) => plano(x.titulo) === plano(v.titulo)) === i);
      if (titulos.length < 2) continue;
      repetidos.push({
        clase: 'numeracion_repetida',
        frase: `${n} ${titulos[1].titulo}`,
        pagina: titulos[1].pagina,
        texto: `El numeral ${n} está repetido, con contenidos distintos: ${titulos.map((t) => `«${t.titulo.slice(0, 80)}» (pág. ${t.pagina})`).join(' y ')}.`,
      });
    }
  }
  // Muchos a la vez no son un descuido: es otra parte del documento que
  // empieza a numerar desde el principio.
  if (repetidos.length <= 4) errores.push(...repetidos);

  errores.push(...itemsRepetidos(lineas));
  return { errores: errores.slice(0, 12), parejas: parejas.slice(0, 40) };
}

/**
 * Un cuadro numerado 26, 27, 28, 28, 29: el 28 está en dos filas distintas.
 * O 1, 2, 3 y, tras un subtítulo, otra vez 2, 3, 4. En un PDF las filas no
 * traen separadores: ahí solo se miran los cuadros de los anexos.
 */
function itemsRepetidos(lineas: Linea[]): ErrorDeReferencia[] {
  const salida: ErrorDeReferencia[] = [];
  let filas: Array<{ n: number; que: string; pagina: string; donde: string }> = [];
  const cerrar = () => {
    const seguidas = filas.filter((f, i) => i > 0 && f.n === filas[i - 1].n + 1).length;
    // Si los números no van seguidos, son cantidades o celdas combinadas.
    if (filas.length >= 5 && seguidas >= (filas.length - 1) * 0.7) {
      const pares = [...new Set(filas.map((f) => f.n))].flatMap((n) => {
        const suyas = filas.filter((f) => f.n === n && f.que);
        return suyas.length > 1 && plano(suyas[0].que) !== plano(suyas[1].que) ? [{ n, a: suyas[0], b: suyas[1] }] : [];
      });
      if (pares.length > 0 && pares.length <= 3) {
        const { a, b } = pares[0];
        const numeros = pares.map((p) => String(p.n)).join(', ').replace(/, (\d+)$/, ' y $1');
        salida.push({
          clase: 'item_repetido',
          frase: b.que,
          pagina: b.pagina,
          texto: `${b.donde ? `En ${/^\d/.test(b.donde) ? `el numeral ${b.donde}` : `el ${b.donde}`}, ` : ''}${pares.length === 1 ? `el ítem ${numeros} está repetido` : `los ítems ${numeros} están repetidos`} en filas distintas: «${a.que.slice(0, 70).trim()}» y «${b.que.slice(0, 70).trim()}».`,
        });
      }
    }
    filas = [];
  };
  let antes = '';
  for (const l of lineas) {
    const deAnexo = /^Anexo/.test(l.zona);
    if (l.zona !== antes || (!l.t.includes('|') && !deAnexo)) cerrar();
    antes = l.zona;
    const celdas = l.t.split('|').map((c) => c.trim());
    if (!celdas[0]) celdas.shift();
    const conTexto = deAnexo && !/^\d{1,3}\.?$/.test(celdas[0] ?? '') ? /^(\d{1,3})\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ].{3,})$/.exec(celdas[0] ?? '') : null;
    if (conTexto) celdas.splice(0, 1, conTexto[1], conTexto[2]);
    if (!/^\d{1,3}\.?$/.test(celdas[0] ?? '') || celdas.length < 2) continue;
    const n = Number(celdas[0].replace('.', ''));
    // Otro cuadro, que empieza desde 1.
    if (filas.length && n === 1) cerrar();
    filas.push({ n, que: celdas.slice(1).find((c) => /[A-Za-zÁÉÍÓÚÑáéíóúñ]{3}/.test(c)) ?? '', pagina: l.pagina, donde: l.numeral });
  }
  cerrar();
  return salida.slice(0, 4);
}
