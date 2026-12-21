'use client';

/**
 * El botón de la papelera en una fila de la lista, con la confirmación del
 * prototipo de César (21/12/2026): «Se ocultará… Podrás restaurarlo desde
 * la papelera, incluidos sus documentos».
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
  incluidos,
  alMover,
  className,
  children,
}: {
  /** La ruta DELETE que lo mueve a la papelera. */
  url: string;
  titulo: string;
  /** «sus documentos», «sus consultas y observaciones». */
  incluidos: string;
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
            <DialogTitle>¿Mover a la papelera?</DialogTitle>
            <DialogDescription>
              «{titulo}» se ocultará de tu lista. Podrás restaurarlo desde la papelera, incluidos {incluidos}, durante {DIAS_EN_PAPELERA} días; después se borra solo.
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
