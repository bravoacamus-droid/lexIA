'use client';

/**
 * La portada del módulo, como el prototipo de César (21/12/2026): dos
 * tarjetas para elegir de qué lado se trabaja y, debajo, «Mis expedientes».
 *
 * Las formulaciones y las absoluciones comparten lista, pero cada una lleva
 * su color, su etiqueta y su pestaña: César pidió que «se pueda distinguir
 * entre uno u otro con mucha facilidad» (doc 30, pregunta 9).
 */
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, FileText, Link2, Loader2, MessagesSquare, PenLine, Plus, Search, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AccionesDePapelera, type PapeleraDe } from '@/components/app/evaluator/acciones-de-papelera';
import { MoverAPapelera } from '@/components/app/papelera/mover-a-papelera';
import { fechaDePapelera, quedaEnPapelera } from '@/lib/evaluacion/plazo-papelera';
import type { ResumenCompleto } from '@/lib/consultas/resumen';
import { cn } from '@/lib/utils';
import { AbrirSeace } from './abrir-seace';
import { NuevaAbsolucion } from './nueva-absolucion';
import { ARCHIVOS_DE_CONSULTAS, BotonDeArchivo, Etiqueta, MAXIMO_EN_FORMULARIO, enJson, pedir } from './piezas';

const PAPELERA: PapeleraDe = {
  restaurar: (id) => `/api/consultas/pliegos/${id}/restaurar`,
  borrar: (id) => `/api/consultas/pliegos/${id}?definitivo=1`,
  restaurado: 'Expediente restaurado',
  borrado: 'Expediente borrado definitivamente',
  conSu: 'con todas sus consultas y observaciones',
};

type Cara = 'formulacion' | 'absolucion';
type Filtro = 'todos' | Cara;

const plegar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Lima' });

