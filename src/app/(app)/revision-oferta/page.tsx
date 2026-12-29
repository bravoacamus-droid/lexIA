import { createClient } from '@/lib/supabase/server';
import { Pagina, MigaDePan } from '@/components/app/seccion/piezas';
import { RoleGateBlocked, isRoleAllowed } from '@/components/app/role-gate';
import type { ProfileRole } from '@/lib/auth/session';
import { ListaDeRevisiones } from '@/components/app/evaluator/lista-de-revisiones';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Revisión de mi oferta' };

export default async function RevisionOfertaListPage() {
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

  if (!isRoleAllowed(userRole, ['provider', 'consultant'])) {
    return (
      <RoleGateBlocked
        allow={['provider', 'consultant']}
        userRole={userRole}
        moduleName="Auto-revisión de oferta"
        reason="Esta herramienta es para que el postor audite su propia oferta antes de presentarla. Si tú evalúas como entidad, usa el módulo Evaluador."
      />
    );
  }

  const { data: evaluations } = await supabase
    .from('evaluations')
    .select('id, title, status, offer_files, created_at, completed_at')
    .eq('user_id', user.id)
    .eq('mode', 'self_review')
    .is('eliminada_en', null)
    .order('created_at', { ascending: false })
    .limit(200);

  const list = (evaluations || []) as Array<{
    id: string;
    title: string;
    status: 'pending' | 'processing' | 'done' | 'failed';
    offer_files: Array<{ name: string }> | null;
    created_at: string;
    completed_at: string | null;
  }>;

  return (
    <Pagina>
      <MigaDePan
        trozos={[
          { label: 'Inicio', href: '/app' },
          { label: 'Evaluar', href: '/evaluar' },
          { label: 'Revisión de mi oferta' },
        ]}
      />

      <ListaDeRevisiones filas={list.map((e) => ({ id: e.id, title: e.title, status: e.status, created_at: e.created_at, completed_at: e.completed_at }))} />
    </Pagina>
  );
}
