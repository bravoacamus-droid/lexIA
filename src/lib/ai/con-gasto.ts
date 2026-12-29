/**
 * Mide una operación entera y guarda su costo (ver `medidor.ts`).
 */
import { createClient } from '@/lib/supabase/server';
import { nuevoGasto, totalDe, type Gasto } from './medidor';
import { medirEn } from './medir-en';
import { guardarGasto } from './usage-log';

async function cerrar(g: Gasto, inicio: number, fallo: boolean) {
  if (totalDe(g).llamadas === 0) return;
  try {
    if (!g.usuario) g.usuario = (await createClient().auth.getUser()).data.user?.id ?? null;
  } catch {
    // Sin sesión (una vuelta encadenada): se guarda sin usuario.
  }
  await guardarGasto(g, Date.now() - inicio, fallo);
}

export async function conGasto<T>(datos: { operacion: string; ref?: string | null; usuario?: string | null }, hacer: () => Promise<T>): Promise<T> {
  const g = nuevoGasto(datos.operacion, datos.ref ?? null, datos.usuario ?? null);
  const inicio = Date.now();
  let fallo = true;
  try {
    const r = await medirEn(g, hacer);
    fallo = r instanceof Response && r.status >= 500;
    return r;
  } finally {
    await cerrar(g, inicio, fallo);
  }
}

/** Para una ruta: `export const POST = rutaConGasto('evaluacion_bases', async (req, ctx) => …)`. */
export function rutaConGasto<C extends { params: Record<string, string> }>(operacion: string, ruta: (req: Request, ctx: C) => Promise<Response | undefined>) {
  return (req: Request, ctx: C) => conGasto({ operacion, ref: ctx?.params?.aid ?? ctx?.params?.id ?? null }, () => ruta(req, ctx));
}
