'use client';

/**
 * El quinto paso: qué falta, qué no cuadra y con qué fichas se hizo
 * (prototipo de César, 14/12/2026). Antes había que bajar hasta el final de
 * un documento larguísimo para encontrar la revisión.
 *
 * Aquí no se calcula nada nuevo: lo pendiente sale del mismo índice, los
 * topes del servidor y los avisos de ruta de las reglas de las fichas.
 */
import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowRight, Check, ChevronRight, CircleCheck, Eye, FileDown, ListChecks, Loader2, Send, TriangleAlert, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Aviso } from '@/lib/generadores/ensamblador';
import type { GrupoIndice } from '@/lib/generadores/indice';
import { NOMBRE_DE_FUENTE, type Fuente } from '@/lib/generadores/fichas/expediente';
import { alertasDeRuta, fuentesDe, fuentesPendientes } from '@/lib/generadores/fichas/reglas';
import type { Expediente } from '@/lib/generadores/fichas/tipos';
import { reparoDelMotivo, type ApartadoFuera } from '@/lib/generadores/fuera-del-documento';
import { ListaDeFuera } from '../fuera-del-documento';
import { AvisoDeRuta } from './paso-clasificacion';
import { Nota, Panel } from './piezas';

const ROTULO = {
  total: 'Cubre todo',
  parcial: 'Cubre una parte',
  sin_coincidencia: 'Sin coincidencia',
  no_corresponde: 'No corresponde',
  pendiente: 'Pendiente',
} as const;

const fecha = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));

