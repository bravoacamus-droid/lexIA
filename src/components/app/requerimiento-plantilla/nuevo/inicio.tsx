'use client';

/**
 * La entrada del generador de requerimientos (prototipo de César,
 * 14/12/2026): se empieza contando la necesidad o eligiendo la vía, y los
 * requerimientos hechos están debajo, con su vía y su estado.
 *
 * Antes se elegía uno de los quince formatos por su nombre oficial. Los
 * formatos son los mismos; ahora se llega a ellos con tres preguntas.
 */
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowRight, CircleHelp, Copy, FilePen, FolderClock, Loader2, MoreHorizontal, Paperclip, Search, Sparkles, Trash2 } from 'lucide-react';
import { LineaDeConsumo } from '@/components/app/billing/consumo-estimado';
import { MigaDePan, Pagina } from '@/components/app/seccion/piezas';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { avisoDePlan, creditosCambiaron } from '@/lib/billing/aviso-de-plan';
import { DETALLE_DE_VIA, NOMBRE_DE_OBJETO, NOMBRE_DE_VIA, tipoDePlantilla, tipoPorId, VIAS, type Objeto, type Via } from '@/lib/generadores/rutas';
import { cn } from '@/lib/utils';
import { leerBorradores, quitarBorrador, type BorradorLocal } from './borradores-locales';
import { DialogoDeVias } from './dialogos';
import { ASPECTO_DE_VIA, ICONO_DE_OBJETO } from './piezas';
import { PASOS } from './barra-de-pasos';

const BASE = '/generador/requerimiento-plantilla';
const NUEVO = `${BASE}/nuevo`;

export interface FilaDeRequerimiento {
  id: string;
  plantilla_id: string;
  denominacion: string;
  status: string;
  updated_at: string;
  /** El tipo del asistente: dos tipos pueden usar el mismo formato. */
  tipo?: string | null;
}

