'use client';

/**
 * Lo que se puede hacer con una evaluación de la papelera: restaurarla
 * (prototipo de César, 27/11/2026) o borrarla para siempre. Desde la 0096,
 * también con un expediente de ejecución o un pliego de consultas (`de`). Lo segundo no
 * está en el prototipo: antes de la papelera el usuario podía borrar de
 * verdad sus evaluaciones, y no debe perder eso.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

async function pedir(url: string, method: 'POST' | 'DELETE') {
  const r = await fetch(url, { method });
  if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error ?? `HTTP ${r.status}`);
}

/** Lo que cambia entre evaluaciones, expedientes y pliegos: rutas y palabras. */
export interface PapeleraDe {
  restaurar: (id: string) => string;
  borrar: (id: string) => string;
  restaurado: string;
  borrado: string;
  /** Qué se pierde al borrar para siempre. */
  conSu: string;
}

const EVALUACION: PapeleraDe = {
  restaurar: (id) => `/api/evaluations/${id}/restaurar`,
  borrar: (id) => `/api/evaluations/${id}?definitivo=1`,
  restaurado: 'Evaluación restaurada',
  borrado: 'Evaluación borrada definitivamente',
  conSu: 'con su resultado y sus archivos',
};

export function AccionesDePapelera({ id, titulo, de = EVALUACION }: { id: string; titulo: string; de?: PapeleraDe }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState<'restaurar' | 'borrar' | null>(null);

  async function restaurar() {
    setOcupado('restaurar');
    try {
      await pedir(de.restaurar(id), 'POST');
      toast.success(de.restaurado);
      router.refresh();
    } catch (e) {
      toast.error(`No se pudo restaurar: ${(e as Error).message}`);
    } finally {
      setOcupado(null);
    }
  }

  async function borrar() {
    setOcupado('borrar');
    try {
      await pedir(de.borrar(id), 'DELETE');
      toast.success(de.borrado);
      setAbierto(false);
      router.refresh();
    } catch (e) {
      toast.error(`No se pudo borrar: ${(e as Error).message}`);
    } finally {
      setOcupado(null);
    }
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={restaurar} loading={ocupado === 'restaurar'} disabled={ocupado !== null} aria-label={`Restaurar «${titulo}»`}>
        <RotateCcw className="h-4 w-4" /> Restaurar
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Borrar definitivamente «${titulo}»`}
        title="Borrar definitivamente"
        className="text-muted-foreground hover:text-red-600"
        disabled={ocupado !== null}
        onClick={() => setAbierto(true)}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Borrar definitivamente?</DialogTitle>
            <DialogDescription>«{titulo}» se borrará {de.conSu}. No se puede deshacer.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAbierto(false)} disabled={ocupado !== null}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={borrar} loading={ocupado === 'borrar'}>
              <Trash2 className="h-4 w-4" /> Borrar definitivamente
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
