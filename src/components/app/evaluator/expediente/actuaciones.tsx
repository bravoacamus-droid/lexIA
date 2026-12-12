'use client';

/**
 * Actuaciones: lo que se gestiona con los postores después del análisis
 * (prototipo de César, 12/12/2026). Cada tarjeta dice el paso que sigue,
 * da la carta y registra la respuesta.
 *
 * Los documentos que hay que leer —la subsanación, el detalle de la
 * composición, el acta de negociación— van juntos a la segunda evaluación,
 * que no vuelve a evaluar las ofertas (César, doc 13, 10/10/2026). Lo demás
 * se registra sin IA (`lib/evaluacion/actuaciones.ts`).
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarClock, CheckCircle2, Download, FilePlus2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PdfDropzone } from '@/components/app/evaluator/pdf-dropzone';
import { ControlDePlataformas } from '@/components/app/evaluator/control-de-plataformas';
import { ProveedoresOece } from '@/components/app/evaluator/proveedores-oece';
import { hoyISO, sumarDiasHabiles } from '@/lib/ejecucion/regimen';
import type { ResultadoPostor, SupuestoDeComposicion } from '@/lib/evaluacion/etapas';
import { basesDelExpediente, enSoles, fechaLarga, SIGUIENTE_PASO } from '@/lib/evaluacion/expediente';
import { loObservado, tieneQueSubsanar } from '@/lib/evaluacion/observados';
import { Campo, CampoDeMonto, montoEscrito } from './datos-del-expediente';
import { Muestras } from './muestras';
import { Integrantes, Opciones, puntos, Seccion, useExpediente } from './piezas';
import type { ResultadoEtapas } from './tipos';

type TipoDeDocumento = 'subsanacion' | 'rechazo' | 'negociacion';
interface Subido {
  name: string;
  path: string;
  size: number;
  partes?: string[];
}

/** Lo que se va juntando para la segunda evaluación. */
function useDocumentosNuevos() {
  const { id } = useExpediente();
  const router = useRouter();
  const [subidos, setSubidos] = useState<Record<string, Subido | null>>({});
  const [noSubsanaron, setNoSubsanaron] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const clave = (postor: string, tipo: TipoDeDocumento) => JSON.stringify([postor, tipo]);

  async function evaluar() {
    setEnviando(true);
    try {
      const documentos = Object.entries(subidos).flatMap(([k, s]) => {
        const [postor, tipo] = JSON.parse(k) as [string, TipoDeDocumento];
        return s ? [{ postor, tipo, nombre: s.name, path: s.path, partes: s.partes }] : [];
      });
      const r = await fetch(`/api/evaluations/${id}/ronda`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentos, noSubsanaron }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.detail ?? j.error ?? `HTTP ${r.status}`);
      toast.success('Evaluando los documentos nuevos');
      router.refresh();
    } catch (e) {
      toast.error(`No se pudo iniciar la segunda evaluación: ${(e as Error).message}`);
      setEnviando(false);
    }
  }
  return {
    de: (postor: string, tipo: TipoDeDocumento) => subidos[clave(postor, tipo)] ?? null,
    poner: (postor: string, tipo: TipoDeDocumento, s: Subido | null) => setSubidos((x) => ({ ...x, [clave(postor, tipo)]: s })),
    noPresento: (postor: string) => noSubsanaron.includes(postor),
    marcar: (postor: string, si: boolean) => setNoSubsanaron((x) => (si ? [...x.filter((y) => y !== postor), postor] : x.filter((y) => y !== postor))),
    archivos: Object.values(subidos).filter(Boolean).length,
    sinRespuesta: noSubsanaron.length,
    evaluar,
    enviando,
  };
}
type Documentos = ReturnType<typeof useDocumentosNuevos>;

