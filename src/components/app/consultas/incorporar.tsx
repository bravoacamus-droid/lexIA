'use client';

/**
 * «Incorporar consultas y observaciones»: cargar el archivo del SEACE o traer
 * lo que ya se formuló con A-LexIA, dentro del pliego abierto.
 *
 * César, 22/12/2026: «no hay un botón que permita vincular y cargar las
 * consultas y observaciones… a fin de evitar descargar y nuevamente cargar».
 * Las dos entradas enseñan primero lo que va a entrar.
 */
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Check, Link2, Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { mismoProcedimiento } from '@/lib/consultas/incorporar';
import type { Encabezado, Formulacion } from '@/lib/consultas/tipos';
import { ARCHIVOS_DE_CONSULTAS, BotonDeArchivo, Etiqueta, MAXIMO_EN_FORMULARIO, Nota, Recuadro, Tarjeta, Ventana, enJson, pedir } from './piezas';
import { ListaDeFormulaciones, type ResumenDePliego } from './nueva-absolucion';

export interface Incorporado {
  incorporadas: number;
  duplicadas: number;
  avisos: string[];
  entradas: Formulacion[];
  encabezado: Partial<Encabezado>;
  basesNombre?: string | null;
}

interface Previa {
  filas: Array<{ numero: number; tipo: 'consulta' | 'observacion'; participante: string; texto: string }>;
  duplicadas: number;
  avisos: string[];
  procedimiento: string;
  otroProcedimiento: boolean;
}

type Origen = { archivo: File } | { formulacion: ResumenDePliego };

export type QueIncorporar = 'archivo' | 'alexia' | null;

export function TarjetaDeIncorporar({ alAbrir, formulaciones }: { alAbrir: (v: QueIncorporar) => void; formulaciones: number }) {
  return (
    <Tarjeta id="incorporar" titulo="Incorporar consultas y observaciones" bajada="Conserva los textos originales, la numeración y los participantes.">
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Recuadro icono={Upload} titulo="Cargar archivo externo">
          <p>El Excel que descargas del SEACE (.xls o .xlsx), un CSV o el Word con la tabla.</p>
          <Button variant="subtle" className="border-brand-200 dark:border-brand-900" onClick={() => alAbrir('archivo')}>
            <Upload className="h-4 w-4" /> Cargar archivo
          </Button>
        </Recuadro>
        <Recuadro icono={Link2} titulo="Desde A-LexIA" etiqueta={formulaciones > 0 ? <Etiqueta tono="azul">{formulaciones}</Etiqueta> : undefined}>
          <p>Las que ya formulaste con A-LexIA, sin descargarlas ni volver a cargarlas.</p>
          <Button variant="subtle" className="border-brand-200 dark:border-brand-900" onClick={() => alAbrir('alexia')}>
            <Link2 className="h-4 w-4" /> Traer formulación
          </Button>
        </Recuadro>
      </div>
    </Tarjeta>
  );
}

