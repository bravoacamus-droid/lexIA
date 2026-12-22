'use client';

/** La luz del semáforo de procedencia, para las listas de expedientes. */
import { cn } from '@/lib/utils';
import type { SemaforoProcedencia } from '@/lib/ejecucion/tipos';

const LUZ: Record<SemaforoProcedencia, string> = {
  verde: 'bg-emerald-500',
  amarillo: 'bg-amber-400',
  naranja: 'bg-orange-500',
  rojo: 'bg-red-600',
  negro: 'bg-zinc-900 ring-1 ring-zinc-400 dark:bg-zinc-950 dark:ring-zinc-500',
};

export function Luz({ color, className }: { color: SemaforoProcedencia; className?: string }) {
  return <span aria-hidden className={cn('inline-block h-3 w-3 shrink-0 rounded-full', LUZ[color], className)} />;
}
