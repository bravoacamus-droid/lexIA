'use client';

import { useState, type ReactNode } from 'react';
import { ArrowRight, CircleHelp, FileText, Info, Lightbulb, Sparkles, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { preguntaDelEncargo } from '@/lib/generadores/consultoria-de-obra';
import {
  DETALLE_DE_VIA,
  NOMBRE_DE_OBJETO,
  NOMBRE_DE_VIA,
  objetosDe,
  tipoPorId,
  tiposDe,
  VIAS,
  type Objeto,
  type Via,
} from '@/lib/generadores/rutas';
import { tipoDe, type Clasificacion } from '@/lib/generadores/clasificar';
import { alertasDeRuta, type AlertaDeRuta } from '@/lib/generadores/fichas/reglas';
import type { Expediente } from '@/lib/generadores/fichas/tipos';
import { cn } from '@/lib/utils';
import { DialogoDeVias, DialogoIdentificar } from './dialogos';
import { ASPECTO_DE_VIA, ICONO_DE_OBJETO, Nota, Opcion, Panel } from './piezas';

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
  const destino = a.propone && (a.propone.tipo ? tipoPorId(a.propone.tipo)!.nombre : NOMBRE_DE_VIA[a.propone.via]);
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
  const objeto = ex.objeto && objetosDe(via).includes(ex.objeto) ? ex.objeto : null;
  return { via, objeto, tipo: tipo ?? tipoDe(ex.que, via, objeto) };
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
  const alertas = alertasDeRuta(ex).filter((a) => a.paso === 'clasificacion');

  const elegirVia = (via: Via) => {
    onCambio(cambioDeVia(ex, via));
    onRazones([]);
    setVias(false);
  };
  const elegirObjeto = (objeto: Objeto) => {
    onCambio({ objeto, tipo: tipoDe(ex.que, ex.via, objeto) });
    onRazones([]);
  };
  const aplicar = (datos: { que: string; monto: string }, c: Clasificacion) => {
    onCambio({ ...datos, via: c.via, objeto: c.objeto, tipo: c.tipo });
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
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {objetosDe(ex.via).map((o) => {
            const Icono = ICONO_DE_OBJETO[o];
            return (
              <Opcion
                key={o}
                elegida={ex.objeto === o}
                onElegir={() => elegirObjeto(o)}
                titulo={NOMBRE_DE_OBJETO[o]}
                icono={<Icono className="h-5 w-5 shrink-0 text-brand-600 dark:text-brand-400" />}
              />
            );
          })}
        </div>
        {ex.via === 'menor' && (
          <p className="mt-2 text-[13px] text-muted-foreground">
            Para obras no hay formato de contrato menor: usa un procedimiento de selección o consulta a la DEC.
          </p>
        )}
      </div>

      {ex.via && ex.objeto ? (
        <div role="radiogroup" aria-labelledby="titulo-tipo">
          <h3 id="titulo-tipo" className="mb-3 text-base font-semibold">
            Tipo de requerimiento
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {tiposDe(ex.via, ex.objeto).map((t) => (
              <Opcion key={t.id} elegida={ex.tipo === t.id} onElegir={() => onCambio({ tipo: t.id })} titulo={t.nombre} detalle={t.detalle} />
            ))}
          </div>
        </div>
      ) : (
        <p className="text-[13.5px] text-muted-foreground">Elige la vía y el objeto para ver los tipos de requerimiento.</p>
      )}

      {tipo && (
        <Nota icono={FileText}>
          <p className="font-semibold">{tipo.documento}</p>
          <p className="text-muted-foreground">{preguntaDelEncargo(tipo, ex.que).control}</p>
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
