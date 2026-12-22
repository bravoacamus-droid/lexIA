'use client';

/** Los datos del procedimiento, iguales al crear la absolución y al editarlos. */
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ORGANOS_EVALUADORES, type Encabezado } from '@/lib/consultas/tipos';
import { nomenclaturaDe, partirNomenclatura } from '@/lib/consultas/incorporar';

export interface DatosDelFormulario {
  nomenclatura: string;
  entidad: string;
  denominacion: string;
  organo: string;
  participante: string;
  referencia: string;
}

export const alFormulario = (e: Encabezado): DatosDelFormulario => ({
  nomenclatura: nomenclaturaDe(e),
  entidad: e.entidad ?? '',
  denominacion: e.objeto,
  organo: e.organoEvaluador ?? '',
  participante: e.participante ?? '',
  referencia: e.referenciaBases ?? '',
});

export const alEncabezado = (d: DatosDelFormulario): Encabezado => ({
  ...partirNomenclatura(d.nomenclatura.slice(0, 500)),
  objeto: d.denominacion.trim(),
  entidad: d.entidad.trim(),
  organoEvaluador: d.organo.trim(),
  participante: d.participante.trim(),
  referenciaBases: d.referencia.trim(),
});

export function CamposDelProcedimiento({ datos, alCambiar, esAbsolucion }: { datos: DatosDelFormulario; alCambiar: (d: DatosDelFormulario) => void; esAbsolucion: boolean }) {
  const poner = (c: keyof DatosDelFormulario) => (e: { target: { value: string } }) => alCambiar({ ...datos, [c]: e.target.value });
  const obligatorio = <span className="text-destructive"> *</span>;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <Label htmlFor="nomenclatura">Nomenclatura del procedimiento{obligatorio}</Label>
        <Input id="nomenclatura" value={datos.nomenclatura} onChange={poner('nomenclatura')} maxLength={300} placeholder="LP-ABR-5-2026-ENTIDAD-1" className="mt-1.5" />
      </div>
      <div>
        <Label htmlFor="entidad">Entidad contratante{obligatorio}</Label>
        <Input id="entidad" value={datos.entidad} onChange={poner('entidad')} maxLength={200} placeholder="Como figura en las bases" className="mt-1.5" />
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor="denominacion">Denominación de la contratación{obligatorio}</Label>
        <textarea
          id="denominacion"
          value={datos.denominacion}
          onChange={poner('denominacion')}
          rows={2}
          maxLength={4000}
          placeholder="Contratación del servicio de…"
          className="mt-1.5 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-brand-400 focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      {esAbsolucion ? (
        <div>
          <Label htmlFor="organo">Órgano evaluador</Label>
          <Input id="organo" list="organos-evaluadores" value={datos.organo} onChange={poner('organo')} maxLength={120} placeholder="Comité de selección" className="mt-1.5" />
          <datalist id="organos-evaluadores">
            {ORGANOS_EVALUADORES.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </div>
      ) : (
        <div>
          <Label htmlFor="participante">Participante que formula</Label>
          <Input id="participante" value={datos.participante} onChange={poner('participante')} maxLength={300} placeholder="Razón social del postor" className="mt-1.5" />
        </div>
      )}
      <div>
        <Label htmlFor="referencia">Referencia de las bases</Label>
        <Input id="referencia" value={datos.referencia} onChange={poner('referencia')} maxLength={300} placeholder="Bases administrativas · nombre del archivo" className="mt-1.5" />
        <p className="mt-1 text-[12px] text-muted-foreground">Tipo, versión y nombre del archivo.</p>
      </div>
    </div>
  );
}
