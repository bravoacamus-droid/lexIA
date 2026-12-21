'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { FileText, MessagesSquare, Plus, ArrowRight, ArrowLeft, Loader2, Trash2, Upload } from 'lucide-react';
import { AccionesDePapelera, type PapeleraDe } from '@/components/app/evaluator/acciones-de-papelera';
import { MoverAPapelera } from '@/components/app/papelera/mover-a-papelera';
import { quedaEnPapelera } from '@/lib/evaluacion/plazo-papelera';

const PAPELERA: PapeleraDe = {
  restaurar: (id) => `/api/consultas/pliegos/${id}/restaurar`,
  borrar: (id) => `/api/consultas/pliegos/${id}?definitivo=1`,
  restaurado: 'Pliego restaurado',
  borrado: 'Pliego borrado definitivamente',
  conSu: 'con todas sus consultas y observaciones',
};
import { Button } from '@/components/ui/button';
import { RelativeTime } from '@/components/ui/relative-time';
import { cn } from '@/lib/utils';
import { TarjetaDeHerramienta } from '@/components/app/seccion/piezas';

export interface FilaDePliego {
  id: string;
  cara: 'formulacion' | 'absolucion';
  procedimiento: string;
  numeroProcedimiento: string;
  entradas: number;
  actualizado: string;
  /** En la papelera desde (0096). */
  eliminadoEn?: string | null;
}

/**
 * La puerta del módulo: elegir de qué lado se trabaja y retomar lo
 * empezado. Las dos caras son el mismo documento visto desde el
 * participante y desde el comité, así que se abren desde el mismo sitio.
 */
