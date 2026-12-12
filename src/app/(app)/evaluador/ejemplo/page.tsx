import { Expediente } from '@/components/app/evaluator/expediente';
import { expedienteDeEjemplo } from '@/lib/evaluacion/ejemplo-de-ofertas';

export const metadata = { title: 'Expediente de ejemplo' };

/** Recorrer un expediente terminado sin gastar créditos (prototipo de César, 12/12/2026). */
export default function ExpedienteDeEjemploPage({ searchParams }: { searchParams: { t?: string } }) {
  return <Expediente id="ejemplo" titulo="Expediente de ejemplo" resultado={expedienteDeEjemplo()} pestana={searchParams.t} ejemplo />;
}
