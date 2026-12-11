'use client';

/** La papelera de la evaluación de ofertas: plegada bajo la lista, solo si tiene algo. */
import { useState } from 'react';
import { ChevronDown, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AccionesDePapelera } from './acciones-de-papelera';
import { quedaEnPapelera } from '@/lib/evaluacion/plazo-papelera';

export function PapeleraDeOfertas({ filas }: { filas: Array<{ id: string; title: string; ofertas: number; eliminada_en: string }> }) {
  const [abierta, setAbierta] = useState(false);
  if (filas.length === 0) return null;
  return (
    <section className="space-y-3">
      <Button variant="ghost" size="sm" aria-expanded={abierta} onClick={() => setAbierta((v) => !v)} className="text-muted-foreground">
        <Trash2 className="h-4 w-4" /> Papelera ({filas.length})
        <ChevronDown className={cn('h-4 w-4 transition-transform', abierta && 'rotate-180')} />
      </Button>
      {abierta && (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {filas.map((f) => (
            <li key={f.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold">{f.title}</p>
                <p className="text-xs text-muted-foreground">
                  {f.ofertas} {f.ofertas === 1 ? 'oferta' : 'ofertas'} · Eliminada: {new Date(f.eliminada_en).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })} · {quedaEnPapelera(f.eliminada_en)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <AccionesDePapelera id={f.id} titulo={f.title} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
