'use client';

/** Resumen: qué falta, el recorrido de cada postor y los datos del expediente. */
import { useState } from 'react';
import { ArrowRight, CheckCircle2, FileText, Pencil } from 'lucide-react';
import { ArchivosOriginales } from '@/components/app/archivos-originales';
import { Button } from '@/components/ui/button';
import { basesDelExpediente, enSoles, fechaLarga, integrantesConNombre, OBJETO, ORGANO, PESTANA_DE_ETAPA, type Pendiente } from '@/lib/evaluacion/expediente';
import { ALCANCE, rutaDe } from '@/lib/evaluacion/rutas-de-evaluacion';
import { cn } from '@/lib/utils';
import { CorregirPostor } from './corregir-postor';
import type { ResultadoEtapas } from './tipos';
import { Integrantes, puntos, ResultadoDeEtapa, Seccion, useExpediente } from './piezas';

export function ListaDePendientes({ pendientes }: { pendientes: Pendiente[] }) {
  const { ir } = useExpediente();
  return (
    <ul className="divide-y divide-border">
      {pendientes.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => ir(p.pestana, p.postor)} className="group flex w-full items-center gap-4 rounded-lg px-2 py-3 text-left transition-colors hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span aria-hidden className={cn('h-2.5 w-2.5 shrink-0 rounded-full', p.clase === 'decide' ? 'bg-amber-500' : 'border-2 border-muted-foreground/50')} />
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-semibold">{p.titulo}</span>
              <span className="block text-pretty text-[13px] leading-relaxed text-muted-foreground">
                {p.postor && <span className="font-medium text-foreground/80">{p.postor.replace(/\.$/, '')}. </span>}
                {p.detalle}
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Resumen({ resultado, pendientes, editar }: { resultado: ResultadoEtapas; pendientes: Pendiente[]; editar: () => void }) {
  const { ir, id, ejemplo } = useExpediente();
  const [corrigiendo, setCorrigiendo] = useState<ResultadoEtapas['postores'][number] | null>(null);
  const { postores, finales, expediente: datos } = resultado;
  const precalificacion = finales?.precalificacion;
  const proc = basesDelExpediente(resultado.bases, datos).procedimiento;
  const deciden = pendientes.filter((p) => p.clase === 'decide');
  const verifican = pendientes.filter((p) => p.clase === 'verifica');
  const ganador = finales?.buenaPro.postor;
  const enOrden = [...postores].sort((a, b) => (a.prelacion ?? 99) - (b.prelacion ?? 99));
  const ruta = rutaDe(datos?.ruta);
  const integrantes = integrantesConNombre(datos);

  const fichas: Array<[string, string | null | undefined]> = [
    ['Entidad', proc.entidad],
    ['Procedimiento', proc.numero],
    ['Ruta', ruta?.nombre ?? finales?.perfil?.nombre],
    ['Objeto', datos?.objeto ? OBJETO[datos.objeto] : proc.objeto],
    ['Cuantía', proc.cuantiaMonto ? enSoles(proc.cuantiaMonto) : null],
    ['Quién evalúa', datos?.organo ? ORGANO[datos.organo].nombre : null],
    ['Designación', datos?.designacion?.documento ? `${datos.designacion.documento}${datos.designacion.fecha ? `, ${fechaLarga(datos.designacion.fecha)}` : ''}` : null],
    ['Integrantes', integrantes.length ? integrantes.map((i) => i.nombre).join(', ') : null],
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <Seccion
          titulo={deciden.length ? `${deciden.length === 1 ? 'Falta una decisión' : `Faltan ${deciden.length} decisiones`} para cerrar el expediente` : 'No quedan decisiones pendientes'}
          bajada={
            deciden.length
              ? 'Mientras tanto puedes descargar el acta: sale con los resultados de hoy y se actualiza al atender cada punto.'
              : finales?.desierto
                ? finales.desierto
                : ganador
                  ? `La propuesta de buena pro es para ${ganador}. Revisa el sustento antes de firmar.`
                  : finales?.buenaPro.fundamento
          }
        >
          {pendientes.length > 0 ? (
            <>
              {deciden.length > 0 && <ListaDePendientes pendientes={deciden} />}
              {verifican.length > 0 && (
                <>
                  <h3 className={cn('px-2 text-[13px] font-semibold text-muted-foreground', deciden.length > 0 && 'mt-4')}>Conviene hacerlo antes de firmar</h3>
                  <ListaDePendientes pendientes={verifican} />
                </>
              )}
            </>
          ) : (
            <p className="flex items-center gap-2 text-[14px] font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" aria-hidden /> Todo atendido
            </p>
          )}
        </Seccion>

        <Seccion
          titulo="Datos del expediente"
          accion={
            <Button variant="outline" size="sm" onClick={editar}>
              <Pencil className="h-3.5 w-3.5" /> Editar
            </Button>
          }
        >
          <dl className="space-y-2.5 text-[13.5px]">
            {fichas.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[104px_1fr] gap-3">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className={cn('min-w-0 break-words', v ? 'font-medium' : 'text-muted-foreground')}>{v || 'Sin registrar'}</dd>
              </div>
            ))}
          </dl>
          {ruta && ruta.alcance !== 'completa' && !datos?.precalificacion && <p className="mt-4 text-pretty rounded-lg bg-secondary/60 px-3 py-2.5 text-[12.5px] leading-relaxed text-muted-foreground">{ALCANCE[ruta.alcance]}</p>}
        </Seccion>
      </div>

      {!ejemplo && <ArchivosOriginales de="evaluacion" id={id} />}

      <Seccion
        titulo="El recorrido de cada postor"
        bajada="Elige una etapa para ver el sustento de cada requisito."
        accion={
          <Button variant="outline" size="sm" onClick={() => ir(precalificacion ? 'buena-pro' : 'consolidado')}>
            {precalificacion ? 'Ver la lista' : 'Comparar ofertas'}
          </Button>
        }
      >
        <ul className="divide-y divide-border">
          {enOrden.map((p) => (
            <li key={p.postor} className="grid gap-3 py-4 first:pt-1 last:pb-0 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="flex min-w-0 items-start gap-3">
                {!precalificacion && (
                  <span
                    className={cn(
                      'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold tabular-nums',
                      p.postor === ganador ? 'bg-evaluar-500 text-white' : p.prelacion ? 'bg-secondary text-foreground' : 'border border-dashed border-border text-muted-foreground',
                    )}
                    title={p.prelacion ? `Lugar ${p.prelacion} del orden de prelación` : 'Sin orden de prelación'}
                  >
                    {p.prelacion ?? '–'}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-balance text-[15px] font-semibold leading-snug">{p.postor}</p>
                  <Integrantes postor={p} className="mt-0.5" />
                  <button type="button" onClick={() => setCorrigiendo(p)} className="mt-1 rounded text-[13px] font-medium text-evaluar-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-evaluar-400">
                    Corregir postor
                    <span className="sr-only">: {p.postor}</span>
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-stretch gap-2 pl-11 lg:pl-0">
                {p.etapas.filter((e) => !(precalificacion && e.etapa === 'evaluacion')).map((e) => (
                  <button key={e.etapa} type="button" onClick={() => ir(PESTANA_DE_ETAPA[e.etapa], p.postor)} className="rounded-xl border border-border px-3 py-2 text-left transition-colors hover:border-evaluar-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="mb-1 block text-xs text-muted-foreground">{e.etapa === 'admision' ? 'Admisión' : e.etapa === 'calificacion' ? 'Calificación' : 'Técnica'}</span>
                    {e.etapa === 'evaluacion' && !e.omitida ? <span className="block text-[15px] font-bold tabular-nums leading-6">{puntos(p.puntajeTecnico ?? 0)} pts</span> : <ResultadoDeEtapa etapa={e} />}
                  </button>
                ))}
                {finales && !precalificacion && (
                  <button type="button" onClick={() => ir('consolidado')} className="min-w-[84px] rounded-xl bg-secondary/60 px-3 py-2 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="mb-1 block text-xs text-muted-foreground">Total</span>
                    <span className="block text-[15px] font-bold tabular-nums leading-6">{puntos(p.puntajeTotal)}</span>
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Seccion>

      <AvisosDeLectura resultado={resultado} />
      <CorregirPostor postor={corrigiendo} cerrar={() => setCorrigiendo(null)} />
    </div>
  );
}

/** Cómo se leyeron los archivos: escaneados, tomos, ilegibles y advertencias de las Bases. */
function AvisosDeLectura({ resultado }: { resultado: ResultadoEtapas }) {
  const { transcritas = [], tomos = [], ilegibles = [], bases } = resultado;
  if (!transcritas.length && !tomos.length && !ilegibles.length && !bases.advertencias.length) return null;
  return (
    <Seccion titulo="Sobre los documentos leídos">
      <div className="space-y-3 text-[13.5px] leading-relaxed">
        {ilegibles.length > 0 && (
          <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-red-900 dark:bg-red-950/40 dark:text-red-200">
            <p className="font-semibold">No se pudieron leer estas ofertas</p>
            <ul className="mt-1 list-disc pl-5">
              {ilegibles.map((x) => (
                <li key={x.nombre}>
                  <span className="font-medium">{x.nombre}</span>: {x.motivo}
                </li>
              ))}
            </ul>
          </div>
        )}
        {transcritas.length > 0 && (
          <p className="flex items-start gap-2.5">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <span>
              {transcritas.length === 1 ? `La oferta de ${transcritas[0]} venía escaneada y se transcribió.` : `${transcritas.length} ofertas venían escaneadas y se transcribieron.`} Contrasta con el original lo que dependa de un dato exacto.
            </span>
          </p>
        )}
        {tomos.length > 0 && (
          <p className="flex items-start gap-2.5">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <span>{tomos.map((t) => `«${t.archivo}» es otro tomo de la oferta de ${t.postor}`).join('; ')}: se evaluaron juntos, como una sola oferta.</span>
          </p>
        )}
        {bases.advertencias.length > 0 && (
          <details>
            <summary className="cursor-pointer font-medium">Advertencias sobre las Bases ({bases.advertencias.length})</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
              {bases.advertencias.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </Seccion>
  );
}
