'use client';

/**
 * ③ «Diagnóstico» y ④ «Borrador» del expediente, con la forma del
 * prototipo de César (21/12/2026). El diagnóstico abre con la franja del
 * prototipo («Faltan N elementos», «X / Y registrados») y la lista de
 * controles del expediente, y debajo sigue el análisis de A-LexIA que el
 * prototipo deja «para el motor»: procedencia, condiciones, línea de
 * tiempo, cálculos, riesgos, competencia y cadena documental. El borrador
 * suma las «Instrucciones para mejorar el proyecto» y las versiones
 * anteriores, que ya no se pisan.
 */
import { fechaHoraLima, hoyISO } from '@/lib/ejecucion/regimen';
import { piezasDelDocumento } from '@/lib/ejecucion/plantillas';
import { VistaDelDocumento } from './vista-del-documento';
import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calculator,
  CheckCircle2,
  CircleDashed,
  CircleX,
  FileDown,
  FileSignature,
  FileText,
  HelpCircle,
  ListChecks,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PERFILES, PRECISIONES_DE_LA_ACTUACION, type Actuacion, type Perfil } from '@/lib/ejecucion/catalogo';
import { TEXTO_NIVEL } from '@/lib/ejecucion/suficiencia';
import type { ActuacionDelExpediente, DocumentoParaVer } from '@/lib/ejecucion/estado';
import {
  TIPO_DE_HALLAZGO,
  type AnalisisDeActuacion,
  type BorradorDeDocumento,
  type CondicionEvaluada,
  type Ficha,
  type NivelDeSalida,
  type PreguntaDecisiva,
  type RequisitoEvaluado,
} from '@/lib/ejecucion/tipos';
import { SemaforoDeInformacion, SemaforoDeProcedencia } from './semaforos';
import { FASES_DE_LA_REDACCION, FASES_DEL_ANALISIS, Progreso } from './progreso';
import { CajaDeDocumentos, type ArchivoSubido } from './subida';
import { RutaDeHabilitacion } from './ruta-de-habilitacion';
import { Discrepancia } from './discrepancia';
import { LineaDeTiempo } from './linea-de-tiempo';
import { RutaDeContinuacion } from './ruta-de-continuacion';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, Pildora, TarjetaDePaso } from './piezas';

export type Ocupacion = 'analizando' | 'redactando' | 'auditando' | 'respondiendo' | 'subiendo' | 'guardando' | null;

export interface Indicaciones {
  instruccion?: string;
  nota?: string;
}

const ICONO_COND: Record<CondicionEvaluada['estado'], { icono: typeof CheckCircle2; clase: string; texto: string }> = {
  cumple: { icono: CheckCircle2, clase: 'text-emerald-600', texto: 'Cumple' },
  no_cumple: { icono: CircleX, clase: 'text-red-600', texto: 'No cumple' },
  no_acreditado: { icono: CircleDashed, clase: 'text-orange-500', texto: 'No acreditado' },
  declarado: { icono: UserCheck, clase: 'text-amber-600', texto: 'Declarado' },
  no_aplica: { icono: CircleDashed, clase: 'text-muted-foreground', texto: 'No aplica' },
};

const NIVELES: NivelDeSalida[] = ['diagnostico', 'borrador_condicionado', 'revision_final'];

const EXPLICA_NIVEL: Record<NivelDeSalida, string> = {
  diagnostico: 'Con información incompleta, las limitaciones a la vista.',
  borrador_condicionado: 'El documento, con advertencias y campos pendientes. No es sustento definitivo.',
  revision_final: 'Cuando lo esencial está acreditado. Sujeto a validación humana.',
};

const NIVEL_DEL_REQUISITO = {
  1: { texto: 'Indispensable', tono: 'rojo' },
  2: { texto: 'Según el caso', tono: 'ambar' },
  3: { texto: 'Complementario', tono: 'azul' },
} as const;

/** Los controles del expediente que cuentan: los que aplican. */
export function controlesDe(a: AnalisisDeActuacion | null): { lista: RequisitoEvaluado[]; registrados: number; porValidar: number; faltan: number } {
  const lista = (a?.requisitos ?? []).filter((r) => r.estado !== 'no_aplica');
  return {
    lista,
    registrados: lista.filter((r) => r.estado === 'acreditado').length,
    porValidar: lista.filter((r) => r.estado === 'declarado').length,
    faltan: lista.filter((r) => r.estado === 'falta').length,
  };
}

