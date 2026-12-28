'use client';

/**
 * El borrador como documento: se lee como saldrá en el Word, con lo que falta
 * resaltado, y cada apartado se edita en su sitio.
 *
 * Antes el borrador era el formato entero en forma de formulario: 86 casillas
 * y 30 000 píxeles de instrucciones para un servicio de limpieza. César lo dijo
 * el 15/12/2026 («sigue siendo manual, uno a uno, igual que hacerlo en un
 * papel») y el 28/12/2026 («a este módulo le falta mejorar bastante»): pedía
 * generar un documento y recibía un cuestionario.
 *
 * El texto sale de las mismas piezas que el Word (`ensamblador.ts`), así que lo
 * que se lee aquí es lo que se descarga.
 */
import { Fragment, useState, type ReactNode } from 'react';
import { Check, CornerDownRight, Lock, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Pieza } from '@/lib/documentos/piezas';
import { marcaDeLista, type TramoDelDocumento } from '@/lib/generadores/ensamblador';
import { queFalta } from '@/lib/generadores/huecos-en-el-texto';
import { anclaApartado } from '@/lib/generadores/indice';
import { cn } from '@/lib/utils';

/** Lo que un hueco sabe hacer en su apartado. */
interface EnSuApartado {
  /** Un dato corto se escribe ahí mismo; lo demás abre el apartado. */
  corto: (etiqueta: string) => boolean;
  abrir: (etiqueta: string) => void;
  /** `seguido`: se llegó con «Completar el siguiente», y al guardar se pasa al otro. */
  rellenar: (que: { etiqueta: string } | { marcador: string }, valor: string, seguido: boolean) => void;
}

/** Lo que falta, donde va. Pulsarlo deja escribirlo ahí o abre su apartado. */
function Pendiente({ etiqueta, marcador, en }: { etiqueta: string; marcador?: string; en: EnSuApartado }) {
  const [abierto, setAbierto] = useState<false | 'suelto' | 'seguido'>(false);
  const [valor, setValor] = useState('');
  const texto = etiqueta.charAt(0).toLowerCase() + etiqueta.slice(1);
  if (abierto) {
    return (
      <form
        className="my-1 inline-flex max-w-full flex-wrap items-center gap-1.5 align-middle"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valor.trim()) return;
          en.rellenar(marcador ? { marcador } : { etiqueta }, valor.trim(), abierto === 'seguido');
          setAbierto(false);
          setValor('');
        }}
      >
        <Input autoFocus value={valor} maxLength={600} onChange={(e) => setValor(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setAbierto(false)} aria-label={etiqueta} placeholder={etiqueta} className="h-8 w-72 max-w-full bg-background" />
        <Button type="submit" size="sm" className="h-8" disabled={!valor.trim()}>
          Poner
        </Button>
        <Button type="button" size="sm" variant="ghost" className="h-8" onClick={() => setAbierto(false)}>
          Cancelar
        </Button>
      </form>
    );
  }
  return (
    <button
      type="button"
      data-hueco={marcador ?? etiqueta}
      onClick={(e) => {
        if (marcador || en.corto(etiqueta)) setAbierto(e.nativeEvent.isTrusted ? 'suelto' : 'seguido');
        else en.abrir(etiqueta);
      }}
      className="mx-0.5 inline rounded bg-amber-100 px-1.5 py-0.5 text-left text-[0.93em] font-medium text-amber-900 underline decoration-amber-400 decoration-dotted underline-offset-4 hover:bg-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60"
    >
      Falta: {texto}
    </button>
  );
}

/** Negritas, cursivas y huecos dentro de una frase. */
function Texto({ children, en }: { children: string; en: EnSuApartado }) {
  const trozos = children.split(/(\*\*\[PENDIENTE: [^\]]+\]\*\*|\[Pendiente\b[^\]]*\]|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g);
  return (
    <>
      {trozos.map((t, i) => {
        const falta = t.match(/^\*\*\[PENDIENTE: ([^\]]+)\]\*\*$/);
        if (falta) return <Pendiente key={i} etiqueta={falta[1]} en={en} />;
        if (/^\[Pendiente\b/.test(t)) return <Pendiente key={i} etiqueta={queFalta(t)} marcador={t} en={en} />;
        if (/^\*\*[^*]+\*\*$/.test(t)) return <strong key={i}>{t.slice(2, -2)}</strong>;
        if (/^\*[^*]+\*$/.test(t)) return <em key={i}>{t.slice(1, -1)}</em>;
        return <Fragment key={i}>{t}</Fragment>;
      })}
    </>
  );
}

