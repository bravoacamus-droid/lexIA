'use client';

/**
 * «Evaluación de bases»: la lista, con la forma del prototipo de César
 * (alexia-evaluacion-bases, 27/11/2026): los tres pasos de la revisión,
 * «Mis evaluaciones» con buscador, «Abrir revisión» y eliminar, y «Evaluar
 * bases» en una ventana. El botón «Papelera» cambia la lista por la de las
 * eliminadas, que se pueden restaurar.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Clock, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Companero } from '@/components/marca/companero';
import { ROBOT_DE } from '@/components/marca/robots';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BasesWizard } from './bases-wizard';
import { EliminarEvaluacion } from './eliminar-evaluacion';
import { AccionesDePapelera } from './acciones-de-papelera';
import { fechaDePapelera, quedaEnPapelera } from '@/lib/evaluacion/plazo-papelera';

export interface FilaDeBases {
  id: string;
  title: string;
  status: 'pending' | 'processing' | 'done' | 'failed';
  created_at: string;
  completed_at: string | null;
  estandar: string | null;
  hallazgos: number | null;
  criticos: number;
  /** Cuándo se movió a la papelera. */
  eliminada_en?: string | null;
}

const plegar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' });

export function ListaDeBases({ filas: activas, papelera = [], esProveedor, paraFormular = false }: { filas: FilaDeBases[]; papelera?: FilaDeBases[]; esProveedor: boolean; /** Se llegó desde «Nueva formulación». */ paraFormular?: boolean }) {
  const [enPapelera, setEnPapelera] = useState(false);
  const filas = enPapelera ? papelera : activas;
  const [buscar, setBuscar] = useState('');
  const [nueva, setNueva] = useState(false);
  const visibles = useMemo(() => {
    const q = plegar(buscar.trim());
    return filas.filter((f) => !q || plegar(`${f.title} ${f.estandar ?? ''}`).includes(q));
  }, [filas, buscar]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-700 dark:text-brand-400">Revisión documental</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Evaluación de bases</h1>
          <p className="mt-1.5 text-[15px] text-muted-foreground">
            Compara las bases del procedimiento, revisa las diferencias y decide qué {esProveedor ? 'consultar u observar' : 'corregir antes de publicar'}.
          </p>
        </div>
        <div className="flex shrink-0 items-end gap-5">
          <Companero pose={ROBOT_DE.evaluarBases} alto={148} prioridad className="hidden sm:inline-flex" />
          <Button size="lg" onClick={() => setNueva(true)}>
            <Plus className="h-4 w-4" /> Evaluar bases
          </Button>
        </div>
      </header>

      {/* La formulación empieza en la evaluación de las bases (César, doc 29, 21/12/2026). */}
      {paraFormular && (
        <p className="rounded-xl border border-brand-200 bg-brand-50/70 px-5 py-4 text-[14px] leading-relaxed text-brand-900 dark:border-brand-900 dark:bg-brand-950/40 dark:text-brand-100">
          <strong>Vas a formular consultas y observaciones.</strong> Evalúa las bases, o abre una evaluación que ya tengas, elige los hallazgos en «Formular consultas u observaciones» y llévalos a tu pliego. Los datos y las bases se reutilizan.
        </p>
      )}

      <div className="grid gap-px overflow-hidden rounded-xl border border-brand-200 bg-brand-200 sm:grid-cols-3 dark:border-brand-900 dark:bg-brand-900">
        {[
          ['Confirma la referencia', 'Comprueba el tipo de procedimiento y la bases estándar con que se cotejan.'],
          ['Compara los textos', 'Revisa cada diferencia en su capítulo, numeral y página.'],
          ['Prepara tu siguiente paso', esProveedor ? 'Selecciona los hallazgos para tu pliego de consultas u observaciones.' : 'Descarga la matriz con lo que conviene corregir antes de publicar.'],
        ].map(([t, d]) => (
          <div key={t} className="bg-brand-50/80 px-5 py-4 dark:bg-brand-950/30">
            <p className="text-[14px] font-semibold">{t}</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{d}</p>
          </div>
        ))}
      </div>

      <section aria-labelledby="mis-evaluaciones-bases" className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="mis-evaluaciones-bases" className="text-lg font-semibold">
              {enPapelera ? 'Papelera' : 'Mis evaluaciones'}
            </h2>
            <p className="text-[13px] text-muted-foreground">
              {filas.length} {filas.length === 1 ? 'evaluación' : 'evaluaciones'}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button variant="outline" className="h-10" aria-pressed={enPapelera} onClick={() => setEnPapelera((v) => !v)}>
              {enPapelera ? (
                'Ver activas'
              ) : (
                <>
                  <Trash2 className="h-4 w-4" /> Papelera ({papelera.length})
                </>
              )}
            </Button>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre o procedimiento" className="h-10 w-full pl-9 sm:w-72" aria-label="Buscar evaluación de bases" />
            </div>
          </div>
        </div>

        {visibles.length > 0 ? (
          <ul className="space-y-2.5">
            {visibles.map((f) => (
              <li key={f.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-[12px] text-muted-foreground">{f.estandar ?? (f.status === 'done' ? 'Bases estándar por confirmar' : 'Evaluando las bases')}</p>
                  {enPapelera ? (
                    <p className="truncate text-[15px] font-semibold">{f.title}</p>
                  ) : (
                    <Link href={`/evaluar/bases/${f.id}`} className="block truncate text-[15px] font-semibold hover:underline">
                      {f.title}
                    </Link>
                  )}
                  <p className="text-[12.5px] text-muted-foreground">
                    {f.status === 'done' ? (
                      <>
                        {f.hallazgos ?? 0} {f.hallazgos === 1 ? 'hallazgo' : 'hallazgos'}
                        {f.criticos > 0 && ` (${f.criticos} ${f.criticos === 1 ? 'crítico' : 'críticos'})`} ·{' '}
                        {enPapelera && f.eliminada_en ? `${fechaDePapelera(f.eliminada_en, true)} · ${quedaEnPapelera(f.eliminada_en)}` : `Evaluada: ${fecha(f.completed_at ?? f.created_at)}`}
                      </>
                    ) : f.status === 'failed' ? (
                      <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
                        <AlertCircle className="h-3.5 w-3.5" /> No se completó · Creada: {fecha(f.created_at)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                        <Clock className="h-3.5 w-3.5" /> Evaluando · Creada: {fecha(f.created_at)}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {enPapelera ? (
                    <AccionesDePapelera id={f.id} titulo={f.title} />
                  ) : (
                    <>
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/evaluar/bases/${f.id}`}>{f.status === 'done' ? 'Abrir revisión' : 'Ver avance'}</Link>
                      </Button>
                      <EliminarEvaluacion id={f.id} titulo={f.title} recuperable={f.status === 'done'} />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border border-border bg-card px-5 py-12 text-center">
            <h3 className="text-[15px] font-semibold">{filas.length === 0 ? (enPapelera ? 'La papelera está vacía' : 'Aún no has evaluado ninguna base') : 'No encontramos evaluaciones con esa búsqueda'}</h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {filas.length > 0
                ? 'Prueba otro nombre.'
                : enPapelera
                  ? 'Las evaluaciones eliminadas podrán recuperarse aquí.'
                  : 'Sube las bases en PDF o Word: sabrás qué difiere del estándar y qué conviene consultar, observar o corregir.'}
            </p>
            {filas.length === 0 && !enPapelera && (
              <Button className="mt-4" onClick={() => setNueva(true)}>
                <Plus className="h-4 w-4" /> Evaluar bases
              </Button>
            )}
          </div>
        )}
      </section>

      <Dialog open={nueva} onOpenChange={setNueva}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Evaluar bases</DialogTitle>
            <DialogDescription>Sube las bases del procedimiento en PDF o Word. A-LexIA detecta la bases estándar y la puedes corregir después.</DialogDescription>
          </DialogHeader>
          <BasesWizard enDialogo />
        </DialogContent>
      </Dialog>
    </div>
  );
}
