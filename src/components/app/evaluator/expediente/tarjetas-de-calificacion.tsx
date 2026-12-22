'use client';

/**
 * Un contrato y un certificado por tarjeta (César, doc 27, 21/12/2026): en
 * un solo párrafo «toda la evaluación se encuentra desordenada». Siguen sus
 * modelos: la cabecera con los montos o los meses, y cada pieza con su
 * entidad, folios, importe, observación y estado.
 */
import { Calculator, CalendarDays, Coins, Landmark, MessageSquareText } from 'lucide-react';
import type { CertificadoEvaluado, ContratacionEvaluada, EstadoDeLaPieza, FichaRequisito } from '@/lib/evaluacion/etapas';
import { observacionesLegibles } from '@/lib/evaluacion/experiencia-legible';
import { cn } from '@/lib/utils';
import { Pastilla } from './piezas';

const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const meses = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} ${n === 1 ? 'mes' : 'meses'}`;

const TONO: Record<EstadoDeLaPieza, 'cumple' | 'subsanable' | 'no_cumple'> = { computa: 'cumple', por_verificar: 'subsanable', no_computa: 'no_cumple' };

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
    <div className="mt-3 grid divide-y divide-border border-t border-border pt-1 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:pt-2">
      <Cifra etiqueta="Monto exigido" valor={m.exigido ? soles(m.exigido) : 'No se leyó'} icono={Coins} />
      <Cifra etiqueta="Monto declarado" valor={soles(m.declarado)} icono={Coins} />
      <Cifra etiqueta="Monto computable" valor={soles(m.computable)} icono={Calculator} />
    </div>
  );
}

/** Una caja con su icono y su título, como las de la maqueta de César (22/12/2026). */
export function Bloque({ titulo, icono: Icono, children, className }: { titulo: string; icono: typeof Coins; children: React.ReactNode; className?: string }) {
  return (
    <section aria-label={titulo} className={cn('flex gap-3 rounded-xl border border-border bg-card px-4 py-3.5', className)}>
      <Icono aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.6} />
      <div className="min-w-0 flex-1">
        <h4 className="text-[14.5px] font-semibold leading-snug">{titulo}</h4>
        <div className="mt-1 text-pretty text-[14px] leading-relaxed">{children}</div>
      </div>
    </section>
  );
}

function Renglon({ icono: Icono, children }: { icono: typeof Coins; children: React.ReactNode }) {
  return (
    <div className="flex gap-2.5">
      <Icono aria-hidden className="mt-[3px] h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
      <div className="min-w-0 flex-1 text-pretty text-[13.5px] leading-relaxed">{children}</div>
    </div>
  );
}

/** «Monto del contrato · Participación · Importe», en un solo renglón. */
function montosDelContrato(c: ContratacionEvaluada): Array<[string, string]> {
  const total = c.montoDelContrato ?? c.montoQueConsta;
  const solo = c.participacion === 100;
  const acreditado = c.estado === 'computa' && c.importe !== null;
  return [
    ...(total && !(solo && Math.abs(total - c.montoDeclarado) <= 1) ? ([['Monto del contrato', soles(total)]] as Array<[string, string]>) : []),
    // Con el consorcio sin acreditar también vale 100: ahí lo dice la observación.
    ...(!solo ? ([['Participación', `${c.participacion} %`]] as Array<[string, string]>) : []),
    ...(!acreditado || Math.abs((c.importe ?? 0) - c.montoDeclarado) > 1 ? ([['Importe declarado', soles(c.montoDeclarado)]] as Array<[string, string]>) : []),
    ...(acreditado ? ([['Importe acreditado', soles(c.importe ?? 0)]] as Array<[string, string]>) : []),
  ];
}

/**
 * «Evaluación individual de las contrataciones (n)», una tarjeta por
 * contrato (César, 22/12/2026): entidad, número y folios; montos en un
 * renglón, y su observación. El objeto y el documento de cierre de las
 * observadas quedan a un clic: juntos volvían a ser un párrafo.
 */
export function ContratacionesEvaluadas({ lista }: { lista: ContratacionEvaluada[] }) {
  return (
    <section aria-label="Evaluación individual de las contrataciones">
      <h4 className="text-[16px] font-semibold tracking-tight">Evaluación individual de las contrataciones ({lista.length})</h4>
      <ol className="mt-3 space-y-3">
        {lista.map((c) => {
          const notas = observacionesLegibles(c);
          // El texto de antes guardaba solo los primeros 120 caracteres.
          const objeto = c.objeto.length >= 118 && c.objeto.length <= 120 ? `${c.objeto}…` : c.objeto;
          const mas = [objeto, c.especialidad ? `Subespecialidad: ${c.especialidad} (RD N° 0016-2025-EF/54.01).` : '', c.documentoDeCierre ? `Documento de cierre: ${c.documentoDeCierre.replace(/\.$/, '')}.` : ''].filter(Boolean);
          return (
            <li key={c.n} className="flex gap-3 rounded-xl border border-border bg-card px-3.5 py-3.5 sm:gap-4 sm:px-4">
              <Numero n={c.n} />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                  <div className="flex min-w-0 flex-1 basis-56 gap-2.5">
                    <Landmark aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
                    <div className="min-w-0">
                      <p className="break-words text-[15px] font-semibold leading-snug">{c.cliente || c.contrato || `Contratación ${c.n}`}</p>
                      <p className="mt-0.5 break-words text-[13px] text-muted-foreground">{[c.cliente ? c.contrato : '', c.folios ? c.folios.charAt(0).toUpperCase() + c.folios.slice(1) : ''].filter(Boolean).join(' · ')}</p>
                    </div>
                  </div>
                  <Estado estado={c.estado} sinObservacion={c.observaciones.length === 0} />
                </div>
                <Renglon icono={Coins}>
                  <dl className="flex flex-wrap gap-x-5 gap-y-0.5">
                    {montosDelContrato(c).map(([etiqueta, valor]) => (
                      <div key={etiqueta} className="flex gap-1.5">
                        <dt className="text-muted-foreground">{etiqueta}:</dt>
                        <dd className="font-semibold tabular-nums">{valor}</dd>
                      </div>
                    ))}
                    {c.participacion === 100 && !c.observaciones.some((o) => /consorcio/i.test(o)) && <div className="text-muted-foreground">Ejecución individual</div>}
                  </dl>
                </Renglon>
                {notas.length > 0 ? (
                  <Renglon icono={MessageSquareText}>
                    <p className="font-semibold">Observación</p>
                    {notas.map((o, i) => (
                      <p key={i} className={i ? 'mt-1' : undefined}>
                        {o}
                      </p>
                    ))}
                    {mas.length > 0 && (
                      <details className="mt-1.5">
                        <summary className="cursor-pointer text-[13px] font-medium text-muted-foreground hover:text-foreground">Objeto y documentos</summary>
                        {mas.map((x, i) => (
                          <p key={i} className="mt-1 break-words text-muted-foreground">
                            {x}
                          </p>
                        ))}
                      </details>
                    )}
                  </Renglon>
                ) : (
                  mas.length > 0 && (
                    <Renglon icono={MessageSquareText}>
                      {mas.map((x, i) => (
                        <p key={i} className="break-words">
                          {x}
                        </p>
                      ))}
                    </Renglon>
                  )
                )}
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
