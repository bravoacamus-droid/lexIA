'use client';

/**
 * Criterios que se contradicen, los dos a la vista, con el que se aplica y
 * por qué (César, respuesta 3 al doc 18: «se muestran ambos y se explica
 * cuál resulta aplicable»). De cada uno se ven su fuerza jurídica, su
 * caso y, si es de la Ley N° 30225, por qué sirve como antecedente. La
 * fecha se ve como dato, no como razón.
 */
import { GitCompareArrows } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CRITERIO_NO_UNIFORME, NOMBRE_RAZON, etiquetaDelCriterio, permiteLoObservado, pertinenciaDe, type Discrepancia } from '@/lib/evaluacion/requerimiento/discrepancias';

const fechaCorta = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' });

export function CriteriosOpuestos({
  discrepancias,
  enObservacion = false,
}: {
  discrepancias: Discrepancia[] | undefined;
  /** Dentro de una observación, avisa si el criterio aplicable no la respalda. */
  enObservacion?: boolean;
}) {
  if (!discrepancias?.length) return null;
  return (
    <div className="space-y-3">
      {discrepancias.map((d) => (
        <section key={d.criterios.map((c) => c.documentId).join()} className="rounded-lg border border-violet-200 bg-violet-50/40 p-3 dark:border-violet-900 dark:bg-violet-950/20">
          <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-violet-900 dark:text-violet-200">
            <GitCompareArrows className="h-3.5 w-3.5 shrink-0" /> Criterios que se contradicen
          </p>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">{d.punto}</p>
          <ul className="mt-2 grid gap-2 lg:grid-cols-2">
            {d.criterios.map((c) => {
              const aplica = c.numero === d.aplicable;
              return (
                <li key={c.documentId} className={cn('rounded-md border bg-background/80 px-3 py-2 text-[12.5px] leading-relaxed', aplica ? 'border-violet-500' : 'border-border')}>
                  <p>
                    <a href={`/biblioteca/documento/${c.documentId}`} target="_blank" rel="noreferrer" className="font-semibold underline-offset-2 hover:underline">
                      {c.numero}
                    </a>
                    {aplica && <span className="ml-1.5 rounded bg-violet-600 px-1.5 py-0.5 text-[10.5px] font-semibold text-white">Se aplica</span>}
                  </p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {[etiquetaDelCriterio(c), c.fecha ? fechaCorta(c.fecha) : ''].filter(Boolean).join(' · ')}
                  </p>
                  <p className="mt-1">{c.sostiene}</p>
                  {c.hechos && (
                    <p className="mt-1">
                      <span className="font-medium">Caso:</span> {c.hechos}
                    </p>
                  )}
                  <p className="mt-1 italic text-foreground/80">
                    {c.fundamento && <span className="not-italic">Fundamento {c.fundamento}: </span>}«{c.cita}»
                  </p>
                  {pertinenciaDe(c) && (
                    <p className="mt-1">
                      <span className="font-medium">Pertinencia como antecedente:</span> {pertinenciaDe(c)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[12.5px] leading-relaxed">
            <span className="font-semibold">{d.aplicable ? `Se aplica ${d.aplicable}, por ${NOMBRE_RAZON[d.razon!]}.` : `${CRITERIO_NO_UNIFORME}.`}</span>{' '}
            {d.explicacion}
          </p>
          {enObservacion && permiteLoObservado(d) && (
            <p role="note" className="mt-2 rounded-md bg-amber-100 px-2.5 py-1.5 text-[12.5px] font-medium text-amber-950 dark:bg-amber-950 dark:text-amber-100">
              El criterio que se aplica permite lo observado. Revisa esta observación antes de usarla.
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
