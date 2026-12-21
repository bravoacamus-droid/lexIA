'use client';

/**
 * Las cuatro pestañas del expediente del prototipo de César (21/12/2026):
 * Datos del caso · Fuentes y adjuntos · Diagnóstico · Borrador. Son
 * libres: se puede saltar entre ellas.
 */
import { ClipboardCheck, FileText, FolderOpen, Pencil, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Paso = 'datos' | 'fuentes' | 'diagnostico' | 'borrador';

export const PASOS: Array<{ clave: Paso; nombre: string; icono: LucideIcon }> = [
  { clave: 'datos', nombre: 'Datos del caso', icono: Pencil },
  { clave: 'fuentes', nombre: 'Fuentes y adjuntos', icono: FolderOpen },
  { clave: 'diagnostico', nombre: 'Diagnóstico', icono: ClipboardCheck },
  { clave: 'borrador', nombre: 'Borrador', icono: FileText },
];

export function BarraDePasos({ paso, alElegir, cuentas }: { paso: Paso; alElegir: (p: Paso) => void; cuentas: Partial<Record<Paso, number>> }) {
  return (
    <nav aria-label="Pasos del expediente" className="grid grid-cols-2 gap-1 rounded-[14px] border border-border bg-card p-1 sm:grid-cols-4">
      {PASOS.map(({ clave, nombre, icono: Icono }, i) => {
        const activo = clave === paso;
        const n = cuentas[clave];
        return (
          <button
            key={clave}
            type="button"
            onClick={() => alElegir(clave)}
            aria-current={activo ? 'step' : undefined}
            className={cn(
              'inline-flex items-center justify-center gap-2 rounded-[10px] px-3 py-2.5 text-[13px] font-medium transition-colors',
              activo ? 'bg-generar-50 text-generar-800 ring-1 ring-generar-100 dark:bg-generar-900/30 dark:text-generar-100 dark:ring-generar-900' : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
            )}
          >
            <Icono className="h-4 w-4" aria-hidden />
            <span>
              <span className="sr-only">Paso {i + 1}: </span>
              {nombre}
            </span>
            {!!n && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300" aria-label={`${n} pendientes`}>
                {n}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
