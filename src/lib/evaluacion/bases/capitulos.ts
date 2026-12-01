/**
 * Las bases, partidas por los capítulos de su sección específica.
 *
 * Para revisar el Capítulo IV de unas bases contra el Capítulo IV del
 * estándar hay que saber dónde empieza y dónde acaba en las bases.
 *
 * La pista es el rótulo, pero con tres trampas que se midieron en las
 * cuatro bases integradas de César:
 *
 *   · «CAPÍTULO I» sale tres veces: en el índice, en la Sección General
 *     y en la Específica. La de la Específica es la última.
 *   · El texto cita capítulos —«conforme al Capítulo II de la Sección
 *     General de las presentes bases»—. Un rótulo es «CAPÍTULO N» en
 *     mayúsculas con su título en mayúsculas detrás; una cita, no.
 *   · El estándar trae variantes de un mismo capítulo —la Licitación
 *     Pública Abreviada de Obras tiene dos Capítulo III, uno por sistema
 *     de entrega— y las bases llevan una. Se elige por su título y, si
 *     no lo dice, por la parte de sus textos que está. Contarlos no
 *     basta: en la LP Abreviada de Obras 01-2026 (Huancavelica) las dos
 *     tenían 66, y salía «diseño y construcción» en una de «solo
 *     construcción» (66 de 72 frente a 66 de 83; 01/12/2026).
 *
 * Y una cuarta, del mismo caso: «mediante el ANEXO N° 8», dentro de la
 * proforma, se tomaba por el inicio de los anexos, y casi el 80 % del
 * contrato quedaba sin revisar.
 */
import type { BasesPreparadas, ResultadoTexto } from './cotejo';

export interface CapituloEstandar {
  rotulo: string;
  titulo: string;
  texto: string;
}

export interface CapituloDeLasBases {
  numero: number;
  rotulo: string;
  titulo: string;
  /** El texto del estándar para ese capítulo. */
  estandar: string;
  /** El texto de las bases para ese capítulo. */
  bases: string;
  /**
   * Dónde empieza `bases` dentro del texto preparado de las bases
   * completas: con eso, una cita del capítulo dice su página.
   */
  desde: number;
}

const ROMANOS: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7 };
const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

const RE_ROTULO = /CAP[IÍ]TULO\s+(VII|VI|V|IV|III|II|I)\b[\s.:–-]*([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ ,]{4,})/g;
/** El inicio de los anexos: su carátula o el Anexo N° 1 con su título. */
const RE_ANEXOS = /\bANEXOS\b|\bANEXO\s+N[°º.]*\s*0?1\b\s+DECLARACI/g;
/** Si no está ninguno de los dos, la primera mención. */
const RE_ALGUN_ANEXO = /\bANEXO\b/g;

/** La palabra en que cae una posición del texto. */
function palabraEn(b: BasesPreparadas, caracter: number): number {
  let lo = 0;
  let hi = b.inicios.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (b.inicios[m] <= caracter) lo = m;
    else hi = m - 1;
  }
  return lo;
}

