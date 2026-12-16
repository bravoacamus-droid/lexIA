#!/usr/bin/env tsx
/**
 * «¿Olvidaste tu contraseña?» (Sr. César, 15/12/2026), sin base ni red:
 * qué pedidos ve el panel como pendientes y cuándo se pide la contraseña
 * actual.
 *
 * `npx tsx scripts/pruebas/recuperar-clave.ts`
 */
import { PIDE_CLAVE, pendientesDe } from '../../src/lib/usuarios/recuperacion';
import { entroPorEnlaceDeRecuperacion } from '../../src/lib/auth/sesion-de-recuperacion';
import type { SupabaseClient } from '@supabase/supabase-js';

let fallos = 0;
function ok(cond: boolean, que: string) {
  console.log(`${cond ? '✅' : '❌'} ${que}`);
  if (!cond) fallos++;
}

const fila = (accion: string, usuario: string, dia: number) => ({ accion, usuario, created_at: `2026-12-${String(dia).padStart(2, '0')}T10:00:00Z` });

const p = pendientesDe([
  fila(PIDE_CLAVE, 'a', 1),
  fila(PIDE_CLAVE, 'b', 2),
  fila('restablecer_clave', 'b', 3),
  fila(PIDE_CLAVE, 'c', 3),
  fila('cambiar_mi_clave', 'c', 4),
  fila('cambiar_mi_clave', 'd', 4),
  fila(PIDE_CLAVE, 'd', 5),
  fila('suspender', 'a', 6),
]);
ok(p.get('a') === '2026-12-01T10:00:00Z', 'El pedido sin atender queda, aunque luego se toque otra cosa de la cuenta');
ok(!p.has('b'), 'Restablecida por un administrador: deja de estar pendiente');
ok(!p.has('c'), 'La cambió él (con el enlace o la temporal): deja de estar pendiente');
ok(p.has('d'), 'Un pedido posterior a un cambio vuelve a estar pendiente');

function sesion(metodos: Array<{ method: string; timestamp: number }>) {
  return {
    auth: { mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentAuthenticationMethods: metodos } }) } },
  } as unknown as SupabaseClient;
}
const ahora = Math.floor(Date.now() / 1000);
(async () => {
  ok(await entroPorEnlaceDeRecuperacion(sesion([{ method: 'recovery', timestamp: ahora - 60 }])), 'Recién llegado con el enlace: no se le pide la actual');
  ok(!(await entroPorEnlaceDeRecuperacion(sesion([{ method: 'recovery', timestamp: ahora - 3600 }]))), 'Una hora después: se vuelve a pedir la actual');
  ok(!(await entroPorEnlaceDeRecuperacion(sesion([{ method: 'password', timestamp: ahora - 60 }]))), 'Entró con su contraseña: se pide la actual');
  ok(!(await entroPorEnlaceDeRecuperacion(sesion([{ method: 'oauth', timestamp: ahora - 60 }]))), 'Entró con Google: no cuenta como enlace');
  console.log(fallos ? `\n❌ ${fallos} fallas` : '\n✅ todo bien');
  process.exit(fallos ? 1 : 0);
})();
