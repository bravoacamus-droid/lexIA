'use client';

/**
 * «Mis evaluaciones», «Mis expedientes», «Mis requerimientos»: la lista de un
 * módulo, la misma en todos (César, reunión del 28/12/2026). Cada trabajo va
 * en su propia tarjeta —«que no estén unidas»—, con el mismo buscador, los
 * mismos filtros, la papelera y las páginas 1, 2, 3 abajo a la derecha.
 *
 * Había cinco listas distintas: una tabla, dos bloques unidos con rayas, una
 * con franja de color y una de filas. **Un módulo nuevo usa esta y solo dice
 * qué lleva cada ficha.**
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, AlertCircle, ArrowRight, Check, Loader2, Search, Trash2, type LucideIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { fechaDePapelera, quedaEnPapelera } from '@/lib/evaluacion/plazo-papelera';
import { POR_PAGINA, plegar, tramo } from '@/lib/listas/paginas';
import { Paginacion } from './paginacion';
import { tintes, type Familia } from './piezas';

export type TonoDeEstado = 'verde' | 'azul' | 'violeta' | 'ambar' | 'rojo' | 'gris';

const TONO: Record<TonoDeEstado, string> = {
  verde: 'bg-generar-50 text-generar-700 dark:bg-generar-900/40 dark:text-generar-400',
  azul: 'bg-consultar-50 text-consultar-700 dark:bg-consultar-900/40 dark:text-consultar-400',
  violeta: 'bg-evaluar-50 text-evaluar-700 dark:bg-evaluar-900/40 dark:text-evaluar-400',
  ambar: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  rojo: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300',
  gris: 'bg-secondary text-muted-foreground',
};

export interface EstadoDeFicha {
  texto: string;
  tono: TonoDeEstado;
  icono?: 'listo' | 'corriendo' | 'fallo';
}

export interface FichaDeTrabajo {
  id: string;
  titulo: string;
  href: string;
  icono: LucideIcon;
  /** El color del icono, si no es el de la familia. */
  tinta?: string;
  /** Una línea sobre el título: «Formulación», «Licitación pública de bienes». */
  sobre?: string;
  /** Delante de `sobre`: la luz de procedencia de un expediente. */
  senal?: React.ReactNode;
  detalles: Array<string | null | undefined | false>;
  estado?: EstadoDeFicha;
  /** Texto de la fecha, ya escrito: «Evaluada el 12 dic». */
  cuando: string;
  /** Lo que dice el botón: «Abrir revisión», «Continuar». */
  abrir: string;
  /** En rojo, cuando algo está por perderse: los archivos originales. */
  aviso?: string | null;
  eliminadaEn?: string | null;
  /** Lo que se busca además del título y los detalles. */
  buscar?: string;
}

/** El estado de una evaluación, dicho igual en todas las listas. */
export function estadoDeEvaluacion(status: 'pending' | 'processing' | 'done' | 'failed', listo: EstadoDeFicha): EstadoDeFicha {
  if (status === 'done') return listo;
  if (status === 'failed') return { texto: 'No se completó', tono: 'rojo', icono: 'fallo' };
  return { texto: 'Evaluando', tono: 'ambar', icono: 'corriendo' };
}

/** «12 dic 2026», en hora de Lima. */
export const fechaDeFicha = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Lima' });

const PAPELERA = 'papelera';

