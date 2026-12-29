'use client';

/**
 * «Nueva absolución», como el prototipo de César (21/12/2026): se empieza por
 * las bases, de las que salen los datos, o por una formulación hecha con
 * A-LexIA, que trae además sus consultas y observaciones.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check, FileText, Link2, Loader2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { subirArchivos } from '@/components/app/ejecucion/subida';
import { CamposDelProcedimiento, alEncabezado, type DatosDelFormulario } from './campos-del-procedimiento';
import { BotonDeArchivo, DOCUMENTOS, Etiqueta, Nota, Recuadro, Ventana, enJson, pedir } from './piezas';

export interface ResumenDePliego {
  id: string;
  denominacion: string;
  nomenclatura: string;
  entidad: string;
  referencia: string;
  registros: number;
}

const VACIO: DatosDelFormulario = { nomenclatura: '', entidad: '', denominacion: '', organo: 'Comité de selección', participante: '', referencia: '' };

export function NuevaAbsolucion({ abierta, alCerrar, formulaciones, inicial }: { abierta: boolean; alCerrar: () => void; formulaciones: ResumenDePliego[]; inicial?: ResumenDePliego }) {
  const router = useRouter();
  const [origen, setOrigen] = useState<ResumenDePliego | null>(inicial ?? null);
  const [datos, setDatos] = useState<DatosDelFormulario>(inicial ? conLosDe(VACIO, inicial) : VACIO);
  const [bases, setBases] = useState<{ nombre: string; texto: string; ruta: string | null } | null>(null);
  const [informe, setInforme] = useState<File | null>(null);
  const [eligiendo, setEligiendo] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const [creando, setCreando] = useState(false);

  async function leerBases(f: File) {
    setLeyendo(true);
    try {
      const [subido] = await subirArchivos([f]);
      const j = await pedir<{ nombre: string; texto: string; ruta: string | null; datos: Pick<DatosDelFormulario, 'nomenclatura' | 'entidad' | 'denominacion' | 'referencia'> }>(
        '/api/consultas/leer-bases',
        enJson('POST', { ruta: subido.ruta, nombre: f.name }),
        'No se pudieron leer las bases.',
      );
      setBases({ nombre: j.nombre, texto: j.texto, ruta: j.ruta });
      // Lo que no se encontró no borra lo que la persona ya escribió.
      setDatos((d) => ({ ...d, ...Object.fromEntries(Object.entries(j.datos).filter(([, v]) => v)) }));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLeyendo(false);
    }
  }

  const faltan = [!datos.nomenclatura.trim() && 'la nomenclatura', !datos.entidad.trim() && 'la entidad', !datos.denominacion.trim() && 'la denominación'].filter(Boolean) as string[];

  async function crear() {
    setCreando(true);
    try {
      const { id } = await pedir<{ id: string }>(
        '/api/consultas/pliegos',
        enJson('POST', { cara: 'absolucion', ...alEncabezado(datos), participante: '', basesTexto: bases?.texto ?? '', basesNombre: bases?.nombre ?? '', basesRuta: bases?.ruta ?? undefined, formulacionId: origen?.id }),
        'No se pudo crear el expediente.',
      );
      if (informe) {
        try {
          const [subido] = await subirArchivos([informe]);
          await pedir(`/api/consultas/pliegos/${id}/informe`, enJson('POST', { ruta: subido.ruta, nombre: informe.name }), 'No se pudo cargar el informe.');
        } catch (e) {
          // El expediente ya está: el informe se puede volver a cargar dentro.
          toast.error(`El expediente se creó, pero el informe no se cargó: ${(e as Error).message}`);
        }
      }
      router.push(`/evaluar/consultas/${id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setCreando(false);
    }
  }

  return (
    <Ventana
      abierta={abierta}
      alCerrar={alCerrar}
      titulo="Nueva absolución de consultas y observaciones"
      acciones={
        <>
          {faltan.length > 0 && <p className="mr-auto self-center text-[12.5px] text-muted-foreground">Falta {faltan.join(', ')}.</p>}
          <Button variant="outline" onClick={alCerrar} disabled={creando}>
            Cancelar
          </Button>
          <Button onClick={crear} loading={creando} disabled={leyendo || faltan.length > 0}>
            <Check className="h-4 w-4" /> Crear expediente
          </Button>
        </>
      }
    >
      <Nota>
        <strong>Empieza por las bases o por una formulación.</strong> A-LexIA llena los datos del procedimiento; confírmalos y completa lo que falte.
      </Nota>
      <div className="grid gap-3 sm:grid-cols-2">
        <Recuadro icono={Upload} titulo="Cargar bases administrativas">
          <p>PDF con texto o Word. Cada respuesta se contrasta con ellas.</p>
          {bases && (
            <p className="flex items-start gap-1.5 text-[13px] font-medium text-emerald-700 dark:text-emerald-300">
              <Check className="mt-0.5 h-4 w-4 shrink-0" /> <span className="min-w-0 break-words">{bases.nombre}: leídas. Confirma los datos.</span>
            </p>
          )}
          <BotonDeArchivo accept={DOCUMENTOS} ocupado={leyendo} alElegir={(f) => void leerBases(f)} icono={leyendo ? Loader2 : Upload} variant="subtle">
            {leyendo ? 'Leyendo las bases…' : bases ? 'Cambiar las bases' : 'Seleccionar archivo'}
          </BotonDeArchivo>
        </Recuadro>
        <Recuadro icono={Link2} titulo="Reutilizar una formulación">
          {origen ? (
            <>
              <p>
                <strong className="text-foreground">{origen.denominacion || origen.nomenclatura || 'Formulación sin nombre'}</strong>
                <br />
                Se copiarán sus {origen.registros} {origen.registros === 1 ? 'registro' : 'registros'}.
              </p>
              <Button variant="outline" onClick={() => setOrigen(null)}>
                <X className="h-4 w-4" /> Quitar
              </Button>
            </>
          ) : (
            <>
              <p>Trae los datos y las consultas y observaciones que ya preparaste con A-LexIA.</p>
              <Button variant="subtle" disabled={!formulaciones.length} aria-expanded={eligiendo} onClick={() => setEligiendo((v) => !v)}>
                <Link2 className="h-4 w-4" /> Elegir formulación existente
              </Button>
              {!formulaciones.length && <p className="text-[12.5px]">Todavía no tienes formulaciones con registros.</p>}
            </>
          )}
        </Recuadro>
      </div>
      {eligiendo && !origen && (
        <ListaDeFormulaciones
          formulaciones={formulaciones}
          accion="Usar esta"
          alElegir={(f) => {
            setOrigen(f);
            setDatos((d) => conLosDe(d, f));
            setEligiendo(false);
          }}
        />
      )}
      <CamposDelProcedimiento datos={datos} alCambiar={setDatos} esAbsolucion />
      <Recuadro icono={FileText} titulo="Pronunciamiento técnico del área usuaria" etiqueta={<Etiqueta tono="gris">Opcional</Etiqueta>}>
        <p>Un informe o precisión sobre el requerimiento, en PDF con texto o Word. Sin él, A-LexIA pregunta lo que solo puede definir la entidad.</p>
        <div className="flex flex-wrap items-center gap-2">
          <BotonDeArchivo accept={DOCUMENTOS} alElegir={setInforme} icono={Upload}>
            {informe ? 'Cambiar' : 'Seleccionar archivo'}
          </BotonDeArchivo>
          {informe && (
            <>
              <span className="min-w-0 break-words text-foreground">{informe.name}</span>
              <Button variant="ghost" size="sm" onClick={() => setInforme(null)}>
                Quitar
              </Button>
            </>
          )}
        </div>
      </Recuadro>
    </Ventana>
  );
}

const conLosDe = (d: DatosDelFormulario, f: ResumenDePliego): DatosDelFormulario => ({
  ...d,
  nomenclatura: f.nomenclatura || d.nomenclatura,
  entidad: f.entidad || d.entidad,
  denominacion: f.denominacion || d.denominacion,
  referencia: f.referencia || d.referencia,
});

/** Las formulaciones propias, con un botón cada una. */
export function ListaDeFormulaciones({ formulaciones, accion, alElegir, ocupada, etiqueta }: { formulaciones: ResumenDePliego[]; accion: string; alElegir: (f: ResumenDePliego) => void; ocupada?: string | null; etiqueta?: (f: ResumenDePliego) => React.ReactNode }) {
  return (
    <ul className="divide-y divide-border rounded-xl border border-border">
      {formulaciones.map((f) => (
        <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1 basis-60">
            <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold">
              <span className="min-w-0 break-words">{f.denominacion || f.nomenclatura || 'Formulación sin nombre'}</span>
              {etiqueta?.(f)}
            </p>
            <p className="text-[12.5px] text-muted-foreground">
              {[f.denominacion && f.nomenclatura, `${f.registros} ${f.registros === 1 ? 'registro' : 'registros'}`].filter(Boolean).join(' · ')}
            </p>
          </div>
          <Button variant="subtle" disabled={!!ocupada} onClick={() => alElegir(f)} className={cn(ocupada === f.id && 'cursor-progress')}>
            {ocupada === f.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            {accion}
          </Button>
        </li>
      ))}
    </ul>
  );
}
