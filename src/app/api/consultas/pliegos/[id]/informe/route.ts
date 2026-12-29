import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { textoDeLoSubido } from '@/lib/consultas/documento-subido';
import { archivosBajo, carpetaDelPliego } from '@/lib/archivos/originales';
import { borrarSubidas } from '@/lib/archivos/borrar-subidas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** Un informe técnico largo ronda los 80 000 caracteres; el redactor toma la parte de cada solicitud. */
const TOPE_TEXTO = 200_000;

/**
 * POST — carga el informe del área usuaria con que se contrasta cada
 * absolución del pliego (César, doc 30, pregunta 9, 22/12/2026). `{ ruta,
 * nombre }` de lo subido a Storage.
 * El archivo queda en la carpeta del pliego 30 días.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data } = await supabase
    .from('pliegos_consultas')
    .select('informe_area_usuaria, informe_nombre')
    .eq('id', params.id)
    .eq('user_id', user.id)
    .is('eliminado_en', null)
    .maybeSingle();
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const antes = data as { informe_area_usuaria: string | null; informe_nombre: string | null };

  const r = await textoDeLoSubido(req, user.id, TOPE_TEXTO, `${carpetaDelPliego(user.id, params.id)}/informe`);
  if (!r.ok) return NextResponse.json({ error: r.error, detail: r.detail }, { status: r.status });

  // Puede haber varios: el informe y una precisión posterior (prototipo de
  // César, 21/12/2026). El nuevo va primero, que es el que más pesa si no caben.
  const texto = [`DOCUMENTO: ${r.nombre}\n${r.texto}`, antes.informe_area_usuaria].filter(Boolean).join('\n\n').slice(0, TOPE_TEXTO);
  const nombre = [antes.informe_nombre, r.nombre].filter(Boolean).join(' · ').slice(-400);
  const { error } = await supabase
    .from('pliegos_consultas')
    .update({ informe_area_usuaria: texto, informe_nombre: nombre } as never)
    .eq('id', params.id)
    .eq('user_id', user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // Lo revisado se revisó sin este informe: vuelve a «Por validar».
  await supabase.from('entradas_consulta').update({ revisada_en: null } as never).eq('pliego_id', params.id).not('revisada_en', 'is', null);
  return NextResponse.json({ nombre, caracteres: texto.length });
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
  const suyos = await archivosBajo(supabase, `${carpetaDelPliego(user.id, params.id)}/informe`).catch(() => []);
  await borrarSubidas(supabase, user.id, suyos.map((a) => a.ruta), `informe quitado del pliego ${params.id}`);
  return NextResponse.json({ ok: true });
}
