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
 * con el numeral que ya se tenía, y si no se puede saber, ninguna.
 */
export function clausulaDeLaCita(clausulas: Clausula[], cita: string, numeral?: string): Clausula | null {
  const palabras = plano(cita.replace(/^\(omisi[óo]n\)\s*/i, '')).split(' ').filter(Boolean);
  if (palabras.join('').length < 12) return null;
  const textos = clausulas.map((c) => ` ${plano(c.texto)} `);
  const intentos = [palabras, palabras.slice(0, 12), palabras.slice(-12), palabras.slice(0, 7), palabras.slice(-7)];
  for (const p of intentos) {
    if (p.length < 3) continue;
    const estan = clausulas.filter((_, i) => textos[i].includes(` ${p.join(' ')} `));
    if (estan.length === 1) return estan[0];
    if (estan.length > 1) {
      const mismas = estan.filter((c) => numeral && c.numeral !== NO_CORRESPONDE && plano(c.numeral) === plano(numeral));
      if (mismas.length) return mismas[0];
      // La misma frase en la misma hoja: la página ya es segura.
      return new Set(estan.map((c) => c.pagina)).size === 1 ? estan[0] : null;
    }
  }
  return null;
}

/** Lo que falta se toma de la cláusula; lo que ya tenía y la cláusula no da, se conserva. */
export function ubicarHallazgo<T extends HallazgoDeAuditoria>(h: T, clausulas: Clausula[]): T {
  if (/^\(omisi[óo]n\)/i.test(h.extracto_literal.trim())) return h;
  const antes = h.ubicacion_detalle;
  const c = clausulaDeLaCita(clausulas, h.extracto_literal, antes?.numeral);
  if (!c) return h;
  const u = ubicacionDe(c, antes?.capitulo ?? NO_CORRESPONDE);
  const o = (nuevo: string, viejo?: string) => (nuevo === NO_CORRESPONDE && viejo && !SIN_PAGINA.test(viejo) ? viejo : nuevo);
  const detalle = { pagina: o(u.pagina, antes?.pagina), capitulo: o(u.capitulo, antes?.capitulo), numeral: o(u.numeral, antes?.numeral), literal: u.numeral === NO_CORRESPONDE ? o(u.literal, antes?.literal) : u.literal };
  return { ...h, ubicacion_detalle: detalle, ubicacion: ubicacionEnUnaLinea(detalle) };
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
