'use client';

/**
 * Admisión, Calificación y Evaluación técnica: un postor a la vez, su
 * resultado y cada requisito con su sustento (prototipo de César,
 * 12/12/2026). Se añade lo que ya daba A-LexIA —folios, criterios del
 * Tribunal, confianza— y la decisión de quien evalúa sobre lo que el
 * análisis no pudo resolver.
 */
import { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, FileCheck2, FileText, Gavel, GitCompareArrows, Scale, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ETIQUETA_RESULTADO, type Etapa, type Evidencia, type FichaRequisito, type ResultadoPostor } from '@/lib/evaluacion/etapas';
import { conflictoEnBreve, resumenDeLaExperiencia } from '@/lib/evaluacion/experiencia-legible';
import { porPersonaOEquipo, sustentoDeLaFicha, tituloDelDesglose } from '@/lib/evaluacion/items-de-ficha';
import { cn } from '@/lib/utils';
import { Campo } from './datos-del-expediente';
import { Integrantes, Opciones, Pastilla, puntos, ResultadoDeEtapa, ResultadoDeFicha, useExpediente } from './piezas';
import { Bloque, CertificadosEvaluados, ContratacionesEvaluadas, MontosDeLaExperiencia } from './tarjetas-de-calificacion';
import type { ResultadoEtapas } from './tipos';

const ENCABEZADO: Record<Etapa, { titulo: string; bajada: string }> = {
  admision: { titulo: 'Admisión', bajada: 'Los documentos de presentación obligatoria que exigen las Bases. Quien no es admitido no pasa a la calificación.' },
  calificacion: { titulo: 'Calificación', bajada: 'Las capacidades del postor para ejecutar el contrato: habilitación, experiencia, personal y lo que pidan estas Bases.' },
  evaluacion: { titulo: 'Evaluación técnica', bajada: 'El puntaje de cada factor según su metodología en las Bases. Un documento que sustenta un factor y no se presentó vale 0 puntos: no se subsana.' },
};

function SelectorDePostor({ postores, valor, alElegir, marca }: { postores: ResultadoPostor[]; valor: string; alElegir: (p: string) => void; marca: (p: ResultadoPostor) => React.ReactNode }) {
  return (
    <div role="group" aria-label="Postor" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {postores.map((p) => (
        <button
          key={p.postor}
          type="button"
          aria-pressed={p.postor === valor}
          onClick={() => alElegir(p.postor)}
          className={cn(
            'flex min-w-[190px] max-w-[320px] flex-1 flex-col items-start justify-between gap-2 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            p.postor === valor ? 'border-evaluar-500 bg-evaluar-50/70 dark:bg-evaluar-900/30' : 'border-border bg-card hover:border-evaluar-400',
          )}
        >
          <span className="line-clamp-2 text-[14px] font-semibold leading-snug">{p.postor}</span>
          {marca(p)}
        </button>
      ))}
    </div>
  );
}

