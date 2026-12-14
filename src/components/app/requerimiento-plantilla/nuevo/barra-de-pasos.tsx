'use client';

/**
 * Los cinco pasos del prototipo de César (14/12/2026): clasificación,
 * necesidad, verificación, borrador y revisión. La misma barra está en el
 * asistente y en el editor, para que se lea como un solo recorrido.
 */
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export const PASOS = ['Clasificación', 'Necesidad', 'Verificación', 'Borrador', 'Revisión'] as const;

export function BarraDePasos({
  actual,
  alcanzable,
  hecho,
  onIr,
}: {
  actual: number;
  /** A qué pasos se puede saltar ya. */
  alcanzable: (paso: number) => boolean;
  hecho: (paso: number) => boolean;
  onIr: (paso: number) => void;
}) {
  return (
    <nav aria-label="Pasos del requerimiento">
      <ol className="flex items-center gap-1 sm:gap-2">
        {PASOS.map((nombre, i) => {
          const esActual = i === actual;
          const listo = hecho(i) && !esActual;
          return (
            <li key={nombre} className={cn('flex items-center gap-1 sm:gap-2', i < PASOS.length - 1 && 'flex-auto')}>
              <button
                type="button"
                onClick={() => onIr(i)}
                disabled={!alcanzable(i)}
                aria-current={esActual ? 'step' : undefined}
                aria-label={`Paso ${i + 1}: ${nombre}${listo ? ' (hecho)' : ''}`}
                className={cn(
                  'flex shrink-0 items-center gap-2 rounded-full py-1 pr-1 text-[13.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:pr-2',
                  esActual
                    ? 'text-brand-700 dark:text-brand-300'
                    : listo
                      ? 'text-generar-700 hover:text-generar-600 dark:text-generar-400'
                      : 'text-muted-foreground enabled:hover:text-foreground',
                  'disabled:cursor-not-allowed disabled:opacity-60',
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[13px] font-bold tabular-nums',
                    esActual
                      ? 'border-brand-600 bg-brand-600 text-white ring-4 ring-brand-500/15 dark:border-brand-500 dark:bg-brand-500'
                      : listo
                        ? 'border-generar-400/50 bg-generar-50 dark:bg-generar-900/40'
                        : 'border-border bg-card',
                  )}
                >
                  {listo ? <Check className="h-4 w-4" strokeWidth={2.6} /> : i + 1}
                </span>
                {/* En el teléfono solo cabe el nombre del paso en que se está. */}
                <span className={cn(!esActual && 'hidden lg:inline')}>{nombre}</span>
              </button>
              {i < PASOS.length - 1 && (
                <span aria-hidden className={cn('h-px min-w-1.5 flex-1', listo ? 'bg-generar-400/50' : 'bg-border')} />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
