'use client';

/**
 * «Finalidad de la generación» (César, doc 30, respuesta 18, 22/12/2026):
 * cualquiera puede preparar el documento de cualquier actor, y queda claro
 * si es un proyecto, una simulación de la otra parte o un análisis.
 */
import { cn } from '@/lib/utils';
import { FINALIDADES, ORDEN_FINALIDADES, type Finalidad } from '@/lib/ejecucion/catalogo';

export function ElegirFinalidad({ valor, alCambiar, deshabilitada }: { valor: Finalidad; alCambiar: (f: Finalidad) => void; deshabilitada?: boolean }) {
  return (
    <fieldset disabled={deshabilitada}>
      <legend className="mb-1.5 text-[12.5px] font-semibold">Finalidad de la generación</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {ORDEN_FINALIDADES.map((f) => (
          <label
            key={f}
            className={cn(
              'flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-generar-400',
              valor === f ? 'border-generar-500 bg-generar-50/60 dark:bg-generar-900/25' : 'border-border bg-card hover:border-generar-300',
            )}
          >
            <input type="radio" name="finalidad" value={f} checked={valor === f} onChange={() => alCambiar(f)} className="mt-0.5 accent-generar-500" />
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold leading-snug">{FINALIDADES[f].nombre}</span>
              <span className="mt-0.5 block text-[11.5px] leading-snug text-muted-foreground">{FINALIDADES[f].explica}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
