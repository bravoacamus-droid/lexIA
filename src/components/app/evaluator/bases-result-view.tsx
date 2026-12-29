'use client';

/**
 * El resultado de la evaluación de bases.
 *
 * Se lee de dos maneras, según quién mira: el proveedor busca qué
 * consultar u observar —y puede llevarlo a su pliego de consultas—; la
 * Entidad, qué corregir antes de publicar. El perfil elige la lectura
 * por defecto y se puede cambiar.
 *
 * Sigue el prototipo de César (alexia-evaluacion-bases, 27/11/2026):
 * «Mis evaluaciones», la bases estándar de referencia con «Revisar
 * referencia», «Revisar para la entidad» o «Formular consultas u
 * observaciones», la prioridad en botones con la guía «¿En qué orden
 * revisar?», «¿Qué parte quieres revisar?» con lo que abarca cada sección,
 * y tarjetas con la fuente de comparación y por qué importa. Las secciones
 * van en la cabecera, como pidió César en la reunión del 27/11/2026.
 * Rediseñado el 05/12/2026. «Editar propuesta» y «Añadir consulta», del
 * mismo prototipo, el 07/12/2026: lo del usuario se guarda aparte del
 * hallazgo de la IA (`bases/del-usuario.ts`).
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  FileDown,
  Layers,
  Loader2,
  MapPin,
  MessagesSquare,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { ArchivosOriginales } from '@/components/app/archivos-originales';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { RelativeTime } from '@/components/ui/relative-time';
import { cn } from '@/lib/utils';
import { TEXTO_TIPO, type HallazgoBases, type ResultadoBases } from '@/lib/evaluacion/bases/tipos';
import { bloquesDelAnalisis } from '@/lib/evaluacion/bases/analisis-en-bloques';
import { NOMBRE_DE_FUENTE } from '@/lib/evaluacion/bases/fuentes';
import { CAP_III_CALIFICACION, CAP_III_REQUERIMIENTO, ordenarSecciones, seccionDelHallazgo, seccionesDelCapitulo } from '@/lib/evaluacion/bases/secciones';
import { SEVERIDAD, SEVERIDADES, plegar, type Severidad } from './revision/bloques';
import { PanelDeControles } from './revision/panel-de-controles';
import { TablaDeFactores } from './revision/tabla-de-factores';
import { EditorDeBases } from './revision/editor-de-bases';
import { aplicarBorrado, aplicarEdicion, aplicarPropiaNueva, conLoDelUsuario } from '@/lib/evaluacion/bases/del-usuario';

type Lectura = 'proveedor' | 'entidad';
type FiltroDePrioridad = Severidad | 'alta' | null;

interface Props {
  id: string;
  titulo: string;
  documento: string;
  resultado: ResultadoBases;
  completada: string | null;
  lecturaInicial: Lectura;
  /** El proveedor puede llevar hallazgos a su pliego de consultas. */
  puedeFormular: boolean;
  estandares: Array<{ id: string; titulo: string }>;
}

/** La sección donde cae el hallazgo: el II y el III en dos partes cada uno (César, doc 26, 18/12/2026). */
const seccionDe = (h: HallazgoBases) => seccionDelHallazgo(h);

/** Lo que abarca cada sección, como las ayudas del prototipo. */
function ayudaDe(seccion: string): string {
  const s = seccion.toUpperCase();
  if (s === 'SECCIÓN GENERAL') return 'Cotejo del texto que no puede modificarse';
  if (/REQUISITOS DE ADMISI/.test(s)) return 'Documentos de presentación obligatoria para admitir la oferta';
  if (/REQUISITOS DE CALIFICACI/.test(s)) return 'Capacidad legal, experiencia, personal clave, equipamiento e infraestructura';
  if (/GENERALIDADES/.test(s)) return 'Convocatoria, objeto, cuantía y datos del procedimiento';
  if (/PROCEDIMIENTO/.test(s)) return 'Admisión, documentos de la oferta y perfeccionamiento';
  if (/REQUERIMIENTO/.test(s)) return 'Qué se contrata y cómo se ejecuta';
  if (/EVALUACI/.test(s)) return 'Factores, puntajes y forma de acreditarlos';
  if (/PROFORMA|CONTRATO/.test(s)) return 'Cláusulas y coherencia con el requerimiento';
  if (/^ANEXOS/.test(s)) return 'Formatos que usa el postor';
  return 'Sección Específica';
}

