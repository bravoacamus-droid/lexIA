import { redirect } from 'next/navigation';
import { MessagesSquare } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import type { ProfileRole } from '@/lib/auth/session';
import { ROBOT_DE } from '@/components/marca/robots';
import { Pagina, MigaDePan, BandaDeConfianza } from '@/components/app/seccion/piezas';
import { ListadoDePliegos } from '@/components/app/consultas/listado-de-pliegos';
import { COLUMNAS_RESUMEN, resumenDePliego, type FilaDeResumen } from '@/lib/consultas/resumen';
import { CabeceraDeModulo } from '@/components/app/seccion/modulo';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Consultas y observaciones' };

export default async function ConsultasPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: perfil } = await supabase
    .from('profiles')
    .select('profile_role')
    .eq('id', user.id)
    .maybeSingle();
  const rol = (perfil?.profile_role as ProfileRole | null) || null;

  // Absolver es del comité de selección; formular, de quien participa.
  // El consultor asesora a los dos lados, así que ve las dos puertas.
  const puedeAbsolver = rol === 'entity' || rol === 'consultant' || rol === null;
  const puedeFormular = rol === 'provider' || rol === 'consultant' || rol === null;

  // Los activos y la papelera por separado (0096), como en las evaluaciones.
  const consulta = () => supabase.from('pliegos_consultas').select(COLUMNAS_RESUMEN).eq('user_id', user.id);
  const [{ data }, { data: eliminados }] = await Promise.all([
    consulta().is('eliminado_en', null).order('updated_at', { ascending: false }).limit(200),
    consulta().not('eliminado_en', 'is', null).order('eliminado_en', { ascending: false }).limit(60),
  ]);
  const pliegos = ((data ?? []) as unknown as FilaDeResumen[]).map(resumenDePliego);
  const papelera = ((eliminados ?? []) as unknown as FilaDeResumen[]).map(resumenDePliego);

  return (
    <Pagina>
      <MigaDePan
        trozos={[
          { label: 'Inicio', href: '/app' },
          { label: 'Evaluar', href: '/evaluar' },
          { label: 'Consultas y observaciones' },
        ]}
      />

      <CabeceraDeModulo
        icono={MessagesSquare}
        familia="evaluar"
        etiqueta="Centro de trabajo del SEACE"
        titulo="Consultas y observaciones"
        bajada="Una consulta pide una aclaración; una observación señala que un extremo contraviene la norma y pide corregirlo. Formula las tuyas o responde las que recibiste."
        robot={ROBOT_DE.consultasYObservaciones}
      />

      <ListadoDePliegos
        pliegos={pliegos}
        papelera={papelera}
        puedeAbsolver={puedeAbsolver}
        puedeFormular={puedeFormular}
      />

      <BandaDeConfianza
        texto="Los fundamentos se apoyan en la Ley N.° 32069, su reglamento y las bases estándar: A-LexIA no cita una norma que no esté en la biblioteca."
        lemas={['Sustento', 'Estructura', 'Trazabilidad']}
      />
    </Pagina>
  );
}
