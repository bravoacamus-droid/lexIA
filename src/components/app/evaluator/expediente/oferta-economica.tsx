'use client';

/**
 * La oferta económica por controles y el cuadro del requisito mínimo frente a
 * lo adicional (César, documento 32, fase 7, 28/12/2026). Antes el Anexo N° 6
 * era un párrafo; ahora cada inconsistencia dice dónde está, qué operación se
 * hizo, cuánto representa y qué corresponde hacer.
 */
import { AlertTriangle, CheckCircle2, CircleDashed, Info } from 'lucide-react';
import type { FichaRequisito, ResultadoPostor } from '@/lib/evaluacion/etapas';
import { NOMBRE_DEL_CONTROL, NOMBRE_DEL_RESULTADO, type EstadoDelControl, type HallazgoEconomico, type ResultadoDelHallazgo } from '@/lib/evaluacion/hallazgos-de-la-oferta';
import { cuadroCruzado } from '@/lib/evaluacion/requisito-y-factor';
import { Pastilla, puntos } from './piezas';

const TONO: Record<ResultadoDelHallazgo, 'cumple' | 'subsanable' | 'no_cumple' | 'revision_humana'> = {
  conforme: 'cumple',
  aritmetico_corregible: 'subsanable',
  prevalencia: 'cumple',
  material_intrascendente: 'cumple',
  subsanable: 'subsanable',
  incongruencia: 'no_cumple',
  no_verificable: 'revision_humana',
  no_admitido: 'no_cumple',
  por_verificar: 'revision_humana',
};
const ICONO: Record<EstadoDelControl['estado'], [typeof Info, string, string]> = {
  sin_observacion: [CheckCircle2, 'text-emerald-600 dark:text-emerald-400', 'Sin observación'],
  observado: [AlertTriangle, 'text-amber-600 dark:text-amber-400', 'Con observación'],
  no_verificable: [CircleDashed, 'text-muted-foreground', 'No se pudo comprobar'],
  aparte: [Info, 'text-muted-foreground', 'Se revisa aparte'],
  no_aplica: [CircleDashed, 'text-muted-foreground', 'No corresponde'],
};

const FILAS_A_LA_VISTA = 12;

