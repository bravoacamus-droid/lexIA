/**
 * Para derivar un formato de otro sin copiarlo: lo que César corrija en el
 * formato base llega también al derivado. Si el base cambia y falta un
 * apartado, se cae al cargar en vez de salir un documento incompleto.
 */
import type { Bloque, Seccion } from '../plantilla-tipos';

export const copia = <T>(x: T): T => structuredClone(x);

function donde(ss: Seccion[], id: string): { lista: Seccion[]; i: number } {
  const buscar = (lista: Seccion[]): { lista: Seccion[]; i: number } | null => {
    const i = lista.findIndex((s) => s.id === id);
    if (i >= 0) return { lista, i };
    for (const s of lista) {
      const h = s.subsecciones && buscar(s.subsecciones);
      if (h) return h;
    }
    return null;
  };
  const h = buscar(ss);
  if (!h) throw new Error(`Formato derivado: falta el apartado «${id}»`);
  return h;
}

export const seccion = (ss: Seccion[], id: string) => ((h) => h.lista[h.i])(donde(ss, id));
export const quitar = (ss: Seccion[], ...ids: string[]) => ids.forEach((id) => ((h) => h.lista.splice(h.i, 1))(donde(ss, id)));
export const ponerDespues = (ss: Seccion[], id: string, ...nuevas: Seccion[]) => ((h) => h.lista.splice(h.i + 1, 0, ...nuevas))(donde(ss, id));

/** Un bloque del apartado, por su clase y su id. */
export function bloque<C extends Bloque['clase']>(s: Seccion, clase: C, id: string): Extract<Bloque, { clase: C }> {
  const b = s.bloques.find((x) => x.clase === clase && 'id' in x && x.id === id);
  if (!b) throw new Error(`Formato derivado: falta «${id}» en «${s.id}»`);
  return b as Extract<Bloque, { clase: C }>;
}

/** Cambia los números de los anexos, todos a la vez: 11 → 15 y 15 → 19 no se pisan. */
export const conSusAnexos = (ss: Seccion[], cambios: Record<string, string>): Seccion[] =>
  JSON.parse(JSON.stringify(ss).replace(/(Anexo N[°º] )(\d+)\b/g, (_, a: string, n: string) => `${a}${cambios[n] ?? n}`));