export function partirEnCapitulos(
  b: BasesPreparadas,
  cotejo: ResultadoTexto[],
  capitulos: CapituloEstandar[],
): CapituloDeLasBases[] {
  // Lo que tiene que decir el título detrás de cada rótulo, según el
  // estándar: «REQUERIMIENTO», «EVALUACIÓN», «PROFORMA». Así no cuenta
  // un «[…] CAPÍTULO III DE LA SECCIÓN ESPECÍFICA DE LAS BASES]» que un
  // anexo escribe en mayúsculas.
  const plegar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  const titulosEsperados = new Map<number, string[]>();
  for (const c of capitulos) {
    const n = ROMANOS[c.rotulo.replace(/^CAP[IÍ]TULO\s+/i, '').trim().toUpperCase()];
    const primera = plegar(c.titulo).match(/[A-Z]{3,}/)?.[0];
    if (n && primera) titulosEsperados.set(n, [...(titulosEsperados.get(n) ?? []), primera]);
  }

  // Los rótulos candidatos: con su título, y que no sean una referencia
  // —«CAPÍTULO III REQUERIMIENTO DE LA SECCIÓN ESPECÍFICA DE LAS BASES]»
  // lo escribe un anexo en mayúsculas—.
  const candidatos: Array<{ numero: number; caracter: number }> = [];
  for (const m of b.texto.matchAll(RE_ROTULO)) {
    const n = ROMANOS[m[1]];
    if (!n) continue;
    const esperado = titulosEsperados.get(n);
    const titulo = plegar(m[2]);
    if (esperado && !esperado.some((e) => titulo.includes(e))) continue;
    const detras = plegar(b.texto.slice(m.index ?? 0, (m.index ?? 0) + 90));
    if (/\]|DE LA SECCION|DE LAS BASES|DE LA PRESENTE/.test(detras)) continue;
    candidatos.push({ numero: n, caracter: m.index ?? 0 });
  }
  if (candidatos.length === 0) return [];

  // La cadena de rótulos más larga con números y posiciones crecientes,
  // y entre las igual de largas la más tardía: el índice y la Sección
  // General van antes que la Específica.
  const orden = [...candidatos].sort((x, y) => x.caracter - y.caracter);
  const largo = orden.map(() => 1);
  const previo = orden.map(() => -1);
  for (let i = 0; i < orden.length; i++) {
    for (let j = 0; j < i; j++) {
      if (orden[j].numero < orden[i].numero && largo[j] + 1 >= largo[i]) {
        largo[i] = largo[j] + 1;
        previo[i] = j;
      }
    }
  }
  let fin = 0;
  for (let i = 1; i < orden.length; i++) if (largo[i] >= largo[fin]) fin = i;
  const arranques: Array<{ numero: number; caracter: number }> = [];
  for (let i = fin; i >= 0; i = previo[i]) arranques.unshift(orden[i]);

  // Dónde empiezan los anexos: la primera mención en mayúsculas tras el
  // último capítulo.
  const ultimo = arranques[arranques.length - 1].caracter;
  const primera = (re: RegExp) => [...b.texto.matchAll(re)].map((m) => m.index ?? 0).find((i) => i > ultimo + 500);
  const anexos = primera(RE_ANEXOS) ?? primera(RE_ALGUN_ANEXO) ?? b.texto.length;

  // Qué parte de cada capítulo del estándar está, para elegir entre variantes.
  const casan = new Map<number, number>();
  const total = new Map<number, number>();
  for (const r of cotejo) {
    if (r.fijo.k === undefined) continue;
    total.set(r.fijo.k, (total.get(r.fijo.k) ?? 0) + 1);
    if (r.estado !== 'falta') casan.set(r.fijo.k, (casan.get(r.fijo.k) ?? 0) + 1);
  }
  const parte = (i: number) => (casan.get(i) ?? 0) / Math.max(1, total.get(i) ?? 0);
  /** Las palabras del título de la variante que están en el rótulo de las bases. */
  const delTitulo = (titulo: string, rotulo: string) => {
    const w = plegar(titulo).match(/[A-Z]{4,}/g) ?? [];
    return w.length ? w.filter((x) => rotulo.includes(x)).length / w.length : 0;
  };

  const salida: CapituloDeLasBases[] = [];
  arranques.forEach((a, k) => {
    const fin = k + 1 < arranques.length ? arranques[k + 1].caracter : anexos;
    const variantes = capitulos
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => ROMANOS[c.rotulo.replace(/^CAP[IÍ]TULO\s+/i, '').trim().toUpperCase()] === a.numero);
    if (variantes.length === 0) return;
    const tramo = b.texto.slice(a.caracter, fin);
    // Solo el rótulo: más abajo el texto puede nombrar el otro sistema.
    const rotulo = plegar(tramo.slice(0, 140));
    const porTitulo = variantes.filter(({ c }) => delTitulo(c.titulo, rotulo) >= 0.9);
    const mejor = (porTitulo.length > 0 ? porTitulo : variantes).sort((x, y) => parte(y.i) - parte(x.i))[0];
    salida.push({
      numero: a.numero,
      rotulo: `CAPÍTULO ${ROMANO[a.numero]}`,
      titulo: mejor.c.titulo,
      estandar: mejor.c.texto,
      bases: tramo.trim(),
      desde: a.caracter + (tramo.length - tramo.trimStart().length),
    });
  });
  void palabraEn;
  return salida;
}
