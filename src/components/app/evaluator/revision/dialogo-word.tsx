'use client';

/**
 * Descargar en Word solo las observaciones seleccionadas, con la carátula
 * del prototipo de César (entidad, dirigido a, elaborado por, referencia,
 * fecha). Sin encabezado: «cada encabezado ya lo personaliza cada
 * entidad» (César, 27/11/2026).
 */
import { useState } from 'react';
import { toast } from 'sonner';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { CaratulaDelWord } from '@/lib/evaluacion/requerimiento/observaciones';
import { BLOQUES, type IdDeBloque } from './bloques';

/** Pide el .docx y lo guarda con el nombre que le puso el servidor. */
export async function descargarWord(ruta: string, cuerpo: unknown, siNoTrae: string): Promise<void> {
  const res = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
    throw new Error(j.message || j.error || 'No se pudo generar el Word');
  }
  const blob = await res.blob();
  const nombre = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(res.headers.get('content-disposition') ?? '')?.[1];
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre ? decodeURIComponent(nombre) : siNoTrae;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** «3 observaciones y 1 consulta». */
export function cuantas(observaciones: number, consultas: number): string {
  return [
    observaciones || !consultas ? `${observaciones} ${observaciones === 1 ? 'observación' : 'observaciones'}` : '',
    consultas ? `${consultas} ${consultas === 1 ? 'consulta' : 'consultas'}` : '',
  ]
    .filter(Boolean)
    .join(' y ');
}

export function DialogoWord({
  abierto,
  evaluacionId,
  ids,
  consultas = 0,
  porBloque,
  sinComprobar = false,
  onCerrar,
}: {
  abierto: boolean;
  evaluacionId: string;
  ids: string[];
  /** Cuántas de las elegidas son consultas. */
  consultas?: number;
  porBloque: Record<IdDeBloque, number>;
  /** Aún no hay versión mejorada: esos apartados no saldrán. */
  sinComprobar?: boolean;
  onCerrar: () => void;
}) {
  const hoy = new Date().toISOString().slice(0, 10);
  const [c, setC] = useState<CaratulaDelWord>({ entidad: '', dirigidoA: '', elaboradoPor: '', referencia: '', fecha: hoy });
  const [bajando, setBajando] = useState(false);
  const poner = (k: keyof CaratulaDelWord, v: string) => setC((p) => ({ ...p, [k]: v }));

  async function descargar() {
    setBajando(true);
    try {
      await descargarWord(`/api/evaluations/${evaluacionId}/observaciones/word`, { ids, caratula: Object.fromEntries(Object.entries(c).filter(([, v]) => v?.trim())) }, 'Observaciones_al_requerimiento.docx');
      onCerrar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBajando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Descargar en Word</DialogTitle>
          <DialogDescription>
            Elegiste {cuantas(ids.length - consultas, consultas)}. Los datos de la carátula son opcionales: lo que dejes vacío sale en blanco, para llenarlo en Word.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ['entidad', 'Entidad o cliente'],
              ['dirigidoA', 'Dirigido a'],
              ['elaboradoPor', 'Elaborado por'],
              ['referencia', 'Referencia'],
            ] as const
          ).map(([k, etiqueta]) => (
            <div key={k} className="space-y-1.5">
              <Label htmlFor={`w-${k}`}>{etiqueta}</Label>
              <Input id={`w-${k}`} maxLength={200} value={c[k] ?? ''} onChange={(e) => poner(k, e.target.value)} />
            </div>
          ))}
          <div className="space-y-1.5">
            <Label htmlFor="w-fecha">Fecha</Label>
            <Input id="w-fecha" type="date" value={c.fecha ?? ''} onChange={(e) => poner('fecha', e.target.value)} />
          </div>
        </div>
        <div className="rounded-lg border border-border bg-secondary/30 p-3">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Irá en el documento</p>
          <ul className="grid gap-1 text-[12.5px] sm:grid-cols-2">
            {BLOQUES.filter((b) => porBloque[b.id] > 0).map((b) => (
              <li key={b.id}>
                {b.nombre}: <span className="font-semibold">{porBloque[b.id]}</span>
              </li>
            ))}
          </ul>
        </div>
        {sinComprobar && (
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            Todavía no generaste la versión mejorada. Si la generas antes, cada observación lleva también «Comprobado contra la norma» y el texto corregido.
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button onClick={descargar} disabled={bajando || ids.length === 0} aria-busy={bajando}>
            {bajando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Descargar Word (.docx)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
