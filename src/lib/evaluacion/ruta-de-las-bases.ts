/**
 * La ruta y el objeto que se reconocen en la carátula de las Bases, para
 * adelantar «Confirma los datos» (prototipo de César, 12/12/2026). Sin IA:
 * quien evalúa los confirma o los cambia.
 *
 * La nomenclatura no se adelanta: la que escriba el usuario manda sobre la
 * leída, y la carátula casi siempre la parte en dos líneas («CP SER-SM-6-2026-
 * GRA-DRTCA/CS-1»). La lectura completa de las Bases la trae entera.
 */
import type { DatosDelExpediente } from './expediente';
import { claseDeLasBases, type ClaseDeProcedimiento } from './procedimiento';

const RUTA: Partial<Record<ClaseDeProcedimiento, string>> = { subasta_inversa: 'subasta', comparacion_precios: 'comparacion', no_competitivo: 'no-competitivo', proyectos: 'proyectos' };
const OBJETO: Partial<Record<ClaseDeProcedimiento, NonNullable<DatosDelExpediente['objeto']>>> = {
  bienes: 'bienes',
  servicios: 'servicios',
  mantenimiento_vial: 'servicios',
  consultoria: 'consultoria',
  expertos: 'consultoria',
  consultoria_obra: 'consultoria_obra',
  obra: 'obras',
};

export function rutaDeLasBases(texto: string): Pick<DatosDelExpediente, 'ruta' | 'objeto'> {
  const cabeza = texto.slice(0, 25_000).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
  const m = /(licitacion|concurso) public[oa]( abreviad[oa])?/.exec(cabeza);
  // Sin el nombre del procedimiento a la vista (un escaneo), no se adivina.
  const clase = claseDeLasBases(texto);
  if (!m && !RUTA[clase]) return {};
  return { ruta: RUTA[clase] ?? `${m![1]}${m![2] ? (m![1] === 'licitacion' ? '-abreviada' : '-abreviado') : ''}`, objeto: OBJETO[clase] };
}
