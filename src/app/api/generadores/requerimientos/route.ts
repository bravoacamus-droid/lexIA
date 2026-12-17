import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { catalogoPlantillas, obtenerPlantilla } from '@/lib/generadores/plantillas';
import { respuestaDeRechazo, usarHerramienta } from '@/lib/billing/creditos';
import { MontoSchema, normalizarRespuestas, type RespuestasRequerimiento } from '@/lib/generadores/ensamblador';
import { ExpedienteSchema } from '@/lib/generadores/fichas/tipos';
import { limpiarProfundo } from '@/lib/generadores/limpiar-texto';
import { datosDeTusRequerimientos, fechaDeHoy, tieneCampo } from '@/lib/generadores/datos-de-la-entidad';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Requerimientos armados desde las plantillas oficiales que entregó
 * César, a diferencia de /api/requerimientos, que sigue el modelo
 * anterior de cláusulas de texto libre.
 *
 * Aquí se guardan las RESPUESTAS del usuario, no el documento: este se
 * rearma en cada exportación desde la plantilla vigente.
 */

const CrearSchema = z.object({
  plantilla_id: z.string().min(2).max(80),
  denominacion: z.string().min(2).max(500),
  // Mismo criterio que en el guardado: se acepta el importe escrito con
  // separadores, que es como llega de un teclado.
  cuantia: MontoSchema.optional(),
  /** Lo contestado en el asistente y las fichas verificadas. */
  expediente: ExpedienteSchema.optional(),
  /**
   * Duplicar: el requerimiento del que se copia. Es un requerimiento nuevo y
   * cuesta lo mismo; la pantalla lo dice antes de hacerlo.
   */
  desde: z.string().uuid().optional(),
});

/** GET /api/generadores/requerimientos — listado del usuario + catálogo. */
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data, error } = await supabase
    .from('requerimientos_plantilla')
    .select('id, plantilla_id, denominacion, status, created_at, updated_at')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(200);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    requerimientos: data ?? [],
    plantillas: catalogoPlantillas(),
  });
}

/** POST /api/generadores/requerimientos — crear uno nuevo. */
export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = CrearSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'invalid_payload', detail: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Que la plantilla exista se comprueba aquí y no en la base: viven en
  // el repositorio, porque son código auditable contra los .docx.
  const plantilla = obtenerPlantilla(parsed.data.plantilla_id);
  if (!plantilla) {
    return NextResponse.json(
      { error: 'plantilla_desconocida', detail: parsed.data.plantilla_id },
      { status: 400 },
    );
  }

  // La copia se lee antes de cobrar: si no existe o es de otra persona, no
  // se cobra nada. RLS solo deja ver los propios; el filtro lo repite.
  let copia: { respuestas: Partial<RespuestasRequerimiento>; cuantia: number | null } | null = null;
  if (parsed.data.desde) {
    const { data: origen } = await supabase
      .from('requerimientos_plantilla')
      .select('plantilla_id, respuestas, cuantia')
      .eq('id', parsed.data.desde)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!origen || origen.plantilla_id !== plantilla.id) {
      return NextResponse.json({ error: 'not_found', detail: 'No se encontró el requerimiento que quieres duplicar.' }, { status: 404 });
    }
    copia = { respuestas: (origen.respuestas ?? {}) as Partial<RespuestasRequerimiento>, cuantia: origen.cuantia as number | null };
  }
  const denominacion = limpiarProfundo(parsed.data.denominacion);
  const respuestas: Partial<RespuestasRequerimiento> & Pick<RespuestasRequerimiento, 'campos' | 'tablas'> = copia
    ? normalizarRespuestas(
        { ...copia.respuestas, campos: { ...(copia.respuestas.campos ?? {}), denominacion } },
        denominacion,
        plantilla,
      )
    : {
        // La denominación se escribe UNA vez. El campo homónimo del
        // formato se siembra aquí para que el cuadro de datos no la vuelva a
        // pedir. Observación de César del 18/08/2026.
        campos: { denominacion },
        redacciones: {},
        opciones: {},
        tablas: {},
        condiciones: {},
        ...(parsed.data.expediente ? { expediente: limpiarProfundo(parsed.data.expediente) } : {}),
      };

  // Lo que es de la entidad se trae de sus requerimientos anteriores, y la
  // fecha es la de hoy: el Sr. César no quiere escribirlos en cada uno
  // («que todos los documentos aprendan de todo», 17/12/2026). Al duplicar
  // ya vienen del original.
  if (!copia) {
    const { data: previos } = await supabase
      .from('requerimientos_plantilla')
      .select('respuestas')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(30);
    const heredados = datosDeTusRequerimientos(
      (previos ?? []).map((p) => p.respuestas as Partial<RespuestasRequerimiento> | null),
      plantilla,
      { campos: respuestas.campos, tablas: respuestas.tablas },
    );
    Object.assign(respuestas.campos, heredados.campos);
    Object.assign(respuestas.tablas, heredados.tablas);
    if (heredados.ids.length) respuestas.heredados = heredados.ids;
    if (tieneCampo(plantilla, 'solicitante_fecha') && !(respuestas.campos.solicitante_fecha ?? '').trim()) {
      respuestas.campos.solicitante_fecha = fechaDeHoy();
    }
  }

  // Las plantillas de contratos menores (≤ 8 UIT) son del plan Consulta;
  // las de procedimientos de selección, desde Profesional.
  const herramienta = plantilla.familia === 'menor_8_uit' ? 'requerimiento_menor' : 'requerimiento_seleccion';
  // Se cobra antes de crearlo y se devuelve si no se pudo crear. Lo crea
  // el servidor: el navegador ya no puede insertar en esta tabla
  // (migración 0091), así no hay requerimientos sin pagar.
  const guard = await usarHerramienta(user.id, herramienta, { detalle: denominacion.slice(0, 120) });
  if (!guard.ok) return respuestaDeRechazo(guard);

  const { data, error } = await createAdminClient()
    .from('requerimientos_plantilla')
    .insert({
      user_id: user.id,
      plantilla_id: plantilla.id,
      denominacion,
      cuantia: parsed.data.cuantia ?? copia?.cuantia ?? null,
      respuestas,
    })
    .select('id')
    .single();

  if (error) {
    await guard.reembolsar('no se pudo crear el requerimiento');
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ id: data.id }, { status: 201 });
}
