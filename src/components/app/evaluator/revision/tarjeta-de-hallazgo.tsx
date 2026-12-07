'use client';

/**
 * Una observación del requerimiento, con la forma del prototipo de César
 * (alexia-evaluacion-requerimientos, 27/11/2026): cerrada se ve su
 * prioridad, dónde está y una frase; «Ver detalle y editar» abre el texto
 * observado junto a la observación y su consecuencia, la propuesta de
 * mejora con sus versiones y, al final, las fuentes y el estado de
 * revisión. Lo que el prototipo no tenía y A-LexIA sí (precedentes con su
 * frase textual, criterios que se contradicen, posible nulidad, contraste)
 * va en esas mismas partes.
 */
import { BookOpen, ChevronRight, Gavel, History, MapPin, Pencil, RotateCcw, ShieldCheck, Trash2, UserRound, Users } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Mejora } from '@/lib/evaluacion/mejora/tipos';
import type { HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { NOMBRE_VEREDICTO, type ContrasteDeObservacion } from '@/lib/evaluacion/requerimiento/observaciones';
import { permiteLoObservado } from '@/lib/evaluacion/requerimiento/discrepancias';
import { controlPorId } from '@/lib/evaluacion/requerimiento/indice-maestro';
import { CriteriosOpuestos } from './criterios-opuestos';
import { InsigniaVeredicto, MejoraDelHallazgo } from '../version-mejorada';
import { NOMBRE_CATEGORIA, NOMBRE_SOLICITUD, SEVERIDAD } from './bloques';

export type HallazgoEnPantalla = HallazgoDeAuditoria & {
  editado?: boolean;
  contraste?: ContrasteDeObservacion;
};

const NO = 'No corresponde';

/** «Pág. 26 · Cap. CONDICIONES · Numeral 3.3 · Literal f)», sin lo que no corresponde. */
export function ubicacionLegible(h: Pick<HallazgoDeAuditoria, 'ubicacion' | 'ubicacion_detalle'>): string {
  const d = h.ubicacion_detalle;
  if (!d) return h.ubicacion;
  const partes = [
    d.pagina !== NO && (/^\d/.test(d.pagina) ? `Pág. ${d.pagina}` : d.pagina),
    d.capitulo !== NO && d.capitulo,
    d.numeral !== NO && `Numeral ${d.numeral}`,
    d.literal !== NO && `Literal ${d.literal}`,
  ].filter(Boolean);
  return partes.length ? partes.join(' · ') : h.ubicacion;
}

/** La primera oración del fundamento: el resumen de la tarjeta cerrada. */
export function primeraOracion(t: string): string {
  const limpio = t.replace(/\s+/g, ' ').trim();
  const fin = limpio.search(/(?<=[a-záéíóúñ)»%\d]\.)\s+(?=[A-ZÁÉÍÓÚÑ¿«])/);
  const oracion = fin > 0 ? limpio.slice(0, fin) : limpio;
  return oracion.length > 260 ? `${oracion.slice(0, 257).trimEnd()}…` : oracion;
}

