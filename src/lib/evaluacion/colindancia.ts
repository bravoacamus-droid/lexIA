/**
 * Si dos provincias colindan, según los límites provinciales del INEI
 * (`provincias-colindantes.generado.ts`). César, «Consideraciones para
 * bonificaciones» (11/12/2026): el 10 % se otorga o se deniega cruzando la
 * provincia del RNP con la de ejecución y la «matriz de provincias
 * colindantes».
 */
import { COLINDANTES, SE_TOCAN_EN_UN_PUNTO } from './provincias-colindantes.generado';

/** Nombres que el INEI escribe distinto del RNP o de las Bases. */
const OTRA_GRAFIA: Record<string, string> = { nazca: 'nasca', antonioraimondi: 'antonioraymondi', quispicanchis: 'quispicanchi' };

export const claveDeProvincia = (t: string | undefined) => {
  const clave = (t ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/^\s*(?:provincia\s+)?(?:constitucional\s+)?(?:del?\s+)?(?=callao)/, '')
    .replace(/[^a-z]/g, '');
  return OTRA_GRAFIA[clave] ?? clave;
};

const POR_CLAVE = new Map(Object.entries(COLINDANTES).map(([p, v]) => [claveDeProvincia(p), new Set(v.map(claveDeProvincia))]));

const EN_UN_PUNTO = new Set(SE_TOCAN_EN_UN_PUNTO.flatMap(([a, b]) => [`${claveDeProvincia(a)}-${claveDeProvincia(b)}`, `${claveDeProvincia(b)}-${claveDeProvincia(a)}`]));

/**
 * null lo verifica el comité: alguna de las dos no está en la matriz, o solo
 * se tocan en un punto (Santa y Santiago de Chuco), y la norma no dice si
 * eso es colindar.
 */
export function colindan(a: string | undefined, b: string | undefined): boolean | null {
  const ka = claveDeProvincia(a);
  const kb = claveDeProvincia(b);
  if (!POR_CLAVE.has(ka) || !POR_CLAVE.has(kb)) return null;
  if (EN_UN_PUNTO.has(`${ka}-${kb}`)) return null;
  return ka === kb || POR_CLAVE.get(ka)!.has(kb);
}
