'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { FileText, MessagesSquare, Plus, ArrowRight, ArrowLeft, Loader2, Trash2, Upload } from 'lucide-react';
import { AccionesDePapelera, type PapeleraDe } from '@/components/app/evaluator/acciones-de-papelera';
import { MoverAPapelera } from '@/components/app/papelera/mover-a-papelera';
import { fechaDePapelera, quedaEnPapelera } from '@/lib/evaluacion/plazo-papelera';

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
import { AbrirSeace } from './abrir-seace';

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
   * Cargar el Word de una formulación o de una absolución, o el Excel del
   * SEACE, en vez de transcribirlo (César, docs 29 y 30). Se lee por código.
   */
  const archivo = useRef<HTMLInputElement>(null);
  const [cargando, setCargando] = useState(false);
  async function cargar(f: File) {
    setCargando(true);
    try {
      const datos = new FormData();
      datos.append('archivo', f);
      // El Excel del SEACE trae lo de todos los participantes: es para
      // absolver, salvo que la persona solo formule.
      if (!puedeAbsolver) datos.append('cara', 'formulacion');
      else if (!puedeFormular) datos.append('cara', 'absolucion');
      const res = await fetch('/api/consultas/pliegos/importar', { method: 'POST', body: datos });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.detail ?? 'No se pudo cargar el archivo');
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

  const caras = (['formulacion', 'absolucion'] as const).filter((c) => (c === 'formulacion' ? puedeFormular : puedeAbsolver) || pliegos.some((p) => p.cara === c));

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5">
        <div className="min-w-0 flex-1 basis-80 space-y-1 text-[13px] leading-relaxed text-muted-foreground">
          <p>
            ¿Ya tienes el Excel que se descarga del SEACE, o el Word de las consultas o de la absolución? Cárgalo y las filas se crean solas, con su numeración.
          </p>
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
          accept=".docx,.xls,.xlsx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void cargar(f);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={cargando} onClick={() => archivo.current?.click()}>
            {cargando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Cargar Excel o Word
          </Button>
          <AbrirSeace />
        </div>
      </div>

      {(papelera.length > 0 || enPapelera) && (
        <div className="flex items-center">
          {enPapelera && <h2 className="text-[15px] font-bold tracking-tight">Papelera</h2>}
          <BotonDePapelera enPapelera={enPapelera} cuantos={papelera.length} alCambiar={() => setEnPapelera((v) => !v)} />
        </div>
      )}

      {/* Un panel por documento. César, doc 30, pregunta 9 (22/12/2026): las
          formulaciones y las absoluciones salían combinadas en una lista, y
          pidió que «se pueda distinguir entre uno u otro con mucha facilidad». */}
      <div className={cn('grid items-start gap-5', caras.length > 1 && 'lg:grid-cols-2')}>
        {caras.map((cara) => (
          <PanelDePliegos
            key={cara}
            cara={cara}
            pliegos={pliegos.filter((p) => p.cara === cara)}
            enPapelera={enPapelera}
            creando={creando === cara}
            alCrear={(cara === 'formulacion' ? puedeFormular : puedeAbsolver) ? () => void crear(cara) : undefined}
          />
        ))}
      </div>
    </>
  );
}

