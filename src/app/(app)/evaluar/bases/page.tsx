import { createClient } from '@/lib/supabase/server';
import { Pagina, MigaDePan } from '@/components/app/seccion/piezas';
import { ListaDeBases, type FilaDeBases } from '@/components/app/evaluator/lista-de-bases';
import type { ProfileRole } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Evaluación de bases' };

export default async function EvaluacionDeBasesPage({ searchParams }: { searchParams: { flujo?: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from('profiles').select('profile_role').eq('id', user.id).maybeSingle();
  const rol = (profile?.profile_role as ProfileRole | null) || null;

  const consulta = () =>
    supabase
      .from('evaluations')
      // Del resultado solo lo que muestra la ficha: completo pesa mucho más.
      .select('id, title, status, created_at, completed_at, eliminada_en, hallazgos:result->hallazgos, estandar:result->estandar->>titulo')
      .eq('user_id', user.id)
      .eq('mode', 'bases_audit');
  // Dos consultas: una papelera llena no debe quitarle sitio a las activas.
  const [{ data: activas }, { data: eliminadas }] = await Promise.all([
    consulta().is('eliminada_en', null).order('created_at', { ascending: false }).limit(100),
    consulta().not('eliminada_en', 'is', null).order('eliminada_en', { ascending: false }).limit(50),
  ]);
  type Fila = {
    id: string;
    title: string;
    status: 'pending' | 'processing' | 'done' | 'failed';
    created_at: string;
    completed_at: string | null;
    eliminada_en: string | null;
    hallazgos: Array<{ severidad: string }> | null;
    estandar: string | null;
  };

  const aFila = (e: Fila): FilaDeBases => {
    const h = e.hallazgos ?? [];
    return {
      id: e.id,
      title: e.title,
      status: e.status,
      created_at: e.created_at,
      completed_at: e.completed_at,
      eliminada_en: e.eliminada_en,
      estandar: e.estandar,
      hallazgos: e.status === 'done' ? h.length : null,
      criticos: h.filter((x) => x.severidad === 'critico').length,
    };
  };

  return (
    <Pagina>
      <MigaDePan trozos={[{ label: 'Inicio', href: '/app' }, { label: 'Evaluar', href: '/evaluar' }, { label: 'Bases' }]} />
      <ListaDeBases filas={((activas ?? []) as Fila[]).map(aFila)} papelera={((eliminadas ?? []) as Fila[]).map(aFila)} esProveedor={rol === 'provider'} paraFormular={searchParams.flujo === 'formulacion'} />
    </Pagina>
  );
}
