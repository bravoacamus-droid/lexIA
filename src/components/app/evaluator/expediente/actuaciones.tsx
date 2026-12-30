'use client';

/**
 * Actuaciones: lo que se gestiona con los postores después del análisis
 * (prototipo de César, 12/12/2026). Cada tarjeta dice el paso que sigue,
 * da la carta y registra la respuesta.
 *
 * Los documentos que hay que leer —la subsanación y el detalle de la
 * composición— van juntos a la segunda evaluación, que no vuelve a evaluar
 * las ofertas (César, doc 13, 10/10/2026). Lo demás se registra sin IA
 * (`lib/evaluacion/actuaciones.ts`).
 *
 * César, doc 23 (14/12/2026): «debe tener habilitado todas las opciones que
 * tiene» su prototipo. De ahí la ruta del expediente, el resultado de cada
 * notificación con su plazo y su medio, la detección de empate aunque no
 * lo haya y la revisión conjunta al final.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CalendarClock, CheckCircle2, FilePlus2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PdfDropzone } from '@/components/app/evaluator/pdf-dropzone';
import { ControlDePlataformas } from '@/components/app/evaluator/control-de-plataformas';
import { ProveedoresOece } from '@/components/app/evaluator/proveedores-oece';
import { hoyISO, sumarDiasHabiles } from '@/lib/ejecucion/regimen';
import type { Etapa, ResultadoPostor, SupuestoDeComposicion } from '@/lib/evaluacion/etapas';
import { enSoles, fechaLarga, noSubsano, pendientesDelExpediente } from '@/lib/evaluacion/expediente';
import { loObservado, tieneQueSubsanar } from '@/lib/evaluacion/observados';
import { citaDeLaSubsanacion, sustentoDeLaSubsanacion } from '@/lib/evaluacion/sustento-de-la-subsanacion';
import { Adjunto, SiNo } from './adjunto';
import { Carta } from './carta';
import { CuantiaSuperada } from './cuantia-superada';
import { Campo } from './datos-del-expediente';
import { Muestras } from './muestras';
import { Integrantes, Opciones, puntos, Seccion, useExpediente } from './piezas';
import type { ResultadoEtapas } from './tipos';

type TipoDeDocumento = 'subsanacion' | 'rechazo';
interface Subido {
  name: string;
  path: string;
  size: number;
  partes?: string[];
}

/** Lo que se va juntando para la segunda evaluación. */
function useDocumentosNuevos(postores: ResultadoPostor[]) {
  const { id, ejemplo, reevaluar } = useExpediente();
  const router = useRouter();
  const [subidos, setSubidos] = useState<Record<string, Subido | null>>({});
  // Lo tiene registrado cada postor: presentar tarde o fuera del SEACE vale
  // igual que no presentar.
  const noSubsanaron = postores.filter((p) => tieneQueSubsanar(p) && noSubsano(p)).map((p) => p.postor);
  const vale = (k: string) => {
    const [postor, tipo] = JSON.parse(k) as [string, TipoDeDocumento];
    return tipo !== 'subsanacion' || !noSubsanaron.includes(postor);
  };
  const [enviando, setEnviando] = useState(false);
  const clave = (postor: string, tipo: TipoDeDocumento) => JSON.stringify([postor, tipo]);

  async function evaluar() {
    if (ejemplo) return void reevaluar();
    setEnviando(true);
    try {
      const documentos = Object.entries(subidos).flatMap(([k, s]) => {
        const [postor, tipo] = JSON.parse(k) as [string, TipoDeDocumento];
        return s && vale(k) ? [{ postor, tipo, nombre: s.name, path: s.path, partes: s.partes }] : [];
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
    archivos: Object.entries(subidos).filter(([k, s]) => s && vale(k)).length,
    sinRespuesta: noSubsanaron.length,
    evaluar,
    enviando,
  };
}
type Documentos = ReturnType<typeof useDocumentosNuevos>;

export function Actuaciones({ resultado }: { resultado: ResultadoEtapas }) {
  const { id, ejemplo, ir } = useExpediente();
  const { postores, finales, rondas = [] } = resultado;
  const docs = useDocumentosNuevos(postores);
  const observados = postores.filter(tieneQueSubsanar);
  const bajas = finales?.rechazo ?? [];
  const neg = finales?.negociacion;
  const conCuantia = postores.filter((p) => p.presupuesto || p.montoNegociado || p.negociacionCerrada || p.reduccion);
  const nada = !observados.length && !bajas.length && !neg && !conCuantia.length;

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">Actuaciones</h2>
        <p className="mt-1 text-pretty text-[14px] leading-relaxed text-muted-foreground">{finales?.precalificacion ? 'Lo que se gestiona con los postores antes de cerrar la lista. Cada registro actualiza la lista y el acta.' : 'Lo que se gestiona con los postores antes de la buena pro. Cada registro actualiza los puntajes, la prelación y el acta.'}</p>
      </header>

      <RutaDelExpediente resultado={resultado} />
      {nada && (
        <p className="flex items-center gap-3 rounded-2xl border border-border bg-card px-5 py-4 text-[14px] shadow-soft">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
          <span>{finales?.precalificacion ? 'No hay subsanaciones que atender.' : 'No hay subsanaciones, ofertas bajas ni montos por negociar.'}</span>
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
      {(neg || conCuantia.length > 0) && <CuantiaSuperada resultado={resultado} />}
      {!finales?.precalificacion && <Empate resultado={resultado} />}
      <RevisionConjunta resultado={resultado} docs={docs} />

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

const GUIA: Record<string, string> = {
  bienes: 'Artículo 132: precio, disponibilidad presupuestal y negociación cuando corresponda. Se puede pedir la composición de una oferta muy por debajo de la cuantía (132.5).',
  servicios: 'Artículos 132 y 133: distingue los servicios en general de los de operación o mantenimiento con diseño definido. Verifica primero el método que fijan las Bases.',
  consultoria: 'Confirma el método económico en las Bases, con sus reglas especiales si las hay. Si la oferta supera la cuantía, se aplica el artículo 132.',
  consultoria_obra: 'Artículos 166 y 167: verifica el mínimo aplicable antes de revisar el presupuesto para la primera oferta elegible.',
  obras: 'Artículos 165, 166 y 167: distingue solo construcción de diseño y construcción, e identifica el rubro evaluable antes de negociar.',
};
/** El objeto que eligió quien evalúa; si no, el de la clase de procedimiento. */
const OBJETO_DE_CLASE: Record<string, string> = { obra: 'obras', consultoria_obra: 'consultoria_obra', consultoria: 'consultoria', servicios: 'servicios', mantenimiento_vial: 'servicios', bienes: 'bienes' };

/** Qué artículos rigen lo económico en este expediente (prototipo de César). */
function RutaDelExpediente({ resultado }: { resultado: ResultadoEtapas }) {
  const { ir } = useExpediente();
  const perfil = resultado.finales?.perfil;
  const guia = GUIA[resultado.expediente?.objeto ?? OBJETO_DE_CLASE[perfil?.clase ?? ''] ?? ''];
  if (resultado.finales?.precalificacion || (!guia && !perfil)) return null;
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl border border-border bg-secondary/40 px-5 py-4">
      <div className="min-w-0 flex-1 basis-[28rem]">
        <h3 className="text-[14.5px] font-semibold">Ruta del expediente{perfil ? `: ${perfil.nombre}` : ''}</h3>
        {guia && <p className="mt-0.5 text-pretty text-[13.5px] leading-relaxed text-muted-foreground">{guia}</p>}
      </div>
      <Button variant="outline" size="sm" onClick={() => ir('economica')}>
        Revisar método económico
      </Button>
    </section>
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

const ETAPA_DE: Record<Etapa, string> = { admision: 'Admisión', calificacion: 'Calificación', evaluacion: 'Evaluación técnica' };

function Subsanacion({ postor: p, docs }: { postor: ResultadoPostor; docs: Documentos }) {
  const { registrar, enviando } = useExpediente();
  const s = p.subsanacion ?? {};
  const [notificacion, setNotificacion] = useState(s.notificacion ?? '');
  const guardar = (x: Partial<NonNullable<ResultadoPostor['subsanacion']>>, aviso: string) => registrar({ accion: 'subsanacion', postor: p.postor, ...s, ...x }, aviso);
  const tarde = s.respuesta === 'presento' && noSubsano(p);
  const observado = loObservado(p);
  const etapas = [...new Set(observado.map((o) => o.etapa))];
  return (
    <Seccion
      titulo={`Subsanación de ${p.postor}`}
      bajada="La oferta sigue vigente a condición de que subsane dentro del plazo (art. 78.4 del Reglamento)."
      accion={
        p.subsanacion && (
          <Button variant="ghost" size="sm" disabled={enviando} onClick={() => registrar({ accion: 'subsanacion', postor: p.postor, notificada: null }, 'Se borró lo registrado de la subsanación')}>
            <Undo2 className="h-4 w-4" /> Empezar de nuevo
          </Button>
        )
      }
    >
      <Integrantes postor={p} className="-mt-2 mb-4" />
      <Pasos pasos={['Notificar la carta', 'Registrar la respuesta', 'Volver a evaluar']} actual={noSubsano(p) || docs.de(p.postor, 'subsanacion') ? 2 : s.notificada || s.respuesta ? 1 : 0} />
      <div className="mb-5 space-y-4">
        {etapas.map((e) => (
          <div key={e}>
            <p className="mb-1.5 text-[13px] font-semibold text-amber-800 dark:text-amber-300">{ETAPA_DE[e]} · Subsanación</p>
            <ul className="divide-y divide-border rounded-xl border border-border">
              {observado
                .filter((o) => o.etapa === e)
                .map((o, i) => {
                  const sustento = sustentoDeLaSubsanacion(o);
                  return (
                    <li key={i} className="px-4 py-3 text-[13.5px] leading-relaxed">
                      <span className="font-semibold">{o.requisito}</span>
                      {(o.quePresentar || o.hallazgo) && <span className="block text-muted-foreground">{o.quePresentar || o.hallazgo}</span>}
                      <span className="mt-1.5 block">{sustento.condicion ?? sustento.regla}</span>
                      <span className="block text-[12.5px] text-muted-foreground">{citaDeLaSubsanacion(sustento)}</span>
                      {sustento.aviso && (
                        <span className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                          {sustento.aviso}
                        </span>
                      )}
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </div>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end gap-4">
          <Carta ruta={`carta?postor=${encodeURIComponent(p.postor)}`} variante={s.notificada || s.respuesta ? 'outline' : 'default'}>
            Carta de subsanación
          </Carta>
          <FechaDeNotificacion key={s.notificada} id={`notificada-${p.postor}`} previa={s.notificada} etiqueta="Fecha de notificación (opcional)" alGuardar={(f) => guardar({ notificada: f }, 'Notificación registrada')} />
        </div>
        <Adjunto
          id={`notificacion-${p.postor}`}
          etiqueta="Notificación al postor (opcional)"
          valor={notificacion}
          alCambiar={setNotificacion}
          alTerminar={(v) => v !== (s.notificacion ?? '') && void guardar({ notificacion: v || undefined }, 'Notificación registrada')}
          placeholder="Cargo de notificación"
        />
        {s.notificada && (
          <Plazo vence={sumarDiasHabiles(s.notificada, 2)}>
            Son dos días hábiles desde el día siguiente de la notificación. Si el postor pide ampliación y se le concede, vence el {fechaLarga(sumarDiasHabiles(s.notificada, 4))}. El cálculo no incluye los días no laborables que se declaran para el sector público.
          </Plazo>
        )}
        <Campo etiqueta="Resultado de la notificación">
          <Opciones
            etiqueta={`Resultado de la notificación a ${p.postor}`}
            valor={s.respuesta}
            disabled={enviando}
            opciones={[
              ['presento', 'Presentó'],
              ['no_presento', 'No presentó'],
            ]}
            alElegir={(v) => guardar({ respuesta: v, ...(v === 'no_presento' ? { enPlazo: undefined, porSeace: undefined } : {}) }, 'Respuesta registrada')}
          />
        </Campo>
        {s.respuesta === 'presento' && (
          <div className="grid gap-5 sm:grid-cols-2">
            <SiNo pregunta="¿Presentó dentro del plazo?" valor={s.enPlazo} disabled={enviando} alElegir={(v) => guardar({ enPlazo: v }, 'Registrado')} />
            <SiNo pregunta="¿Presentó por SEACE?" valor={s.porSeace} disabled={enviando} alElegir={(v) => guardar({ porSeace: v }, 'Registrado')} />
          </div>
        )}
        {(s.respuesta === 'no_presento' || tarde) && (
          <p className="text-[13.5px] leading-relaxed text-muted-foreground">{tarde ? 'Vale como no presentada. ' : ''}Al volver a evaluar, lo observado pasará a no cumplir.</p>
        )}
        {s.respuesta === 'presento' && !tarde && (
          <Campo etiqueta="Respuesta del postor">
            <PdfDropzone folder="evaluations/ronda" value={docs.de(p.postor, 'subsanacion')} onChange={(v) => docs.poner(p.postor, 'subsanacion', v)} label="Sube lo que presentó el postor" compact dividir />
          </Campo>
        )}
      </div>
    </Seccion>
  );
}

// Los motivos, con las palabras del numeral 132.5.
const SUPUESTOS: Array<[SupuestoDeComposicion, string]> = [
  ['sustancialmente_baja', 'La oferta se encuentra sustancialmente por debajo de la cuantía de la contratación'],
  ['prestacion_omitida', 'No se incorpora alguna de las prestaciones requeridas'],
  ['prestacion_insuficiente', 'Las prestaciones requeridas no se encuentran suficientemente presupuestadas'],
];

function OfertaBaja({ postor: p, fundamento, docs }: { postor: ResultadoPostor; fundamento: string; docs: Documentos }) {
  const { registrar, enviando } = useExpediente();
  const c = p.composicion;
  const [confirma, setConfirma] = useState(false);
  const [supuesto, setSupuesto] = useState<SupuestoDeComposicion | null>(c?.supuesto ?? null);
  const [notificacion, setNotificacion] = useState(c?.notificacion ?? '');
  const decidir = (decision: 'solicitar' | 'no_solicitar' | null, aviso: string) => registrar({ accion: 'composicion', postor: p.postor, decision, ...(decision === 'solicitar' && supuesto ? { supuesto } : {}) }, aviso);
  const notificar = (x: { notificada?: string; notificacion?: string }) =>
    registrar({ accion: 'composicion', postor: p.postor, decision: 'solicitar', supuesto: c?.supuesto, notificada: c?.notificada, notificacion: c?.notificacion, ...x }, 'Notificación registrada');
  return (
    <Seccion titulo={`Oferta por debajo de la cuantía: ${p.postor}`} bajada={fundamento}>
      {p.rechazo ? (
        <p className="text-[14px] leading-relaxed">
          <span className="font-semibold">{p.rechazo.rechazada ? 'Oferta rechazada.' : 'Oferta no rechazada.'}</span> {p.rechazo.fundamento}
        </p>
      ) : c?.decision === 'no_solicitar' ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[14px]">Se registró que no se configura ningún supuesto del numeral 132.5: no se pide el detalle de su composición.</p>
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
              etiqueta="Fecha de notificación (opcional)"
              alGuardar={(f) => notificar({ notificada: f })}
            />
            <Button variant="ghost" disabled={enviando} onClick={() => decidir(null, 'Vuelve a quedar por decidir')}>
              <Undo2 className="h-4 w-4" /> Deshacer
            </Button>
          </div>
          <Adjunto
            id={`notificacion-composicion-${p.postor}`}
            etiqueta="Notificación de la solicitud (opcional)"
            valor={notificacion}
            alCambiar={setNotificacion}
            alTerminar={(v) => v !== (c.notificacion ?? '') && void notificar({ notificacion: v || undefined })}
            placeholder="Cargo de notificación"
          />
          {c.notificada && <Plazo vence={sumarDiasHabiles(c.notificada, 2)}>Es el plazo mínimo, de dos días hábiles (art. 132.6). Si la carta da más días, vale el de la carta.</Plazo>}
          <Campo etiqueta="Respuesta del postor o constancia">
            <PdfDropzone folder="evaluations/ronda" value={docs.de(p.postor, 'rechazo')} onChange={(v) => docs.poner(p.postor, 'rechazo', v)} label="Sube el detalle de la composición o la constancia de que no respondió" compact dividir />
          </Campo>
        </div>
      ) : (
        <div className="space-y-4">
          <SiNo
            pregunta="¿El evaluador confirma un supuesto del numeral 132.5?"
            valor={confirma || null}
            disabled={enviando}
            alElegir={(v) => {
              setConfirma(v);
              if (!v) void decidir('no_solicitar', 'Registrado: no se configura ningún supuesto');
            }}
          />
          {confirma && (
            <>
              <Campo etiqueta="Motivo">
                <Opciones etiqueta="Motivo" valor={supuesto} opciones={SUPUESTOS} alElegir={setSupuesto} />
              </Campo>
              <Button loading={enviando} disabled={!supuesto} onClick={() => decidir('solicitar', 'Se pedirá el detalle de la composición')}>
                Solicitar la composición
              </Button>
            </>
          )}
        </div>
      )}
    </Seccion>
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
  if (!empatados.length) {
    const conPuesto = postores.filter((p) => p.prelacion).length;
    const decide = pendientesDelExpediente(resultado).some((x) => x.clase === 'decide');
    return (
      <Seccion
        titulo="Detección de empate"
        bajada={
          decide
            ? 'Todavía no hay empate. El orden final se confirma al resolver los pendientes de evaluación.'
            : conPuesto < 2
              ? 'No hay dos ofertas evaluadas para comparar.'
              : 'Sin empate en el primer lugar: no corresponde desempate.'
        }
      />
    );
  }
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
        {criterio === 'discapacidad' && (
          <ul className="space-y-2 rounded-xl bg-secondary/50 px-4 py-3 text-[13.5px] leading-relaxed">
            {empatados.map((x) => {
              const c = postores.find((p) => p.postor === x)?.discapacidad;
              return (
                <li key={x}>
                  <span className="font-semibold">{x}:</span>{' '}
                  {c ? c.texto : 'La oferta no invoca la condición de pequeña empresa integrada por personas con discapacidad.'}
                </li>
              );
            })}
          </ul>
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

/**
 * Lo que falta y «Volver a evaluar», para todos los postores a la vez: la
 * segunda acta reúne las respuestas, no se hace una por cada una.
 */
function RevisionConjunta({ resultado, docs }: { resultado: ResultadoEtapas; docs: Documentos }) {
  const { ir, ejemplo } = useExpediente();
  const observados = resultado.postores.filter(tieneQueSubsanar);
  const faltan = [
    ...observados.flatMap((p) => {
      const s = p.subsanacion;
      if (!s?.respuesta) return [`${p.postor}: registra el resultado de la notificación.`];
      if (s.respuesta === 'no_presento' || noSubsano(p)) return [];
      if (s.enPlazo === undefined || s.porSeace === undefined) return [`${p.postor}: indica si presentó dentro del plazo y por SEACE.`];
      return docs.de(p.postor, 'subsanacion') || ejemplo ? [] : [`${p.postor}: sube lo que presentó.`];
    }),
    ...(resultado.finales?.rechazo ?? []).flatMap((x) => {
      const p = resultado.postores.find((y) => y.postor === x.postor);
      return p?.composicion?.decision === 'solicitar' && !p.rechazo && !docs.de(p.postor, 'rechazo') && !ejemplo ? [`${p.postor}: sube el detalle de la composición o la constancia.`] : [];
    }),
  ];
  const respondidos = observados.filter((p) => p.subsanacion?.respuesta).length;
  const listos = ejemplo ? respondidos : docs.archivos + docs.sinRespuesta;
  if (!listos && !faltan.length) return null;
  return (
    <section className="rounded-2xl border border-evaluar-100 bg-evaluar-50 dark:border-evaluar-900/60 dark:bg-evaluar-900/25 px-5 py-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-[24rem]">
          <h2 className="text-[17px] font-semibold tracking-tight">Revisión conjunta</h2>
          <p className="mt-1 text-pretty text-[13.5px] leading-relaxed text-muted-foreground">Reúne las respuestas de todos los postores. Se evalúa solo lo nuevo, sobre los resultados de la primera acta.</p>
          {faltan.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-[13.5px] leading-relaxed">
              {faltan.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          {listos > 0 && faltan.length > 0 && <p className="mt-3 text-[13.5px] text-muted-foreground">Puedes evaluar lo que ya está y dejar lo demás para otra sesión.</p>}
        </div>
        {listos > 0 ? (
          <Button variant="evaluar" onClick={docs.evaluar} loading={docs.enviando}>
            <FilePlus2 className="h-4 w-4" /> Volver a evaluar
          </Button>
        ) : (
          <Button variant="outline" onClick={() => ir('buena-pro')}>
            Revisar el cierre
          </Button>
        )}
      </div>
    </section>
  );
}
