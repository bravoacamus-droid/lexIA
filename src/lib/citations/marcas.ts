/**
 * Las citas [N] de una respuesta, como marcas que la pantalla cambia por botones.
 *
 * Una fila larga de citas se resume. Cuando algo no está en la biblioteca, el
 * modelo a veces cita todo lo que leyó: «no aparece la UIT de 2027 [1], [2]…
 * [38]» (24/12/2026; pasaba también en respuestas de octubre). Se ven las
 * primeras y las demás quedan a un clic: no se pierde ninguna. Se hace al
 * mostrar, así que vale para las respuestas ya guardadas.
 */

/** Rodea cada marca: no aparece en un texto jurídico ni lo interpreta el Markdown. */
export const MARCA = '⟨LEXC⟩';
/** Desde cuántas citas seguidas se resume, y cuántas quedan a la vista. */
const DESDE = 7;
const A_LA_VISTA = 3;

/**
 * «[15, 28, 31]» → «[15][28][31]».
 *
 * El modelo agrupa las citas en un solo corchete aunque se le pida lo
 * contrario, y el chip solo reconoce [N]: la respuesta a César del
 * 16/10/2026 sobre experiencia en obras traía «[15, 28, 31, 32]» como
 * texto suelto, sin enlace, justo donde nombraba cuatro documentos.
 */
export function separarCitasAgrupadas(texto: string): string {
  return texto.replace(/\[(\d+(?:\s*[,;]\s*\d+)+)\]/g, (_m, grupo: string) =>
    grupo
      .split(/[,;]/)
      .map((n) => `[${n.trim()}]`)
      .join(''),
  );
}

export interface FilaDeCitas {
  visibles: number[];
  resto: number[];
}

/** Cambia cada [N] por su marca, y cada fila larga por una sola (`F` y su posición en `filas`). */
export function marcarCitas(texto: string): { texto: string; filas: FilaDeCitas[] } {
  const filas: FilaDeCitas[] = [];
  const fila = new RegExp(`\\[\\d+\\](?:[ \\t]*(?:[,;]|y )?[ \\t]*\\[\\d+\\]){${DESDE - 1},}`, 'g');
  const conFilas = texto.replace(fila, (m) => {
    const numeros = [...new Set([...m.matchAll(/\d+/g)].map((x) => Number(x[0])))];
    if (numeros.length < DESDE) return numeros.map((n) => `[${n}]`).join('');
    filas.push({ visibles: numeros.slice(0, A_LA_VISTA), resto: numeros.slice(A_LA_VISTA) });
    return `${MARCA}F${filas.length - 1}${MARCA}`;
  });
  return { texto: conFilas.replace(/\[(\d+)\]/g, `${MARCA}$1${MARCA}`), filas };
}

/** De vuelta a [N], donde no caben botones: dentro de un enlace o de un código. */
export function sinMarcas(texto: string, filas: FilaDeCitas[]): string {
  return texto.replace(new RegExp(`${MARCA}(F?)(\\d+)${MARCA}`, 'g'), (_m, f: string, n: string) => {
    const fila = f ? filas[Number(n)] : null;
    return fila ? [...fila.visibles, ...fila.resto].map((x) => `[${x}]`).join('') : `[${n}]`;
  });
}
