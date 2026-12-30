import { NextResponse } from 'next/server';
import { z } from 'zod';
import { borrarSubidas } from '@/lib/archivos/borrar-subidas';
import { archivosBajo, carpetaDelRequerimiento } from '@/lib/archivos/originales';
import { createClient } from '@/lib/supabase/server';
import { obtenerPlantilla } from '@/lib/generadores/plantillas';
import {
  ensamblarRequerimiento,
  MontoSchema,
  normalizarRespuestas,
  type RespuestasRequerimiento,
} from '@/lib/generadores/ensamblador';
import { MAX_MOTIVO } from '@/lib/generadores/fuera-del-documento';
import { ExpedienteSchema } from '@/lib/generadores/fichas/tipos';
import { limpiarProfundo, limpiarTexto } from '@/lib/generadores/limpiar-texto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Aplica la limpieza a todo lo que escribe el usuario. */
function limpiarRespuestas(
  r: NonNullable<z.infer<typeof ActualizarSchema>['respuestas']>,
) {
  const mapa = (o?: Record<string, string>) =>
    o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, limpiarTexto(v)]));
  return {
    campos: mapa(r.campos),
    redacciones: mapa(r.redacciones),
    opciones: r.opciones,
    tablas:
      r.tablas &&
      Object.fromEntries(
        Object.entries(r.tablas).map(([k, filas]) => [
          k,
          filas.map((f) => f.map(limpiarTexto)),
        ]),
      ),
    condiciones: r.condiciones,
    extras:
      r.extras &&
      r.extras.map((e) => ({
        id: e.id,
        titulo: limpiarTexto(e.titulo),
        texto: limpiarTexto(e.texto),
        ...(e.dentroDe ? { dentroDe: e.dentroDe } : {}),
      })),
    orden: r.orden,
    marcadores: r.marcadores,
    gruposTabla:
      r.gruposTabla &&
      Object.fromEntries(
        Object.entries(r.gruposTabla).map(([k, grupos]) => [
          k,
          grupos.map((g) => ({
            titulo: limpiarTexto(g.titulo),
            filas: g.filas.map((f) => f.map(limpiarTexto)),
          })),
        ]),
      ),
    ordenHijas: r.ordenHijas,
    titulos: mapa(r.titulos),
    expediente: r.expediente && limpiarProfundo(r.expediente),
    motivos: mapa(r.motivos),
  };
}

/** Lo que se guarda; todo opcional para permitir guardado incremental. */
const ActualizarSchema = z.object({
  denominacion: z.string().min(2).max(500).optional(),
  cuantia: MontoSchema.optional(),
  status: z.enum(['draft', 'review', 'final', 'archived']).optional(),
  respuestas: z
    .object({
      campos: z.record(z.string()).optional(),
      redacciones: z.record(z.string()).optional(),
      opciones: z.record(z.string()).optional(),
      tablas: z.record(z.array(z.array(z.string()))).optional(),
      condiciones: z.record(z.boolean()).optional(),
      /**
       * Apartados propios de la entidad. El tope no es por avaricia:
       * cada uno se numera en el documento y se manda entero al revisor,
       * así que una lista sin límite convierte el requerimiento en otra
       * cosa.
       */
      extras: z
        .array(
          z.object({
            id: z.string().min(1).max(40),
            titulo: z.string().max(300),
            texto: z.string().max(20000),
            /** Sección dentro de la que vive, si no es de primer nivel. */
            dentroDe: z.string().min(1).max(80).optional(),
          }),
        )
        .max(30)
        .optional(),
      /** Orden de los apartados de primer nivel, por id. */
      orden: z.array(z.string().min(1).max(80)).max(200).optional(),
      /** Con qué se marca cada apartado que va en lista. */
      marcadores: z.record(z.enum(['vineta', 'literal', 'numero'])).optional(),
      /**
       * Cuadros añadidos a un bloque repetible: cada uno con su título.
       * El tope es el mismo criterio que en `extras`: cada cuadro se
       * pinta entero en el documento.
       */
      gruposTabla: z
        .record(
          z
            .array(
              z.object({
                titulo: z.string().max(300),
                filas: z.array(z.array(z.string())).max(200),
              }),
            )
            .max(30),
        )
        .optional(),
      /** Orden de los subnumerales dentro de un apartado, por id. */
      ordenHijas: z.record(z.array(z.string().min(1).max(80)).max(200)).optional(),
      /** Título propio de un numeral que admite renombrarse. */
      titulos: z.record(z.string().max(300)).optional(),
      /** Lo del asistente y las fichas verificadas: se reemplaza entero. */
      expediente: ExpedienteSchema.optional(),
      /** Por qué no corresponde cada apartado que quedó fuera. */
      motivos: z.record(z.string().max(MAX_MOTIVO)).optional(),
    })
    .optional(),
});

