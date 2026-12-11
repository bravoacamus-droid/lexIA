/**
 * Cuánto dura una evaluación en la papelera: 30 días calendario (César,
 * 11/12/2026: cubre los 8 días hábiles de la apelación y una eventual
 * nulidad de oficio). Aparte de `papelera.ts` porque también lo usan las
 * pantallas.
 */
export const DIAS_EN_PAPELERA = 30;
const DIA_MS = 86_400_000;

/** Antes de este momento, ya venció. */
export const corteDePapelera = (ahora = new Date()): string => new Date(ahora.getTime() - DIAS_EN_PAPELERA * DIA_MS).toISOString();

/** «Se borra en 12 días». */
export function quedaEnPapelera(eliminadaEn: string, ahora = new Date()): string {
  const dias = Math.ceil((Date.parse(eliminadaEn) + DIAS_EN_PAPELERA * DIA_MS - ahora.getTime()) / DIA_MS);
  return dias <= 0 ? 'Se borra hoy' : `Se borra en ${dias} ${dias === 1 ? 'día' : 'días'}`;
}
