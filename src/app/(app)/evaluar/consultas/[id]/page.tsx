import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { ProfileRole } from '@/lib/auth/session';
import { leerPliego } from '@/lib/consultas/repositorio';
import { resumenDePliego, COLUMNAS_RESUMEN, type FilaDeResumen } from '@/lib/consultas/resumen';
import { EditorDePliego } from '@/components/app/consultas/editor-de-pliego';
import { Pagina, MigaDePan } from '@/components/app/seccion/piezas';

export const dynamic = 'force-dynamic';

export default async function PliegoPage({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const pliego = await leerPliego(params.id);
  if (!pliego) notFound();

  // Los de la otra cara: qué formulación traer, o a qué absolución llevarla.
  const [{ data: perfil }, { data: otros }] = await Promise.all([
    supabase.from('profiles').select('profile_role').eq('id', user.id).maybeSingle(),
    supabase
      .from('pliegos_consultas')
      .select(COLUMNAS_RESUMEN)
      .eq('user_id', user.id)
      .eq('cara', pliego.cara === 'absolucion' ? 'formulacion' : 'absolucion')
      .is('eliminado_en', null)
      .order('updated_at', { ascending: false })
      .limit(60),
  ]);
  const rol = (perfil?.profile_role as ProfileRole | null) || null;
  const resumenes = ((otros ?? []) as unknown as FilaDeResumen[]).map(resumenDePliego);

  return (
    <Pagina className="max-w-[1240px]">
      <MigaDePan
        trozos={[
          { label: 'Inicio', href: '/app' },
          { label: 'Evaluar', href: '/evaluar' },
          { label: 'Consultas y observaciones', href: '/evaluar/consultas' },
          { label: pliego.encabezado.numeroProcedimiento || 'Sin número' },
        ]}
      />
      <EditorDePliego
        pliego={pliego}
        // Una formulación vacía no tiene nada que traer.
        otros={pliego.cara === 'absolucion' ? resumenes.filter((r) => r.registros > 0) : resumenes}
        puedeAbsolver={rol !== 'provider'}
      />
    </Pagina>
  );
}
