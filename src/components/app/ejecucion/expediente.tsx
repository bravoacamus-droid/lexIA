'use client';

/**
 * La pantalla del expediente contractual, con la forma del prototipo de
 * César (21/12/2026): cuatro pestañas libres —Datos del caso, Fuentes y
 * adjuntos, Diagnóstico, Borrador— y, a la derecha, la «Secuencia
 * documental» con los documentos de cada perfil que intervino. Pasar del
 * Área Usuaria a la DEC no abre una conversación nueva: es otro documento
 * del mismo expediente.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Check, ClipboardCheck, FolderOpen, Loader2, Pencil, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { MoverAPapelera } from '@/components/app/papelera/mover-a-papelera';
import { fechaDePapelera, quedaEnPapelera } from '@/lib/evaluacion/plazo-papelera';
import { toast } from 'sonner';
import { AvisoDePlanMostrado, avisoDePlan, creditosCambiaron, yaAvisado } from '@/lib/billing/aviso-de-plan';
import { cn } from '@/lib/utils';
import { ACTUACIONES, finalidadDe, finalidadSugerida, PERFILES, type Actuacion, type Perfil, type RolDeUsuario } from '@/lib/ejecucion/catalogo';
import type { ActuacionDelExpediente, EstadoDelExpediente } from '@/lib/ejecucion/estado';
import type { CampoFicha, NivelDeSalida, PreguntaDecisiva } from '@/lib/ejecucion/tipos';
import { BarraDePasos, type Paso } from './pasos';
import { PasoDatos, datosDe, type DatosDelCaso } from './paso-datos';
import { PasoBorrador, PasoDiagnostico, controlesDe, type Indicaciones, type Ocupacion } from './paso-resultado';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from './piezas';
import { SecuenciaDocumental, TONO, estadoDeLaActuacion } from './secuencia-documental';
import type { ArchivoSubido } from './subida';
import { ZonaFuentes } from './zona-fuentes';

/** Si una actuación lleva más que esto «analizando», el proceso murió. */
const ANALISIS_COLGADO_MS = 6 * 60 * 1000;

/** La pestaña con que abre una actuación: donde está lo que sigue. */
function pasoInicial(act: ActuacionDelExpediente | undefined): Paso {
  if (!act) return 'datos';
  if (act.borrador) return 'borrador';
  if (act.analisis || act.estado === 'analizando') return 'diagnostico';
  return 'datos';
}

