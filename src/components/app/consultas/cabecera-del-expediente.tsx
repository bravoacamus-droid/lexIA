'use client';

/**
 * Lo de arriba del expediente, como el prototipo de César (21/12/2026): la
 * portada con su estado, los datos del procedimiento para leer —se editan
 * en una ventana— y los documentos con que se contrasta cada respuesta.
 */
import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, BookOpen, Check, ClipboardCheck, FileText, Loader2, MessagesSquare, Pencil, PenLine, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Companero } from '@/components/marca/companero';
import { ROBOT_DE } from '@/components/marca/robots';
import { subirArchivos } from '@/components/app/ejecucion/subida';
import { denominacionDe, nomenclaturaDe } from '@/lib/consultas/incorporar';
import type { Encabezado } from '@/lib/consultas/tipos';
import { CamposDelProcedimiento, alEncabezado, alFormulario } from './campos-del-procedimiento';
import { BotonDeArchivo, DOCUMENTOS, Etiqueta, Recuadro, Tarjeta, Ventana, enJson, pedir } from './piezas';

export function PortadaDelExpediente({ encabezado, esAbsolucion, revisado, accion }: { encabezado: Encabezado; esAbsolucion: boolean; revisado: boolean; accion?: React.ReactNode }) {
  const Icono = esAbsolucion ? MessagesSquare : PenLine;
  const quien = esAbsolucion ? encabezado.organoEvaluador || 'Órgano evaluador' : encabezado.participante || 'Proveedor';
  const de = [denominacionDe(encabezado), encabezado.objeto.trim() ? nomenclaturaDe(encabezado) : encabezado.numeroProcedimiento].filter(Boolean).join(' · ');
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="subtle">
          <Link href="/evaluar/consultas">
            <ArrowLeft className="h-4 w-4" /> Mis expedientes
          </Link>
        </Button>
        {accion}
      </div>
      <header className="flex items-center gap-5 overflow-hidden rounded-2xl border border-brand-100 bg-gradient-to-r from-card via-card to-brand-50 px-6 py-5 dark:border-brand-900 dark:to-brand-950/50">
        <span className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300 sm:inline-flex">
          <Icono className="h-7 w-7" strokeWidth={1.8} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-brand-700 dark:text-brand-300">{esAbsolucion ? 'Órgano evaluador · Respuesta motivada' : 'Proveedor · Preparación'}</p>
          <h1 className="mt-1 text-balance text-2xl font-bold tracking-tight sm:text-[2rem] sm:leading-tight">{esAbsolucion ? 'Absolución' : 'Formulación'} de consultas y observaciones</h1>
          <p className="mt-1 line-clamp-2 text-[14px] text-muted-foreground">{de || 'Completa los datos del procedimiento'}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Etiqueta tono="gris" className="max-w-full"><span className="truncate">{quien}</span></Etiqueta>
            <Etiqueta tono={revisado ? 'verde' : 'ambar'}>{revisado ? 'Revisado' : 'En preparación'}</Etiqueta>
          </div>
        </div>
        <Companero pose={ROBOT_DE.consultasYObservaciones} alto={120} prioridad className="hidden md:inline-flex" />
      </header>
    </>
  );
}

const Dato = ({ rotulo, valor }: { rotulo: string; valor?: string }) => (
  <div className="min-w-0">
    <dt className="text-[12.5px] text-muted-foreground">{rotulo}</dt>
    <dd className="mt-0.5 break-words text-[14.5px]">{valor?.trim() || <span className="text-amber-700 dark:text-amber-300">Por completar</span>}</dd>
  </div>
);

