import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * ¿La sesión nació del enlace de «olvidé mi contraseña» hace poco? Entonces
 * puede fijar una contraseña nueva sin escribir la actual, que justamente
 * olvidó: el enlace ya probó que el correo es suyo. Pasados 30 minutos se
 * vuelve a pedir la actual, como en cualquier cambio.
 */
const VIGENCIA_S = 30 * 60;
const METODOS = new Set(['recovery', 'otp', 'magiclink']);

export async function entroPorEnlaceDeRecuperacion(supabase: SupabaseClient): Promise<boolean> {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const ahora = Date.now() / 1000;
  return (data?.currentAuthenticationMethods ?? []).some(
    (m) => typeof m === 'object' && METODOS.has(m.method) && ahora - m.timestamp < VIGENCIA_S,
  );
}
