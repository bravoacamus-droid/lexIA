'use client';

/**
 * Lo que dice el Buscador de Proveedores del OECE de cada postor, para
 * comprobar la veracidad del Anexo N° 3 (César, 11/12/2026). Qué lo deja no
 * admitido está en `lib/evaluacion/impedimento.ts`; lo demás informa.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, ExternalLink, History, HelpCircle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { ResultadoPostor } from '@/lib/evaluacion/etapas';
import { avisoDeMulta, nivelDe, URL_DEL_BUSCADOR, type ConsultaDeProveedor } from '@/lib/evaluacion/proveedores-oece';

const ASPECTO = {
  alerta: { icono: AlertTriangle, clase: 'text-red-700 dark:text-red-400', rotulo: 'Por revisar' },
  pendiente: { icono: HelpCircle, clase: 'text-amber-700 dark:text-amber-400', rotulo: 'Sin comprobar' },
  antecedentes: { icono: History, clase: 'text-foreground/90', rotulo: 'Solo antecedentes' },
  sin_registros: { icono: CheckCircle2, clase: 'text-emerald-700 dark:text-emerald-400', rotulo: 'Sin registros' },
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

export function ProveedoresOece({ id, postores, soloLectura = false }: { id: string; postores: ResultadoPostor[]; soloLectura?: boolean }) {
  const router = useRouter();
  const [consultas, setConsultas] = useState(() => Object.fromEntries(postores.map((p) => [p.postor, p.proveedores ?? []])));
  const [consultando, setConsultando] = useState(false);
  const todas = Object.values(consultas).flat();
  const ultima = todas.map((c) => c.consultado).sort()[0];

  async function consultar() {
    setConsultando(true);
    try {
      const r = await fetch(`/api/evaluations/${id}/proveedores`, { method: 'POST' });
      const j = (await r.json().catch(() => ({}))) as {
        detail?: string;
        error?: string;
        postores?: Array<{ postor: string; proveedores: ConsultaDeProveedor[] }>;
        sinRespuesta?: boolean;
        excluidos?: string[];
        readmitidos?: string[];
      };
      if (!r.ok || !j.postores) throw new Error(j.detail ?? j.error ?? `HTTP ${r.status}`);
      setConsultas(Object.fromEntries(j.postores.map((p) => [p.postor, p.proveedores])));
      if (j.excluidos?.length) toast.warning(`No admitido por inhabilitación vigente: ${j.excluidos.join(', ')}. Se recalcularon los puntajes y la prelación.`);
      if (j.readmitidos?.length) toast.info(`Ya no figura una inhabilitación vigente: ${j.readmitidos.join(', ')}. Recupera su evaluación.`);
      if (j.sinRespuesta) toast.warning('El OECE no respondió del todo. Revisa la fecha de cada consulta y vuelve a intentarlo.');
      else if (!j.excluidos?.length && !j.readmitidos?.length) toast.success('Consulta actualizada');
      router.refresh();
    } catch (e) {
      toast.error(`No se pudo consultar: ${(e as Error).message}`);
    } finally {
      setConsultando(false);
    }
  }

  return (
    <Card className="overflow-hidden rounded-2xl shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <h3 className="text-[17px] font-semibold tracking-tight">Postores en el Buscador de Proveedores del OECE</h3>
          <p className="text-xs text-muted-foreground">
            {ultima ? `Consulta del ${fecha(ultima)}. Repítala antes de otorgar la buena pro.` : 'Todavía no se ha consultado. La consulta es gratuita.'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={consultar} loading={consultando} disabled={soloLectura}>
          {!consultando && <RefreshCw className="h-4 w-4" />}
          {todas.length ? 'Volver a consultar' : 'Consultar'}
        </Button>
      </div>
      {todas.length > 0 && (
        <ul className="divide-y text-sm">
          {postores.map((p) => (
            <li key={p.postor} className="px-5 py-3.5">
              {avisoDeMulta(consultas[p.postor]) && (
                <p className="mb-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">{avisoDeMulta(consultas[p.postor])}</p>
              )}
              {p.consorcio?.length ? <p className="mb-2 font-medium text-foreground">{p.postor}</p> : null}
              <ul className={cn('space-y-3', p.consorcio?.length && 'border-l-2 border-border pl-3')}>
                {(consultas[p.postor] ?? []).map((c) => {
                  const { icono: Icono, clase, rotulo } = ASPECTO[nivelDe(c)];
                  const inhabilitado = c.estado === 'consultado' && c.hallazgos.some((h) => h.vigente && h.sancion?.startsWith('inhabilitacion'));
                  const nota = explicacion(c);
                  return (
                    <li key={c.nombre}>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <p className="text-foreground">
                          <span className="font-medium">{c.nombre}</span>
                          {c.ruc && c.estado !== 'otro_proveedor' ? <span className="text-muted-foreground"> · RUC {c.ruc}</span> : null}
                        </p>
                        <span className={cn('inline-flex items-center gap-1.5 font-medium', clase)}>
                          <Icono className="h-4 w-4 shrink-0" />
                          {inhabilitado ? 'Inhabilitación vigente' : rotulo}
                        </span>
                      </div>
                      {nota && <p className="mt-1 text-muted-foreground">{nota}</p>}
                      {c.hallazgos.length > 0 && (
                        <ul className="mt-1 list-disc space-y-1 pl-5 text-foreground/90">
                          {c.hallazgos.map((h, i) => (
                            <li key={i}>
                              {h.texto}
                              {h.clase === 'sancion' || h.clase === 'inhabilitacion' || h.clase === 'medida_cautelar' ? (
                                <span className={cn('font-medium', h.vigente !== false && 'text-red-700 dark:text-red-400')}>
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
      <p className="border-t px-5 py-3.5 text-xs text-muted-foreground">
        Una inhabilitación vigente del Tribunal o judicial deja al postor no admitido (art. 30 de la Ley); el comité lo ratifica en la Pladicop. La administrativa (Tipo 4.D) solo excluye a la persona natural que postula: si es una empresa, el comité ve si el inscrito firmó la oferta. Una multa impaga no impide admitir ni evaluar: obliga a una cláusula en el contrato.{' '}
        <a href={URL_DEL_BUSCADOR} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-foreground/90 underline">
          Abrir el buscador del OECE <ExternalLink className="h-3 w-3" />
        </a>
      </p>
    </Card>
  );
}
