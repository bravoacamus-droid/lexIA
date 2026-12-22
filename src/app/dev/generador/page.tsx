import { notFound } from 'next/navigation';
import { InicioDeRequerimientos } from '@/components/app/requerimiento-plantilla/nuevo/inicio';
import { FormularioRequerimiento } from '@/components/app/requerimiento-plantilla/formulario';
import { ensamblarRequerimiento, normalizarRespuestas } from '@/lib/generadores/ensamblador';
import { obtenerPlantilla } from '@/lib/generadores/plantillas';
import { completarConElAsistente } from '@/lib/generadores/lo-que-ya-se-sabe';
import { VistaDelAsistente } from './vista-del-asistente';
import { EXPEDIENTE_DE_EJEMPLO } from './ejemplo';

/**
 * Vista previa del generador de requerimientos con datos inventados. Solo en
 * desarrollo: en producción no existe.
 */
export const metadata = { title: 'Vista previa · Generador', robots: { index: false, follow: false } };

export default function Page({ searchParams }: { searchParams: { ver?: string; entrada?: string; b?: string } }) {
  if (process.env.NODE_ENV === 'production') notFound();

  if (searchParams.ver === 'nuevo') {
    return <VistaDelAsistente entrada={searchParams.entrada === 'describir' ? 'describir' : searchParams.entrada === 'documento' ? 'documento' : 'clasificar'} borrador={searchParams.b ?? null} />;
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