export function TarjetaDeHallazgo({
  h,
  numero,
  seleccionado,
  onSeleccionar,
  abierto,
  onAlternar,
  mejora,
  evaluacionId,
  origenDoc,
  onCambioMejora,
  onEditar,
  onDeshacer,
  version,
  onVersiones,
}: {
  h: HallazgoEnPantalla;
  numero: number;
  seleccionado: boolean;
  onSeleccionar: (v: boolean) => void;
  abierto: boolean;
  onAlternar: () => void;
  mejora?: Mejora;
  evaluacionId: string;
  origenDoc: 'docx' | 'pdf';
  onCambioMejora: (m: Mejora) => void;
  onEditar: () => void;
  /** Borra la observación propia, o vuelve al texto original de la IA. */
  onDeshacer?: () => void;
  /** La versión de la propuesta editada, si se editó. */
  version?: number;
  onVersiones?: () => void;
}) {
  const meta = SEVERIDAD[h.severidad];
  const manual = h.origen === 'manual';
  const control = controlPorId(h.control);
  const precedentes = (h.fundamento_normativo ?? []).filter((f) => f.articulo && f.articulo.length > 40);
  const normas = (h.fundamento_normativo ?? []).filter((f) => !f.articulo || f.articulo.length <= 40);
  const idDetalle = `detalle-${h.id}`;

  return (
    <Card id={`obs-${h.id}`} className={cn('overflow-hidden transition-shadow', seleccionado && 'ring-2 ring-brand-400/60')}>
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-semibold', meta.pastilla)}>{meta.nombre}</span>
              <span className="text-[12px] text-muted-foreground">
                {control ? `${control.id} · ${control.nombre}` : (NOMBRE_CATEGORIA[h.categoria] ?? h.categoria)}
              </span>
              <span className="text-[11px] text-muted-foreground">· N.° {numero}</span>
              {h.omision && (
                <Badge variant="danger" className="text-[10px]">
                  Omitido
                </Badge>
              )}
              {manual && (
                <Badge variant="secondary" className="text-[10px]">
                  <UserRound className="h-2.5 w-2.5" /> Tuya
                </Badge>
              )}
              {!!h.discrepancias?.length && (
                <Badge variant="warning" className="text-[10px]">
                  {h.discrepancias.some(permiteLoObservado)
                    ? 'El criterio aplicable lo permite'
                    : h.discrepancias.some((d) => !d.aplicable)
                      ? 'Criterio no uniforme'
                      : 'Criterios que se contradicen'}
                </Badge>
              )}
              {h.posible_nulidad && (
                <Badge variant="danger" className="text-[10px]">
                  Posible vicio de nulidad
                </Badge>
              )}
              {mejora && <InsigniaVeredicto veredicto={mejora.veredicto} />}
            </div>
            <h3 className="text-[16px] font-semibold leading-snug">{h.titulo}</h3>
          </div>
          <label
            className={cn(
              'flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[12px] transition-colors',
              seleccionado ? 'border-brand-400 bg-brand-50 text-brand-800 dark:bg-brand-950/40 dark:text-brand-200' : 'border-border text-muted-foreground hover:border-brand-300',
            )}
          >
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand-600"
              checked={seleccionado}
              onChange={(e) => onSeleccionar(e.target.checked)}
              aria-label={`Incluir en Word la observación N.° ${numero}`}
            />
            <span className="hidden sm:inline">Incluir en Word</span>
            <span className="sm:hidden">Word</span>
          </label>
        </div>

        <div className="mt-3 border-l-2 border-border pl-3">
          <p className="text-[11px] text-muted-foreground">Ubicación en el documento</p>
          <p className="mt-0.5 flex items-start gap-1 text-[13px] text-foreground/85">
            <MapPin className="mt-[3px] h-3 w-3 shrink-0 text-muted-foreground" />
            {ubicacionLegible(h)}
          </p>
        </div>
      </div>

      <p className="border-t border-border px-4 py-3 text-[13.5px] leading-relaxed text-foreground/85 sm:px-5">{primeraOracion(h.descripcion)}</p>

      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierto}
        aria-controls={idDetalle}
        className="flex w-full items-center gap-1.5 border-t border-border px-4 py-2.5 text-left text-[13px] font-semibold text-brand-700 hover:bg-secondary/40 dark:text-brand-400 sm:px-5"
      >
        <ChevronRight className={cn('h-3.5 w-3.5 transition-transform', abierto && 'rotate-90')} />
        Ver detalle y editar
      </button>

      {abierto && (
        <div id={idDetalle} className="space-y-4 border-t border-border bg-secondary/20 px-4 py-4 sm:px-5">
          <div className="grid gap-3 lg:grid-cols-2">
            <section>
              <h4 className="mb-1.5 text-[12px] font-semibold">Texto observado</h4>
              <blockquote className="rounded-lg border border-border border-l-2 border-l-slate-400 bg-background px-3 py-2.5 text-[13px] leading-relaxed text-foreground/85">
                {h.extracto_literal.replace(/^\(omisi[óo]n\)\s*/i, '') || 'No hay texto: es algo que falta en el requerimiento.'}
              </blockquote>
            </section>
            <section className={cn('rounded-lg border-l-4 bg-background px-3 py-2.5', meta.borde)}>
              <h4 className="mb-1.5 text-[12px] font-semibold">Observación y consecuencia</h4>
              <p className="text-[13px] leading-relaxed text-foreground/90">{h.descripcion}</p>
              {h.competencia && (
                <p className="mt-2 flex items-start gap-1.5 text-[12.5px] leading-relaxed text-foreground/80">
                  <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span>
                    <span className="font-medium">Efecto en la competencia:</span> {h.competencia}
                  </span>
                </p>
              )}
            </section>
          </div>

          {h.posible_nulidad && (
            <div className="rounded-lg border border-red-200 bg-red-50/50 px-3 py-2.5 dark:border-red-900 dark:bg-red-950/20">
              <p className="mb-1 flex items-center gap-1 text-[12px] font-semibold text-red-800 dark:text-red-300">
                <Gavel className="h-3.5 w-3.5" /> Posible vicio de nulidad
              </p>
              <dl className="space-y-0.5 text-[13px] leading-relaxed text-foreground/90">
                {(
                  [
                    ['Disposición', h.posible_nulidad.disposicion],
                    ['Acto afectado', h.posible_nulidad.acto],
                    ['Incidencia', h.posible_nulidad.incidencia],
                  ] as const
                ).map(([etiqueta, valor]) => (
                  <div key={etiqueta}>
                    <dt className="inline font-medium">{etiqueta}:</dt> <dd className="inline">{valor}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-1.5 text-[11.5px] text-muted-foreground">Lo evalúa la autoridad competente (artículo 70 de la Ley N° 32069).</p>
            </div>
          )}

          {mejora ? (
            <MejoraDelHallazgo id={evaluacionId} mejora={mejora} origen={origenDoc} onCambio={onCambioMejora} />
          ) : (
            <section>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[12px] font-semibold">
                  Propuesta de mejora
                  {h.solicitud && <span className="ml-1.5 font-normal text-muted-foreground">· Se solicita {NOMBRE_SOLICITUD[h.solicitud].toLowerCase()}</span>}
                </h4>
                <span className="text-[11px] text-muted-foreground">
                  {manual ? 'Tuya' : version ? `Editada · v${version}` : 'Propuesta de A-LexIA'}
                </span>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-[13px] leading-relaxed text-foreground/90 dark:border-emerald-900 dark:bg-emerald-950/20">
                {h.recomendacion}
              </div>
            </section>
          )}

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={onEditar}>
              <Pencil className="h-3.5 w-3.5" /> {manual ? 'Editar' : 'Editar propuesta'}
            </Button>
            {onVersiones && (
              <Button size="sm" variant="ghost" onClick={onVersiones}>
                <History className="h-3.5 w-3.5" /> Ver versiones
              </Button>
            )}
            {onDeshacer && (
              <Button size="sm" variant="ghost" onClick={onDeshacer} className={manual ? 'text-red-700 hover:text-red-800' : ''}>
                {manual ? <Trash2 className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
                {manual ? 'Eliminar' : 'Volver al texto de A-LexIA'}
              </Button>
            )}
          </div>

          <CriteriosOpuestos discrepancias={h.discrepancias} enObservacion />
          {h.contraste?.discrepancia && <CriteriosOpuestos discrepancias={[h.contraste.discrepancia]} enObservacion />}

          <details className="group rounded-lg border border-border bg-background">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2.5 text-[13px] font-medium">
              <ChevronRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" />
              Ver fuentes y estado de revisión
            </summary>
            <div className="space-y-3 border-t border-border px-3 py-3">
              <p className="flex items-start gap-1.5 text-[12.5px] leading-relaxed">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span>
                  <span className="font-semibold">Estado: </span>
                  {h.contraste
                    ? `${NOMBRE_VEREDICTO[h.contraste.veredicto]}. ${h.contraste.explicacion}`
                    : precedentes.length > 0
                      ? 'Contrastada con la Biblioteca Normativa. Verifica la vigencia de las fuentes y su aplicación al caso.'
                      : manual
                        ? 'Pendiente de contraste. Usa «Editar» para contrastarla con A-LexIA.'
                        : 'Sin precedente de la biblioteca: se apoya en la norma. Verifica su aplicación al caso.'}
                </span>
              </p>
              {normas.length > 0 && (
                <div>
                  <p className="mb-1 flex items-center gap-1 text-[12px] font-semibold">
                    <BookOpen className="h-3.5 w-3.5" /> Norma
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {normas.map((f, i) => (
                      <Badge key={i} variant="outline" className="text-[11px]">
                        {f.norma}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {precedentes.length > 0 && (
                <div>
                  <p className="mb-1 text-[12px] font-semibold">Precedentes de la biblioteca</p>
                  <ul className="space-y-1.5">
                    {precedentes.map((f, i) => {
                      const doc = h.fuentes?.find((x) => x.numero === f.norma);
                      return (
                        <li key={i} className="text-[12.5px] leading-relaxed text-foreground/85">
                          {doc ? (
                            <a href={`/biblioteca/documento/${doc.documentId}`} target="_blank" rel="noreferrer" className="font-semibold underline-offset-2 hover:underline">
                              {f.norma}
                            </a>
                          ) : (
                            <span className="font-semibold">{f.norma}</span>
                          )}{' '}
                          — {f.articulo}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                La prioridad se asigna por la consecuencia y la evidencia disponible. No determina por sí sola una nulidad ni un incumplimiento legal.
                {h.tambien && h.tambien.length > 0 && ` También relacionada con los controles ${h.tambien.join(', ')}.`}
              </p>
            </div>
          </details>
        </div>
      )}
    </Card>
  );
}