interface Fila {
  id: string;
  user_id: string;
  plantilla_id: string;
  denominacion: string;
  cuantia: number | null;
  status: string;
  respuestas: Partial<RespuestasRequerimiento>;
  created_at: string;
  updated_at: string;
}

async function cargar(id: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: 'unauthorized' }, { status: 401 }) };

  const { data, error } = await supabase
    .from('requerimientos_plantilla')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) return { error: NextResponse.json({ error: error.message }, { status: 500 }) };
  if (!data) return { error: NextResponse.json({ error: 'not_found' }, { status: 404 }) };

  const fila = data as Fila;
  // RLS ya lo impediría, pero un 403 explícito evita depender de una sola
  // capa para algo que no debe fallar nunca.
  if (fila.user_id !== user.id) {
    return { error: NextResponse.json({ error: 'forbidden' }, { status: 403 }) };
  }
  return { supabase, user, fila };
}

/**
 * GET /api/generadores/requerimientos/[id]
 *
 * Devuelve la plantilla, las respuestas y el estado del documento: qué
 * falta, qué secciones quedaron fuera y qué topes se incumplen. La
 * interfaz no recalcula nada de eso por su cuenta, para que el aviso que
 * ve el usuario y el que se aplica al exportar sean el mismo.
 */
export async function GET(_req: Request, ctx: { params: { id: string } }) {
  const r = await cargar(ctx.params.id);
  if ('error' in r) return r.error;

  const plantilla = obtenerPlantilla(r.fila.plantilla_id);
  if (!plantilla) {
    return NextResponse.json(
      { error: 'plantilla_desconocida', detail: r.fila.plantilla_id },
      { status: 500 },
    );
  }

  const respuestas = normalizarRespuestas(r.fila.respuestas, r.fila.denominacion, plantilla);
  const doc = ensamblarRequerimiento(plantilla, respuestas, {
    cuantia: r.fila.cuantia ?? undefined,
  });

  return NextResponse.json({
    requerimiento: {
      id: r.fila.id,
      plantilla_id: r.fila.plantilla_id,
      denominacion: r.fila.denominacion,
      cuantia: r.fila.cuantia,
      status: r.fila.status,
      respuestas,
      created_at: r.fila.created_at,
      updated_at: r.fila.updated_at,
    },
    plantilla,
    estado: {
      faltantes: doc.faltantes,
      avisos: doc.avisos,
      omitidas: doc.omitidas,
    },
    vista_previa: doc.markdown,
  });
}

