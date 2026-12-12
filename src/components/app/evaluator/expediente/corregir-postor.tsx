'use client';

/**
 * El nombre del postor y los integrantes se leen de la oferta; aquí se
 * corrigen. Van al acta y a las cartas, y con ellos se consulta al OECE.
 */
import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { ResultadoPostor } from '@/lib/evaluacion/etapas';
import { Campo } from './datos-del-expediente';
import { useExpediente } from './piezas';

type Fila = { nombre: string; participacion?: string };

export function CorregirPostor({ postor, cerrar }: { postor: ResultadoPostor | null; cerrar: () => void }) {
  const { registrar, enviando } = useExpediente();
  const [nombre, setNombre] = useState('');
  const [filas, setFilas] = useState<Fila[]>([]);
  useEffect(() => {
    if (!postor) return;
    setNombre(postor.postor);
    setFilas(postor.consorcio?.map((c) => ({ ...c })) ?? []);
  }, [postor]);
  const poner = (i: number, x: Partial<Fila>) => setFilas((fs) => fs.map((f, k) => (k === i ? { ...f, ...x } : f)));
  const escritas = filas.filter((f) => f.nombre.trim());
  const listo = nombre.trim().length >= 2 && escritas.length !== 1;

  return (
    <Dialog open={!!postor} onOpenChange={(v) => !v && cerrar()}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Corregir el postor</DialogTitle>
          <DialogDescription>Estos datos se leyeron de la oferta. Si los cambias, vuelve a consultarlo en el OECE; el sustento de cada requisito queda como se escribió.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!postor || !listo) return;
            const consorcio = escritas.map((f) => ({ nombre: f.nombre.trim(), ...(f.participacion?.trim() ? { participacion: f.participacion.trim() } : {}) }));
            if (await registrar({ accion: 'identificacion', postor: postor.postor, nombre: nombre.trim(), consorcio }, 'Postor corregido')) cerrar();
          }}
        >
          <Campo etiqueta="Nombre o razón social" htmlFor="postor-nombre">
            <Input id="postor-nombre" autoComplete="off" className="h-11" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={300} />
          </Campo>
          <fieldset className="space-y-2">
            <legend className="text-[13.5px] font-medium">Integrantes del consorcio</legend>
            {!filas.length && <p className="pt-1 text-[13.5px] text-muted-foreground">Se presentó solo, sin consorcio.</p>}
            {filas.map((f, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input aria-label={`Integrante ${i + 1}`} autoComplete="off" value={f.nombre} onChange={(e) => poner(i, { nombre: e.target.value })} placeholder="Razón social" maxLength={300} />
                <Input aria-label={`Participación del integrante ${i + 1}`} autoComplete="off" className="w-24 shrink-0" value={f.participacion ?? ''} onChange={(e) => poner(i, { participacion: e.target.value })} placeholder="50 %" maxLength={20} />
                <Button type="button" variant="ghost" size="icon" aria-label={`Quitar al integrante ${i + 1}`} onClick={() => setFilas((fs) => fs.filter((_, k) => k !== i))}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {filas.length < 10 && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setFilas((fs) => (fs.length ? [...fs, { nombre: '' }] : [{ nombre: '' }, { nombre: '' }]))}>
                <Plus className="h-4 w-4" /> Agregar integrante
              </Button>
            )}
            {escritas.length === 1 && <p className="text-[13px] text-red-700 dark:text-red-400">Un consorcio tiene al menos dos integrantes.</p>}
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={cerrar} disabled={enviando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!listo} loading={enviando}>
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
