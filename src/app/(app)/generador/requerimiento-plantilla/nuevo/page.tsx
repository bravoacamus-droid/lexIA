import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { RoleGateBlocked, isRoleAllowed } from '@/components/app/role-gate';
import { AsistenteDeRequerimiento } from '@/components/app/requerimiento-plantilla/nuevo/asistente';
import { VIAS, type Via } from '@/lib/generadores/rutas';
import type { ProfileRole } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nuevo requerimiento' };

export default async function NuevoRequerimientoPage({
  searchParams,
}: {
  searchParams: { via?: string; entrada?: string; b?: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('profiles').select('profile_role').eq('id', user.id).maybeSingle();
  const userRole = (profile?.profile_role as ProfileRole | null) || null;
  if (!isRoleAllowed(userRole, ['entity', 'consultant'])) {
    return (
      <RoleGateBlocked
        allow={['entity', 'consultant']}
        userRole={userRole}
        moduleName="Requerimiento desde plantilla oficial"
        reason="Esta herramienta es para el Área Usuaria de la Entidad."
      />
    );
  }

  const via = VIAS.includes(searchParams.via as Via) ? (searchParams.via as Via) : null;
  const entrada = searchParams.entrada === 'documento' ? 'documento' : searchParams.entrada === 'describir' ? 'describir' : 'clasificar';
  return (
    <AsistenteDeRequerimiento
      // Otra entrada es otro asistente: sin la clave conservaría el anterior.
      key={`${searchParams.b ?? ''}-${via}-${entrada}`}
      usuario={user.id}
      via={via}
      borradorId={searchParams.b ?? null}
      entrada={entrada}
    />
  );
}