function Hallazgo({ h }: { h: HallazgoEconomico }) {
  const datos: Array<[string, string | undefined]> = [
    ['Lo que se exige', h.exigencia],
    ['Lo ofertado', h.ofertado],
    ['Lo que resulta', h.correcto],
    ['Total en números', h.enNumeros],
    ['Diferencia', h.diferencia],
    ['Total en letras', h.enLetras],
    ['¿Se corrige sin tocar los precios unitarios?', h.corregible],
  ];
  return (
    <li className="overflow-hidden rounded-xl border border-border">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border bg-secondary/30 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[14.5px] font-semibold leading-snug">
            <span className="mr-2 text-[12.5px] font-medium tabular-nums text-muted-foreground">{h.codigo}</span>
            {h.titulo}
          </p>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            {h.ubicacion} · Gravedad {h.gravedad === 'alto' ? 'alta' : h.gravedad === 'medio' ? 'media' : 'baja'}
          </p>
        </div>
        <Pastilla tono={TONO[h.resultado]}>{NOMBRE_DEL_RESULTADO[h.resultado]}</Pastilla>
      </div>
      <div className="space-y-3 px-4 py-3.5 text-[14px] leading-relaxed">
        <p className="text-pretty">{h.observacion}</p>
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {datos
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className={v!.length > 70 ? 'sm:col-span-2' : undefined}>
                <dt className="text-[12.5px] text-muted-foreground">{k}</dt>
                <dd className="text-pretty tabular-nums">{v}</dd>
              </div>
            ))}
        </dl>
        {!!h.filas?.length && (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Filas cuya multiplicación no da">
            <table className="w-full min-w-[560px] text-left text-[13.5px]">
              <thead className="border-b border-border text-[12.5px] text-muted-foreground">
                <tr>
                  {['Partida', 'Cantidad', 'Precio unitario', 'Dice', 'Corresponde', 'Diferencia'].map((t) => (
                    <th key={t} scope="col" className="py-1.5 pr-4 font-medium">{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {h.filas.slice(0, FILAS_A_LA_VISTA).map((f, i) => (
                  <tr key={i} className="align-top tabular-nums">
                    <th scope="row" className="py-2 pr-4 font-medium">{f.partida}</th>
                    <td className="whitespace-nowrap py-2 pr-4">{f.cantidad}</td>
                    <td className="whitespace-nowrap py-2 pr-4">{f.precioUnitario}</td>
                    <td className="whitespace-nowrap py-2 pr-4">{f.declarado}</td>
                    <td className="whitespace-nowrap py-2 pr-4">{f.correcto}</td>
                    <td className="whitespace-nowrap py-2 pr-4">{f.diferencia}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {h.filas.length > FILAS_A_LA_VISTA && <p className="pt-2 text-[13px] text-muted-foreground">Y {h.filas.length - FILAS_A_LA_VISTA} filas más, que salen completas en los anexos en Word.</p>}
          </div>
        )}
        {h.operacion && <p className="overflow-x-auto rounded-lg bg-secondary/50 px-3 py-2 text-[13.5px] tabular-nums">{h.operacion}</p>}
        {h.consecuencia && <p className="text-pretty">{h.consecuencia}</p>}
        <p className="text-pretty">
          <span className="font-semibold">Qué corresponde: </span>
          {h.recomendacion}
        </p>
        <p className="text-pretty text-[13px] text-muted-foreground">Sustento: {h.sustento}</p>
      </div>
    </li>
  );
}

export function OfertaPorControles({ ficha }: { ficha: FichaRequisito }) {
  const r = ficha.ofertaRevisada;
  if (!r || (r.controles.length === 0 && r.hallazgos.length === 0)) return null;
  return (
    <div className="space-y-3">
      {r.controles.length > 0 && (
        <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {r.controles.map((c) => {
            const [Icono, color, estado] = ICONO[c.estado];
            return (
              <li key={c.control} className="flex gap-2 text-[13.5px] leading-snug">
                <Icono aria-hidden className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} />
                <span>
                  <span className="font-semibold">{NOMBRE_DEL_CONTROL[c.control]}</span>
                  <span className="block text-pretty text-muted-foreground">
                    {estado}
                    {c.estado === 'observado' ? `: ${c.nota}` : `. ${c.nota}`}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {r.hallazgos.length > 0 && (
        <ul className="space-y-3">
          {r.hallazgos.map((h) => (
            <Hallazgo key={h.codigo} h={h} />
          ))}
        </ul>
      )}
    </div>
  );
}

const CALIFICA = { cumple: 'Cumple', no_cumple: 'No cumple', por_verificar: 'Por verificar' } as const;

export function MinimoYAdicional({ postor }: { postor: ResultadoPostor }) {
  const c = cuadroCruzado(postor);
  if (!c) return null;
  return (
    <section aria-labelledby="minimo-y-adicional" className="border-t border-border px-5 py-5">
      <h4 id="minimo-y-adicional" className="text-[15px] font-semibold">Lo mínimo para calificar y lo adicional para puntuar</h4>
      <p className="mt-1 max-w-[70ch] text-pretty text-[13.5px] leading-relaxed text-muted-foreground">
        Son dos exámenes distintos sobre los mismos documentos: no llegar a lo adicional quita puntos, pero no descalifica.
      </p>
      <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Cuadro de lo mínimo y lo adicional">
        <table className="w-full min-w-[640px] text-left text-[13.5px]">
          <thead className="border-b border-border text-[12.5px] text-muted-foreground">
            <tr>
              {['Qué se mide', 'Mínimo', 'Acredita', 'Calificación', 'Para el puntaje', '¿Llega?'].map((t) => (
                <th key={t} scope="col" className="py-2 pr-4 font-medium">{t}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {c.filas.map((f, i) => (
              <tr key={i} className="align-top">
                <th scope="row" className="py-2.5 pr-4 font-semibold">
                  {f.concepto}
                  {f.de && <span className="block font-normal text-muted-foreground">{f.de}</span>}
                </th>
                <td className="py-2.5 pr-4 tabular-nums">{f.minimo}</td>
                <td className="py-2.5 pr-4 tabular-nums">{f.acreditado}</td>
                <td className="py-2.5 pr-4">{CALIFICA[f.calificacion]}</td>
                <td className="py-2.5 pr-4 tabular-nums">{f.adicional}</td>
                <td className="py-2.5 pr-4">{f.supera === null ? '—' : f.supera ? 'Sí' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-3 space-y-1.5 text-[13.5px] leading-relaxed">
        {c.puntajes.map((p, i) => (
          <li key={i} className="text-pretty">
            <span className="font-semibold">{p.factor}: {p.porDecidir ? 'por decidir' : `${puntos(p.puntaje)}${p.maximo !== null ? ` de ${puntos(p.maximo)}` : ''} puntos`}.</span> {p.detalle}
          </li>
        ))}
      </ul>
    </section>
  );
}
