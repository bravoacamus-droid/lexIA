'use client';

/**
 * El cuadro «Control de Plataformas Públicas Externas» (César,
 * «Consideraciones para bonificaciones», 11/12/2026) y, para quien solicitó
 * la bonificación MYPE, dónde registrar lo que figura en el REMYPE.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { EtapasFinales } from '@/lib/evaluacion/economica';
import type { ResultadoPostor } from '@/lib/evaluacion/etapas';
import { controlDePlataformas } from '@/lib/evaluacion/plataformas';

const URL_REMYPE = 'https://apps.trabajo.gob.pe/consultas-remype/app/index.html';

function RegistrarRemype({ id, postor }: { id: string; postor: ResultadoPostor }) {
  const router = useRouter();
  const nombres = postor.consorcio?.length ? postor.consorcio.map((c) => c.nombre) : [postor.postor];
  const [marcas, setMarcas] = useState<Record<string, boolean | undefined>>(() => Object.fromEntries((postor.remype?.sujetos ?? []).map((s) => [s.nombre, s.acreditado])));
  const [guardando, setGuardando] = useState(false);
  const completo = nombres.every((n) => marcas[n] !== undefined);

  async function guardar() {
    setGuardando(true);
    try {
      const r = await fetch(`/api/evaluations/${id}/remype`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ postor: postor.postor, sujetos: nombres.map((nombre) => ({ nombre, acreditado: marcas[nombre] })) }),
      });
      const j = (await r.json().catch(() => ({}))) as { detail?: string; error?: string };
      if (!r.ok) throw new Error(j.detail ?? j.error ?? `HTTP ${r.status}`);
      toast.success(nombres.every((n) => marcas[n]) ? 'Bonificación del 5 % confirmada' : 'Bonificación del 5 % retirada. Se recalcularon los puntajes y la prelación.');
      router.refresh();
    } catch (e) {
      toast.error(`No se pudo guardar: ${(e as Error).message}`);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <li className="px-5 py-3.5">
      <p className="font-medium text-foreground">{postor.postor}</p>
      <ul className="mt-2 space-y-2">
        {nombres.map((n) => {
          const ruc = postor.proveedores?.find((c) => c.nombre === n && c.estado === 'consultado')?.ruc;
          return (
            <li key={n} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-foreground/90">
                {nombres.length > 1 ? n : 'Estado en el REMYPE'}
                {ruc ? <span className="text-muted-foreground"> · RUC {ruc}</span> : null}
              </span>
              <span role="group" aria-label={`Estado de ${n} en el REMYPE`} className="inline-flex gap-1">
                {([true, false] as const).map((v) => (
                  <Button
                    key={String(v)}
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-pressed={marcas[n] === v}
                    className={cn(marcas[n] === v && (v ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-red-600 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'))}
                    onClick={() => setMarcas((m) => ({ ...m, [n]: v }))}
                  >
                    {v ? 'Acreditado' : 'No acreditado'}
                  </Button>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      <Button size="sm" className="mt-3" onClick={guardar} loading={guardando} disabled={!completo || guardando}>
        Guardar y recalcular
      </Button>
    </li>
  );
}

export function ControlDePlataformas({ id, postores, finales, soloLectura = false }: { id: string; postores: ResultadoPostor[]; finales?: EtapasFinales; soloLectura?: boolean }) {
  const filas = controlDePlataformas(postores, finales);
  // Donde el 5 % no aplica (bases o cuantía), el REMYPE no cambia nada.
  const porRegistrar = soloLectura ? [] : postores.filter((p) => finales?.bonificaciones?.some((b) => b.postor === p.postor && b.tipo === 'mype' && b.estado !== 'no_aplica'));
  if (!filas.length) return null;
  return (
    <Card className="overflow-hidden rounded-2xl shadow-soft">
      <div className="border-b border-border px-5 py-3.5">
        <h3 className="text-[17px] font-semibold tracking-tight">Control de plataformas públicas externas</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              {['Postor', 'Plataforma', 'Elemento verificado', 'Resultado', 'Impacto en la oferta'].map((c) => (
                <th key={c} scope="col" className="px-5 py-2.5 font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {filas.map((f, i) => (
              <tr key={i} className="align-top text-foreground/90">
                <td className="px-5 py-3.5 font-medium text-foreground">{f.postor}</td>
                <td className="px-5 py-3.5">{f.plataforma}</td>
                <td className="px-5 py-3.5">{f.elemento}</td>
                <td className="px-5 py-3.5">{f.resultado}</td>
                <td className="px-5 py-3.5">{f.impacto}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {porRegistrar.length > 0 && (
        <div className="border-t text-sm">
          <div className="px-5 pt-4">
            <h4 className="font-medium text-foreground">Bonificación MYPE: registra lo que figura en el REMYPE</h4>
            <p className="mt-1 text-muted-foreground">
              El portal pide un código de seguridad, por eso la consulta la hace el comité.{' '}
              <a href={URL_REMYPE} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-foreground/90 underline">
                Abrir el portal del REMYPE <ExternalLink className="h-3 w-3" />
              </a>
            </p>
          </div>
          <ul className="divide-y">
            {porRegistrar.map((p) => (
              <RegistrarRemype key={p.postor} id={id} postor={p} />
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
