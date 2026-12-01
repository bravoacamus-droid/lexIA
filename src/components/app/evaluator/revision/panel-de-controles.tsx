'use client';

/**
 * El estado de los 60 controles del índice maestro (César, doc 18,
 * 01/12/2026), por capítulo.
 *
 * La lista de observaciones solo dice lo que está mal. Aquí se ve también
 * qué cumple, qué no se pudo verificar (y con qué documento se
 * comprobaría) y qué no se evaluó, que nunca se confunde con «Cumple».
 * Los estados son los de César (01/12/2026).
 */
import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  CircleSlash,
  FileQuestion,
  FileX2,
  ListChecks,
  RefreshCcw,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CriteriosOpuestos } from './criterios-opuestos';
import {
  CAPITULOS,
  NOMBRE_ESTADO,
  capituloDelControl,
  controlPorId,
  type Capitulo,
  type EstadoDelControl,
  type ResultadoDelControl,
} from '@/lib/evaluacion/requerimiento/indice-maestro';

const ESTADO: Record<EstadoDelControl, { icono: LucideIcon; pastilla: string }> = {
  con_observacion: { icono: AlertTriangle, pastilla: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300' },
  omitido: { icono: FileX2, pastilla: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' },
  no_verificable: { icono: FileQuestion, pastilla: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  no_evaluado: { icono: RefreshCcw, pastilla: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300' },
  conforme: { icono: CheckCircle2, pastilla: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
  no_previsto: { icono: CircleDashed, pastilla: 'bg-secondary text-muted-foreground' },
  no_corresponde: { icono: CircleSlash, pastilla: 'bg-secondary text-muted-foreground' },
};
/** Primero lo que hay que atender. */
const ORDEN_DE_ESTADOS = Object.keys(ESTADO) as EstadoDelControl[];

export function PanelDeControles({
  controles,
  capitulo,
  observacionesDe,
  control,
  onVerControl,
}: {
  controles: ResultadoDelControl[];
  /** El capítulo elegido arriba; null = todos. */
  capitulo: Capitulo | null;
  /** Cuántas observaciones vigentes tiene cada control. */
  observacionesDe: (id: string) => number;
  /** El control por el que se filtran las observaciones. */
  control: string | null;
  onVerControl: (id: string | null) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [estado, setEstado] = useState<EstadoDelControl | null>(null);

  const delCapitulo = controles.filter((c) => controlPorId(c.id) && (!capitulo || capituloDelControl(c.id) === capitulo));
  const cuenta = (e: EstadoDelControl) => delCapitulo.filter((c) => c.estado === e).length;
  // Al cambiar de capítulo, el estado elegido puede quedarse sin controles.
  const filtro = estado && cuenta(estado) > 0 ? estado : null;
  const visibles = delCapitulo.filter((c) => !filtro || c.estado === filtro);
  const nombreDelCapitulo = CAPITULOS.find((k) => k.n === capitulo)?.corto;

  return (
    <section className="rounded-xl border border-border bg-card" aria-label="Controles del índice maestro">
      <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} aria-controls="lista-de-controles" className="flex items-center gap-2 text-left">
          {abierto ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
          <ListChecks className="h-4 w-4 shrink-0 text-brand-600" />
          <span className="text-[14px] font-semibold">
            {delCapitulo.length} control{delCapitulo.length === 1 ? '' : 'es'} <span className="font-normal text-muted-foreground">· {nombreDelCapitulo ?? 'todo el requerimiento'}</span>
          </span>
        </button>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar controles por estado">
          {ORDEN_DE_ESTADOS.filter((e) => cuenta(e) > 0).map((e) => {
            const { icono: Icono, pastilla } = ESTADO[e];
            return (
              <button
                key={e}
                type="button"
                aria-pressed={filtro === e}
                onClick={() => {
                  setEstado(filtro === e ? null : e);
                  setAbierto(true);
                }}
                className={cn('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-medium', pastilla, filtro === e && 'ring-2 ring-brand-500')}
              >
                <Icono className="h-3.5 w-3.5" /> {NOMBRE_ESTADO[e]} <span className="font-mono tabular-nums">{cuenta(e)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {abierto && (
        <div id="lista-de-controles" className="space-y-5 border-t border-border p-4">
          {CAPITULOS.map((k) => {
            const suyos = visibles.filter((c) => capituloDelControl(c.id) === k.n);
            if (suyos.length === 0) return null;
            return (
              <div key={k.n}>
                {!capitulo && (
                  <h3 className="mb-2 text-[12.5px] font-semibold">
                    Capítulo {k.n}. {k.nombre}
                  </h3>
                )}
                <ul className="grid gap-2 lg:grid-cols-2">
                  {suyos.map((r) => {
                    const { icono: Icono, pastilla } = ESTADO[r.estado];
                    const n = observacionesDe(r.id);
                    return (
                      <li key={r.id} className={cn('rounded-lg border px-3 py-2.5', control === r.id ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-950/30' : 'border-border')}>
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-[13px] font-medium leading-snug">
                            <span className="font-mono text-muted-foreground">{r.id}</span> {controlPorId(r.id)!.nombre}
                          </p>
                          <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium', pastilla)}>
                            <Icono className="h-3 w-3" /> {NOMBRE_ESTADO[r.estado]}
                          </span>
                        </div>
                        {r.motivo && <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{r.motivo}</p>}
                        {r.estado === 'no_verificable' && r.falta && (
                          <p className="mt-1 text-[12px] leading-relaxed">
                            <span className="font-medium">Para verificarlo hace falta:</span> {r.falta}.
                          </p>
                        )}
                        {!!r.discrepancias?.length && (
                          <details className="mt-2">
                            <summary className="cursor-pointer text-[12px] font-medium text-violet-800 dark:text-violet-300">
                              {r.discrepancias.length === 1 ? 'Hay criterios que se contradicen' : `Hay ${r.discrepancias.length} puntos con criterios que se contradicen`}
                            </summary>
                            <div className="mt-2">
                              <CriteriosOpuestos discrepancias={r.discrepancias} />
                            </div>
                          </details>
                        )}
                        {n > 0 && (
                          <button
                            type="button"
                            aria-pressed={control === r.id}
                            onClick={() => onVerControl(control === r.id ? null : r.id)}
                            className="mt-1.5 text-[12px] font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-400"
                          >
                            {control === r.id ? 'Ver todas las observaciones' : n === 1 ? 'Ver su observación' : `Ver sus ${n} observaciones`}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
