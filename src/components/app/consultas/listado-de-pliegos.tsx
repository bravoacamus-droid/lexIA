'use client';

/**
 * La portada del módulo, como el prototipo de César (21/12/2026): dos
 * tarjetas para elegir de qué lado se trabaja y, debajo, «Mis expedientes».
 *
 * Las formulaciones y las absoluciones comparten lista, pero cada una lleva
 * su color, su etiqueta y su pestaña: César pidió que «se pueda distinguir
 * entre uno u otro con mucha facilidad» (doc 30, pregunta 9).
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { Link2, Loader2, MessagesSquare, PenLine, Plus, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AccionesDePapelera, type PapeleraDe } from '@/components/app/evaluator/acciones-de-papelera';
import { MoverAPapelera } from '@/components/app/papelera/mover-a-papelera';
import { ListaDeTrabajo, fechaDeFicha, type FichaDeTrabajo } from '@/components/app/seccion/lista-de-trabajo';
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


export function ListadoDePliegos({ pliegos: activos, papelera = [], puedeAbsolver, puedeFormular }: { pliegos: ResumenCompleto[]; papelera?: ResumenCompleto[]; puedeAbsolver: boolean; puedeFormular: boolean }) {
  const router = useRouter();
  const [nueva, setNueva] = useState(false);
  const [ocupado, setOcupado] = useState<Cara | 'en-blanco' | null>(null);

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
            <Button asChild variant="evaluar" className="h-11 w-full">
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
            <Button variant="evaluar" className="h-11 w-full" onClick={() => setNueva(true)}>
              <Plus className="h-4 w-4" /> Nueva absolución
            </Button>
            {botonCargar('absolucion')}
          </TarjetaDeModo>
        )}
      </div>

      <ListaDeTrabajo
        id="mis-expedientes"
        titulo="Mis expedientes"
        bajada="Consulta el historial, abre un expediente o muévelo a la papelera."
        que={['expediente', 'expedientes']}
        familia="evaluar"
        fichas={activos.map(aFicha)}
        papelera={papelera.map(aFicha)}
        filtros={FILTROS}
        buscarPor="Buscar por denominación o nomenclatura"
        vacio={{ titulo: 'Todavía no tienes expedientes', texto: 'Empieza con las opciones de arriba.' }}
        accionesDe={(f) => <MoverAPapelera url={`/api/consultas/pliegos/${f.id}`} titulo={f.titulo} que="expediente" asociados="todas sus consultas y observaciones" />}
        accionesDePapelera={(f) => <AccionesDePapelera id={f.id} titulo={f.titulo} de={PAPELERA} />}
      />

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

type Ficha = FichaDeTrabajo & { cara: Cara };

const aFicha = (p: ResumenCompleto): Ficha => {
  const pendientes = p.registros - p.revisados;
  return {
    id: p.id,
    cara: p.cara,
    titulo: p.denominacion || p.nomenclatura || 'Procedimiento sin nombre',
    href: `/evaluar/consultas/${p.id}`,
    icono: CARA[p.cara].icono,
    tinta: CARA[p.cara].caja,
    sobre: CARA[p.cara].etiqueta,
    detalles: [p.denominacion && p.denominacion !== p.nomenclatura && p.nomenclatura, p.entidad, `${p.registros} ${p.registros === 1 ? 'registro' : 'registros'}`],
    estado:
      p.registros === 0 ? { texto: 'Sin registros', tono: 'gris' } : pendientes === 0 ? { texto: 'Todo revisado', tono: 'verde', icono: 'listo' } : { texto: `${p.revisados} de ${p.registros} revisados`, tono: 'ambar' },
    cuando: `Creado el ${fechaDeFicha(p.creado)}`,
    abrir: 'Abrir',
    eliminadaEn: p.eliminadoEn,
  };
};

const FILTROS = [
  { id: 'formulacion', etiqueta: 'Formulaciones', pasa: (f: Ficha) => f.cara === 'formulacion' },
  { id: 'absolucion', etiqueta: 'Absoluciones', pasa: (f: Ficha) => f.cara === 'absolucion' },
];

const CARA = {
  formulacion: { icono: PenLine, tono: 'azul', quien: 'Para proveedores y participantes', titulo: 'Formulación de consultas y observaciones', etiqueta: 'Formulación', caja: 'bg-consultar-50 text-consultar-600 dark:bg-consultar-950 dark:text-consultar-300' },
  absolucion: { icono: MessagesSquare, tono: 'verde', quien: 'Para el órgano evaluador', titulo: 'Absolución de consultas y observaciones', etiqueta: 'Absolución', caja: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
} as const;

function TarjetaDeModo({ cara, texto, children }: { cara: Cara; texto: string; children: React.ReactNode }) {
  const c = CARA[cara];
  const Icono = c.icono;
  return (
    <section aria-labelledby={`modo-${cara}`} className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-ficha">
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
