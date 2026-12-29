'use client';

/**
 * Las páginas de una lista, abajo a la derecha: 1, 2, 3 (César, reunión del
 * 28/12/2026). La cuenta va aparte (`paginas.ts`) para poder probarla.
 */
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { numerosDePagina, tramo } from '@/lib/listas/paginas';
import { tintes, type Familia } from './piezas';

export function Paginacion({
  pagina,
  total,
  porPagina,
  alCambiar,
  que,
  familia = 'neutra',
}: {
  pagina: number;
  total: number;
  porPagina: number;
  alCambiar: (p: number) => void;
  /** «evaluaciones», «expedientes». */
  que: string;
  familia?: Familia;
}) {
  const { desde, hasta, paginas } = tramo(total, pagina, porPagina);
  const boton = 'inline-flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-[13.5px] font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40';
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
      <p className="text-[13px] text-muted-foreground" aria-live="polite">
        Mostrando {desde} a {hasta} de {total} {que}
      </p>
      {paginas > 1 && (
        <nav aria-label="Páginas" className="flex items-center gap-1.5">
          <button type="button" className={cn(boton, 'border-border bg-card hover:bg-secondary')} onClick={() => alCambiar(pagina - 1)} disabled={pagina <= 1} aria-label="Página anterior">
            <ChevronLeft className="h-4 w-4" />
          </button>
          {numerosDePagina(pagina, paginas).map((n, i) =>
            n === null ? (
              <span key={`hueco-${i}`} className="px-1 text-muted-foreground" aria-hidden>
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                aria-current={n === pagina ? 'page' : undefined}
                aria-label={`Página ${n}`}
                onClick={() => alCambiar(n)}
                className={cn(boton, n === pagina ? cn('border-transparent', tintes(familia).solido) : 'border-border bg-card hover:bg-secondary')}
              >
                {n}
              </button>
            ),
          )}
          <button type="button" className={cn(boton, 'border-border bg-card hover:bg-secondary')} onClick={() => alCambiar(pagina + 1)} disabled={pagina >= paginas} aria-label="Página siguiente">
            <ChevronRight className="h-4 w-4" />
          </button>
        </nav>
      )}
    </div>
  );
}
