'use client';

/**
 * «Evaluación de requerimientos»: la lista, con la forma del prototipo de
 * César (alexia-evaluacion-requerimientos, 27/11/2026). Una tabla con
 * pestañas, buscador y orden; cada fila con sus observaciones, su fecha,
 * «Revisar» y eliminar; y «Evaluar requerimiento» abre la nueva evaluación
 * en una ventana, sin salir de la lista. La pestaña «Papelera» guarda las
 * eliminadas, que se pueden restaurar.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Clock, FileText, ScanSearch, Search, ShieldCheck, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Companero } from '@/components/marca/companero';
import { ROBOT_DE } from '@/components/marca/robots';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { TdrAuditWizard } from './tdr-audit-wizard';
import { EliminarEvaluacion } from './eliminar-evaluacion';
import { AccionesDePapelera } from './acciones-de-papelera';
import { fechaDePapelera, quedaEnPapelera } from '@/lib/evaluacion/plazo-papelera';

export interface FilaDeRequerimiento {
  id: string;
  title: string;
  status: 'pending' | 'processing' | 'done' | 'failed';
  created_at: string;
  completed_at: string | null;
  regimen: 'menor_8uit' | 'seleccion' | null;
  objeto_contratacion: 'bienes' | 'servicios' | 'consultoria_obras' | 'obras' | null;
  /** Observaciones de A-LexIA, si terminó. */
  observaciones: number | null;
  /** Cuándo se movió a la papelera. */
  eliminada_en?: string | null;
}

const OBJETO = { bienes: 'Bienes', servicios: 'Servicios', consultoria_obras: 'Consultoría de obras', obras: 'Ejecución de obras' } as const;
type Pestana = 'todas' | 'con_hallazgos' | 'papelera';
type Orden = 'recientes' | 'nombre' | 'observaciones';

const plegar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

function fechaCorta(iso: string) {
  return new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
}

