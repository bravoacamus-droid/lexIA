'use client';

/**
 * «Cuéntame qué necesitas» y A-LexIA genera el requerimiento.
 *
 * César, 23/09/2026: «no vienen generando como lo esperado, no sé cómo
 * podemos mejorar a fin de que su generación sea sencilla». Antes eran
 * dos botones —«Proponer apartados» y «Redactar lo que esté en blanco»—
 * con un «Aplicar» entre medias que, si no se pulsaba, dejaba redactar
 * también lo que la propuesta había descartado. Ahora es uno: decide los
 * apartados, lleva los datos del relato a sus campos y cuadros, y
 * redacta lo que queda en blanco. Ver `generadores/generacion.ts`.
 *
 * Después enseña qué hizo, y todo se puede deshacer desde aquí:
 *
 *   · lo que apagó, con su motivo y un botón para volver a encenderlo;
 *   · lo que no pudo decidir —encendido, como pidió César, y sin
 *     redactar—, con la pregunta al lado y los dos botones para
 *     resolverlo;
 *   · cuántos datos y textos puso.
 *
 * No toca nada de lo que ya estaba escrito.
 */
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Sparkles,
  Loader2,
  CircleHelp,
  ChevronDown,
  Check,
  X,
  RotateCcw,
  FileCheck2,
  Lightbulb,
  FileText,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import type { DestinoRespuesta, RespuestasRequerimiento } from '@/lib/generadores/ensamblador';
import type { PlantillaRequerimiento } from '@/lib/generadores/plantilla-tipos';

/**
 * El ejemplo de la caja, del mismo tipo que el documento. En unas
 * especificaciones técnicas de bienes salía el de un servicio de limpieza,
 * y parecía texto ya escrito (requerimiento de ejemplo del Sr. César,
 * 17/12/2026).
 */
const EJEMPLOS: Record<PlantillaRequerimiento['objeto'], string> = {
  bienes:
    'necesitamos 20 computadoras de escritorio para las oficinas de la sede central, entregadas en Jr. 28 de Julio 101 en 30 días calendario, con garantía de 3 años. Se paga en un solo pago a la conformidad.',
  servicios:
    'necesitamos el servicio de limpieza de la sede central, en Jr. 28 de Julio 101, por 12 meses, con 6 operarios de lunes a sábado de 7:00 a 15:00. El contratista pone los materiales y equipos. El pago es mensual.',
  consultoria_general:
    'necesitamos una consultoría para elaborar el plan de gestión documental de la Entidad en 90 días calendario, con un jefe de proyecto y dos especialistas, en tres entregables.',
  consultoria_obras:
    'necesitamos la supervisión de la obra de mejoramiento del local institucional durante sus 180 días de ejecución, con un jefe de supervisión y un especialista en estructuras.',
  obras:
    'necesitamos el mejoramiento del local institucional de la sede central según el expediente técnico aprobado, en 180 días calendario, con un residente de obra.',
};

interface Apartado {
  id: string;
  titulo: string;
  razon: string;
  institucional?: boolean;
}

interface Resumen {
  apagados: Apartado[];
  encendidos: Apartado[];
  porDecidir: Apartado[];
  datos: number;
  redactados: number;
  fallidos: number;
  sinUbicar: string[];
  delDocumento?: number;
  sinUbicarDelProyecto?: number;
  deAnteriores?: string[];
  propuestos?: Array<{ campo: string; etiqueta?: string; texto: string; motivo: string }>;
  naturaleza?: string[];
  preguntas?: string[];
}

export interface CambioDeGeneracion {
  destino: DestinoRespuesta;
  bloqueId: string;
  texto: string;
  filas?: string[][];
}

