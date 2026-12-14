/**
 * Las observaciones y consultas que el usuario eligió, como salen en los
 * dos Word (el cuadro y el proyecto de informe): con lo que editó, las que
 * añadió él y la página completa si la evaluación es anterior.
 */
import { createAdminClient } from '@/lib/supabase/server';
import type { HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import type { EvaluacionDeRequerimiento } from './cargar';
import { consultasDe } from './consultas';
import { conEdicion } from './observaciones';
import { completarPaginas } from './ubicar-en-el-documento';

/** Todas, en el orden de la pantalla: primero las observaciones de la IA, luego sus consultas y las propias. */
export function todasLasDeLaEvaluacion(r: EvaluacionDeRequerimiento['result']): HallazgoDeAuditoria[] {
  const deLaIA = [...(r.hallazgos ?? []), ...consultasDe(r)].map((h) => {
    const contraste = r.ediciones?.[h.id]?.contraste;
    return { ...conEdicion(h, r.ediciones?.[h.id]), ...(contraste ? { contraste } : {}) };
  });
  return [...deLaIA, ...(r.manuales ?? [])];
}

export async function elegidasParaElWord(
  ev: EvaluacionDeRequerimiento,
  ids: string[],
): Promise<{ observaciones: HallazgoDeAuditoria[]; paginasEstimadas: boolean; denominacion: string }> {
  const porId = new Map(todasLasDeLaEvaluacion(ev.result).map((h) => [h.id, h]));
  const elegidas = Array.from(new Set(ids))
    .map((id) => porId.get(id))
    .filter((h): h is HallazgoDeAuditoria => !!h);
  const { hallazgos, estimadas } = elegidas.length ? await completarPaginas(createAdminClient(), ev.bases_file_path, elegidas) : { hallazgos: elegidas, estimadas: false };
  return {
    observaciones: hallazgos,
    paginasEstimadas: estimadas || !!ev.result.paginas_estimadas,
    denominacion: (ev.result.denominacion?.trim() || ev.title).trim(),
  };
}