export function ListadoDePliegos({ pliegos: activos, papelera = [], puedeAbsolver, puedeFormular }: { pliegos: ResumenCompleto[]; papelera?: ResumenCompleto[]; puedeAbsolver: boolean; puedeFormular: boolean }) {
  const router = useRouter();
  const [enPapelera, setEnPapelera] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [buscar, setBuscar] = useState('');
  const [nueva, setNueva] = useState(false);
  const [ocupado, setOcupado] = useState<Cara | 'en-blanco' | null>(null);
  const pliegos = enPapelera ? papelera : activos;
  const visibles = useMemo(() => {
    const q = plegar(buscar.trim());
    return pliegos.filter((p) => (filtro === 'todos' || p.cara === filtro) && (!q || plegar(`${p.denominacion} ${p.nomenclatura} ${p.entidad}`).includes(q)));
  }, [pliegos, filtro, buscar]);

  /** Una formulación sin evaluar las bases: para transcribir la propia. */
  async function enBlanco() {
    setOcupado('en-blanco');
    try {
      const { id } = await pedir<{ id: string }>('/api/consultas/pliegos', enJson('POST', { cara: 'formulacion' }), 'No se pudo crear.');
      router.push(`/evaluar/consultas/${id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setOcupado(null);
    }
  }

  /**
   * Cargar el Word de una formulación o de una absolución, o el Excel del
   * SEACE, en vez de transcribirlo (César, docs 29 y 30). Se lee por código.
   */
  async function cargar(f: File, cara: Cara) {
    if (f.size > MAXIMO_EN_FORMULARIO) {
      toast.error('El archivo pasa de 4 MB. Quítale las imágenes o guárdalo como Excel.');
      return;
    }
    setOcupado(cara);
    try {
      const datos = new FormData();
      datos.append('archivo', f);
      datos.append('cara', cara);
      const j = await pedir<{ id: string; filas: number; avisos?: string[] }>('/api/consultas/pliegos/importar', { method: 'POST', body: datos }, 'No se pudo cargar el archivo.');
      toast.success(`${j.filas} ${j.filas === 1 ? 'registro cargado' : 'registros cargados'}`, {
        description: j.avisos?.length ? `${j.avisos.length} para revisar: ${j.avisos[0]}` : undefined,
      });
      router.push(`/evaluar/consultas/${j.id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setOcupado(null);
    }
  }
  const botonCargar = (cara: Cara) => (
    <BotonDeArchivo accept={ARCHIVOS_DE_CONSULTAS} ocupado={ocupado !== null} alElegir={(f) => void cargar(f, cara)} icono={ocupado === cara ? Loader2 : Upload} variant="subtle" className="h-11 w-full">
      {ocupado === cara ? 'Leyendo el archivo…' : 'Cargar Excel del SEACE o Word'}
    </BotonDeArchivo>
  );

  return (
    <>
      <div className={cn('grid gap-4', puedeAbsolver && puedeFormular && 'lg:grid-cols-2')}>
        {puedeFormular && (
          <TarjetaDeModo
            cara="formulacion"
            texto="Comienza evaluando las bases administrativas. Después eliges los hallazgos y los llevas a tu formulación, ya fundamentados."
          >
            <Button asChild className="h-11 w-full">
              <Link href="/evaluar/bases?flujo=formulacion">
                <Link2 className="h-4 w-4" /> Nueva formulación · Evaluar bases
              </Link>
            </Button>
            {botonCargar('formulacion')}
            <Button variant="link" className="h-auto w-full p-0 text-[13px]" disabled={ocupado !== null} onClick={() => void enBlanco()}>
              {ocupado === 'en-blanco' ? 'Creando…' : 'Empezar en blanco'}
            </Button>
          </TarjetaDeModo>
        )}
        {puedeAbsolver && (
          <TarjetaDeModo cara="absolucion" texto="Carga las solicitudes del SEACE o trae las que formulaste con A-LexIA, motiva cada decisión y registra el texto que se integra en las bases.">
            <Button className="h-11 w-full" onClick={() => setNueva(true)}>
              <Plus className="h-4 w-4" /> Nueva absolución
            </Button>
            {botonCargar('absolucion')}
          </TarjetaDeModo>
        )}
      </div>

      <section aria-labelledby="mis-expedientes" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="mis-expedientes" className="text-[19px] font-bold tracking-tight">
              {enPapelera ? 'Papelera' : 'Mis expedientes'}
            </h2>
            <p className="text-[13.5px] text-muted-foreground">{enPapelera ? 'Se borran solos a los 30 días. Puedes restaurarlos antes.' : 'Consulta el historial, abre un expediente o muévelo a la papelera.'}</p>
          </div>
          <Button variant="outline" aria-pressed={enPapelera} onClick={() => setEnPapelera((v) => !v)}>
            {enPapelera ? (
              <>
                <ArrowLeft className="h-4 w-4" /> Ver activos
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4" /> Papelera ({papelera.length})
              </>
            )}
          </Button>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
            {(
              [
                ['todos', 'Todos'],
                ['formulacion', 'Formulaciones'],
                ['absolucion', 'Absoluciones'],
              ] as const
            ).map(([clave, texto]) => (
              <button
                key={clave}
                type="button"
                aria-pressed={filtro === clave}
                onClick={() => setFiltro(clave)}
                className={cn(
                  'h-10 rounded-lg border px-4 text-[13.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  filtro === clave ? 'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-200' : 'border-border bg-background hover:bg-secondary',
                )}
              >
                {texto} ({clave === 'todos' ? pliegos.length : pliegos.filter((p) => p.cara === clave).length})
              </button>
            ))}
            <div className="relative ml-auto w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por denominación o nomenclatura" aria-label="Buscar expediente" className="pl-9" />
            </div>
          </div>
          {visibles.length === 0 ? (
            <p className="py-10 text-center text-[13.5px] text-muted-foreground">{pliegos.length ? 'Ningún expediente coincide.' : enPapelera ? 'La papelera está vacía.' : 'Todavía no tienes expedientes. Empieza con las opciones de arriba.'}</p>
          ) : (
            <ul className="divide-y divide-border">
              {visibles.map((p) => {
                const titulo = p.denominacion || p.nomenclatura || 'Procedimiento sin nombre';
                return (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 py-4 last:pb-0">
                    <span aria-hidden className={cn('hidden h-14 w-1 shrink-0 rounded-full sm:block', p.cara === 'formulacion' ? 'bg-brand-500' : 'bg-emerald-500')} />
                    <div className="min-w-0 flex-1 basis-72">
                      <Etiqueta tono={CARA[p.cara].tono}>{CARA[p.cara].etiqueta}</Etiqueta>
                      <p className="mt-1.5 line-clamp-2 text-[15px] font-bold">{titulo}</p>
                      <p className="mt-0.5 text-[13px] text-muted-foreground">
                        {[
                          p.denominacion && p.denominacion !== p.nomenclatura && p.nomenclatura,
                          enPapelera && p.eliminadoEn ? `${fechaDePapelera(p.eliminadoEn)} · ${quedaEnPapelera(p.eliminadoEn)}` : fecha(p.creado),
                          `${p.registros} ${p.registros === 1 ? 'registro' : 'registros'}`,
                          `${p.revisados} ${p.revisados === 1 ? 'revisado' : 'revisados'}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    {enPapelera ? (
                      <AccionesDePapelera id={p.id} titulo={titulo} de={PAPELERA} />
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button asChild variant="subtle">
                          <Link href={`/evaluar/consultas/${p.id}`}>
                            <FileText className="h-4 w-4" /> Abrir expediente
                          </Link>
                        </Button>
                        <MoverAPapelera url={`/api/consultas/pliegos/${p.id}`} titulo={titulo} que="expediente" asociados="todas sus consultas y observaciones" />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-brand-100 bg-brand-50/70 px-5 py-4 dark:border-brand-900 dark:bg-brand-950/40">
        <p className="min-w-0 flex-1 basis-72 text-[14px] text-brand-900 dark:text-brand-100">
          <strong>Conexión con el SEACE:</strong> A-LexIA prepara cada registro para pasarlo al portal oficial; tú entras con tu usuario y publicas.
        </p>
        <AbrirSeace />
      </div>

      {nueva && <NuevaAbsolucion abierta alCerrar={() => setNueva(false)} formulaciones={activos.filter((p) => p.cara === 'formulacion' && p.registros > 0)} />}
    </>
  );
}

const CARA = {
  formulacion: { icono: PenLine, tono: 'azul', quien: 'Para proveedores y participantes', titulo: 'Formulación de consultas y observaciones', etiqueta: 'Formulación', caja: 'bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300' },
  absolucion: { icono: MessagesSquare, tono: 'verde', quien: 'Para el órgano evaluador', titulo: 'Absolución de consultas y observaciones', etiqueta: 'Absolución', caja: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
} as const;

function TarjetaDeModo({ cara, texto, children }: { cara: Cara; texto: string; children: React.ReactNode }) {
  const c = CARA[cara];
  const Icono = c.icono;
  return (
    <section aria-labelledby={`modo-${cara}`} className="flex flex-col rounded-2xl border border-border bg-card p-6">
      <div className="flex items-center gap-3">
        <span className={cn('inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl', c.caja)}>
          <Icono className="h-5 w-5" aria-hidden />
        </span>
        <Etiqueta tono={c.tono}>{c.quien}</Etiqueta>
      </div>
      <h2 id={`modo-${cara}`} className="mt-3 text-[18px] font-bold tracking-tight">
        {c.titulo}
      </h2>
      <p className="mb-5 mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{texto}</p>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}
