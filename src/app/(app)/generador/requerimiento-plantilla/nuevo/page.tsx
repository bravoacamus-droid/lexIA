import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { RoleGateBlocked, isRoleAllowed } from '@/components/app/role-gate';
import { AsistenteDeRequerimiento } from '@/components/app/requerimiento-plantilla/nuevo/asistente';
import { leerDireccion } from '@/components/app/requerimiento-plantilla/nuevo/direccion';
import type { ProfileRole } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nuevo requerimiento' };

export default async function NuevoRequerimientoPage({
  searchParams,
}: {
  searchParams: { via?: string; objeto?: string; tipo?: string; entrada?: string; b?: string };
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

  const inicial = leerDireccion(searchParams);
  const entrada = searchParams.entrada === 'documento' ? 'documento' : searchParams.entrada === 'describir' ? 'describir' : 'clasificar';
  return (
    <AsistenteDeRequerimiento
      // Otra entrada es otro asistente: sin la clave conservaría el anterior.
      key={`${searchParams.b ?? ''}-${inicial.via}-${inicial.objeto}-${inicial.prestacion}-${entrada}`}
      usuario={user.id}
      inicial={inicial}
      borradorId={searchParams.b ?? null}
      entrada={entrada}
    />
  );
}
