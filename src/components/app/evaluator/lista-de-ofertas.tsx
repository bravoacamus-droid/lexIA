'use client';

/**
 * «Evaluación de ofertas»: la entrada, con la forma del prototipo de César
 * (alexia-evaluacion-ofertas, 12/12/2026): la banda con el compañero y los
 * tres accesos (nueva evaluación, rutas y expediente de ejemplo) y «Mis
 * evaluaciones». Se añade el buscador, el resultado de cada una sin
 * abrirla y la papelera.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { Companero } from '@/components/marca/companero';
import { ROBOT_DE } from '@/components/marca/robots';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { fechaDePapelera, quedaEnPapelera } from '@/lib/evaluacion/plazo-papelera';
import { AccionesDePapelera } from './acciones-de-papelera';
import { EliminarEvaluacion } from './eliminar-evaluacion';

export interface FilaDeOfertas {
  id: string;
  title: string;
  status: 'pending' | 'processing' | 'done' | 'failed';
  created_at: string;
  completed_at: string | null;
  ofertas: number;
  /** Entidad y número de procedimiento, cuando ya se leyeron. */
  procedimiento: string | null;
  /** «Propuesta: X», «Empate entre 2», «Desierto». */
  resultado: string | null;
  eliminada_en?: string | null;
}

const plegar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Lima' });

export function ListaDeOfertas({ filas: activas, papelera }: { filas: FilaDeOfertas[]; papelera: FilaDeOfertas[] }) {
  const [enPapelera, setEnPapelera] = useState(false);
  const [buscar, setBuscar] = useState('');
  const filas = enPapelera ? papelera : activas;
  const visibles = useMemo(() => {
    const q = plegar(buscar.trim());
    return filas.filter((f) => !q || plegar(`${f.title} ${f.procedimiento ?? ''} ${f.resultado ?? ''}`).includes(q));
  }, [filas, buscar]);

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-noche-950 via-noche-900 to-noche-700 text-white">
        <div className="flex items-center gap-8 px-6 py-8 sm:px-10 sm:py-10">
          <div className="min-w-0 flex-1">
            <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-[2.6rem] sm:leading-[1.08]">Evaluación de ofertas</h1>
            <p className="mt-3 max-w-[48ch] text-pretty text-[15.5px] leading-relaxed text-white/80">Revisa cada oferta frente a las Bases y encuentra el folio que sustenta cada resultado, de la admisión a la buena pro.</p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button asChild size="lg">
                <Link href="/evaluador/nuevo">
                  <Plus className="h-4 w-4" /> Nueva evaluación
                </Link>
              </Button>
              <Button asChild size="lg" className="bg-white/10 text-white hover:bg-white/20 dark:bg-white/10 dark:hover:bg-white/20">
                <Link href="/evaluador/rutas">Rutas de evaluación</Link>
              </Button>
              <Button asChild size="lg" className="bg-white/10 text-white hover:bg-white/20 dark:bg-white/10 dark:hover:bg-white/20">
                <Link href="/evaluador/ejemplo">Ver un expediente de ejemplo</Link>
              </Button>
            </div>
          </div>
          <div className="hidden shrink-0 md:block">
            <Companero pose={ROBOT_DE.evaluarOfertas} alto={216} prioridad />
          </div>
        </div>
      </section>

      <section aria-labelledby="mis-evaluaciones" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="mis-evaluaciones" className="text-xl font-semibold tracking-tight">
              {enPapelera ? 'Papelera' : 'Mis evaluaciones'}
            </h2>
            <p className="mt-0.5 text-[14px] text-muted-foreground">{enPapelera ? 'Puedes restaurarlas con todo su expediente.' : 'Abre un expediente para retomar la revisión.'}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            {(activas.length > 0 || papelera.length > 0) && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre, entidad o postor" aria-label="Buscar evaluación de ofertas" className="h-10 w-full pl-9 sm:w-80" />
              </div>
            )}
            {(papelera.length > 0 || enPapelera) && (
              <Button variant="outline" className="h-10" aria-pressed={enPapelera} onClick={() => setEnPapelera((v) => !v)}>
                {enPapelera ? (
                  'Ver activas'
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" /> Papelera ({papelera.length})
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        {visibles.length > 0 ? (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
            {visibles.map((f) => (
              <li key={f.id} className="relative flex flex-col gap-3 px-5 py-4 transition-colors focus-within:bg-secondary/40 hover:bg-secondary/40 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <div className="min-w-0 flex-1">
                  {enPapelera ? (
                    <p className="text-pretty text-[15.5px] font-semibold leading-snug">{f.title}</p>
                  ) : (
                    // El enlace cubre la fila; los botones van por encima.
                    <Link href={`/evaluador/${f.id}`} className="block text-pretty text-[15.5px] font-semibold leading-snug after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
                      {f.title}
                    </Link>
                  )}
                  <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                    {[
                      f.procedimiento,
                      `${f.ofertas} ${f.ofertas === 1 ? 'oferta' : 'ofertas'}`,
                      enPapelera && f.eliminada_en ? `${fechaDePapelera(f.eliminada_en, true)} · ${quedaEnPapelera(f.eliminada_en)}` : fecha(f.completed_at ?? f.created_at),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="flex shrink-0 items-center justify-between gap-3">
                  <Estado fila={f} />
                  <div className="relative z-[1] flex items-center gap-1">{enPapelera ? <AccionesDePapelera id={f.id} titulo={f.title} /> : <EliminarEvaluacion id={f.id} titulo={f.title} recuperable={f.status === 'done'} />}</div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
            <h3 className="text-[16px] font-semibold">{filas.length ? 'Ninguna evaluación coincide con la búsqueda' : enPapelera ? 'La papelera está vacía' : 'Todavía no has evaluado ofertas'}</h3>
            <p className="mx-auto mt-1.5 max-w-[52ch] text-pretty text-[14px] leading-relaxed text-muted-foreground">
              {filas.length ? 'Prueba con otro nombre.' : enPapelera ? 'Lo que elimines se podrá recuperar desde aquí.' : 'Sube las Bases Integradas y las ofertas en PDF. Si prefieres ver antes cómo queda, recorre el expediente de ejemplo.'}
            </p>
            {!filas.length && !enPapelera && (
              <Button asChild className="mt-5">
                <Link href="/evaluador/nuevo">
                  <Plus className="h-4 w-4" /> Nueva evaluación
                </Link>
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function Estado({ fila: f }: { fila: FilaDeOfertas }) {
  if (f.status === 'done') {
    return (
      <span className="flex max-w-[280px] items-center gap-2 text-[13.5px] font-medium">
        <span className="line-clamp-2 text-pretty">{f.resultado ?? 'Evaluación terminada'}</span>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </span>
    );
  }
  if (f.status === 'failed') return <span className="text-[13.5px] font-medium text-red-700 dark:text-red-400">No se completó</span>;
  return (
    <span className="flex items-center gap-2 text-[13.5px] font-medium text-amber-800 dark:text-amber-300">
      <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> Evaluando
    </span>
  );
}
