'use client';

/**
 * El expediente de una evaluación de ofertas, en las ocho pestañas del
 * prototipo de César (alexia-evaluacion-ofertas, 12/12/2026): resumen,
 * admisión, calificación, evaluación técnica, económica, consolidado,
 * actuaciones y buena pro.
 *
 * Las pestañas van en la cabecera y no en una columna, como pidió en la
 * reunión del 27/11/2026. Cada una muestra cuántos pendientes tiene, y la
 * pestaña queda en la dirección para volver a ella al recargar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowLeft, BarChart3, Coins, FileCheck2, FolderOpen, LayoutGrid, ListChecks, SlidersHorizontal, Trophy, UserCheck, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Actuacion } from '@/lib/evaluacion/actuaciones';
import type { PasoDelEjemplo } from '@/lib/evaluacion/ejemplo-interactivo';
import { pendientesDelExpediente, type Pestana } from '@/lib/evaluacion/expediente';
import { cn } from '@/lib/utils';
import { EliminarEvaluacion } from '../eliminar-evaluacion';
import { Actuaciones } from './actuaciones';
import { BotonDelActa, BuenaPro } from './buena-pro';
import { Consolidado } from './consolidado';
import { borradorDe, datosDe, FormularioDelOrgano, FormularioDelProcedimiento } from './datos-del-expediente';
import { EvaluacionEconomica } from './economica';
import { CalificacionPorRequisito } from './calificacion';
import { EtapaDelExpediente } from './etapa';
import { ContextoDelExpediente } from './piezas';
import { Precalificados } from './precalificados';
import { Resumen } from './resumen';
import type { ResultadoEtapas } from './tipos';

const PESTANAS: Array<{ id: Pestana; nombre: string; bajada: string; icono: LucideIcon }> = [
  { id: 'resumen', nombre: 'Resumen', bajada: 'Estado del expediente', icono: LayoutGrid },
  { id: 'admision', nombre: 'Admisión', bajada: 'Revisión documental', icono: FileCheck2 },
  { id: 'calificacion', nombre: 'Calificación', bajada: 'Requisitos del postor', icono: UserCheck },
  { id: 'tecnica', nombre: 'Evaluación técnica', bajada: 'Factores y puntaje', icono: SlidersHorizontal },
  { id: 'economica', nombre: 'Evaluación económica', bajada: 'Oferta y puntaje', icono: Coins },
  { id: 'consolidado', nombre: 'Consolidado', bajada: 'Comparación de ofertas', icono: BarChart3 },
  { id: 'actuaciones', nombre: 'Actuaciones', bajada: 'Pendientes y cartas', icono: FolderOpen },
  { id: 'buena-pro', nombre: 'Buena pro', bajada: 'Cierre y acta', icono: Trophy },
];
/** En la subetapa inicial de precalificación no hay puntajes ni buena pro: el cierre es la lista. */
const PESTANAS_DE_PRECALIFICACION = PESTANAS.filter((p) => !['tecnica', 'economica', 'consolidado'].includes(p.id)).map((p) =>
  p.id === 'buena-pro' ? { ...p, nombre: 'Precalificados', bajada: 'Lista y acta', icono: ListChecks } : p,
);
const esPestana = (t?: string | null): t is Pestana => PESTANAS.some((p) => p.id === t);

