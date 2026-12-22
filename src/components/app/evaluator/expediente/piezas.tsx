'use client';

/**
 * Lo que comparten las pestañas del expediente de ofertas (prototipo de
 * César «alexia-evaluacion-ofertas», 12/12/2026): registrar una actuación,
 * cambiar de pestaña y las marcas de resultado con sus palabras.
 */
import { createContext, useContext } from 'react';
import { AlertTriangle, CheckCircle2, MinusCircle, UserCheck, XCircle } from 'lucide-react';
import type { Actuacion } from '@/lib/evaluacion/actuaciones';
import { ETIQUETA_RESULTADO, type Etapa, type FichaRequisito, type Resultado, type ResultadoEtapa, type ResultadoPostor } from '@/lib/evaluacion/etapas';
import type { Pestana } from '@/lib/evaluacion/expediente';
import { cn } from '@/lib/utils';

interface Contexto {
  id: string;
  /** El expediente de ejemplo: datos ficticios; responde a lo que se registra, pero no se guarda. */
  ejemplo: boolean;
  /** En el ejemplo, da por leídas las subsanaciones presentadas. */
  reevaluar: () => Promise<boolean>;
  /** Guarda la actuación y recarga el expediente. Devuelve si se pudo. */
  registrar: (a: Actuacion, aviso: string) => Promise<boolean>;
  enviando: boolean;
  ir: (pestana: Pestana, postor?: string) => void;
}
export const ContextoDelExpediente = createContext<Contexto | null>(null);
export function useExpediente(): Contexto {
  const c = useContext(ContextoDelExpediente);
  if (!c) throw new Error('Falta el contexto del expediente');
  return c;
}

const TONO: Record<Resultado | 'omitida', { icono: typeof CheckCircle2; pastilla: string }> = {
  cumple: { icono: CheckCircle2, pastilla: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' },
  subsanable: { icono: AlertTriangle, pastilla: 'bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200' },
  no_cumple: { icono: XCircle, pastilla: 'bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-300' },
  revision_humana: { icono: UserCheck, pastilla: 'bg-evaluar-50 text-evaluar-700 dark:bg-evaluar-900/40 dark:text-evaluar-400' },
  omitida: { icono: MinusCircle, pastilla: 'bg-secondary text-muted-foreground' },
};

export function Pastilla({ tono, children, className }: { tono: keyof typeof TONO; children: React.ReactNode; className?: string }) {
  const { icono: Icono, pastilla } = TONO[tono];
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold', pastilla, className)}>
      <Icono className="h-3.5 w-3.5 shrink-0" aria-hidden />
      {children}
    </span>
  );
}

/** Cómo terminó un postor en una etapa. */
export function ResultadoDeEtapa({ etapa, className }: { etapa?: ResultadoEtapa; className?: string }) {
  if (!etapa || etapa.omitida) return <Pastilla tono="omitida" className={className}>No evaluada</Pastilla>;
  return <Pastilla tono={etapa.resultado} className={className}>{etapa.resultado === 'revision_humana' ? 'Por decidir' : ETIQUETA_RESULTADO[etapa.etapa][etapa.resultado]}</Pastilla>;
}

/** La marca de un requisito, con las palabras del prototipo de César. */
export function ResultadoDeFicha({ ficha, etapa }: { ficha: FichaRequisito; etapa: Etapa }) {
  if (ficha.resultado === 'revision_humana') return <Pastilla tono="revision_humana">Por decidir</Pastilla>;
  if (ficha.resultado === 'subsanable') return <Pastilla tono="subsanable">No cumple · Subsanable</Pastilla>;
  if (etapa === 'evaluacion') {
    const p = ficha.puntaje ?? 0;
    if (p <= 0) return <Pastilla tono="no_cumple">No acredita</Pastilla>;
    return typeof ficha.puntajeMaximo === 'number' && p < ficha.puntajeMaximo ? <Pastilla tono="subsanable">Acredita en parte</Pastilla> : <Pastilla tono="cumple">Acredita</Pastilla>;
  }
  if (ficha.resultado === 'no_cumple') return <Pastilla tono="no_cumple">No cumple · Insubsanable</Pastilla>;
  return <Pastilla tono="cumple">{etapa === 'calificacion' ? 'Acredita' : 'Cumple'}</Pastilla>;
}

/** Los integrantes de un consorcio y su participación. */
export function Integrantes({ postor, className }: { postor: ResultadoPostor; className?: string }) {
  if (!postor.consorcio?.length) return null;
  return <p className={cn('text-xs font-normal text-muted-foreground', className)}>{postor.consorcio.map((c) => `${c.nombre}${c.participacion ? ` (${c.participacion})` : ''}`).join(' · ')}</p>;
}

/** Una sección con su título, sobre tarjeta. */
export function Seccion({ titulo, bajada, accion, children, className, id }: { titulo: string; bajada?: React.ReactNode; accion?: React.ReactNode; children?: React.ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn('rounded-2xl border border-border bg-card shadow-soft', className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-5">
        <div className="min-w-0">
          <h2 className="text-balance text-[17px] font-semibold tracking-tight">{titulo}</h2>
          {bajada && <p className="mt-1 text-pretty text-[13.5px] leading-relaxed text-muted-foreground">{bajada}</p>}
        </div>
        {accion}
      </header>
      {children && <div className="px-5 pb-5">{children}</div>}
    </section>
  );
}

/** Dos o más opciones, una sola activa. */
export function Opciones<T extends string>({ etiqueta, valor, opciones, alElegir, disabled, enColumnas }: { etiqueta: string; valor?: T | null; opciones: Array<[T, string]>; alElegir: (v: T) => void; disabled?: boolean; /** Botones del mismo ancho, en una fila. */ enColumnas?: boolean }) {
  return (
    <div role="group" aria-label={etiqueta} className={enColumnas ? 'grid gap-2 sm:auto-cols-fr sm:grid-flow-col' : 'flex flex-wrap gap-2'}>
      {opciones.map(([v, t]) => (
        <button
          key={v}
          type="button"
          disabled={disabled}
          aria-pressed={valor === v}
          onClick={() => alElegir(v)}
          className={cn(
            enColumnas ? 'text-center' : 'text-left',
            'rounded-lg border px-3.5 py-2 text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60',
            valor === v ? 'border-evaluar-500 bg-evaluar-50 text-evaluar-700 dark:bg-evaluar-900/40 dark:text-evaluar-400' : 'border-border bg-card hover:border-evaluar-400',
          )}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

export const puntos = (n?: number | null) => (typeof n === 'number' ? n.toLocaleString('es-PE', { maximumFractionDigits: 2 }) : '—');