export function DatosDelProcedimiento({ encabezado, esAbsolucion, creado, alGuardar }: { encabezado: Encabezado; esAbsolucion: boolean; creado: string; alGuardar: (e: Encabezado) => Promise<boolean> }) {
  const [editando, setEditando] = useState(false);
  const [datos, setDatos] = useState(() => alFormulario(encabezado));
  const [guardando, setGuardando] = useState(false);
  return (
    <Tarjeta
      titulo="Datos del procedimiento"
      accion={
        <Button
          variant="outline"
          onClick={() => {
            setDatos(alFormulario(encabezado));
            setEditando(true);
          }}
        >
          <Pencil className="h-4 w-4" /> Editar datos
        </Button>
      }
    >
      <dl className="mt-3 grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <Dato rotulo="Entidad contratante" valor={encabezado.entidad} />
        <Dato rotulo="Nomenclatura" valor={nomenclaturaDe(encabezado)} />
        <div className="sm:col-span-2">
          <Dato rotulo="Denominación de la contratación" valor={encabezado.objeto} />
        </div>
        <Dato rotulo="Bases de referencia" valor={encabezado.referenciaBases} />
        <Dato rotulo="Fecha de creación" valor={new Date(creado).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Lima' })} />
      </dl>
      <Ventana
        abierta={editando}
        alCerrar={() => setEditando(false)}
        titulo="Editar datos del procedimiento"
        bajada="Encabezan el documento, como en el formato oficial."
        acciones={
          <>
            <Button variant="outline" onClick={() => setEditando(false)} disabled={guardando}>
              Cancelar
            </Button>
            <Button
              loading={guardando}
              onClick={async () => {
                setGuardando(true);
                if (await alGuardar(alEncabezado(datos))) setEditando(false);
                setGuardando(false);
              }}
            >
              <Check className="h-4 w-4" /> Guardar datos
            </Button>
          </>
        }
      >
        <CamposDelProcedimiento datos={datos} alCambiar={setDatos} esAbsolucion={esAbsolucion} />
      </Ventana>
    </Tarjeta>
  );
}

/** El texto que se leyó de un documento, para comprobar qué se está usando. */
function VerTexto({ pliegoId, cual, titulo }: { pliegoId: string; cual: 'bases' | 'informe'; titulo: string }) {
  const [texto, setTexto] = useState<string | null>(null);
  const [abierto, setAbierto] = useState(false);
  async function abrir() {
    setAbierto(true);
    try {
      setTexto((await pedir<{ texto: string }>(`/api/consultas/pliegos/${pliegoId}/bases?cual=${cual}`, {}, 'No se pudo abrir el texto.')).texto);
    } catch (e) {
      toast.error((e as Error).message);
      setAbierto(false);
    }
  }
  return (
    <>
      <Button variant="link" className="h-auto p-0" onClick={() => void abrir()}>
        Ver texto
      </Button>
      <Ventana abierta={abierto} alCerrar={() => setAbierto(false)} titulo={titulo} bajada="Lo que A-LexIA leyó del documento.">
        {texto === null ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : <pre className="whitespace-pre-wrap break-words font-sans text-[13px] leading-relaxed">{texto || 'Sin texto.'}</pre>}
      </Ventana>
    </>
  );
}

/**
 * Las bases, la biblioteca y, en la absolución, lo que dice el área usuaria.
 * César, doc 30, pregunta 9 (22/12/2026): si hay informe, cada absolución se
 * contrasta con él; si no, A-LexIA actúa como área técnica estratégica.
 */
export function DocumentosDeContraste({ pliegoId, esAbsolucion, basesNombre, referencia, informe, alCargarBases, alCambiarInforme }: {
  pliegoId: string;
  esAbsolucion: boolean;
  basesNombre: string | null;
  referencia: string;
  informe: { nombre: string } | null;
  alCargarBases: (nombre: string, e: Partial<Encabezado>) => void;
  alCambiarInforme: (i: { nombre: string } | null) => void;
}) {
  const [ocupado, setOcupado] = useState<'bases' | 'informe' | null>(null);

  async function conOcupado(que: 'bases' | 'informe', hacer: () => Promise<void>) {
    setOcupado(que);
    try {
      await hacer();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setOcupado(null);
    }
  }
  const cargarBases = (f: File) =>
    conOcupado('bases', async () => {
      const [s] = await subirArchivos([f]);
      const j = await pedir<{ nombre: string; encabezado: Partial<Encabezado> }>(`/api/consultas/pliegos/${pliegoId}/bases`, enJson('POST', { ruta: s.ruta, nombre: f.name }), 'No se pudieron cargar las bases.');
      alCargarBases(j.nombre, j.encabezado);
      toast.success('Bases cargadas: lo que redactes desde ahora se contrasta con ellas.');
    });
  const cargarInforme = (f: File) =>
    conOcupado('informe', async () => {
      const [s] = await subirArchivos([f]);
      const j = await pedir<{ nombre: string }>(`/api/consultas/pliegos/${pliegoId}/informe`, enJson('POST', { ruta: s.ruta, nombre: f.name }), 'No se pudo cargar el informe.');
      alCambiarInforme({ nombre: j.nombre });
      toast.success('Informe cargado: las próximas absoluciones se contrastan con él.');
    });
  const quitarInforme = () =>
    conOcupado('informe', async () => {
      await pedir(`/api/consultas/pliegos/${pliegoId}/informe`, { method: 'DELETE' }, 'No se pudo quitar.');
      alCambiarInforme(null);
    });

  return (
    <Tarjeta
      titulo="Documentos y fuentes de contraste"
      bajada={esAbsolucion ? 'Con ellos se contrasta cada respuesta: las bases, la norma y el sustento técnico del área usuaria.' : 'Con ellos se sustenta cada consulta y observación.'}
      accion={
        esAbsolucion && (
          <BotonDeArchivo accept={DOCUMENTOS} ocupado={ocupado === 'informe'} alElegir={(f) => void cargarInforme(f)} icono={ocupado === 'informe' ? Loader2 : Upload} variant="subtle">
            {ocupado === 'informe' ? 'Leyendo…' : 'Adjuntar precisión técnica'}
          </BotonDeArchivo>
        )
      }
    >
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Recuadro icono={FileText} titulo="Bases administrativas" etiqueta={basesNombre ? <Etiqueta tono="verde">Texto disponible</Etiqueta> : <Etiqueta tono="ambar">Sin cargar</Etiqueta>}>
          <p className="break-words">{basesNombre || referencia || 'Cárgalas para que A-LexIA busque el numeral que se cuestiona.'}</p>
          <div className="flex flex-wrap items-center gap-3">
            <BotonDeArchivo accept={DOCUMENTOS} ocupado={ocupado === 'bases'} alElegir={(f) => void cargarBases(f)} icono={ocupado === 'bases' ? Loader2 : Upload}>
              {ocupado === 'bases' ? 'Leyendo las bases…' : basesNombre ? 'Cambiar' : 'Cargar bases'}
            </BotonDeArchivo>
            {basesNombre && <VerTexto pliegoId={pliegoId} cual="bases" titulo="Texto de las bases" />}
          </div>
        </Recuadro>
        <Recuadro icono={BookOpen} titulo="Biblioteca normativa">
          <p>Ley, Reglamento, opiniones, resoluciones, acuerdos de Sala Plena, pronunciamientos y directivas. A-LexIA los consulta en cada registro que redacta.</p>
          <Link href="/biblioteca" className="inline-block text-sm font-medium text-brand-600 underline-offset-4 hover:underline dark:text-brand-300">
            Abrir biblioteca A-LexIA
          </Link>
        </Recuadro>
        {esAbsolucion && (
          <Recuadro icono={ClipboardCheck} titulo="Informe o precisión del área usuaria" className="sm:col-span-2" etiqueta={informe ? <Etiqueta tono="verde">Cargado</Etiqueta> : <Etiqueta tono="gris">Opcional</Etiqueta>}>
            {informe ? (
              <>
                <p className="break-words text-foreground">{informe.nombre}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <VerTexto pliegoId={pliegoId} cual="informe" titulo="Informe del área usuaria" />
                  <Button variant="ghost" size="sm" disabled={ocupado !== null} onClick={() => void quitarInforme()}>
                    Quitar
                  </Button>
                </div>
              </>
            ) : (
              <p>Sin informe, A-LexIA responde con casos similares de la biblioteca y te pregunta solo lo que únicamente la entidad puede definir.</p>
            )}
          </Recuadro>
        )}
      </div>
    </Tarjeta>
  );
}
