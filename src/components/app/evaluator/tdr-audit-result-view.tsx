'use client';

/**
 * El resultado de la evaluación de un requerimiento.
 *
 * Sigue el prototipo de César (alexia-evaluacion-requerimientos): barra
 * con «Mis evaluaciones», «Cómo se prioriza» y eliminar; el recuadro con
 * la pregunta y el alcance del capítulo elegido; tarjetas que se abren con
 * «Ver detalle y editar»; selección de lo visible y la barra para exportar
 * a Word. Con una diferencia que pidió él mismo en la reunión del
 * 27/11/2026: los capítulos van en la cabecera y no en una columna, «para
 * que se visualice más amplio la evaluación y no esté estorbando».
 *
 * Lo que el prototipo no tenía y ya funcionaba se conserva, más compacto:
 * los seis capítulos y el estado de sus 60 controles (doc 18, 01/12/2026),
 * el diagnóstico, el contraste con la biblioteca y la versión mejorada.
 * Rediseñado el 05/12/2026: el usuario vio que las pantallas no se
 * parecían a lo que César pidió.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { AlertTriangle, ArrowLeft, BookOpen, CheckCircle2, CheckSquare, Download, FileText, Info, MessageCircleQuestion, Plus, Search, Sparkles, Square } from 'lucide-react';
import { ArchivosOriginales } from '@/components/app/archivos-originales';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RelativeTime } from '@/components/ui/relative-time';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { numerarHallazgos } from '@/lib/evaluacion/mejora/orden';
import type { Mejora, MejoraDelRequerimiento } from '@/lib/evaluacion/mejora/tipos';
import type { CoberturaDeLaRevision, HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { esDelControl, type ResultadoDelControl } from '@/lib/evaluacion/requerimiento/indice-maestro';
import { consultasDe, esConsulta } from '@/lib/evaluacion/requerimiento/consultas';
import { nombrarPaginas } from '@/lib/evaluacion/requerimiento/nombrar-paginas';
import {
  conEdicion,
  fundamentoCompleto,
  type CamposDeObservacion,
  type ContrasteDeObservacion,
  type EdicionDeHallazgo,
  type ObservacionManual,
} from '@/lib/evaluacion/requerimiento/observaciones';
import { PanelVersionMejorada } from './version-mejorada';
import { BLOQUES, SEVERIDAD, SEVERIDADES, bloqueDe, plegar, type IdDeBloque, type Severidad } from './revision/bloques';
import { TarjetaDeHallazgo, type HallazgoEnPantalla } from './revision/tarjeta-de-hallazgo';
import { PanelDeControles } from './revision/panel-de-controles';
import { CONSULTA_VACIA, EditorDeObservacion, OBSERVACION_VACIA } from './revision/editor-de-observacion';
import { DialogoInforme } from './revision/dialogo-informe';
import { DialogoWord, cuantas } from './revision/dialogo-word';
import { DialogoPrioridades, DialogoVersiones } from './revision/dialogos-de-revision';
import { EliminarEvaluacion } from './eliminar-evaluacion';

interface TdrAuditResult {
  tipo_documento: 'TDR' | 'EETT' | 'MIXTO';
  objeto_inferido: string;
  denominacion?: string;
  regimen?: 'menor_8uit' | 'seleccion' | null;
  objeto_contratacion?: 'bienes' | 'servicios' | 'consultoria_obras' | 'obras' | null;
  stats: { criticos: number; altos: number; medios: number; bajos: number };
  hallazgos: HallazgoDeAuditoria[];
  /** Las del juez; `consultasDe` añade las de los controles por confirmar. */
  consultas?: HallazgoDeAuditoria[];
  paginas_estimadas?: boolean;
  resumen_ejecutivo: string;
  cobertura?: CoberturaDeLaRevision[];
  /** Las evaluaciones anteriores al 01/12/2026 no lo traen. */
  controles?: ResultadoDelControl[];
  paginas_transcritas?: number[];
  paginas_ilegibles?: number[];
  mejora?: MejoraDelRequerimiento;
  ediciones?: Record<string, EdicionDeHallazgo>;
  manuales?: ObservacionManual[];
}