const ESTADO: Record<string, { texto: string; clase: string }> = {
  empezado: { texto: 'Sin generar', clase: 'bg-secondary text-muted-foreground' },
  draft: { texto: 'Borrador', clase: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' },
  review: { texto: 'Para revisión de la DEC', clase: 'bg-brand-100 text-brand-800 dark:bg-brand-950/60 dark:text-brand-300' },
  final: { texto: 'Terminado', clase: 'bg-generar-100 text-generar-700 dark:bg-generar-900/50 dark:text-generar-400' },
  archived: { texto: 'Archivado', clase: 'bg-secondary text-muted-foreground' },
};

interface Fila {
  id: string;
  nombre: string;
  via: Via | null;
  objeto: Objeto | null;
  detalle: string;
  estado: string;
  actualizado: string;
  href: string;
  local: boolean;
  plantilla: string | null;
}

/** «Hace 12 min», «Ayer», y con fecha si es más vieja. */
function hace(iso: string, ahora: number): string {
  const min = Math.round((ahora - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'Ahora';
  if (min < 60) return `Hace ${min} min`;
  if (min < 24 * 60) return `Hace ${Math.round(min / 60)} h`;
  if (min < 48 * 60) return 'Ayer';
  return new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso));
}

export function InicioDeRequerimientos({ usuario, requerimientos }: { usuario: string; requerimientos: FilaDeRequerimiento[] }) {
  const router = useRouter();
  const [vias, setVias] = useState(false);
  const [locales, setLocales] = useState<BorradorLocal[]>([]);
  const [borradas, setBorradas] = useState<Set<string>>(new Set());
  const [busqueda, setBusqueda] = useState('');
  const [todos, setTodos] = useState(false);
  const [ahora, setAhora] = useState<number | null>(null);
  const [aBorrar, setABorrar] = useState<Fila | null>(null);
  const [aDuplicar, setADuplicar] = useState<{ fila: Fila; nombre: string } | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  // El navegador guarda los empezados y sabe la hora: las dos cosas después
  // de montar, para que el servidor y la pantalla pinten lo mismo.
  useEffect(() => {
    setLocales(leerBorradores(usuario));
    setAhora(Date.now());
  }, [usuario]);

  const filas: Fila[] = [
    ...locales.map((b): Fila => {
      const tipo = tipoPorId(b.expediente.tipo);
      return {
        id: b.id,
        nombre: b.expediente.que.trim().split('\n')[0] || b.documento?.nombre || 'Requerimiento sin nombre',
        via: b.expediente.via,
        objeto: b.expediente.objeto,
        detalle: `${tipo ? `${tipo.nombre}, ` : ''}en ${PASOS[b.paso].toLowerCase()}`,
        estado: 'empezado',
        actualizado: b.actualizado,
        href: `${NUEVO}?b=${b.id}`,
        local: true,
        plantilla: null,
      };
    }),
    ...requerimientos
      .filter((r) => !borradas.has(r.id))
      .map((r): Fila => {
        const tipo = tipoPorId(r.tipo) ?? tipoDePlantilla(r.plantilla_id);
        return {
          id: r.id,
          nombre: r.denominacion,
          via: tipo?.via ?? null,
          objeto: tipo?.objeto ?? null,
          detalle: tipo ? `${NOMBRE_DE_OBJETO[tipo.objeto]}: ${tipo.nombre.toLowerCase()}` : r.plantilla_id,
          estado: r.status,
          actualizado: r.updated_at,
          href: `${BASE}/${r.id}`,
          local: false,
          plantilla: r.plantilla_id,
        };
      }),
  ].sort((a, b) => b.actualizado.localeCompare(a.actualizado));

  const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const halladas = busqueda.trim() ? filas.filter((f) => sinTildes(`${f.nombre} ${f.detalle} ${f.via ? NOMBRE_DE_VIA[f.via] : ''}`).includes(sinTildes(busqueda.trim()))) : filas;
  const visibles = todos || busqueda.trim() ? halladas : halladas.slice(0, 6);
  const borradores = filas.filter((f) => f.estado === 'draft' || f.estado === 'empezado').length;

  async function borrar(f: Fila) {
    if (f.local) {
      quitarBorrador(usuario, f.id);
      setLocales(leerBorradores(usuario));
      setABorrar(null);
      return;
    }
    setTrabajando(true);
    try {
      const res = await fetch(`/api/generadores/requerimientos/${f.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Vuelve a intentarlo en un momento.');
      setBorradas((p) => new Set([...p, f.id]));
      setABorrar(null);
      toast.success('Requerimiento eliminado');
    } catch (e) {
      toast.error('No se pudo eliminar', { description: (e as Error).message });
    } finally {
      setTrabajando(false);
    }
  }

  async function duplicar(f: Fila, nombre: string) {
    setTrabajando(true);
    try {
      const res = await fetch('/api/generadores/requerimientos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plantilla_id: f.plantilla, denominacion: nombre.trim(), desde: f.id }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (avisoDePlan(j)) return;
        throw new Error(j?.detail && typeof j.detail === 'string' ? j.detail : 'Vuelve a intentarlo en un momento.');
      }
      creditosCambiaron();
      router.push(`${BASE}/${j.id}`);
    } catch (e) {
      toast.error('No se pudo duplicar', { description: (e as Error).message });
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <Pagina className="max-w-[1180px] space-y-8">
      <div className="space-y-4">
        <MigaDePan trozos={[{ label: 'Inicio', href: '/app' }, { label: 'Generar', href: '/generar' }, { label: 'Requerimientos' }]} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight sm:text-[2.35rem]">Nuevo requerimiento</h1>
          {borradores > 0 && (
            <Button variant="outline" asChild>
              <a href="#mis-requerimientos">
                <FolderClock className="h-4 w-4" />
                Mis borradores
                <span className="rounded-md bg-brand-50 px-1.5 text-xs font-semibold tabular-nums text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                  {borradores}
                </span>
              </a>
            </Button>
          )}
        </div>
      </div>

      <section className="relative overflow-hidden rounded-3xl border border-brand-100 bg-gradient-to-r from-brand-50 via-brand-50 to-consultar-100 dark:border-brand-900/60 dark:from-brand-950/60 dark:via-brand-950/40 dark:to-consultar-900/40">
        <div className="relative z-10 max-w-[560px] p-7 sm:p-10">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Empieza con <span className="text-consultar-600 dark:text-consultar-400">A-LexIA</span>
          </h2>
          <p className="mt-2 text-pretty text-[15.5px] leading-relaxed text-foreground/75">
            Cuéntanos qué necesitas, para qué lo necesitas y qué resultado esperas. Te guiaremos paso a paso.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button size="lg" className="rounded-lg" asChild>
              <Link href={`${NUEVO}?entrada=describir`}>
                <Sparkles className="h-[18px] w-[18px]" />
                Describir mi necesidad
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="rounded-lg" asChild>
              <Link href={`${NUEVO}?entrada=documento`}>
                <Paperclip className="h-[18px] w-[18px]" />
                Usar documento
              </Link>
            </Button>
          </div>
        </div>
        <Image
          src="/marca/companero-redacta.webp"
          alt=""
          width={428}
          height={800}
          priority
          className="pointer-events-none absolute bottom-0 right-16 hidden h-[96%] w-auto md:block"
        />
      </section>

      <section aria-labelledby="elige-via">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id="elige-via" className="text-xl font-bold tracking-tight">
            Elige una vía de contratación
          </h2>
          <Button variant="link" className="h-auto px-0" onClick={() => setVias(true)}>
            <CircleHelp className="h-4 w-4" />
            ¿Cuál elegir?
          </Button>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {VIAS.map((v) => {
            const a = ASPECTO_DE_VIA[v];
            return (
              <Link
                key={v}
                href={`${NUEVO}?via=${v}`}
                className={cn(
                  'group flex flex-col rounded-2xl border border-border bg-card bg-gradient-to-br to-40% to-transparent p-6 shadow-soft transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transform-none',
                  a.panel,
                )}
              >
                <span className={cn('flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-soft', a.ficha)}>
                  <a.icono className="h-7 w-7" strokeWidth={1.8} />
                </span>
                <span className="mt-4 text-lg font-bold tracking-tight">{NOMBRE_DE_VIA[v]}</span>
                <span className="mt-1 flex-1 text-pretty text-[14px] leading-relaxed text-muted-foreground">{DETALLE_DE_VIA[v]}</span>
                <span className={cn('mt-5 rounded-lg border px-4 py-2.5 text-center text-[14px] font-semibold transition-colors', a.boton)}>
                  {{ menor: 'Elegir contrato menor', seleccion: 'Elegir procedimiento', catalogo: 'Elegir catálogo' }[v]}
                </span>
              </Link>
            );
          })}
        </div>
        <Link
          href={`${NUEVO}?entrada=describir`}
          className="group mt-4 flex items-center justify-center gap-2 rounded-xl border border-dashed border-brand-300 px-4 py-3 text-[14.5px] font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-brand-800 dark:text-brand-300 dark:hover:bg-brand-950/40"
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          Ayúdame a identificar cómo debo contratar
          <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </section>

      <section id="mis-requerimientos" className="scroll-mt-20" aria-labelledby="titulo-recientes">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-recientes" className="text-xl font-bold tracking-tight">
            Requerimientos recientes
          </h2>
          {filas.length > 6 && (
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar en mis requerimientos" placeholder="Buscar" className="h-9 w-44 pl-9 sm:w-60" />
              </div>
              {!busqueda.trim() && (
                <Button variant="link" className="h-auto px-0" onClick={() => setTodos((v) => !v)}>
                  {todos ? 'Ver menos' : `Ver todos (${filas.length})`}
                </Button>
              )}
            </div>
          )}
        </div>

        {filas.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-[14.5px] text-muted-foreground">
            Aquí verás tus requerimientos. Empieza contando qué necesita tu área.
          </p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
            <div className="hidden grid-cols-[minmax(0,1fr)_190px_190px_120px_44px] gap-4 border-b border-border bg-secondary/40 px-5 py-3 text-[13px] font-medium text-muted-foreground md:grid">
              <span>Requerimiento</span>
              <span>Vía de contratación</span>
              <span>Estado</span>
              <span>Última edición</span>
              <span />
            </div>
            <ul className="divide-y divide-border">
              {visibles.map((f) => {
                const Icono = f.objeto ? ICONO_DE_OBJETO[f.objeto] : FilePen;
                const a = f.via ? ASPECTO_DE_VIA[f.via] : null;
                const e = ESTADO[f.estado] ?? ESTADO.draft;
                return (
                  <li
                    key={f.id}
                    className="relative grid grid-cols-[minmax(0,1fr)_44px] items-center gap-x-4 gap-y-1.5 px-5 py-4 transition-colors hover:bg-secondary/40 md:grid-cols-[minmax(0,1fr)_190px_190px_120px_44px]"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', a?.suave ?? 'bg-secondary')}>
                        <Icono className={cn('h-5 w-5', a?.tinta ?? 'text-muted-foreground')} />
                      </span>
                      <div className="min-w-0">
                        {/* El enlace cubre la fila; el menú queda por encima. */}
                        <Link href={f.href} className="block truncate text-[14.5px] font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
                          {f.nombre}
                        </Link>
                        <p className="truncate text-[13px] text-muted-foreground">{f.detalle}</p>
                      </div>
                    </div>
                    <span className="order-3 pl-[54px] text-[13.5px] text-muted-foreground md:order-none md:pl-0 md:text-foreground">{f.via ? NOMBRE_DE_VIA[f.via] : 'Por definir'}</span>
                    <span className="order-4 col-span-2 pl-[54px] md:order-none md:col-span-1 md:pl-0">
                      <span className={cn('inline-block rounded-full px-2.5 py-1 text-[12.5px] font-semibold', e.clase)}>{e.texto}</span>
                    </span>
                    <span className="order-5 hidden text-[13.5px] text-muted-foreground md:order-none md:block">{ahora ? hace(f.actualizado, ahora) : ''}</span>
                    <span className="relative z-10 order-2 justify-self-end md:order-none">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={`Acciones de ${f.nombre}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => router.push(f.href)}>
                            <FilePen className="mr-2 h-4 w-4" />
                            Continuar
                          </DropdownMenuItem>
                          {!f.local && (
                            <DropdownMenuItem onSelect={() => setADuplicar({ fila: f, nombre: `${f.nombre.slice(0, 480)} (copia)` })}>
                              <Copy className="mr-2 h-4 w-4" />
                              Duplicar
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setABorrar(f)}>
                            <Trash2 className="mr-2 h-4 w-4" />
                            Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </span>
                  </li>
                );
              })}
            </ul>
            {visibles.length === 0 && <p className="px-5 py-8 text-center text-sm text-muted-foreground">Ninguno coincide con «{busqueda}».</p>}
          </div>
        )}
      </section>

      {/* El módulo anterior queda accesible desde aquí: quien tenga
          documentos allí debe poder abrirlos. */}
      <p className="text-[13px] text-muted-foreground">
        ¿Buscas los requerimientos que hiciste con el formato anterior de Anexo (EETT/TDR)?{' '}
        <Link href="/generador/requerimiento" className="underline underline-offset-2 hover:text-foreground">
          Están aquí
        </Link>
        .
      </p>

      <DialogoDeVias abierto={vias} onCerrar={() => setVias(false)} onElegir={(v) => router.push(`${NUEVO}?via=${v}`)} />

      <Dialog open={!!aBorrar} onOpenChange={(v) => !v && !trabajando && setABorrar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Eliminar este requerimiento?</DialogTitle>
            <DialogDescription>
              «{aBorrar?.nombre}» se borra con todo lo escrito y no se puede recuperar.
              {aBorrar?.local ? '' : ' Los créditos usados no se devuelven.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setABorrar(null)} disabled={trabajando}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={() => aBorrar && void borrar(aBorrar)} disabled={trabajando}>
              {trabajando && <Loader2 className="h-4 w-4 animate-spin" />}
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!aDuplicar} onOpenChange={(v) => !v && !trabajando && setADuplicar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Duplicar el requerimiento</DialogTitle>
            <DialogDescription>Se crea uno nuevo con todo lo escrito en este, para otra contratación.</DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="duplicar-nombre">Denominación de la nueva contratación</Label>
            <Input
              id="duplicar-nombre"
              value={aDuplicar?.nombre ?? ''}
              maxLength={500}
              onChange={(e) => setADuplicar((p) => p && { ...p, nombre: e.target.value })}
              className="mt-1.5"
            />
          </div>
          {aDuplicar && (
            <LineaDeConsumo
              estimacion={{ herramienta: aDuplicar.fila.via === 'menor' ? 'requerimiento_menor' : 'requerimiento_seleccion', que: 'La copia' }}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setADuplicar(null)} disabled={trabajando}>
              Cancelar
            </Button>
            <Button
              onClick={() => aDuplicar && void duplicar(aDuplicar.fila, aDuplicar.nombre)}
              disabled={trabajando || (aDuplicar?.nombre.trim().length ?? 0) < 2}
            >
              {trabajando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
              Duplicar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Pagina>
  );
}