const ubicacionEnLasBases = (h: HallazgoBases) =>
  [h.pagina ? `Pág. ${h.pagina}` : null, h.seccion === 'General' ? 'Sección General' : h.capitulo, h.numeral ? `Numeral ${h.numeral}` : null, h.literal ? `Literal ${h.literal}` : null]
    .filter(Boolean)
    .join(' · ');

export function BasesResultView({ id, titulo, documento, resultado: inicial, completada, lecturaInicial, puedeFormular, estandares }: Props) {
  const router = useRouter();
  const [resultado, setResultado] = useState(inicial);
  const [lectura, setLectura] = useState<Lectura>(lecturaInicial);
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [bajando, setBajando] = useState(false);
  const [formulando, setFormulando] = useState(false);
  const [reevaluando, setReevaluando] = useState(false);
  const [otroEstandar, setOtroEstandar] = useState(resultado.estandar.id);
  const [prioridad, setPrioridad] = useState<FiltroDePrioridad>(null);
  const [clase, setClase] = useState<'consulta' | 'observacion' | null>(null);
  const [seccion, setSeccion] = useState<string>('todas');
  /** El control del índice maestro por el que se filtra el Capítulo III. */
  const [control, setControl] = useState<string | null>(null);
  /** El factor de la tabla por el que se filtra el capítulo de evaluación. */
  const [factor, setFactor] = useState<string | null>(null);
  const [buscar, setBuscar] = useState('');
  const [cambiarReferencia, setCambiarReferencia] = useState(false);
  const [editor, setEditor] = useState<{ tipo: 'editar'; hallazgo: HallazgoBases } | { tipo: 'anadir'; seccion: string } | null>(null);
  const [quitando, setQuitando] = useState<string | null>(null);

  // Los hallazgos con lo que editó y añadió el usuario.
  const todos = useMemo(() => conLoDelUsuario(resultado), [resultado]);

  const numero = useMemo(() => new Map(todos.map((h, i) => [h.id, i + 1])), [resultado]);
  const conSeleccion = puedeFormular && lectura === 'proveedor';

  // Las secciones en el orden de las bases: la General y luego cada capítulo.
  const secciones = useMemo(() => {
    const orden: string[] = ['Sección General'];
    for (const h of todos) if (h.seccion !== 'General' && !orden.includes(seccionDe(h))) orden.push(seccionDe(h));
    for (const c of resultado.capitulosRevisados) for (const s of seccionesDelCapitulo(c)) if (!orden.includes(s)) orden.push(s);
    return ordenarSecciones(orden);
  }, [resultado]);

  const cuenta = (s: Severidad) => todos.filter((h) => h.severidad === s).length;
  const stats = { critico: cuenta('critico'), alto: cuenta('alto'), medio: cuenta('medio'), bajo: cuenta('bajo') };
  const consultas = todos.filter((h) => h.paraElProveedor.tipo === 'consulta').length;
  const observaciones = todos.length - consultas;

  const pasaPrioridad = (h: HallazgoBases) =>
    !prioridad || (prioridad === 'alta' ? h.severidad === 'critico' || h.severidad === 'alto' : h.severidad === prioridad);
  const pasaClase = (h: HallazgoBases) => !clase || h.paraElProveedor.tipo === clase;
  const q = plegar(buscar.trim());
  const pasaBusqueda = (h: HallazgoBases) =>
    !q || plegar(`${h.titulo} ${h.analisis} ${h.enLasBases} ${h.norma} ${h.capitulo} ${h.numeral}`).includes(q);
  // El Capítulo III se revisa con los 60 controles del documento 18
  // (César, 07/12/2026): al elegirlo, se ve el estado de cada control.
  const delRequerimiento = (seccion === CAP_III_REQUERIMIENTO || seccion === CAP_III_CALIFICACION) && !!resultado.controlesDelRequerimiento?.length;
  const controlElegido = delRequerimiento ? control : null;
  // El capítulo de evaluación, factor por factor (documento 32 de César, 28/12/2026).
  const deLosFactores = /EVALUACI[ÓO]N/i.test(seccion) && !!resultado.factoresDeEvaluacion?.length;
  const factorElegido = deLosFactores ? factor : null;
  const delFactor = factorElegido ? resultado.factoresDeEvaluacion!.filter((f) => f.nombre === factorElegido).flatMap((f) => f.hallazgos) : null;
  const deEseControl = (h: HallazgoBases) => (!controlElegido || h.control === controlElegido) && (!delFactor || delFactor.includes(h.id));
  const visibles = todos
    .filter((h) => (seccion === 'todas' || seccionDe(h) === seccion) && pasaPrioridad(h) && pasaClase(h) && pasaBusqueda(h) && deEseControl(h))
    .sort((a, b) => SEVERIDADES.indexOf(a.severidad) - SEVERIDADES.indexOf(b.severidad) || (numero.get(a.id) ?? 0) - (numero.get(b.id) ?? 0));
  const enSeccion = (s: string) => todos.filter((h) => seccionDe(h) === s && pasaPrioridad(h) && pasaClase(h)).length;

  const visiblesSeleccionados = visibles.filter((h) => seleccion.has(h.id)).length;
  const todasVisibles = visibles.length > 0 && visiblesSeleccionados === visibles.length;
  const seleccionar = (ids: string[], v: boolean) =>
    setSeleccion((prev) => {
      const s = new Set(prev);
      for (const i of ids) (v ? s.add(i) : s.delete(i));
      return s;
    });

  async function descargar() {
    setBajando(true);
    try {
      const res = await fetch(`/api/evaluations/${id}/bases/informe?para=${lectura}`);
      if (!res.ok) throw new Error(`Error ${res.status}`);
      const blob = await res.blob();
      const nombre =
        decodeURIComponent((res.headers.get('Content-Disposition') ?? '').match(/filename\*=UTF-8''([^;]+)/)?.[1] ?? '') || 'Evaluación de bases.docx';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nombre;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) {
      toast.error(`No se pudo descargar: ${(e as Error).message}`);
    } finally {
      setBajando(false);
    }
  }

  async function formular() {
    const ids = todos.filter((h) => seleccion.has(h.id)).map((h) => h.id);
    if (ids.length === 0) return;
    setFormulando(true);
    try {
      const res = await fetch(`/api/evaluations/${id}/bases/consultas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hallazgos: ids }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.detail || j.error || `Error ${res.status}`);
      toast.success(`${j.entradas} ${j.entradas === 1 ? 'entrada lista' : 'entradas listas'} en tu pliego de consultas`);
      router.push(`/evaluar/consultas/${j.pliegoId}`);
    } catch (e) {
      toast.error(`No se pudo crear el pliego: ${(e as Error).message}`);
      setFormulando(false);
    }
  }

  async function reevaluar() {
    if (otroEstandar === resultado.estandar.id) return;
    setReevaluando(true);
    try {
      const res = await fetch(`/api/evaluations/${id}/bases/reevaluar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estandarId: otroEstandar }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.detail || j.error || `Error ${res.status}`);
      setResultado(j.resultado as ResultadoBases);
      setSeleccion(new Set());
      setSeccion('todas');
      toast.success('Evaluada otra vez con la bases estándar elegida');
    } catch (e) {
      toast.error(`No se pudo reevaluar: ${(e as Error).message}`);
    } finally {
      setReevaluando(false);
    }
  }

  /** Borra lo añadido por el usuario, o vuelve un hallazgo editado a su original. */
  async function quitar(h: HallazgoBases) {
    setQuitando(h.id);
    try {
      const res = await fetch(`/api/evaluations/${id}/bases/hallazgos/${encodeURIComponent(h.id)}`, { method: 'DELETE' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.message || j.error || `Error ${res.status}`);
      setResultado((r) => aplicarBorrado(r, h.id) ?? r);
      if (h.origen === 'usuario') setSeleccion((s) => new Set([...s].filter((x) => x !== h.id)));
      toast.success(h.origen === 'usuario' ? 'Borrada' : 'Vuelve a la propuesta de A-LexIA');
    } catch (e) {
      toast.error(`No se pudo: ${(e as Error).message}`);
    } finally {
      setQuitando(null);
    }
  }

  const filtro = (activa: boolean, onClick: () => void, etiqueta: string, n: number) => (
    <button
      key={etiqueta}
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-medium transition-colors',
        activa ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900' : 'border-border bg-card hover:border-brand-400',
      )}
    >
      {etiqueta} <span className="tabular-nums opacity-80">{n}</span>
    </button>
  );

  const tarjeta = (h: HallazgoBases) => {
    const s = SEVERIDAD[h.severidad];
    const abierto = abiertos[h.id] ?? false;
    const precedentes = (h.fuentes ?? []).filter((f) => f.tipo !== 'ley' && f.tipo !== 'reglamento');
    const tipo = lectura === 'proveedor' ? (h.paraElProveedor.tipo === 'consulta' ? 'Consulta' : 'Observación') : TEXTO_TIPO[h.tipo];
    return (
      <article key={h.id} className={cn('overflow-hidden rounded-xl border border-border bg-card', seleccion.has(h.id) && 'ring-2 ring-brand-400/60')}>
        <div className="flex items-start gap-3 p-4 sm:p-5">
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-semibold', s.pastilla)}>{s.nombre}</span>
              <span className="text-[12px] text-muted-foreground">
                {tipo} · {seccionDe(h)}
              </span>
              {h.origen === 'usuario' && (
                <span className="rounded-md bg-violet-50 px-1.5 py-0.5 text-[10.5px] font-medium text-violet-800 dark:bg-violet-950/40 dark:text-violet-200">Añadida por ti</span>
              )}
              {h.editado && (
                <span className="rounded-md bg-violet-50 px-1.5 py-0.5 text-[10.5px] font-medium text-violet-800 dark:bg-violet-950/40 dark:text-violet-200">Editada por ti</span>
              )}
              {(h.id.startsWith('tema-') || precedentes.length > 0) && (
                <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[10.5px] font-medium text-brand-800 dark:bg-brand-950/40 dark:text-brand-200">
                  Contrastado con la biblioteca
                </span>
              )}
            </div>
            <h3 className="text-[16px] font-semibold leading-snug">{h.titulo}</h3>
            <p className="mt-1 flex items-start gap-1 text-[12.5px] text-muted-foreground">
              <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
              Ubicación en las bases: {ubicacionEnLasBases(h)} · N.º {numero.get(h.id)}
            </p>
          </div>
          {conSeleccion && (
            <label
              className={cn(
                'flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[12px]',
                seleccion.has(h.id) ? 'border-brand-400 bg-brand-50 text-brand-800 dark:bg-brand-950/40 dark:text-brand-200' : 'border-border text-muted-foreground',
              )}
            >
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-600"
                checked={seleccion.has(h.id)}
                onChange={(e) => seleccionar([h.id], e.target.checked)}
                aria-label={`Seleccionar el hallazgo N.° ${numero.get(h.id)}`}
              />
              Seleccionar
            </label>
          )}
        </div>
        <button
          type="button"
          onClick={() => setAbiertos((a) => ({ ...a, [h.id]: !abierto }))}
          aria-expanded={abierto}
          className="flex w-full items-center gap-1.5 border-t border-border px-4 py-2.5 text-left text-[13px] font-semibold text-brand-700 hover:bg-secondary/40 dark:text-brand-400 sm:px-5"
        >
          <ChevronRight className={cn('h-3.5 w-3.5 transition-transform', abierto && 'rotate-90')} />
          Ver detalle
        </button>
        {abierto && (
          <div className="space-y-4 border-t border-border bg-secondary/20 px-4 py-4 sm:px-5">
            <div className="grid gap-3 lg:grid-cols-2">
              <section>
                <h4 className="mb-1.5 text-[12px] font-semibold">Texto de las bases</h4>
                <blockquote className="whitespace-pre-line rounded-lg border border-border border-l-2 border-l-slate-400 bg-background px-3 py-2.5 text-[13px] leading-relaxed text-foreground/85">
                  {h.enLasBases || 'No figura en las bases.'}
                </blockquote>
              </section>
              <section>
                <h4 className="mb-1.5 text-[12px] font-semibold">Fuente de comparación</h4>
                <div className="rounded-lg border border-border bg-background px-3 py-2.5">
                  <p className="text-[11.5px] text-muted-foreground">{h.enElEstandar ? `Bases estándar · ${resultado.estandar.titulo}` : 'Las mismas bases y la normativa'}</p>
                  <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-foreground/85">{h.enElEstandar || 'Sin texto del estándar para este punto: se revisa su coherencia y su sustento.'}</p>
                </div>
              </section>
            </div>
            <div className="rounded-lg border-l-4 border-amber-500 bg-amber-50/80 px-3 py-2.5 dark:bg-amber-950/20">
              <h4 className="text-[12px] font-semibold text-amber-900 dark:text-amber-200">Por qué importa</h4>
              {/* Por partes y con subtítulo: César, documento 25 (14/12/2026). */}
              <div className="mt-1 space-y-2.5">
                {bloquesDelAnalisis(h.analisis).map((b, i) => (
                  <div key={i} className="text-[13px] leading-relaxed text-foreground/90">
                    {b.subtitulo && <h5 className="font-semibold text-foreground">{b.subtitulo}</h5>}
                    <p className="whitespace-pre-line">{b.texto}</p>
                  </div>
                ))}
              </div>
            </div>
            <dl className="space-y-2.5 rounded-lg bg-background px-3 py-3">
              <div>
                <dt className="text-[12px] font-semibold">
                  {lectura === 'proveedor' ? (h.paraElProveedor.tipo === 'consulta' ? 'Pregunta' : 'Solicitud') : 'Qué corregir antes de publicar'}
                </dt>
                <dd className="mt-0.5 whitespace-pre-line text-[13px] leading-relaxed text-foreground/90">{lectura === 'proveedor' ? h.paraElProveedor.solicitud : h.paraLaEntidad}</dd>
              </div>
              {h.norma && (
                <div>
                  <dt className="flex items-center gap-1 text-[12px] font-semibold">
                    <BookOpen className="h-3 w-3" /> Norma y artículo
                  </dt>
                  <dd className="mt-0.5 text-[13px] leading-relaxed text-foreground/85">{h.norma}</dd>
                </div>
              )}
            </dl>
            {precedentes.length > 0 && (
              <div>
                <p className="mb-1.5 text-[12px] font-semibold">Sustento en la biblioteca</p>
                <ul className="space-y-1.5">
                  {precedentes.map((fu) => (
                    <li key={fu.documentId + fu.numero} className="text-[12.5px] leading-relaxed text-foreground/85">
                      <a
                        href={`/biblioteca/documento/${fu.documentId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-400"
                      >
                        {fu.numero}
                      </a>{' '}
                      <span className="text-muted-foreground">· {NOMBRE_DE_FUENTE[fu.tipo]}</span>
                      <span className="block">{fu.criterio}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {h.avisos.length > 0 && (
              <p className="flex items-start gap-1.5 rounded-md bg-amber-50 px-3 py-2 text-[12px] text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Cita por verificar: {h.avisos.map((a) => a.cita).join('; ')}. No venía en el sustento consultado.
              </p>
            )}
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <Button variant="outline" size="sm" onClick={() => setEditor({ tipo: 'editar', hallazgo: h })}>
                <Pencil className="h-3.5 w-3.5" /> Editar propuesta
              </Button>
              {(h.editado || h.origen === 'usuario') && (
                <Button variant="ghost" size="sm" onClick={() => quitar(h)} disabled={quitando === h.id}>
                  {quitando === h.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : h.origen === 'usuario' ? (
                    <Trash2 className="h-3.5 w-3.5" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  {h.origen === 'usuario' ? 'Borrar' : 'Volver al original'}
                </Button>
              )}
            </div>
          </div>
        )}
      </article>
    );
  };

  const filtros = prioridad || clase || seccion !== 'todas' || q;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/evaluar/bases">
            <ArrowLeft className="h-4 w-4" /> Mis evaluaciones
          </Link>
        </Button>
        <Button variant="outline" size="sm" onClick={descargar} disabled={bajando}>
          {bajando ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
          {lectura === 'proveedor' ? 'Informe en Word' : 'Matriz de revisión en Word'}
        </Button>
      </div>

      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-700 dark:text-brand-400">Evaluación de bases</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{titulo}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {documento}
          {completada && (
            <>
              {' '}
              · Completada <RelativeTime date={completada} />
            </>
          )}
        </p>
      </header>

      <ArchivosOriginales de="evaluacion" id={id} />

      {/* La referencia, que se puede corregir. */}
      <div className="rounded-xl border border-brand-200 bg-brand-50/60 px-5 py-4 dark:border-brand-900 dark:bg-brand-950/20">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-800 dark:text-brand-300">Bases estándar de referencia</p>
            <p className="mt-0.5 text-[16px] font-semibold">{resultado.estandar.titulo}</p>
            <p className="text-[12.5px] text-muted-foreground">Detectada de las bases. Si no es la que corresponde, elige otra y se vuelve a cotejar todo.</p>
          </div>
          <Button variant="outline" className="bg-card" onClick={() => setCambiarReferencia((v) => !v)} aria-expanded={cambiarReferencia}>
            Revisar referencia
          </Button>
        </div>
        {cambiarReferencia && (
          <div className="mt-3 flex gap-2 border-t border-brand-200 pt-3 dark:border-brand-900">
            <label className="sr-only" htmlFor="otro-estandar">
              Bases estándar
            </label>
            <select
              id="otro-estandar"
              value={otroEstandar}
              onChange={(e) => setOtroEstandar(e.target.value)}
              className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-[13px]"
            >
              {estandares.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.titulo}
                </option>
              ))}
            </select>
            <Button onClick={reevaluar} disabled={reevaluando || otroEstandar === resultado.estandar.id}>
              {reevaluando ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Cotejar otra vez
            </Button>
          </div>
        )}
        {/* El proyecto de bases estándar 2027 (`proyecto-2027.ts`, César 10/12/2026). */}
        {resultado.proyecto2027?.aviso && (
          <p className="mt-3 border-t border-brand-200 pt-3 text-[12.5px] text-amber-900 dark:border-brand-900 dark:text-amber-200">{resultado.proyecto2027.aviso}</p>
        )}
        {resultado.proyecto2027?.novedades && resultado.proyecto2027.novedades.nuevos.length > 0 && (
          <details className="mt-3 border-t border-brand-200 pt-3 text-[12.5px] dark:border-brand-900">
            <summary className="cursor-pointer font-medium text-brand-800 dark:text-brand-200">
              Qué cambia el proyecto de bases estándar 2027 en este formato ({resultado.proyecto2027.novedades.nuevos.length} textos nuevos,{' '}
              {resultado.proyecto2027.novedades.cambiados} retocados)
            </summary>
            <p className="mt-2 text-muted-foreground">
              Solo como información: el proyecto (serie 8666162) aún no está aprobado y estas bases se cotejan con la serie vigente. Nada de esto se cuenta
              como observación.
            </p>
            <ul className="mt-2 space-y-1.5">
              {resultado.proyecto2027.novedades.nuevos.map((n, i) => (
                <li key={i} className="border-l-2 border-brand-200 pl-3 dark:border-brand-900">
                  {n.apartado && <span className="font-medium">{n.apartado}: </span>}
                  {n.texto}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {/* Para quién: la entidad que corrige o el proveedor que consulta. */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Revisar como">
          {(['entidad', 'proveedor'] as Lectura[]).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={lectura === l}
              onClick={() => setLectura(l)}
              className={cn(
                'rounded-lg border px-3.5 py-2 text-[13.5px] font-semibold transition-colors',
                lectura === l ? 'border-brand-600 bg-brand-600 text-white' : 'border-brand-300 bg-card text-brand-800 hover:border-brand-500 dark:text-brand-200',
              )}
            >
              {l === 'entidad' ? 'Revisar para la entidad' : 'Formular consultas u observaciones'}
            </button>
          ))}
        </div>
        <p className="text-[12.5px] text-muted-foreground">
          Entidad: qué corregir antes de publicar, en una matriz de revisión. Proveedor: qué consultar u observar, para llevarlo a tu pliego. La descarga no
          modifica las bases originales.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por prioridad y tipo">
        {filtro(prioridad === 'alta', () => setPrioridad((p) => (p === 'alta' ? null : 'alta')), 'Prioridad alta y crítica', stats.critico + stats.alto)}
        {SEVERIDADES.map((sv) => filtro(prioridad === sv, () => setPrioridad((p) => (p === sv ? null : sv)), SEVERIDAD[sv].nombre, stats[sv]))}
        {filtro(clase === 'consulta', () => setClase((c) => (c === 'consulta' ? null : 'consulta')), 'Consultas', consultas)}
        {filtro(clase === 'observacion', () => setClase((c) => (c === 'observacion' ? null : 'observacion')), 'Observaciones', observaciones)}
      </div>
      <p className="rounded-lg border-l-4 border-brand-500 bg-brand-50/50 px-4 py-2.5 text-[13px] dark:bg-brand-950/20">
        <span className="font-semibold">¿En qué orden revisar?</span> Empieza por los críticos y sigue con los altos. La prioridad orienta la revisión y no
        determina una infracción.
      </p>

      <p className="text-[13.5px] leading-relaxed text-foreground/85">{resultado.resumen}</p>

      {/* ¿Qué parte quieres revisar? En la cabecera, a pedido de César. */}
      <section aria-labelledby="partes-bases" className="rounded-xl border border-border bg-card p-4">
        <h2 id="partes-bases" className="mb-3 text-[14px] font-semibold">
          ¿Qué parte quieres revisar?
        </h2>
        <nav aria-label="Secciones de las bases" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[
            { id: 'todas', nombre: 'Todos los hallazgos', ayuda: 'Todas las secciones', n: todos.filter((h) => pasaPrioridad(h) && pasaClase(h)).length },
            ...secciones.map((s) => ({ id: s, nombre: s, ayuda: ayudaDe(s), n: enSeccion(s) })),
          ].map((s) => {
            const activo = seccion === s.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={activo}
                onClick={() => {
                  setSeccion(s.id);
                  setControl(null);
                  setFactor(null);
                }}
                className={cn(
                  'flex min-h-[60px] items-start gap-2.5 rounded-lg border p-3 text-left transition-all hover:border-brand-400',
                  activo ? 'border-brand-500 bg-brand-50 shadow-[inset_0_0_0_1px] shadow-brand-500 dark:bg-brand-950/30' : 'border-border bg-background',
                )}
              >
                <span className={cn('inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md', activo ? 'bg-brand-600 text-white' : 'bg-secondary text-muted-foreground')}>
                  {s.id === 'todas' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Layers className="h-3.5 w-3.5" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-semibold leading-tight">
                    {s.nombre} · {s.n}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{s.ayuda}</span>
                </span>
              </button>
            );
          })}
        </nav>
      </section>

      {delRequerimiento && (
        <div className="space-y-2">
          <p className="text-[12.5px] text-muted-foreground">
            {seccion === CAP_III_CALIFICACION ? 'Los requisitos de calificación se revisaron con los controles del capítulo 6 del índice maestro' : 'El requerimiento se revisó con los controles del índice maestro'}: aquí ves qué cumple, qué está observado u omitido y qué no se pudo verificar.
          </p>
          <PanelDeControles
            controles={seccion === CAP_III_CALIFICACION ? resultado.controlesDelRequerimiento!.filter((c) => c.id.startsWith('6.')) : resultado.controlesDelRequerimiento!.filter((c) => !c.id.startsWith('6.'))}
            capitulo={null}
            observacionesDe={(id) => todos.filter((h) => h.control === id).length}
            control={controlElegido}
            onVerControl={setControl}
          />
        </div>
      )}

      {deLosFactores && (
        <div className="space-y-2">
          <p className="text-[12.5px] text-muted-foreground">Cada factor de las bases se comparó con los que permite su formato: puntaje, quién lo evalúa, tramos y desarrollo.</p>
          <TablaDeFactores filas={resultado.factoresDeEvaluacion!} elegido={factorElegido} onElegir={setFactor} />
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por título, página o numeral" className="h-10 pl-9" aria-label="Buscar en los hallazgos" />
        </div>
        <Button variant="outline" onClick={() => setEditor({ tipo: 'anadir', seccion: seccion === 'todas' ? 'Sección General' : seccion })}>
          <Plus className="h-4 w-4" /> Añadir consulta
        </Button>
        {conSeleccion && (
          <Button variant="outline" onClick={() => seleccionar(visibles.map((h) => h.id), !todasVisibles)} disabled={visibles.length === 0}>
            {todasVisibles ? 'Quitar selección visible' : 'Seleccionar resultados visibles'} ({visibles.length})
          </Button>
        )}
      </div>

      <p className="text-[12.5px] text-muted-foreground" aria-live="polite">
        {visibles.length} {visibles.length === 1 ? 'hallazgo visible' : 'hallazgos visibles'}
        {filtros && (
          <button
            type="button"
            className="ml-2 font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-400"
            onClick={() => {
              setPrioridad(null);
              setClase(null);
              setSeccion('todas');
              setControl(null);
              setFactor(null);
              setBuscar('');
            }}
          >
            Quitar filtros
          </button>
        )}
      </p>

      <section className="space-y-3">
        {visibles.map(tarjeta)}
        {visibles.length === 0 && (
          <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <p className="text-[13px] leading-relaxed text-foreground/85">
              {seccion === 'Sección General' && !prioridad && !clase && !q
                ? `Los ${resultado.seccionGeneral.textos} textos de la Sección General coinciden con la bases estándar. Esta sección no puede modificarse en ningún extremo, bajo sanción de nulidad.`
                : todos.length === 0
                  ? 'No se encontraron hallazgos en los capítulos revisados.'
                  : 'No hay hallazgos para estos filtros. Prueba otra sección; la selección se conserva.'}
            </p>
          </div>
        )}
      </section>

      {resultado.capitulosRevisados.length > 0 && (
        <p className="text-[12px] text-muted-foreground">Capítulos revisados: {resultado.capitulosRevisados.join(' · ')}.</p>
      )}
      <p className="text-[12px] text-muted-foreground">A-LexIA puede equivocarse. Revisa cada hallazgo contra las bases antes de formularlo o de corregirlas.</p>

      {conSeleccion && (
        <div className="sticky bottom-3 z-20 rounded-2xl border border-border bg-card/95 shadow-ficha-alta backdrop-blur-sm">
          <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div aria-live="polite">
              <p className="text-sm font-semibold">
                {seleccion.size} {seleccion.size === 1 ? 'seleccionado' : 'seleccionados'}
              </p>
              <p className="text-[12.5px] text-muted-foreground">La selección se conserva al cambiar de sección. Se lleva al pliego con su escrito en borrador.</p>
            </div>
            <Button onClick={formular} disabled={seleccion.size === 0 || formulando}>
              {formulando ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessagesSquare className="h-4 w-4" />}
              Llevar a Consultas y observaciones
            </Button>
          </div>
        </div>
      )}

      <EditorDeBases
        evaluacionId={id}
        modo={editor}
        secciones={secciones}
        onCerrar={() => setEditor(null)}
        onGuardado={(c) =>
          setResultado((r) => (c.tipo === 'editar' ? (aplicarEdicion(r, c.id, c.campos) ?? r) : aplicarPropiaNueva(r, c.hallazgo)))
        }
      />
    </div>
  );
}
