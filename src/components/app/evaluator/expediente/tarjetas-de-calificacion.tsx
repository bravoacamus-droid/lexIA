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

/** «Evaluación individual de las contrataciones (n)». */
export function ContratacionesEvaluadas({ lista }: { lista: ContratacionEvaluada[] }) {
  return (
    <section aria-label="Evaluación individual de las contrataciones">
      <h4 className="text-[14px] font-semibold">Evaluación individual de las contrataciones ({lista.length})</h4>
      <ol className="mt-2.5 space-y-3">
        {lista.map((c) => {
          const consorcio = c.participacion < 100;
          return (
            <li key={c.n} className={cn('rounded-xl border bg-card px-4 py-3.5', c.estado === 'no_computa' ? 'border-red-200 dark:border-red-900/60' : 'border-border')}>
              <div className="flex items-start gap-3">
                <Numero n={c.n} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-[14.5px] font-semibold leading-snug">
                        <Landmark aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
                        {c.cliente || 'Cliente no identificado'}
                      </p>
                      <p className="mt-0.5 text-[13px] text-muted-foreground">{[c.folios, c.especialidad ? `${c.especialidad} (RD N° 0016-2025-EF/54.01)` : '', c.documentoDeCierre].filter(Boolean).join(' · ')}</p>
                    </div>
                    <Estado estado={c.estado} sinObservacion={c.observaciones.length === 0} />
                  </div>
                  <p className="mt-2 text-[13.5px] tabular-nums">
                    <span className="font-semibold">Monto que consta: {c.montoQueConsta === null ? 'sin monto' : soles(c.montoQueConsta)}</span>
                    {consorcio && <> · Participación: {c.participacion} %</>}
                    {' · '}Declarado: {soles(c.montoDeclarado)}
                    {' · '}
                    <span className="font-semibold">Importe acreditado: {soles(c.importe)}</span>
                  </p>
                  {c.objeto && <p className="mt-1 text-pretty text-[13.5px] leading-relaxed text-foreground/85">{c.objeto}</p>}
                  {c.observaciones.length > 0 && (
                    <ul className="mt-2 space-y-1.5 border-t border-border pt-2 text-pretty text-[13.5px] leading-relaxed">
                      {c.observaciones.map((o, i) => (
                        <li key={i}>
                          <span className="font-semibold">Observación: </span>
                          {o}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </li>
          );
        })}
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