export function EtapaDelExpediente({ resultado, etapa, postor, alElegir }: { resultado: ResultadoEtapas; etapa: Etapa; postor: string; alElegir: (p: string) => void }) {
  const { postores, finales, bases } = resultado;
  const p = postores.find((x) => x.postor === postor) ?? postores[0];
  const e = p?.etapas.find((x) => x.etapa === etapa);
  const { titulo, bajada } = ENCABEZADO[etapa];
  if (!p) return null;
  const maximo = e?.fichas.reduce((s, f) => s + (f.puntajeMaximo ?? 0), 0) ?? 0;
  const tipo = finales?.perfil?.economica.tipo;
  const minimo = tipo === 'posterior' || tipo === 'limitada' ? (finales?.perfil?.puntajeTecnicoMinimo ?? bases.puntajeTecnicoMinimo) : null;
  const n = (r: FichaRequisito['resultado']) => e?.fichas.filter((f) => f.resultado === r).length ?? 0;
  const tecnica = etapa === 'evaluacion';
  const alcanza = typeof minimo !== 'number' || (p.puntajeTecnico ?? 0) >= minimo;

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">{titulo}</h2>
        <p className="mt-1 text-pretty text-[14px] leading-relaxed text-muted-foreground">{bajada}</p>
      </header>
      {postores.length > 1 && (
        <SelectorDePostor
          postores={postores}
          valor={p.postor}
          alElegir={alElegir}
          marca={(x) => {
            const y = x.etapas.find((z) => z.etapa === etapa);
            return tecnica && y && !y.omitida ? <span className="text-[13px] font-semibold tabular-nums text-muted-foreground">{puntos(x.puntajeTecnico ?? 0)} puntos</span> : <ResultadoDeEtapa etapa={y} />;
          }}
        />
      )}

      <section aria-label={p.postor} className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="flex flex-col gap-4 border-b border-border px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="text-balance text-[17px] font-semibold leading-snug">{p.postor}</h3>
            <Integrantes postor={p} className="mt-0.5" />
            {e && !e.omitida && (
              <p className="mt-2 text-[13px] text-muted-foreground">
                {tecnica
                  ? `${e.fichas.length} ${e.fichas.length === 1 ? 'factor' : 'factores'} de las Bases`
                  : [
                      `${n('cumple')} de ${e.fichas.length} ${e.fichas.length === 1 ? 'requisito cumplido' : 'requisitos cumplidos'}`,
                      n('subsanable') ? `${n('subsanable')} por subsanar` : '',
                      n('no_cumple') ? `${n('no_cumple')} sin cumplir` : '',
                      n('revision_humana') ? `${n('revision_humana')} por decidir` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
              </p>
            )}
          </div>
          <div className="shrink-0">
            {tecnica && e && !e.omitida ? (
              <div className="sm:text-right">
                <p className="text-3xl font-bold tabular-nums tracking-tight">
                  {puntos(p.puntajeTecnico ?? 0)}
                  {maximo > 0 && <span className="text-lg font-medium text-muted-foreground"> / {puntos(maximo)}</span>}
                </p>
                <p className={cn('text-[13px]', typeof minimo !== 'number' ? 'text-muted-foreground' : alcanza ? 'font-medium text-emerald-700 dark:text-emerald-400' : 'font-medium text-red-700 dark:text-red-400')}>
                  {typeof minimo !== 'number' ? 'Puntaje técnico' : alcanza ? `Alcanza el mínimo de ${minimo} puntos` : `No alcanza el mínimo de ${minimo} puntos`}
                </p>
              </div>
            ) : (
              <ResultadoDeEtapa etapa={e} className="px-3.5 py-1.5 text-[13.5px]" />
            )}
          </div>
        </div>

        {!e || e.omitida ? (
          <p className="px-5 py-8 text-[14px] text-muted-foreground">{e?.motivoOmision ?? 'Esta etapa no se evaluó.'}</p>
        ) : (
          <>
            {e.fundamento && e.resultado !== 'cumple' && <p className="border-b border-border bg-secondary/40 px-5 py-3.5 text-pretty text-[13.5px] leading-relaxed">{e.fundamento}</p>}
            <ol className="divide-y divide-border">
              {e.fichas.map((f, i) => (
                <Ficha key={`${p.postor}-${f.id}`} numero={i + 1} ficha={f} etapa={etapa} postor={p} />
              ))}
            </ol>
            {e.subsanaciones.length > 0 && (
              <div className="border-t border-border bg-amber-50/70 px-5 py-4 dark:bg-amber-950/20">
                <h4 className="text-[14px] font-semibold text-amber-950 dark:text-amber-100">Lo que debe subsanar</h4>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[13.5px] leading-relaxed text-amber-950/90 dark:text-amber-100/90">
                  {e.subsanaciones.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="text-[13px] font-semibold text-muted-foreground">{etiqueta}</h4>
      <div className="mt-1 text-pretty text-[14px] leading-relaxed">{children}</div>
    </div>
  );
}

/** «Folio 53» y «53» se muestran igual. */
const enFolio = (u: string) => (/^\s*\d+(?:\s*[-–y,]\s*\d+)*\s*$/.test(u) ? `Folio ${u.trim()}` : u);

function Documentos({ lista }: { lista: Evidencia[] }) {
  return (
    <ul className="space-y-2">
      {lista.map((x, i) => (
        <li key={i} className="rounded-lg bg-secondary/50 px-3.5 py-2.5">
          <span className="font-semibold">{x.ubicacion ? enFolio(x.ubicacion) : x.documento}</span>
          {x.ubicacion && <span className="text-muted-foreground"> · {x.documento}</span>}
          {x.cita && <span className="mt-0.5 block text-[13.5px] text-foreground/80">«{x.cita}»</span>}
        </li>
      ))}
    </ul>
  );
}

const MARCA_DEL_ITEM = { cumple: 'Acredita', subsanable: 'Subsanable', no_cumple: 'No acredita', revision_humana: 'Por decidir' } as const;

/**
 * Cada persona, equipo o local en su tarjeta, con sus documentos (César, doc
 * 23, 14/12/2026): en una sola lista no se distinguía la evaluación de la
 * nutricionista de la del jefe de cocina.
 */
function Desglose({ titulo, items }: { titulo: string; items: ReturnType<typeof porPersonaOEquipo>['items'] }) {
  return (
    <section aria-label={titulo}>
      <h4 className="text-[13px] font-semibold text-muted-foreground">
        {titulo} <span className="font-normal">({items.length})</span>
      </h4>
      <ol className="mt-2 space-y-3">
        {items.map((x, i) => (
          <li key={i} className="overflow-hidden rounded-xl border border-border bg-card">
            <details open={items.length <= 4 || x.resultado !== 'cumple'} className="group">
              <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3 hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="mt-px inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-evaluar-50 text-[12px] font-bold tabular-nums text-evaluar-700 dark:bg-evaluar-900/50 dark:text-evaluar-400">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-pretty text-[14.5px] font-semibold leading-snug">{x.item}</span>
                  {x.persona && <span className="block text-[13.5px] leading-snug text-muted-foreground">{x.persona}</span>}
                </span>
                {x.resultado && <Pastilla tono={x.resultado}>{MARCA_DEL_ITEM[x.resultado]}</Pastilla>}
                <ChevronDown aria-hidden className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <div className="space-y-4 border-t border-border px-4 py-4">
                {(x.exigido || x.acreditado) && (
                  <div className="grid gap-4 md:grid-cols-2">
                    {x.exigido && <Dato etiqueta="Lo que exigen las Bases">{x.exigido}</Dato>}
                    {x.acreditado && <Dato etiqueta="Lo que acredita">{x.acreditado}</Dato>}
                  </div>
                )}
                {x.observaciones.length > 0 && (
                  <Dato etiqueta={x.certificados?.length ? 'Conclusión del cargo' : 'Observaciones'}>
                    <ul className="list-disc space-y-1 pl-5">
                      {x.observaciones.map((o, k) => (
                        <li key={k}>{o}</li>
                      ))}
                    </ul>
                  </Dato>
                )}
                {x.certificados?.length ? <CertificadosEvaluados lista={x.certificados} exigidos={x.meses?.exigidos} acreditados={x.meses?.acreditados} /> : null}
                {x.documentos.length > 0 ? (
                  <Dato etiqueta="Dónde consta">
                    <Documentos lista={x.documentos} />
                  </Dato>
                ) : (
                  <p className="text-[13.5px] text-muted-foreground">No se citó ningún documento de la oferta para este ítem.</p>
                )}
              </div>
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Criterios({ lista }: { lista: FichaRequisito['jurisprudencia'] }) {
  return (
    <ul className="space-y-1.5">
      {lista.map((j, i) => (
        <li key={i}>
          <span className="font-semibold">{j.resolucion}</span>: {j.criterio}
          {j.aplicable && <span className="block text-[13px] text-muted-foreground">{j.aplicable}</span>}
        </li>
      ))}
    </ul>
  );
}

/** El texto entero, a un clic: lo corto se lee primero. */
function Completo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <details className="mt-1.5">
      <summary className="cursor-pointer text-[13px] font-medium text-muted-foreground hover:text-foreground">{titulo}</summary>
      <p className="mt-1 break-words text-[13.5px]">{children}</p>
    </details>
  );
}

function PieDeLaFicha({ ficha: f, decidida }: { ficha: FichaRequisito; decidida: boolean }) {
  return (
    <p className="text-[12.5px] text-muted-foreground">
      {[f.norma, f.naturalezaDefecto && f.naturalezaDefecto !== 'ninguno' ? `Defecto ${f.naturalezaDefecto}` : '', decidida ? '' : `Confianza ${f.confianza}`].filter(Boolean).join(' · ')}
    </p>
  );
}

export function Ficha({ numero, ficha: f, etapa, postor }: { numero: number; ficha: FichaRequisito; etapa: Etapa; postor: ResultadoPostor }) {
  const decision = postor.decisiones?.[f.id];
  const porDecidir = f.resultado === 'revision_humana' && f.id !== 'impedimento_oece';
  // En la evaluación técnica todos los factores nacen cerrados: quien evalúa
  // elige cuál abrir; abiertos de entrada saturaban la vista (César, video
  // del 21/12/2026). En admisión y calificación se abre lo que no cumple.
  const [abierta, setAbierta] = useState(etapa !== 'evaluacion' && f.resultado !== 'cumple');
  const id = `ficha-${postor.postor}-${f.id}`.replace(/[^\w-]/g, '_');
  const { items, comunes } = porPersonaOEquipo(f);
  // Cada ítem ya dice lo suyo: el bloque general repetiría todo junto.
  const separado = items.length > 1 && items.every((x) => x.exigido && x.acreditado);
  // Con las tarjetas de cada contrato, el sustento ya no repite su detalle (César, doc 27).
  const { analisis, despues, contrataciones, montos, sueltas } = sustentoDeLaFicha(f);
  const enBreve = f.conflicto ? conflictoEnBreve(f.conflicto) : null;
  return (
    <li>
      <button type="button" aria-expanded={abierta} aria-controls={id} onClick={() => setAbierta((v) => !v)} className="flex w-full items-start gap-4 px-5 py-4 text-left transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span aria-hidden className="mt-0.5 w-5 shrink-0 text-right text-[13px] font-medium tabular-nums text-muted-foreground">
          {numero}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <span className="min-w-0 text-pretty text-[14.5px] font-semibold leading-snug">{f.requisito}</span>
          <span className="flex shrink-0 items-center gap-3">
            {etapa === 'evaluacion' && (
              <span className="whitespace-nowrap text-[14px] font-bold tabular-nums">
                {puntos(f.puntaje ?? 0)} <span className="font-medium text-muted-foreground">/ {puntos(f.puntajeMaximo)} pts</span>
              </span>
            )}
            <ResultadoDeFicha ficha={f} etapa={etapa} />
          </span>
        </span>
        <ChevronDown aria-hidden className={cn('mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none', abierta && 'rotate-180')} />
      </button>
      {abierta && !!contrataciones?.length && (
        // La experiencia, en cajas separadas y en el orden de la maqueta de
        // César (22/12/2026): sustento, Bases y oferta, cada contrato, los
        // criterios y la decisión.
        <div id={id} className="space-y-3 bg-secondary/20 px-3 pb-5 pt-3 sm:px-5">
          {despues.map((d, i) => (
            <Bloque key={i} titulo={d.rotulo} icono={Gavel}>
              {d.texto}
            </Bloque>
          ))}
          <Bloque titulo="Sustento de la evaluación" icono={FileText}>
            {resumenDeLaExperiencia(contrataciones, montos, analisis)}
            {/Advertencia sobre las Bases:|No se pudo revisar/.test(analisis) && <p className="mt-1.5">{analisis.slice(analisis.search(/Advertencia sobre las Bases:|No se pudo revisar/))}</p>}
            <Completo titulo="Ver el análisis completo">{analisis}</Completo>
            {montos && <MontosDeLaExperiencia m={montos} />}
          </Bloque>
          <div className="grid gap-3 md:grid-cols-2">
            {f.reglaBases && (
              <Bloque titulo="Lo que exigen las Bases" icono={BookOpen}>
                {f.reglaBases}
              </Bloque>
            )}
            {(f.documentoPresentado || !!sueltas?.length) && (
              <Bloque titulo="Lo que presentó" icono={FileCheck2}>
                {f.documentoPresentado && <p>{f.documentoPresentado}</p>}
                {sueltas?.map((x, i) => (
                  <p key={i} className="mt-0.5 text-[13.5px] text-muted-foreground">
                    {[x.documento, x.ubicacion && enFolio(x.ubicacion)].filter(Boolean).join(' · ')}
                    {x.cita && ` · ${x.cita}`}
                  </p>
                ))}
              </Bloque>
            )}
          </div>
          <div className="py-1.5">
            <ContratacionesEvaluadas lista={contrataciones} />
          </div>
          {f.jurisprudencia.length > 0 && (
            <Bloque titulo="Criterios del Tribunal" icono={Scale}>
              <Criterios lista={f.jurisprudencia} />
            </Bloque>
          )}
          {f.conflicto && (
            <Bloque titulo="Criterios que se contradicen" icono={GitCompareArrows}>
              {enBreve ?? f.conflicto}
              {enBreve && <Completo titulo="Ver las dos lecturas">{f.conflicto}</Completo>}
            </Bloque>
          )}
          <PieDeLaFicha ficha={f} decidida={!!decision} />
          {(porDecidir || decision) && <DecisionSobreFicha ficha={f} etapa={etapa} postor={postor} />}
        </div>
      )}
      {abierta && !contrataciones?.length && (
        <div id={id} className="space-y-4 px-5 pb-5 sm:pl-14">
          {despues.map((d, i) => (
            <Dato key={i} etiqueta={d.rotulo}>
              {d.texto}
            </Dato>
          ))}
          <Dato etiqueta={despues.length ? 'Lo que advirtió el análisis' : 'Sustento de la evaluación'}>{analisis || 'Sin observaciones.'}</Dato>
          {!separado && (
            <div className="grid gap-4 md:grid-cols-2">
              {f.reglaBases && <Dato etiqueta="Lo que exigen las Bases">{f.reglaBases}</Dato>}
              {f.documentoPresentado && <Dato etiqueta="Lo que presentó">{f.documentoPresentado}</Dato>}
            </div>
          )}
          {items.length > 0 && <Desglose titulo={tituloDelDesglose(f.requisito)} items={items} />}
          {comunes.length > 0 && (
            <Dato etiqueta={items.length ? 'Documentos que tratan de varios' : 'Dónde consta'}>
              <Documentos lista={comunes} />
            </Dato>
          )}
          {f.jurisprudencia.length > 0 && (
            <Dato etiqueta="Criterios del Tribunal">
              <Criterios lista={f.jurisprudencia} />
            </Dato>
          )}
          {f.conflicto && <Dato etiqueta="Criterios que se contradicen">{f.conflicto}</Dato>}
          <PieDeLaFicha ficha={f} decidida={!!decision} />
          {(porDecidir || decision) && <DecisionSobreFicha ficha={f} etapa={etapa} postor={postor} />}
        </div>
      )}
    </li>
  );
}

/** Lo que el análisis dejó a quien evalúa se resuelve aquí, con su fundamento. */
function DecisionSobreFicha({ ficha: f, etapa, postor }: { ficha: FichaRequisito; etapa: Etapa; postor: ResultadoPostor }) {
  const { registrar, enviando } = useExpediente();
  const previa = postor.decisiones?.[f.id];
  const [resultado, setResultado] = useState<'cumple' | 'subsanable' | 'no_cumple' | null>(null);
  const [puntaje, setPuntaje] = useState('');
  const [fundamento, setFundamento] = useState('');
  useEffect(() => setResultado(null), [previa]);

  if (previa) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-evaluar-50/70 px-4 py-3 dark:bg-evaluar-900/20">
        <p className="flex items-center gap-2 text-[13.5px]">
          <Gavel className="h-4 w-4 text-evaluar-600 dark:text-evaluar-400" aria-hidden />
          <span>
            <span className="font-semibold">Lo decidió quien evalúa</span> el {new Date(previa.fecha).toLocaleDateString('es-PE', { timeZone: 'America/Lima' })}.
          </span>
        </p>
        <Button variant="ghost" size="sm" disabled={enviando} onClick={() => registrar({ accion: 'decision', postor: postor.postor, ficha: f.id, resultado: null }, 'Vuelve a quedar por decidir')}>
          <Undo2 className="h-4 w-4" /> Deshacer
        </Button>
      </div>
    );
  }
  const tecnica = etapa === 'evaluacion';
  const opciones: Array<['cumple' | 'subsanable' | 'no_cumple', string]> = tecnica
    ? [
        ['cumple', 'Asignar puntaje'],
        ['no_cumple', 'No acredita: 0 puntos'],
      ]
    : [
        ['cumple', 'Cumple'],
        ['subsanable', 'Se puede subsanar'],
        ['no_cumple', etapa === 'admision' ? 'No cumple: no se admite' : 'No cumple: se descalifica'],
      ];
  const n = Number(puntaje.replace(',', '.'));
  const listo = !!resultado && fundamento.trim().length >= 10 && (!tecnica || resultado === 'no_cumple' || (puntaje !== '' && Number.isFinite(n)));
  const queda = resultado === 'cumple' ? (tecnica ? `${n} puntos` : ETIQUETA_RESULTADO[etapa].cumple.toLowerCase()) : resultado === 'subsanable' ? 'sujeta a subsanación' : 'no cumple';
  return (
    <form
      className="space-y-4 rounded-xl border border-evaluar-100 bg-evaluar-50/50 p-4 dark:border-evaluar-900/60 dark:bg-evaluar-900/20"
      onSubmit={(e) => {
        e.preventDefault();
        if (!listo || !resultado) return;
        void registrar(
          { accion: 'decision', postor: postor.postor, ficha: f.id, resultado, ...(tecnica ? { puntaje: resultado === 'no_cumple' ? 0 : n } : {}), fundamento: fundamento.trim() },
          `Decisión registrada: ${queda}`,
        );
      }}
    >
      <div>
        <h4 className="flex flex-wrap items-center gap-2 text-[14.5px] font-semibold">
          <Gavel className="h-4 w-4 text-evaluar-600 dark:text-evaluar-400" aria-hidden /> Decide este requisito <Pastilla tono="revision_humana">Por decidir</Pastilla>
        </h4>
        <p className="mt-1 text-[13px] text-muted-foreground">Tu decisión recalcula los puntajes y la prelación, y va al acta con su fundamento.</p>
      </div>
      <Opciones etiqueta="Decisión" valor={resultado} opciones={opciones} alElegir={setResultado} enColumnas />
      {resultado && (
        <>
          {tecnica && resultado === 'cumple' && (
            <Campo etiqueta={`Puntaje${typeof f.puntajeMaximo === 'number' ? ` (máximo ${f.puntajeMaximo})` : ''}`} htmlFor={`puntaje-${f.id}`} className="max-w-[200px]">
              <Input id={`puntaje-${f.id}`} inputMode="decimal" autoComplete="off" value={puntaje} onChange={(e) => setPuntaje(e.target.value.replace(/[^\d.,]/g, ''))} />
            </Campo>
          )}
          <Campo etiqueta="Fundamento" htmlFor={`fundamento-${f.id}`}>
            <Textarea id={`fundamento-${f.id}`} value={fundamento} onChange={(e) => setFundamento(e.target.value)} rows={3} maxLength={2000} placeholder="Qué se verificó, en qué folio y por qué se concluye así." className="bg-card" />
          </Campo>
          <Button type="submit" disabled={!listo} loading={enviando}>
            Registrar decisión
          </Button>
        </>
      )}
    </form>
  );
}
