import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { textoDeLoSubido } from '@/lib/consultas/documento-subido';
import { datosDeLasBases, TOPE_BASES } from '@/lib/consultas/datos-de-las-bases';
import { nomenclaturaDe } from '@/lib/consultas/incorporar';
import { leerDenominacion } from '@/lib/evaluacion/denominacion';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * POST { ruta, nombre } — lee las bases antes de crear la absolución y
 * devuelve los datos de la portada para confirmarlos (prototipo de César,
 * 21/12/2026: «empecemos por las bases administrativas»). No escribe en la
 * base ni cobra: el texto vuelve al navegador y se guarda al crear.
 */
export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const r = await textoDeLoSubido(req, user.id, TOPE_BASES, `${user.id}/consultas/nuevas`);
  if (!r.ok) return NextResponse.json({ error: r.error, detail: r.detail }, { status: r.status });
  const d = datosDeLasBases(r.texto, r.nombre);
  const { denominacion } = await leerDenominacion(r.texto);
  return NextResponse.json({
    nombre: r.nombre,
    ruta: r.ruta,
    texto: r.texto,
    datos: { nomenclatura: nomenclaturaDe(d), entidad: d.entidad, denominacion: denominacion ?? '', referencia: d.referencia },
  });
}
