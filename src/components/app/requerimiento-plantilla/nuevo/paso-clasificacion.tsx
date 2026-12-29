'use client';

import { useState, type ReactNode } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, Circle, CircleHelp, FileText, Info, Lightbulb, Sparkles, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { avisoDeObjetoEnVia, objetoEnVia, prestacionDe, prestacionesDe, prestacionPorId } from '@/lib/generadores/prestaciones';
import {
  DETALLE_DE_VIA,
  NOMBRE_DE_OBJETO,
  NOMBRE_DE_VIA,
  objetosDe,
  OBJETOS,
  tipoPorId,
  VIAS,
  type Objeto,
  type Via,
} from '@/lib/generadores/rutas';
import { proponerTipo, type Clasificacion } from '@/lib/generadores/clasificar';
import { alertasDeRuta, avisoDeEquipamientoMedico, type AlertaDeRuta } from '@/lib/generadores/fichas/reglas';
import type { Expediente } from '@/lib/generadores/fichas/tipos';
import { cn } from '@/lib/utils';
import { DialogoDeVias, DialogoIdentificar } from './dialogos';
import { ASPECTO_DE_VIA, ICONO_DE_OBJETO, Nota, Opcion, Panel, TINTA_DE_OBJETO } from './piezas';

/** Un aviso de ruta, con su botón para aplicar lo que propone. */
export function AvisoDeRuta({
  alerta: a,
  onProponer,
  children,
}: {
  alerta: AlertaDeRuta;
  onProponer?: (p: NonNullable<AlertaDeRuta['propone']>) => void;
  children?: ReactNode;
}) {
  const destino = a.propone && (a.propone.nombre ?? (a.propone.tipo ? tipoPorId(a.propone.tipo)!.nombre : NOMBRE_DE_VIA[a.propone.via]));
  return (
    <Nota icono={a.nivel === 'aviso' ? Info : TriangleAlert} tono={a.nivel === 'critico' ? 'rojo' : a.nivel === 'alto' ? 'ambar' : 'azul'}>
      <p className="font-semibold">{a.titulo}</p>
      <p>{a.texto}</p>
      {a.norma && <p className="mt-0.5 text-xs opacity-75">{a.norma}</p>}
      {destino && onProponer && (
        <Button size="sm" variant="outline" className="mt-2 text-foreground" onClick={() => onProponer(a.propone!)}>
          Cambiar a {destino.toLowerCase()}
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      )}
      {children}
    </Nota>
  );
}

/** Cambiar de vía conserva el objeto si esa vía lo tiene, y propone el tipo. */
export function cambioDeVia(ex: Expediente, via: Via, tipo?: string): Partial<Expediente> {
  if (tipo) return { via, objeto: tipoPorId(tipo)!.objeto, tipo, prestacion: prestacionDe(ex.que, tipo) };
  const objeto = objetoEnVia(ex.objeto, via);
  // La que ya se eligió se conserva si la vía la tiene.
  const misma = prestacionesDe(via, objeto).find((x) => x.id === ex.prestacion);
  return { via, objeto, ...(misma ? { tipo: misma.tipo, prestacion: misma.id } : proponerTipo(ex.que, via, objeto)) };
}

