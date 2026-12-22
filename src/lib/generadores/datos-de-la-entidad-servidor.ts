/**
 * Lo de `datos-de-la-entidad.ts` que necesita la base: leer los
 * requerimientos anteriores de la persona y completar uno con ellos. Lo
 * usan las tres entradas (crear, abrir y generar), para que no se separen.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PlantillaRequerimiento } from './plantilla-tipos';
import type { RespuestasRequerimiento } from './ensamblador';
import { completarConElAsistente } from './lo-que-ya-se-sabe';
import { datosDeTusRequerimientos, fechaDeHoy, tieneCampo, type DatosHeredados } from './datos-de-la-entidad';

/**
 * Completa `respuestas` (la cambia) con lo que se escribió en el asistente,
 * con lo de la entidad que la persona ya escribió en otros requerimientos y
 * con la fecha de hoy. Devuelve lo que puso; `campos` y `tablas` incluyen lo
 * del asistente y la fecha, `ids` no (no hace falta avisarlo).
 *
 * El asistente va primero: el área usuaria que se acaba de escribir manda
 * sobre la del requerimiento anterior.
 */
export async function completarConLoAnterior(
  db: SupabaseClient,
  userId: string,
  plantilla: PlantillaRequerimiento,
  respuestas: Pick<RespuestasRequerimiento, 'campos' | 'tablas' | 'expediente'>,
  excluirId?: string,
): Promise<DatosHeredados> {
  const delAsistente = completarConElAsistente(plantilla, respuestas);
  let consulta = db
    .from('requerimientos_plantilla')
    .select('respuestas')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(30);
  if (excluirId) consulta = consulta.neq('id', excluirId);
  const { data: previos } = await consulta;
  const heredados = datosDeTusRequerimientos(
    (previos ?? []).map((p) => p.respuestas as Partial<RespuestasRequerimiento> | null),
    plantilla,
    respuestas,
  );
  Object.assign(respuestas.campos, heredados.campos);
  Object.assign(respuestas.tablas, heredados.tablas);
  Object.assign(heredados.campos, delAsistente.campos);
  Object.assign(heredados.tablas, delAsistente.tablas);
  if (tieneCampo(plantilla, 'solicitante_fecha') && !(respuestas.campos.solicitante_fecha ?? '').trim()) {
    respuestas.campos.solicitante_fecha = fechaDeHoy();
    heredados.campos.solicitante_fecha = respuestas.campos.solicitante_fecha;
  }
  return heredados;
}
