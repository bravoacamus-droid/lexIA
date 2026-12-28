'use client';

/**
 * Calificación ordenada por requisito (César, doc 26, 18/12/2026: «dentro de
 * cada uno de estos requisitos recién deben analizarse a cada postor»), con
 * un postor a la vez, elegido arriba como en Admisión (César, video del
 * 21/12/2026): con los cuatro postores bajo cada requisito había que bajar
 * mucho y buscar dónde empezaba el que se quería ver.
 */
import { useRef } from 'react';
import { GRUPOS_DE_CALIFICACION, MOTIVO_EN_OBRAS, apartarPorObjeto, grupoDeCalificacion, type GrupoDeCalificacion } from '@/lib/evaluacion/calificacion-por-requisito';
import type { FichaRequisito, ResultadoPostor } from '@/lib/evaluacion/etapas';
import { objetoDelSustento } from '@/lib/evaluacion/sustento-del-documento';
import { cn } from '@/lib/utils';
import { Ficha } from './etapa';
import { ResultadoDeEtapa } from './piezas';
import type { ResultadoEtapas } from './tipos';

const cuenta = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Un tono sutil por grupo, para distinguir de un vistazo la experiencia del
 * postor de la formación o la experiencia del personal clave (César, video
 * del 21/12/2026: «un colorcito diferente… a fin de que se distinga»).
 */
const TONO: Record<GrupoDeCalificacion, string> = {
  capacidad_legal: 'border-l-slate-400 bg-slate-50/70 dark:bg-slate-900/40',
  experiencia_postor: 'border-l-sky-500 bg-sky-50/70 dark:bg-sky-950/30',
  formacion_academica: 'border-l-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30',
  experiencia_personal_clave: 'border-l-violet-500 bg-violet-50/70 dark:bg-violet-950/30',
  capacitacion_personal_clave: 'border-l-teal-500 bg-teal-50/70 dark:bg-teal-950/30',
  equipamiento: 'border-l-amber-500 bg-amber-50/70 dark:bg-amber-950/30',
  infraestructura: 'border-l-orange-500 bg-orange-50/70 dark:bg-orange-950/30',
  consorcio: 'border-l-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30',
  otros: 'border-l-zinc-400 bg-zinc-50/70 dark:bg-zinc-900/40',
};