export function ListaDeRequerimientos({ filas, papelera = [] }: { filas: FilaDeRequerimiento[]; papelera?: FilaDeRequerimiento[] }) {
  const [pestana, setPestana] = useState<Pestana>('todas');
  const [buscar, setBuscar] = useState('');
  const [orden, setOrden] = useState<Orden>('recientes');
  const [nueva, setNueva] = useState(false);

  const conHallazgos = filas.filter((f) => (f.observaciones ?? 0) > 0);
  const visibles = useMemo(() => {
    const q = plegar(buscar.trim());
    const base = (pestana === 'papelera' ? papelera : pestana === 'todas' ? filas : conHallazgos).filter(
      (f) => !q || plegar(`${f.title} ${f.objeto_contratacion ? OBJETO[f.objeto_contratacion] : ''}`).includes(q),
    );
    return [...base].sort((a, b) =>
      orden === 'nombre'
        ? a.title.localeCompare(b.title, 'es')
        : orden === 'observaciones'
          ? (b.observaciones ?? -1) - (a.observaciones ?? -1)
          : b.created_at.localeCompare(a.created_at),
    );
  }, [filas, conHallazgos, papelera, pestana, buscar, orden]);
  const enPapelera = pestana === 'papelera';

  const pestanaBoton = (id: Pestana, etiqueta: string, n: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={pestana === id}
      onClick={() => setPestana(id)}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13.5px] transition-colors',
        pestana === id ? 'bg-card font-semibold shadow-sm' : 'text-muted-foreground hover:text-foreground',
      )}
    >
      {etiqueta}
      <span className="rounded bg-secondary px-1.5 text-[11px] tabular-nums">{n}</span>
    </button>
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-violet-600 dark:text-violet-400">Revisión preventiva con IA</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Evaluación de requerimientos</h1>
          <p className="mt-1.5 text-[15px] text-muted-foreground">Detecta riesgos, entiende el sustento y mejora tu documento.</p>
        </div>
        <div className="flex shrink-0 items-end gap-5">
          <Companero pose={ROBOT_DE.evaluarRequerimiento} alto={148} prioridad className="hidden sm:inline-flex" />
          <Button size="lg" onClick={() => setNueva(true)}>
            <Upload className="h-4 w-4" /> Evaluar requerimiento
          </Button>
        </div>
      </header>

      <div className="flex items-center gap-4 rounded-xl border border-brand-200 bg-brand-50/60 px-5 py-4 dark:border-brand-900 dark:bg-brand-950/20">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand-200 bg-card text-brand-600 dark:border-brand-800">
          <ScanSearch className="h-5 w-5" />
        </span>
        <div>
          <p className="text-[14.5px] font-semibold">Sube el documento, revisa las observaciones y exporta tu selección.</p>
          <p className="text-[12.5px] text-muted-foreground">
            PDF o Word · Bienes, servicios, consultoría y ejecución de obras · Procedimientos de selección y contratos menores
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card" aria-labelledby="tus-evaluaciones">
        <div className="space-y-4 p-5">
          <div>
            <h2 id="tus-evaluaciones" className="text-lg font-semibold">
              Tus evaluaciones
            </h2>
            <p className="text-[13px] text-muted-foreground">Clasifica, precisa y exporta las observaciones que necesitas.</p>
          </div>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div role="tablist" aria-label="Filtrar evaluaciones" className="inline-flex w-fit gap-1 rounded-lg bg-secondary/70 p-1">
              {pestanaBoton('todas', 'Todas', filas.length)}
              {pestanaBoton('con_hallazgos', 'Con hallazgos', conHallazgos.length)}
              {pestanaBoton('papelera', 'Papelera', papelera.length)}
            </div>
            <div className="flex gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar evaluación…" className="h-10 w-full pl-9 md:w-56" aria-label="Buscar evaluación" />
              </div>
              <label className="sr-only" htmlFor="orden-lista">
                Ordenar
              </label>
              <select
                id="orden-lista"
                value={orden}
                onChange={(e) => setOrden(e.target.value as Orden)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="recientes">Más recientes</option>
                <option value="observaciones">Más observaciones</option>
                <option value="nombre">Por nombre</option>
              </select>
            </div>
          </div>
        </div>

        <div className="hidden grid-cols-[minmax(0,1fr)_170px_110px_150px] gap-4 border-y border-border bg-secondary/40 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground md:grid">
          <span>Requerimiento</span>
          <span>Hallazgos</span>
          <span>Actualización</span>
          <span className="sr-only">Acciones</span>
        </div>

        {visibles.length > 0 ? (
          <ul>
            {visibles.map((f) => (
              <li
                key={f.id}
                className="grid grid-cols-1 gap-3 border-b border-border px-5 py-4 last:border-b-0 md:grid-cols-[minmax(0,1fr)_170px_110px_150px] md:items-center md:gap-4"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary/40 text-muted-foreground">
                    <FileText className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    {enPapelera ? (
                      <p className="truncate text-[15px] font-semibold">{f.title}</p>
                    ) : (
                      <Link href={`/revisor-tdr/${f.id}`} className="block truncate text-[15px] font-semibold hover:underline">
                        {f.title}
                      </Link>
                    )}
                    <p className="text-[12px] text-muted-foreground">
                      {[f.objeto_contratacion ? OBJETO[f.objeto_contratacion] : null, f.regimen === 'menor_8uit' ? 'Contrato menor' : f.regimen === 'seleccion' ? 'Procedimiento de selección' : null]
                        .filter(Boolean)
                        .join(' · ') || 'Requerimiento'}
                    </p>
                  </div>
                </div>
                <div>
                  <Estado fila={f} />
                </div>
                <p className="text-[12.5px] text-muted-foreground">{enPapelera && f.eliminada_en ? `${fechaDePapelera(f.eliminada_en, true)} · ${quedaEnPapelera(f.eliminada_en)}` : fechaCorta(f.completed_at ?? f.created_at)}</p>
                <div className="flex items-center gap-1 md:justify-end">
                  {enPapelera ? (
                    <AccionesDePapelera id={f.id} titulo={f.title} />
                  ) : (
                    <>
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/revisor-tdr/${f.id}`}>{f.status === 'done' ? 'Revisar' : f.status === 'failed' ? 'Ver detalle' : 'Ver avance'}</Link>
                      </Button>
                      <EliminarEvaluacion id={f.id} titulo={f.title} recuperable={f.status === 'done'} />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : enPapelera ? (
          <div className="px-5 py-12 text-center">
            <h3 className="text-[15px] font-semibold">{papelera.length === 0 ? 'La papelera está vacía' : 'No hay evaluaciones con ese criterio'}</h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {papelera.length === 0 ? 'Las evaluaciones eliminadas podrán recuperarse aquí.' : 'Prueba otro nombre.'}
            </p>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <h3 className="text-[15px] font-semibold">{filas.length === 0 ? 'Aún no has evaluado ningún requerimiento' : 'No hay evaluaciones con ese criterio'}</h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {filas.length === 0 ? 'Súbelo antes de llevarlo al mercado: sabrás qué corregir y dónde está el riesgo.' : 'Prueba otro nombre o cambia el filtro.'}
            </p>
            {filas.length === 0 && (
              <Button className="mt-4" onClick={() => setNueva(true)}>
                <Upload className="h-4 w-4" /> Evaluar requerimiento
              </Button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3 text-[12px] text-muted-foreground">
          <span>
            {visibles.length} {visibles.length === 1 ? 'evaluación' : 'evaluaciones'}
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5" /> La decisión final sigue siendo tuya.
          </span>
        </div>
      </section>

      <p className="text-center text-[12.5px] text-muted-foreground">
        <span className="font-semibold text-foreground/80">El respaldo importa.</span> Revisa la vigencia de las fuentes y su aplicación al caso antes de incorporar
        cambios.
      </p>

      <Dialog open={nueva} onOpenChange={setNueva}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nueva evaluación</DialogTitle>
            <DialogDescription>Una misma clasificación para bienes, servicios, consultoría y ejecución de obras.</DialogDescription>
          </DialogHeader>
          <TdrAuditWizard enDialogo />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Estado({ fila }: { fila: FilaDeRequerimiento }) {
  if (fila.status === 'done') {
    return (
      <span className="inline-flex rounded-md bg-brand-50 px-2 py-1 text-[12.5px] font-medium text-brand-800 dark:bg-brand-950/40 dark:text-brand-200">
        {fila.observaciones ?? 0} {fila.observaciones === 1 ? 'observación' : 'observaciones'}
      </span>
    );
  }
  if (fila.status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-1 text-[12.5px] font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
        <AlertCircle className="h-3.5 w-3.5" /> No se completó
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-[12.5px] font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
      <Clock className="h-3.5 w-3.5" /> {fila.status === 'processing' ? 'Analizando' : 'Pendiente'}
    </span>
  );
}
