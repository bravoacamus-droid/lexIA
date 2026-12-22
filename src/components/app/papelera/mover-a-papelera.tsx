'use client';

/**
 * El botón de la papelera en una fila de la lista, con la confirmación que
 * César pidió igual para todos los módulos (doc 30, respuesta 20,
 * 22/12/2026): «¿Eliminar expediente? El expediente y todos sus documentos
 * asociados se trasladarán a la papelera…».
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DIAS_EN_PAPELERA } from '@/lib/evaluacion/plazo-papelera';

export function MoverAPapelera({
  url,
  titulo,
  que,
  asociados,
  alMover,
  className,
  children,
}: {
  /** La ruta DELETE que lo mueve a la papelera. */
  url: string;
  titulo: string;
  /** «expediente», «pliego». */
  que: string;
  /** «todos sus documentos asociados». */
  asociados: string;
  /** Si no se da, se refresca la página. */
  alMover?: () => void;
  className?: string;
  /** El contenido del botón; por omisión, solo el icono. */
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  async function mover() {
    setOcupado(true);
    try {
      const r = await fetch(url, { method: 'DELETE' });
      if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error ?? `HTTP ${r.status}`);
      toast.success('Movido a la papelera');
      setAbierto(false);
      if (alMover) alMover();
      else router.refresh();
    } catch (e) {
      toast.error(`No se pudo mover a la papelera: ${(e as Error).message}`);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        size={children ? 'sm' : 'icon-sm'}
        aria-label={`Mover «${titulo}» a la papelera`}
        title="Mover a la papelera"
        className={className ?? 'relative z-10 text-muted-foreground hover:text-red-600'}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setAbierto(true);
        }}
      >
        <Trash2 className="h-4 w-4" />
        {children}
      </Button>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Eliminar {que}?</DialogTitle>
            <DialogDescription>
              El {que} «{titulo}» y {asociados} se trasladarán a la papelera. Podrás recuperarlos durante los próximos {DIAS_EN_PAPELERA} días.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAbierto(false)} disabled={ocupado}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={mover} loading={ocupado}>
              <Trash2 className="h-4 w-4" /> Mover a la papelera
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