export function VentanaDeIncorporar({ abierta, alCerrar, pliegoId, nomenclatura, formulaciones, inmediata, alIncorporar }: { abierta: Exclude<QueIncorporar, null>; /** Ya se sabe cuál traer: se enseña de una vez. */ inmediata?: boolean; alCerrar: () => void; pliegoId: string; nomenclatura: string; formulaciones: ResumenDePliego[]; alIncorporar: (r: Incorporado) => void }) {
  const [origen, setOrigen] = useState<Origen | null>(null);
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [confirmado, setConfirmado] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const enArchivo = abierta === 'archivo';

  const cuerpoDe = (o: Origen, confirmar: boolean): RequestInit => {
    if ('formulacion' in o) return enJson('POST', { formulacionId: o.formulacion.id, confirmar });
    const datos = new FormData();
    datos.append('archivo', o.archivo);
    if (confirmar) datos.append('confirmar', '1');
    return { method: 'POST', body: datos };
  };

  async function leer(o: Origen) {
    if ('archivo' in o && o.archivo.size > MAXIMO_EN_FORMULARIO) {
      toast.error('El archivo pasa de 4 MB. Quítale las imágenes o guárdalo como Excel.');
      return;
    }
    setOrigen(o);
    setPrevia(null);
    setConfirmado(false);
    setOcupado('formulacion' in o ? o.formulacion.id : 'archivo');
    try {
      setPrevia(await pedir<Previa>(`/api/consultas/pliegos/${pliegoId}/incorporar`, cuerpoDe(o, false), 'No se pudo leer.'));
    } catch (e) {
      toast.error((e as Error).message);
      setOrigen(null);
    } finally {
      setOcupado(null);
    }
  }

  const empezo = useRef(false);
  useEffect(() => {
    if (!inmediata || empezo.current || !formulaciones[0]) return;
    empezo.current = true;
    void leer({ formulacion: formulaciones[0] });
    // Solo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function incorporar() {
    if (!origen) return;
    setOcupado('confirmar');
    try {
      const r = await pedir<Incorporado>(`/api/consultas/pliegos/${pliegoId}/incorporar`, cuerpoDe(origen, true), 'No se pudieron incorporar.');
      toast.success(`${r.incorporadas} ${r.incorporadas === 1 ? 'registro incorporado' : 'registros incorporados'}${r.duplicadas ? `; ${r.duplicadas} ${r.duplicadas === 1 ? 'repetido omitido' : 'repetidos omitidos'}` : ''}.`);
      alIncorporar(r);
    } catch (e) {
      toast.error((e as Error).message);
      setOcupado(null);
    }
  }

  // Primero las del mismo procedimiento: son las que casi siempre se buscan.
  const ordenadas = [...formulaciones].sort((a, b) => Number(mismoProcedimiento(b.nomenclatura, nomenclatura)) - Number(mismoProcedimiento(a.nomenclatura, nomenclatura)));
  const n = previa?.filas.length ?? 0;

  return (
    <Ventana
      abierta
      alCerrar={alCerrar}
      titulo={enArchivo ? 'Cargar consultas y observaciones' : 'Traer una formulación de A-LexIA'}
      acciones={
        <>
          <Button variant="outline" onClick={alCerrar} disabled={ocupado === 'confirmar'}>
            {previa && n === 0 ? 'Cerrar' : 'Cancelar'}
          </Button>
          {(enArchivo || previa) && (
            <Button onClick={incorporar} disabled={!n || !confirmado} loading={ocupado === 'confirmar'}>
              <Check className="h-4 w-4" /> {n ? `Incorporar ${n} ${n === 1 ? 'registro' : 'registros'}` : 'Incorporar registros'}
            </Button>
          )}
        </>
      }
    >
      {enArchivo ? (
        <div className="space-y-3 rounded-xl border-2 border-dashed border-border bg-secondary/20 p-5">
          <p className="text-[13.5px] text-muted-foreground">
            Sirve el Excel de consultas y observaciones que se descarga del SEACE, o una tabla en CSV o Word con las columnas «Tipo» y «Consulta u observación».
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <BotonDeArchivo accept={ARCHIVOS_DE_CONSULTAS} ocupado={ocupado === 'archivo'} alElegir={(archivo) => void leer({ archivo })} icono={ocupado === 'archivo' ? Loader2 : Upload} variant="subtle">
              {ocupado === 'archivo' ? 'Leyendo…' : origen ? 'Elegir otro' : 'Seleccionar archivo'}
            </BotonDeArchivo>
            {origen && 'archivo' in origen && <span className="min-w-0 break-words text-[13.5px] font-medium">{origen.archivo.name}</span>}
          </div>
        </div>
      ) : formulaciones.length === 0 ? (
        <Nota>Todavía no tienes formulaciones con registros. Se crean desde la evaluación de unas bases, con «Formular consultas u observaciones».</Nota>
      ) : (
        !previa && (
          <ListaDeFormulaciones
            formulaciones={ordenadas}
            accion="Traer"
            ocupada={ocupado}
            alElegir={(formulacion) => void leer({ formulacion })}
            etiqueta={(f) => (mismoProcedimiento(f.nomenclatura, nomenclatura) ? <Etiqueta tono="verde">Mismo procedimiento</Etiqueta> : null)}
          />
        )
      )}

      {previa && (
        <>
          <Nota tono={n ? 'verde' : 'ambar'}>
            {n
              ? `${n} ${n === 1 ? 'registro detectado' : 'registros detectados'}. Se conserva la numeración de origen.`
              : 'No hay nada nuevo que incorporar: todo ya estaba en el pliego.'}
            {previa.duplicadas > 0 && n > 0 && ` ${previa.duplicadas} ${previa.duplicadas === 1 ? 'ya estaba y no se repite' : 'ya estaban y no se repiten'}.`}
          </Nota>
          {previa.otroProcedimiento && (
            <Nota tono="ambar">
              <strong>Parece de otro procedimiento.</strong> El origen dice «{previa.procedimiento}» y este expediente, «{nomenclatura}».
            </Nota>
          )}
          {previa.avisos.length > 0 && (
            <Nota tono="ambar">
              <ul className="list-disc space-y-1 pl-4">
                {previa.avisos.slice(0, 8).map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
                {previa.avisos.length > 8 && <li>Y {previa.avisos.length - 8} avisos más.</li>}
              </ul>
            </Nota>
          )}
          {n > 0 && (
            <>
              <div className="max-h-[42dvh] overflow-auto rounded-xl border border-border">
                <table className="w-full min-w-[560px] text-left text-[13px]">
                  <thead className="sticky top-0 bg-secondary text-[12px] text-muted-foreground">
                    <tr>
                      <th className="w-14 px-3 py-2.5 font-semibold">N.°</th>
                      <th className="w-28 px-3 py-2.5 font-semibold">Tipo</th>
                      <th className="w-44 px-3 py-2.5 font-semibold">Participante</th>
                      <th className="px-3 py-2.5 font-semibold">Texto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {previa.filas.map((f) => (
                      <tr key={f.numero} className="align-top">
                        <td className="px-3 py-2.5 font-semibold tabular-nums">{f.numero}</td>
                        <td className="px-3 py-2.5">{f.tipo === 'consulta' ? 'Consulta' : 'Observación'}</td>
                        <td className="px-3 py-2.5">{f.participante || <span className="text-muted-foreground">Sin indicar</span>}</td>
                        <td className="px-3 py-2.5">
                          <span className="line-clamp-3">{f.texto}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px]">
                <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-border accent-brand-600" />
                Confirmo que los registros pertenecen al mismo procedimiento.
              </label>
            </>
          )}
        </>
      )}
    </Ventana>
  );
}
