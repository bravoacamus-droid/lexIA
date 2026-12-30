'use client';

/**
 * «Evaluar este requerimiento»: lleva el documento recién generado a la
 * evaluación de requerimientos sin descargarlo ni volverlo a subir. Abre la
 * misma ventana del módulo, ya llena; el consumo se ve ahí y se cobra ahí.
 */
import { useState } from 'react';
import { ListChecks, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { TdrAuditWizard } from '@/components/app/evaluator/tdr-audit-wizard';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { LoGenerado } from '@/lib/generadores/evaluar-lo-generado';

export function EvaluarLoGenerado({ id, pendientes, guardarPrimero }: { id: string; pendientes: number; guardarPrimero: () => Promise<boolean> }) {
  const [preparando, setPreparando] = useState(false);
  const [listo, setListo] = useState<LoGenerado | null>(null);

  async function preparar() {
    setPreparando(true);
    try {
      // Se evalúa lo guardado: sin esto faltaría lo último que se escribió.
      if (!(await guardarPrimero())) return;
      const res = await fetch(`/api/generadores/requerimientos/${id}/evaluar`, { method: 'POST' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.message ?? 'Vuelve a intentarlo en un momento.');
      setListo(j as LoGenerado);
    } catch (e) {
      toast.error('No se pudo preparar la evaluación', { description: (e as Error).message });
    } finally {
      setPreparando(false);
    }
  }

  return (
    <Card className="p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <ListChecks className="h-4 w-4" />
            Evaluar este requerimiento
          </h2>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-muted-foreground">
            Pasa el documento por la evaluación de requerimientos: cada observación con su norma y la redacción que se propone. No hace falta descargarlo ni volverlo a subir.
          </p>
          {pendientes > 0 && (
            <p className="mt-1.5 text-[13px] font-medium text-amber-800 dark:text-amber-300">
              {pendientes === 1 ? 'Falta 1 dato' : `Faltan ${pendientes} datos`}: conviene completarlos antes, porque lo que falta también se observa.
            </p>
          )}
        </div>
        <Button type="button" variant="outline" onClick={() => void preparar()} disabled={preparando}>
          {preparando ? <Loader2 className="h-4 w-4 animate-spin" /> : <ListChecks className="h-4 w-4" />}
          {preparando ? 'Preparando…' : 'Evaluar requerimiento'}
        </Button>
      </div>

      <Dialog open={!!listo} onOpenChange={(abierto) => !abierto && setListo(null)}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto" data-familia="evaluar">
          <DialogHeader>
            <DialogTitle>Evaluar este requerimiento</DialogTitle>
            <DialogDescription>El documento y sus datos ya están puestos. Revísalos y pulsa «Evaluar».</DialogDescription>
          </DialogHeader>
          {listo && <TdrAuditWizard enDialogo generado={listo} />}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
