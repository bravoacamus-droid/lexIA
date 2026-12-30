import { createClient } from '@/lib/supabase/server';
import { TdrAuditWizard } from '@/components/app/evaluator/tdr-audit-wizard';
import { RoleGateBlocked, isRoleAllowed } from '@/components/app/role-gate';
import { MigaDePan, Pagina } from '@/components/app/seccion/piezas';
import type { ProfileRole } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nueva evaluación de requerimiento' };

export default async function NuevoRevisorTdrPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('profile_role')
    .eq('id', user.id)
    .maybeSingle();
  const userRole = (profile?.profile_role as ProfileRole | null) || null;

  if (!isRoleAllowed(userRole, ['entity', 'consultant'])) {
    return (
      <RoleGateBlocked
        allow={['entity', 'consultant']}
        userRole={userRole}
        moduleName="La evaluación de requerimiento"
        reason="Esta herramienta es para que el área usuaria audite su TDR o EETT antes de publicarlo."
      />
    );
  }

  return (
    <Pagina className="max-w-[860px]">
      <MigaDePan
        trozos={[{ label: 'Inicio', href: '/app' }, { label: 'Evaluar', href: '/evaluar' }, { label: 'Requerimientos', href: '/revisor-tdr' }, { label: 'Nueva evaluación' }]}
      />
      <TdrAuditWizard />
    </Pagina>
  );
}
