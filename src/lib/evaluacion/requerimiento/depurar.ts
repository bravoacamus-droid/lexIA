/**
 * Dos pasadas sobre la lista final de hallazgos del requerimiento:
 * juntar los repetidos y advertir los precedentes de la ley anterior.
 *
 * POR QUÉ (prueba con el CPA 008-2026, 01/12/2026)
 *
 *   · El taller a 7 km salía dos veces, como lugar (3.4.1) y como
 *     infraestructura (6.3.2), y la contradicción de los anexos otras dos:
 *     los jueces de cada grupo y el auditor no se ven entre sí.
 *   · Se citaban pronunciamientos del OSCE de 2024 sin decir que son de la
 *     Ley N° 30225. Se le dijo a César que siempre se advertiría.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { generateText } from 'ai';
import { fastModel } from '@/lib/ai/gemini';
import { exacto } from '@/lib/evaluacion/cuentas-exactas';
import { numeroEnLaFrase } from './operaciones';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import type { HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { unirDiscrepancias, type Discrepancia } from './discrepancias';
import { capituloDelHallazgo } from './indice-maestro';

const ORDEN = { critico: 0, alto: 1, medio: 2, bajo: 3 } as const;

const plano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ%. ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const COMUNES = new Set(['para', 'como', 'sobre', 'entre', 'desde', 'hasta', 'parte', 'requerimiento', 'entidad', 'contratista']);
const palabrasDelTitulo = (t: string) => new Set(plano(t).split(' ').filter((w) => w.length >= 4 && !COMUNES.has(w)));

/**
 * «Cobro ilegal del 1% del valor referencial por elaboración de
 * liquidación» y «Fijación arbitraria del 1%…» (obras, 01/12/2026): cada
 * uno citó otra línea del mismo párrafo y otro numeral.
 */
function titulosParecidos(a: string, b: string): boolean {
  const x = palabrasDelTitulo(a);
  const y = palabrasDelTitulo(b);
  const comunes = [...x].filter((w) => y.has(w)).length;
  return comunes >= 3 && comunes / Math.min(x.size, y.size) >= 0.6;
}

/** De la lectura de conjunto (`lectura-de-conjunto.ts`). */
const deConjunto = (h: HallazgoDeAuditoria) => h.id.startsWith('conjunto_');

const esOmision = (h: HallazgoDeAuditoria) => h.extracto_literal.startsWith('(omisión)');

/**
 * ¿Podrían ser el mismo problema? El código decide qué se pregunta y el
 * modelo solo responde sobre esas parejas: nunca junta dos hallazgos que
 * no compartan la cita, el lugar o el capítulo de la omisión. Con
 * títulos parecidos, tienen que ser de la misma página: la misma exigencia
 * en dos páginas son dos cláusulas por corregir (el taller a 7 km del CPA
 * 008-2026, en las páginas 25 y 50).
 */
export function parejasPosibles(hallazgos: HallazgoDeAuditoria[]): Array<[number, number]> {
  const salida: Array<[number, number]> = [];
  for (let i = 0; i < hallazgos.length; i++) {
    for (let j = i + 1; j < hallazgos.length; j++) {
      const a = hallazgos[i];
      const b = hallazgos[j];
      if (esOmision(a) !== esOmision(b)) continue;
      if (esOmision(a)) {
        // Cada contenido exigible es uno distinto.
        if (a.omision && b.omision) continue;
        if (capituloDelHallazgo(a) === capituloDelHallazgo(b)) salida.push([i, j]);
        continue;
      }
      const ca = plano(a.extracto_literal);
      const cb = plano(b.extracto_literal);
      const seCitan = ca.length >= 25 && cb.length >= 25 && (cb.includes(ca.slice(0, 60)) || ca.includes(cb.slice(0, 60)));
      // Una contradicción cita dos partes: la otra va en el texto. Dos
      // observaciones de la misma podían empezar por partes distintas.
      const citaEnElTexto = (ca.length >= 25 && plano(b.descripcion).includes(ca.slice(0, 45))) || (cb.length >= 25 && plano(a.descripcion).includes(cb.slice(0, 45)));
      const ua = a.ubicacion_detalle;
      const ub = b.ubicacion_detalle;
      const mismaPagina = !!ua && !!ub && ua.pagina === ub.pagina;
      const mismoLugar = mismaPagina && plano(ua.numeral) === plano(ub.numeral);
      const seParecen = mismaPagina && /\d/.test(ua.pagina) && titulosParecidos(a.titulo, b.titulo);
      // La lectura de conjunto y el auditor pueden citar hojas distintas de
      // la misma contradicción (los 22 trabajadores de la estructura de
      // costos frente a los 12 del cuadro, 14/12/2026).
      const palabrasB = palabrasDelTitulo(b.titulo);
      const otroTitulo = deConjunto(a) !== deConjunto(b) && [...palabrasDelTitulo(a.titulo)].filter((w) => palabrasB.has(w)).length >= 3;
      if (seCitan || citaEnElTexto || mismoLugar || seParecen || otroTitulo) salida.push([i, j]);
    }
  }
  return salida.slice(0, 40);
}