const CARA = {
  formulacion: {
    icono: FileText,
    titulo: 'Formulaciones',
    quien: 'Lo que presenta el participante',
    descripcion: 'El escrito con las consultas y observaciones a las bases: referencia, sustento fáctico, sustento jurídico y solicitud.',
    nuevo: 'Nueva formulación',
    vacio: 'Todavía no has formulado ninguna consulta u observación.',
    etiqueta: 'Formulación',
    borde: 'border-sky-200 dark:border-sky-900',
    cabecera: 'bg-sky-50 dark:bg-sky-950/40',
    tinte: 'bg-sky-600 text-white',
    texto: 'text-sky-800 dark:text-sky-200',
    fila: 'border-l-4 border-l-sky-500 hover:border-sky-300 hover:border-l-sky-600 dark:hover:border-sky-800',
  },
  absolucion: {
    icono: MessagesSquare,
    titulo: 'Absoluciones',
    quien: 'Lo que responde la entidad',
    descripcion: 'La respuesta a cada consulta y observación: decisión, fundamentos con su norma y lo que se incorpora a las bases integradas.',
    nuevo: 'Nueva absolución',
    vacio: 'Todavía no has absuelto ninguna consulta u observación.',
    etiqueta: 'Absolución',
    borde: 'border-emerald-200 dark:border-emerald-900',
    cabecera: 'bg-emerald-50 dark:bg-emerald-950/40',
    tinte: 'bg-emerald-600 text-white',
    texto: 'text-emerald-800 dark:text-emerald-200',
    fila: 'border-l-4 border-l-emerald-500 hover:border-emerald-300 hover:border-l-emerald-600 dark:hover:border-emerald-800',
  },
} as const;

function PanelDePliegos({
  cara,
  pliegos,
  enPapelera,
  creando,
  alCrear,
}: {
  cara: FilaDePliego['cara'];
  pliegos: FilaDePliego[];
  enPapelera: boolean;
  creando: boolean;
  alCrear?: () => void;
}) {
  const c = CARA[cara];
  const Icono = c.icono;
  return (
    <section aria-labelledby={`panel-${cara}`} className={cn('overflow-hidden rounded-2xl border bg-card shadow-soft', c.borde)}>
      <header className={cn('space-y-3 px-5 py-4', c.cabecera)}>
        <div className="flex items-start gap-3">
          <span className={cn('inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', c.tinte)}>
            <Icono className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={`panel-${cara}`} className="text-[17px] font-bold tracking-tight">
              {c.titulo} <span className="text-[13px] font-medium text-muted-foreground">({pliegos.length})</span>
            </h2>
            <p className={cn('text-[12.5px] font-semibold', c.texto)}>{c.quien}</p>
          </div>
        </div>
        <p className="text-[13px] leading-relaxed text-muted-foreground">{c.descripcion}</p>
        {alCrear && !enPapelera && (
          <Button onClick={alCrear} disabled={creando}>
            {creando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {c.nuevo}
          </Button>
        )}
      </header>
      {pliegos.length === 0 ? (
        <p className="px-5 py-9 text-center text-[13px] text-muted-foreground">{enPapelera ? 'Ninguna en la papelera.' : c.vacio}</p>
      ) : (
        <ul className="space-y-2 p-4">
          {pliegos.map((p) => (
            <li key={p.id} className="flex items-center gap-1.5">
              <Link href={`/evaluar/consultas/${p.id}`} className={cn('group flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-border bg-background px-3.5 py-3 transition-colors', c.fila)}>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[13.5px] font-semibold">
                    {p.procedimiento || 'Procedimiento sin nombre'}
                    {p.numeroProcedimiento && ` · N° ${p.numeroProcedimiento}`}
                  </span>
                  <span className="mt-0.5 block text-[12px] text-muted-foreground">
                    <span className={cn('font-semibold', c.texto)}>{c.etiqueta}</span> · {p.entradas} {p.entradas === 1 ? 'solicitud' : 'solicitudes'} ·{' '}
                    {enPapelera && p.eliminadoEn ? (
                      `${fechaDePapelera(p.eliminadoEn)} · ${quedaEnPapelera(p.eliminadoEn)}`
                    ) : (
                      <>
                        editado <RelativeTime date={p.actualizado} />
                      </>
                    )}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
              {enPapelera ? (
                <AccionesDePapelera id={p.id} titulo={p.procedimiento || 'Procedimiento sin nombre'} de={PAPELERA} />
              ) : (
                <MoverAPapelera url={`/api/consultas/pliegos/${p.id}`} titulo={p.procedimiento || 'Procedimiento sin nombre'} que="pliego" asociados="todas sus consultas y observaciones" />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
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