export function Expediente({
  id,
  titulo,
  resultado: guardado,
  pestana: deLaDireccion,
  ejemplo = false,
}: {
  id: string;
  titulo: string;
  resultado: ResultadoEtapas;
  pestana?: string;
  /** Datos ficticios: se recorre igual, pero nada se guarda ni se descarga. */
  ejemplo?: boolean;
}) {
  const router = useRouter();
  // El ejemplo se recorre entero, como el prototipo de César: cada registro
  // se suma a la lista y el servidor devuelve cómo queda. No se guarda.
  const [pasos, setPasos] = useState<PasoDelEjemplo[]>([]);
  const [simulado, setSimulado] = useState<ResultadoEtapas | null>(null);
  const resultado = simulado ?? guardado;
  const precalificacion = !!resultado.finales?.precalificacion;
  const pestanas = precalificacion ? PESTANAS_DE_PRECALIFICACION : PESTANAS;
  const [pestana, setPestana] = useState<Pestana>(esPestana(deLaDireccion) && pestanas.some((p) => p.id === deLaDireccion) ? deLaDireccion : 'resumen');
  const [postor, setPostor] = useState(() => resultado.postores[0]?.postor ?? '');
  const [enviando, setEnviando] = useState(false);
  const [editando, setEditando] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const pendientes = useMemo(() => pendientesDelExpediente(resultado), [resultado]);
  const deciden = pendientes.filter((p) => p.clase === 'decide');

  const ir = useCallback((p: Pestana, conPostor?: string) => {
    setPestana(p);
    if (conPostor) setPostor(conPostor);
    const url = new URL(window.location.href);
    if (p === 'resumen') url.searchParams.delete('t');
    else url.searchParams.set('t', p);
    window.history.replaceState(window.history.state, '', url);
    // Desde un enlace de más abajo, la pestaña nueva se ve desde su inicio.
    const arriba = nav.current?.getBoundingClientRect().top ?? 0;
    if (arriba < 0) window.scrollTo({ top: window.scrollY + arriba - 72 });
  }, []);

  const simular = useCallback(
    async (a: PasoDelEjemplo, aviso: string) => {
      setEnviando(true);
      try {
        const lista = [...pasos, a];
        const r = await fetch('/api/evaluations/ejemplo/actuaciones', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pasos: lista }) });
        const j = (await r.json().catch(() => ({}))) as { resultado?: ResultadoEtapas; detail?: string; error?: string };
        if (!r.ok || !j.resultado) throw new Error(j.detail ?? j.error ?? `HTTP ${r.status}`);
        setPasos(lista);
        setSimulado(j.resultado);
        toast.success(`${aviso}. Es un ejemplo: no se guarda.`);
        return true;
      } catch (e) {
        toast.error(`No se pudo registrar: ${(e as Error).message}`);
        return false;
      } finally {
        setEnviando(false);
      }
    },
    [pasos],
  );
  const reevaluar = useCallback(() => simular({ accion: 'reevaluar' }, 'En el ejemplo, lo presentado se da por subsanado'), [simular]);

  const registrar = useCallback(
    async (a: Actuacion, aviso: string) => {
      if (ejemplo) return simular(a, aviso);
      setEnviando(true);
      try {
        const r = await fetch(`/api/evaluations/${id}/actuaciones`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) });
        const j = (await r.json().catch(() => ({}))) as { detail?: string; error?: string };
        if (!r.ok) throw new Error(j.detail ?? (j.error === 'datos_invalidos' ? 'Revisa los datos escritos.' : j.error) ?? `HTTP ${r.status}`);
        toast.success(aviso);
        router.refresh();
        return true;
      } catch (e) {
        toast.error(`No se pudo registrar: ${(e as Error).message}`);
        return false;
      } finally {
        setEnviando(false);
      }
    },
    [ejemplo, id, router, simular],
  );
  const contexto = useMemo(() => ({ id, ejemplo, registrar, reevaluar, enviando, ir }), [id, ejemplo, registrar, reevaluar, enviando, ir]);

  const proc = resultado.bases.procedimiento;
  const errorRonda = resultado.errorRonda?.motivo;

  return (
    <ContextoDelExpediente.Provider value={contexto}>
      <div className="sticky top-14 z-20 border-b border-border bg-card/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center gap-3 px-4 py-2.5 sm:px-6">
          <Button asChild variant="outline" size="sm">
            <Link href="/evaluador">
              <ArrowLeft className="h-4 w-4" /> Mis evaluaciones
            </Link>
          </Button>
          <p className="hidden min-w-0 flex-1 truncate text-sm text-muted-foreground md:block">{titulo}</p>
          <div className="ml-auto flex items-center gap-1.5">
            <BotonDelActa preliminar={deciden.length > 0} size="sm" />
            {!ejemplo && <EliminarEvaluacion id={id} titulo={titulo} alEliminar="/evaluador" recuperable />}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1280px] space-y-6 px-4 pb-12 pt-7 sm:px-6">
        <header>
          {/* De borde a borde: con «text-balance» el título largo se partía en
              líneas parejas y quedaba a la mitad (César, doc 27, 21/12/2026). */}
          <h1 className="text-pretty text-xl font-semibold leading-snug tracking-tight sm:text-2xl">{proc.denominacion ?? titulo}</h1>
          <p className="mt-2 text-pretty text-[14px] leading-relaxed text-muted-foreground">
            {[proc.entidad, resultado.expediente?.nomenclatura ?? proc.numero, `${resultado.postores.length} ${resultado.postores.length === 1 ? 'oferta' : 'ofertas'}`].filter(Boolean).join(' · ')}
          </p>
          {ejemplo && <p className="mt-3 inline-block rounded-full bg-amber-100 px-3 py-1 text-[13px] font-medium text-amber-950 dark:bg-amber-950/50 dark:text-amber-200">Ejemplo con datos ficticios. Recórrelo sin cuidado: nada se guarda.</p>}
        </header>

        {errorRonda && (
          <p role="alert" className="flex items-start gap-3 rounded-xl bg-red-50 px-4 py-3.5 text-[14px] leading-relaxed text-red-950 dark:bg-red-950/30 dark:text-red-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              <span className="font-semibold">La última segunda evaluación no terminó.</span> {errorRonda} Los resultados anteriores se conservan.
            </span>
          </p>
        )}

        <nav ref={nav} aria-label="Partes del expediente" className={cn('grid grid-cols-2 gap-2', precalificacion ? 'lg:grid-cols-5' : 'lg:grid-cols-4')}>
          {pestanas.map(({ id: p, nombre, bajada, icono: Icono }) => {
            const n = deciden.filter((x) => x.pestana === p).length;
            const activa = p === pestana;
            return (
              <button
                key={p}
                type="button"
                aria-current={activa ? 'page' : undefined}
                onClick={() => ir(p)}
                className={cn(
                  'flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  activa ? 'border-noche-800 bg-noche-800 text-white dark:border-evaluar-500 dark:bg-evaluar-900' : 'border-border bg-card hover:border-evaluar-400',
                )}
              >
                <Icono className={cn('h-[18px] w-[18px] shrink-0', activa ? 'text-white' : 'text-evaluar-600 dark:text-evaluar-400')} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold leading-tight">{nombre}</span>
                  <span className={cn('mt-0.5 hidden text-[12.5px] leading-tight sm:block', activa ? 'text-white/70' : 'text-muted-foreground')}>{bajada}</span>
                </span>
                {n > 0 && (
                  <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 px-1.5 text-xs font-bold tabular-nums text-amber-950">
                    {n}
                    <span className="sr-only"> por atender</span>
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {pestana === 'resumen' && <Resumen resultado={resultado} pendientes={pendientes} editar={() => setEditando(true)} />}
        {pestana === 'admision' && <EtapaDelExpediente resultado={resultado} etapa="admision" postor={postor} alElegir={setPostor} />}
        {pestana === 'calificacion' && <CalificacionPorRequisito resultado={resultado} postor={postor} alElegir={setPostor} />}
        {pestana === 'tecnica' && <EtapaDelExpediente resultado={resultado} etapa="evaluacion" postor={postor} alElegir={setPostor} />}
        {pestana === 'economica' && <EvaluacionEconomica resultado={resultado} editar={() => setEditando(true)} />}
        {pestana === 'consolidado' && <Consolidado resultado={resultado} />}
        {pestana === 'actuaciones' && <Actuaciones resultado={resultado} />}
        {pestana === 'buena-pro' && (precalificacion ? <Precalificados resultado={resultado} pendientes={pendientes} /> : <BuenaPro resultado={resultado} pendientes={pendientes} />)}
      </div>

      <EditarDatos abierto={editando} cerrar={() => setEditando(false)} resultado={resultado} registrar={registrar} enviando={enviando} />
    </ContextoDelExpediente.Provider>
  );
}

function EditarDatos({ abierto, cerrar, resultado, registrar, enviando }: { abierto: boolean; cerrar: () => void; resultado: ResultadoEtapas; registrar: (a: Actuacion, aviso: string) => Promise<boolean>; enviando: boolean }) {
  const [borrador, setBorrador] = useState(() => borradorDe(resultado.expediente));
  // Al abrir se parte de lo guardado, no de un intento anterior sin guardar.
  useEffect(() => {
    if (abierto) setBorrador(borradorDe(resultado.expediente));
  }, [abierto, resultado.expediente]);
  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && cerrar()}>
      <DialogContent className="max-h-[90dvh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Datos del expediente</DialogTitle>
          <DialogDescription>Si cambias la cuantía, se recalculan los rangos, los puntajes y la prelación.</DialogDescription>
        </DialogHeader>
        <div className="space-y-7 py-2">
          <FormularioDelProcedimiento valor={borrador} alCambiar={setBorrador} />
          <hr className="border-border" />
          <FormularioDelOrgano valor={borrador} alCambiar={setBorrador} />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={cerrar} disabled={enviando}>
            Cancelar
          </Button>
          <Button
            loading={enviando}
            onClick={async () => {
              if (await registrar({ accion: 'datos', datos: datosDe(borrador) }, 'Datos guardados')) cerrar();
            }}
          >
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