function PiezaEnPantalla({ p, en }: { p: Pieza; en: EnSuApartado }) {
  switch (p.clase) {
    case 'titulo':
      return <p className="font-semibold">{p.numero ? `${p.numero} ${p.texto}` : p.texto}</p>;
    case 'parrafo':
      return (
        <p className="whitespace-pre-line">
          {p.numero && <span className="mr-2">{p.numero}</span>}
          <Texto en={en}>{p.texto}</Texto>
        </p>
      );
    case 'campo':
      return (
        <p>
          <strong>{p.etiqueta}:</strong> {p.pendiente ? <Pendiente etiqueta={p.etiqueta} en={en} /> : <Texto en={en}>{p.valor}</Texto>}
        </p>
      );
    case 'pendiente':
      return (
        <p>
          <Pendiente etiqueta={p.etiqueta} en={en} />
        </p>
      );
    case 'nota':
      return <p className="border-l-2 border-border pl-3 text-[13px] italic text-muted-foreground">{p.texto}</p>;
    case 'lista':
      return (
        <div>
          {p.encabezado && (
            <p className="mb-1.5">
              <Texto en={en}>{p.encabezado}</Texto>
            </p>
          )}
          <ul className="space-y-1.5">
            {p.elementos.map((e, i) => (
              <li key={i} className="flex gap-2.5">
                <span className="shrink-0 tabular-nums text-muted-foreground">{p.marca === 'vineta' ? '•' : p.marca === 'ninguno' ? '' : marcaDeLista(p.marca, i + (p.desde ?? 0))}</span>
                <span className="min-w-0">
                  <Texto en={en}>{e}</Texto>
                </span>
              </li>
            ))}
          </ul>
        </div>
      );
    case 'datos':
      return (
        <dl className="overflow-hidden rounded-lg border border-border">
          {p.filas.map((f, i) => (
            <div key={i} className={cn('grid gap-x-4 gap-y-1 px-4 py-2.5 sm:grid-cols-[220px_minmax(0,1fr)]', i > 0 && 'border-t border-border')}>
              <dt className="text-[13.5px] font-semibold">{f.etiqueta}</dt>
              <dd>{f.pendiente ? <Pendiente etiqueta={f.etiqueta} en={en} /> : <Texto en={en}>{f.valor}</Texto>}</dd>
            </div>
          ))}
        </dl>
      );
    case 'tabla': {
      const filas = p.filas.filter((f) => f.some((c) => c.trim()));
      return (
        <div>
          {p.titulo && <p className="mb-1.5 font-semibold">{p.titulo}</p>}
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr className="bg-secondary/60 text-left">
                  {p.columnas.map((c, i) => (
                    <th key={i} className="border-b border-border px-3 py-2 font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((f, i) => (
                  <tr key={i} className="align-top">
                    {p.columnas.map((_, j) => (
                      <td key={j} className={cn('whitespace-pre-line px-3 py-2', i > 0 && 'border-t border-border')}>
                        {/* «Longitud | »: la fila trae su nombre y espera el dato. */}
                        {p.columnas.length === 2 && j === 1 && !(f[1] ?? '').trim() ? <Pendiente etiqueta={f[0]} en={en} /> : <Texto en={en}>{f[j] ?? ''}</Texto>}
                      </td>
                    ))}
                  </tr>
                ))}
                {filas.length === 0 && (
                  <tr>
                    <td colSpan={p.columnas.length} className="px-3 py-3">
                      <Pendiente etiqueta="Llenar este cuadro" en={en} />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      );
    }
    default:
      return null;
  }
}

export function DocumentoVivo({
  piezas,
  tramos,
  editando,
  editable,
  pendientes,
  controles,
  onEditar,
  corto,
  onPendiente,
  onRellenar,
  pie,
}: {
  piezas: Pieza[];
  tramos: TramoDelDocumento[];
  /** El apartado abierto para editar, o ninguno. */
  editando: string | null;
  /** Un apartado que solo trae el texto invariable del formato no se edita. */
  editable: (id: string) => boolean;
  /** Cuántos datos le faltan a cada apartado. */
  pendientes: Map<string, number>;
  /** Las casillas del apartado abierto: las mismas del formulario. */
  controles: (tramo: TramoDelDocumento) => ReactNode;
  onEditar: (id: string | null) => void;
  /** Si ese dato del apartado se escribe en una línea. */
  corto: (id: string, etiqueta: string) => boolean;
  onRellenar: (id: string, que: { etiqueta: string } | { marcador: string }, valor: string, seguido: boolean) => void;
  /** Se pulsó un hueco: en qué apartado y cuál. */
  onPendiente: (id: string, etiqueta: string) => void;
  /** Lo que va tras el último apartado: lo que quedó fuera y lo propio. */
  pie?: ReactNode;
}) {
  const portada = piezas.filter((p) => p.clase === 'titulo' && p.rol);
  return (
    <article className="rounded-2xl border border-border bg-card px-4 py-7 shadow-soft sm:px-10 sm:py-10" aria-label="Documento">
      <header className="mb-7 text-center">
        {portada.map((p, i) => p.clase === 'titulo' && <p key={i} className={cn('text-balance font-bold', i === 0 ? 'text-lg' : 'mt-1 text-[15px] text-muted-foreground')}>{p.texto}</p>)}
      </header>

      <div className="space-y-1 text-[14.5px] leading-relaxed">
        {tramos.map((t) => {
          const suyas = piezas.slice(t.desde, t.hasta);
          const titulo = t.conTitulo ? suyas[0] : null;
          const cuerpo = t.conTitulo ? suyas.slice(1) : suyas;
          const abierto = editando === t.id;
          const puede = editable(t.id);
          const faltan = pendientes.get(t.id) ?? 0;
          return (
            <section
              key={t.id}
              id={anclaApartado(t.id)}
              className={cn(
                'group/tramo relative -mx-3 scroll-mt-24 rounded-xl px-3 py-2.5 transition-colors sm:-mx-5 sm:px-5',
                abierto ? 'bg-brand-50/60 ring-1 ring-brand-300 dark:bg-brand-950/30 dark:ring-brand-800' : puede && 'hover:bg-secondary/50',
                t.nivel === 1 && 'pt-5',
              )}
            >
              <div className="flex min-h-8 items-start justify-between gap-3">
                {titulo?.clase === 'titulo' ? (
                  <h3 className={cn('min-w-0 text-pretty pt-1 font-bold', t.nivel === 1 ? 'text-[15.5px]' : 'text-[14.5px]')}>{titulo.numero ? `${titulo.numero} ${titulo.texto}` : titulo.texto}</h3>
                ) : (
                  <h3 className="pt-1 text-[13.5px] font-semibold text-muted-foreground">{t.titulo}</h3>
                )}
                {abierto ? (
                  <Button type="button" size="sm" className="h-8 shrink-0" onClick={() => onEditar(null)}>
                    <Check className="h-3.5 w-3.5" />
                    Listo
                  </Button>
                ) : puede ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={faltan > 0 ? 'outline' : 'ghost'}
                    className={cn('h-8 shrink-0', faltan === 0 && 'text-muted-foreground sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover/tramo:opacity-100')}
                    aria-label={`${faltan > 0 ? 'Completar' : 'Editar'} ${titulo?.clase === 'titulo' ? titulo.texto : t.titulo}`}
                    onClick={() => onEditar(t.id)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {faltan > 0 ? 'Completar' : 'Editar'}
                  </Button>
                ) : cuerpo.length > 0 ? (
                  <span className="hidden shrink-0 items-center gap-1 pt-1.5 text-[12px] text-muted-foreground opacity-0 transition-opacity group-hover/tramo:opacity-100 sm:inline-flex">
                    <Lock className="h-3 w-3" />
                    Texto del formato
                  </span>
                ) : null}
              </div>
              {abierto ? (
                <div className="mt-3">{controles(t)}</div>
              ) : (
                cuerpo.length > 0 && (
                  <div className="mt-2 space-y-3">
                    {cuerpo.map((p, i) => (
                      <PiezaEnPantalla
                        key={i}
                        p={p}
                        en={{ corto: (e) => corto(t.id, e), abrir: (e) => onPendiente(t.id, e), rellenar: (q, v, seguido) => onRellenar(t.id, q, v, seguido) }}
                      />
                    ))}
                  </div>
                )
              )}
            </section>
          );
        })}
      </div>
      {pie && <footer className="mt-8 border-t border-border pt-6">{pie}</footer>}
    </article>
  );
}

/** «Faltan 12 datos», con el salto al siguiente: el documento se completa sin buscar. */
export function BarraDePendientes({ total, siguiente, onSiguiente }: { total: number; siguiente: string | null; onSiguiente: () => void }) {
  return (
    <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-border bg-card/95 px-4 py-2.5 shadow-soft backdrop-blur" role="status">
      {total === 0 ? (
        <p className="flex items-center gap-2 text-[14px] font-medium">
          <Check className="h-4 w-4 text-generar-600 dark:text-generar-400" />
          El documento está completo. Léelo y pasa a la revisión.
        </p>
      ) : (
        <>
          <p className="min-w-0 text-[14px]">
            <strong className="tabular-nums">{total === 1 ? 'Falta 1 dato' : `Faltan ${total} datos`}</strong>
            {siguiente && <span className="text-muted-foreground"> · Sigue: {siguiente}</span>}
          </p>
          <Button type="button" size="sm" onClick={onSiguiente}>
            <CornerDownRight className="h-3.5 w-3.5" />
            Completar el siguiente
          </Button>
        </>
      )}
    </div>
  );
}