export function VistaDelExpediente({
  inicial,
  permitidos,
  rol,
  vistaPrevia = false,
}: {
  inicial: EstadoDelExpediente;
  permitidos: Perfil[];
  rol: RolDeUsuario;
  /** `/dev/ejecucion`: no toca la URL ni analiza solo. */
  vistaPrevia?: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [estado, setEstado] = useState(inicial);
  const [activa, setActiva] = useState<string>(
    params.get('a') && inicial.actuaciones.some((x) => x.id === params.get('a'))
      ? params.get('a')!
      : inicial.actuaciones[inicial.actuaciones.length - 1]?.id ?? '',
  );
  const [ocupado, setOcupado] = useState<Ocupacion>(null);
  const arrancado = useRef(false);
  const base = `/api/expedientes/${estado.expediente.id}`;
  const act = estado.actuaciones.find((x) => x.id === activa) ?? estado.actuaciones[estado.actuaciones.length - 1];
  const pedidoDePaso = params.get('paso') as Paso | null;
  const [paso, setPaso] = useState<Paso>(pedidoDePaso && ['datos', 'fuentes', 'diagnostico', 'borrador'].includes(pedidoDePaso) ? pedidoDePaso : pasoInicial(act));
  const [datos, setDatos] = useState<DatosDelCaso>(() => (act ? datosDe(act) : { pedido: '', precisiones: '', destinatario: '', finalidad: 'proyecto' }));
  const [sucio, setSucio] = useState(false);
  // Cambiar los datos del caso deja el diagnóstico atrás (prototipo de
  // César: «cualquier cambio invalida el diagnóstico»), hasta volver a
  // diagnosticar.
  const [desactualizado, setDesactualizado] = useState(false);

  // Otra actuación: sus propios datos y la pestaña donde está lo que sigue.
  const actId = act?.id;
  useEffect(() => {
    const a = estado.actuaciones.find((x) => x.id === actId);
    if (!a) return;
    setDatos(datosDe(a));
    setSucio(false);
    setDesactualizado(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actId]);

  const llamar = useCallback(
    async (url: string, metodo: 'POST' | 'PATCH' | 'DELETE' = 'POST', cuerpo?: unknown): Promise<EstadoDelExpediente | null> => {
      const res = await fetch(url, {
        method: metodo,
        headers: cuerpo ? { 'Content-Type': 'application/json' } : undefined,
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        // 402: el aviso de plan (con «Recargar» o «Mejorar plan») ya
        // se mostró; `conOcupacion` no debe pintar otro con el código.
        if (avisoDePlan(json)) throw new AvisoDePlanMostrado();
        const msg = json?.detail || json?.message || json?.error || `Error ${res.status}`;
        throw new Error(typeof msg === 'string' ? msg : 'No se pudo completar la acción');
      }
      if (json?.expediente) setEstado(json as EstadoDelExpediente);
      return json?.expediente ? (json as EstadoDelExpediente) : null;
    },
    [],
  );

  const conOcupacion = useCallback(
    async (que: Ocupacion, f: () => Promise<unknown>): Promise<boolean> => {
      setOcupado(que);
      try {
        await f();
        return true;
      } catch (e) {
        if (!yaAvisado(e)) toast.error((e as Error).message);
        // Lo que haya quedado en la base (el error de la actuación, por ejemplo).
        const r = await fetch(base).catch(() => null);
        if (r?.ok) setEstado(await r.json());
        return false;
      } finally {
        setOcupado(null);
      }
    },
    [base],
  );

  const analizar = useCallback(
    async (aid: string, como?: Actuacion) => {
      const ok = await conOcupacion('analizando', () => llamar(`${base}/actuaciones/${aid}/analizar`, 'POST', como ? { actuacion: como } : {}));
      if (ok) setDesactualizado(false);
    },
    [base, conOcupacion, llamar],
  );

  // Una actuación recién creada —desde el arranque— se analiza sola. Una
  // que falló no: se reintenta con el botón, para no gastar sin avisar.
  useEffect(() => {
    if (vistaPrevia || arrancado.current || !act) return;
    arrancado.current = true;
    if (!act.analisis && act.estado === 'pendiente') void analizar(act.id);
  }, [act, analizar, vistaPrevia]);

  // Si otra pestaña está analizando, se espera a que termine.
  useEffect(() => {
    if (vistaPrevia || !act || act.estado !== 'analizando' || ocupado) return;
    if (Date.now() - new Date(act.updated_at).getTime() > ANALISIS_COLGADO_MS) return;
    const id = setInterval(async () => {
      const r = await fetch(base).catch(() => null);
      if (r?.ok) setEstado(await r.json());
    }, 5000);
    return () => clearInterval(id);
  }, [act, base, ocupado, vistaPrevia]);

  // La URL recuerda la actuación abierta, sin volver a analizar al recargar.
  useEffect(() => {
    if (vistaPrevia || !act) return;
    const url = `/generador/expedientes/${estado.expediente.id}?a=${act.id}`;
    if (window.location.pathname + window.location.search !== url) window.history.replaceState(null, '', url);
  }, [act, estado.expediente.id, vistaPrevia]);

  const pendienteOficial = useMemo(() => {
    if (!act?.continua_de) return null;
    const previa = estado.actuaciones.find((x) => x.id === act.continua_de);
    const docId = previa?.borrador?.documentoId;
    if (!previa || !docId) return null;
    const oficial = estado.documentos.some((d) => d.version_de === docId && d.origen === 'cargado');
    if (oficial) return null;
    const doc = estado.documentos.find((d) => d.id === docId);
    return doc ? { documentoId: docId, nombre: doc.nombre, perfil: previa.perfil } : null;
  }, [act, estado]);

  if (!act) return <p className="text-sm text-muted-foreground">Este expediente no tiene actuaciones.</p>;

  const respuestaCambia = async (p: PreguntaDecisiva, respuesta: string) => {
    await conOcupacion('respondiendo', () =>
      llamar(`${base}/actuaciones/${act.id}/responder`, 'POST', { preguntaId: p.id, pregunta: p.texto, respuesta, campo: p.campo }),
    );
  };

  const subirYAnalizar = async (subidos: ArchivoSubido[], versionDe?: string) => {
    await conOcupacion('analizando', async () => {
      await llamar(`${base}/documentos`, 'POST', { archivos: subidos.map((s) => ({ nombre: s.nombre, ruta: s.ruta })), versionDe });
      toast.success(subidos.length === 1 ? 'Documento añadido y leído' : `${subidos.length} documentos añadidos y leídos`);
      await llamar(`${base}/actuaciones/${act.id}/analizar`, 'POST', {});
    });
  };

  /** Guarda los datos del caso si cambiaron. Devuelve si quedó guardado. */
  const guardarDatos = async (): Promise<boolean> => {
    if (!sucio) return true;
    const ok = await conOcupacion('guardando', () =>
      llamar(`${base}/actuaciones/${act.id}`, 'PATCH', {
        pedido: datos.pedido.trim() || undefined,
        precisiones: datos.precisiones.trim(),
        destinatario: datos.destinatario.trim(),
        finalidad: datos.finalidad,
      }),
    );
    if (ok) {
      setSucio(false);
      if (act.analisis) setDesactualizado(true);
      toast.success('Datos del caso guardados');
    }
    return ok;
  };

  const continuar = async (perfil: Perfil, objetivo?: string, avisado = false) => {
    // Si ese perfil ya continuó este documento, lo normal es abrir el que
    // existe: crear otro deja dos documentos del mismo órgano sobre lo mismo.
    const previo = estado.actuaciones.find((x) => x.continua_de === act.id && x.perfil === perfil);
    if (previo && !avisado && !confirm(`Ya hay un documento de ${PERFILES[perfil].nombre} que continúa este. ¿Preparar otro de todas formas? (Cancelar abre el que ya existe.)`)) {
      setActiva(previo.id);
      setPaso(pasoInicial(previo));
      return;
    }
    await conOcupacion('analizando', async () => {
      const res = await fetch(`${base}/actuaciones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          perfil,
          continuaDe: act.id,
          // Lo que sigue a un análisis preventivo también lo es; si no, se
          // propone según de quién es el documento, y se cambia en «Datos».
          finalidad: finalidadDe(act.respuestas) === 'preventivo' ? 'preventivo' : finalidadSugerida(rol, perfil),
          // El objetivo del documento sucesivo se suma a los hechos: no los reemplaza.
          ...(objetivo ? { pedido: `${act.pedido}\n\nObjetivo de este documento: ${objetivo}`.slice(0, 4000) } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || json?.error || 'No se pudo continuar');
      setActiva(json.actuacionId);
      setPaso('diagnostico');
      await llamar(`${base}/actuaciones/${json.actuacionId}/analizar`, 'POST', {});
      toast.success(`Documento sucesivo: ${PERFILES[perfil].nombre}`);
    });
  };

  const c = controlesDe(act.analisis);
  const cuentas = { fuentes: undefined, diagnostico: c.faltan + (act.analisis?.pregunta ? 1 : 0) };
  const figura = act.analisis?.actuacion ?? act.actuacion;
  const e = estadoDeLaActuacion(act);
  const elegir = (id: string) => {
    if (ocupado) return;
    if (sucio && !confirm('Hay cambios sin guardar en «Datos del caso». ¿Salir sin guardarlos?')) return;
    const a = estado.actuaciones.find((x) => x.id === id);
    setActiva(id);
    setPaso(pasoInicial(a));
  };

  return (
    <div className="space-y-4">
      <Link href="/generador" className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Mis expedientes
      </Link>
      <Cabecera
        estado={estado}
        subtitulo={[estado.ficha.numero_contrato?.valor ?? 'Contrato por identificar', PERFILES[act.perfil].nombre, figura ? ACTUACIONES[figura].nombre : 'Actuación por identificar'].join(' · ')}
        etiqueta={<span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold', TONO[e.tono])}>{e.texto}</span>}
        alRenombrar={async (titulo) => {
          await llamar(base, 'PATCH', { titulo });
          setEstado((x) => ({ ...x, expediente: { ...x.expediente, titulo } }));
        }}
        alMoverAPapelera={() => router.push('/generador')}
      />

      {estado.expediente.eliminado_en && (
        <div className="flex flex-wrap items-center gap-3 rounded-[12px] border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <Trash2 className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1">{fechaDePapelera(estado.expediente.eliminado_en)}. {quedaEnPapelera(estado.expediente.eliminado_en)}.</span>
          <button
            type="button"
            disabled={ocupado !== null}
            onClick={async () => {
              const r = await fetch(`${base}/restaurar`, { method: 'POST' });
              if (!r.ok) return toast.error('No se pudo restaurar');
              setEstado((x) => ({ ...x, expediente: { ...x.expediente, eliminado_en: null } }));
              toast.success('Expediente restaurado');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-[12.5px] font-semibold hover:bg-amber-100 dark:bg-transparent"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Restaurar
          </button>
        </div>
      )}

      <BarraDePasos paso={paso} alElegir={setPaso} cuentas={cuentas} />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_294px]">
        <div className="min-w-0">
          {paso === 'datos' && (
            <section className="rounded-[14px] border border-border bg-card p-4 sm:p-5" aria-label="Datos del caso">
              <header className="mb-4">
                <h2 className="text-[18px] font-bold tracking-tight">Datos del documento</h2>
                <p className="mt-0.5 text-[12.5px] text-muted-foreground">Quién lo prepara, qué actuación es y lo que no está en los documentos. Los datos del contrato se obtienen de las fuentes.</p>
              </header>
              <PasoDatos
                act={act}
                ficha={estado.ficha}
                permitidos={permitidos}
                ocupado={ocupado !== null}
                datos={datos}
                alCambiarDatos={(d) => {
                  setDatos(d);
                  setSucio(true);
                }}
                alCorregir={async (campo: CampoFicha, valor: string) => {
                  await conOcupacion('analizando', async () => {
                    await llamar(`${base}/ficha`, 'PATCH', { campo, valor });
                    await llamar(`${base}/actuaciones/${act.id}/analizar`, 'POST', {});
                  });
                }}
                alAnalizarComo={(como) => analizar(act.id, como)}
                alOtroPerfil={(p) => {
                  if (confirm(`¿Preparar un documento de ${PERFILES[p].nombre} en este mismo expediente? El documento actual se conserva.`)) void continuar(p);
                }}
              />
              <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                {sucio && (
                  <button type="button" disabled={ocupado !== null} onClick={() => void guardarDatos()} className={BOTON_SECUNDARIO}>
                    {ocupado === 'guardando' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Guardar
                  </button>
                )}
                <button
                  type="button"
                  disabled={ocupado !== null}
                  onClick={async () => {
                    if (await guardarDatos()) setPaso('fuentes');
                  }}
                  className={BOTON_PRIMARIO}
                >
                  <FolderOpen className="h-4 w-4" /> Continuar a fuentes
                </button>
              </div>
            </section>
          )}

          {paso === 'fuentes' && (
            <ZonaFuentes
              expedienteId={estado.expediente.id}
              ficha={estado.ficha}
              contradicciones={estado.contradicciones}
              documentos={estado.documentos}
              ocupado={ocupado !== null}
              alCorregir={async (campo: CampoFicha, valor: string) => {
                await conOcupacion('analizando', async () => {
                  await llamar(`${base}/ficha`, 'PATCH', { campo, valor });
                  await llamar(`${base}/actuaciones/${act.id}/analizar`, 'POST', {});
                });
              }}
              alSubir={(s) => subirYAnalizar(s)}
              alCambiarDocumento={async (id, cambios) => {
                await conOcupacion('subiendo', () => llamar(`${base}/documentos/${id}`, 'PATCH', cambios));
              }}
              alBorrar={async (id) => {
                await conOcupacion('subiendo', () => llamar(`${base}/documentos/${id}`, 'DELETE'));
              }}
              pie={
                <>
                  <button type="button" onClick={() => setPaso('datos')} className={BOTON_SECUNDARIO}>
                    <ArrowLeft className="h-4 w-4" /> Atrás
                  </button>
                  <button
                    type="button"
                    disabled={ocupado !== null}
                    onClick={() => {
                      setPaso('diagnostico');
                      void analizar(act.id);
                    }}
                    className={cn(BOTON_PRIMARIO, 'ml-auto')}
                  >
                    <ClipboardCheck className="h-4 w-4" /> {act.analisis ? 'Volver a diagnosticar' : 'Realizar diagnóstico'}
                  </button>
                </>
              }
            />
          )}

          {paso === 'diagnostico' && (
            <PasoDiagnostico
              act={act}
              ocupado={ocupado}
              desactualizado={desactualizado}
              pendienteOficial={pendienteOficial}
              alResponder={respuestaCambia}
              alAnalizar={(como) => analizar(act.id, como)}
              alRedactar={async (nivel: NivelDeSalida, enfoque?: 'descarte') => {
                setPaso('borrador');
                await conOcupacion('redactando', async () => {
                  await llamar(`${base}/actuaciones/${act.id}/redactar`, 'POST', { nivel, enfoque });
                  creditosCambiaron();
                });
              }}
              alSubirOficial={(s, versionDe) => subirYAnalizar(s, versionDe)}
              alIrA={setPaso}
            />
          )}

          {paso === 'borrador' && (
            <PasoBorrador
              expedienteId={estado.expediente.id}
              act={act}
              ficha={estado.ficha}
              documentos={estado.documentos}
              ocupado={ocupado}
              permitidos={permitidos}
              alRedactar={async (nivel: NivelDeSalida, enfoque?: 'descarte', indicaciones?: Indicaciones) => {
                await conOcupacion('redactando', async () => {
                  await llamar(`${base}/actuaciones/${act.id}/redactar`, 'POST', {
                    nivel,
                    enfoque,
                    instruccion: indicaciones?.instruccion?.trim() || undefined,
                    nota: indicaciones?.nota?.trim() || undefined,
                  });
                  creditosCambiaron();
                });
              }}
              alAuditar={async () => {
                await conOcupacion('auditando', () => llamar(`${base}/actuaciones/${act.id}/auditar`, 'POST'));
              }}
              alContinuar={(perfil) => continuar(perfil)}
              alIrA={setPaso}
            />
          )}
        </div>

        <SecuenciaDocumental
          expedienteId={estado.expediente.id}
          actuaciones={estado.actuaciones}
          activa={act.id}
          permitidos={permitidos}
          ocupado={ocupado !== null}
          alElegir={elegir}
          alContinuar={(p, objetivo) => continuar(p, objetivo, true)}
        />
      </div>
    </div>
  );
}

function Cabecera({
  estado,
  subtitulo,
  etiqueta,
  alRenombrar,
  alMoverAPapelera,
}: {
  estado: EstadoDelExpediente;
  subtitulo: string;
  etiqueta: React.ReactNode;
  alRenombrar: (t: string) => Promise<void>;
  alMoverAPapelera: () => void;
}) {
  const [editando, setEditando] = useState(false);
  const [titulo, setTitulo] = useState(estado.expediente.titulo);
  useEffect(() => setTitulo(estado.expediente.titulo), [estado.expediente.titulo]);
  return (
    <header className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-generar-700 dark:text-generar-400">Expediente contractual</p>
        {editando ? (
          <form
            className="mt-1 flex items-center gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await alRenombrar(titulo.trim());
                setEditando(false);
              } catch (err) {
                toast.error((err as Error).message);
              }
            }}
          >
            <input autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={200} className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xl font-bold outline-none focus:border-generar-400" aria-label="Nombre del expediente" />
            <button type="submit" className="rounded-md bg-generar-500 p-1.5 text-white" aria-label="Guardar nombre">
              <Check className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => setEditando(false)} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary" aria-label="Cancelar">
              <X className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <h1 className="group mt-0.5 flex items-start gap-2 text-balance text-[28px] font-bold leading-tight tracking-tight">
            <span className="min-w-0">{estado.expediente.titulo}</span>
            <button type="button" onClick={() => setEditando(true)} className="mt-2 shrink-0 rounded p-1 text-muted-foreground opacity-60 hover:bg-secondary hover:text-foreground group-hover:opacity-100" aria-label="Renombrar el expediente">
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </h1>
        )}
        <p className="mt-0.5 text-[13px] text-muted-foreground">{subtitulo}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2 self-start">
        {etiqueta}
        {!estado.expediente.eliminado_en && (
          <MoverAPapelera
            url={`/api/expedientes/${estado.expediente.id}`}
            titulo={estado.expediente.titulo}
            que="expediente"
            asociados="todos sus documentos asociados"
            alMover={alMoverAPapelera}
            className="h-auto gap-1.5 px-2.5 py-1.5 text-[12px] font-normal text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
          >
            Eliminar
          </MoverAPapelera>
        )}
      </div>
    </header>
  );
}
