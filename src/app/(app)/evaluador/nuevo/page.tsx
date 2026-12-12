import { createAdminClient, createClient } from '@/lib/supabase/server';
import { basesDeLaPrecalificacion } from '@/lib/evaluacion/ofertas-definitivas';
import { AsistenteDeOfertas } from '@/components/app/evaluator/asistente-de-ofertas';
import { MigaDePan, Pagina } from '@/components/app/seccion/piezas';
import { RoleGateBlocked, isRoleAllowed } from '@/components/app/role-gate';
import type { ProfileRole } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nueva evaluación' };

export default async function NuevaEvaluacionPage({ searchParams }: { searchParams: { ruta?: string; precalificacion?: string } }) {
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
        moduleName="El Evaluador de ofertas"
        reason="Evaluar ofertas es una facultad del comité de selección de la entidad pública."
      />
    );
  }

  // Las ofertas definitivas de una precalificación ya cerrada.
  const de = searchParams.precalificacion;
  const previa = de && /^[0-9a-f-]{36}$/i.test(de) ? await basesDeLaPrecalificacion(createAdminClient(), user.id, de, { conTexto: false }) : null;

  return (
    <Pagina className="max-w-[860px]">
      <MigaDePan trozos={[{ label: 'Evaluar', href: '/evaluar' }, { label: 'Ofertas', href: '/evaluador' }, { label: 'Nueva evaluación' }]} />
      {previa && 'rechazo' in previa ? (
        <p role="alert" className="rounded-2xl border border-border bg-card px-5 py-4 text-[14.5px] shadow-soft">
          <span className="font-semibold">Todavía no se pueden evaluar las ofertas definitivas.</span> {previa.rechazo}
        </p>
      ) : (
        <AsistenteDeOfertas
          ruta={searchParams.ruta}
          precalificacion={previa ? { evaluacion: de!, titulo: previa.titulo, expediente: previa.expediente, postores: previa.postores } : undefined}
        />
      )}
    </Pagina>
  );
}
