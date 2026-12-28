import { notFound } from 'next/navigation';
import { InicioDeRequerimientos } from '@/components/app/requerimiento-plantilla/nuevo/inicio';
import { FormularioRequerimiento } from '@/components/app/requerimiento-plantilla/formulario';
import { ensamblarRequerimiento, normalizarRespuestas } from '@/lib/generadores/ensamblador';
import { obtenerPlantilla } from '@/lib/generadores/plantillas';
import { completarConElAsistente, loEvidente } from '@/lib/generadores/lo-que-ya-se-sabe';
import { encargoDe } from '@/lib/generadores/encargo';
import { decidirPorNaturaleza } from '@/lib/generadores/naturaleza';
import { leerDireccion } from '@/components/app/requerimiento-plantilla/nuevo/direccion';
import { VistaDelAsistente } from './vista-del-asistente';
import { EXPEDIENTE_DE_EJEMPLO } from './ejemplo';

/**
 * Vista previa del generador de requerimientos con datos inventados. Solo en
 * desarrollo: en producción no existe.
 */
export const metadata = { title: 'Vista previa · Generador', robots: { index: false, follow: false } };

const DONDE = 'En el distrito de Villa Ejemplo, provincia de San Ejemplo, departamento de Prueba.';
const EJEMPLOS: Record<string, { plantilla: string; denominacion: string; relato: string }> = {
  obra: { plantilla: 'ps-consultoria-obras', denominacion: 'Supervisión de la ejecución de la obra: Mejoramiento de pistas y veredas de Villa Ejemplo', relato: `CUI 2123456. ${DONDE} Dura 180 días calendario.` },
  camioneta: { plantilla: 'ps-bienes-general', denominacion: 'Adquisición de una camioneta pick up 4x4 para la sede central', relato: 'Una camioneta pick up 4x4 doble cabina. Se entrega en la sede central en 30 días calendario.' },
  vial: { plantilla: 'ps-mantenimiento-vial', denominacion: 'Servicio de mantenimiento rutinario del camino vecinal Villa Ejemplo – Alto Ejemplo, L=12.5 km', relato: `${DONDE} Por 12 meses.` },
  concurso: { plantilla: 'ps-concurso-arquitectonico', denominacion: 'Concurso de proyectos arquitectónicos para la elaboración del expediente técnico: Creación del centro cultural y biblioteca de Villa Ejemplo', relato: `CUI 2123456. ${DONDE} Dura 150 días calendario.` },
  'concurso-obra': { plantilla: 'ps-concurso-arquitectonico-obra', denominacion: 'Concurso arquitectónico de diseño y construcción: Creación del centro cultural y biblioteca de Villa Ejemplo', relato: DONDE },
  'obra-operacion': { plantilla: 'ps-obras-con-operacion', denominacion: 'Diseño, construcción, operación y mantenimiento: Creación del hospital de Villa Ejemplo', relato: DONDE },
  instalaciones: { plantilla: 'ps-gestion-instalaciones', denominacion: 'Servicio de gestión de instalaciones: operación y mantenimiento de la sede central de la Entidad de Ejemplo', relato: `${DONDE} Por 24 meses.` },
  'plan-vial': { plantilla: 'ps-mantenimiento-vial', denominacion: 'Elaboración del plan de gestión vial del camino vecinal Villa Ejemplo – Alto Ejemplo', relato: `${DONDE} Dura 90 días calendario.` },
};

export default function Page({ searchParams }: { searchParams: { ver?: string; entrada?: string; b?: string; de?: string; via?: string; objeto?: string; tipo?: string } }) {
  if (process.env.NODE_ENV === 'production') notFound();

  if (searchParams.ver === 'nuevo') {
    return <VistaDelAsistente entrada={searchParams.entrada === 'describir' ? 'describir' : searchParams.entrada === 'documento' ? 'documento' : 'clasificar'} borrador={searchParams.b ?? null} inicial={leerDireccion(searchParams)} />;
  }

  // Una supervisión de obra o un mantenimiento vial con lo que se deduce de su
  // nombre, sin IA: `?ver=editor&de=obra`, `de=camioneta`, `de=vial`, `de=plan-vial`, `de=concurso`,
  // `de=concurso-obra`, `de=obra-operacion`, `de=instalaciones`.
  const ejemplo = searchParams.ver === 'editor' && searchParams.de ? EJEMPLOS[searchParams.de] : undefined;
  if (ejemplo) {
    const plantilla = obtenerPlantilla(ejemplo.plantilla)!;
    const { denominacion, relato } = ejemplo;
    const respuestas = normalizarRespuestas({}, denominacion, plantilla);
    const { condiciones } = decidirPorNaturaleza(plantilla, denominacion, encargoDe(plantilla, {}, denominacion, relato));
    for (const [id, d] of Object.entries(condiciones)) respuestas.condiciones[id] = d.valor;
    for (const e of loEvidente(plantilla, respuestas, { denominacion, relato })) {
      if (e.destino === 'opciones') respuestas.opciones[e.campo] = e.valor;
      else if (e.destino === 'tablas') respuestas.tablas[e.campo] = e.filas!;
      else respuestas.campos[e.campo] = e.valor;
    }
    const doc = ensamblarRequerimiento(plantilla, respuestas, { cuantia: 420000 });
    return (
      <FormularioRequerimiento
        id="00000000-0000-4000-8000-000000000001"
        usuario="vista-previa"
        plantilla={plantilla}
        inicial={{ denominacion, cuantia: 420000, respuestas, status: 'draft' }}
        estadoInicial={{ faltantes: doc.faltantes, avisos: doc.avisos, omitidas: doc.omitidas }}
      />
    );
  }

  if (searchParams.ver === 'editor') {
    const plantilla = obtenerPlantilla('ps-servicios-general')!;
    const respuestas = normalizarRespuestas(
      { expediente: EXPEDIENTE_DE_EJEMPLO },
      'Servicio de limpieza de oficinas de la sede central',
      plantilla,
    );
    completarConElAsistente(plantilla, respuestas);
    const doc = ensamblarRequerimiento(plantilla, respuestas, { cuantia: 96000 });
    return (
      <FormularioRequerimiento
        id="00000000-0000-4000-8000-000000000000"
        usuario="vista-previa"
        plantilla={plantilla}
        inicial={{ denominacion: 'Servicio de limpieza de oficinas de la sede central', cuantia: 96000, respuestas, status: 'draft' }}
        estadoInicial={{ faltantes: doc.faltantes, avisos: doc.avisos, omitidas: doc.omitidas }}
      />
    );
  }

  const hoy = Date.now();
  const hace = (h: number) => new Date(hoy - h * 3_600_000).toISOString();
  return (
    <InicioDeRequerimientos
      usuario="vista-previa"
      requerimientos={
        searchParams.ver === 'vacio'
          ? []
          : [
              { id: 'a', plantilla_id: 'ps-servicios-general', denominacion: 'Servicio de limpieza de oficinas de la sede central', status: 'draft', updated_at: hace(0.2) },
              { id: 'b', plantilla_id: 'uit-eett', denominacion: 'Adquisición de uniformes institucionales', status: 'review', updated_at: hace(3) },
              { id: 'c', plantilla_id: 'uit-consultoria', denominacion: 'Consultoría para el diagnóstico de procesos', status: 'draft', updated_at: hace(30) },
              { id: 'd', plantilla_id: 'uit-eett', denominacion: 'Adquisición de papel higiénico para los locales institucionales', status: 'final', updated_at: hace(400) },
            ]
      }
    />
  );
}
