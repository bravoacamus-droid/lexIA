import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { esCronAutorizado } from '@/lib/auth/secreto';
import { vaciarPapelera } from '@/lib/evaluacion/papelera';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Vaciado diario de la papelera de evaluaciones: lo que lleva más de 30 días
 * calendario se borra con sus archivos (César, 11/12/2026). Solo con el
 * CRON_SECRET, que Vercel Cron manda en la cabecera.
 */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: 'cron_secret_not_configured' }, { status: 500 });
  if (!esCronAutorizado(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const r = await vaciarPapelera(createAdminClient());
  if (r.fallidas) console.error(`[papelera] ${r.fallidas} evaluación(es) sin borrar: ${r.error ?? ''}`);
  return NextResponse.json({ ok: !r.fallidas, ...r }, { status: r.fallidas ? 500 : 200 });
}
