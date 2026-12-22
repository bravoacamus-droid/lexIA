import { redirect } from 'next/navigation';
import { MessagesSquare, HelpCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import type { ProfileRole } from '@/lib/auth/session';
import { Companero } from '@/components/marca/companero';
import { ROBOT_DE } from '@/components/marca/robots';
import {
  Pagina,
  MigaDePan,
  EncabezadoDeSeccion,
  NotaDelCompanero,
  BandaDeConfianza,
} from '@/components/app/seccion/piezas';
import { ListadoDePliegos } from '@/components/app/consultas/listado-de-pliegos';
import { COLUMNAS_RESUMEN, resumenDePliego, type FilaDeResumen } from '@/lib/consultas/resumen';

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
    consulta().is('eliminado_en', null).order('updated_at', { ascending: false }).limit(60),
    consulta().not('eliminado_en', 'is', null).order('eliminado_en', { ascending: false }).limit(20),
  ]);
  const pliegos = ((data ?? []) as unknown as FilaDeResumen[]).map(resumenDePliego);
  const papelera = ((eliminados ?? []) as unknown as FilaDeResumen[]).map(resumenDePliego);

  return (
    <Pagina className="max-w-[1200px]">
      <MigaDePan
        trozos={[
          { label: 'Inicio', href: '/app' },
          { label: 'Evaluar', href: '/evaluar' },
          { label: 'Consultas y observaciones' },
        ]}
      />

      <EncabezadoDeSeccion
        icono={MessagesSquare}
        familia="evaluar"
        titulo="Consultas y observaciones"
        etiqueta="Centro de trabajo · SEACE"
        bajada="Formula solicitudes fundamentadas, responde cada planteamiento y prepara el pliego del procedimiento."
        aside={
          <div className="flex items-end justify-end gap-3">
            <NotaDelCompanero icono={HelpCircle} familia="evaluar" className="max-w-[240px]">
              Una consulta pide una aclaración; una observación denuncia que un extremo contraviene
              la norma y pide corregirlo.
            </NotaDelCompanero>
            <Companero pose={ROBOT_DE.consultasYObservaciones} alto={160} prioridad className="hidden sm:inline-flex" />
          </div>
        }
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
