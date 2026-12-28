/**
 * La página, el capítulo, el numeral y el literal de una observación,
 * buscando su cita en el documento y no preguntándosela al modelo.
 *
 * César, documento 24 (14/12/2026): «La ubicación de documento debe ser más
 * específico, tales como: página, capítulo, numeral y/o literal».
 *
 * Sirve dos veces: al evaluar, para lo que observó el auditor general (que
 * escribe la ubicación de memoria), y al abrir o descargar una evaluación
 * anterior hecha sobre un Word, que quedó «Sin paginación (Word)».
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { ubicacionEnUnaLinea, type HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { trios } from '@/lib/evaluacion/mejora/texto';
import { conMarcasDePagina, wordPorPaginas } from './paginas-del-word';
import { segmentarRequerimiento, ubicacionDe, type Clausula } from './segmentar';

const NO_CORRESPONDE = 'No corresponde';
const SIN_PAGINA = /sin paginaci/i;

const plano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();

/**
 * La cláusula de donde sale la cita. Se busca entera y, si no, por sus
 * primeras o últimas palabras; si está en dos sitios, gana la que coincide
 * con el numeral o con la página que ya se tenía, y si no se puede saber,
 * ninguna. Una cita con puntos suspensivos se busca por sus trozos, y una
 * que el modelo no copió exacta, por parecido (César, doc 32, 28/12/2026).
 */
export function clausulaDeLaCita(clausulas: Clausula[], cita: string, numeral?: string, pagina?: string): Clausula | null {
  const limpia = cita.replace(/^\(omisi[óo]n\)\s*/i, '');
  const trozos = limpia.split(/\.{3}|…|\(\s*…\s*\)|\[\s*…\s*\]/).sort((a, b) => b.length - a.length);
  const textos = clausulas.map((c) => ` ${plano(c.texto)} `);
  for (const t of trozos) {
    const c = clausulaDelTrozo(clausulas, textos, t, numeral, pagina);
    if (c) return c === 'dudosa' ? null : c;
  }
  return laMasParecida(clausulas, limpia);
}

/** La cláusula con la mitad o más de los tríos de palabras de la cita, si ninguna otra se le acerca. */
function laMasParecida(clausulas: Clausula[], cita: string): Clausula | null {
  const buscados = new Set(trios(cita));
  if (buscados.size < 5) return null;
  const notas = clausulas.map((c) => new Set(trios(c.texto).filter((t) => buscados.has(t))).size);
  const orden = notas.map((n, i) => ({ n, i })).sort((a, b) => b.n - a.n);
  const [primera, segunda] = orden;
  if (!primera || primera.n < buscados.size * 0.5) return null;
  if (segunda && segunda.n > primera.n * 0.85 && clausulas[segunda.i].pagina !== clausulas[primera.i].pagina) return null;
  return clausulas[primera.i];
}

function clausulaDelTrozo(clausulas: Clausula[], textos: string[], trozo: string, numeral?: string, pagina?: string): Clausula | 'dudosa' | null {
  const palabras = plano(trozo).split(' ').filter(Boolean);
  if (palabras.join('').length < 12) return null;
  const intentos = [palabras, palabras.slice(0, 12), palabras.slice(-12), palabras.slice(0, 7), palabras.slice(-7)];
  for (const p of intentos) {
    if (p.length < 3) continue;
    const estan = clausulas.filter((_, i) => textos[i].includes(` ${p.join(' ')} `));
    if (estan.length === 1) return estan[0];
    if (estan.length > 1) {
      const mismas = estan.filter((c) => numeral && c.numeral !== NO_CORRESPONDE && plano(c.numeral) === plano(numeral));
      if (mismas.length) return mismas[0];
      // La misma frase en la misma hoja: la página ya es segura.
      if (new Set(estan.map((c) => c.pagina)).size === 1) return estan[0];
      return estan.find((c) => c.pagina === pagina?.trim()) ?? 'dudosa';
    }
  }
  return null;
}

