import type { Perfil } from '@/lib/ejecucion/catalogo';

/**
 * El color de cada perfil, como en el prototipo de César (21/12/2026):
 * azul la DEC y el supervisor, verde azulado el Área Usuaria y el
 * contratista, violeta Asesoría Jurídica y la defensa, azul marino la AGA
 * y el Titular.
 */
const AZUL = { fondo: 'bg-sky-50 dark:bg-sky-950/40', texto: 'text-sky-800 dark:text-sky-300' };
const TEAL = { fondo: 'bg-teal-50 dark:bg-teal-950/40', texto: 'text-teal-800 dark:text-teal-300' };
const VIOLETA = { fondo: 'bg-violet-50 dark:bg-violet-950/40', texto: 'text-violet-800 dark:text-violet-300' };
const MARINO = { fondo: 'bg-slate-100 dark:bg-slate-800/60', texto: 'text-slate-800 dark:text-slate-200' };

export const COLOR_PERFIL: Record<Perfil, { fondo: string; texto: string }> = {
  dec: AZUL,
  supervisor: AZUL,
  area_usuaria: TEAL,
  contratista: TEAL,
  asesoria_juridica: VIOLETA,
  defensa: VIOLETA,
  aga: MARINO,
  titular: MARINO,
};
