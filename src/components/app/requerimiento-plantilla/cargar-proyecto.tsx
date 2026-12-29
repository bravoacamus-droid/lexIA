'use client';

/**
 * Carga de un proyecto de requerimiento ya escrito.
 *
 * Observación de César: "debe permitir agregar el requerimiento
 * proyecto, leer el proyecto y redistribuir según las cláusulas
 * correspondientes". El área usuaria llega con un borrador en Word y
 * hasta ahora tenía que copiarlo apartado por apartado.
 *
 * Lo que se reparte se propone, no se aplica. Los apartados que ya
 * tienen texto vienen desmarcados: pisarlos es decisión del usuario, no
 * del programa.
 */
import { useEffect, useRef, useState } from 'react';
import { guardarProyectoOriginal } from '@/lib/archivos/subir-original';
import { toast } from 'sonner';
import {
  Upload,
  Loader2,
  FileText,
  ChevronDown,
  CircleAlert,
  Check,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { DestinoRespuesta } from '@/lib/generadores/ensamblador';
import { adelgazarDocx, esDocx } from '@/lib/subidas/adelgazar-docx';
import { LIMITE_CUERPO_BYTES, enMegas } from '@/lib/subidas/limites';
import { leerRespuesta } from '@/lib/subidas/leer-respuesta';

interface Asignacion {
  apartado_id: string;
  texto: string;
  /** Filas, cuando el apartado del formato es un cuadro. */
  filas?: string[][];
  confianza: 'alta' | 'media' | 'baja';
  ocupado: boolean;
  condiciones: string[];
}

interface Apartado {
  id: string;
  etiqueta: string;
  seccion: string;
  destino: DestinoRespuesta;
}

interface Reparto {
  asignaciones: Asignacion[];
  sin_ubicar: string[];
  condiciones: string[];
  apartados: Apartado[];
  fuente: string;
  paginas?: number;
  caracteres: number;
  recortado: boolean;
}

const CONFIANZA: Record<Asignacion['confianza'], { badge: 'success' | 'warning' | 'secondary'; texto: string }> = {
  alta: { badge: 'success', texto: 'Coincidencia clara' },
  media: { badge: 'secondary', texto: 'Deducido' },
  baja: { badge: 'warning', texto: 'Encaje dudoso' },
};

export function CargarProyecto({
  id,
  documento,
  onAplicar,
}: {
  id: string;
  /** El que se adjuntó en el asistente: se reparte al abrir, sin aplicarlo. */
  documento?: { nombre: string; texto: string } | null;
  /** Escribe el reparto aceptado en el formulario, de una sola vez. */
  onAplicar: (
    cambios: Array<{
      destino: Apartado['destino'];
      bloqueId: string;
      texto: string;
      filas?: string[][];
    }>,
    condiciones: string[],
  ) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [pegado, setPegado] = useState('');
  const [reparto, setReparto] = useState<Reparto | null>(null);
  const [elegidos, setElegidos] = useState<Set<string>>(new Set());
  const [aplicado, setAplicado] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function analizar(cuerpo: BodyInit, headers?: HeadersInit) {
    setCargando(true);
    try {
      const res = await fetch(`/api/generadores/requerimientos/${id}/cargar-proyecto`, {
        method: 'POST',
        body: cuerpo,
        ...(headers ? { headers } : {}),
      });
      // Se lee con tolerancia: cuando el envío no llega al servidor,
      // quien contesta es la plataforma y lo hace en HTML. Leerlo como
      // JSON a ciegas es lo que producía "JSON.parse: unexpected
      // character at line 1 column 1", que no dice nada.
      const leida = await leerRespuesta<Reparto>(res);
      if (!leida.ok || !leida.datos) {
        toast.error('No se pudo leer el proyecto', { description: leida.mensaje });
        return;
      }
      const r = leida.datos;
      setReparto(r);
      setAplicado(false);
      // Lo que iría a un apartado vacío se marca solo; lo que pisaría
      // trabajo previo, no.
      setElegidos(new Set(r.asignaciones.filter((a) => !a.ocupado).map((a) => a.apartado_id)));
      if (r.asignaciones.length === 0) {
        toast.warning('No se encontró contenido que encaje en los apartados del formato');
      }
    } catch (e) {
      toast.error('Fallo al leer el proyecto', { description: (e as Error).message });
    } finally {
      setCargando(false);
    }
  }

  const empezado = useRef(false);
  useEffect(() => {
    if (!documento || empezado.current) return;
    empezado.current = true;
    setAbierto(true);
    if (documento.texto.trim().length < 200) {
      setPegado(documento.texto);
      return;
    }
    void analizar(JSON.stringify({ texto: documento.texto }), { 'Content-Type': 'application/json' });
    // Solo depende del documento: `analizar` cambia en cada pintada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documento]);

  async function subir(original: File) {
    // Un Word con las tipografías incrustadas pesa como un vídeo y no
    // pasa por el envío, aunque su texto ocupe cuarenta veces menos. Se
    // le quita lo que no se lee antes de mandarlo. El TDR de César:
    // 5,6 MB de archivo, 0,7 MB después, el mismo texto.
    let f = original;
    if (original.size > LIMITE_CUERPO_BYTES && esDocx(original)) {
      setCargando(true);
      try {
        const aligerado = await adelgazarDocx(original);
        f = aligerado.archivo;
        if (aligerado.quitado.length > 0 && f.size < original.size) {
          toast.info('Se aligeró el Word para poder enviarlo', {
            description: `Se quitaron ${aligerado.quitado.join(' y ')} —que no se leen— y pasó de ${enMegas(
              aligerado.bytesAntes,
            )} a ${enMegas(aligerado.bytesDespues)}. El texto es el mismo.`,
          });
        }
      } finally {
        setCargando(false);
      }
    }

    if (f.size > LIMITE_CUERPO_BYTES) {
      toast.error('El archivo es demasiado grande para enviarlo', {
        description: `Pesa ${enMegas(f.size)} y el máximo es ${enMegas(
          LIMITE_CUERPO_BYTES,
        )}. Guárdalo sin imágenes, o pega el texto en el recuadro de abajo.`,
      });
      return;
    }

    const form = new FormData();
    form.append('file', f);
    void guardarProyectoOriginal(id, original);
    await analizar(form);
  }

  const apartadoDe = (aid: string) => reparto?.apartados.find((a) => a.id === aid);

  function aplicar() {
    if (!reparto) return;
    const cambios = reparto.asignaciones
      .filter((a) => elegidos.has(a.apartado_id))
      .map((a) => {
        const ap = apartadoDe(a.apartado_id);
        return ap
          ? { destino: ap.destino, bloqueId: ap.id, texto: a.texto, filas: a.filas }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (cambios.length === 0) {
      toast.warning('No hay nada seleccionado');
      return;
    }
    // Solo se encienden las condiciones de lo que de verdad se aplica:
    // encender una sección que se queda vacía añade un apartado en
    // blanco al documento.
    const condiciones = [
      ...new Set(
        reparto.asignaciones
          .filter((a) => elegidos.has(a.apartado_id))
          .flatMap((a) => a.condiciones),
      ),
    ];
    onAplicar(cambios, condiciones);
    setAplicado(true);
    toast.success(`${cambios.length} apartados completados con el proyecto`);
  }

  const alternar = (aid: string) =>
    setElegidos((p) => {
      const n = new Set(p);
      if (n.has(aid)) n.delete(aid);
      else n.add(aid);
      return n;
    });

  return (
    <Card className="p-5">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        className="flex w-full items-start justify-between gap-3 text-left"
      >
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <Upload className="h-4 w-4" />
            Cargar un proyecto de requerimiento
          </h2>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
            Si el área usuaria ya tiene un borrador en Word o PDF, súbelo y A-LexIA reparte su
            contenido en los apartados del formato oficial. No inventa nada: solo coloca lo que el
            proyecto dice donde corresponde.
          </p>
        </div>
        <ChevronDown className={cn('mt-0.5 h-4 w-4 shrink-0 transition-transform', abierto && 'rotate-180')} />
      </button>

      {abierto && (
        <div className="mt-4 border-t pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={input}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void subir(f);
                e.target.value = '';
              }}
            />
            <Button type="button" onClick={() => input.current?.click()} disabled={cargando}>
              {cargando ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <FileText className="mr-1.5 h-4 w-4" />
              )}
              Subir Word o PDF
            </Button>
            <span className="text-xs text-muted-foreground">o pega el texto abajo</span>
          </div>

          <Textarea
            value={pegado}
            onChange={(e) => setPegado(e.target.value)}
            rows={4}
            className="mt-3"
            placeholder="Pega aquí el proyecto de requerimiento…"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2"
            disabled={cargando || pegado.trim().length < 200}
            onClick={() =>
              analizar(JSON.stringify({ texto: pegado }), { 'Content-Type': 'application/json' })
            }
          >
            {cargando ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
            Repartir el texto pegado
          </Button>

          {cargando && (
            <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin" />
              Leyendo {documento ? `«${documento.nombre}»` : 'el documento'} y repartiéndolo en el formato…
            </p>
          )}

          {reparto && (
            <div className="mt-5 border-t pt-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{reparto.fuente}</span>
                <span>
                  {reparto.caracteres.toLocaleString('es-PE')} caracteres
                  {reparto.paginas ? ` · ${reparto.paginas} páginas` : ''}
                </span>
                <Badge variant="default">{reparto.asignaciones.length} apartados</Badge>
              </div>

              {reparto.recortado && (
                <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-600">
                  <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  El documento es muy largo y se leyó solo su primera parte. Revisa que no falte
                  contenido del final.
                </p>
              )}

              {reparto.asignaciones.length > 0 && (
                <>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button type="button" size="sm" onClick={aplicar} disabled={aplicado}>
                      {aplicado ? (
                        <>
                          <Check className="mr-1.5 h-3.5 w-3.5" /> Aplicado
                        </>
                      ) : (
                        `Aplicar ${elegidos.size} apartados`
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setElegidos(
                          elegidos.size === reparto.asignaciones.length
                            ? new Set()
                            : new Set(reparto.asignaciones.map((a) => a.apartado_id)),
                        )
                      }
                    >
                      {elegidos.size === reparto.asignaciones.length
                        ? 'Quitar todo'
                        : 'Seleccionar todo'}
                    </Button>
                  </div>

                  <ul className="mt-3 space-y-2">
                    {reparto.asignaciones.map((a) => {
                      const ap = apartadoDe(a.apartado_id);
                      const marcado = elegidos.has(a.apartado_id);
                      return (
                        <li
                          key={a.apartado_id}
                          className={cn(
                            'rounded-lg border p-3 transition',
                            marcado ? 'border-primary/40 bg-primary/5' : 'opacity-70',
                          )}
                        >
                          <label className="flex cursor-pointer items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={marcado}
                              onChange={() => alternar(a.apartado_id)}
                              className="mt-1 h-4 w-4 shrink-0 accent-primary"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium">
                                  {ap?.etiqueta ?? a.apartado_id}
                                </span>
                                {ap && (
                                  <span className="text-xs text-muted-foreground">
                                    · {ap.seccion}
                                  </span>
                                )}
                                <Badge variant={CONFIANZA[a.confianza].badge}>
                                  {CONFIANZA[a.confianza].texto}
                                </Badge>
                                {a.ocupado && <Badge variant="danger">Reemplaza lo escrito</Badge>}
                              </span>
                              <span className="mt-1.5 block whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                                {a.texto}
                              </span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}

              {reparto.sin_ubicar.length > 0 && (
                <div className="mt-4 rounded-lg border border-amber-400/40 p-3">
                  <h3 className="text-xs font-semibold text-amber-600">
                    Del proyecto, esto no encaja en ningún apartado del formato
                  </h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-muted-foreground">
                    {reparto.sin_ubicar.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Revísalo: o va en una tabla del formulario, o el formato oficial no lo
                    contempla.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
