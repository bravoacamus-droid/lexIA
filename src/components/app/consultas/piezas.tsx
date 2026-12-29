'use client';

/**
 * Las piezas del módulo con la forma del prototipo de César
 * (alexia-consultas-observaciones, 21/12/2026): tarjetas blancas de borde
 * suave, etiquetas en píldora, notas de color y ventanas con cabecera.
 */
import type { LucideIcon } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const TONOS = {
  azul: 'bg-consultar-50 text-consultar-700 dark:bg-consultar-950/60 dark:text-consultar-300',
  verde: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  ambar: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  gris: 'bg-secondary text-muted-foreground',
} as const;
export type Tono = keyof typeof TONOS;

export function Etiqueta({ tono, children, className }: { tono: Tono; children: React.ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-semibold', TONOS[tono], className)}>{children}</span>;
}

const NOTAS = {
  azul: 'border-brand-100 bg-brand-50/70 text-brand-900 dark:border-brand-900 dark:bg-brand-950/40 dark:text-brand-100',
  verde: 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100',
  ambar: 'border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100',
} as const;

export function Nota({ tono = 'azul', children, className }: { tono?: keyof typeof NOTAS; children: React.ReactNode; className?: string }) {
  return <div className={cn('rounded-xl border px-4 py-3 text-[13.5px] leading-relaxed', NOTAS[tono], className)}>{children}</div>;
}

export function Tarjeta({ titulo, bajada, accion, children, className, id }: { titulo: string; bajada?: string; accion?: React.ReactNode; children?: React.ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn('scroll-mt-20 rounded-2xl border border-border bg-card p-5', className)}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="text-[17px] font-bold tracking-tight">{titulo}</h2>
          {bajada && <p className="mt-0.5 text-[13.5px] text-muted-foreground">{bajada}</p>}
        </div>
        {accion && <div className="flex flex-wrap gap-2">{accion}</div>}
      </header>
      {children}
    </section>
  );
}

/** El recuadro gris de dentro de una tarjeta. */
export function Recuadro({ icono: Icono, titulo, etiqueta, children, className }: { icono: LucideIcon; titulo: string; etiqueta?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-xl border border-border bg-secondary/30 p-4', className)}>
      <h3 className="flex flex-wrap items-center gap-2 text-[14.5px] font-bold">
        <Icono className="h-4 w-4 text-brand-600 dark:text-brand-400" strokeWidth={1.9} aria-hidden />
        {titulo}
        {etiqueta}
      </h3>
      <div className="mt-1.5 space-y-3 text-[13.5px] leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}

/** Ventana ancha: el cuerpo se desplaza y las acciones quedan a la vista. */
export function Ventana({ abierta, alCerrar, titulo, bajada, acciones, children, ancho = 'sm:max-w-3xl' }: { abierta: boolean; alCerrar: () => void; titulo: string; bajada?: string; acciones?: React.ReactNode; children: React.ReactNode; ancho?: string }) {
  return (
    <Dialog open={abierta} onOpenChange={(v) => !v && alCerrar()}>
      <DialogContent className={cn('flex max-h-[92dvh] flex-col gap-0 p-0', ancho)} {...(bajada ? {} : { 'aria-describedby': undefined })}>
        <div className="border-b border-border px-6 py-4 pr-12">
          <DialogTitle className="text-[17px] font-bold">{titulo}</DialogTitle>
          {bajada && <DialogDescription className="mt-1.5 text-[13.5px]">{bajada}</DialogDescription>}
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">{children}</div>
        {acciones && <div className="flex flex-wrap justify-end gap-2 border-t border-border px-6 py-4">{acciones}</div>}
      </DialogContent>
    </Dialog>
  );
}

/** Elegir un archivo con un botón de verdad y no con el control del navegador. */
export function BotonDeArchivo({ accept, ocupado, alElegir, children, icono: Icono, variant = 'outline', className }: { accept: string; ocupado?: boolean; alElegir: (f: File) => void; children: React.ReactNode; icono: LucideIcon; variant?: 'outline' | 'subtle' | 'primario'; className?: string }) {
  return (
    <label
      className={cn(
        'inline-flex h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background',
        variant === 'outline' && 'border border-border bg-background hover:bg-secondary',
        variant === 'subtle' && 'border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100 dark:border-brand-900 dark:bg-brand-950/50 dark:text-brand-200 dark:hover:bg-brand-950',
        variant === 'primario' && 'bg-brand-600 text-white shadow-sm hover:bg-brand-700',
        ocupado && 'pointer-events-none opacity-60',
        className,
      )}
    >
      <Icono className={cn('h-4 w-4', ocupado && 'animate-pulse')} aria-hidden />
      {children}
      <input
        type="file"
        accept={accept}
        disabled={ocupado}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          // Se vacía para poder elegir otra vez el mismo archivo ya corregido.
          e.target.value = '';
          if (f) alElegir(f);
        }}
      />
    </label>
  );
}

export const ARCHIVOS_DE_CONSULTAS = '.xls,.xlsx,.csv,.docx';
export const DOCUMENTOS = '.pdf,.docx';
/** Los que pasan por el servidor de la aplicación tienen ese tope en Vercel. */
export const MAXIMO_EN_FORMULARIO = 4 * 1024 * 1024;

/** Lee la respuesta o lanza con lo que dijo el servidor. */
export async function pedir<T>(url: string, init: RequestInit, porOmision: string): Promise<T> {
  const res = await fetch(url, init);
  const j = await res.json().catch(() => null);
  if (!res.ok) throw new Error(typeof j?.detail === 'string' ? j.detail : porOmision);
  return j as T;
}

export const enJson = (method: string, cuerpo: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
