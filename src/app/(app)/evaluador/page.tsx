import { createClient } from '@/lib/supabase/server';
import { MigaDePan, Pagina } from '@/components/app/seccion/piezas';
import { RoleGateBlocked, isRoleAllowed } from '@/components/app/role-gate';
import { ListaDeOfertas, type FilaDeOfertas } from '@/components/app/evaluator/lista-de-ofertas';
import type { ProfileRole } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Evaluación de ofertas' };

interface Guardada {
  id: string;
  title: string;
  status: FilaDeOfertas['status'];
  offer_files: unknown[] | null;
  created_at: string;
  completed_at: string | null;
  eliminada_en: string | null;
  buenaPro: { postor: string | null; empate?: string[] } | null;
  desierto: string | null;
  lista: { precalificados: string[]; porDefinir: string[] } | null;
  entidad: string | null;
  numero: string | null;
  nomenclatura: string | null;
}

const textoDeLaLista = ({ precalificados: p, porDefinir: d }: NonNullable<Guardada['lista']>) => `${p.length} ${p.length === 1 ? 'postor precalificado' : 'postores precalificados'}${d.length ? `, ${d.length} por definir` : ''}`;

function aFila(e: Guardada): FilaDeOfertas {
  return {
    id: e.id,
    title: e.title,
    status: e.status,
    created_at: e.created_at,
    completed_at: e.completed_at,
    eliminada_en: e.eliminada_en,
    ofertas: e.offer_files?.length ?? 0,
    procedimiento: [e.entidad, e.nomenclatura ?? e.numero].filter(Boolean).join(' · ') || null,
    resultado: e.lista ? textoDeLaLista(e.lista) : e.desierto ? 'Procedimiento desierto' : e.buenaPro?.empate ? `Empate entre ${e.buenaPro.empate.length} postores` : e.buenaPro?.postor ? `Propuesta: ${e.buenaPro.postor}` : e.status === 'done' && e.entidad ? 'Sin propuesta de buena pro' : null,
  };
}

export default async function EvaluatorListPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from('profiles').select('profile_role').eq('id', user.id).maybeSingle();
  const userRole = (profile?.profile_role as ProfileRole | null) || null;

  if (!isRoleAllowed(userRole, ['entity', 'consultant'])) {
    return (
      <RoleGateBlocked
        allow={['entity', 'consultant']}
        userRole={userRole}
        moduleName="El Evaluador de ofertas"
        reason="Evaluar ofertas es una facultad del comité de selección de la entidad pública. Los proveedores no pueden evaluar ofertas; sí pueden generar consultas, observaciones y apelaciones desde el módulo Generador."
      />
    );
  }

  const consulta = () =>
    supabase
      .from('evaluations')
      // Del resultado solo lo que muestra la fila: completo pesa cientos de KB.
      .select(
        'id, title, status, offer_files, created_at, completed_at, eliminada_en, buenaPro:result->finales->buenaPro, desierto:result->finales->>desierto, lista:result->finales->precalificacion, entidad:result->bases->procedimiento->>entidad, numero:result->bases->procedimiento->>numero, nomenclatura:result->expediente->>nomenclatura',
      )
      .eq('user_id', user.id)
      // Solo las del comité: las demás evaluaciones tienen su propia lista.
      .eq('mode', 'committee');
  const [activas, eliminadas] = await Promise.all([
    consulta().is('eliminada_en', null).order('created_at', { ascending: false }).limit(50),
    consulta().not('eliminada_en', 'is', null).order('eliminada_en', { ascending: false }).limit(50),
  ]);
  if (activas.error) throw new Error(`No se pudieron leer las evaluaciones: ${activas.error.message}`);

  return (
    <Pagina className="max-w-[1100px]">
      <MigaDePan trozos={[{ label: 'Inicio', href: '/app' }, { label: 'Evaluar', href: '/evaluar' }, { label: 'Ofertas' }]} />
      <ListaDeOfertas filas={((activas.data ?? []) as unknown as Guardada[]).map(aFila)} papelera={((eliminadas.data ?? []) as unknown as Guardada[]).map(aFila)} />
    </Pagina>
  );
}
