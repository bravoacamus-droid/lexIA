import { notFound } from 'next/navigation';
import { VistaDelExpediente } from '@/components/app/ejecucion/expediente';
import { Pagina } from '@/components/app/seccion/piezas';
import { PERFILES_POR_ROL } from '@/lib/ejecucion/catalogo';
import { expedienteDeEjemplo } from '@/lib/ejecucion/ejemplo';

/**
 * Vista previa del expediente de ejecución contractual con un caso
 * inventado (`lib/ejecucion/ejemplo.ts`). Solo en desarrollo. Guardar,
 * analizar o redactar desde aquí falla: las filas no existen en la base.
 */
export const metadata = { title: 'Vista previa · Ejecución contractual', robots: { index: false, follow: false } };

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Pagina className="max-w-[1320px]">
      <VistaDelExpediente inicial={expedienteDeEjemplo()} permitidos={PERFILES_POR_ROL.consultant} vistaPrevia />
    </Pagina>
  );
}
