'use client';

import type { ReactNode } from 'react';
import {
  BriefcaseBusiness,
  CheckCircle2,
  Circle,
  ClipboardPen,
  DraftingCompass,
  HardHat,
  Landmark,
  Package,
  PackageCheck,
  Store,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Objeto, Via } from '@/lib/generadores/rutas';

export const ICONO_DE_OBJETO: Record<Objeto, LucideIcon> = {
  bienes: Package,
  servicios: BriefcaseBusiness,
  consultoria: ClipboardPen,
  consultoria_obra: DraftingCompass,
  obras: HardHat,
};

/** Cada objeto con su color, como en el prototipo v5 de César. */
export const TINTA_DE_OBJETO: Record<Objeto, string> = {
  bienes: 'bg-consultar-50 text-consultar-600 dark:bg-consultar-950/50 dark:text-consultar-300',
  servicios: 'bg-generar-50 text-generar-600 dark:bg-generar-900/40 dark:text-generar-400',
  consultoria: 'bg-evaluar-50 text-evaluar-600 dark:bg-evaluar-900/40 dark:text-evaluar-400',
  consultoria_obra: 'bg-consultar-50 text-consultar-600 dark:bg-consultar-900/40 dark:text-consultar-400',
  obras: 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400',
};

/** Cada vía con su color, como en el prototipo: verde, azul y violeta. */
export const ASPECTO_DE_VIA: Record<
  Via,
  { icono: LucideIcon; ficha: string; suave: string; tinta: string; boton: string; panel: string }
> = {
  menor: {
    icono: PackageCheck,
    ficha: 'bg-gradient-to-br from-generar-400 to-generar-600',
    suave: 'bg-generar-50 dark:bg-generar-900/40',
    tinta: 'text-generar-700 dark:text-generar-400',
    boton:
      'border-generar-400/60 bg-generar-50 text-generar-700 group-hover:bg-generar-100 dark:bg-generar-900/30 dark:text-generar-400 dark:group-hover:bg-generar-900/60',
    panel: 'from-generar-50/80 dark:from-generar-900/25',
  },
  seleccion: {
    icono: Landmark,
    ficha: 'bg-gradient-to-br from-consultar-400 to-consultar-700',
    suave: 'bg-consultar-50 dark:bg-consultar-950/50',
    tinta: 'text-consultar-700 dark:text-consultar-300',
    boton:
      'border-consultar-300 bg-consultar-50 text-consultar-700 group-hover:bg-consultar-100 dark:border-consultar-800 dark:bg-consultar-950/40 dark:text-consultar-300 dark:group-hover:bg-consultar-950/80',
    panel: 'from-consultar-50/80 dark:from-consultar-950/40',
  },
  catalogo: {
    icono: Store,
    ficha: 'bg-gradient-to-br from-evaluar-400 to-evaluar-600',
    suave: 'bg-evaluar-50 dark:bg-evaluar-900/40',
    tinta: 'text-evaluar-700 dark:text-evaluar-400',
    boton:
      'border-evaluar-400/50 bg-evaluar-50 text-evaluar-700 group-hover:bg-evaluar-100 dark:bg-evaluar-900/30 dark:text-evaluar-400 dark:group-hover:bg-evaluar-900/60',
    panel: 'from-evaluar-50/80 dark:from-evaluar-900/25',
  },
};

/** Una opción de elegir una sola, con su círculo a la derecha. */
export function Opcion({
  elegida,
  onElegir,
  icono,
  titulo,
  detalle,
  className,
}: {
  elegida: boolean;
  onElegir: () => void;
  icono?: ReactNode;
  titulo: string;
  detalle?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={elegida}
      onClick={onElegir}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        elegida
          ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600 dark:border-brand-500 dark:bg-brand-950/50 dark:ring-brand-500'
          : 'border-border bg-background hover:border-brand-300 dark:hover:border-brand-700',
        className,
      )}
    >
      {icono}
      <span className="min-w-0 flex-1">
        <span className={cn('block text-[14.5px] font-semibold', elegida && 'text-brand-700 dark:text-brand-300')}>{titulo}</span>
        {detalle && <span className="mt-0.5 block text-pretty text-[13px] leading-snug text-muted-foreground">{detalle}</span>}
      </span>
      {elegida ? (
        <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-600 dark:text-brand-400" />
      ) : (
        <Circle className="h-5 w-5 shrink-0 text-muted-foreground/40" />
      )}
    </button>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-7', className)}>{children}</section>;
}

const TONOS = {
  azul: 'bg-brand-50 text-foreground [&>svg]:text-brand-600 dark:bg-brand-950/40 dark:[&>svg]:text-brand-400',
  ambar: 'bg-amber-50 text-amber-950 [&>svg]:text-amber-600 dark:bg-amber-950/30 dark:text-amber-100 dark:[&>svg]:text-amber-400',
  rojo: 'bg-red-50 text-red-950 [&>svg]:text-red-600 dark:bg-red-950/30 dark:text-red-100 dark:[&>svg]:text-red-400',
  verde: 'bg-generar-50 text-foreground [&>svg]:text-generar-600 dark:bg-generar-900/30 dark:[&>svg]:text-generar-400',
};

export function Nota({
  children,
  icono: Icono,
  tono = 'azul',
  className,
}: {
  children: ReactNode;
  icono: LucideIcon;
  tono?: keyof typeof TONOS;
  className?: string;
}) {
  return (
    <div className={cn('flex items-start gap-3 rounded-xl px-4 py-3.5 text-[13.5px] leading-relaxed', TONOS[tono], className)}>
      <Icono className="mt-0.5 h-[18px] w-[18px] shrink-0" strokeWidth={2} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