export function ListadoDePliegos({
  pliegos: activos,
  papelera = [],
  puedeAbsolver,
  puedeFormular,
}: {
  pliegos: FilaDePliego[];
  papelera?: FilaDePliego[];
  puedeAbsolver: boolean;
  puedeFormular: boolean;
}) {
  const router = useRouter();
  const [enPapelera, setEnPapelera] = useState(false);
  const pliegos = enPapelera ? papelera : activos;
  const [creando, setCreando] = useState<'formulacion' | 'absolucion' | null>(null);

  async function crear(cara: 'formulacion' | 'absolucion') {
    setCreando(cara);
    try {
      const res = await fetch('/api/consultas/pliegos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cara }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.detail ?? 'No se pudo crear');
      router.push(`/evaluar/consultas/${j.id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setCreando(null);
    }
  }

  /**
   * Cargar el Word de una formulación o de una absolución en vez de
   * transcribirlo (César, doc 29, 21/12/2026). Se lee por código.
   */
  const archivo = useRef<HTMLInputElement>(null);
  const [cargando, setCargando] = useState(false);
  async function cargar(f: File) {
    setCargando(true);
    try {
      const datos = new FormData();
      datos.append('archivo', f);
      const res = await fetch('/api/consultas/pliegos/importar', { method: 'POST', body: datos });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.detail ?? 'No se pudo cargar el Word');
      toast.success(`${j.filas} ${j.filas === 1 ? 'fila cargada' : 'filas cargadas'}`, {
        description: j.avisos?.length ? `${j.avisos.length} para revisar: ${j.avisos[0]}` : undefined,
      });
      router.push(`/evaluar/consultas/${j.id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setCargando(false);
    } finally {
      if (archivo.current) archivo.current.value = '';
    }
  }

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        {puedeFormular && (
          <button type="button" onClick={() => crear('formulacion')} className="text-left">
            <TarjetaDeHerramienta
              href="#"
              icono={FileText}
              familia="evaluar"
              titulo="Formular consultas y observaciones"
              descripcion="Prepara el escrito que se presenta a la entidad sobre las bases: referencia, sustento fáctico, sustento jurídico y solicitud."
              llamada={creando === 'formulacion' ? 'Creando…' : 'Empezar un escrito'}
              className="pointer-events-none"
            />
          </button>
        )}
        {puedeAbsolver && (
          <button type="button" onClick={() => crear('absolucion')} className="text-left">
            <TarjetaDeHerramienta
              href="#"
              icono={MessagesSquare}
              familia="evaluar"
              titulo="Absolver consultas y observaciones"
              descripcion="Responde como comité de selección: decisión, fundamentos con su norma y qué se incorpora a las bases integradas."
              llamada={creando === 'absolucion' ? 'Creando…' : 'Empezar una absolución'}
              className="pointer-events-none"
            />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5">
        <div className="space-y-1 text-[13px] leading-relaxed text-muted-foreground">
          <p>¿Ya tienes el Word con la tabla de consultas y observaciones, o el de la absolución? Cárgalo y las filas se crean solas.</p>
          {puedeFormular && (
            // Lo que se consulta u observa sale de la evaluación de bases
            // (César, doc 29, 21/12/2026): desde su resultado se eligen los
            // hallazgos y el pliego nace con el escrito en borrador.
            <p>
              ¿Vas a formular sobre unas bases?{' '}
              <Link href="/evaluar/bases" className="font-medium text-evaluar-600 underline-offset-2 hover:underline dark:text-evaluar-300">
                Evalúalas primero
              </Link>{' '}
              y lleva los hallazgos a tu pliego con «Formular consultas u observaciones».
            </p>
          )}
        </div>
        <input
          ref={archivo}
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void cargar(f);
          }}
        />
        <Button variant="outline" className="ml-auto" disabled={cargando} onClick={() => archivo.current?.click()}>
          {cargando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          Cargar un Word
        </Button>
      </div>

      {(pliegos.length > 0 || enPapelera) && (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <header className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[15px] font-bold tracking-tight">{enPapelera ? 'Papelera' : 'Continuar donde lo dejaste'}</h2>
            {creando && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
            {(papelera.length > 0 || enPapelera) && (
              <BotonDePapelera enPapelera={enPapelera} cuantos={papelera.length} alCambiar={() => setEnPapelera((v) => !v)} />
            )}
          </header>
          {enPapelera && pliegos.length === 0 && <p className="mt-3 text-[13px] text-muted-foreground">La papelera está vacía.</p>}
          <ul className="mt-3 space-y-2">
            {pliegos.map((p) => (
              <li key={p.id} className="flex items-center gap-1.5">
                <Link
                  href={`/evaluar/consultas/${p.id}`}
                  className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-border bg-secondary/30 px-3.5 py-3 transition-colors hover:border-evaluar-300 hover:bg-evaluar-50/60 dark:hover:border-evaluar-800 dark:hover:bg-evaluar-900/20"
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-evaluar-500/12">
                    {p.cara === 'absolucion' ? (
                      <MessagesSquare className="h-4 w-4 text-evaluar-600 dark:text-evaluar-400" />
                    ) : (
                      <FileText className="h-4 w-4 text-evaluar-600 dark:text-evaluar-400" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold">
                      {p.procedimiento || 'Procedimiento sin nombre'}
                      {p.numeroProcedimiento && ` · N° ${p.numeroProcedimiento}`}
                    </span>
                    <span className="block text-[11.5px] text-muted-foreground">
                      {p.cara === 'absolucion' ? 'Absolución' : 'Formulación'} ·{' '}
                      {p.entradas} {p.entradas === 1 ? 'solicitud' : 'solicitudes'} ·{' '}
                      {enPapelera && p.eliminadoEn ? (
                        quedaEnPapelera(p.eliminadoEn)
                      ) : (
                        <>
                          editado <RelativeTime date={p.actualizado} />
                        </>
                      )}
                    </span>
                  </span>
                  <ArrowRight
                    className={cn(
                      'h-4 w-4 shrink-0 text-evaluar-500 transition-transform',
                      'group-hover:translate-x-0.5',
                    )}
                  />
                </Link>
                {enPapelera ? (
                  <AccionesDePapelera id={p.id} titulo={p.procedimiento || 'Procedimiento sin nombre'} de={PAPELERA} />
                ) : (
                  <MoverAPapelera url={`/api/consultas/pliegos/${p.id}`} titulo={p.procedimiento || 'Procedimiento sin nombre'} incluidos="sus consultas y observaciones" />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {activos.length === 0 && papelera.length > 0 && !enPapelera && (
        <p className="text-right">
          <BotonDePapelera enPapelera={false} cuantos={papelera.length} alCambiar={() => setEnPapelera(true)} />
        </p>
      )}

      {activos.length === 0 && !enPapelera && (
        <p className="rounded-2xl border border-dashed border-border px-5 py-10 text-center text-[13.5px] text-muted-foreground">
          <Plus className="mx-auto mb-2 h-5 w-5" />
          Todavía no has empezado ninguno. Elige arriba de qué lado trabajas.
        </p>
      )}
    </>
  );
}

function BotonDePapelera({ enPapelera, cuantos, alCambiar }: { enPapelera: boolean; cuantos: number; alCambiar: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={enPapelera}
      onClick={alCambiar}
      className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-[12px] font-medium hover:bg-secondary"
    >
      {enPapelera ? (
        <>
          <ArrowLeft className="h-3.5 w-3.5" /> Activos
        </>
      ) : (
        <>
          <Trash2 className="h-3.5 w-3.5" /> Papelera ({cuantos})
        </>
      )}
    </button>
  );
}
