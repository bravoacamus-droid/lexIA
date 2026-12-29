import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { esCronAutorizado } from '@/lib/auth/secreto';
import { vaciarPapelera } from '@/lib/evaluacion/papelera';
import { vaciarPapeleraDe } from '@/lib/papelera/registros';
import { borrarOriginalesVencidos } from '@/lib/archivos/originales';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Vaciado diario de la papelera de evaluaciones: lo que lleva más de 30 días
 * calendario se borra con sus archivos (César, 11/12/2026). Desde la 0096,
 * también la de expedientes de ejecución y pliegos de consultas, con el
 * mismo plazo. También los archivos originales que cumplieron sus 30 días
 * (César, 28/12/2026): el resultado se conserva. Solo con el CRON_SECRET, que Vercel Cron manda en la cabecera.
 */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: 'cron_secret_not_configured' }, { status: 500 });
  if (!esCronAutorizado(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const admin = createAdminClient();
  const r = await vaciarPapelera(admin);
  if (r.fallidas) console.error(`[papelera] ${r.fallidas} evaluación(es) sin borrar: ${r.error ?? ''}`);
  const expedientes = await vaciarPapeleraDe(admin, 'expedientes');
  if (expedientes.fallidos) console.error(`[papelera] ${expedientes.fallidos} expediente(s) sin borrar: ${expedientes.error ?? ''}`);
  const pliegos = await vaciarPapeleraDe(admin, 'pliegos_consultas');
  if (pliegos.fallidos) console.error(`[papelera] ${pliegos.fallidos} pliego(s) sin borrar: ${pliegos.error ?? ''}`);
  const originales = await borrarOriginalesVencidos(admin);
  if (originales.error) console.error(`[originales] ${originales.error}`);
  const falla = r.fallidas + expedientes.fallidos + pliegos.fallidos + (originales.error ? 1 : 0);
  return NextResponse.json({ ok: !falla, ...r, expedientes, pliegos, originales }, { status: falla ? 500 : 200 });
}