export function ListaDeTrabajo<T extends FichaDeTrabajo>({
  titulo,
  bajada,
  que,
  femenino = false,
  familia,
  fichas,
  papelera,
  filtros = [],
  ordenes = [],
  buscarPor,
  vacio,
  accionesDe,
  accionesDePapelera,
  id,
}: {
  titulo: string;
  bajada: string;
  /** Singular y plural: «evaluación», «evaluaciones». */
  que: [string, string];
  femenino?: boolean;
  familia: Familia;
  fichas: T[];
  /** Sin esto, la lista no tiene papelera. */
  papelera?: T[];
  filtros?: Array<{ id: string; etiqueta: string; pasa: (f: T) => boolean }>;
  /** El primero es el que viene puesto; sin ninguno, el orden en que llegan. */
  ordenes?: Array<{ id: string; etiqueta: string; comparar: (a: T, b: T) => number }>;
  buscarPor: string;
  vacio: { titulo: string; texto: string; accion?: React.ReactNode };
  /** Los botones de cada ficha: eliminar, el menú. */
  accionesDe?: (f: T) => React.ReactNode;
  accionesDePapelera?: (f: T) => React.ReactNode;
  id: string;
}) {
  const [filtro, setFiltro] = useState('todos');
  const [buscar, setBuscar] = useState('');
  const [orden, setOrden] = useState(ordenes[0]?.id ?? '');
  const [pagina, setPagina] = useState(1);
  const enPapelera = filtro === PAPELERA;
  const t = tintes(familia);

  const visibles = useMemo(() => {
    const q = plegar(buscar.trim());
    const pasa = filtros.find((f) => f.id === filtro)?.pasa;
    const base = enPapelera ? papelera ?? [] : pasa ? fichas.filter(pasa) : fichas;
    const halladas = q ? base.filter((f) => plegar([f.titulo, f.sobre, ...f.detalles, f.estado?.texto, f.buscar].filter(Boolean).join(' ')).includes(q)) : base;
    const comparar = ordenes.find((o) => o.id === orden)?.comparar;
    return comparar ? [...halladas].sort(comparar) : halladas;
  }, [fichas, papelera, filtros, filtro, enPapelera, buscar, ordenes, orden]);

  // `tramo` retrocede solo si al borrar se vació la última página.
  const corte = tramo(visibles.length, pagina);
  const enPantalla = visibles.slice((corte.pagina - 1) * POR_PAGINA, corte.pagina * POR_PAGINA);
  const ir = (f: () => void) => {
    f();
    setPagina(1);
  };
  const cambiarDePagina = (p: number) => {
    setPagina(p);
    document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  const pestana = (clave: string, etiqueta: string, n: number, Icono?: LucideIcon) => (
    <button
      key={clave}
      type="button"
      aria-pressed={filtro === clave}
      onClick={() => ir(() => setFiltro(clave))}
      className={cn(
        'inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-[13.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        filtro === clave ? cn('border-transparent', t.fondoSuave, t.texto) : 'border-border bg-card text-muted-foreground hover:text-foreground',
      )}
    >
      {Icono && <Icono className="h-4 w-4" aria-hidden />}
      {etiqueta}
      <span className="text-[12px] tabular-nums opacity-80">{n}</span>
    </button>
  );
  const conPestanas = filtros.length > 0 || papelera !== undefined;
  const nada = fichas.length === 0 && !papelera?.length;

  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="scroll-mt-20 space-y-4 pt-2">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 id={`${id}-titulo`} className="text-[1.35rem] font-bold tracking-tight">
            {enPapelera ? 'Papelera' : titulo}
          </h2>
          <p className="mt-0.5 text-[14px] text-muted-foreground">{enPapelera ? 'Se borra sola a los 30 días. Puedes restaurar lo que necesites antes.' : bajada}</p>
        </div>
        {!nada && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input type="search" value={buscar} onChange={(e) => ir(() => setBuscar(e.target.value))} placeholder={buscarPor} aria-label={buscarPor} className="h-10 w-full rounded-xl bg-card pl-9 sm:w-72" />
            </div>
            {ordenes.length > 1 && (
              <select value={orden} onChange={(e) => ir(() => setOrden(e.target.value))} aria-label="Ordenar" className="h-10 rounded-xl border border-input bg-card px-3 text-[13.5px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {ordenes.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.etiqueta}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {conPestanas && !nada && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1" role="group" aria-label="Filtrar">
          {pestana('todos', femenino ? 'Todas' : 'Todos', fichas.length)}
          {filtros.map((f) => pestana(f.id, f.etiqueta, fichas.filter(f.pasa).length))}
          {papelera && pestana(PAPELERA, 'Papelera', papelera.length, Trash2)}
        </div>
      )}

      {enPantalla.length > 0 ? (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {enPantalla.map((f) => (
              <Ficha key={f.id} f={f} familia={familia} enPapelera={enPapelera} femenino={femenino} acciones={enPapelera ? accionesDePapelera?.(f) : accionesDe?.(f)} />
            ))}
          </ul>
          <div className="pt-2">
            <Paginacion pagina={corte.pagina} total={visibles.length} porPagina={POR_PAGINA} alCambiar={cambiarDePagina} que={visibles.length === 1 ? que[0] : que[1]} familia={familia} />
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
          <h3 className="text-[16px] font-semibold">
            {buscar.trim() ? `Nada coincide con «${buscar.trim()}»` : enPapelera ? 'La papelera está vacía' : nada ? vacio.titulo : `No hay ${que[1]} en este filtro`}
          </h3>
          <p className="mx-auto mt-1.5 max-w-[52ch] text-pretty text-[14px] leading-relaxed text-muted-foreground">
            {buscar.trim() ? 'Prueba con otra palabra.' : enPapelera ? 'Lo que elimines se podrá recuperar desde aquí durante 30 días.' : nada ? vacio.texto : 'Cambia de filtro para ver las demás.'}
          </p>
          {nada && vacio.accion && <div className="mt-5 flex justify-center">{vacio.accion}</div>}
        </div>
      )}
    </section>
  );
}

const ICONO_DE_ESTADO = { listo: Check, corriendo: Loader2, fallo: AlertCircle } as const;

function Ficha({ f, familia, enPapelera, femenino, acciones }: { f: FichaDeTrabajo; familia: Familia; enPapelera: boolean; femenino: boolean; acciones?: React.ReactNode }) {
  const t = tintes(familia);
  const IconoEstado = f.estado?.icono ? ICONO_DE_ESTADO[f.estado.icono] : null;
  const detalles = f.detalles.filter(Boolean) as string[];
  return (
    <li
      className={cn(
        'group relative flex flex-col rounded-2xl border border-border bg-card p-5 shadow-ficha transition-[transform,box-shadow,border-color] duration-200',
        !enPapelera && 'hover:border-brand-200 hover:shadow-ficha-alta motion-safe:hover:-translate-y-0.5 dark:hover:border-brand-800',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={cn('inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', f.tinta ?? cn(t.fondoSuave, t.texto))}>
          <f.icono className="h-5 w-5" strokeWidth={1.9} aria-hidden />
        </span>
        {f.estado && (
          <span className={cn('inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold', TONO[f.estado.tono])}>
            {IconoEstado && <IconoEstado className={cn('h-3.5 w-3.5 shrink-0', f.estado.icono === 'corriendo' && 'motion-safe:animate-spin')} aria-hidden />}
            <span className="truncate">{f.estado.texto}</span>
          </span>
        )}
      </div>

      {f.sobre && (
        <p className="mt-3.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
          {f.senal}
          <span className="truncate">{f.sobre}</span>
        </p>
      )}
      <h3 className={cn('text-pretty text-[15.5px] font-semibold leading-snug', f.sobre ? 'mt-0.5' : 'mt-3.5')} title={f.titulo}>
        {enPapelera ? (
          <span className="line-clamp-3">{f.titulo}</span>
        ) : (
          // El enlace cubre la tarjeta; los botones van por encima. El recorte
          // va dentro: puesto en el enlace, cortaría también la zona pulsable.
          <Link href={f.href} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
            <span className="line-clamp-3">{f.titulo}</span>
          </Link>
        )}
      </h3>
      {detalles.length > 0 && <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">{detalles.join(' · ')}</p>}

      {!enPapelera && f.aviso && (
        <p className="mt-2.5 flex items-center gap-1.5 text-[12.5px] font-medium text-red-700 dark:text-red-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden /> {f.aviso}
        </p>
      )}

      <div className="mt-auto pt-4">
        <div className="flex min-h-8 items-center justify-between gap-2 border-t border-border pt-3">
          <p className="min-w-0 text-[12.5px] leading-snug text-muted-foreground">
            {enPapelera && f.eliminadaEn ? (
              <>
                {fechaDePapelera(f.eliminadaEn, femenino)}
                <span className="block font-medium text-amber-800 dark:text-amber-300">{quedaEnPapelera(f.eliminadaEn)}</span>
              </>
            ) : (
              f.cuando
            )}
          </p>
          <div className="flex shrink-0 items-center gap-1">
            <div className="relative z-[1] flex items-center gap-1">{acciones}</div>
            {!enPapelera && (
              <span aria-hidden className={cn('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold', t.fondoSuave, t.texto)}>
                {f.abrir}
                <ArrowRight className="h-3.5 w-3.5 transition-transform motion-safe:group-hover:translate-x-0.5" />
              </span>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
