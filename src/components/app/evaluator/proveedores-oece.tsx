'use client';

/**
 * Lo que dice el Buscador de Proveedores del OECE de cada postor, para
 * comprobar la veracidad del Anexo N° 3 (César, 11/12/2026). Informa; no
 * cambia el resultado de nadie.
 */
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, History, HelpCircle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { ResultadoPostor } from '@/lib/evaluacion/etapas';
import { nivelDe, URL_DEL_BUSCADOR, type ConsultaDeProveedor } from '@/lib/evaluacion/proveedores-oece';

const ASPECTO = {
  alerta: { icono: AlertTriangle, clase: 'text-red-700', rotulo: 'Por revisar' },
  pendiente: { icono: HelpCircle, clase: 'text-amber-700', rotulo: 'Sin comprobar' },
  antecedentes: { icono: History, clase: 'text-slate-700', rotulo: 'Antecedentes no vigentes' },
  sin_registros: { icono: CheckCircle2, clase: 'text-emerald-700', rotulo: 'Sin registros' },
} as const;

function explicacion(c: ConsultaDeProveedor): string | null {
  if (c.estado === 'ruc_no_leido') return 'No se pudo leer su RUC en la oferta: consúltelo en el buscador.';
  if (c.estado === 'sin_respuesta') return 'El OECE no respondió: vuelva a intentarlo o consúltelo en el buscador.';
  if (c.estado === 'otro_proveedor') return `El RUC leído en la oferta (${c.ruc}) es de ${c.razonSocial}: no se muestra lo de esa empresa. Compruebe el RUC del postor y consúltelo en el buscador.`;
  if (c.incompleto) return 'El OECE devolvió la ficha incompleta: lo que no aparece aquí puede existir. Compruébelo en el buscador.';
  return null;
}

/** Siempre en hora de Lima y de 24 horas: el servidor está en UTC y pintaría otra distinta. */
const fecha = (iso: string) =>
  new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export function ProveedoresOece({ id, postores }: { id: string; postores: ResultadoPostor[] }) {
  const [consultas, setConsultas] = useState(() => Object.fromEntries(postores.map((p) => [p.postor, p.proveedores ?? []])));
  const [consultando, setConsultando] = useState(false);
  const todas = Object.values(consultas).flat();
  const ultima = todas.map((c) => c.consultado).sort()[0];

  async function consultar() {
    setConsultando(true);
    try {
      const r = await fetch(`/api/evaluations/${id}/proveedores`, { method: 'POST' });
      const j = (await r.json().catch(() => ({}))) as { detail?: string; error?: string; postores?: Array<{ postor: string; proveedores: ConsultaDeProveedor[] }> };
      if (!r.ok || !j.postores) throw new Error(j.detail ?? j.error ?? `HTTP ${r.status}`);
      setConsultas(Object.fromEntries(j.postores.map((p) => [p.postor, p.proveedores])));
      toast.success('Consulta actualizada');
    } catch (e) {
      toast.error(`No se pudo consultar: ${(e as Error).message}`);
    } finally {
      setConsultando(false);
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-slate-50 px-4 py-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-800">Postores en el Buscador de Proveedores del OECE</h3>
          <p className="text-xs text-slate-500">
            {ultima ? `Consulta del ${fecha(ultima)}. Repítala antes de otorgar la buena pro.` : 'Todavía no se ha consultado.'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={consultar} loading={consultando}>
          {!consultando && <RefreshCw className="h-4 w-4" />}
          {todas.length ? 'Volver a consultar' : 'Consultar'}
        </Button>
      </div>
      {todas.length > 0 && (
        <ul className="divide-y text-sm">
          {postores.map((p) => (
            <li key={p.postor} className="px-4 py-3">
              {p.consorcio?.length ? <p className="mb-2 font-medium text-slate-900">{p.postor}</p> : null}
              <ul className={cn('space-y-3', p.consorcio?.length && 'border-l-2 border-slate-200 pl-3')}>
                {(consultas[p.postor] ?? []).map((c) => {
                  const { icono: Icono, clase, rotulo } = ASPECTO[nivelDe(c)];
                  const nota = explicacion(c);
                  return (
                    <li key={c.nombre}>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <p className="text-slate-900">
                          <span className="font-medium">{c.nombre}</span>
                          {c.ruc && c.estado !== 'otro_proveedor' ? <span className="text-slate-500"> · RUC {c.ruc}</span> : null}
                        </p>
                        <span className={cn('inline-flex items-center gap-1.5 font-medium', clase)}>
                          <Icono className="h-4 w-4 shrink-0" />
                          {rotulo}
                        </span>
                      </div>
                      {nota && <p className="mt-1 text-slate-600">{nota}</p>}
                      {c.hallazgos.length > 0 && (
                        <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-700">
                          {c.hallazgos.map((h, i) => (
                            <li key={i}>
                              {h.texto}
                              {h.clase === 'sancion' || h.clase === 'inhabilitacion' || h.clase === 'medida_cautelar' ? (
                                <span className={cn('font-medium', h.vigente !== false && 'text-red-700')}>
                                  {h.vigente === true ? ' · Vigente' : h.vigente === false ? ' · No vigente' : ' · Vigencia por comprobar'}
                                </span>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <p className="border-t px-4 py-3 text-xs text-slate-500">
        Esta consulta no cambia el resultado de ningún postor: si algo de aquí contradice su Anexo N° 3 o le impide contratar, lo decide el comité.{' '}
        <a href={URL_DEL_BUSCADOR} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-slate-700 underline">
          Abrir el buscador del OECE <ExternalLink className="h-3 w-3" />
        </a>
      </p>
    </Card>
  );
}
