import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { textoDeLoSubido } from '@/lib/consultas/documento-subido';
import { carpetaDelPliego } from '@/lib/archivos/originales';
import { datosDeLasBases, TOPE_BASES } from '@/lib/consultas/datos-de-las-bases';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

type Ctx = { params: { id: string } };

async function pliegoPropio(id: string, columnas: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: 'unauthorized' }, { status: 401 }) };
  const { data } = await supabase.from('pliegos_consultas').select(columnas).eq('id', id).eq('user_id', user.id).is('eliminado_en', null).maybeSingle();
  if (!data) return { error: NextResponse.json({ error: 'not_found' }, { status: 404 }) };
  return { supabase, userId: user.id, fila: data as unknown as Record<string, string | null> };
}

/** GET — el texto guardado: el de las bases o, con `?cual=informe`, el del área usuaria. */
export async function GET(req: Request, { params }: Ctx) {
  const c = await pliegoPropio(params.id, 'bases_texto, informe_area_usuaria');
  if ('error' in c) return c.error;
  const informe = new URL(req.url).searchParams.get('cual') === 'informe';
  return NextResponse.json({ texto: (informe ? c.fila.informe_area_usuaria : c.fila.bases_texto) ?? '' });
}

/**
 * POST { ruta, nombre } — las bases con que se contrasta cada respuesta.
 * Llena los datos del procedimiento que estén vacíos (César, doc 29,
 * 21/12/2026) y no pisa los que la persona ya escribió.
 */
export async function POST(req: Request, { params }: Ctx) {
  const c = await pliegoPropio(params.id, 'procedimiento, numero_procedimiento, entidad, referencia_bases');
  if ('error' in c) return c.error;
  const r = await textoDeLoSubido(req, c.userId, TOPE_BASES, carpetaDelPliego(c.userId, params.id));
  if (!r.ok) return NextResponse.json({ error: r.error, detail: r.detail }, { status: r.status });
  const d = datosDeLasBases(r.texto, r.nombre);
  const sinNumero = !c.fila.numero_procedimiento?.trim();
  const cambios = {
    bases_texto: r.texto,
    bases_nombre: r.nombre,
    referencia_bases: d.referencia,
    ...(sinNumero && d.numeroProcedimiento ? { numero_procedimiento: d.numeroProcedimiento.slice(0, 120) } : {}),
    ...(sinNumero && !c.fila.procedimiento?.trim() && d.procedimiento ? { procedimiento: d.procedimiento } : {}),
    ...(!c.fila.entidad?.trim() && d.entidad ? { entidad: d.entidad } : {}),
  };
  const { error } = await c.supabase.from('pliegos_consultas').update(cambios as never).eq('id', params.id).eq('user_id', c.userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({
    nombre: r.nombre,
    encabezado: {
      referenciaBases: cambios.referencia_bases,
      ...(cambios.numero_procedimiento ? { numeroProcedimiento: cambios.numero_procedimiento } : {}),
      ...(cambios.procedimiento ? { procedimiento: cambios.procedimiento } : {}),
      ...(cambios.entidad ? { entidad: cambios.entidad } : {}),
    },
  });
}