/** Lo que falta se toma de la cláusula; lo que ya tenía y la cláusula no da, se conserva. */
export function ubicarHallazgo<T extends HallazgoDeAuditoria>(h: T, clausulas: Clausula[]): T {
  const antes = h.ubicacion_detalle;
  if (/^\(omisi[óo]n\)/i.test(h.extracto_literal.trim()) || !h.extracto_literal.trim()) return conLaPaginaDelNumeral(h, clausulas);
  const c = clausulaDeLaCita(clausulas, h.extracto_literal, antes?.numeral, antes?.pagina);
  if (!c) return conLaPaginaDelNumeral(h, clausulas);
  const u = ubicacionDe(c, antes?.capitulo ?? NO_CORRESPONDE);
  const o = (nuevo: string, viejo?: string) => (nuevo === NO_CORRESPONDE && viejo && !SIN_PAGINA.test(viejo) ? viejo : nuevo);
  const detalle = { pagina: o(u.pagina, antes?.pagina), capitulo: o(u.capitulo, antes?.capitulo), numeral: o(u.numeral, antes?.numeral), literal: u.numeral === NO_CORRESPONDE ? o(u.literal, antes?.literal) : u.literal };
  return { ...h, ubicacion_detalle: detalle, ubicacion: ubicacionEnUnaLinea(detalle) };
}

/**
 * Si no hay cita que buscar —una omisión— o no aparece, la página es la del
 * numeral que se señaló, donde de verdad empieza. Sin un numeral que esté
 * en el documento, queda como vino, salvo una página que no existe.
 */
function conLaPaginaDelNumeral<T extends HallazgoDeAuditoria>(h: T, clausulas: Clausula[]): T {
  const u = h.ubicacion_detalle;
  if (!u) return h;
  const numeral = plano(u.numeral);
  const suyas = numeral && u.numeral !== NO_CORRESPONDE ? clausulas.filter((c) => plano(c.numeral) === numeral) : [];
  const ultima = Math.max(0, ...clausulas.map((c) => Number(c.pagina) || 0));
  let pagina = u.pagina;
  if (suyas.length && !suyas.some((c) => c.pagina === u.pagina)) pagina = suyas[0].pagina;
  else if (!suyas.length && ultima > 0 && Number(u.pagina) > ultima) pagina = NO_CORRESPONDE;
  if (pagina === u.pagina) return h;
  const detalle = { ...u, pagina };
  return { ...h, ubicacion_detalle: detalle, ubicacion: ubicacionEnUnaLinea(detalle) };
}

/**
 * Todas las observaciones ya reunidas: si la cita está en otra página que la
 * anotada, se corrige. Lo que ya estaba en su página no se toca, porque su
 * capítulo puede ser el del anexo (`lectura-de-conjunto.ts`).
 */
export function confirmarPagina<T extends HallazgoDeAuditoria>(h: T, clausulas: Clausula[]): T {
  const nuevo = ubicarHallazgo(h, clausulas);
  return nuevo.ubicacion_detalle?.pagina === h.ubicacion_detalle?.pagina ? h : nuevo;
}

export const sinPagina = (h: Pick<HallazgoDeAuditoria, 'ubicacion_detalle'>): boolean => SIN_PAGINA.test(h.ubicacion_detalle?.pagina ?? '');

/**
 * Las evaluaciones anteriores al 14/12/2026 sobre un Word: se vuelve a leer
 * el archivo, que se conserva, y se completa su ubicación. No cambia lo
 * guardado. Si el archivo no se puede leer, quedan como estaban.
 */
export async function completarPaginas<T extends HallazgoDeAuditoria>(admin: SupabaseClient, ruta: string | null | undefined, hallazgos: T[]): Promise<{ hallazgos: T[]; estimadas: boolean }> {
  if (!ruta || !/\.docx$/i.test(ruta) || !hallazgos.some(sinPagina)) return { hallazgos, estimadas: false };
  try {
    const { data, error } = await admin.storage.from('uploads').download(ruta);
    if (error || !data) return { hallazgos, estimadas: false };
    const { paginas, estimadas } = await wordPorPaginas(Buffer.from(await data.arrayBuffer()));
    if (!paginas.length) return { hallazgos, estimadas: false };
    const clausulas = segmentarRequerimiento(conMarcasDePagina(paginas), { conPaginas: true });
    return { hallazgos: hallazgos.map((h) => (sinPagina(h) ? ubicarHallazgo(h, clausulas) : h)), estimadas };
  } catch (e) {
    console.warn('[requerimiento] no se completaron las páginas del Word:', (e as Error).message.slice(0, 160));
    return { hallazgos, estimadas: false };
  }
}
