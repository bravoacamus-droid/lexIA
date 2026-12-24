'use client';

/**
 * Las validaciones de la prestación (prototipo v5 de César, 15/12/2026): lo
 * que se comprueba antes de aprobar el requerimiento, con su estado. Es
 * control interno: consta en la revisión y no sale en el documento.
 */
import { useId } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { validacionesDe, type Prestacion } from '@/lib/generadores/prestaciones';
import type { Expediente } from '@/lib/generadores/fichas/tipos';
import { cn } from '@/lib/utils';
import { Nota } from './piezas';

const ESTADOS = [
  { valor: null, texto: 'Pendiente', clase: 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200' },
  { valor: 'confirmado', texto: 'Confirmado', clase: 'border-generar-600 bg-generar-50 text-generar-700 dark:bg-generar-900/40 dark:text-generar-400' },
  { valor: 'observado', texto: 'Observado', clase: 'border-red-500 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300' },
] as const;

export function ValidacionesDeLaPrestacion({ prestacion: p, expediente: ex, onCambio }: { prestacion: Prestacion; expediente: Expediente; onCambio: (c: Partial<Expediente>) => void }) {
  const id = useId();
  const poner = (v: string, estado: 'confirmado' | 'observado' | null) => {
    // Solo las de esta prestación: las de otra que se eligió antes no se arrastran.
    const quedan = Object.fromEntries(validacionesDe(p).flatMap((x) => ((e) => (e ? [[x, e]] : []))(x === v ? estado : ex.validaciones?.[x])));
    onCambio({ validaciones: quedan });
  };
  return (
    <section aria-labelledby={`${id}-t`} className="space-y-4">
      <div>
        <h3 id={`${id}-t`} className="text-lg font-bold tracking-tight">
          Validaciones de la prestación
        </h3>
        <p className="mt-0.5 text-[13.5px] text-muted-foreground">{p.nombre}. Lo que quede pendiente lo cierra la DEC: puedes seguir.</p>
      </div>
      <Nota icono={TriangleAlert} tono="ambar">
        <p className="font-semibold">Riesgos por revisar</p>
        <p>{p.cuidado}</p>
      </Nota>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {validacionesDe(p).map((v, i) => {
          const estado = ex.validaciones?.[v] ?? null;
          return (
            <li key={v} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <p id={`${id}-${i}`} className="min-w-0 flex-1 basis-72 text-pretty text-[14px]">
                {v}
              </p>
              <div role="radiogroup" aria-labelledby={`${id}-${i}`} className="flex flex-wrap gap-1.5">
                {ESTADOS.map((e) => (
                  <button
                    key={e.texto}
                    type="button"
                    role="radio"
                    aria-checked={estado === e.valor}
                    onClick={() => poner(v, e.valor)}
                    className={cn(
                      'rounded-full border px-3 py-1 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      estado === e.valor ? e.clase : 'border-border text-muted-foreground hover:border-brand-400',
                    )}
                  >
                    {e.texto}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      <div>
        <Label htmlFor={`${id}-e`}>Evidencia de las validaciones</Label>
        <Textarea
          id={`${id}-e`}
          rows={2}
          value={ex.evidencia ?? ''}
          maxLength={2000}
          onChange={(e) => onCambio({ evidencia: e.target.value })}
          placeholder="Documento, versión, fecha y quién lo confirmó. No sale en el requerimiento."
          className="mt-1.5 text-[14.5px]"
        />
      </div>
    </section>
  );
}
