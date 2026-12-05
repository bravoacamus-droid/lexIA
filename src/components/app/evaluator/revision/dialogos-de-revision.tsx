'use client';

/**
 * Dos ventanas del prototipo de César para la revisión del requerimiento
 * (alexia-evaluacion-requerimientos, 27/11/2026):
 *   · «Cómo se prioriza»: los cuatro niveles y su regla, en sus palabras.
 *   · «Versiones de la propuesta»: lo que se editó y la opción de volver a
 *     una versión anterior. Restaurar guarda una edición nueva; nada se
 *     borra del historial.
 */
import { useState } from 'react';
import { toast } from 'sonner';
import { History, Loader2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { EdicionDeHallazgo, VersionDeEdicion } from '@/lib/evaluacion/requerimiento/observaciones';
import { SEVERIDAD, SEVERIDADES } from './bloques';

export function DialogoPrioridades({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Prioridades de revisión</DialogTitle>
          <DialogDescription>
            Cuatro niveles propios de A-LexIA. Se asignan según la consecuencia y la evidencia, no por palabras aisladas ni como una categoría legal
            automática.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2.5">
          {SEVERIDADES.map((s) => (
            <li key={s} className="flex items-start gap-3 rounded-lg border border-border p-3">
              <span className={cn('mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold', SEVERIDAD[s].pastilla)}>{SEVERIDAD[s].nombre}</span>
              <p className="text-[13px] leading-relaxed text-foreground/90">{SEVERIDAD[s].definicion}</p>
            </li>
          ))}
        </ul>
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          La prioridad orienta el orden de revisión. No determina por sí sola un incumplimiento ni una nulidad.
        </p>
      </DialogContent>
    </Dialog>
  );
}

export function DialogoVersiones({
  abierto,
  evaluacionId,
  hallazgoId,
  titulo,
  edicion,
  onCerrar,
  onRestaurada,
}: {
  abierto: boolean;
  evaluacionId: string;
  hallazgoId: string;
  titulo: string;
  edicion?: EdicionDeHallazgo;
  onCerrar: () => void;
  onRestaurada: (e: EdicionDeHallazgo) => void;
}) {
  const [restaurando, setRestaurando] = useState<number | null>(null);
  const anteriores = edicion?.historial ?? [];

  async function restaurar(v: VersionDeEdicion) {
    setRestaurando(v.version);
    try {
      const res = await fetch(`/api/evaluations/${evaluacionId}/hallazgos/${hallazgoId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campos: v.campos }),
      });
      const j = (await res.json().catch(() => ({}))) as { edicion?: EdicionDeHallazgo; message?: string };
      if (!res.ok || !j.edicion) throw new Error(j.message || 'No se pudo restaurar la versión.');
      onRestaurada(j.edicion);
      toast.success('Versión restaurada como una nueva edición');
      onCerrar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRestaurando(null);
    }
  }

  const fecha = (iso: string) => new Date(iso).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-4 w-4" /> Versiones de la propuesta
          </DialogTitle>
          <DialogDescription>{titulo}</DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
          {edicion && (
            <div className="rounded-lg border border-brand-300 bg-brand-50/50 p-3 dark:border-brand-800 dark:bg-brand-950/20">
              <p className="text-[12px] font-semibold">
                Versión {edicion.version} · actual · {fecha(edicion.editadoEn)}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-foreground/90">{edicion.campos.recomendacion ?? 'Sin cambios en la propuesta.'}</p>
            </div>
          )}
          {anteriores.map((v) => (
            <div key={`${v.version}-${v.en}`} className="rounded-lg border border-border p-3">
              <p className="text-[12px] font-semibold">
                {v.version === 0 ? 'Propuesta inicial de A-LexIA' : `Versión ${v.version}`} · {fecha(v.en)}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-foreground/85">{v.campos.recomendacion ?? 'Sin cambios en la propuesta.'}</p>
              <Button size="sm" variant="outline" className="mt-2" disabled={restaurando !== null} onClick={() => restaurar(v)}>
                {restaurando === v.version ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                Restaurar esta versión
              </Button>
            </div>
          ))}
          {anteriores.length === 0 && (
            <p className="text-[13px] text-muted-foreground">Todavía no hay versiones anteriores. Cada vez que guardas una edición, la anterior queda aquí.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
