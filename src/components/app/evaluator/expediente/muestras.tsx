'use client';

/**
 * Las muestras físicas (prototipo de César: «¿Las bases exigen muestras
 * físicas?» e informe del especialista). A-LexIA no las puede ver: el
 * resultado lo registra quien evalúa y cuenta en la admisión.
 */
import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { ResultadoPostor } from '@/lib/evaluacion/etapas';
import { faltanMuestras, ID_MUESTRAS, type DatosDelExpediente } from '@/lib/evaluacion/expediente';
import { AYUDA_DEL_FUNDAMENTO, reparoDelFundamento } from '@/lib/evaluacion/motivacion';
import { Campo } from './datos-del-expediente';
import { Opciones, Pastilla, Seccion, useExpediente } from './piezas';

const fichaDe = (p: ResultadoPostor) => p.etapas.flatMap((e) => e.fichas).find((f) => f.id === ID_MUESTRAS);

export function Muestras({ postores, datos }: { postores: ResultadoPostor[]; datos?: DatosDelExpediente | null }) {
  const suyos = postores.filter((p) => fichaDe(p) || faltanMuestras(p, datos));
  if (!datos?.muestras && !suyos.length) return null;
  return (
    <Seccion titulo="Muestras físicas" bajada="Registra lo que concluyó quien las revisó. Cuenta en la admisión: la oferta que no cumple queda fuera.">
      {suyos.length ? (
        <ul className="divide-y divide-border">
          {suyos.map((p) => (
            <li key={p.postor} className="py-4 first:pt-1 last:pb-0">
              <Muestra postor={p} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-muted-foreground">No queda ninguna oferta admitida a la que evaluarle las muestras.</p>
      )}
    </Seccion>
  );
}

function Muestra({ postor: p }: { postor: ResultadoPostor }) {
  const { registrar, enviando } = useExpediente();
  const [resultado, setResultado] = useState<'cumple' | 'no_cumple' | null>(null);
  const [documento, setDocumento] = useState('');
  const [fundamento, setFundamento] = useState('');
  const id = p.postor.replace(/[^\w-]/g, '_');
  const registrada = fichaDe(p);
  if (registrada) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-[14.5px] font-semibold">
            {p.postor} <Pastilla tono={registrada.resultado}>{registrada.resultado === 'cumple' ? 'Cumple' : 'No cumple'}</Pastilla>
          </p>
          <p className="mt-1 text-pretty text-[13.5px] leading-relaxed text-muted-foreground">{registrada.hallazgo}</p>
        </div>
        {p.decisiones?.[ID_MUESTRAS] && (
          <Button variant="ghost" size="sm" disabled={enviando} onClick={() => registrar({ accion: 'muestras', postor: p.postor, resultado: null }, 'Vuelve a quedar pendiente')}>
            <Undo2 className="h-4 w-4" /> Deshacer
          </Button>
        )}
      </div>
    );
  }
  const sinMotivo = resultado === 'no_cumple' && fundamento.trim().length >= 10 && !!reparoDelFundamento(fundamento);
  const listo = !!resultado && !sinMotivo && fundamento.trim().length >= 10;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!listo) return;
        void registrar({ accion: 'muestras', postor: p.postor, resultado, documento: documento.trim() || undefined, fundamento: fundamento.trim() }, 'Resultado de las muestras registrado');
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14.5px] font-semibold">{p.postor}</p>
        <Opciones
          etiqueta={`Muestras de ${p.postor}`}
          valor={resultado}
          opciones={[
            ['cumple', 'Cumple'],
            ['no_cumple', 'No cumple: no se admite'],
          ]}
          alElegir={setResultado}
        />
      </div>
      {resultado && (
        <>
          <Campo etiqueta="Informe de evaluación de muestras" htmlFor={`muestra-doc-${id}`} className="max-w-md">
            <Input id={`muestra-doc-${id}`} autoComplete="off" value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="Informe N.° 031-2026-LAB" maxLength={200} />
          </Campo>
          <Campo etiqueta="Conclusión" htmlFor={`muestra-fund-${id}`}>
            <Textarea id={`muestra-fund-${id}`} rows={3} value={fundamento} onChange={(e) => setFundamento(e.target.value)} placeholder="Qué característica se comprobó, con qué método y qué resultó." maxLength={2000} aria-describedby={sinMotivo ? `muestra-motivo-${id}` : undefined} className="bg-card" />
            {sinMotivo && (
              <p id={`muestra-motivo-${id}`} role="status" className="mt-1.5 text-[13px] text-amber-800 dark:text-amber-300">
                {AYUDA_DEL_FUNDAMENTO}
              </p>
            )}
          </Campo>
          <Button type="submit" disabled={!listo} loading={enviando}>
            Registrar resultado
          </Button>
        </>
      )}
    </form>
  );
}