/** PATCH — guardado incremental de las respuestas. */
export async function PATCH(req: Request, ctx: { params: { id: string } }) {
  const r = await cargar(ctx.params.id);
  if ('error' in r) return r.error;

  const cuerpo = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = ActualizarSchema.safeParse(cuerpo);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'invalid_payload', detail: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Una cuantía ilegible no tumba el guardado, pero hay que decirlo: si
  // no, el usuario ve "Guardado" y la cifra no está.
  const avisos: string[] = [];
  const cuantiaCruda = cuerpo?.cuantia;
  if (
    typeof cuantiaCruda === 'string' &&
    cuantiaCruda.trim() !== '' &&
    parsed.data.cuantia === undefined
  ) {
    avisos.push(
      'No se entendió la cuantía. Escríbela solo con cifras, por ejemplo 100,000.00.',
    );
  }

  const cambios: Record<string, unknown> = {};
  if (parsed.data.denominacion !== undefined) cambios.denominacion = parsed.data.denominacion;
  if (parsed.data.cuantia !== undefined) cambios.cuantia = parsed.data.cuantia;
  if (parsed.data.status !== undefined) cambios.status = parsed.data.status;

  if (parsed.data.respuestas) {
    // Fusión por grupo, no reemplazo: la interfaz manda solo lo que el
    // usuario tocó, y dos pestañas abiertas no deben borrarse el trabajo
    // la una a la otra.
    const previas = normalizarRespuestas(
      r.fila.respuestas,
      r.fila.denominacion,
      obtenerPlantilla(r.fila.plantilla_id),
    );
    const nuevas = limpiarRespuestas(parsed.data.respuestas);
    cambios.respuestas = {
      campos: { ...previas.campos, ...(nuevas.campos ?? {}) },
      redacciones: { ...previas.redacciones, ...(nuevas.redacciones ?? {}) },
      opciones: { ...previas.opciones, ...(nuevas.opciones ?? {}) },
      tablas: { ...previas.tablas, ...(nuevas.tablas ?? {}) },
      condiciones: { ...previas.condiciones, ...(nuevas.condiciones ?? {}) },
      // Estos dos son listas, no diccionarios: se reemplazan enteros o
      // se dejan como estaban. Fusionarlos por índice mezclaría el orden
      // de dos pestañas abiertas y saldría un documento que no quiso
      // nadie.
      extras: nuevas.extras ?? previas.extras,
      orden: nuevas.orden ?? previas.orden,
      marcadores: { ...previas.marcadores, ...(nuevas.marcadores ?? {}) },
      // Los cuadros y el orden de los subnumerales son listas dentro de
      // un diccionario: se fusiona por clave, pero cada lista se
      // reemplaza entera, por lo mismo que `orden`.
      gruposTabla: { ...previas.gruposTabla, ...(nuevas.gruposTabla ?? {}) },
      ordenHijas: { ...previas.ordenHijas, ...(nuevas.ordenHijas ?? {}) },
      titulos: { ...previas.titulos, ...(nuevas.titulos ?? {}) },
      ...(nuevas.expediente ?? previas.expediente
        ? { expediente: nuevas.expediente ?? previas.expediente }
        : {}),
      // Lo pone el servidor (datos traídos de otros requerimientos): el
      // navegador no lo manda y, si se perdiera, al abrirlo otra vez se
      // volvería a rellenar lo que la persona borró a propósito.
      ...(previas.heredados ? { heredados: previas.heredados } : {}),
      ...(nuevas.motivos ?? previas.motivos ? { motivos: { ...previas.motivos, ...nuevas.motivos } } : {}),
    };
  }

  if (Object.keys(cambios).length === 0) {
    return NextResponse.json({ ok: true, sin_cambios: true, avisos });
  }

  const { error } = await r.supabase
    .from('requerimientos_plantilla')
    .update(cambios)
    .eq('id', ctx.params.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, avisos });
}

/** DELETE — borrado del requerimiento. */
export async function DELETE(_req: Request, ctx: { params: { id: string } }) {
  const r = await cargar(ctx.params.id);
  if ('error' in r) return r.error;

  const { error } = await r.supabase
    .from('requerimientos_plantilla')
    .delete()
    .eq('id', ctx.params.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const suyos = await archivosBajo(r.supabase, carpetaDelRequerimiento(r.user.id, ctx.params.id)).catch(() => []);
  await borrarSubidas(r.supabase, r.user.id, suyos.map((a) => a.ruta), `requerimiento eliminado ${ctx.params.id}`);
  return NextResponse.json({ ok: true });
}
