'use client';

/**
 * La clasificación de un requerimiento ya creado.
 *
 * El formato se fijó al crearlo y no se cambia por debajo: los apartados de
 * uno no son los de otro y se perdería lo escrito. Para ir por otra vía se
 * empieza otro con los mismos datos, que hasta generarlo no cuesta nada.
 */
import { ArrowRight, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { preguntaDelEncargo } from '@/lib/generadores/encargo';
import { alertasDeRuta } from '@/lib/generadores/fichas/reglas';
import type { Expediente } from '@/lib/generadores/fichas/tipos';
import { objetoAlDia, prestacionPorId } from '@/lib/generadores/prestaciones';
import { NOMBRE_DE_OBJETO, NOMBRE_DE_VIA, tipoPorId } from '@/lib/generadores/rutas';
import { AvisoDeRuta, cambioDeVia } from './paso-clasificacion';
import { Nota, Panel } from './piezas';

export function RutaDelRequerimiento({
  expediente: ex,
  onOtra,
}: {
  expediente: Expediente;
  /** Empieza otro requerimiento con estos datos y el cambio de vía. */
  onOtra: (cambio: Partial<Expediente>) => void;
}) {
  const tipo = tipoPorId(ex.tipo);
  const objeto = objetoAlDia(ex.objeto, ex.tipo);
  const prestacion = prestacionPorId(ex.prestacion);
  const datos: Array<[string, string]> = [
    ['Vía de contratación', ex.via ? NOMBRE_DE_VIA[ex.via] : 'Por definir'],
    ['Objeto', objeto ? NOMBRE_DE_OBJETO[objeto] : 'Por definir'],
    ['Tipo de requerimiento', prestacion?.nombre ?? tipo?.nombre ?? 'Por definir'],
  ];
  return (
    <Panel className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Clasificación</h2>
          <p className="mt-1 text-[14.5px] text-muted-foreground">La DEC confirma la vía con la estrategia de contratación.</p>
        </div>
        <Button variant="outline" onClick={() => onOtra({})}>
          Empezar otro con estos datos
          <ArrowRight className="h-4 w-4" />
        </Button>
      </header>
      <dl className="grid gap-5 sm:grid-cols-3">
        {datos.map(([k, v]) => (
          <div key={k}>
            <dt className="text-[13px] text-muted-foreground">{k}</dt>
            <dd className="mt-0.5 text-[15px] font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {tipo && (
        <Nota icono={FileText}>
          <p className="font-semibold">{tipo.documento}</p>
          <p className="text-muted-foreground">{preguntaDelEncargo(tipo, ex.que).control}</p>
        </Nota>
      )}
      {alertasDeRuta(ex)
        .filter((a) => a.paso === 'clasificacion')
        .map((a) => (
          <AvisoDeRuta key={`${a.control}-${a.titulo}`} alerta={a} onProponer={(p) => onOtra(cambioDeVia(ex, p.via, p.tipo))} />
        ))}
      <p className="text-[13px] text-muted-foreground">
        El formato de este documento ya no cambia. Si corresponde otra vía, empieza otro con los mismos datos: no se cobra hasta
        que generes su borrador.
      </p>
    </Panel>
  );
}