export function PasoDiagnostico({
  act,
  ocupado,
  desactualizado,
  pendienteOficial,
  alResponder,
  alAnalizar,
  alRedactar,
  alSubirOficial,
  alIrA,
}: {
  act: ActuacionDelExpediente;
  ocupado: Ocupacion;
  desactualizado: boolean;
  pendienteOficial: { documentoId: string; nombre: string; perfil: Perfil } | null;
  alResponder: (p: PreguntaDecisiva, respuesta: string) => Promise<void>;
  alAnalizar: (como?: Actuacion) => Promise<void>;
  alRedactar: (nivel: NivelDeSalida, enfoque?: 'descarte') => Promise<void>;
  alSubirOficial: (subidos: ArchivoSubido[], versionDe: string) => Promise<void>;
  alIrA: (paso: 'fuentes' | 'borrador') => void;
}) {
  const a = act.analisis;
  const ocupadoAlgo = ocupado !== null;

  if (ocupado === 'analizando' || ocupado === 'respondiendo' || (act.estado === 'analizando' && !a))
    return (
      <TarjetaDePaso titulo="Resultado del diagnóstico">
        <Progreso titulo={ocupado === 'respondiendo' ? 'Rehaciendo el diagnóstico con tu respuesta…' : 'A-LexIA está analizando el caso…'} fases={FASES_DEL_ANALISIS} />
      </TarjetaDePaso>
    );
  if (!a)
    return (
      <TarjetaDePaso titulo="Ejecuta el diagnóstico" bajada="Se revisarán las fuentes disponibles, su texto y los datos aportados.">
        {act.estado === 'error' && act.error && (
          <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-[12.5px] text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">No se pudo analizar: {act.error}</p>
        )}
        <button type="button" onClick={() => void alAnalizar()} className={BOTON_PRIMARIO}>
          <Sparkles className="h-4 w-4" /> Realizar diagnóstico
        </button>
      </TarjetaDePaso>
    );

  const c = controlesDe(a);
  const listo = c.faltan === 0;
  return (
    <TarjetaDePaso
      titulo="Resultado del diagnóstico"
      bajada={`Última revisión: ${fechaHoraLima(a.generadoEn)}`}
      accion={
        <button type="button" disabled={ocupadoAlgo} onClick={() => void alAnalizar()} className={BOTON_PRIMARIO} title="Volver a analizar con lo que hay ahora en el expediente">
          <RefreshCw className="h-4 w-4" /> Volver a diagnosticar
        </button>
      }
      pie={
        <>
          <button type="button" onClick={() => alIrA('fuentes')} className={BOTON_SECUNDARIO}>
            <ArrowLeft className="h-4 w-4" /> Atrás
          </button>
          <button type="button" onClick={() => alIrA('borrador')} className={cn(BOTON_PRIMARIO, 'ml-auto')}>
            <FileText className="h-4 w-4" /> {act.borrador ? 'Ver el borrador' : listo ? 'Preparar el proyecto' : 'Preparar borrador condicionado'}
          </button>
        </>
      }
    >
      {desactualizado && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-[12.5px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          Cambiaste los datos del caso después de este diagnóstico. Vuelve a diagnosticar para que el borrador los tenga en cuenta.
        </p>
      )}
      {act.estado === 'error' && act.error && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-[12.5px] text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          El último intento falló: {act.error}. Se muestra el diagnóstico anterior.
        </p>
      )}

      {/* La franja del prototipo */}
      <div
        className={cn(
          'flex items-center gap-4 rounded-[12px] border p-4',
          listo ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/25' : 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/25',
        )}
      >
        <div className="min-w-0 flex-1">
          <p className={cn('text-[11px] font-bold uppercase tracking-[0.12em]', listo ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300')}>
            {listo ? 'Control documental completado' : 'Atención requerida'}
          </p>
          <p className="mt-0.5 text-[18px] font-bold tracking-tight">{listo ? 'Datos y fuentes registrados' : c.faltan === 1 ? 'Falta 1 elemento' : `Faltan ${c.faltan} elementos`}</p>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            {listo ? 'Puedes preparar el documento. No implica que la figura proceda: eso lo dice el análisis de abajo.' : 'Completa los pendientes o genera un borrador condicionado.'}
            {c.porValidar > 0 && (c.porValidar === 1 ? ' Un elemento está solo declarado: falta el documento que lo acredite.' : ` ${c.porValidar} elementos están solo declarados: falta el documento que los acredite.`)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[28px] font-bold leading-none">{c.registrados}</p>
          <p className="text-[11.5px] text-muted-foreground">/ {c.lista.length} registrados</p>
        </div>
      </div>

      {pendienteOficial && (
        <div className="rounded-xl border border-sky-300 bg-sky-50 p-4 dark:border-sky-900/60 dark:bg-sky-950/30">
          <p className="text-[13px] font-semibold text-sky-900 dark:text-sky-200">
            Para utilizar el informe del perfil {PERFILES[pendienteOficial.perfil].nombre} como antecedente formal, adjunta la versión oficialmente emitida, con número, fecha y contenido presentado.
          </p>
          <p className="mt-1 text-[12px] text-sky-900/80 dark:text-sky-200/80">El borrador generado por A-LexIA («{pendienteOficial.nombre}») permanecerá como referencia de trabajo.</p>
          <div className="mt-2.5">
            <CajaDeDocumentos compacta deshabilitada={ocupadoAlgo} texto="Adjuntar la versión oficial firmada (PDF o Word)" alSubir={(s) => alSubirOficial(s, pendienteOficial.documentoId)} />
          </div>
        </div>
      )}

      {a.pregunta && <PreguntaDecisivaView key={a.pregunta.id} p={a.pregunta} ocupado={ocupadoAlgo} alResponder={alResponder} />}

      {!a.figura.corresponde && <Discrepancia a={a} perfil={act.perfil} ocupado={ocupadoAlgo} alAnalizar={alAnalizar} alRedactar={alRedactar} />}

      {/* Los controles del expediente, uno por fila */}
      {c.lista.length > 0 && (
        <ul className="space-y-2" aria-label="Controles del expediente">
          {c.lista.map((r) => (
            <FilaDeControl key={r.id} r={r} alAdjuntar={() => alIrA('fuentes')} />
          ))}
        </ul>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <SemaforoDeProcedencia color={a.procedencia.semaforo} razon={a.procedencia.razon} />
        <SemaforoDeInformacion color={a.semaforoInformacion} suficiencia={a.suficiencia} mensaje={a.mensajeSuficiencia} />
      </div>

      {a.entendimiento && (
        <div className="rounded-lg border border-generar-200 bg-generar-50/50 p-3 dark:border-generar-900/60 dark:bg-generar-900/15">
          <p className="text-[12px] font-semibold text-generar-800 dark:text-generar-300">Lo que entiende A-LexIA</p>
          <p className="mt-1 text-pretty text-[13px] leading-relaxed">{a.entendimiento}</p>
        </div>
      )}

      <AnalisisDelCaso a={a} />

      {(act.perfil === 'aga' || act.perfil === 'titular') && <RutaDeHabilitacion analisis={a} />}

      <CadenaDocumental a={a} perfil={act.perfil} />

      <div className="rounded-[12px] bg-sky-50/70 p-4 text-[13px] leading-relaxed dark:bg-sky-950/25">
        <p className="font-semibold text-sky-900 dark:text-sky-200">Próximo paso recomendado</p>
        <p className="mt-1 text-sky-900/85 dark:text-sky-100/85">{PRECISIONES_DE_LA_ACTUACION[a.actuacion].siguiente}</p>
      </div>
    </TarjetaDePaso>
  );
}

function FilaDeControl({ r, alAdjuntar }: { r: RequisitoEvaluado; alAdjuntar: () => void }) {
  const hecho = r.estado === 'acreditado';
  const declarado = r.estado === 'declarado';
  const nivel = NIVEL_DEL_REQUISITO[r.nivel];
  return (
    <li className="flex items-start gap-3 rounded-[12px] border border-border p-3">
      <span
        className={cn(
          'mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
          hecho ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
        )}
      >
        {hecho ? <CheckCircle2 className="h-4 w-4" /> : declarado ? <UserCheck className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-semibold leading-snug">{r.texto}</p>
        <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{hecho && r.documento ? `Consta en «${r.documento}».` : declarado && r.declaracion ? r.declaracion : r.porQue}</p>
        {r.base && (
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
            <BookOpen className="h-3 w-3" /> {r.base}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <Pildora tono={hecho ? 'verde' : declarado ? 'ambar' : 'rojo'}>{hecho ? 'Registrado' : declarado ? 'Por validar' : 'Pendiente'}</Pildora>
        {!hecho && <Pildora tono={nivel.tono}>{nivel.texto}</Pildora>}
        {!hecho && (
          <button type="button" onClick={alAdjuntar} className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11.5px] font-medium hover:bg-secondary">
            <Upload className="h-3 w-3" /> Adjuntar
          </button>
        )}
      </div>
    </li>
  );
}

function AnalisisDelCaso({ a }: { a: AnalisisDeActuacion }) {
  return (
    <div className="space-y-3">
      <h3 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Análisis del caso</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        <Dato titulo="Figura" texto={a.figura.nombre} detalle={a.figura.corresponde ? a.figura.razon : undefined} />
        <Dato titulo="Competencia por verificar" texto={a.competencia.organo} detalle={`${a.competencia.base}. ${a.competencia.verificar}`} />
      </div>

      {(a.datosDeLosDocumentos?.length ?? 0) > 0 && (
        <div className="rounded-lg border border-border bg-secondary/30 p-3">
          <p className="text-[12px] font-semibold">Datos tomados de los documentos (no se te preguntan)</p>
          <ul className="mt-1.5 space-y-1 text-[12px] leading-relaxed">
            {a.datosDeLosDocumentos!.map((d) => (
              <li key={d.id}>
                <span className="text-muted-foreground">{d.pregunta.replace(/^¿|\?$/g, '')}:</span>{' '}
                <span className="font-semibold">{/^\d{4}-\d{2}-\d{2}$/.test(d.valor) ? d.valor.split('-').reverse().join('/') : d.valor}</span>
                <span className="block border-l-2 border-border pl-2 text-[11.5px] italic text-muted-foreground">
                  «{d.cita}» — {d.documento}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {a.condiciones.length > 0 && (
        <Plegable titulo={`Condiciones de procedencia (${a.condiciones.filter((c) => c.estado === 'cumple').length} de ${a.condiciones.length} cumplidas)`} abierto>
          <ul className="space-y-2">
            {a.condiciones.map((c) => {
              const I = ICONO_COND[c.estado];
              return (
                <li key={c.id} className="flex gap-2">
                  <I.icono className={cn('mt-0.5 h-4 w-4 shrink-0', I.clase)} aria-label={I.texto} />
                  <div className="min-w-0 text-[12.5px] leading-relaxed">
                    <p className="font-medium">
                      {c.texto} <span className={cn('text-[11px] font-semibold', I.clase)}>· {I.texto}</span>
                      {c.calculada && <span className="ml-1 rounded bg-secondary px-1 py-px text-[10px] text-muted-foreground">calculado</span>}
                    </p>
                    {c.sustento && <p className="text-muted-foreground">{c.sustento}</p>}
                    {c.evidencia.map((e, i) => (
                      <p key={i} className="mt-0.5 border-l-2 border-border pl-2 text-[11.5px] italic text-foreground/75">
                        «{e.cita}» — {e.documento}
                      </p>
                    ))}
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <BookOpen className="h-3 w-3" /> {c.base}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Plegable>
      )}

      {(a.hechos.length > 0 || a.contradicciones.length > 0) && (
        <Plegable titulo="Línea de tiempo del caso" abierto>
          <LineaDeTiempo hechos={a.hechos} contradicciones={a.contradicciones.map((c) => c.descripcion)} />
        </Plegable>
      )}

      {a.calculos.length > 0 && (
        <Plegable titulo="Cálculos" icono={Calculator} abierto>
          <ul className="space-y-2 text-[12.5px] leading-relaxed">
            {a.calculos.map((c, i) => (
              <li key={i} className={cn('rounded-md p-2', c.impide ? 'bg-red-50 dark:bg-red-950/30' : 'bg-secondary/40')}>
                <p className="font-semibold">
                  {c.concepto}: <span className={c.impide ? 'text-red-700 dark:text-red-300' : ''}>{c.resultado}</span>
                </p>
                <p className="text-muted-foreground">{c.detalle}</p>
                <p className="text-[11px] text-muted-foreground">{c.base}</p>
              </li>
            ))}
          </ul>
        </Plegable>
      )}

      {a.riesgos.length > 0 && (
        <Plegable titulo={`Riesgos (${a.riesgos.length})`} icono={AlertTriangle}>
          <ul className="space-y-1.5 text-[12.5px] leading-relaxed">
            {a.riesgos.map((r, i) => (
              <li key={`r${i}`} className="flex gap-2">
                <span
                  className={cn(
                    'mt-0.5 shrink-0 rounded px-1.5 py-px text-[10.5px] font-semibold',
                    r.gravedad === 'alta' ? 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300' : r.gravedad === 'media' ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300' : 'bg-secondary text-muted-foreground',
                  )}
                >
                  Riesgo {r.gravedad}
                </span>
                <span>{r.descripcion}</span>
              </li>
            ))}
          </ul>
        </Plegable>
      )}

      {a.advertencias.length > 0 && (
        <Plegable titulo={`Advertencias para la revisión humana (${a.advertencias.length})`} icono={ShieldAlert}>
          <ul className="list-disc space-y-1 pl-5 text-[12.5px] leading-relaxed">
            {a.advertencias.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </Plegable>
      )}
    </div>
  );
}

function CadenaDocumental({ a, perfil }: { a: AnalisisDeActuacion; perfil: Perfil }) {
  if (!a.cadena.length) return null;
  return (
    <div>
      <h3 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Cadena documental</h3>
      <ol className="mt-2 space-y-1.5">
        {a.cadena.map((p, i) => {
          const aqui = p.perfil === perfil || (perfil === 'titular' && p.perfil === 'aga');
          return (
            <li key={i} className={cn('flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px]', aqui ? 'bg-generar-50 ring-1 ring-generar-300 dark:bg-generar-900/25 dark:ring-generar-800' : '')}>
              <span
                className={cn(
                  'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold',
                  p.hecho ? 'bg-emerald-500 text-white' : aqui ? 'bg-generar-500 text-white' : 'bg-secondary text-muted-foreground',
                )}
              >
                {p.hecho ? '✓' : i + 1}
              </span>
              <div className="min-w-0">
                <p>
                  <span className="font-semibold">{PERFILES[p.perfil as Perfil]?.nombre ?? p.perfil}</span> — {p.documento}
                  {aqui && <span className="ml-1.5 rounded bg-generar-500 px-1.5 py-px text-[10px] font-bold text-white">tu documento</span>}
                </p>
                {(p.condicion || p.base) && (
                  <p className="text-[11.5px] text-muted-foreground">
                    {p.condicion}
                    {p.condicion && p.base ? ' · ' : ''}
                    {p.base}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-pretty text-[12px] leading-relaxed text-muted-foreground">{a.explicacionCadena}</p>
    </div>
  );
}

export function PasoBorrador({
  expedienteId,
  act,
  ficha,
  documentos,
  ocupado,
  permitidos,
  alRedactar,
  alAuditar,
  alContinuar,
  alIrA,
}: {
  expedienteId: string;
  act: ActuacionDelExpediente;
  ficha: Ficha;
  documentos: DocumentoParaVer[];
  ocupado: Ocupacion;
  permitidos: Perfil[];
  alRedactar: (nivel: NivelDeSalida, enfoque?: 'descarte', indicaciones?: Indicaciones) => Promise<void>;
  alAuditar: () => Promise<void>;
  alContinuar: (perfil: Perfil) => Promise<void>;
  alIrA: (paso: 'diagnostico') => void;
}) {
  const a = act.analisis;
  const b = act.borrador;
  const ocupadoAlgo = ocupado !== null;
  const [instruccion, setInstruccion] = useState('');
  const [nota, setNota] = useState('');
  const base = `/api/expedientes/${expedienteId}/actuaciones/${act.id}/word`;
  const bloqueado = !!b && b.nivel === 'revision_final' && !!act.auditoria?.bloquea;
  const versiones = documentos
    .filter((d) => d.origen === 'lexia' && d.actuacion_id === act.id && d.generacion?.sustituida)
    .sort((x, y) => (y.generacion?.version ?? 0) - (x.generacion?.version ?? 0));
  const pie = (
    <button type="button" onClick={() => alIrA('diagnostico')} className={BOTON_SECUNDARIO}>
      <ArrowLeft className="h-4 w-4" /> Atrás
    </button>
  );

  if (!a)
    return (
      <TarjetaDePaso titulo="Proyecto de documento" bajada="Redacta, revisa y descarga una versión editable." pie={pie}>
        <p className="text-[13px] text-muted-foreground">Primero hay que diagnosticar el caso: el documento depende de lo que esté acreditado.</p>
      </TarjetaDePaso>
    );

  const { faltan } = controlesDe(a);
  return (
    <TarjetaDePaso
      titulo="Proyecto de documento"
      bajada="Redacta, revisa y descarga una versión editable."
      pie={pie}
    >
      {faltan > 0 && (
        <div className="rounded-[12px] bg-amber-50 p-4 dark:bg-amber-950/25">
          <p className="text-[13.5px] font-semibold text-amber-900 dark:text-amber-200">{faltan === 1 ? '1 pendiente de diagnóstico' : `${faltan} pendientes de diagnóstico`}</p>
          <p className="mt-0.5 text-[12.5px] text-amber-900/85 dark:text-amber-100/85">El Word dirá qué condiciones faltan antes de emitir el documento.</p>
        </div>
      )}

      <div className="rounded-xl border border-generar-200 p-4 dark:border-generar-900/60">
        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">Documento que corresponde</p>
        <p className="mt-1 flex items-center gap-2 text-[15px] font-bold">
          <FileSignature className="h-4 w-4 text-generar-600" />
          {a.documento.titulo}
        </p>
        {a.documento.advertencia && <p className="mt-1.5 text-pretty text-[12.5px] leading-relaxed text-amber-800 dark:text-amber-300">{a.documento.advertencia}</p>}

        {/* Instrucciones para mejorar el proyecto (prototipo de César) */}
        <div className="mt-4 rounded-[12px] border border-border p-3.5">
          <label htmlFor="instruccion" className="block text-[14px] font-bold">
            Instrucciones para mejorar el proyecto
          </label>
          <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">
            Indica qué aspecto debe desarrollar o contrastar. Se incorporan en la siguiente versión, sin cambiar lo que el diagnóstico tiene por acreditado.
          </p>
          <textarea
            id="instruccion"
            value={instruccion}
            onChange={(e) => setInstruccion(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Ej.: Desarrollar el efecto de la ampliación sobre el cronograma y contrastar el plazo con el contrato."
            className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] leading-relaxed outline-none focus:border-generar-400"
          />
          <details className="mt-2 border-t border-border pt-2">
            <summary className="cursor-pointer text-[12.5px] font-medium text-generar-700 dark:text-generar-400">Incorporar análisis y recomendación del evaluador</summary>
            <textarea
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              rows={4}
              maxLength={4000}
              aria-label="Análisis y recomendación del evaluador"
              placeholder="Tu análisis y lo que recomiendas: el documento lo incorpora como criterio de quien evalúa."
              className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] leading-relaxed outline-none focus:border-generar-400"
            />
          </details>
        </div>

        {ocupado === 'redactando' ? (
          <div className="mt-3">
            <Progreso titulo="Redactando y auditando el documento…" fases={FASES_DE_LA_REDACCION} />
          </div>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {NIVELES.map((n) => {
              const puede = a.nivelesPermitidos.includes(n);
              return (
                <button
                  key={n}
                  type="button"
                  disabled={!puede || ocupadoAlgo}
                  onClick={() => void alRedactar(n, undefined, { instruccion, nota })}
                  title={puede ? EXPLICA_NIVEL[n] : n === 'revision_final' ? 'Requiere acreditar lo esencial (suficiencia de 90 % o más) y que la figura proceda.' : 'Requiere una suficiencia de 40 % o más.'}
                  className={cn(
                    'rounded-lg border px-3 py-2.5 text-left transition-colors',
                    puede ? 'border-generar-300 bg-card hover:bg-generar-50 dark:border-generar-800 dark:hover:bg-generar-900/25' : 'cursor-not-allowed border-border bg-secondary/40 opacity-60',
                  )}
                >
                  <span className="block text-[12.5px] font-semibold">
                    {b?.nivel === n ? 'Actualizar' : 'Generar'} {TEXTO_NIVEL[n].charAt(0).toLowerCase() + TEXTO_NIVEL[n].slice(1)}
                  </span>
                  <span className="block text-[11px] leading-snug text-muted-foreground">{puede ? EXPLICA_NIVEL[n] : n === 'revision_final' ? 'Aún no: falta acreditar lo esencial.' : 'Aún no: falta información indispensable.'}</span>
                </button>
              );
            })}
          </div>
        )}
        {a.nivelesPermitidos.includes('borrador_condicionado') && !a.nivelesPermitidos.includes('revision_final') && (
          <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
            Puedes generar un borrador condicionado, pero no se recomienda utilizarlo como sustento definitivo hasta incorporar los documentos faltantes.
          </p>
        )}
      </div>

      {b && ocupado !== 'redactando' && (
        <DocumentoGenerado
          b={b}
          perfil={act.perfil}
          ficha={ficha}
          auditoria={act.auditoria}
          bloqueado={bloqueado}
          base={base}
          auditando={ocupado === 'auditando'}
          ocupado={ocupadoAlgo}
          alAuditar={alAuditar}
        />
      )}

      {versiones.length > 0 && (
        <div>
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Versiones anteriores ({versiones.length})</h3>
          <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
            {versiones.map((v) => (
              <li key={v.id} className="flex items-center gap-3 px-3 py-2 text-[12.5px]">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">Versión {v.generacion?.version}</span>
                  {v.generacion && (
                    <span className="text-muted-foreground">
                      {' '}
                      · {TEXTO_NIVEL[v.generacion.nivel]} · {fechaHoraLima(v.generacion.fecha)}
                    </span>
                  )}
                </span>
                <a href={`${base}?version=${v.id}`} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11.5px] font-medium hover:bg-secondary">
                  <FileDown className="h-3 w-3" /> Descargar
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* La ruta de continuación (César, 27/09/2026) */}
      <RutaDeContinuacion a={a} perfil={act.perfil} permitidos={permitidos} ocupado={ocupadoAlgo} alContinuar={alContinuar} />
      <div className="flex flex-wrap gap-2">
        <a href={`${base}?que=ficha`} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[12.5px] font-medium hover:bg-secondary">
          <ShieldCheck className="h-3.5 w-3.5" /> Ficha de sustento y pendientes (Word)
        </a>
        <a href={`${base}?que=evidencia`} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[12.5px] font-medium hover:bg-secondary">
          <ListChecks className="h-3.5 w-3.5" /> Lista de evidencia por obtener (Word)
        </a>
      </div>
    </TarjetaDePaso>
  );
}

function Dato({ titulo, texto, detalle }: { titulo: string; texto: string; detalle?: string }) {
  return (
    <div className="rounded-lg bg-secondary/40 p-3">
      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">{titulo}</p>
      <p className="mt-0.5 text-[13px] font-semibold leading-snug">{texto}</p>
      {detalle && <p className="mt-1 line-clamp-4 text-[11.5px] leading-snug text-muted-foreground">{detalle}</p>}
    </div>
  );
}

function Plegable({ titulo, children, abierto = false, icono: Icono }: { titulo: string; children: React.ReactNode; abierto?: boolean; icono?: typeof AlertTriangle }) {
  return (
    <details open={abierto} className="group rounded-lg border border-border">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-[12.5px] font-semibold [&::-webkit-details-marker]:hidden">
        {Icono && <Icono className="h-3.5 w-3.5 text-muted-foreground" />}
        {titulo}
        <span className="ml-auto text-[11px] font-normal text-muted-foreground group-open:hidden">ver</span>
        <span className="ml-auto hidden text-[11px] font-normal text-muted-foreground group-open:inline">ocultar</span>
      </summary>
      <div className="border-t border-border px-3 py-2.5">{children}</div>
    </details>
  );
}

function PreguntaDecisivaView({ p, ocupado, alResponder }: { p: PreguntaDecisiva; ocupado: boolean; alResponder: (p: PreguntaDecisiva, r: string) => Promise<void> }) {
  const [texto, setTexto] = useState('');
  const esFecha = p.campo?.startsWith('fecha') || /fecha/i.test(p.id);
  return (
    <div className="rounded-xl border-2 border-generar-300 bg-generar-50/40 p-4 dark:border-generar-800 dark:bg-generar-900/15">
      <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-generar-700 dark:text-generar-400">
        <HelpCircle className="h-3.5 w-3.5" /> Una pregunta decisiva
      </p>
      <p className="mt-1 text-[15px] font-semibold leading-snug">{p.texto}</p>
      <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
        {p.porQue}
        {p.cambia.length > 0 && <span> Puede cambiar: {p.cambia.join(', ')}.</span>}
      </p>
      {p.opciones?.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {p.opciones.map((o) => (
            <button
              key={o}
              type="button"
              disabled={ocupado}
              onClick={() => void alResponder(p, o)}
              className="rounded-lg border border-generar-300 bg-card px-3.5 py-2 text-[13px] font-medium hover:bg-generar-100 disabled:opacity-50 dark:border-generar-800 dark:hover:bg-generar-900/30"
            >
              {o}
            </button>
          ))}
        </div>
      ) : (
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (texto.trim()) void alResponder(p, texto.trim());
          }}
        >
          <input
            type={esFecha ? 'date' : 'text'}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={esFecha ? undefined : 'Tu respuesta'}
            className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-[13px] outline-none focus:border-generar-400"
            aria-label={p.texto}
          />
          <button type="submit" disabled={ocupado || !texto.trim()} className="rounded-lg bg-generar-500 px-4 py-2 text-[13px] font-semibold text-white hover:bg-generar-600 disabled:opacity-50">
            Responder
          </button>
        </form>
      )}
      {p.siEsSi && <p className="mt-2 text-[11.5px] text-muted-foreground">Si la respuesta es sí: {p.siEsSi} Puedes añadirlo en «Fuentes».</p>}
    </div>
  );
}

function DocumentoGenerado({
  b,
  perfil,
  ficha,
  auditoria,
  bloqueado,
  base,
  auditando,
  ocupado,
  alAuditar,
}: {
  b: BorradorDeDocumento;
  perfil: Perfil;
  ficha: Ficha;
  auditoria: ActuacionDelExpediente['auditoria'];
  bloqueado: boolean;
  base: string;
  auditando: boolean;
  ocupado: boolean;
  alAuditar: () => Promise<void>;
}) {
  const errores = auditoria?.hallazgos.filter((h) => h.gravedad === 'error') ?? [];
  const avisos = auditoria?.hallazgos.filter((h) => h.gravedad === 'advertencia') ?? [];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Documento generado</h3>
        <span className="rounded bg-secondary px-1.5 py-px text-[11px] font-medium">
          {TEXTO_NIVEL[b.nivel]} · versión {b.version}
        </span>
      </div>

      {/* Auditoría */}
      <div className={cn('rounded-xl border p-3.5', errores.length ? 'border-red-300 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30' : 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/25')}>
        <div className="flex items-start gap-2">
          {errores.length ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" /> : <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />}
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold">
              {errores.length ? 'Se detectó una inconsistencia que debe ser revisada antes de emitir el documento.' : 'Auditoría automática sin inconsistencias'}
            </p>
            {[...errores, ...avisos].length > 0 && (
              <ul className="mt-1.5 space-y-1 text-[12px] leading-relaxed">
                {[...errores, ...avisos].map((h, i) => (
                  <li key={i} className="flex gap-1.5">
                    <span className={cn('shrink-0 font-semibold', h.gravedad === 'error' ? 'text-red-700 dark:text-red-300' : 'text-amber-700 dark:text-amber-300')}>
                      {h.gravedad === 'error' ? 'Error' : 'Aviso'} · {TIPO_DE_HALLAZGO[h.tipo]}:
                    </span>
                    <span>{h.texto}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button type="button" disabled={ocupado} onClick={() => void alAuditar()} className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium text-muted-foreground hover:bg-background/60 hover:text-foreground">
            {auditando ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />} Auditar
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {bloqueado ? (
          <>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-3 py-2 text-[12.5px] font-semibold text-muted-foreground">
              <FileDown className="h-4 w-4" /> Documento definitivo bloqueado
            </span>
            <a href={`${base}?que=documento&como=borrador`} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[12.5px] font-semibold hover:bg-secondary">
              <FileDown className="h-4 w-4" /> Descargar como borrador condicionado
            </a>
          </>
        ) : (
          <a href={`${base}?que=documento`} className="inline-flex items-center gap-1.5 rounded-lg bg-generar-500 px-3.5 py-2 text-[12.5px] font-semibold text-white hover:bg-generar-600">
            <FileDown className="h-4 w-4" /> Descargar Word
          </a>
        )}
      </div>

      {/* Vista previa: las mismas piezas que el Word. */}
      <article className="max-h-[560px] overflow-y-auto rounded-xl border border-border bg-background p-5 text-[13px] leading-relaxed shadow-inner">
        <VistaDelDocumento piezas={piezasDelDocumento({ borrador: b, perfil, ficha, anio: Number(hoyISO().slice(0, 4)) })} />
      </article>
    </div>
  );
}