function Resumen({ p, elegido, alElegir }: { p: ResultadoPostor; elegido: boolean; alElegir?: () => void }) {
  const e = p.etapas.find((x) => x.etapa === 'calificacion');
  const n = (r: FichaRequisito['resultado']) => e?.fichas.filter((f) => f.resultado === r).length ?? 0;
  const conteo =
    e && !e.omitida
      ? [
          `${n('cumple')} de ${cuenta(e.fichas.length, 'requisito', 'requisitos')}`,
          n('subsanable') ? `${n('subsanable')} por subsanar` : '',
          n('no_cumple') ? `${n('no_cumple')} sin cumplir` : '',
          n('revision_humana') ? `${n('revision_humana')} por decidir` : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : (e?.motivoOmision ?? 'No se calificó.');
  const integrantes = p.consorcio?.length ? p.consorcio.map((c) => `${c.nombre}${c.participacion ? ` (${c.participacion})` : ''}`).join(' · ') : '';
  const contenido = (
    <>
      <span className="flex w-full items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-balance text-[14.5px] font-semibold leading-snug">{p.postor}</span>
          {integrantes && <span className="mt-0.5 block text-xs text-muted-foreground">{integrantes}</span>}
        </span>
        <ResultadoDeEtapa etapa={e} className="shrink-0" />
      </span>
      <span className="block text-[13px] text-muted-foreground">{conteo}</span>
    </>
  );
  const caja = cn('flex w-full flex-col gap-2.5 rounded-xl border px-4 py-3.5 text-left transition-colors', elegido ? 'border-evaluar-500 bg-evaluar-50/70 dark:bg-evaluar-900/30' : 'border-border bg-card');
  return (
    <li className="flex">
      {alElegir ? (
        <button type="button" aria-pressed={elegido} onClick={alElegir} className={cn(caja, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', !elegido && 'hover:border-evaluar-400')}>
          {contenido}
        </button>
      ) : (
        <div className={caja}>{contenido}</div>
      )}
    </li>
  );
}

/** El fundamento de la etapa y lo que debe subsanar el postor elegido. */
function FundamentoDelPostor({ p }: { p: ResultadoPostor }) {
  const e = p.etapas.find((x) => x.etapa === 'calificacion');
  if (!e || e.omitida) return null;
  const fundamento = e.fundamento && e.resultado !== 'cumple' ? e.fundamento : '';
  if (!fundamento && e.subsanaciones.length === 0) return null;
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card px-5 py-4">
      {fundamento && <p className="text-pretty text-[14px] leading-relaxed">{fundamento}</p>}
      {e.subsanaciones.length > 0 && (
        <div className="rounded-lg bg-amber-50/70 px-3.5 py-2.5 dark:bg-amber-950/20">
          <p className="text-[13px] font-semibold text-amber-950 dark:text-amber-100">Lo que debe subsanar</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] leading-relaxed text-amber-950/90 dark:text-amber-100/90">
            {e.subsanaciones.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function CalificacionPorRequisito({ resultado, postor, alElegir }: { resultado: ResultadoEtapas; postor: string; alElegir: (p: string) => void }) {
  const { postores, bases, finales } = resultado;
  const elegido = postores.find((x) => x.postor === postor) ?? postores[0];
  const detalle = useRef<HTMLDivElement>(null);
  const elegir = (p: string) => {
    alElegir(p);
    // Si quien evalúa ya bajó, vuelve al comienzo del detalle del elegido.
    const caja = detalle.current;
    if (caja && caja.getBoundingClientRect().top < 0) caja.scrollIntoView({ block: 'start' });
  };
  const calificados = postores
    .filter((p) => p === elegido)
    .map((p) => ({ p, e: p.etapas.find((x) => x.etapa === 'calificacion') }))
    .filter((x): x is { p: ResultadoPostor; e: NonNullable<typeof x.e> } => !!x.e && !x.e.omitida);
  const grupos = GRUPOS_DE_CALIFICACION.map((g) => ({
    ...g,
    filas: calificados
      .map(({ p, e }) => ({ p, fichas: e.fichas.filter((f) => grupoDeCalificacion(f.requisito) === g.id) }))
      .filter((x) => x.fichas.length > 0),
  })).filter((g) => g.filas.length > 0);
  const clase = finales?.perfil?.clase;
  // Las evaluaciones anteriores al 18/12/2026 sí los calificaron: ahí se ven sus fichas.
  const yaCalificados = grupos.some((g) => g.id === 'equipamiento' || g.id === 'infraestructura');
  const apartadas = clase && !yaCalificados ? apartarPorObjeto(clase, bases.calificacion ?? []).apartadas : [];

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">Calificación</h2>
        <p className="mt-1 text-pretty text-[14px] leading-relaxed text-muted-foreground">
          Las capacidades del postor para ejecutar el contrato, requisito por requisito. Elige un postor para ver su calificación.
        </p>
      </header>

      <ul role="group" aria-label="Postor" className="grid gap-3 md:grid-cols-2">
        {postores.map((p) => (
          <Resumen key={p.postor} p={p} elegido={p === elegido} alElegir={postores.length > 1 ? () => elegir(p.postor) : undefined} />
        ))}
      </ul>

      {/* La clave por postor deja cada ficha cerrada o abierta como al entrar. */}
      <div key={elegido?.postor} ref={detalle} className="scroll-mt-20 space-y-5">
        {elegido && <FundamentoDelPostor p={elegido} />}
        {elegido && calificados.length === 0 && (
          <p className="text-[14px] text-muted-foreground">{elegido.etapas.find((x) => x.etapa === 'calificacion')?.motivoOmision ?? `${elegido.postor} no llegó a la calificación.`}</p>
        )}

        {grupos.map((g) => {
          let numero = 0;
          return (
            <section key={g.id} aria-labelledby={`grupo-${g.id}`} className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
              <header className={cn('border-b border-l-4 border-border px-5 py-3.5', TONO[g.id])}>
                <h3 id={`grupo-${g.id}`} className="text-[17px] font-semibold leading-snug">
                  {g.titulo}
                </h3>
              </header>
              {g.filas.map(({ p, fichas }) => (
                <div key={p.postor}>
                  <ol className="divide-y divide-border">
                    {fichas.map((f) => (
                      <Ficha key={`${p.postor}-${f.id}-${f.requisito}`} numero={++numero} ficha={f} etapa="calificacion" postor={p} objeto={objetoDelSustento(clase)} />
                    ))}
                  </ol>
                </div>
              ))}
            </section>
          );
        })}
      </div>

      {apartadas.length > 0 && (
        <section aria-label="Lo que no se califica" className="rounded-2xl border border-dashed border-border px-5 py-4">
          <h3 className="text-[14.5px] font-semibold">No se califica en esta contratación</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[13.5px] leading-relaxed">
            {apartadas.map((a, i) => (
              <li key={i}>{a.requisito}</li>
            ))}
          </ul>
          <p className="mt-2 text-[13px] text-muted-foreground">{MOTIVO_EN_OBRAS}</p>
        </section>
      )}
    </div>
  );
}