/** Junta cada pareja en el mejor sustentado y conserva los dos controles. */
export function juntar(hallazgos: HallazgoDeAuditoria[], iguales: Array<[number, number]>): HallazgoDeAuditoria[] {
  const lista: Array<HallazgoDeAuditoria | null> = hallazgos.map((h) => ({ ...h }));
  const destino = hallazgos.map((_, i) => i);
  const raiz = (i: number): number => (destino[i] === i ? i : raiz(destino[i]));
  for (const [x, y] of iguales) {
    const i = raiz(x);
    const j = raiz(y);
    if (i === j) continue;
    const a = lista[i]!;
    const b = lista[j]!;
    // Los controles por código mandan: su cifra es exacta. Después, el que
    // trae más precedentes y, a igualdad, el más grave. La lectura de
    // conjunto va antes que estos dos porque compara todas las partes: al
    // ceder ante el juez de la conformidad se perdía qué documentos se
    // piden cada mes y cuáles solo cuando corresponde (14/12/2026).
    const puntos = (h: HallazgoDeAuditoria) => (h.origen === 'control' ? 100 : 0) + (h.fuentes?.length ?? 0) * 10 + (deConjunto(h) ? 50 : 0) + (3 - ORDEN[h.severidad]);
    const [queda, sale, iQueda, iSale] = puntos(b) > puntos(a) ? [b, a, j, i] : [a, b, i, j];
    if (ORDEN[sale.severidad] < ORDEN[queda.severidad]) queda.severidad = sale.severidad;
    if (deConjunto(queda)) {
      // Y se queda con las normas y los precedentes del otro.
      const ya = new Set((queda.fundamento_normativo ?? []).map((f) => plano(`${f.norma} ${f.articulo ?? ''}`)));
      const suyas = (sale.fundamento_normativo ?? []).filter((f) => !ya.has(plano(`${f.norma} ${f.articulo ?? ''}`)));
      queda.fundamento_normativo = [...(queda.fundamento_normativo ?? []), ...suyas];
      if (sale.fuentes?.length) queda.fuentes = [...(queda.fuentes ?? []), ...sale.fuentes];
    }
    queda.competencia ??= sale.competencia;
    queda.posible_nulidad ??= sale.posible_nulidad;
    const discrepancias = unirDiscrepancias(queda.discrepancias, sale.discrepancias);
    if (discrepancias.length) queda.discrepancias = discrepancias;
    const otros = new Set([...(queda.tambien ?? []), ...(sale.tambien ?? []), ...(sale.control ? [sale.control] : [])]);
    if (queda.control) otros.delete(queda.control);
    if (otros.size) queda.tambien = [...otros].sort();
    lista[iSale] = null;
    destino[iSale] = iQueda;
  }
  return lista.filter((h): h is HallazgoDeAuditoria => h !== null);
}

