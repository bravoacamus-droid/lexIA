/**
 * Las observaciones y consultas que el usuario eligió, como salen en los
 * dos Word (el cuadro y el proyecto de informe): con lo que editó, las que
 * añadió él y la página completa si la evaluación es anterior.
 */
import { createAdminClient } from '@/lib/supabase/server';
import type { EvaluacionDeRequerimiento } from './cargar';
import { consultasDe } from './consultas';
import type { MejoraDelRequerimiento } from '@/lib/evaluacion/mejora/tipos';
import type { ObservacionParaElWord } from './informe-observaciones';
import { conEdicion } from './observaciones';
import { completarPaginas } from './ubicar-en-el-documento';

/** Todas, en el orden de la pantalla: primero las observaciones de la IA, luego sus consultas y las propias. */
export function todasLasDeLaEvaluacion(r: EvaluacionDeRequerimiento['result'] & { mejora?: MejoraDelRequerimiento }): ObservacionParaElWord[] {
  const mejoras = new Map((r.mejora?.mejoras ?? []).map((m) => [m.hallazgoId, m]));
  const deLaIA = [...(r.hallazgos ?? []), ...consultasDe(r)].map((h) => {
    const edicion = r.ediciones?.[h.id];
    const mejora = mejoras.get(h.id);
    // Lo último que se dejó escrito manda: la corrección de A-LexIA o lo
    // que el usuario puso con «Editar propuesta» (César, doc 32).
    const propuestaEditada = !!mejora && edicion?.campos.recomendacion !== undefined && edicion.editadoEn > r.mejora!.generadoEn;
    return { ...conEdicion(h, edicion), ...(edicion?.contraste ? { contraste: edicion.contraste } : {}), ...(mejora ? { mejora, propuestaEditada } : {}) };
  });
  return [...deLaIA, ...(r.manuales ?? [])];
}

export async function elegidasParaElWord(
  ev: EvaluacionDeRequerimiento,
  ids: string[],
): Promise<{ observaciones: ObservacionParaElWord[]; paginasEstimadas: boolean; denominacion: string }> {
  const porId = new Map(todasLasDeLaEvaluacion(ev.result).map((h) => [h.id, h]));
  const elegidas = Array.from(new Set(ids))
    .map((id) => porId.get(id))
    .filter((h): h is ObservacionParaElWord => !!h);
  const { hallazgos, estimadas } = elegidas.length ? await completarPaginas(createAdminClient(), ev.bases_file_path, elegidas) : { hallazgos: elegidas, estimadas: false };
  return {
    observaciones: hallazgos,
    paginasEstimadas: estimadas || !!ev.result.paginas_estimadas,
    denominacion: (ev.result.denominacion?.trim() || ev.title).trim(),
  };
}
