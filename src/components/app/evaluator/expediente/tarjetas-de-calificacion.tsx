'use client';

/**
 * Un contrato y un certificado por tarjeta (César, doc 27, 21/12/2026): en
 * un solo párrafo «toda la evaluación se encuentra desordenada». Siguen sus
 * modelos: la cabecera con los montos o los meses, y cada pieza con su
 * entidad, folios, importe, observación y estado.
 */
import { CalendarDays, Coins, FileText, Landmark } from 'lucide-react';
import type { CertificadoEvaluado, ContratacionEvaluada, EstadoDeLaPieza, FichaRequisito } from '@/lib/evaluacion/etapas';
import { cn } from '@/lib/utils';
import { Pastilla } from './piezas';

const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const meses = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} ${n === 1 ? 'mes' : 'meses'}`;

const TONO: Record<EstadoDeLaPieza, 'cumple' | 'revision_humana' | 'no_cumple'> = { computa: 'cumple', por_verificar: 'revision_humana', no_computa: 'no_cumple' };

function Estado({ estado, sinObservacion }: { estado: EstadoDeLaPieza; sinObservacion?: boolean }) {
  const texto = estado === 'computa' ? (sinObservacion ? 'Sin observación' : 'Validado') : estado === 'por_verificar' ? 'Por verificar' : 'No computa';
  return (
    <Pastilla tono={TONO[estado]} className="shrink-0">
      {texto}
    </Pastilla>
  );
}

function Numero({ n }: { n: string | number }) {
  return (
    <span aria-hidden className="inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md bg-secondary px-1.5 text-[13px] font-semibold tabular-nums text-muted-foreground">
      {n}
    </span>
  );
}

function Cifra({ etiqueta, valor, icono: Icono }: { etiqueta: string; valor: string; icono: typeof Coins }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Icono aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.6} />
      <div>
        <p className="text-[12.5px] text-muted-foreground">{etiqueta}</p>
        <p className="text-[16px] font-semibold tabular-nums">{valor}</p>
      </div>
    </div>
  );
}

/** Exigido, declarado y computable, como en la cabecera del modelo. */
export function MontosDeLaExperiencia({ m }: { m: NonNullable<FichaRequisito['montosDeLaExperiencia']> }) {
  return (
    <div className="grid divide-y divide-border rounded-xl border border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      <Cifra etiqueta="Monto exigido" valor={m.exigido ? soles(m.exigido) : 'No se leyó'} icono={Coins} />
      <Cifra etiqueta="Monto declarado" valor={soles(m.declarado)} icono={Coins} />
      <Cifra etiqueta="Monto computable" valor={soles(m.computable)} icono={FileText} />
    </div>
  );
}

/** El borde de la izquierda deja ver de un vistazo cuál computa y cuál no. */
const BORDE: Record<EstadoDeLaPieza, string> = { computa: 'border-l-emerald-500', por_verificar: 'border-l-amber-500', no_computa: 'border-l-red-500' };

/**
 * «Evaluación individual de las contrataciones (n)». Cada una con su
 * cabecera, sus montos en cuadro y sus propias observaciones (César,
 * 22/12/2026: «cada contrato evaluado debe estar separado»).
 */
export function ContratacionesEvaluadas({ lista }: { lista: ContratacionEvaluada[] }) {
  const cuantas = (e: EstadoDeLaPieza) => lista.filter((c) => c.estado === e).length;
  const resumen = [
    [cuantas('computa'), 'computa', 'computan'],
    [cuantas('por_verificar'), 'por verificar', 'por verificar'],
    [cuantas('no_computa'), 'no computa', 'no computan'],
  ] as const;
  return (
    <section aria-label="Evaluación individual de las contrataciones">
      <h4 className="text-[15px] font-semibold">Evaluación individual de las contrataciones ({lista.length})</h4>
      <p className="mt-0.5 text-[13px] text-muted-foreground">
        {resumen
          .filter(([n]) => n > 0)
          .map(([n, uno, varios]) => `${n} ${n === 1 ? uno : varios}`)
          .join(' · ')}
      </p>
      <ol className="mt-3 space-y-4">
        {lista.map((c) => (
          <li key={c.n} className={cn('overflow-hidden rounded-xl border border-l-4 border-border bg-card', BORDE[c.estado])}>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-border bg-secondary/50 px-4 py-2.5">
              <p className="flex min-w-0 items-center gap-2.5 text-[14.5px] font-semibold leading-snug">
                <Landmark aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
                <span className="min-w-0 break-words">
                  Contratación {c.n}
                  {c.cliente ? ` · ${c.cliente}` : ''}
                </span>
              </p>
              <Estado estado={c.estado} sinObservacion={c.observaciones.length === 0} />
            </div>
            <div className="space-y-3 px-4 py-3.5">
              {c.objeto && <p className="text-pretty text-[13.5px] leading-relaxed">{c.objeto}</p>}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-4">
                {(
                  [
                    ['Declarado', soles(c.montoDeclarado)],
                    ['Consta en sus documentos', c.montoQueConsta === null ? 'Sin monto' : soles(c.montoQueConsta)],
                    ['Participación', `${c.participacion} %`],
                    ['Importe acreditado', c.importe === null ? '—' : soles(c.importe)],
                  ] as const
                ).map(([etiqueta, valor]) => (
                  <div key={etiqueta}>
                    <dt className="text-[12px] text-muted-foreground">{etiqueta}</dt>
                    <dd className={cn('text-[14px] tabular-nums', etiqueta === 'Importe acreditado' ? 'font-bold' : 'font-medium')}>{valor}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-[13px] text-muted-foreground">{[c.folios, c.especialidad ? `${c.especialidad} (RD N° 0016-2025-EF/54.01)` : '', c.documentoDeCierre].filter(Boolean).join(' · ')}</p>
              {c.observaciones.length > 0 && (
                <div className="rounded-lg bg-secondary/40 px-3.5 py-2.5">
                  <p className="text-[12.5px] font-semibold text-muted-foreground">{c.observaciones.length === 1 ? 'Observación' : 'Observaciones'}</p>
                  <ul className={cn('mt-1 space-y-1.5 text-pretty text-[13.5px] leading-relaxed', c.observaciones.length > 1 && 'list-disc pl-4')}>
                    {c.observaciones.map((o, i) => (
                      <li key={i}>{o.charAt(0).toUpperCase() + o.slice(1)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** «Evaluación individual de certificados y constancias (n)», dentro de cada profesional. */
export function CertificadosEvaluados({ lista, exigidos, acreditados }: { lista: CertificadoEvaluado[]; exigidos?: number; acreditados?: number }) {
  return (
    <section aria-label="Evaluación individual de certificados y constancias">
      <h5 className="text-[13px] font-semibold text-muted-foreground">Evaluación individual de certificados y constancias ({lista.length})</h5>
      <ol className="mt-2 space-y-2.5">
        {lista.map((x, i) => (
          <li key={i} className={cn('rounded-lg border px-3.5 py-3', x.estado === 'no_computa' ? 'border-red-200 bg-red-50/40 dark:border-red-900/60 dark:bg-red-950/10' : 'border-border bg-card')}>
            <div className="flex items-start gap-3">
              <Numero n={String(i + 1).padStart(2, '0')} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <p className="text-[14px] font-semibold leading-snug">{x.empleador || 'Emisor no identificado'}</p>
                  <Estado estado={x.estado} sinObservacion={!x.motivo} />
                </div>
                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[12.5px] text-muted-foreground">
                  {x.folio && <span>Folio {x.folio}</span>}
                  {x.cargo && <span>Cargo: {x.cargo}</span>}
                  {(x.desde || x.hasta) && (
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays aria-hidden className="h-3.5 w-3.5" strokeWidth={1.6} />
                      {x.desde || '¿?'} – {x.hasta || '¿?'}
                    </span>
                  )}
                  {x.emitido && <span>Emitido: {x.emitido}</span>}
                  {x.estado !== 'no_computa' && x.meses > 0 && <span>{meses(x.meses)}</span>}
                </p>
                {x.obra && <p className="mt-1 text-pretty text-[13px] leading-relaxed text-foreground/85">{x.obra}</p>}
                {x.motivo && (
                  <p className="mt-1.5 text-pretty text-[13px] leading-relaxed">
                    <span className="font-semibold">{x.estado === 'no_computa' ? 'Por qué no computa: ' : 'Qué verificar: '}</span>
                    {x.motivo}
                  </p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
      {typeof exigidos === 'number' && typeof acreditados === 'number' && (
        <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-secondary/60 px-3.5 py-2.5 text-[13.5px]">
          <span>
            Experiencia acreditada: <span className="font-semibold tabular-nums">{meses(acreditados)}</span>
          </span>
          <span>
            Experiencia exigida: <span className="font-semibold tabular-nums">{meses(exigidos)}</span>
          </span>
        </p>
      )}
    </section>
  );
}
