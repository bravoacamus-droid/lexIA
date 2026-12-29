'use client';

/**
 * Consolidado: la comparación que se lleva al acta, con las columnas
 * agrupadas del prototipo de César (12/12/2026): el total sin
 * bonificaciones, cada bonificación en puntos y el total que ordena.
 */
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { enSoles, pendientesDelExpediente } from '@/lib/evaluacion/expediente';
import { Integrantes, Pastilla, puntos, ResultadoDeEtapa, Seccion, useExpediente } from './piezas';
import type { ResultadoEtapas } from './tipos';

export function Consolidado({ resultado }: { resultado: ResultadoEtapas }) {
  const { ir } = useExpediente();
  const { postores, finales } = resultado;
  const tipo = finales?.perfil?.economica.tipo;
  const soloPrecio = tipo === 'menor_precio' || tipo === 'lances';
  const ordenados = [...postores].sort((a, b) => (a.prelacion ?? 99) - (b.prelacion ?? 99));
  const conPendiente = new Set(
    pendientesDelExpediente(resultado)
      .filter((p) => p.clase === 'decide' && p.postor)
      .map((p) => p.postor),
  );
  const empate = finales?.buenaPro.empate;
  const celda = 'px-3 py-4 text-center tabular-nums';

  /** Lo que suma una bonificación, en puntos, como pidió César. */
  const puntosDe = (postor: string, base: number | undefined, t: 'mype' | 'provincia') => {
    const b = finales?.bonificaciones?.find((x) => x.postor === postor && x.tipo === t);
    if (!b) return <span className="text-muted-foreground">—</span>;
    if (b.estado === 'pendiente') return <span className="text-[13px] font-medium text-amber-800 dark:text-amber-300">Por verificar</span>;
    if (!b.aplicada || typeof base !== 'number') return <span className="text-[13px] text-muted-foreground">No se otorga</span>;
    return <span className="font-semibold text-emerald-700 dark:text-emerald-400">+{puntos(Math.round(base * (t === 'mype' ? 5 : 10)) / 100)}</span>;
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Consolidado</h2>
          <p className="mt-1 text-pretty text-[14px] leading-relaxed text-muted-foreground">
            {soloPrecio ? 'El único factor es el precio: va primero la oferta de menor monto.' : 'Los postores en su orden de prelación, que sale del puntaje total con bonificaciones.'}
          </p>
        </div>
        <Button variant="outline" onClick={() => ir('actuaciones')}>
          Ver actuaciones
        </Button>
      </header>

      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabla comparativa de los postores">
          <table className="w-full min-w-[1040px] border-collapse text-[14px]">
            <thead className="text-[13px]">
              <tr className="bg-evaluar-50 text-evaluar-900 dark:bg-evaluar-900/40 dark:text-evaluar-100">
                <th scope="col" rowSpan={2} className="w-[230px] bg-evaluar-50 px-5 py-3 dark:bg-[#1d1a3d] text-left font-semibold sm:sticky sm:left-0 sm:z-[1]">Postor</th>
                <th scope="col" rowSpan={2} className="px-3 py-3 font-semibold">Admisión</th>
                <th scope="col" rowSpan={2} className="px-3 py-3 font-semibold">Calificación</th>
                <th scope="colgroup" colSpan={2} className="border-x border-evaluar-200/70 dark:border-evaluar-800 px-3 pb-1 pt-3 font-semibold">Evaluación</th>
                <th scope="col" rowSpan={2} className="px-3 py-3 font-semibold">{soloPrecio ? 'Oferta' : 'Total sin bonificaciones'}</th>
                <th scope="colgroup" colSpan={2} className="border-x border-evaluar-200/70 dark:border-evaluar-800 px-3 pb-1 pt-3 font-semibold">Bonificaciones</th>
                <th scope="col" rowSpan={2} className="bg-evaluar-600 px-4 py-3 font-semibold text-white">{soloPrecio ? 'Orden' : 'Total con bonificaciones'}</th>
              </tr>
              <tr className="bg-evaluar-50 text-evaluar-900/80 dark:bg-evaluar-900/40 dark:text-evaluar-100/80">
                <th scope="col" className="border-l border-evaluar-200/70 dark:border-evaluar-800 px-3 pb-3 font-medium">Técnica</th>
                <th scope="col" className="border-r border-evaluar-200/70 dark:border-evaluar-800 px-3 pb-3 font-medium">Económica</th>
                <th scope="col" className="px-3 pb-3 font-medium">MYPE</th>
                <th scope="col" className="border-r border-evaluar-200/70 dark:border-evaluar-800 px-3 pb-3 font-medium">Colindancia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ordenados.map((p) => {
                const et = (e: string) => p.etapas.find((x) => x.etapa === e);
                const base = p.puntajeSinBonificacion ?? p.puntajeTotal;
                const gana = finales?.buenaPro.postor === p.postor;
                return (
                  <tr key={p.postor}>
                    <th scope="row" className="bg-card px-5 py-4 text-left align-middle font-normal sm:sticky sm:left-0 sm:z-[1]">
                      <span className="block text-balance font-semibold leading-snug">{p.postor}</span>
                      <Integrantes postor={p} className="mt-0.5" />
                      {gana && <span className="mt-1 block text-[12.5px] font-semibold text-evaluar-600 dark:text-evaluar-400">Propuesta de buena pro</span>}
                      {conPendiente.has(p.postor) && <span className="mt-1 block text-[12.5px] font-medium text-amber-800 dark:text-amber-300">Resultado provisional</span>}
                    </th>
                    <td className={celda}>
                      <ResultadoDeEtapa etapa={et('admision')} />
                    </td>
                    <td className={celda}>
                      <ResultadoDeEtapa etapa={et('calificacion')} />
                    </td>
                    <td className={celda}>{et('evaluacion')?.omitida ? '—' : puntos(p.puntajeTecnico ?? 0)}</td>
                    <td className={celda}>
                      {p.rechazo?.rechazada ? <Pastilla tono="no_cumple">Rechazada</Pastilla> : p.descalificadoEconomica ? <Pastilla tono="no_cumple">Descalificada</Pastilla> : puntos(p.puntajeEconomico)}
                    </td>
                    <td className={cn(celda, 'font-semibold')}>{soloPrecio ? (p.accedeEconomica && p.ofertaEconomica ? enSoles(p.ofertaEconomica.monto) : '—') : puntos(base)}</td>
                    <td className={celda}>{puntosDe(p.postor, base, 'mype')}</td>
                    <td className={celda}>{puntosDe(p.postor, base, 'provincia')}</td>
                    <td className={cn(celda, 'bg-evaluar-50 dark:bg-evaluar-900/30')}>
                      {!soloPrecio && <span className="block text-xl font-bold tracking-tight">{puntos(p.puntajeTotal)}</span>}
                      <span className={cn('block', soloPrecio ? 'text-[15px] font-bold' : 'text-[12.5px] font-medium text-muted-foreground')}>{p.prelacion ? `Lugar ${p.prelacion}` : 'Sin lugar'}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Seccion titulo={empate ? `Empate entre ${empate.length} postores` : 'Resultado'} bajada={finales ? finales.buenaPro.fundamento : 'Falta la evaluación económica, que completa quien evalúa.'}>
          {empate && <Button onClick={() => ir('actuaciones')}>Resolver el empate</Button>}
        </Seccion>
        {(finales?.bonificaciones?.length ?? 0) > 0 && (
          <Seccion titulo="Sustento de las bonificaciones">
            <ul className="space-y-3 text-[13.5px] leading-relaxed">
              {finales!.bonificaciones!.map((b, i) => (
                <li key={i}>
                  <span className="font-semibold">{b.postor.replace(/\.$/, '')}.</span> {b.detalle}
                </li>
              ))}
            </ul>
          </Seccion>
        )}
      </div>
    </div>
  );
}
