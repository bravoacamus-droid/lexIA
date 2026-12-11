import { createClient } from '@/lib/supabase/server';
import { Pagina, MigaDePan } from '@/components/app/seccion/piezas';
import { ListaDeRequerimientos, type FilaDeRequerimiento } from '@/components/app/evaluator/lista-de-requerimientos';
import { RoleGateBlocked, isRoleAllowed } from '@/components/app/role-gate';
import type { ProfileRole } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Evaluación de requerimientos' };

export default async function RevisorTdrListPage() {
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
        reason="Auditar Términos de Referencia y Especificaciones Técnicas es facultad del área usuaria o un consultor que la asesore."
      />
    );
  }

  // Solo los conteos del resultado, no el resultado entero.
  const consulta = () =>
    supabase
      .from('evaluations')
      .select('id, title, status, created_at, completed_at, eliminada_en, regimen, objeto_contratacion, stats:result->stats')
      .eq('user_id', user.id)
      .eq('mode', 'tdr_audit');
  // Dos consultas: una papelera llena no debe quitarle sitio a las activas.
  const [{ data: activas }, { data: eliminadas }] = await Promise.all([
    consulta().is('eliminada_en', null).order('created_at', { ascending: false }).limit(100),
    consulta().not('eliminada_en', 'is', null).order('eliminada_en', { ascending: false }).limit(100),
  ]);

  type Stats = { criticos?: number; altos?: number; medios?: number; bajos?: number } | null;
  const aFilas = (datos: unknown): FilaDeRequerimiento[] =>
    ((datos ?? []) as Array<Omit<FilaDeRequerimiento, 'observaciones'> & { stats: Stats }>).map(({ stats, ...f }) => ({
      ...f,
      observaciones: stats ? (stats.criticos ?? 0) + (stats.altos ?? 0) + (stats.medios ?? 0) + (stats.bajos ?? 0) : null,
    }));

  return (
    <Pagina className="max-w-[1200px]">
      <MigaDePan
        trozos={[
          { label: 'Inicio', href: '/app' },
          { label: 'Evaluar', href: '/evaluar' },
          { label: 'Requerimientos' },
        ]}
      />
      <ListaDeRequerimientos filas={aFilas(activas)} papelera={aFilas(eliminadas)} />
    </Pagina>
  );
}
