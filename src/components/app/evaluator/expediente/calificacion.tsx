'use client';

/**
 * Calificación por requisito y, dentro de cada uno, cada postor (César, doc
 * 26, 18/12/2026): «dentro de cada uno de estos requisitos recién deben
 * analizarse a cada postor, que sea ordenado, elegante, limpio y
 * profesional». Antes se veía un postor a la vez con todos sus requisitos,
 * y para comparar la experiencia de dos postores había que ir y volver.
 */
import { GRUPOS_DE_CALIFICACION, MOTIVO_EN_OBRAS, apartarPorObjeto, grupoDeCalificacion } from '@/lib/evaluacion/calificacion-por-requisito';
import type { FichaRequisito, ResultadoPostor } from '@/lib/evaluacion/etapas';
import { Ficha } from './etapa';
import { Integrantes, ResultadoDeEtapa } from './piezas';
import type { ResultadoEtapas } from './tipos';

const cuenta = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

function Resumen({ p }: { p: ResultadoPostor }) {
  const e = p.etapas.find((x) => x.etapa === 'calificacion');
  const n = (r: FichaRequisito['resultado']) => e?.fichas.filter((f) => f.resultado === r).length ?? 0;
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-balance text-[14.5px] font-semibold leading-snug">{p.postor}</p>
          <Integrantes postor={p} className="mt-0.5" />
        </div>
        <ResultadoDeEtapa etapa={e} className="shrink-0" />
      </div>
      {e && !e.omitida ? (
        <p className="text-[13px] text-muted-foreground">
          {[
            `${n('cumple')} de ${cuenta(e.fichas.length, 'requisito', 'requisitos')}`,
            n('subsanable') ? `${n('subsanable')} por subsanar` : '',
            n('no_cumple') ? `${n('no_cumple')} sin cumplir` : '',
            n('revision_humana') ? `${n('revision_humana')} por decidir` : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      ) : (
        <p className="text-[13px] text-muted-foreground">{e?.motivoOmision ?? 'No se calificó.'}</p>
      )}
      {e && !e.omitida && e.fundamento && e.resultado !== 'cumple' && <p className="text-pretty text-[13.5px] leading-relaxed">{e.fundamento}</p>}
      {e && e.subsanaciones.length > 0 && (
        <div className="rounded-lg bg-amber-50/70 px-3.5 py-2.5 dark:bg-amber-950/20">
          <p className="text-[13px] font-semibold text-amber-950 dark:text-amber-100">Lo que debe subsanar</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] leading-relaxed text-amber-950/90 dark:text-amber-100/90">
            {e.subsanaciones.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

export function CalificacionPorRequisito({ resultado }: { resultado: ResultadoEtapas }) {
  const { postores, bases, finales } = resultado;
  const calificados = postores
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
          Las capacidades del postor para ejecutar el contrato, requisito por requisito: en cada uno, lo que acredita cada postor.
        </p>
      </header>

      <ul aria-label="Resultado de cada postor" className="grid gap-3 md:grid-cols-2">
        {postores.map((p) => (
          <Resumen key={p.postor} p={p} />
        ))}
      </ul>

      {grupos.length === 0 && calificados.length === 0 && <p className="text-[14px] text-muted-foreground">Ningún postor llegó a la calificación.</p>}

      {grupos.map((g) => {
        let numero = 0;
        return (
          <section key={g.id} aria-labelledby={`grupo-${g.id}`} className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
            <header className="border-b border-border px-5 py-4">
              <h3 id={`grupo-${g.id}`} className="text-[17px] font-semibold leading-snug">
                {g.titulo}
              </h3>
              <p className="mt-0.5 text-[13px] text-muted-foreground">{cuenta(g.filas.length, 'postor', 'postores')}</p>
            </header>
            {g.filas.map(({ p, fichas }) => (
              <div key={p.postor} className="border-b border-border last:border-b-0">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 bg-secondary/40 px-5 py-2.5">
                  <h4 className="text-[14px] font-semibold">{p.postor}</h4>
                  <Integrantes postor={p} />
                </div>
                <ol className="divide-y divide-border">
                  {fichas.map((f) => (
                    <Ficha key={`${p.postor}-${f.id}-${f.requisito}`} numero={++numero} ficha={f} etapa="calificacion" postor={p} />
                  ))}
                </ol>
              </div>
            ))}
          </section>
        );
      })}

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
