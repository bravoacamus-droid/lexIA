'use client';

/**
 * La entrada del generador de requerimientos (prototipo v5 de César,
 * 15/12/2026): la portada es ya el primer paso. Se cuenta la necesidad, se
 * adjunta un documento o se clasifica aquí mismo, y los requerimientos hechos
 * están debajo, con su vía y su estado.
 *
 * Antes se elegía uno de los quince formatos por su nombre oficial. Los
 * formatos son los mismos; ahora se llega a ellos con tres preguntas.
 */
import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowRight, Copy, FilePen, FolderClock, Loader2, MoreHorizontal, Paperclip, Sparkles, Trash2 } from 'lucide-react';
import { LineaDeConsumo } from '@/components/app/billing/consumo-estimado';
import { ListaDeTrabajo, type EstadoDeFicha, type FichaDeTrabajo } from '@/components/app/seccion/lista-de-trabajo';
import { CabeceraDeModulo } from '@/components/app/seccion/modulo';
import { MigaDePan, Pagina } from '@/components/app/seccion/piezas';
import { ROBOT_DE } from '@/components/marca/robots';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { avisoDePlan, creditosCambiaron } from '@/lib/billing/aviso-de-plan';
import { expedienteVacio } from '@/lib/generadores/fichas/expediente';
import type { Expediente } from '@/lib/generadores/fichas/tipos';
import { objetoAlDia, prestacionPorId } from '@/lib/generadores/prestaciones';
import { NOMBRE_DE_OBJETO, NOMBRE_DE_VIA, tipoDePlantilla, tipoPorId, type Objeto, type Via } from '@/lib/generadores/rutas';
import { cn } from '@/lib/utils';
import { clasificado } from './asistente';
import { BarraDePasos, PASOS } from './barra-de-pasos';
import { guardarBorrador, leerBorradores, quitarBorrador, type BorradorLocal } from './borradores-locales';
import { direccionDe } from './direccion';
import { PasoClasificacion } from './paso-clasificacion';
import { ASPECTO_DE_VIA, ICONO_DE_OBJETO } from './piezas';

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
  /** Y dentro del tipo, la prestación («Llave en mano», «Supervisión de obra»). */
  prestacion?: string | null;
}