export async function juntarRepetidos(
  hallazgos: HallazgoDeAuditoria[],
  opciones: { limiteMs?: number; alUsar?: (u: { entrada: number; salida: number }) => void } = {},
): Promise<HallazgoDeAuditoria[]> {
  // Las cuentas, por código y antes: si el modelo no responde, quedan juntas.
  const exactas = mismasCuentas(hallazgos);
  const lista = exactas.length ? juntar(hallazgos, exactas) : hallazgos;
  const iguales = await parejasIguales(lista, opciones).catch((e) => {
    if (!exactas.length) throw e;
    console.error('[requerimiento] las repetidas quedaron sin comparar:', (e as Error).message);
    return [] as Array<[number, number]>;
  });
  return iguales.length ? juntar(lista, iguales) : lista;
}

/**
 * La cuenta que rehízo el código («dice 60 y resulta 72») y la misma dicha
 * por un juez o por otra lectura: salía hasta cinco veces (prueba con IA del
 * 28/12/2026). Son la misma si la otra nombra los dos números; si además
 * habla de otra cosa que falta (la dirección de las sedes), se queda.
 */
export function mismasCuentas(hallazgos: HallazgoDeAuditoria[]): Array<[number, number]> {
  const ADEMAS = /falta|omisi|omite|sin\s+(?:precisar|señalar|indicar)|direcci|ubicaci|caracter[íi]sticas|indefin/i;
  return hallazgos.flatMap((h, i) => {
    const m = h.id.startsWith('conjunto_cuentas_') ? /dice ([\d,.]+) y resulta ([\d,.]+)/.exec(h.titulo) : null;
    if (!m) return [];
    const [dice, resulta] = [m[1], m[2]].map((x) => exacto(x.replace(/,/g, '')));
    return hallazgos.flatMap((o, j): Array<[number, number]> => {
      if (j === i || o.id.startsWith('conjunto_cuentas_') || o.tipo === 'consulta' || ADEMAS.test(o.titulo)) return [];
      const t = `${o.titulo}. ${o.descripcion}`;
      return numeroEnLaFrase(dice, t) && numeroEnLaFrase(resulta, t) && /contradic|incoheren|incongru|inconsisten|discrepan|no\s+(?:cuadra|coincide|suma)/i.test(t) ? [[i, j]] : [];
    });
  });
}

/**
 * Las parejas que el modelo confirma como el mismo problema, entre las que
 * el código deja preguntar (`parejasPosibles`). La evaluación de bases las
 * usa para juntar sus propios hallazgos, que tienen otra forma.
 */
export async function parejasIguales(
  hallazgos: HallazgoDeAuditoria[],
  opciones: { limiteMs?: number; alUsar?: (u: { entrada: number; salida: number }) => void } = {},
): Promise<Array<[number, number]>> {
  const parejas = parejasPosibles(hallazgos);
  if (parejas.length === 0) return [];
  const enJuego = [...new Set(parejas.flat())].sort((a, b) => a - b);
  const r = await generateText({
    model: fastModel,
    system: `Comparas observaciones a un mismo requerimiento. Dos son LA MISMA solo si señalan el mismo defecto del mismo texto y una sola corrección resuelve las dos, aunque citen líneas distintas del mismo párrafo o cuadro. Si comparten el tema o el texto, pero señalan defectos distintos (p. ej., el área mínima del taller y su distancia), son distintas. Ante la duda, son distintas.
Responde SOLO JSON con las parejas que son la misma: {"iguales": [[1, 4]]}. Si no hay, {"iguales": []}.`,
    prompt: `OBSERVACIONES:\n${enJuego
      .map((i) => {
        const h = hallazgos[i];
        return `[${i}] ${h.titulo}\nTexto: ${h.extracto_literal.slice(0, 220)}\nFundamento: ${h.descripcion.slice(0, 300)}\nSe pide: ${h.recomendacion.slice(0, 200)}`;
      })
      .join('\n\n')}\n\nPAREJAS POR COMPARAR: ${parejas.map(([a, b]) => `[${a}, ${b}]`).join(' ')}`,
    temperature: 0,
    maxTokens: 1_500,
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(opciones.limiteMs ?? 15_000),
  });
  opciones.alUsar?.({ entrada: r.usage?.promptTokens ?? 0, salida: r.usage?.completionTokens ?? 0 });
  const crudo = parseJsonLoose<{ iguales?: unknown }>(r.text);
  const permitidas = new Set(parejas.map(([a, b]) => `${a}-${b}`));
  return (Array.isArray(crudo.iguales) ? crudo.iguales : [])
    .filter((p): p is [number, number] => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isInteger(n)))
    .map(([a, b]): [number, number] => (a < b ? [a, b] : [b, a]))
    .filter(([a, b]) => permitidas.has(`${a}-${b}`));
}

