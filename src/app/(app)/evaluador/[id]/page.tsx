import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { EvaluationResultView } from '@/components/app/evaluator/result-view';
import { EvaluationPendingView } from '@/components/app/evaluator/pending-view';
import { Expediente } from '@/components/app/evaluator/expediente';
import type { ResultadoEtapas } from '@/components/app/evaluator/expediente/tipos';

export const dynamic = 'force-dynamic';

interface Props {
  params: { id: string };
  searchParams: { t?: string };
}

export default async function EvaluationPage({ params, searchParams }: Props) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data } = await supabase
    .from('evaluations')
    .select(
      'id, title, status, offer_files, result, created_at, completed_at, eliminada_en, user_id, iniciada:progreso->>iniciada',
    )
    .eq('id', params.id)
    .maybeSingle();

  if (!data) notFound();
  const ev = data as {
    id: string;
    title: string;
    status: 'pending' | 'processing' | 'done' | 'failed';
    offer_files: Array<{ name: string }> | null;
    result: unknown;
    created_at: string;
    /** Inicio de la ronda en curso, si es una segunda evaluación. */
    iniciada?: string | null;
    completed_at: string | null;
    user_id: string;
    eliminada_en: string | null;
  };
  if (ev.user_id !== user.id) notFound();
  // En la papelera no se abre: primero se restaura.
  if (ev.eliminada_en) redirect('/evaluador');

  if (ev.status !== 'done' || !ev.result) {
    return (
      <EvaluationPendingView
        id={ev.id}
        title={ev.title}
        status={ev.status as 'pending' | 'processing' | 'failed'}
        offers={ev.offer_files || []}
        porEtapas
        creada={ev.iniciada ?? ev.created_at}
      />
    );
  }

  // La evaluación por etapas y la de antes se distinguen por la marca que
  // deja cada una en el resultado. Así conviven sin migrar nada: lo
  // evaluado hasta hoy se sigue viendo como se veía.
  const guardado = ev.result as { version?: string } | null;
  if (guardado?.version === 'etapas-1') {
    return <Expediente id={ev.id} titulo={ev.title} resultado={ev.result as ResultadoEtapas} pestana={searchParams.t} />;
  }

  return (
    <EvaluationResultView
      id={ev.id}
      title={ev.title}
      result={ev.result as never}
      completedAt={ev.completed_at}
      mode="committee"
    />
  );
}