export function PasoRevision({
  expediente: ex,
  indice,
  resumen,
  huecos,
  avisos,
  status,
  fuera,
  vistaPrevia,
  ocupado,
  descargando,
  onIr,
  onPaso,
  onIncluir,
  onMotivo,
  onVer,
  onDescargar,
  onStatus,
}: {
  expediente: Expediente;
  indice: GrupoIndice[];
  resumen: { total: number; completas: number; pendientes: number };
  /** Todo lo que falta, también lo que la redacción dejó por precisar: la misma lista que el borrador. */
  huecos: Array<{ grupo: string; etiqueta: string; ancla: string }>;
  avisos: Aviso[];
  status: string;
  /** Lo «de corresponder» que se descartó, con su motivo. */
  fuera: ApartadoFuera[];
  /** El documento como saldrá, en Markdown. Vacío mientras se pide. */
  vistaPrevia: string;
  ocupado: boolean;
  descargando: boolean;
  /** Lleva a un apartado del borrador. */
  onIr: (raiz: string, ancla: string) => void;
  onPaso: (paso: number) => void;
  onIncluir: (condicion: string) => void;
  onMotivo: (condicion: string, motivo: string) => void;
  onVer: () => void;
  onDescargar: () => void;
  onStatus: (s: 'draft' | 'review') => void;
}) {
  const [viendo, setViendo] = useState(false);
  const [todos, setTodos] = useState(false);
  const porGrupo = new Map<string, typeof huecos>();
  for (const h of huecos) porGrupo.set(h.grupo, [...(porGrupo.get(h.grupo) ?? []), h]);
  const faltan = indice.filter((g) => porGrupo.has(g.id));
  const visibles = todos ? faltan : faltan.slice(0, 6);
  const errores = avisos.filter((a) => a.nivel === 'error');
  const advertencias = avisos.filter((a) => a.nivel === 'advertencia');
  const ruta = alertasDeRuta(ex);
  const graves = errores.length + ruta.filter((a) => a.nivel === 'critico').length;
  const avance = resumen.total > 0 ? Math.round((resumen.completas / resumen.total) * 100) : 0;
  const items = ex.items.filter((x) => x.nombre.trim());
  // «Aún no se define» está escrito, pero no es un motivo.
  const esperaMotivo = (f: ApartadoFuera) => !f.motivo || !!reparoDelMotivo(f.motivo);
  const sinMotivo = fuera.filter(esperaMotivo).length;
  const entregado = status === 'review' || status === 'final';

  return (
    <div className="space-y-5">
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0 flex-1 basis-72">
            <h2 className="text-xl font-bold tracking-tight">
              {entregado
                ? 'Listo para la DEC'
                : graves > 0
                  ? 'Hay puntos por corregir antes de enviarlo'
                  : huecos.length > 0
                    ? huecos.length === 1 ? 'Falta 1 dato por completar' : `Faltan ${huecos.length} datos por completar`
                    : 'El documento está completo'}
            </h2>
            <p className="mt-1 text-[14.5px] text-muted-foreground">
              Puedes descargarlo en cualquier momento. Lo que falte sale marcado en el Word.
            </p>
            <div className="mt-4 max-w-md">
              <div className="h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={avance} aria-valuemin={0} aria-valuemax={100} aria-label="Avance del documento">
                <div className="h-full rounded-full bg-generar-500 transition-[width]" style={{ width: `${avance}%` }} />
              </div>
              <p className="mt-1.5 text-[13px] tabular-nums text-muted-foreground">
                {resumen.completas} de {resumen.total} datos del formato
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                onVer();
                setViendo(true);
              }}
            >
              <Eye className="h-4 w-4" />
              Ver documento
            </Button>
            <Button onClick={onDescargar} disabled={descargando}>
              {descargando ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              Descargar Word
            </Button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {entregado ? (
            <>
              <p className="flex items-center gap-2 text-[14px] font-medium text-generar-700 dark:text-generar-400">
                <CircleCheck className="h-5 w-5" />
                Marcado para revisión de la DEC
              </p>
              <Button variant="ghost" onClick={() => onStatus('draft')} disabled={ocupado}>
                <Undo2 className="h-4 w-4" />
                Volver a borrador
              </Button>
            </>
          ) : (
            <>
              <p className="max-w-xl text-pretty text-[13.5px] text-muted-foreground">
                {huecos.length + graves > 0
                  ? 'Puedes marcarlo aunque falten datos: la DEC verá lo pendiente en el documento.'
                  : 'Márcalo cuando el área usuaria termine. A-LexIA no lo envía: descarga el Word y compártelo.'}
              </p>
              <Button variant="outline" onClick={() => onStatus('review')} disabled={ocupado}>
                <Send className="h-4 w-4" />
                Listo para revisión de la DEC
              </Button>
            </>
          )}
        </div>
      </Panel>

      {(ruta.length > 0 || errores.length > 0 || advertencias.length > 0) && (
        <section className="space-y-3" aria-label="Avisos">
          {errores.map((a, i) => (
            <Nota key={`e${i}`} icono={TriangleAlert} tono="rojo">
              <p className="font-semibold">{a.mensaje}</p>
              <p className="mt-0.5 text-xs opacity-75">{a.fundamento}</p>
            </Nota>
          ))}
          {ruta.map((a) => (
            <AvisoDeRuta key={`${a.control}-${a.titulo}`} alerta={a}>
              <Button
                variant="link"
                size="sm"
                className="mt-1 h-auto px-0 text-[13px]"
                onClick={() => onPaso({ clasificacion: 0, necesidad: 1, verificacion: 2 }[a.paso])}
              >
                Ir a {{ clasificacion: 'clasificación', necesidad: 'necesidad', verificacion: 'verificación' }[a.paso]}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </AvisoDeRuta>
          ))}
          {advertencias.map((a, i) => (
            <Nota key={`a${i}`} icono={TriangleAlert} tono="ambar">
              {a.mensaje}
            </Nota>
          ))}
        </section>
      )}

      {faltan.length > 0 && (
        <Panel>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <ListChecks className="h-[18px] w-[18px] text-brand-600 dark:text-brand-400" />
            Por completar
          </h2>
          <ul className="mt-3 divide-y divide-border">
            {visibles.map((g) => (
              <li key={`${g.id}-${g.numero}`}>
                <button
                  type="button"
                  onClick={() => onIr(g.raiz, porGrupo.get(g.id)?.[0].ancla || g.ancla)}
                  className="group flex w-full items-center gap-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] font-medium">{g.numero ? `${g.numero} ${g.titulo}` : g.titulo}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">
                      {porGrupo.get(g.id)?.map((h) => h.etiqueta).join(', ')}
                    </span>
                  </span>
                  <span className="shrink-0 text-[13px] font-semibold text-brand-600 group-hover:underline dark:text-brand-400">Completar</span>
                </button>
              </li>
            ))}
          </ul>
          {faltan.length > 6 && (
            <Button variant="link" size="sm" className="mt-2 h-auto px-0" onClick={() => setTodos((v) => !v)}>
              {todos ? 'Ver menos' : `Ver los ${faltan.length} apartados`}
            </Button>
          )}
        </Panel>
      )}

      {fuera.length > 0 && (
        <Panel>
          <details className="group">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 [&::-webkit-details-marker]:hidden">
              <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden />
              <span className="text-base font-semibold">Fuera del documento ({fuera.length})</span>
              <span className="text-[13px] text-muted-foreground">
                {sinMotivo === 0 ? 'Todos con su motivo' : sinMotivo === 1 ? '1 sin motivo' : `${sinMotivo} sin motivo`}
              </span>
            </summary>
            <p className="mb-1 mt-2 max-w-2xl text-pretty text-[13.5px] text-muted-foreground">
              Anota por qué no corresponde cada uno: quien revise sabrá que se descartó y no que se olvidó. No sale en el Word.
            </p>
            {/* Primero los que esperan su motivo. */}
            <ListaDeFuera fuera={[...fuera].sort((a, b) => Number(esperaMotivo(b)) - Number(esperaMotivo(a)))} onIncluir={onIncluir} onMotivo={onMotivo} />
          </details>
        </Panel>
      )}

      {items.length > 0 && (
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Fichas verificadas</h2>
            <Button variant="link" size="sm" className="h-auto px-0" onClick={() => onPaso(2)}>
              Abrir la verificación
            </Button>
          </div>
          <div className="-mx-5 mt-3 overflow-x-auto px-5 sm:-mx-7 sm:px-7">
            <table className="w-full min-w-[640px] text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-border text-[13px] text-muted-foreground">
                  <th scope="col" className="py-2 pr-4 font-medium">Ítem</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Fuente</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Resultado</th>
                  <th scope="col" className="py-2 font-medium">Ficha o sustento</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border align-top">
                {items.flatMap((it) =>
                  fuentesDe(ex).map((f: Fuente, i) => {
                    const d = it.decisiones[f];
                    const si = d?.decision === 'total' || d?.decision === 'parcial';
                    return (
                      <tr key={`${it.id}-${f}`}>
                        <td className="max-w-[200px] py-2.5 pr-4 font-medium">{i === 0 ? it.nombre : <span className="sr-only">{it.nombre}</span>}</td>
                        <td className="py-2.5 pr-4">{NOMBRE_DE_FUENTE[f]}</td>
                        <td className="whitespace-nowrap py-2.5 pr-4">
                          <span className="inline-flex items-center gap-1.5">
                            {si && <Check className="h-4 w-4 text-generar-600 dark:text-generar-400" />}
                            {d ? ROTULO[d.decision] : fuentesPendientes(ex, it).includes(f) ? 'Pendiente' : 'No hace falta'}
                          </span>
                        </td>
                        <td className="py-2.5 text-muted-foreground">
                          {d?.ficha
                            ? [d.ficha.nombre, d.ficha.version && `versión ${d.ficha.version}`, d.ficha.resolucion].filter(Boolean).join(', ')
                            : d?.sustento}
                          {d && <span className="block text-xs">{fecha(d.fecha)}</span>}
                        </td>
                      </tr>
                    );
                  }),
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <Dialog open={viendo} onOpenChange={setViendo}>
        <DialogContent className="flex max-h-[90dvh] max-w-4xl flex-col gap-0 p-0">
          <DialogHeader className="border-b border-border px-6 py-4">
            <DialogTitle>Vista previa del documento</DialogTitle>
            <DialogDescription>El contenido es el del Word. Los cuadros y los tamaños se ven mejor allí.</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-10">
            {vistaPrevia ? (
              <div className="prose-lexia">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{vistaPrevia}</ReactMarkdown>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Preparando el documento…
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