// ───────────── Régimen anterior ─────────────

/** La Ley N° 32069 rige desde el 22/04/2025. */
const VIGENCIA = '2025-04-22';
const AVISO = '(Régimen anterior: Ley N° 30225.)';

export interface FichaDePrecedente {
  number: string | null;
  date: string | null;
  ai_summary: unknown;
}

/**
 * Antes de la vigencia, siempre es el régimen anterior. Después puede serlo
 * también: los procedimientos convocados antes siguieron con su ley (p.
 * ej., la Resolución N° 3591-2025-TCP-S1, de mayo de 2025). Ahí decide la
 * norma aplicada que consta en la ficha de la biblioteca. La columna
 * `applicable_law` no sirve: sale de la fecha, y a esa resolución le pone
 * la Ley N° 32069 (revisado el 01/12/2026).
 */
export function esDelRegimenAnterior(f: FichaDePrecedente): boolean {
  if (f.date && f.date.slice(0, 10) < VIGENCIA) return true;
  const preguntas = (f.ai_summary as { questions?: Array<{ key?: string; answer?: string }> } | null)?.questions;
  const norma = Array.isArray(preguntas) ? (preguntas.find((q) => q?.key === 'normativa_aplicada')?.answer ?? '') : '';
  return /30225/.test(norma) && !/32069/.test(norma);
}

export async function advertirRegimenAnterior(
  db: SupabaseClient,
  hallazgos: HallazgoDeAuditoria[],
  discrepancias: Discrepancia[] = [],
): Promise<void> {
  const criterios = discrepancias.flatMap((d) => d.criterios);
  // Los precedentes son las filas con criterio; Ley y Reglamento no tienen ficha.
  const numeros = [
    ...new Set([
      ...hallazgos.flatMap((h) => (h.fundamento_normativo ?? []).filter((f) => f.articulo).map((f) => f.norma)),
      ...criterios.map((c) => c.numero),
    ]),
  ];
  if (numeros.length === 0) return;
  const { data, error } = await db.from('normative_documents').select('number, date, ai_summary').in('number', numeros);
  if (error) throw new Error(error.message);
  const anteriores = new Set(((data ?? []) as FichaDePrecedente[]).filter(esDelRegimenAnterior).map((f) => f.number));
  const fechas = new Map(((data ?? []) as FichaDePrecedente[]).map((f) => [f.number, f.date?.slice(0, 10)]));
  for (const c of criterios) {
    const fecha = fechas.get(c.numero);
    if (fecha) c.fecha = fecha;
    if (anteriores.has(c.numero)) c.regimenAnterior = true;
  }
  // «Si una fuente pertenece a la Ley N.° 30225, indicarlo y justificar su
  // pertinencia como antecedente» (César, 01/12/2026).
  const avisar = (t: string) => {
    const conAviso = /30225|r[ée]gimen anterior/i.test(t) ? t : `${t} ${AVISO}`;
    return /pertinencia como antecedente/i.test(conAviso) ? conAviso : `${conAviso} Su pertinencia como antecedente requiere revisión.`;
  };
  for (const h of hallazgos) {
    for (const f of h.fundamento_normativo ?? []) {
      if (f.articulo && anteriores.has(f.norma)) f.articulo = avisar(f.articulo);
    }
    for (const f of h.fuentes ?? []) {
      if (anteriores.has(f.numero)) f.criterio = avisar(f.criterio);
    }
  }
}
