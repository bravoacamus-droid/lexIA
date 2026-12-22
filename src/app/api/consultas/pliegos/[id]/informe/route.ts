import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { DocumentoIlegibleError, extraerTextoDocumento } from '@/lib/ai/texto-documento';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const MAXIMO = 15 * 1024 * 1024;
/** Un informe técnico largo ronda los 80 000 caracteres; el redactor toma la parte de cada solicitud. */
const TOPE_TEXTO = 200_000;

/**
 * POST — carga el informe del área usuaria con que se contrasta cada
 * absolución del pliego (César, doc 30, pregunta 9, 22/12/2026). Multipart:
 * `archivo` (PDF o Word). Se guarda solo su texto: el archivo no.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data: pliego } = await supabase
    .from('pliegos_consultas')
    .select('id')
    .eq('id', params.id)
    .eq('user_id', user.id)
    .is('eliminado_en', null)
    .maybeSingle();
  if (!pliego) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const datos = await req.formData().catch(() => null);
  const archivo = datos?.get('archivo');
  if (!(archivo instanceof File)) return NextResponse.json({ error: 'sin_archivo', detail: 'Falta el archivo.' }, { status: 400 });
  if (archivo.size > MAXIMO) return NextResponse.json({ error: 'muy_grande', detail: 'El archivo pasa de 15 MB.' }, { status: 413 });

  let texto = '';
  try {
    texto = (await extraerTextoDocumento(archivo, { cuadros: true })).texto.slice(0, TOPE_TEXTO);
  } catch (e) {
    const detail = e instanceof DocumentoIlegibleError ? e.message : 'No se pudo leer el informe.';
    return NextResponse.json({ error: 'ilegible', detail }, { status: 422 });
  }
  if (texto.trim().length < 40) return NextResponse.json({ error: 'ilegible', detail: 'El informe no tiene texto que leer.' }, { status: 422 });

  const { error } = await supabase
    .from('pliegos_consultas')
    .update({ informe_area_usuaria: texto, informe_nombre: archivo.name.slice(0, 200) } as never)
    .eq('id', params.id)
    .eq('user_id', user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ nombre: archivo.name.slice(0, 200), caracteres: texto.length });
}

/** DELETE — quita el informe. Las absoluciones ya redactadas no cambian. */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { error } = await supabase
    .from('pliegos_consultas')
    .update({ informe_area_usuaria: '', informe_nombre: '' } as never)
    .eq('id', params.id)
    .eq('user_id', user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
