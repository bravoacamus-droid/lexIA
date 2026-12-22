import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { ArrowRight, FileSignature, Bot, MessagesSquare } from 'lucide-react';
import { GENERATOR_PERFILES, type GeneratorPerfil } from '@/lib/ai/generator-perfiles';
import { PERFILES_POR_ROL, type Actuacion, type Perfil, type RolDeUsuario } from '@/lib/ejecucion/catalogo';
import type { Ficha, SemaforoProcedencia } from '@/lib/ejecucion/tipos';
import { numeroDelContrato } from '@/lib/ejecucion/ficha';
import { ArranqueDelExpediente } from '@/components/app/ejecucion/arranque';
import { ListaDeExpedientes, type FilaDeExpediente } from '@/components/app/ejecucion/lista-expedientes';
import { Companero } from '@/components/marca/companero';
import { ROBOT_DE } from '@/components/marca/robots';
import { Pagina, MigaDePan, EncabezadoDeSeccion, NotaDelCompanero } from '@/components/app/seccion/piezas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ejecución Contractual Inteligente' };

/**
 * «Ejecución Contractual Inteligente» (nombre que fijó César el 22/12/2026,
 * doc 30, pregunta 23; antes, «Documentos de ejecución contractual»):
 * el motor inteligente de ejecución contractual. Arriba, las dos
 * decisiones —quién emite y qué hay que resolver— con los documentos
 * que se tengan; debajo, los expedientes. Las conversaciones del
 * generador anterior siguen abiertas al pie: nadie pierde lo que hizo.
 */
export default async function GeneradorPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // Dos consultas, como en las evaluaciones: una papelera llena no debe
  // quitarle sitio a los activos (0096).
  const consulta = () =>
    supabase
      .from('expedientes')
      .select('id, titulo, updated_at, eliminado_en, ficha, docs:expediente_documentos(origen, lectura, clase, ficha:datos->ficha), expediente_actuaciones(id, perfil, actuacion, analizada:analisis->>actuacion, semaforo:analisis->procedencia->>semaforo, proyecto:borrador->>documentoId, created_at)')
      .eq('user_id', user.id);
  const [{ data: profile }, { data: expedientes }, { data: eliminados }, { data: convos }] = await Promise.all([
    supabase.from('profiles').select('profile_role').eq('id', user.id).maybeSingle(),
    consulta().is('eliminado_en', null).order('updated_at', { ascending: false }).limit(40),
    consulta().not('eliminado_en', 'is', null).order('eliminado_en', { ascending: false }).limit(40),
    supabase
      .from('generator_conversations')
      .select('id, title, perfil, created_at, updated_at, generator_messages(count)')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(30),
  ]);

  // Filtro por rol: la Entidad emite desde sus órganos; el proveedor, como
  // contratista o supervisor; el consultor, desde cualquiera.
  const rol = ((profile as { profile_role: string | null } | null)?.profile_role || 'consultant') as RolDeUsuario;
  const permitidos: Perfil[] = PERFILES_POR_ROL[rol] ?? PERFILES_POR_ROL.consultant;

  type Fila = {
    id: string;
    titulo: string;
    updated_at: string;
    eliminado_en: string | null;
    ficha: Ficha | null;
    docs: Parameters<typeof numeroDelContrato>[0];
    expediente_actuaciones: Array<{ id: string; perfil: Perfil; actuacion: Actuacion | null; analizada: Actuacion | null; semaforo: SemaforoProcedencia | null; proyecto: string | null; created_at: string }>;
  };
  const aFila = (e: Fila): FilaDeExpediente => ({
    id: e.id,
    eliminado_en: e.eliminado_en,
    titulo: e.titulo,
    numero: numeroDelContrato(e.docs ?? [], e.ficha),
    updated_at: e.updated_at,
    documentos: e.docs?.length ?? 0,
    actuaciones: [...(e.expediente_actuaciones ?? [])]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((a) => ({ id: a.id, perfil: a.perfil, actuacion: a.analizada ?? a.actuacion, semaforo: a.semaforo, proyecto: !!a.proyecto })),
  });
  const filas = ((expedientes ?? []) as Fila[]).map(aFila);
  const papelera = ((eliminados ?? []) as Fila[]).map(aFila);

  // El generador anterior, por conversación: cuántas conversaciones
  // tiene el usuario, para el acceso del pie.
  const conversaciones = ((convos ?? []) as Array<{ perfil: GeneratorPerfil; generator_messages: Array<{ count: number }> }>).filter(
    (c) => (c.generator_messages?.[0]?.count ?? 0) > 0 && GENERATOR_PERFILES[c.perfil],
  ).length;

  return (
    <Pagina className="max-w-[1200px]">
      <MigaDePan
        trozos={[
          { label: 'Inicio', href: '/app' },
          { label: 'Generar', href: '/generar' },
          { label: 'Ejecución Contractual Inteligente' },
        ]}
      />

      <EncabezadoDeSeccion
        icono={FileSignature}
        familia="generar"
        titulo="Ejecución Contractual Inteligente"
        bajada="Dime qué documento necesitas o cuéntame qué ocurrió. A-LexIA comprobará la actuación, te pedirá solo lo indispensable y te indicará cómo continúa el trámite."
        aside={
          <div className="flex items-end justify-end gap-3">
            <NotaDelCompanero icono={Bot} familia="generar" className="max-w-[240px]">
              Pido menos, analizo más y explico mejor: no te volveré a preguntar lo que ya dicen tus documentos.
            </NotaDelCompanero>
            <Companero pose={ROBOT_DE.generarEjecucion} alto={160} prioridad className="hidden sm:inline-flex" />
          </div>
        }
      />

      <ArranqueDelExpediente permitidos={permitidos} rol={rol} />

      <ListaDeExpedientes filas={filas} papelera={papelera} />

      <Link
        href="/generador/conversacion"
        className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-soft transition-colors hover:border-generar-300 dark:hover:border-generar-700"
      >
        <MessagesSquare className="h-5 w-5 shrink-0 text-generar-600" />
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold">Redacción libre por conversación</span>
          <span className="block text-[12.5px] text-muted-foreground">
            El generador anterior, sin expediente{conversaciones ? `: tus ${conversaciones} ${conversaciones === 1 ? 'conversación sigue' : 'conversaciones siguen'} ahí` : ''}.
          </span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>
    </Pagina>
  );
}
