import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { carpetaDelPliego } from '@/lib/archivos/originales';
import { moverA } from '@/lib/consultas/documento-subido';
import { filaParaGuardar, leerPliego } from '@/lib/consultas/repositorio';
import { filasDeUnaFormulacion } from '@/lib/consultas/incorporar';
import { TOPE_BASES } from '@/lib/consultas/datos-de-las-bases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const Nuevo = z.object({
  cara: z.enum(['formulacion', 'absolucion']),
  procedimiento: z.string().max(400).default(''),
  numeroProcedimiento: z.string().max(120).default(''),
  objeto: z.string().max(4000).default(''),
  participante: z.string().max(300).default(''),
  entidad: z.string().max(200).default(''),
  referenciaBases: z.string().max(300).default(''),
  organoEvaluador: z.string().max(120).default(''),
  /** Lo que devolvió `/api/consultas/leer-bases`. */
  basesTexto: z.string().max(TOPE_BASES).default(''),
  basesNombre: z.string().max(200).default(''),
  basesRuta: z.string().max(600).optional(),
  /** Absolver una formulación propia: trae sus datos y sus solicitudes. */
  formulacionId: z.string().uuid().optional(),
});

/** POST — abre un pliego nuevo, de una cara o de la otra. */
export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const cuerpo = await req.json().catch(() => null);
  const leido = Nuevo.safeParse(cuerpo);
  if (!leido.success) {
    return NextResponse.json(
      { error: 'invalid_payload', detail: 'Revisa los datos del procedimiento: alguno es demasiado largo.' },
      { status: 400 },
    );
  }
  const d = leido.data;

  // «Reutilizar una formulación» (prototipo de César, 21/12/2026): lo que la
  // persona corrigió en el formulario manda sobre lo que traía el pliego.
  let origen: Awaited<ReturnType<typeof leerPliego>> = null;
  let basesDelOrigen: { bases_texto: string; bases_nombre: string | null } = { bases_texto: '', bases_nombre: null };
  if (d.formulacionId) {
    origen = await leerPliego(d.formulacionId);
    if (!origen || origen.eliminadoEn || origen.cara !== 'formulacion' || d.cara !== 'absolucion') {
      return NextResponse.json({ error: 'not_found', detail: 'No se encontró esa formulación.' }, { status: 404 });
    }
    if (!d.basesTexto && origen.conBases) {
      const { data: b } = await supabase.from('pliegos_consultas').select('bases_texto, bases_nombre').eq('id', origen.id).eq('user_id', user.id).maybeSingle();
      if (b) basesDelOrigen = b as typeof basesDelOrigen;
    }
  }
  const e = origen?.encabezado;

  const { data, error } = await supabase
    .from('pliegos_consultas')
    .insert({
      user_id: user.id,
      cara: d.cara,
      // La nomenclatura va en dos campos: o los dos del formulario o los dos del origen.
      ...(d.procedimiento || d.numeroProcedimiento || !e
        ? { procedimiento: d.procedimiento, numero_procedimiento: d.numeroProcedimiento }
        : { procedimiento: e.procedimiento, numero_procedimiento: e.numeroProcedimiento }),
      objeto: d.objeto || e?.objeto || '',
      participante: d.participante,
      entidad: d.entidad || e?.entidad || '',
      referencia_bases: d.referenciaBases || e?.referenciaBases || '',
      organo_evaluador: d.organoEvaluador,
      bases_texto: d.basesTexto || basesDelOrigen.bases_texto,
      bases_nombre: (d.basesTexto ? d.basesNombre || 'Bases' : basesDelOrigen.bases_nombre) || null,
    } as never)
    .select('id')
    .single();

  if (error || !data) {
    return NextResponse.json({ error: 'insert_failed', detail: error?.message }, { status: 500 });
  }
  const id = (data as { id: string }).id;
  // Las bases que se leyeron antes de crearlo pasan a su carpeta.
  if (d.basesRuta?.startsWith(`${user.id}/consultas/nuevas/`) && !d.basesRuta.includes('..')) {
    await moverA(createAdminClient(), d.basesRuta, carpetaDelPliego(user.id, id));
  }
  const filas = origen ? filasDeUnaFormulacion(origen.formulaciones, origen.encabezado.participante ?? '').map((f) => filaParaGuardar(id, f)) : [];
  if (filas.length) {
    const { error: e2 } = await supabase.from('entradas_consulta').insert(filas as never);
    if (e2) {
      await supabase.from('pliegos_consultas').delete().eq('id', id).eq('user_id', user.id);
      return NextResponse.json({ error: 'insert_failed', detail: e2.message }, { status: 500 });
    }
  }
  return NextResponse.json({ id, filas: filas.length });
}
