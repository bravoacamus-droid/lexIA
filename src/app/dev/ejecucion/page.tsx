import { notFound } from 'next/navigation';
import { ArranqueDelExpediente } from '@/components/app/ejecucion/arranque';
import { VistaDelExpediente } from '@/components/app/ejecucion/expediente';
import { ListaDeExpedientes, type FilaDeExpediente } from '@/components/app/ejecucion/lista-expedientes';
import { Pagina } from '@/components/app/seccion/piezas';
import { PERFILES_POR_ROL } from '@/lib/ejecucion/catalogo';
import { expedienteDeEjemplo } from '@/lib/ejecucion/ejemplo';

/**
 * Vista previa del expediente de ejecución contractual con un caso
 * inventado (`lib/ejecucion/ejemplo.ts`). Solo en desarrollo. Guardar,
 * analizar o redactar desde aquí falla: las filas no existen en la base.
 * `?ver=inicio` muestra las dos entradas y «Mis expedientes».
 */
export const metadata = { title: 'Vista previa · Ejecución contractual', robots: { index: false, follow: false } };

const FILAS: FilaDeExpediente[] = [
  {
    id: 'e1',
    titulo: 'Ampliación de plazo · Servicio de limpieza de locales',
    numero: '015-2026-EJ/GAF',
    updated_at: '2026-12-21T15:00:00Z',
    documentos: 3,
    actuaciones: [
      { id: 'a1', perfil: 'area_usuaria', actuacion: 'ampliacion_plazo', semaforo: 'amarillo', proyecto: true },
      { id: 'a2', perfil: 'dec', actuacion: 'ampliacion_plazo', semaforo: 'amarillo' },
    ],
  },
  {
    id: 'e2',
    titulo: 'Prestación adicional · Seguros de ejemplo',
    numero: '003-2026-EJ',
    updated_at: '2026-12-20T10:00:00Z',
    documentos: 5,
    actuaciones: [{ id: 'b1', perfil: 'dec', actuacion: 'adicional', semaforo: 'verde', proyecto: true }],
  },
  {
    id: 'e3',
    titulo: 'Penalidad por mora · Suministro de ejemplo',
    numero: null,
    updated_at: '2026-12-18T10:00:00Z',
    documentos: 1,
    actuaciones: [{ id: 'c1', perfil: 'aga', actuacion: 'penalidad', semaforo: null }],
  },
];

export default function Page({ searchParams }: { searchParams: { ver?: string } }) {
  if (process.env.NODE_ENV === 'production') notFound();
  if (searchParams.ver === 'inicio')
    return (
      <Pagina className="max-w-[1200px] space-y-6">
        <ArranqueDelExpediente permitidos={PERFILES_POR_ROL.entity} rol="entity" />
        <ListaDeExpedientes
          filas={FILAS}
          papelera={[{ id: 'e9', titulo: 'Reducción · Mantenimiento de ejemplo', numero: '021-2026-EJ', updated_at: '2026-12-10T10:00:00Z', eliminado_en: '2026-12-15T10:00:00Z', documentos: 2, actuaciones: [{ id: 'z1', perfil: 'area_usuaria', actuacion: 'reduccion', semaforo: 'verde', proyecto: true }] }]}
        />
      </Pagina>
    );
  return (
    <Pagina className="max-w-[1320px]">
      <VistaDelExpediente inicial={expedienteDeEjemplo()} permitidos={PERFILES_POR_ROL.consultant} rol="consultant" vistaPrevia />
    </Pagina>
  );
}
