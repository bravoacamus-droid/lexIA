/**
 * «Olvidé mi contraseña» (el Sr. César se quedó fuera el 15/12/2026 y el
 * login solo decía «pídele al administrador»).
 *
 * Dos caminos que van juntos:
 *   · B, siempre: el pedido queda en `registro_de_administracion` y el panel
 *     de usuarios lo muestra a los administradores hasta que le restablecen
 *     la contraseña o la cambia él.
 *   · A, cuando `RECUPERACION_POR_CORREO=1`: además le llega un enlace para
 *     crear una contraseña nueva. Necesita un SMTP propio en Supabase (Auth →
 *     SMTP): el de fábrica solo entrega a los miembros del equipo de Supabase.
 *
 * Nunca se dice si el correo tiene cuenta: la respuesta es la misma.
 */
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { servicio } from '@/lib/billing/gestion';
import { todosLosUsuariosDeAuth } from '@/lib/usuarios/gestion';

export const PIDE_CLAVE = 'pide_restablecer_clave';
/** Lo que deja el pedido atendido: el administrador la restablece o el usuario la cambia. */
const ATIENDEN = ['restablecer_clave', 'cambiar_mi_clave'];

/** Un pedido por cuenta cada 10 minutos, y no más de 40 por hora en total. */
const ESPERA_POR_CUENTA_MS = 10 * 60_000;
const TOPE_POR_HORA = 40;

export function correoDeRecuperacionActivo(): boolean {
  return process.env.RECUPERACION_POR_CORREO === '1';
}

export async function pedirRestablecimiento(email: string, origen: string): Promise<void> {
  const db = servicio();
  const buscado = email.trim().toLowerCase();
  const usuario = (await todosLosUsuariosDeAuth(db)).find((u) => (u.email ?? '').toLowerCase() === buscado);
  if (!usuario) return;

  const haceUnaHora = new Date(Date.now() - 3_600_000).toISOString();
  const { data: recientes } = await db
    .from('registro_de_administracion')
    .select('usuario, created_at')
    .eq('accion', PIDE_CLAVE)
    .gte('created_at', haceUnaHora);
  const lista = (recientes ?? []) as Array<{ usuario: string | null; created_at: string }>;
  if (lista.length >= TOPE_POR_HORA) return;
  const suyo = lista.filter((r) => r.usuario === usuario.id).map((r) => new Date(r.created_at).getTime());
  if (suyo.some((t) => Date.now() - t < ESPERA_POR_CUENTA_MS)) return;

  await db.from('registro_de_administracion').insert({ actor: usuario.id, accion: PIDE_CLAVE, usuario: usuario.id, detalle: {} });

  const suspendido = (usuario as { banned_until?: string | null }).banned_until;
  if (!correoDeRecuperacionActivo() || (suspendido && new Date(suspendido).getTime() > Date.now())) return;
  // Flujo implícito: el enlace trae la sesión en el fragmento y sirve aunque
  // se abra en otro equipo (con PKCE solo sirve en el navegador que lo pidió).
  const anonimo = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await anonimo.auth.resetPasswordForEmail(usuario.email!, { redirectTo: `${origen}/auth/recuperar` });
  if (error) console.error('[recuperar-clave] no salió el correo:', error.message);
}

/** Cuentas con un pedido sin atender (últimos 30 días) → fecha del pedido. */
export async function pedidosPendientes(db: SupabaseClient): Promise<Map<string, string>> {
  const desde = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data } = await db
    .from('registro_de_administracion')
    .select('accion, usuario, created_at')
    .in('accion', [PIDE_CLAVE, ...ATIENDEN])
    .gte('created_at', desde)
    .order('created_at', { ascending: true })
    .limit(5000);
  return pendientesDe((data ?? []) as FilaDelRegistro[]);
}

export interface FilaDelRegistro {
  accion: string;
  usuario: string | null;
  created_at: string;
}

/** Filas en orden de fecha: el último pedido queda si nada lo atendió después. */
export function pendientesDe(filas: FilaDelRegistro[]): Map<string, string> {
  const pendientes = new Map<string, string>();
  for (const r of filas) {
    if (!r.usuario) continue;
    if (r.accion === PIDE_CLAVE) pendientes.set(r.usuario, r.created_at);
    else if (ATIENDEN.includes(r.accion)) pendientes.delete(r.usuario);
  }
  return pendientes;
}