export function PasoClasificacion({
  expediente: ex,
  onCambio,
  razones,
  onRazones,
}: {
  expediente: Expediente;
  onCambio: (c: Partial<Expediente>) => void;
  /** Por qué se propuso lo que está marcado, si lo propuso A-LexIA. */
  razones: string[];
  onRazones: (r: string[]) => void;
}) {
  const [vias, setVias] = useState(false);
  const [identificar, setIdentificar] = useState(false);
  const tipo = tipoPorId(ex.tipo);
  const prestacion = prestacionPorId(ex.prestacion);
  const opciones = prestacionesDe(ex.via, ex.objeto);
  const equipo = avisoDeEquipamientoMedico(ex);
  const alertas = [...(equipo ? [equipo] : []), ...alertasDeRuta(ex).filter((a) => a.paso === 'clasificacion')];

  const elegirVia = (via: Via) => {
    const cambio = avisoDeObjetoEnVia(ex.objeto, via);
    onCambio(cambioDeVia(ex, via));
    onRazones(cambio ? [cambio] : []);
    setVias(false);
  };
  const elegirObjeto = (objeto: Objeto) => {
    onCambio({ objeto, ...proponerTipo(ex.que, ex.via, objeto) });
    onRazones([]);
  };
  const aplicar = (datos: { que: string; monto: string }, c: Clasificacion) => {
    onCambio({ ...datos, via: c.via, objeto: c.objeto, tipo: c.tipo, prestacion: c.prestacion });
    onRazones(razonesOAviso(c));
    setIdentificar(false);
  };

  return (
    <Panel className="space-y-7">
      <header>
        <h2 className="text-xl font-bold tracking-tight">Clasifica tu contratación</h2>
        <p className="mt-1 text-[14.5px] text-muted-foreground">
          Puedes ajustar la vía en cualquier momento. La DEC confirmará la ruta que corresponda.
        </p>
      </header>

      {razones.length > 0 && (
        <Nota icono={Lightbulb}>
          <p className="font-semibold">A-LexIA propone esto. Confírmalo o cámbialo.</p>
          <ul className="mt-1 space-y-0.5 text-muted-foreground">
            {razones.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </Nota>
      )}

      <div role="radiogroup" aria-labelledby="titulo-via">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 id="titulo-via" className="text-base font-semibold">
            Vía de contratación
          </h3>
          <Button variant="link" size="sm" className="h-auto px-0 text-[13.5px]" onClick={() => setVias(true)}>
            <CircleHelp className="h-4 w-4" />
            ¿Cuál elegir?
          </Button>
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          {VIAS.map((v) => {
            const a = ASPECTO_DE_VIA[v];
            return (
              <Opcion
                key={v}
                elegida={ex.via === v}
                onElegir={() => elegirVia(v)}
                titulo={NOMBRE_DE_VIA[v]}
                detalle={DETALLE_DE_VIA[v]}
                icono={
                  <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', a.suave)}>
                    <a.icono className={cn('h-5 w-5', a.tinta)} />
                  </span>
                }
              />
            );
          })}
        </div>
      </div>

      <div role="radiogroup" aria-labelledby="titulo-objeto">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 id="titulo-objeto" className="text-base font-semibold">
            Objeto de contratación
          </h3>
          <Button variant="link" size="sm" className="h-auto px-0 text-[13.5px]" onClick={() => setIdentificar(true)}>
            <Sparkles className="h-4 w-4" />
            Ayúdame a identificarlo
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {OBJETOS.map((o) => {
            const Icono = ICONO_DE_OBJETO[o];
            const elegida = ex.objeto === o;
            const hay = objetosDe(ex.via).includes(o);
            return (
              <button
                key={o}
                type="button"
                role="radio"
                aria-checked={elegida}
                disabled={!hay}
                title={hay ? undefined : `No hay formato para ${NOMBRE_DE_VIA[ex.via!].toLowerCase()}`}
                onClick={() => elegirObjeto(o)}
                className={cn(
                  'relative flex flex-col items-center gap-3 rounded-xl border px-3 pb-4 pt-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45',
                  elegida
                    ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600 dark:border-brand-500 dark:bg-brand-950/50 dark:ring-brand-500'
                    : 'border-border bg-background enabled:hover:border-brand-300 dark:enabled:hover:border-brand-700',
                )}
              >
                <span className="absolute right-2.5 top-2.5">
                  {elegida ? <CheckCircle2 className="h-[18px] w-[18px] text-brand-600 dark:text-brand-400" /> : <Circle className="h-[18px] w-[18px] text-muted-foreground/40" />}
                </span>
                <span className={cn('flex h-11 w-11 items-center justify-center rounded-xl', TINTA_DE_OBJETO[o], elegida && 'bg-white dark:bg-brand-900')}>
                  <Icono className="h-[22px] w-[22px]" />
                </span>
                <span className={cn('text-[14px] font-semibold leading-snug', elegida && 'text-brand-700 dark:text-brand-300')}>{NOMBRE_DE_OBJETO[o]}</span>
              </button>
            );
          })}
        </div>
        {ex.via === 'menor' && (
          <p className="mt-2 text-[13px] text-muted-foreground">
            Para obras no hay formato de contrato menor: usa un procedimiento de selección o consulta a la DEC.
          </p>
        )}
      </div>

      <div>
        <label htmlFor="tipo-de-requerimiento" className="mb-3 block text-base font-semibold">
          Tipo de requerimiento
        </label>
        <div className="relative">
        <FileText className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-brand-600 dark:text-brand-400" />
        <select
          id="tipo-de-requerimiento"
          value={ex.prestacion ?? ''}
          disabled={opciones.length === 0}
          onChange={(e) => {
            const p = prestacionPorId(e.target.value);
            onCambio({ prestacion: p?.id ?? null, tipo: p?.tipo ?? null });
          }}
          className="h-12 w-full appearance-none truncate rounded-xl border border-input bg-background pl-11 pr-11 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-secondary/50 disabled:text-muted-foreground"
        >
          <option value="">{opciones.length === 0 ? 'Selecciona la vía y el objeto para ver las opciones' : 'Selecciona el tipo de requerimiento'}</option>
          {opciones.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>

      {tipo && prestacion && (
        <Nota icono={FileText}>
          <p className="font-semibold">{tipo.documento}</p>
          <p className="text-muted-foreground">{prestacion.cuidado}</p>
        </Nota>
      )}

      {alertas.map((a) => (
        <AvisoDeRuta key={`${a.control}-${a.titulo}`} alerta={a} onProponer={(p) => onCambio(cambioDeVia(ex, p.via, p.tipo))} />
      ))}

      <DialogoDeVias abierto={vias} onCerrar={() => setVias(false)} onElegir={elegirVia} />
      <DialogoIdentificar
        abierto={identificar}
        inicial={{ que: ex.que, monto: ex.monto }}
        via={ex.via}
        onCerrar={() => setIdentificar(false)}
        onListo={aplicar}
      />
    </Panel>
  );
}

export const razonesOAviso = (c: Clasificacion): string[] =>
  c.objeto
    ? c.razones
    : [...c.razones, 'No se reconoce el objeto por lo que escribiste: elígelo abajo. Se puede cambiar después.'];
