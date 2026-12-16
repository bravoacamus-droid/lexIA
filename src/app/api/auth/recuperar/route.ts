import { NextResponse } from 'next/server';
import { z } from 'zod';
import { correoDeRecuperacionActivo, pedirRestablecimiento } from '@/lib/usuarios/recuperacion';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

/**
 * «Olvidé mi contraseña», sin sesión. Responde siempre lo mismo, exista o
 * no la cuenta, para no revelar qué correos están registrados.
 */
const Cuerpo = z.object({ email: z.string().trim().email().max(254) });

export async function POST(req: Request) {
  const p = Cuerpo.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'bad_request', message: 'Escribe un correo válido.' }, { status: 400 });
  try {
    await pedirRestablecimiento(p.data.email, new URL(req.url).origin);
  } catch (e) {
    console.error('[recuperar-clave]', (e as Error).message);
  }
  return NextResponse.json({ ok: true, correo: correoDeRecuperacionActivo() });
}
