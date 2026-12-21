/**
 * Piezas de la pantalla del expediente con la forma del prototipo de
 * César (21/12/2026): recuadros blancos con borde fino y radio 14, sin
 * sombra; bloques con su icono, título y bajada; píldoras de estado.
 */
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export function TarjetaDePaso({
  titulo,
  bajada,
  accion,
  etiqueta,
  children,
  pie,
}: {
  titulo: string;
  bajada?: string;
  accion?: React.ReactNode;
  etiqueta?: React.ReactNode;
  children: React.ReactNode;
  pie?: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-[14px] border border-border bg-card p-4 sm:p-5" aria-label={titulo}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[18px] font-bold tracking-tight">{titulo}</h2>
          {bajada && <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">{bajada}</p>}
        </div>
        {etiqueta}
        {accion}
      </header>
      <div className="space-y-4">{children}</div>
      {pie && <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">{pie}</div>}
    </section>
  );
}

export function Bloque({
  icono: Icono,
  titulo,
  bajada,
  etiqueta,
  children,
}: {
  icono?: LucideIcon;
  titulo: string;
  bajada?: string;
  etiqueta?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-[14px] border border-border p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-[15px] font-bold tracking-tight">
            {Icono && <Icono className="h-4 w-4 shrink-0 text-generar-600" />}
            {titulo}
          </h3>
          {bajada && <p className="mt-1 text-[12.5px] leading-snug text-muted-foreground">{bajada}</p>}
        </div>
        {etiqueta && <Pildora tono="azul" className="shrink-0 whitespace-nowrap">{etiqueta}</Pildora>}
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

const TONOS = {
  azul: 'bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300',
  verde: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  ambar: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  rojo: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300',
  gris: 'bg-secondary text-muted-foreground',
} as const;

export function Pildora({ tono, children, className, title }: { tono: keyof typeof TONOS; children: React.ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={cn('inline-block max-w-full truncate rounded-full px-2.5 py-0.5 text-[11px] font-semibold', TONOS[tono], className)}>
      {children}
    </span>
  );
}

export const BOTON_PRIMARIO =
  'inline-flex items-center justify-center gap-2 rounded-[9px] bg-generar-500 px-4 py-2.5 text-[13.5px] font-semibold text-white hover:bg-generar-600 disabled:cursor-not-allowed disabled:opacity-50';
export const BOTON_SECUNDARIO =
  'inline-flex items-center justify-center gap-2 rounded-[9px] border border-border bg-card px-4 py-2.5 text-[13.5px] font-medium hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50';
