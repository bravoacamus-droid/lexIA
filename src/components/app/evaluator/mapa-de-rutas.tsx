'use client';

/**
 * «Rutas de evaluación» (prototipo de César, 12/12/2026): la familia del
 * procedimiento, la ruta y su secuencia. Añade quién evalúa, qué hace
 * A-LexIA en esa ruta y empezar una evaluación con ella ya elegida.
 */
import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FileCheck2, Handshake, ListChecks, Shapes, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ALCANCE, FAMILIAS, type FamiliaDeRutas } from '@/lib/evaluacion/rutas-de-evaluacion';
import { cn } from '@/lib/utils';

const ICONO: Record<FamiliaDeRutas['id'], LucideIcon> = { 'sin-precalificacion': FileCheck2, 'con-precalificacion': ListChecks, diferenciadas: Shapes, 'no-competitiva': Handshake };

export function MapaDeRutas() {
  const [familiaId, setFamiliaId] = useState<FamiliaDeRutas['id']>('sin-precalificacion');
  const [rutaId, setRutaId] = useState('licitacion');
  const familia = FAMILIAS.find((f) => f.id === familiaId)!;
  const ruta = familia.rutas.find((r) => r.id === rutaId) ?? familia.rutas[0];

  return (
    <div className="space-y-5">
      <div role="group" aria-label="Familia de procedimientos" className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {FAMILIAS.map((f) => {
          const Icono = ICONO[f.id];
          const activa = f.id === familiaId;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={activa}
              onClick={() => {
                setFamiliaId(f.id);
                setRutaId(f.rutas[0].id);
              }}
              className={cn(
                'flex items-start gap-3 rounded-xl border px-4 py-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                activa ? 'border-noche-800 bg-noche-800 text-white dark:border-evaluar-500 dark:bg-evaluar-900' : 'border-border bg-card hover:border-evaluar-400',
              )}
            >
              <Icono className={cn('mt-0.5 h-5 w-5 shrink-0', activa ? 'text-white' : 'text-evaluar-600 dark:text-evaluar-400')} aria-hidden />
              <span>
                <span className="block text-[14.5px] font-semibold leading-snug">{f.nombre}</span>
                <span className={cn('mt-0.5 block text-[13px]', activa ? 'text-white/75' : 'text-muted-foreground')}>{f.resumen}</span>
              </span>
            </button>
          );
        })}
      </div>

      <section className="rounded-2xl border border-border bg-card shadow-soft">
        <div className="px-5 pt-6 sm:px-7">
          <p className="max-w-[80ch] text-pretty text-[14.5px] leading-relaxed text-muted-foreground">{familia.descripcion}</p>
          {familia.rutas.length > 1 && (
            <div role="group" aria-label="Ruta" className="mt-4 flex flex-wrap gap-2">
              {familia.rutas.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={r.id === ruta.id}
                  onClick={() => setRutaId(r.id)}
                  className={cn(
                    'rounded-lg border px-3.5 py-2 text-left text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    r.id === ruta.id ? 'border-evaluar-500 bg-evaluar-50 text-evaluar-700 dark:bg-evaluar-900/40 dark:text-evaluar-400' : 'border-border hover:border-evaluar-400',
                  )}
                >
                  {r.nombre}
                </button>
              ))}
            </div>
          )}
        </div>

        <div aria-live="polite" className="mt-6 border-t border-border px-5 py-6 sm:px-7">
          <h2 className="text-balance text-xl font-semibold tracking-tight">{ruta.nombre}</h2>
          <p className="mt-1 text-[13.5px] text-muted-foreground">{ruta.articulos}</p>

          <ol className="mt-5 grid gap-x-3 gap-y-4 sm:grid-cols-2 lg:grid-cols-6">
            {ruta.pasos.map((p, i) => (
              <li key={p} className="border-t-[3px] border-evaluar-400 pt-3">
                <span className="text-[13px] font-bold tabular-nums text-evaluar-600 dark:text-evaluar-400">{i + 1}</span>
                <span className="mt-0.5 block text-pretty text-[14px] font-medium leading-snug">{p}</span>
              </li>
            ))}
          </ol>

          <dl className="mt-7 grid gap-5 text-[14px] leading-relaxed lg:grid-cols-3">
            <div>
              <dt className="font-semibold">Quién evalúa</dt>
              <dd className="mt-1 text-pretty text-muted-foreground">{ruta.quien}.</dd>
            </div>
            <div>
              <dt className="font-semibold">Ten en cuenta</dt>
              <dd className="mt-1 text-pretty text-muted-foreground">{ruta.nota}</dd>
            </div>
            <div>
              <dt className="font-semibold">Qué hace A-LexIA</dt>
              <dd className="mt-1 text-pretty text-muted-foreground">{ALCANCE[ruta.alcance]}</dd>
            </div>
          </dl>

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <Button asChild size="lg">
              <Link href={`/evaluador/nuevo?ruta=${ruta.id}`}>
                Evaluar con esta ruta <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <p className="max-w-[60ch] text-pretty text-[13px] leading-relaxed text-muted-foreground">Confirma la ruta con la convocatoria y las Bases: ellas fijan los requisitos, los factores y el método económico.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