export function Actuaciones({ resultado }: { resultado: ResultadoEtapas }) {
  const { id, ejemplo, ir } = useExpediente();
  const docs = useDocumentosNuevos();
  const { postores, finales, rondas = [] } = resultado;
  const observados = postores.filter(tieneQueSubsanar);
  const bajas = finales?.rechazo ?? [];
  const neg = finales?.negociacion;
  const conCuantia = postores.filter((p) => p.presupuesto || p.montoNegociado || p.negociacionCerrada);
  const empatados = finales?.buenaPro.empate;
  const desempatado = postores.find((p) => p.desempate);
  const nada = !observados.length && !bajas.length && !neg && !conCuantia.length && !empatados && !desempatado;
  const listos = docs.archivos + docs.sinRespuesta;

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">Actuaciones</h2>
        <p className="mt-1 max-w-[75ch] text-pretty text-[14px] leading-relaxed text-muted-foreground">{finales?.precalificacion ? 'Lo que se gestiona con los postores antes de cerrar la lista. Cada registro actualiza la lista y el acta.' : 'Lo que se gestiona con los postores antes de la buena pro. Cada registro actualiza los puntajes, la prelación y el acta.'}</p>
      </header>

      {nada && (
        <p className="flex items-center gap-3 rounded-2xl border border-border bg-card px-5 py-4 text-[14px] shadow-soft">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
          <span>{finales?.precalificacion ? 'No hay subsanaciones que atender.' : 'No hay subsanaciones, ofertas bajas, montos por negociar ni empates que atender.'}</span>
        </p>
      )}

      <Muestras postores={postores} datos={resultado.expediente} />
      {observados.map((p) => (
        <Subsanacion key={p.postor} postor={p} docs={docs} />
      ))}
      {bajas.map((r) => {
        const p = postores.find((x) => x.postor === r.postor);
        return p ? <OfertaBaja key={p.postor} postor={p} fundamento={r.fundamento} docs={docs} /> : null;
      })}
      {(neg || conCuantia.length > 0) && <CuantiaSuperada resultado={resultado} docs={docs} />}
      {(empatados || desempatado) && <Empate resultado={resultado} />}

      {listos > 0 && (
        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-noche-800 px-5 py-4 text-white shadow-2xl">
          <p className="min-w-0 text-[14px] leading-relaxed">
            <span className="font-semibold">
              {[docs.archivos ? `${docs.archivos} ${docs.archivos === 1 ? 'documento nuevo' : 'documentos nuevos'}` : '', docs.sinRespuesta ? `${docs.sinRespuesta} sin respuesta` : ''].filter(Boolean).join(' y ')}.
            </span>{' '}
            <span className="text-white/75">Se evalúa solo esto sobre los resultados de la primera acta.</span>
          </p>
          <Button onClick={docs.evaluar} loading={docs.enviando} disabled={ejemplo} className="bg-white text-noche-900 hover:bg-white/90 dark:bg-white dark:hover:bg-white/90">
            <FilePlus2 className="h-4 w-4" /> Volver a evaluar
          </Button>
        </div>
      )}

      <ProveedoresOece id={id} postores={postores} soloLectura={ejemplo} />
      <ControlDePlataformas id={id} postores={postores} finales={finales} soloLectura={ejemplo} />

      {rondas.length > 0 && (
        <Seccion titulo="Evaluaciones posteriores a la primera acta">
          <ol className="space-y-4">
            {rondas.map((r) => (
              <li key={r.numero} className="text-[13.5px] leading-relaxed">
                <p className="font-semibold">
                  Sesión {r.numero + 1}, {new Date(r.fecha).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'long', timeStyle: 'short' })}
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {r.cambios.flatMap((c) =>
                    c.cambios.map((x, i) => (
                      <li key={`${c.postor}-${i}`}>
                        <span className="font-medium">{c.postor}</span>: {x}
                      </li>
                    )),
                  )}
                </ul>
              </li>
            ))}
          </ol>
        </Seccion>
      )}

      {(finales?.antecedentes?.length ?? 0) > 0 && (
        <Seccion titulo="Casos del Tribunal sobre estos temas" bajada="Elegidos de la guía por parecido. Confirma si son comparables antes de citarlos.">
          <ul className="space-y-2 text-[13.5px] leading-relaxed">
            {finales!.antecedentes!.map((a) => (
              <li key={`${a.etapa}-${a.resolucion}`}>
                <span className="font-semibold">{a.resolucion}</span>: {a.recordar}
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      <div className="flex justify-end">
        <Button variant="outline" onClick={() => ir('buena-pro')}>
          {finales?.precalificacion ? 'Ir a la lista de precalificados' : 'Ir a la buena pro'}
        </Button>
      </div>
    </div>
  );
}

/** Descargar en Word; en el ejemplo no hay nada guardado que descargar. */
function Carta({ ruta, children, variante = 'outline' }: { ruta: string; children: React.ReactNode; variante?: 'outline' | 'default' }) {
  const { id, ejemplo } = useExpediente();
  if (ejemplo)
    return (
      <Button variant={variante} disabled>
        <Download className="h-4 w-4" /> {children}
      </Button>
    );
  return (
    <Button asChild variant={variante}>
      <a href={`/api/evaluations/${id}/${ruta}`} download>
        <Download className="h-4 w-4" /> {children}
      </a>
    </Button>
  );
}

/** Los pasos de una gestión: los hechos, el que toca y lo que viene. */
function Pasos({ pasos, actual }: { pasos: string[]; actual: number }) {
  return (
    <ol className="mb-5 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
      {pasos.map((p, i) => (
        <li key={p} aria-current={i === actual ? 'step' : undefined} className={i === actual ? 'flex items-center gap-2 font-semibold' : 'flex items-center gap-2 text-muted-foreground'}>
          {i < actual ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-label="Hecho" />
          ) : (
            <span aria-hidden className={i === actual ? 'h-2.5 w-2.5 rounded-full bg-evaluar-500 ring-4 ring-evaluar-100 dark:ring-evaluar-900' : 'h-2.5 w-2.5 rounded-full border-2 border-muted-foreground/40'} />
          )}
          {p}
        </li>
      ))}
    </ol>
  );
}

/** Pide una fecha de notificación y la guarda. */
function FechaDeNotificacion({ id, previa, etiqueta, alGuardar }: { id: string; previa?: string; etiqueta: string; alGuardar: (f: string) => Promise<boolean> }) {
  const { enviando } = useExpediente();
  const [fecha, setFecha] = useState(previa ?? '');
  const hoy = hoyISO();
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Campo etiqueta={etiqueta} htmlFor={id}>
        <Input id={id} type="date" max={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} className="h-10 w-[170px]" />
      </Campo>
      <Button variant="outline" disabled={!fecha || fecha > hoy || fecha === previa} loading={enviando} onClick={() => alGuardar(fecha)}>
        {previa ? 'Corregir fecha' : 'Registrar notificación'}
      </Button>
    </div>
  );
}

function Plazo({ vence, children }: { vence: string; children: React.ReactNode }) {
  const vencido = vence < hoyISO();
  return (
    <p className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-[13.5px] leading-relaxed ${vencido ? 'bg-red-50 text-red-950 dark:bg-red-950/30 dark:text-red-100' : 'bg-secondary/60'}`}>
      <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>
        <span className="font-semibold">
          {vencido ? 'El plazo venció' : 'El plazo vence'} el {fechaLarga(vence)}.
        </span>{' '}
        {children}
      </span>
    </p>
  );
}

function Subsanacion({ postor: p, docs }: { postor: ResultadoPostor; docs: Documentos }) {
  const { registrar } = useExpediente();
  const notificada = p.subsanacion?.notificada;
  const sinPresentar = docs.noPresento(p.postor);
  const presento = !!docs.de(p.postor, 'subsanacion');
  return (
    <Seccion titulo={`Subsanación de ${p.postor}`} bajada="La oferta sigue vigente a condición de que subsane dentro del plazo (art. 78.4 del Reglamento).">
      <Integrantes postor={p} className="-mt-2 mb-4" />
      <Pasos pasos={['Notificar la carta', 'Esperar la respuesta', 'Volver a evaluar']} actual={presento || sinPresentar ? 2 : notificada ? 1 : 0} />
      <ul className="mb-5 divide-y divide-border rounded-xl border border-border">
        {loObservado(p).map((o, i) => (
          <li key={i} className="px-4 py-3 text-[13.5px] leading-relaxed">
            <span className="font-semibold">{o.requisito}</span>
            {(o.quePresentar || o.hallazgo) && <span className="block text-muted-foreground">{o.quePresentar || o.hallazgo}</span>}
          </li>
        ))}
      </ul>
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <Carta ruta={`carta?postor=${encodeURIComponent(p.postor)}`} variante={notificada ? 'outline' : 'default'}>
            Carta de subsanación
          </Carta>
          <FechaDeNotificacion
            key={notificada}
            id={`notificada-${p.postor}`}
            previa={notificada}
            etiqueta="Fecha de notificación"
            alGuardar={(f) => registrar({ accion: 'subsanacion', postor: p.postor, notificada: f }, 'Notificación registrada')}
          />
        </div>
        {notificada && (
          <>
            <Plazo vence={sumarDiasHabiles(notificada, 2)}>
              Son dos días hábiles desde el día siguiente de la notificación. Si el postor pide ampliación y se le concede, vence el {fechaLarga(sumarDiasHabiles(notificada, 4))}. El cálculo no incluye los días no laborables que se declaran para el sector público.
            </Plazo>
            <Opciones
              etiqueta="Respuesta del postor"
              valor={sinPresentar ? 'no' : 'si'}
              opciones={[
                ['si', 'Presentó documentos'],
                ['no', 'No presentó en el plazo'],
              ]}
              alElegir={(v) => docs.marcar(p.postor, v === 'no')}
            />
            {sinPresentar ? (
              <p className="text-[13.5px] leading-relaxed text-muted-foreground">Al volver a evaluar, lo observado pasará a no cumplir.</p>
            ) : (
              <PdfDropzone folder="evaluations/ronda" value={docs.de(p.postor, 'subsanacion')} onChange={(v) => docs.poner(p.postor, 'subsanacion', v)} label="Sube lo que presentó el postor" compact dividir />
            )}
          </>
        )}
      </div>
    </Seccion>
  );
}

const SUPUESTOS: Array<[SupuestoDeComposicion, string]> = [
  ['sustancialmente_baja', 'Sustancialmente por debajo de la cuantía'],
  ['prestacion_omitida', 'Omite alguna prestación'],
  ['prestacion_insuficiente', 'Prestaciones sin presupuesto suficiente'],
];

function OfertaBaja({ postor: p, fundamento, docs }: { postor: ResultadoPostor; fundamento: string; docs: Documentos }) {
  const { registrar, enviando } = useExpediente();
  const c = p.composicion;
  const [supuesto, setSupuesto] = useState<SupuestoDeComposicion>(c?.supuesto ?? 'sustancialmente_baja');
  const decidir = (decision: 'solicitar' | 'no_solicitar' | null, aviso: string) => registrar({ accion: 'composicion', postor: p.postor, decision, ...(decision === 'solicitar' ? { supuesto } : {}) }, aviso);
  return (
    <Seccion titulo={`Oferta por debajo de la cuantía: ${p.postor}`} bajada={fundamento}>
      {p.rechazo ? (
        <p className="text-[14px] leading-relaxed">
          <span className="font-semibold">{p.rechazo.rechazada ? 'Oferta rechazada.' : 'Oferta no rechazada.'}</span> {p.rechazo.fundamento}
        </p>
      ) : c?.decision === 'no_solicitar' ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[14px]">Se registró que no corresponde pedir el detalle de su composición.</p>
          <Button variant="ghost" size="sm" disabled={enviando} onClick={() => decidir(null, 'Vuelve a quedar por decidir')}>
            <Undo2 className="h-4 w-4" /> Deshacer
          </Button>
        </div>
      ) : c?.decision === 'solicitar' ? (
        <div className="space-y-4">
          <Pasos pasos={['Notificar la solicitud', 'Recibir el detalle', 'Volver a evaluar']} actual={docs.de(p.postor, 'rechazo') ? 2 : c.notificada ? 1 : 0} />
          <div className="flex flex-wrap items-end gap-4">
            <Carta ruta={`solicitud?tipo=composicion&postor=${encodeURIComponent(p.postor)}`} variante={c.notificada ? 'outline' : 'default'}>
              Solicitud en Word
            </Carta>
            <FechaDeNotificacion
              key={c.notificada}
              id={`composicion-${p.postor}`}
              previa={c.notificada}
              etiqueta="Fecha de notificación"
              alGuardar={(f) => registrar({ accion: 'composicion', postor: p.postor, decision: 'solicitar', supuesto: c.supuesto ?? supuesto, notificada: f }, 'Notificación registrada')}
            />
            <Button variant="ghost" disabled={enviando} onClick={() => decidir(null, 'Vuelve a quedar por decidir')}>
              <Undo2 className="h-4 w-4" /> Deshacer
            </Button>
          </div>
          {c.notificada && (
            <>
              <Plazo vence={sumarDiasHabiles(c.notificada, 2)}>Es el plazo mínimo, de dos días hábiles (art. 132.6). Si la carta da más días, vale el de la carta.</Plazo>
              <PdfDropzone folder="evaluations/ronda" value={docs.de(p.postor, 'rechazo')} onChange={(v) => docs.poner(p.postor, 'rechazo', v)} label="Sube el detalle de la composición o la decisión de rechazo" compact dividir />
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <Campo etiqueta="¿Por qué supuesto se pediría el detalle? (art. 132.5)">
            <Opciones etiqueta="Supuesto" valor={supuesto} opciones={SUPUESTOS} alElegir={setSupuesto} />
          </Campo>
          <div className="flex flex-wrap gap-2">
            <Button loading={enviando} onClick={() => decidir('solicitar', 'Se pedirá el detalle de la composición')}>
              Pedir el detalle
            </Button>
            <Button variant="outline" disabled={enviando} onClick={() => decidir('no_solicitar', 'Registrado: no corresponde pedirlo')}>
              No corresponde pedirlo
            </Button>
          </div>
        </div>
      )}
    </Seccion>
  );
}

const CIERRE = {
  no_acepta: 'No aceptó la reducción.',
  no_contesta: 'No respondió a la solicitud.',
  sin_recursos: 'No había recursos para el monto reducido.',
} as const;

function CuantiaSuperada({ resultado, docs }: { resultado: ResultadoEtapas; docs: Documentos }) {
  const { registrar, enviando } = useExpediente();
  const { postores, finales } = resultado;
  const neg = finales?.negociacion;
  const p = postores.find((x) => x.postor === neg?.postor);
  const cuantia = basesDelExpediente(resultado.bases, resultado.expediente).procedimiento.cuantiaMonto;
  const cerrados = postores.filter((x) => x.negociacionCerrada);
  const estado = neg ? neg.estado ?? 'por_cubrir' : null;
  const registrado = postores.some((x) => x.presupuesto || x.montoNegociado || x.negociacionCerrada);
  const monto = p?.montoNegociado?.monto ?? p?.ofertaEconomica?.monto;
  const resuelta = estado === 'cubierta' || estado === 'acordada';

  return (
    <Seccion
      titulo={p ? `Oferta que supera la cuantía: ${p.postor}` : 'Ofertas que superaron la cuantía'}
      bajada={neg?.fundamento}
      accion={
        registrado && (
          <Button variant="ghost" size="sm" disabled={enviando} onClick={() => registrar({ accion: 'rehacer_cuantia' }, 'Se borró lo registrado sobre la cuantía')}>
            <Undo2 className="h-4 w-4" /> Empezar de nuevo
          </Button>
        )
      }
    >
      {cerrados.length > 0 && (
        <ul className="mb-4 space-y-1 text-[13.5px] leading-relaxed text-muted-foreground">
          {cerrados.map((x) => (
            <li key={x.postor}>
              <span className="font-medium text-foreground">{x.postor.replace(/\.$/, '')}.</span> {CIERRE[x.negociacionCerrada!.motivo]}
            </li>
          ))}
        </ul>
      )}
      {p && estado && (
        <div className="space-y-5">
          <p className="text-[15px]">
            {p.montoNegociado ? 'Monto reducido' : 'Oferta'}: <span className="font-bold tabular-nums">{monto ? enSoles(monto) : '—'}</span>
            {cuantia && (
              <span className="text-muted-foreground">
                {' '}
                frente a una cuantía de <span className="tabular-nums">{enSoles(cuantia)}</span>
              </span>
            )}
          </p>
          {resuelta ? (
            <p className="flex items-center gap-2 text-[14px] font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" aria-hidden /> {SIGUIENTE_PASO[estado]}
            </p>
          ) : estado === 'por_cubrir' || estado === 'insuficiente' ? (
            <Presupuesto key={`${p.postor}-${monto}`} postor={p.postor} />
          ) : (
            <>
              {estado === 'sin_recursos' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-secondary/60 px-4 py-3">
                  <p className="max-w-[60ch] text-[13.5px] leading-relaxed">Sin recursos para el monto reducido puedes seguir con el siguiente postor de la prelación o registrar una reducción mayor.</p>
                  <Button loading={enviando} onClick={() => registrar({ accion: 'siguiente', postor: p.postor }, 'Se continúa con el siguiente postor')}>
                    Pasar al siguiente postor
                  </Button>
                </div>
              )}
              <Negociacion key={`${p.postor}-${monto}`} postor={p.postor} docs={docs} />
            </>
          )}
        </div>
      )}
    </Seccion>
  );
}

function Presupuesto({ postor }: { postor: string }) {
  const { registrar, enviando } = useExpediente();
  const [documento, setDocumento] = useState('');
  const guardar = (confirmado: boolean) => registrar({ accion: 'presupuesto', postor, confirmado, ...(documento.trim() ? { documento: documento.trim() } : {}) }, confirmado ? 'Registrado: hay recursos' : 'Registrado: no hay recursos');
  return (
    <div className="space-y-4">
      <Campo etiqueta="Informe de la oficina de presupuesto" htmlFor="presupuesto-doc" className="max-w-md">
        <Input id="presupuesto-doc" autoComplete="off" value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="Memorando N.° 120-2026-OPP" maxLength={200} />
      </Campo>
      <div className="flex flex-wrap gap-2">
        <Button loading={enviando} onClick={() => guardar(true)}>
          Confirmó los recursos
        </Button>
        <Button variant="outline" disabled={enviando} onClick={() => guardar(false)}>
          No hay recursos
        </Button>
      </div>
    </div>
  );
}

function Negociacion({ postor, docs }: { postor: string; docs: Documentos }) {
  const { registrar, enviando } = useExpediente();
  const [respuesta, setRespuesta] = useState<'acepta' | 'no_acepta' | 'no_contesta' | null>(null);
  const [monto, setMonto] = useState('');
  const [documento, setDocumento] = useState('');
  const [prestaciones, setPrestaciones] = useState(false);
  const [noObjecion, setNoObjecion] = useState('');
  const n = montoEscrito(monto);
  const listo = respuesta && (respuesta !== 'acepta' || (n && (!prestaciones || noObjecion.trim())));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!listo || !respuesta) return;
        void registrar(
          {
            accion: 'negociacion',
            postor,
            respuesta,
            ...(respuesta === 'acepta' ? { monto: n, documento: documento.trim() || undefined, prestaciones, noObjecion: prestaciones ? noObjecion.trim() : undefined } : {}),
          },
          respuesta === 'acepta' ? 'Monto reducido registrado' : 'Registrado: se continúa con el siguiente postor',
        );
      }}
    >
      <Carta ruta={`solicitud?tipo=reduccion&postor=${encodeURIComponent(postor)}`}>Solicitud de reducción en Word</Carta>
      <Campo etiqueta="Respuesta del postor">
        <Opciones
          etiqueta="Respuesta del postor"
          valor={respuesta}
          opciones={[
            ['acepta', 'Aceptó reducir'],
            ['no_acepta', 'No aceptó'],
            ['no_contesta', 'No respondió'],
          ]}
          alElegir={setRespuesta}
        />
      </Campo>
      {respuesta === 'acepta' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Monto reducido" htmlFor="negociado-monto">
              <CampoDeMonto id="negociado-monto" valor={monto} alCambiar={setMonto} />
            </Campo>
            <Campo etiqueta="Acta de negociación" htmlFor="negociado-doc">
              <Input id="negociado-doc" autoComplete="off" className="h-11" value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="Acta de negociación N.° 01-2026" maxLength={200} />
            </Campo>
          </div>
          <label className="flex items-start gap-2.5 text-[13.5px] leading-relaxed">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-evaluar-600" checked={prestaciones} onChange={(e) => setPrestaciones(e.target.checked)} />
            <span>También se redujeron prestaciones o condiciones del requerimiento. No pueden ser las que dieron puntaje.</span>
          </label>
          {prestaciones && (
            <Campo etiqueta="No objeción del área usuaria" htmlFor="negociado-no-objecion" className="max-w-md">
              <Input id="negociado-no-objecion" autoComplete="off" value={noObjecion} onChange={(e) => setNoObjecion(e.target.value)} placeholder="Informe N.° 088-2026-GI" maxLength={200} />
            </Campo>
          )}
        </>
      )}
      {respuesta ? (
        <Button type="submit" disabled={!listo} loading={enviando}>
          Registrar respuesta
        </Button>
      ) : (
        <details>
          <summary className="cursor-pointer text-[13.5px] font-medium text-evaluar-600 dark:text-evaluar-400">Prefiero subir el acta de negociación para que A-LexIA la lea</summary>
          <div className="mt-3">
            <PdfDropzone folder="evaluations/ronda" value={docs.de(postor, 'negociacion')} onChange={(v) => docs.poner(postor, 'negociacion', v)} label="Acta o documento de negociación" compact dividir />
          </div>
        </details>
      )}
    </form>
  );
}

function Empate({ resultado }: { resultado: ResultadoEtapas }) {
  const { registrar, enviando } = useExpediente();
  const { postores, finales } = resultado;
  const ganador = postores.find((p) => p.desempate);
  const soloSorteo = finales?.perfil?.clase === 'comparacion_precios';
  const [criterio, setCriterio] = useState<'discapacidad' | 'sorteo' | null>(soloSorteo ? 'sorteo' : null);
  const [postor, setPostor] = useState<string | null>(null);
  if (ganador) {
    return (
      <Seccion titulo="Empate resuelto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[14px]">
            <span className="font-semibold">{ganador.postor}</span> ocupa el primer lugar {ganador.desempate!.criterio === 'sorteo' ? 'por sorteo' : 'por ser MYPE integrada por personas con discapacidad'}.
          </p>
          <Button variant="ghost" size="sm" disabled={enviando} onClick={() => registrar({ accion: 'desempate', postor: null }, 'Vuelve a quedar por resolver')}>
            <Undo2 className="h-4 w-4" /> Deshacer
          </Button>
        </div>
      </Seccion>
    );
  }
  const empatados = finales?.buenaPro.empate ?? [];
  return (
    <Seccion titulo={`Empate en el primer lugar entre ${empatados.length} postores`} bajada={finales?.buenaPro.fundamento}>
      <div className="space-y-4">
        {!soloSorteo && (
          <Campo etiqueta="¿Cómo se resolvió?">
            <Opciones
              etiqueta="Criterio de desempate"
              valor={criterio}
              opciones={[
                ['discapacidad', 'MYPE integrada por personas con discapacidad'],
                ['sorteo', 'Sorteo'],
              ]}
              alElegir={setCriterio}
            />
          </Campo>
        )}
        <Campo etiqueta={criterio === 'sorteo' ? 'Ganador del sorteo' : '¿Quién queda primero?'}>
          <Opciones etiqueta="Postor que queda primero" valor={postor} opciones={empatados.map((x) => [x, `${x}${typeof postores.find((p) => p.postor === x)?.puntajeTotal === 'number' ? ` · ${puntos(postores.find((p) => p.postor === x)!.puntajeTotal)} puntos` : ''}`])} alElegir={setPostor} />
        </Campo>
        <Button disabled={!criterio || !postor} loading={enviando} onClick={() => registrar({ accion: 'desempate', postor: postor!, criterio: criterio! }, 'Desempate registrado')}>
          Registrar desempate
        </Button>
      </div>
    </Seccion>
  );
}