interface Props {
  id: string;
  title: string;
  result: TdrAuditResult;
  completedAt: string | null;
  origen: 'docx' | 'pdf';
}

const OBJETO = { bienes: 'Bienes', servicios: 'Servicios', consultoria_obras: 'Consultoría de obras', obras: 'Ejecución de obras' } as const;
type FiltroDePrioridad = Severidad | 'alta' | null;

function camposDe(h: HallazgoEnPantalla): CamposDeObservacion {
  return {
    ...(esConsulta(h) ? { tipo: 'consulta' as const } : {}),
    titulo: h.titulo,
    severidad: h.severidad,
    categoria: h.categoria,
    ubicacion_detalle: h.ubicacion_detalle ?? OBSERVACION_VACIA.ubicacion_detalle,
    extracto_literal: h.extracto_literal,
    descripcion: fundamentoCompleto(h),
    solicitud: h.solicitud ?? 'modificar',
    recomendacion: h.recomendacion,
    marco_normativo: (h.fundamento_normativo ?? [])
      .filter((f) => !f.articulo)
      .map((f) => f.norma)
      .join('; '),
  };
}

export function TdrAuditResultView({ id, title, result, completedAt, origen }: Props) {
  const [mejora, setMejora] = useState<MejoraDelRequerimiento | null>(result.mejora ?? null);
  const [ediciones, setEdiciones] = useState<Record<string, EdicionDeHallazgo>>(result.ediciones ?? {});
  const [manuales, setManuales] = useState<ObservacionManual[]>(result.manuales ?? []);
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
  const [prioridad, setPrioridad] = useState<FiltroDePrioridad>(null);
  const [bloque, setBloque] = useState<IdDeBloque | 'todos'>('todos');
  const [control, setControl] = useState<string | null>(null);
  const lista = useRef<HTMLElement>(null);
  const [buscar, setBuscar] = useState('');
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [editor, setEditor] = useState<{ hallazgoId?: string; inicial: CamposDeObservacion; esManual: boolean } | null>(null);
  const [wordAbierto, setWordAbierto] = useState(false);
  const [informeAbierto, setInformeAbierto] = useState(false);
  /** La pestaña: observaciones o consultas (César, doc 24, 14/12/2026). */
  const [vista, setVista] = useState<'observaciones' | 'consultas'>('observaciones');
  const [prioridadesAbierto, setPrioridadesAbierto] = useState(false);
  const [versionesDe, setVersionesDe] = useState<HallazgoEnPantalla | null>(null);

  // La selección se conserva al cambiar de bloque y al recargar la página.
  const claveSeleccion = `seleccion-requerimiento-${id}`;
  useEffect(() => {
    try {
      const guardada = JSON.parse(sessionStorage.getItem(claveSeleccion) ?? '[]') as string[];
      if (guardada.length) setSeleccion(new Set(guardada));
    } catch {
      /* sin selección guardada */
    }
  }, [claveSeleccion]);
  useEffect(() => {
    sessionStorage.setItem(claveSeleccion, JSON.stringify([...seleccion]));
  }, [claveSeleccion, seleccion]);

  const mejoraDe = (hid: string) => mejora?.mejoras.find((m) => m.hallazgoId === hid);
  const cambiarMejora = (m: Mejora) =>
    setMejora((prev) => (prev ? { ...prev, mejoras: prev.mejoras.map((x) => (x.hallazgoId === m.hallazgoId ? m : x)) } : prev));

  // Un número por observación, el mismo del cuadro de cambios y del Word;
  // las propias siguen la numeración.
  const deLaIA = useMemo(() => consultasDe(result), [result]);
  const numeroDe = useMemo(() => {
    const m = new Map(numerarHallazgos(result.hallazgos).map((x) => [x.hallazgo.id, x.numero]));
    let n = m.size;
    for (const o of manuales) if (!esConsulta(o)) m.set(o.id, ++n);
    // Las consultas llevan su propia numeración, como en su cuadro del Word.
    [...deLaIA, ...manuales.filter(esConsulta)].forEach((q, i) => m.set(q.id, i + 1));
    return m;
  }, [result.hallazgos, deLaIA, manuales]);

  const enPantalla: HallazgoEnPantalla[] = useMemo(
    () => [
      ...[...result.hallazgos, ...deLaIA].map((h) => ({ ...conEdicion(h, ediciones[h.id]), contraste: ediciones[h.id]?.contraste })),
      ...manuales,
    ],
    [result.hallazgos, deLaIA, ediciones, manuales],
  );
  const observaciones = enPantalla.filter((h) => !esConsulta(h));
  const consultas = enPantalla.filter(esConsulta);
  const enConsultas = vista === 'consultas';
  const todos = enConsultas ? consultas : observaciones;

  // Lo que la versión mejorada concluyó que no procede deja de contar.
  const descartados = new Set((mejora?.mejoras ?? []).filter((m) => m.veredicto === 'descartar').map((m) => m.hallazgoId));
  const vigentes = observaciones.filter((h) => !descartados.has(h.id));
  const cuenta = (s: Severidad) => vigentes.filter((h) => h.severidad === s).length;
  const stats = { critico: cuenta('critico'), alto: cuenta('alto'), medio: cuenta('medio'), bajo: cuenta('bajo') };
  const total = vigentes.length;
  const veredicto =
    stats.critico > 0
      ? { texto: 'Corregir antes de llevar al mercado', tono: 'text-red-700 dark:text-red-400' }
      : stats.alto > 0
        ? { texto: 'Revisar y corregir', tono: 'text-orange-700 dark:text-orange-400' }
        : stats.medio > 0
          ? { texto: 'Ajustes menores', tono: 'text-amber-700 dark:text-amber-400' }
          : // Con partes sin leer o sin evaluar no se puede decir que está listo.
            (result.paginas_ilegibles?.length ?? 0) > 0 || result.controles?.some((c) => c.estado === 'no_evaluado')
            ? { texto: 'Revisión incompleta', tono: 'text-amber-700 dark:text-amber-400' }
            : { texto: 'Listo para continuar', tono: 'text-emerald-700 dark:text-emerald-400' };

  const pasaPrioridad = (h: HallazgoEnPantalla) =>
    enConsultas || !prioridad || (prioridad === 'alta' ? h.severidad === 'critico' || h.severidad === 'alto' : h.severidad === prioridad);
  const q = plegar(buscar.trim());
  const pasaBusqueda = (h: HallazgoEnPantalla) =>
    !q || plegar(`${h.titulo} ${h.descripcion} ${h.extracto_literal} ${h.recomendacion} ${h.ubicacion}`).includes(q);
  // Las consultas no tienen prioridad: van por su número.
  const enOrden = (hs: HallazgoEnPantalla[]) =>
    [...hs].sort(
      (a, b) =>
        Number(esConsulta(a)) - Number(esConsulta(b)) ||
        (esConsulta(a) ? 0 : SEVERIDADES.indexOf(a.severidad) - SEVERIDADES.indexOf(b.severidad)) ||
        (numeroDe.get(a.id) ?? 0) - (numeroDe.get(b.id) ?? 0),
    );
  const visibles = enOrden(todos
    .filter((h) => (bloque === 'todos' || bloqueDe(h) === bloque) && (!control || esDelControl(h, control)) && pasaPrioridad(h) && pasaBusqueda(h)));
  const porBloque = Object.fromEntries(
    BLOQUES.map((b) => [b.id, todos.filter((h) => bloqueDe(h) === b.id && pasaPrioridad(h)).length]),
  ) as Record<IdDeBloque, number>;
  const seleccionadosPorBloque = Object.fromEntries(
    BLOQUES.map((b) => [b.id, enPantalla.filter((h) => seleccion.has(h.id) && bloqueDe(h) === b.id).length]),
  ) as Record<IdDeBloque, number>;

  const visiblesSeleccionados = visibles.filter((h) => seleccion.has(h.id)).length;
  const todasVisiblesSeleccionadas = visibles.length > 0 && visiblesSeleccionados === visibles.length;
  // Solo lo que existe: una observación propia pudo borrarse en otra pestaña.
  const elegidas = enPantalla.filter((h) => seleccion.has(h.id));
  const consultasElegidas = elegidas.filter(esConsulta).length;

  function seleccionar(ids: string[], v: boolean) {
    setSeleccion((prev) => {
      const s = new Set(prev);
      for (const i of ids) (v ? s.add(i) : s.delete(i));
      return s;
    });
  }

  function alGuardar(r: { hallazgoId: string; campos: CamposDeObservacion; contraste?: ContrasteDeObservacion; respuesta: Record<string, unknown> }) {
    const hallazgo = r.respuesta.hallazgo as ObservacionManual | undefined;
    const edicion = r.respuesta.edicion as EdicionDeHallazgo | undefined;
    if (hallazgo) {
      setManuales((prev) => (prev.some((m) => m.id === hallazgo.id) ? prev.map((m) => (m.id === hallazgo.id ? hallazgo : m)) : [...prev, hallazgo]));
      setAbiertos((p) => ({ ...p, [hallazgo.id]: true }));
      return;
    }
    setEdiciones((prev) => ({
      ...prev,
      [r.hallazgoId]: edicion ?? {
        campos: r.campos,
        version: (prev[r.hallazgoId]?.version ?? 0) + 1,
        editadoEn: new Date().toISOString(),
        ...(r.contraste ? { contraste: r.contraste } : {}),
        historial: prev[r.hallazgoId]?.historial ?? [],
      },
    }));
  }

  async function deshacer(h: HallazgoEnPantalla) {
    const manual = h.origen === 'manual';
    if (manual && !window.confirm(esConsulta(h) ? '¿Eliminar esta consulta?' : '¿Eliminar esta observación?')) return;
    const res = await fetch(`/api/evaluations/${id}/hallazgos/${h.id}`, { method: 'DELETE' });
    if (!res.ok) {
      toast.error('No se pudo completar. Vuelve a intentarlo.');
      return;
    }
    if (manual) {
      setManuales((prev) => prev.filter((m) => m.id !== h.id));
      seleccionar([h.id], false);
      toast.success(esConsulta(h) ? 'Consulta eliminada' : 'Observación eliminada');
    } else {
      setEdiciones((prev) => {
        const { [h.id]: _quitada, ...resto } = prev;
        return resto;
      });
      toast.success('Volvió al texto de A-LexIA');
    }
  }

  const filtroDePrioridad = (clave: FiltroDePrioridad, etiqueta: string, n: number) => (
    <button
      key={String(clave)}
      type="button"
      aria-pressed={prioridad === clave}
      onClick={() => setPrioridad((p) => (p === clave ? null : clave))}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-medium transition-colors',
        prioridad === clave
          ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
          : 'border-border bg-card hover:border-brand-400',
      )}
    >
      {etiqueta} <span className="tabular-nums opacity-80">{n}</span>
    </button>
  );
  const capituloActivo = bloque === 'todos' ? null : BLOQUES.find((b) => b.id === bloque);

  return (
    <>
      <div className="sticky top-14 z-10 border-b border-border bg-card/85 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-2.5 sm:px-6">
          <Button asChild variant="outline" size="sm">
            <Link href="/revisor-tdr">
              <ArrowLeft className="h-4 w-4" /> Mis evaluaciones
            </Link>
          </Button>
          <p className="hidden min-w-0 flex-1 truncate text-sm text-muted-foreground md:block">{title}</p>
          <div className="ml-auto flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => setPrioridadesAbierto(true)}>
              <Info className="h-4 w-4" /> Cómo se prioriza
            </Button>
            <EliminarEvaluacion id={id} titulo={title} alEliminar="/revisor-tdr" recuperable />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1400px] space-y-5 px-4 pb-8 pt-6 sm:px-6">
        <header>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-violet-600 dark:text-violet-400">Revisión por capítulos</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {[
              result.objeto_contratacion ? OBJETO[result.objeto_contratacion] : null,
              result.regimen === 'menor_8uit' ? 'Contrato menor (≤ 8 UIT)' : result.regimen === 'seleccion' ? 'Procedimiento de selección' : null,
              'Seis capítulos de revisión',
            ]
              .filter(Boolean)
              .join(' · ')}
            {completedAt && (
              <>
                {' '}
                · Completada <RelativeTime date={completedAt} />
              </>
            )}
          </p>
        </header>

        <ArchivosOriginales de="evaluacion" id={id} />

        <p className="rounded-lg border border-border bg-secondary/40 px-4 py-2.5 text-[12.5px] leading-relaxed text-muted-foreground">
          Las prioridades son propias de A-LexIA; no constituyen una calificación legal automática. La decisión final sigue siendo tuya.
        </p>

        {(result.paginas_ilegibles?.length ?? 0) > 0 && (
          <div role="alert" className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-[13px] leading-relaxed text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <span className="font-semibold">No se pudo leer {nombrarPaginas(result.paginas_ilegibles!)}.</span> Parecen escaneadas. La revisión es parcial: A-LexIA no
              reporta lo que falta, porque puede estar ahí. Para una revisión completa, vuelve a evaluar con el documento en Word o en un PDF con texto.
            </p>
          </div>
        )}
        {(result.paginas_transcritas?.length ?? 0) > 0 && (
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">
            A-LexIA transcribió {nombrarPaginas(result.paginas_transcritas!)} porque contienen texto escaneado. Confirma en el original las cifras y citas de esas páginas.
          </p>
        )}

        {result.paginas_estimadas && (
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">
            Este Word no guarda dónde termina cada página. A-LexIA la calculó y puede variar en una; el capítulo, el numeral y el literal son los del documento.
          </p>
        )}

        {/* Resumen: cuántas, qué hacer y el diagnóstico, en una tarjeta. */}
        <Card className="space-y-3 p-5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="text-lg font-semibold">
              {total} {total === 1 ? 'observación' : 'observaciones'}
            </p>
            <p className={cn('text-[15px] font-semibold', veredicto.tono)}>{veredicto.texto}</p>
            <p className="text-[13px] text-muted-foreground">
              {consultas.length > 0 && `${cuantas(0, consultas.length)} al área usuaria · `}
              {manuales.length > 0 && `${manuales.length} tuya${manuales.length === 1 ? '' : 's'} · `}
              {descartados.size > 0 && `${descartados.size} no procede${descartados.size === 1 ? '' : 'n'} tras comprobarla${descartados.size === 1 ? '' : 's'} · `}
              Elige un capítulo y selecciona lo que incluirás en Word.
            </p>
          </div>
          <details className="group" open>
            <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-400">
              <Sparkles className="h-3.5 w-3.5" /> Diagnóstico de A-LexIA
            </summary>
            <p className="mt-2 text-[14px] leading-relaxed text-foreground/90">{result.resumen_ejecutivo}</p>
          </details>
          {result.cobertura && result.cobertura.length > 0 && (
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5" /> Contraste con la Biblioteca Normativa · {result.cobertura.reduce((s, c) => s + c.leidos, 0)} precedentes leídos
              </summary>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {result.cobertura.map((c) => (
                  <div key={c.tema} className="rounded-lg bg-secondary/40 px-3 py-2">
                    <p className="text-[12.5px] font-medium leading-snug">{c.nombre}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {c.clausulas === 0 ? 'Sin cláusulas' : `${c.clausulas} cláusula${c.clausulas === 1 ? '' : 's'}`} · {c.leidos} precedente
                      {c.leidos === 1 ? '' : 's'} · {c.error ? 'no se pudo contrastar' : c.hallazgos === 0 ? 'sin observaciones' : `${c.hallazgos} ${c.hallazgos === 1 ? 'observación' : 'observaciones'}`}
                    </p>
                  </div>
                ))}
              </div>
            </details>
          )}
        </Card>

        <PanelVersionMejorada
          id={id}
          origen={origen}
          hallazgos={result.hallazgos.length}
          mejora={mejora}
          onMejora={(m) => {
            setMejora(m);
            setAbiertos(Object.fromEntries(result.hallazgos.map((h) => [h.id, true])));
          }}
        />

        {/* César, doc 24 (14/12/2026): «falta una pestaña de consultas». */}
        <div role="tablist" aria-label="Observaciones y consultas" className="flex gap-1 rounded-xl border border-border bg-secondary/40 p-1 sm:w-fit">
          {(
            [
              ['observaciones', 'Observaciones', observaciones.length, AlertTriangle],
              ['consultas', 'Consultas', consultas.length, MessageCircleQuestion],
            ] as const
          ).map(([clave, nombre, n, Icono]) => (
            <button
              key={clave}
              type="button"
              role="tab"
              id={`tab-${clave}`}
              aria-selected={vista === clave}
              aria-controls="lista-de-la-revision"
              onClick={() => {
                setVista(clave);
                setControl(null);
              }}
              className={cn(
                'flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-[14px] font-semibold transition-colors sm:flex-none',
                vista === clave ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icono className="h-4 w-4" /> {nombre}
              <span className="rounded-md bg-secondary px-1.5 text-[12px] tabular-nums text-muted-foreground">{n}</span>
            </button>
          ))}
        </div>
        {enConsultas && (
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            Lo que conviene que el área usuaria aclare o complete antes de continuar. Una consulta no sostiene que haya un incumplimiento.
          </p>
        )}

        {/* ¿Qué parte quieres revisar? En la cabecera, a pedido de César. */}
        <section aria-labelledby="titulo-capitulos" className="space-y-3">
          <h2 id="titulo-capitulos" className="text-[15px] font-semibold">
            ¿Qué parte quieres revisar?
          </h2>
          <nav aria-label="Capítulos del requerimiento" className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
            {[{ id: 'todos' as const, nombre: 'Ver todos', pregunta: enConsultas ? 'Todas las consultas' : 'Todas las observaciones', icono: CheckCircle2 }, ...BLOQUES].map((b) => {
              const n = b.id === 'todos' ? todos.filter(pasaPrioridad).length : porBloque[b.id];
              const activo = bloque === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => {
                    setBloque(b.id);
                    setControl(null);
                  }}
                  className={cn(
                    'flex min-h-[64px] items-start gap-2.5 rounded-xl border bg-card p-3 text-left transition-all hover:border-brand-400',
                    activo ? 'border-brand-500 bg-brand-50 shadow-[inset_0_0_0_1px] shadow-brand-500 dark:bg-brand-950/30' : 'border-border',
                  )}
                >
                  <span className={cn('inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', activo ? 'bg-brand-600 text-white' : 'bg-secondary text-muted-foreground')}>
                    <b.icono className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-1.5">
                      <span className="min-w-0 text-[13px] font-semibold leading-tight">{b.nombre}</span>
                      <span className="shrink-0 rounded-md bg-secondary px-1.5 text-[11px] font-semibold tabular-nums text-muted-foreground">{n}</span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">{b.pregunta}</span>
                  </span>
                </button>
              );
            })}
          </nav>
          {capituloActivo && (
            <div className="rounded-xl border border-brand-200 bg-brand-50/60 px-4 py-3 dark:border-brand-900 dark:bg-brand-950/20">
              <p className="text-[15px] font-semibold">{capituloActivo.pregunta}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{capituloActivo.alcance}</p>
            </div>
          )}
        </section>

        {result.controles && result.controles.length > 0 && (
          <PanelDeControles
            controles={result.controles}
            capitulo={bloque === 'todos' ? null : bloque}
            observacionesDe={(cid) => observaciones.filter((h) => esDelControl(h, cid)).length}
            control={control}
            onVerControl={(cid) => {
              setControl(cid);
              if (!cid) return;
              // Con otro filtro puesto, su observación podía no verse.
              setVista('observaciones');
              setPrioridad(null);
              setBuscar('');
              requestAnimationFrame(() => lista.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
            }}
          />
        )}

        {/* Buscar, prioridad y añadir. */}
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder={enConsultas ? 'Buscar en consultas…' : 'Buscar en observaciones…'} className="h-10 pl-9" aria-label={enConsultas ? 'Buscar en consultas' : 'Buscar en observaciones'} />
            </div>
            <Button onClick={() => setEditor({ inicial: enConsultas ? CONSULTA_VACIA : OBSERVACION_VACIA, esManual: true })}>
              <Plus className="h-4 w-4" /> {enConsultas ? 'Añadir consulta' : 'Añadir observación'}
            </Button>
          </div>
          {!enConsultas && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por prioridad">
              {filtroDePrioridad('alta', 'Prioridad alta y crítica', stats.critico + stats.alto)}
              {SEVERIDADES.map((s) => filtroDePrioridad(s, SEVERIDAD[s].nombre, stats[s]))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border pb-2 text-[13px]">
          {/* César, doc 24 (14/12/2026): «debe ser más visible». Era una casilla suelta. */}
          <Button
            size="sm"
            variant={todasVisiblesSeleccionadas ? 'outline' : 'default'}
            disabled={visibles.length === 0}
            onClick={() => seleccionar(visibles.map((h) => h.id), !todasVisiblesSeleccionadas)}
          >
            {todasVisiblesSeleccionadas ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
            {todasVisiblesSeleccionadas ? 'Quitar las visibles' : `Seleccionar visibles (${visibles.length})`}
          </Button>
          <span className="text-muted-foreground" aria-live="polite">
            {visibles.length} visible{visibles.length === 1 ? '' : 's'}
            {control && <span className="ml-1 font-medium text-foreground">· Control {control}</span>}
          </span>
          {((prioridad && !enConsultas) || bloque !== 'todos' || control || q) && (
            <button
              type="button"
              className="font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-400"
              onClick={() => {
                setPrioridad(null);
                setBloque('todos');
                setControl(null);
                setBuscar('');
              }}
            >
              Quitar filtros
            </button>
          )}
          <button
            type="button"
            className="ml-auto font-semibold text-brand-700 underline-offset-2 hover:underline disabled:opacity-40 dark:text-brand-400"
            disabled={seleccion.size === 0}
            onClick={() => setSeleccion(new Set())}
          >
            Limpiar selección
          </button>
        </div>

        <section ref={lista} id="lista-de-la-revision" role="tabpanel" aria-labelledby={`tab-${vista}`} className="scroll-mt-32 space-y-3">
          {visibles.map((h) => (
            <TarjetaDeHallazgo
              key={h.id}
              h={h}
              numero={numeroDe.get(h.id) ?? 0}
              seleccionado={seleccion.has(h.id)}
              onSeleccionar={(v) => seleccionar([h.id], v)}
              abierto={abiertos[h.id] ?? false}
              onAlternar={() => setAbiertos((p) => ({ ...p, [h.id]: !(p[h.id] ?? false) }))}
              mejora={mejoraDe(h.id)}
              evaluacionId={id}
              origenDoc={origen}
              onCambioMejora={cambiarMejora}
              onEditar={() => setEditor({ hallazgoId: h.id, inicial: camposDe(h), esManual: h.origen === 'manual' })}
              onDeshacer={h.origen === 'manual' || h.editado ? () => deshacer(h) : undefined}
              version={ediciones[h.id]?.version}
              onVersiones={ediciones[h.id] ? () => setVersionesDe(h) : undefined}
            />
          ))}
          {visibles.length === 0 && (
            <Card className="p-10 text-center">
              <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <h3 className="mb-1 text-lg font-semibold">{todos.length === 0 ? `Sin ${vista}` : `No hay ${vista} con estos filtros`}</h3>
              <p className="text-sm text-muted-foreground">
                {todos.length === 0
                  ? enConsultas
                    ? 'No quedó nada por aclarar con el área usuaria. Si tienes una duda, agrégala con «Añadir consulta».'
                    : 'A-LexIA no detectó vicios significativos. Si ves algo, añádelo con «Añadir observación».'
                  : 'Las selecciones de otros capítulos se conservan. Prueba otra prioridad o búsqueda.'}
              </p>
            </Card>
          )}
        </section>

        {/* Barra fija para exportar lo seleccionado. */}
        <div className="sticky bottom-3 z-20 rounded-2xl border border-border bg-card/95 shadow-ficha-alta backdrop-blur-sm">
          <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div aria-live="polite">
              <p className="text-sm font-semibold">
                {elegidas.length === 0 ? 'Nada seleccionado' : `Seleccionaste ${cuantas(elegidas.length - consultasElegidas, consultasElegidas)}`}
              </p>
              <p className="text-[12.5px] text-muted-foreground">
                {elegidas.length === 0 ? 'El proyecto de informe lleva todas las observaciones si no eliges ninguna.' : 'Los dos Word incluyen únicamente tu selección y la última propuesta guardada.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setInformeAbierto(true)} disabled={elegidas.length === 0 && observaciones.length === 0}>
                <FileText className="h-4 w-4" /> Proyecto de informe
              </Button>
              <Button onClick={() => setWordAbierto(true)} disabled={elegidas.length === 0}>
                <Download className="h-4 w-4" /> Exportar a Word
              </Button>
            </div>
          </div>
        </div>
      </div>

      {editor && (
        <EditorDeObservacion
          abierto={!!editor}
          evaluacionId={id}
          hallazgoId={editor.hallazgoId}
          inicial={editor.inicial}
          esManual={editor.esManual}
          onCerrar={() => setEditor(null)}
          onGuardado={alGuardar}
        />
      )}
      <DialogoWord
        abierto={wordAbierto}
        evaluacionId={id}
        ids={enOrden(elegidas).map((h) => h.id)}
        consultas={consultasElegidas}
        porBloque={seleccionadosPorBloque}
        sinComprobar={!mejora}
        onCerrar={() => setWordAbierto(false)}
      />
      {informeAbierto && (
        <DialogoInforme
          abierto={informeAbierto}
          evaluacionId={id}
          ids={enOrden(elegidas.length ? elegidas : vigentes).map((h) => h.id)}
          consultas={consultasElegidas}
          todas={elegidas.length === 0}
          onCerrar={() => setInformeAbierto(false)}
        />
      )}
      <DialogoPrioridades abierto={prioridadesAbierto} onCerrar={() => setPrioridadesAbierto(false)} />
      {versionesDe && (
        <DialogoVersiones
          abierto={!!versionesDe}
          evaluacionId={id}
          hallazgoId={versionesDe.id}
          titulo={versionesDe.titulo}
          edicion={ediciones[versionesDe.id]}
          onCerrar={() => setVersionesDe(null)}
          onRestaurada={(e) => setEdiciones((prev) => ({ ...prev, [versionesDe.id]: e }))}
        />
      )}
    </>
  );
}
