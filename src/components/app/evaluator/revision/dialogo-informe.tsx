'use client';

/**
 * «Proyecto de informe»: los datos con que la DEC remite las observaciones
 * a su jefe inmediato superior (César, documento 24, 14/12/2026). El texto
 * del informe es el de su modelo (`informe-de-la-dec.ts`).
 *
 * Los datos de quien firma y de la entidad se repiten en cada informe: se
 * recuerdan en este navegador y no se guardan en el servidor.
 */
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FileText, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { DatosDelInforme } from '@/lib/evaluacion/requerimiento/observaciones';
import { cuantas, descargarWord } from './dialogo-word';

const RECORDADOS = 'informe-de-la-dec';
const SE_RECUERDAN = ['siglas', 'dirigidoA', 'cargoDelDestinatario', 'remitente', 'cargoDelRemitente', 'entidad', 'ciudad'] as const;

const CAMPOS: Array<{ titulo: string; campos: Array<{ k: keyof DatosDelInforme; nombre: string; ejemplo?: string; max: number; tipo?: 'date' }> }> = [
  {
    titulo: 'Informe',
    campos: [
      { k: 'numero', nombre: 'Número correlativo', ejemplo: '045', max: 20 },
      { k: 'siglas', nombre: 'Siglas de la entidad y de la DEC', ejemplo: 'MDX/GM-DEC', max: 80 },
      { k: 'ciudad', nombre: 'Ciudad', max: 80 },
      { k: 'fecha', nombre: 'Fecha', max: 10, tipo: 'date' },
    ],
  },
  {
    titulo: 'A: jefe inmediato superior',
    campos: [
      { k: 'dirigidoA', nombre: 'Nombre y apellidos', max: 200 },
      { k: 'cargoDelDestinatario', nombre: 'Cargo', ejemplo: 'Jefe de la Unidad de Administración, Gerente Municipal…', max: 200 },
    ],
  },
  {
    titulo: 'De: responsable de la DEC',
    campos: [
      { k: 'remitente', nombre: 'Nombre y apellidos', max: 200 },
      { k: 'cargoDelRemitente', nombre: 'Cargo', max: 200 },
      { k: 'entidad', nombre: 'Entidad contratante', max: 200 },
    ],
  },
  {
    titulo: 'Requerimiento',
    campos: [
      { k: 'areaUsuaria', nombre: 'Área usuaria', ejemplo: 'Gerencia de Infraestructura', max: 200 },
      { k: 'referencia', nombre: 'Documento con que lo remitió', ejemplo: 'Memorando N.° 120-2026-GI', max: 300 },
    ],
  },
];

export function DialogoInforme({
  abierto,
  evaluacionId,
  ids,
  consultas,
  todas,
  onCerrar,
}: {
  abierto: boolean;
  evaluacionId: string;
  ids: string[];
  consultas: number;
  /** No se eligió ninguna: van todas las observaciones. */
  todas: boolean;
  onCerrar: () => void;
}) {
  const [d, setD] = useState<DatosDelInforme>({ fecha: new Date().toISOString().slice(0, 10) });
  const [bajando, setBajando] = useState(false);

  useEffect(() => {
    try {
      const guardados = JSON.parse(localStorage.getItem(RECORDADOS) ?? '{}') as DatosDelInforme;
      setD((p) => ({ ...guardados, ...p }));
    } catch {
      /* sin datos guardados */
    }
  }, []);

  async function descargar() {
    setBajando(true);
    try {
      // La fecha vacía no pasa la validación: se manda solo lo escrito.
      const datos = Object.fromEntries(Object.entries(d).filter(([, v]) => v?.trim()));
      await descargarWord(`/api/evaluations/${evaluacionId}/observaciones/informe`, { ids, datos }, 'Proyecto_de_informe.docx');
      try {
        localStorage.setItem(RECORDADOS, JSON.stringify(Object.fromEntries(SE_RECUERDAN.map((k) => [k, d[k] ?? '']).filter(([, v]) => v))));
      } catch {
        /* sin almacenamiento: no se recuerdan */
      }
      onCerrar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBajando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className="max-h-[94vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Proyecto de informe</DialogTitle>
          <DialogDescription>
            La DEC remite las observaciones a su jefe inmediato superior y recomienda trasladarlas al área usuaria. El Anexo N.° 1 es el mismo documento de «Descargar en Word» y lleva{' '}
            {todas ? `todas: ${cuantas(ids.length - consultas, consultas)}` : `lo que elegiste: ${cuantas(ids.length - consultas, consultas)}`}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {CAMPOS.map((g) => (
            <fieldset key={g.titulo}>
              <legend className="mb-1.5 text-sm font-semibold">{g.titulo}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {g.campos.map((c) => (
                  <div key={c.k} className="space-y-1">
                    <Label htmlFor={`inf-${c.k}`} className="text-[12.5px]">
                      {c.nombre}
                    </Label>
                    <Input
                      id={`inf-${c.k}`}
                      type={c.tipo ?? 'text'}
                      maxLength={c.tipo ? undefined : c.max}
                      placeholder={c.ejemplo}
                      value={d[c.k] ?? ''}
                      onChange={(e) => setD((p) => ({ ...p, [c.k]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
            </fieldset>
          ))}
          <p className="text-[12px] leading-relaxed text-muted-foreground">
            Todo es opcional: lo que dejes vacío sale entre corchetes para completarlo en Word. El número de páginas del anexo se completa al final.
          </p>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button onClick={descargar} disabled={bajando || ids.length === 0} aria-busy={bajando}>
            {bajando ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            Descargar informe (.docx)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