export function Entrevista({
  id,
  respuestas,
  relatoInicial = '',
  empezar = false,
  documento = null,
  objeto = 'servicios',
  heredados = [],
  onGenerado,
  onGenerando,
  onCondicion,
}: {
  id: string;
  /** Lo que se contó en el asistente. Sigue a la necesidad hasta que aquí se edite. */
  relatoInicial?: string;
  /** Recién creado desde el asistente: genera sin volver a pedirlo. */
  empezar?: boolean;
  /** Qué se contrata, para que el ejemplo de la caja sea de lo mismo. */
  objeto?: PlantillaRequerimiento['objeto'];
  /** Lo que trajo de los requerimientos anteriores, por su nombre en pantalla. */
  heredados?: string[];
  /**
   * El proyecto que se adjuntó en el asistente. Se reparte y lo demás se
   * redacta con él (César, 15/12/2026).
   */
  documento?: { nombre: string; texto: string } | null;
  /** Lo que tiene el formulario, guardado o no: se genera sobre esto. */
  respuestas: RespuestasRequerimiento;
  /** Coloca de una vez los interruptores y los textos. */
  onGenerado: (
    condiciones: Record<string, boolean>,
    cambios: CambioDeGeneracion[],
    extras: Array<{ titulo: string; texto: string }>,
    opciones: Record<string, string>,
    /** Lo que se dejó fuera y por qué: queda como motivo de cada apartado. */
    apagados: Array<{ id: string; razon: string }>,
  ) => void;
  /** Mientras escribe, el documento lo dice en su sitio. */
  onGenerando?: (si: boolean) => void;
  /** Enciende o apaga un apartado desde el resumen. */
  onCondicion: (id: string, valor: boolean) => void;
}) {
  const [editado, setRelato] = useState<string | null>(null);
  const relato = editado ?? relatoInicial;
  const [generando, setGenerando] = useState(false);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [extrasAnadidos, setExtrasAnadidos] = useState(0);
  /**
   * Con el documento ya escrito, esto es una línea: lo que se viene a ver es
   * el documento, no la caja con la que se hizo (28/12/2026).
   */
  const [plegado, setPlegado] = useState(() => !empezar && Object.values(respuestas.redacciones).some((t) => t.trim()));
  /** Lo que el usuario ya resolvió desde el resumen, para quitarlo de la lista. */
  const [resueltos, setResueltos] = useState<Record<string, boolean>>({});

  async function generar(confirmados?: string[]) {
    // Con el proyecto adjunto basta: él es el relato.
    if (relato.trim().length < 20 && !documento) {
      toast.error('Cuéntame un poco más', {
        description: 'Con dos o tres líneas sobre qué se contrata, para qué, dónde y por cuánto tiempo, basta.',
      });
      return;
    }
    setGenerando(true);
    onGenerando?.(true);
    // Al volver a generar con lo confirmado, lo que el usuario ya resolvió
    // se conserva: no tiene que contestarlo otra vez.
    if (!confirmados) {
      setResumen(null);
      setResueltos({});
    }
    const aviso = toast.loading('Generando el requerimiento…', {
      description: documento
        ? 'Leo tu proyecto, lo coloco en el formato y redacto lo que falta. Tarda dos o tres minutos.'
        : 'Decido los apartados, coloco tus datos y redacto lo que falta. Tarda uno o dos minutos.',
    });
    try {
      const res = await fetch(`/api/generadores/requerimientos/${id}/generar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          relato,
          respuestas,
          // Al redactar lo confirmado ya no hace falta repartirlo otra vez.
          documento: documento && !confirmados ? documento.texto : undefined,
          confirmados,
          descartados: confirmados
            ? Object.entries(resueltos)
                .filter(([, v]) => !v)
                .map(([k]) => k)
            : undefined,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        toast.error('No se pudo generar', {
          id: aviso,
          description: j?.detail ?? j?.error ?? `HTTP ${res.status}`,
        });
        return;
      }
      onGenerado(j.condiciones ?? {}, j.cambios ?? [], confirmados ? [] : (j.extras ?? []), j.opciones ?? {}, j.resumen?.apagados ?? []);
      // Al redactar lo incluido, lo que sigue fuera se sigue ofreciendo: la
      // segunda pasada ya no lo ve (está apagado) y desaparecería la lista.
      setResumen((previo) =>
        confirmados && previo
          ? { ...j.resumen, porDecidir: previo.porDecidir, apagados: previo.apagados }
          : j.resumen,
      );
      if (!confirmados) {
        setExtrasAnadidos((j.extras ?? []).length);
        setPlegado(true);
      }
      toast.success('Requerimiento generado', {
        id: aviso,
        description: 'Léelo aquí mismo: lo que falta está resaltado en el documento.',
      });
    } catch (e) {
      toast.error('No se pudo generar', { id: aviso, description: (e as Error).message });
    } finally {
      setGenerando(false);
      onGenerando?.(false);
    }
  }

  // «Generar borrador» ya se pulsó en el asistente (César, propuesta v4,
  // 14/12/2026). Una sola vez: el recado se borra al leerlo.
  const empezado = useRef(false);
  useEffect(() => {
    if (!empezar || empezado.current) return;
    empezado.current = true;
    void generar();
    // Solo depende del recado: `generar` cambia en cada pintada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empezar]);

  const resolver = (idCond: string, valor: boolean) => {
    onCondicion(idCond, valor);
    setResueltos((r) => ({ ...r, [idCond]: valor }));
  };

  const sinResolver = (resumen?.porDecidir ?? []).filter((p) => !(p.id in resueltos));
  // Las de política de la Entidad van aparte y plegadas: no se deducen de lo
  // que se contrata y tapaban las dos o tres dudas que sí son del caso.
  const porDecidir = sinResolver.filter((p) => !p.institucional);
  const deLaEntidad = sinResolver.filter((p) => p.institucional);
  const confirmadosPendientes = Object.entries(resueltos)
    .filter(([, v]) => v)
    .map(([k]) => k)
    .filter((k) => !(resumen?.encendidos ?? []).some((e) => e.id === k));
  const apagados = resumen?.apagados ?? [];

  if (plegado) {
    const porConfirmar = resumen?.propuestos?.length ?? 0;
    return (
      <Card className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3.5">
        <p className="flex min-w-0 flex-1 basis-72 items-start gap-2 text-[13.5px]">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>
            {resumen ? (
              <>
                {resumen.datos > 0 ? <>Coloqué <strong>{resumen.datos}</strong> {resumen.datos === 1 ? 'dato' : 'datos'} y redacté</> : 'Redacté'} <strong>{resumen.redactados}</strong>{' '}
                {resumen.redactados === 1 ? 'apartado' : 'apartados'}.
                {porConfirmar > 0 && <> Propuse {porConfirmar === 1 ? 'una respuesta' : `${porConfirmar} respuestas`} que debes confirmar.</>}
                {resumen.fallidos > 0 && <> {resumen.fallidos} no salieron: siguen en blanco.</>}
              </>
            ) : (
              'A-LexIA puede redactar lo que siga en blanco sin tocar lo que ya está escrito.'
            )}
          </span>
        </p>
        <Button type="button" size="sm" variant={porConfirmar > 0 ? 'default' : 'outline'} onClick={() => setPlegado(false)}>
          {resumen ? 'Ver qué hice' : 'Completar con A-LexIA'}
        </Button>
      </Card>
    );
  }

  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-start gap-2">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div>
          <h3 className="text-sm font-semibold">{relatoInicial ? 'Generar con A-LexIA' : 'Cuéntame qué necesitas'}</h3>
          <p className="text-xs text-muted-foreground">
            {relatoInicial
              ? 'Es lo que contaste en los pasos anteriores. Puedes añadir personal, horarios o equipos. '
              : 'Qué se va a contratar, para qué, dónde, por cuánto tiempo y con qué personal o equipos. '}
            A-LexIA decide qué apartados del formato corresponden, coloca tus datos y redacta lo que
            falta. No toca lo que ya escribiste.
          </p>
        </div>
      </div>

      {heredados.length > 0 && (
        <p className="flex items-start gap-2 rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
          <RotateCcw className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Traje de tus requerimientos anteriores: <strong>{heredados.join(', ')}</strong>. Revisa que sigan
            valiendo para este.
          </span>
        </p>
      )}

      <Textarea
        value={relato}
        onChange={(e) => setRelato(e.target.value)}
        rows={relatoInicial ? 6 : 4}
        placeholder={`Por ejemplo: ${EJEMPLOS[objeto]}`}
        className="resize-y text-sm"
      />

      <div className="flex items-center gap-2">
        <Button type="button" size="sm" onClick={() => generar()} disabled={generando}>
          {generando ? (
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
          )}
          {generando ? 'Generando…' : 'Generar requerimiento'}
        </Button>
        {generando ? (
          <span className="text-xs text-muted-foreground">Tarda uno o dos minutos.</span>
        ) : (
          (resumen || Object.values(respuestas.redacciones).some((t) => t.trim())) && (
            <Button type="button" size="sm" variant="ghost" onClick={() => setPlegado(true)}>
              Plegar
            </Button>
          )
        )}
      </div>

      {resumen && (
        <div className="space-y-3 rounded-lg border bg-muted/30 p-3 text-xs">
          <p className="flex items-start gap-2">
            <FileCheck2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>
              Coloqué <strong>{resumen.datos}</strong> {resumen.datos === 1 ? 'dato' : 'datos'} de tu
              relato y redacté <strong>{resumen.redactados}</strong>{' '}
              {resumen.redactados === 1 ? 'apartado' : 'apartados'}.
              {apagados.length > 0 && (
                <>
                  {' '}
                  Apagué <strong>{apagados.length}</strong> que no corresponden.
                </>
              )}
              {resumen.fallidos > 0 && (
                <> {resumen.fallidos} no salieron: siguen en blanco.</>
              )}{' '}
              Son borradores: léelos en su sitio. Lo que falta está resaltado en el documento.
            </span>
          </p>

          {(resumen.deAnteriores?.length ?? 0) > 0 && (
            <p className="flex items-start gap-2">
              <RotateCcw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
              <span>
                De tus requerimientos anteriores traje: <strong>{resumen.deAnteriores!.join(', ')}</strong>.
                Revisa que sigan valiendo para este.
              </span>
            </p>
          )}

          {(resumen.delDocumento ?? 0) > 0 && (
            <p className="flex items-start gap-2">
              <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                De tu proyecto{documento ? <> <strong>{documento.nombre}</strong></> : null} pasé{' '}
                <strong>{resumen.delDocumento}</strong> {resumen.delDocumento === 1 ? 'apartado' : 'apartados'} tal
                como estaban
                {extrasAnadidos > 0 && (
                  <>
                    {' '}
                    y añadí <strong>{extrasAnadidos}</strong> {extrasAnadidos === 1 ? 'apartado propio' : 'apartados propios'} con
                    lo que el formato no prevé
                  </>
                )}
                .
                {(resumen.sinUbicarDelProyecto ?? 0) > 0 && (
                  <>
                    {' '}
                    {resumen.sinUbicarDelProyecto === 1 ? 'Un párrafo' : `${resumen.sinUbicarDelProyecto} párrafos`} que no supe dónde poner
                    {' '}quedaron en <strong>«Otras disposiciones del proyecto (revisar)»</strong>, al final: muévelos o bórralos.
                  </>
                )}
              </span>
            </p>
          )}

          {(resumen.naturaleza?.length ?? 0) > 0 && (
            <p className="flex items-start gap-2">
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                Lo traté como <strong>{resumen.naturaleza!.join(' y ')}</strong>: apliqué sus reglas y quité lo que no le
                corresponde por su naturaleza.
              </span>
            </p>
          )}

          {(resumen.propuestos?.length ?? 0) > 0 && (
            <div className="space-y-1.5">
              <p className="font-medium uppercase tracking-wide text-muted-foreground">Propuesto por A-LexIA: confírmalo</p>
              {resumen.propuestos!.map((p) => (
                <div key={p.campo} className="rounded-md border border-sky-200 bg-sky-50/70 px-2 py-1.5 dark:border-sky-900 dark:bg-sky-950/30">
                  {p.etiqueta && <span className="text-muted-foreground">{p.etiqueta}: </span>}
                  <span className="font-medium">{p.texto}</span>
                  <span className="block text-muted-foreground">{p.motivo}</span>
                </div>
              ))}
            </div>
          )}

          {(resumen.preguntas?.length ?? 0) > 0 && (
            <div className="space-y-1">
              <p className="font-medium uppercase tracking-wide text-muted-foreground">Esto solo lo sabes tú</p>
              <ul className="list-disc space-y-0.5 pl-6">
                {resumen.preguntas!.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
              <p className="text-muted-foreground">Escríbelo en «Lo que falta» o en su apartado.</p>
            </div>
          )}

          {confirmadosPendientes.length > 0 && (
            <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-2 py-1.5 dark:border-emerald-900 dark:bg-emerald-950/30">
              <span>
                Confirmaste {confirmadosPendientes.length}{' '}
                {confirmadosPendientes.length === 1 ? 'apartado' : 'apartados'}. ¿Los redacto?
              </span>
              <Button
                type="button"
                size="sm"
                className="h-7 px-2 text-[11px]"
                disabled={generando}
                onClick={() => generar(confirmadosPendientes)}
              >
                <Sparkles className="mr-1 h-3 w-3" />
                Redactar los que confirmaste
              </Button>
            </div>
          )}

          {porDecidir.length > 0 && (
            <ListaParaIncluir
              titulo={`Fuera por no ser contenido mínimo (${porDecidir.length})`}
              explicacion="Tu relato no los menciona y el formato no los exige siempre: los dejé fuera para no añadir exigencias que nadie pidió. Incluye los que tu caso necesite y los redacto."
              apartados={porDecidir}
              onIncluir={(idCond) => resolver(idCond, true)}
            />
          )}

          {deLaEntidad.length > 0 && (
            <ListaParaIncluir
              plegada
              titulo={`Decisiones de la Entidad, fuera (${deLaEntidad.length})`}
              explicacion="Adelantos, confidencialidad, MYPE, consorcio: no dependen de lo que se contrata. Incluye las que tu Entidad use."
              apartados={deLaEntidad}
              onIncluir={(idCond) => resolver(idCond, true)}
            />
          )}

          {apagados.length > 0 && (
            <details className="group">
              <summary className="flex cursor-pointer items-center gap-1.5 font-medium uppercase tracking-wide text-muted-foreground">
                <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
                Apagados porque no corresponden ({apagados.length})
              </summary>
              <div className="mt-1 space-y-1">
                {apagados.map((d) => (
                  <div key={d.id} className="flex items-start gap-2 px-2 py-1">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{d.titulo}</span>
                      {d.razon ? <span className="text-muted-foreground"> — {d.razon}</span> : null}
                    </span>
                    {resueltos[d.id] === true ? (
                      <span className="shrink-0 text-emerald-700">Encendido</span>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-6 shrink-0 px-2 text-[11px]"
                        onClick={() => resolver(d.id, true)}
                      >
                        <RotateCcw className="mr-1 h-3 w-3" />
                        Encender
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </details>
          )}

          {resumen.sinUbicar.length > 0 && (
            <details className="group">
              <summary className="flex cursor-pointer items-center gap-1.5 font-medium uppercase tracking-wide text-muted-foreground">
                <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
                De tu relato, sin sitio en el formato ({resumen.sinUbicar.length})
              </summary>
              <ul className="mt-1 list-disc space-y-0.5 pl-6 text-muted-foreground">
                {resumen.sinUbicar.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </Card>
  );
}

/**
 * Apartados que se dejaron fuera al generar, cada uno con su botón para
 * incluirlo. Incluir uno lo enciende; «Redactar los que confirmaste» lo
 * redacta.
 */
function ListaParaIncluir({
  titulo,
  explicacion,
  apartados,
  onIncluir,
  plegada = false,
}: {
  titulo: string;
  explicacion: string;
  apartados: Apartado[];
  onIncluir: (id: string) => void;
  plegada?: boolean;
}) {
  const filas = (
    <div className="mt-1 space-y-1.5">
      {apartados.map((d) => (
        <div key={d.id} className="flex items-start gap-2 rounded-md bg-background px-2 py-1.5">
          <CircleHelp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">
            <span className="font-medium">{d.titulo}</span>
            {d.razon ? <span className="text-muted-foreground"> — {d.razon}</span> : null}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-6 shrink-0 px-2 text-[11px]"
            onClick={() => onIncluir(d.id)}
          >
            <Check className="mr-1 h-3 w-3" />
            Incluir
          </Button>
        </div>
      ))}
    </div>
  );
  if (plegada) {
    return (
      <details className="group">
        <summary className="flex cursor-pointer items-center gap-1.5 font-medium uppercase tracking-wide text-muted-foreground">
          <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
          {titulo}
        </summary>
        <p className="mt-1 text-muted-foreground">{explicacion}</p>
        {filas}
      </details>
    );
  }
  return (
    <div className="space-y-1.5">
      <p className="font-medium uppercase tracking-wide text-muted-foreground">{titulo}</p>
      <p className="text-muted-foreground">{explicacion}</p>
      {filas}
    </div>
  );
}
