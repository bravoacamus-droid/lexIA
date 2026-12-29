import { Check, type LucideIcon } from 'lucide-react';
import { Companero } from '@/components/marca/companero';
import type { PoseDelCompanero } from '@/components/marca/robots';
import { cn } from '@/lib/utils';
import { tintes, type Familia } from './piezas';

/**
 * La cabecera y los pasos de un módulo, iguales en todos.
 *
 * César, reunión del 28/12/2026: «es un mismo software y debería ser
 * homogéneo todo». Requerimientos y Ofertas abrían con una franja azul,
 * Bases y Requerimientos con el título suelto y Ejecución con una nota: se
 * queda la que le gustó, sin franja («más limpio»). **Un módulo nuevo usa
 * esta cabecera y `ListaDeTrabajo`; no dibuja la suya.**
 */
export function CabeceraDeModulo({
  icono: Icono,
  familia,
  etiqueta,
  titulo,
  bajada,
  robot,
  children,
}: {
  icono: LucideIcon;
  familia: Familia;
  /** Dos o tres palabras sobre el título: «Revisión documental». */
  etiqueta: string;
  titulo: string;
  bajada: React.ReactNode;
  robot: PoseDelCompanero;
  /** Los botones; el primero es la acción principal. */
  children?: React.ReactNode;
}) {
  const t = tintes(familia);
  return (
    <header className="flex items-end gap-8">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3">
          <span className={cn('inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', t.fondoSuave)}>
            <Icono className={cn('h-[22px] w-[22px]', t.texto)} strokeWidth={1.9} aria-hidden />
          </span>
          <p className={cn('text-[12px] font-bold uppercase tracking-[0.12em]', t.texto)}>{etiqueta}</p>
        </div>
        <h1 className="mt-4 text-balance text-[1.9rem] font-bold leading-[1.12] tracking-tight sm:text-[2.35rem]">{titulo}</h1>
        <p className="mt-2.5 max-w-[62ch] text-pretty text-[15.5px] leading-relaxed text-muted-foreground">{bajada}</p>
        {children && <div className="mt-5 flex flex-wrap gap-2.5">{children}</div>}
      </div>
      <Companero pose={robot} alto={188} prioridad className="mr-4 hidden shrink-0 md:inline-flex lg:mr-10" />
    </header>
  );
}

export interface PasoDelModulo {
  icono: LucideIcon;
  titulo: string;
  texto: string;
}

/** Cada paso con su color, el mismo orden en todos los módulos. */
const TINTA_DE_PASO = [
  'bg-consultar-50 text-consultar-600 dark:bg-consultar-900/40 dark:text-consultar-400',
  'bg-evaluar-50 text-evaluar-600 dark:bg-evaluar-900/40 dark:text-evaluar-400',
  'bg-generar-50 text-generar-600 dark:bg-generar-900/40 dark:text-generar-400',
];

/** Cómo se usa el módulo, en tres tarjetas separadas («entre cuadritos», César). */
export function PasosDelModulo({ pasos }: { pasos: PasoDelModulo[] }) {
  return (
    <ol className="relative grid gap-4 sm:grid-cols-3" aria-label="Cómo funciona">
      {pasos.map((p, i) => (
        <li key={p.titulo} className="flex items-start gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-ficha">
          <span className={cn('inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', TINTA_DE_PASO[i % 3])}>
            <p.icono className="h-5 w-5" strokeWidth={1.9} aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-[14.5px] font-semibold leading-snug">
              {i + 1}. {p.titulo}
            </p>
            <p className="mt-1 text-pretty text-[13px] leading-relaxed text-muted-foreground">{p.texto}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Una línea de cierre discreta, con lo que conviene tener presente. */
export function NotaDelModulo({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-[13px] leading-relaxed text-muted-foreground">
      <Check className="mt-0.5 h-4 w-4 shrink-0 text-generar-600 dark:text-generar-400" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