const ESTADO: Record<string, EstadoDeFicha> = {
  empezado: { texto: 'Sin generar', tono: 'gris' },
  draft: { texto: 'Borrador', tono: 'ambar' },
  review: { texto: 'Para revisión de la DEC', tono: 'azul' },
  final: { texto: 'Terminado', tono: 'verde', icono: 'listo' },
  archived: { texto: 'Archivado', tono: 'gris' },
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

type Ficha = FichaDeTrabajo & { fila: Fila };

const FILTROS = [
  { id: 'borradores', etiqueta: 'Borradores', pasa: (f: Ficha) => f.fila.estado === 'draft' || f.fila.estado === 'empezado' },
  { id: 'revision', etiqueta: 'Para la DEC', pasa: (f: Ficha) => f.fila.estado === 'review' },
  { id: 'terminados', etiqueta: 'Terminados', pasa: (f: Ficha) => f.fila.estado === 'final' },
];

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
  const [ex, setEx] = useState<Expediente>(() => expedienteVacio());
  const [razones, setRazones] = useState<string[]>([]);
  const [abriendo, abrir] = useTransition();
  const [locales, setLocales] = useState<BorradorLocal[]>([]);
  const [borradas, setBorradas] = useState<Set<string>>(new Set());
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
        objeto: objetoAlDia(b.expediente.objeto, b.expediente.tipo),
        detalle: `${tipo ? `${(prestacionPorId(b.expediente.prestacion) ?? tipo).nombre}, ` : ''}en ${PASOS[b.paso].toLowerCase()}`,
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
          detalle: tipo ? `${NOMBRE_DE_OBJETO[tipo.objeto]}: ${(prestacionPorId(r.prestacion) ?? tipo).nombre.toLowerCase()}` : r.plantilla_id,
          estado: r.status,
          actualizado: r.updated_at,
          href: `${BASE}/${r.id}`,
          local: false,
          plantilla: r.plantilla_id,
        };
      }),
  ].sort((a, b) => b.actualizado.localeCompare(a.actualizado));

  const borradores = filas.filter((f) => f.estado === 'draft' || f.estado === 'empezado').length;

  /** Al paso 2 con lo elegido. Lo escrito en «Ayúdame a identificarlo» va por el navegador, no en la dirección. */
  const seguir = (entrada: 'describir' | 'documento') => {
    let destino = direccionDe(ex, entrada);
    if (ex.que.trim()) {
      const b: BorradorLocal = { id: crypto.randomUUID(), expediente: ex, paso: 1, documento: null, actualizado: new Date().toISOString() };
      if (guardarBorrador(usuario, b)) destino = `b=${b.id}&entrada=${entrada}`;
    }
    abrir(() => router.push(`${NUEVO}?${destino}`));
  };
  const faltaTipo = !!ex.via && !!ex.objeto && !clasificado(ex);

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
    <Pagina>
      <MigaDePan trozos={[{ label: 'Inicio', href: '/app' }, { label: 'Generar', href: '/generar' }, { label: 'Requerimientos' }]} />
      <CabeceraDeModulo
        icono={FilePen}
        familia="generar"
        etiqueta="Paso a paso"
        titulo="Nuevo requerimiento"
        bajada="Cuenta qué necesita tu área o adjunta lo que ya tengas. A-LexIA te guía según tu contratación hasta el documento en Word."
        robot={ROBOT_DE.generarRequerimiento}
      >
        <Button variant="generar" size="lg" onClick={() => seguir('describir')}>
          <Sparkles className="h-[18px] w-[18px]" /> Describir mi necesidad
        </Button>
        <Button variant="outline" size="lg" onClick={() => seguir('documento')}>
          <Paperclip className="h-[18px] w-[18px]" /> Adjuntar documento
        </Button>
      </CabeceraDeModulo>
      <BarraDePasos actual={0} alcanzable={(i) => i === 0 || (i === 1 && !faltaTipo)} hecho={(i) => i === 0 && clasificado(ex)} onIr={(i) => i === 1 && seguir('describir')} />
      <PasoClasificacion expediente={ex} onCambio={(c) => setEx((p) => ({ ...p, ...c }))} razones={razones} onRazones={setRazones} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" asChild>
          <a href="#mis-requerimientos">
            <FolderClock className="h-4 w-4" />
            Mis borradores
            {borradores > 0 && (
              <span className="rounded-md bg-generar-50 px-1.5 text-xs font-semibold tabular-nums text-generar-700 dark:bg-generar-900/60 dark:text-generar-400">
                {borradores}
              </span>
            )}
          </a>
        </Button>
        <div className="flex items-center gap-3">
          {faltaTipo && <span className="hidden text-[13px] text-muted-foreground sm:inline">Falta elegir el tipo de requerimiento</span>}
          <Button variant="generar" onClick={() => seguir('describir')} disabled={faltaTipo || abriendo}>
            Continuar
            {abriendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      <ListaDeTrabajo
        id="mis-requerimientos"
        titulo="Mis requerimientos"
        bajada="Sigue un borrador o duplica uno para otra contratación."
        que={['requerimiento', 'requerimientos']}
        familia="generar"
        fichas={filas.map((f): Ficha => {
          const a = f.via ? ASPECTO_DE_VIA[f.via] : null;
          return {
            fila: f,
            id: f.id,
            titulo: f.nombre,
            href: f.href,
            icono: f.objeto ? ICONO_DE_OBJETO[f.objeto] : FilePen,
            tinta: a ? cn(a.suave, a.tinta) : undefined,
            sobre: f.via ? NOMBRE_DE_VIA[f.via] : 'Vía por definir',
            detalles: [f.detalle],
            estado: ESTADO[f.estado] ?? ESTADO.draft,
            cuando: ahora ? hace(f.actualizado, ahora) : '',
            abrir: f.estado === 'final' || f.estado === 'archived' ? 'Abrir' : 'Continuar',
          };
        })}
        filtros={FILTROS}
        buscarPor="Buscar por nombre, tipo o vía"
        vacio={{ titulo: 'Aquí verás tus requerimientos', texto: 'Empieza contando qué necesita tu área.' }}
        accionesDe={({ fila: f }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Acciones de ${f.nombre}`} className="text-muted-foreground">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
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
        )}
      />

      {/* El módulo anterior queda accesible desde aquí: quien tenga
          documentos allí debe poder abrirlos. */}
      <p className="text-[13px] text-muted-foreground">
        ¿Buscas los requerimientos que hiciste con el formato anterior de Anexo (EETT/TDR)?{' '}
        <Link href="/generador/requerimiento" className="underline underline-offset-2 hover:text-foreground">
          Están aquí
        </Link>
        .
      </p>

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
