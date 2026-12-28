/**
 * Los datos que la redacción dejó por completar dentro de un texto: «Año de
 * fabricación: [Pendiente: año de fabricación requerido]».
 *
 * El modelo los deja a propósito —no debe inventar cifras, `redactor.ts`—, pero
 * el índice daba el apartado por completo y nadie avisaba hasta la revisión: en
 * una camioneta eran una docena, dentro de apartados en verde (28/12/2026).
 * Aquí se cuentan, y se rellenan sin abrir el apartado.
 */
import type { RespuestasRequerimiento } from './ensamblador';
import type { GrupoIndice } from './indice';

/** El marcador tal como lo escribe el modelo. El del ensamblador va en negrita y mayúsculas. */
export const HUECO_EN_EL_TEXTO = /\[Pendiente\b\s*:?\s*([^\]]*)\]/g;

export interface HuecoEnElTexto {
  /** El marcador entero, para encontrarlo al rellenar. */
  marcador: string;
  /** Qué falta, sin el «indicar» con que suele empezar. */
  que: string;
  /** El apartado donde está. */
  grupo: string;
}

export const queFalta = (marcador: string): string =>
  marcador
    .replace(HUECO_EN_EL_TEXTO, '$1')
    .trim()
    .replace(/^(?:indicar|precisar|señalar|especificar|consignar)\s+(?:(?:el|la|los|las)\s+)?/i, '') || 'dato por completar';

/** Todo el texto que la persona o el modelo escribió en un bloque. */
function textosDe(r: RespuestasRequerimiento, id: string): string[] {
  return [
    r.campos[id] ?? '',
    r.redacciones[id] ?? '',
    ...(r.tablas[id] ?? []).flat(),
    ...(r.gruposTabla[id] ?? []).flatMap((g) => g.filas.flat()),
    r.extras.find((e) => e.id === id)?.texto ?? '',
  ];
}

/** Los huecos de lo que sale en el documento, en su orden. */
export function huecosEnElTexto(indice: GrupoIndice[], r: RespuestasRequerimiento): HuecoEnElTexto[] {
  return indice.flatMap((g) =>
    g.entradas.flatMap((e) => textosDe(r, e.id).flatMap((t) => [...t.matchAll(HUECO_EN_EL_TEXTO)].map((m) => ({ marcador: m[0], que: queFalta(m[0]), grupo: g.id })))),
  );
}

/** Pone el dato en el lugar del marcador, la primera vez que aparece en ese apartado. */
export function rellenarHueco(r: RespuestasRequerimiento, indice: GrupoIndice[], grupo: string, marcador: string, valor: string): RespuestasRequerimiento {
  const dato = valor.trim();
  if (!dato) return r;
  // Función y no texto: un «$» del dato no es una orden de reemplazo.
  const poner = (t: string) => t.replace(marcador, () => dato);
  const enFilas = (filas: string[][]): string[][] => {
    let hecho = false;
    return filas.map((f) =>
      f.map((c) => {
        if (hecho || !c.includes(marcador)) return c;
        hecho = true;
        return poner(c);
      }),
    );
  };
  for (const { id } of indice.find((g) => g.id === grupo)?.entradas ?? []) {
    if (r.campos[id]?.includes(marcador)) return { ...r, campos: { ...r.campos, [id]: poner(r.campos[id]) } };
    if (r.redacciones[id]?.includes(marcador)) return { ...r, redacciones: { ...r.redacciones, [id]: poner(r.redacciones[id]) } };
    if (r.tablas[id]?.some((f) => f.some((c) => c.includes(marcador)))) return { ...r, tablas: { ...r.tablas, [id]: enFilas(r.tablas[id]) } };
    const k = (r.gruposTabla[id] ?? []).findIndex((g) => g.filas.some((f) => f.some((c) => c.includes(marcador))));
    if (k >= 0) return { ...r, gruposTabla: { ...r.gruposTabla, [id]: r.gruposTabla[id].map((g, i) => (i === k ? { ...g, filas: enFilas(g.filas) } : g)) } };
    if (r.extras.some((e) => e.id === id && e.texto.includes(marcador))) return { ...r, extras: r.extras.map((e) => (e.id === id ? { ...e, texto: poner(e.texto) } : e)) };
  }
  return r;
}
