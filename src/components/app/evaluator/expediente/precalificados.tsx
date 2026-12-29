'use client';

/**
 * El cierre de la subetapa inicial: la lista de precalificados, el acta y
 * el paso a las ofertas definitivas (art. 70.3 del Reglamento; «Confirmar
 * lista y habilitar segunda subetapa» del prototipo de César).
 */
import Link from 'next/link';
import { ArrowRight, ListChecks } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Pendiente } from '@/lib/evaluacion/expediente';
import { estadoDePrecalificacion } from '@/lib/evaluacion/precalificacion';
import { DatosDelActa } from './buena-pro';
import { ListaDePendientes } from './resumen';
import { Integrantes, Pastilla, Seccion, useExpediente } from './piezas';
import type { ResultadoEtapas } from './tipos';

const ORDINARIO = 'Publica la lista en la Pladicop e invita a los precalificados a presentar sus ofertas definitivas (arts. 70.3 y 70.4). Cuando las recibas, evalúalas aquí.';
const CON_NEGOCIACION = 'Publica la lista en la Pladicop e invita a los precalificados a presentar sus ofertas preliminares. Al cerrar las rondas de negociación (art. 76), evalúa aquí sus ofertas definitivas.';
const CON_DIALOGO = 'Publica la lista en la Pladicop e invita a los precalificados a presentar sus propuestas de solución. Al cerrar las rondas de diálogo (art. 77), evalúa aquí sus ofertas definitivas con el requerimiento definitivo.';

export function Precalificados({ resultado, pendientes }: { resultado: ResultadoEtapas; pendientes: Pendiente[] }) {
  const { id, ejemplo } = useExpediente();
  const { postores, finales, expediente } = resultado;
  const lista = finales!.precalificacion!;
  const deciden = pendientes.filter((p) => p.clase === 'decide');
  const n = lista.precalificados.length;
  const conDialogo = ['dialogo', 'precomercial', 'innovacion'].includes(expediente?.ruta ?? '');
  const cerrada = !finales?.desierto && !lista.porDefinir.length;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-evaluar-100 bg-evaluar-50 dark:border-evaluar-900/60 dark:bg-evaluar-900/25 px-6 py-7">
        <p className="flex items-center gap-2 text-[14px] font-semibold text-evaluar-700 dark:text-evaluar-300">
          <ListChecks className="h-4 w-4" aria-hidden /> Subetapa inicial de precalificación
        </p>
        <h2 className="mt-1.5 text-balance text-2xl font-semibold tracking-tight">
          {finales?.desierto ? 'Ningún postor precalificado' : `${n} ${n === 1 ? 'postor precalificado' : 'postores precalificados'}`}
          {lista.porDefinir.length > 0 && <span className="text-muted-foreground">, {lista.porDefinir.length} por definir</span>}
        </h2>
        <p className="mt-2 text-pretty text-[14px] leading-relaxed text-foreground/80">
          {finales?.desierto ?? (!cerrada ? 'Atiende lo pendiente para cerrar la lista.' : conDialogo ? CON_DIALOGO : expediente?.ruta === 'negociacion' ? CON_NEGOCIACION : ORDINARIO)}
        </p>
        {conDialogo && cerrada && n === 1 && <p className="mt-2 text-pretty text-[14px] font-medium leading-relaxed text-amber-800 dark:text-amber-300">Para el diálogo competitivo deben quedar como mínimo dos postores precalificados (art. 77.1).</p>}
        {cerrada && !ejemplo && (
          <Button asChild variant="evaluar" className="mt-5">
            <Link href={`/evaluador/nuevo?precalificacion=${id}`}>
              Evaluar las ofertas definitivas <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        )}
      </section>

      <Seccion titulo="Lista de postores">
        <ul className="divide-y divide-border">
          {postores.map((p) => {
            const e = estadoDePrecalificacion(p);
            const causa = p.etapas.find((x) => !x.omitida && x.resultado !== 'cumple')?.fundamento;
            return (
              <li key={p.postor} className="flex flex-col gap-2 py-4 first:pt-1 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                <div className="min-w-0">
                  <p className="text-balance text-[15px] font-semibold leading-snug">{p.postor}</p>
                  <Integrantes postor={p} className="mt-0.5" />
                  {e !== 'precalificado' && causa && <p className="mt-1.5 text-pretty text-[13.5px] leading-relaxed text-muted-foreground">{causa}</p>}
                </div>
                <Pastilla tono={e === 'precalificado' ? 'cumple' : e === 'no_precalificado' ? 'no_cumple' : 'revision_humana'} className="self-start">
                  {e === 'precalificado' ? 'Precalificado' : e === 'no_precalificado' ? 'No precalificado' : 'Por definir'}
                </Pastilla>
              </li>
            );
          })}
        </ul>
      </Seccion>

      {pendientes.length > 0 && (
        <Seccion titulo={deciden.length ? 'Falta para cerrar la lista' : 'Conviene hacerlo antes de firmar'}>
          <ListaDePendientes pendientes={[...deciden, ...pendientes.filter((p) => p.clase === 'verifica' && p.pestana !== 'buena-pro')]} />
        </Seccion>
      )}

      <DatosDelActa key={JSON.stringify(expediente ?? null)} datos={expediente} preliminar={deciden.length > 0} />
    </div>
  );
}
