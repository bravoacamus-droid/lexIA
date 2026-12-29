'use client';

/**
 * «Lo que falta»: la entrevista que pregunta solo lo pendiente, de una a tres
 * preguntas por turno (propuesta v4 de César, 14/12/2026, apartado 4).
 *
 * El orden y las preguntas salen de `generadores/entrevista-adaptativa.ts`,
 * que se recalcula con cada respuesta: lo que se llena aquí o en el borrador
 * deja de preguntarse. Lo que se aplaza con «Aún no lo sé» y los apartados
 * confirmados se recuerdan en este navegador, para reanudar sin repetir.
 */
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, CircleHelp, MessageCircleQuestion, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { Aviso, RespuestasRequerimiento } from '@/lib/generadores/ensamblador';
import type { PlantillaRequerimiento } from '@/lib/generadores/plantilla-tipos';
import {
  NOMBRE_DE_TEMA,
  entrevistaVacia,
  preguntasPendientes,
  turno,
  type EstadoDeEntrevista,
  type Pregunta,
} from '@/lib/generadores/entrevista-adaptativa';
import { orientar } from '@/lib/generadores/orientacion';

const clave = (id: string) => `lexia:entrevista:${id}`;

function leer(id: string): EstadoDeEntrevista {
  try {
    const x = JSON.parse(localStorage.getItem(clave(id)) ?? 'null');
    return x && Array.isArray(x.confirmados) && Array.isArray(x.aplazadas) ? x : entrevistaVacia();
  } catch {
    return entrevistaVacia();
  }
}

const TIPO: Record<Pregunta['tipo'], string> = {
  abierta: 'Abierta',
  cerrada: 'Elige una',
  mixta: 'Elige o escribe otra',
  documental: 'Con un documento',
  contraste: 'No cuadra',
};

function ComoAveriguarlo({ pregunta, onAplazar }: { pregunta: Pregunta; onAplazar: () => void }) {
  const o = orientar(pregunta);
  return (
    <div className="mt-3 rounded-lg bg-secondary/60 px-3.5 py-3 text-[13px] leading-relaxed" role="status">
      <p>
        <strong className="font-semibold">{pregunta.destino.clase === 'condicion' ? 'Cuándo va.' : 'Cómo averiguarlo.'}</strong> {o.averigua}
      </p>
      <p className="mt-1.5">
        <strong className="font-semibold">Qué cambia.</strong> {o.cambia}
      </p>
      <Button size="sm" variant="outline" className="mt-2.5" onClick={onAplazar}>
        Dejarlo para después
      </Button>
    </div>
  );
}

export function EntrevistaAdaptativa({
  id,
  plantilla,
  respuestas,
  avisos,
  onCampo,
  onOpcion,
  onCondicion,
  onTabla,
  onIr,
}: {
  id: string;
  plantilla: PlantillaRequerimiento;
  respuestas: RespuestasRequerimiento;
  avisos: Aviso[];
  onCampo: (k: string, v: string) => void;
  onOpcion: (k: string, v: string) => void;
  onCondicion: (k: string, v: boolean) => void;
  onTabla: (k: string, filas: string[][]) => void;
  onIr: (raiz: string, ancla: string) => void;
}) {
  const [estado, setEstado] = useState<EstadoDeEntrevista>(entrevistaVacia);
  const [cargado, setCargado] = useState(false);
  const [escrito, setEscrito] = useState<Record<string, string>>({});
  const [ultimo, setUltimo] = useState('');
  /** Las que respondió «Aún no lo sé»: se le dice cómo averiguarlo antes de apartarlas. */
  const [enDuda, setEnDuda] = useState<Set<string>>(new Set());
  const [enteras, setEnteras] = useState<Set<string>>(new Set());
  /** Plegada: lo que falta ya se ve en el documento; esto es para quien prefiere que le pregunten. */
  const [abierta, setAbierta] = useState(false);

  useEffect(() => {
    setEstado(leer(id));
    setCargado(true);
  }, [id]);
  useEffect(() => {
    if (!cargado) return;
    try {
      localStorage.setItem(clave(id), JSON.stringify(estado));
    } catch {
      // Sin espacio o en modo privado: la entrevista sigue, solo no se recuerda.
    }
  }, [cargado, estado, id]);

  const todas = useMemo(() => preguntasPendientes(plantilla, respuestas, estado, avisos), [plantilla, respuestas, estado, avisos]);
  const ahora = turno(todas);

  if (!cargado || (todas.length === 0 && estado.aplazadas.length === 0)) return null;

  const listo = (texto: string) => setUltimo(texto);
  const aplazar = (p: Pregunta) => setEstado((e) => ({ ...e, aplazadas: [...new Set([...e.aplazadas, p.id])] }));

  const elegir = (p: Pregunta, valor: string, texto: string) => {
    const d = p.destino;
    if (d.clase === 'condicion') {
      if (valor === 'si') {
        setEstado((e) => ({ ...e, confirmados: [...new Set([...e.confirmados, d.id])] }));
        onCondicion(d.id, true);
        listo(`«${p.apartado}» se queda. Ahora te pregunto sus datos.`);
      } else {
        onCondicion(d.id, false);
        listo(`«${p.apartado}» se quitó del documento, con todo lo que tenía dentro.`);
      }
    } else if (d.clase === 'campo') {
      onCampo(d.id, valor);
      listo(`Anotado en «${p.apartado}»: ${texto}.`);
    } else if (d.clase === 'opcion') {
      onOpcion(d.id, valor);
      listo(`Anotado en «${p.apartado}»: ${texto}.`);
    } else if (d.clase === 'reparto') {
      onTabla(d.id, d.filas);
      listo('Entregas repartidas. Revisa también si caben en el almacén, el calendario, la conformidad y los pagos.');
    }
  };

  const guardar = (p: Pregunta) => {
    const v = (escrito[p.id] ?? '').trim();
    if (!v || p.destino.clase !== 'campo') return;
    onCampo(p.destino.id, v);
    setEscrito((x) => ({ ...x, [p.id]: '' }));
    listo(`Anotado en «${p.apartado}»: ${v}.`);
  };

  if (!abierta) {
    return (
      <button
        type="button"
        onClick={() => setAbierta(true)}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5 text-left hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex min-w-0 items-center gap-2 text-[13.5px]">
          <MessageCircleQuestion className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
          <span>
            <strong>Que A-LexIA me pregunte lo que falta</strong>
            <span className="text-muted-foreground">, de a tres preguntas</span>
          </span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
    );
  }

  return (
    <section className="rounded-2xl border border-brand-200 bg-brand-50/40 p-5 dark:border-brand-900 dark:bg-brand-950/20" aria-labelledby="lo-que-falta">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="lo-que-falta" className="flex items-center gap-2 text-[15px] font-semibold">
          <MessageCircleQuestion className="h-4.5 w-4.5 text-brand-600 dark:text-brand-400" />
          Lo que falta
        </h2>
        <span className="text-[13px] text-muted-foreground">
          {todas.length === 0 ? 'Nada por preguntar' : `${todas.length} ${todas.length === 1 ? 'pregunta' : 'preguntas'}`}
          {ahora[0] && ` · ${NOMBRE_DE_TEMA[ahora[0].tema]}`}
          <button type="button" className="ml-3 font-medium text-brand-600 hover:underline dark:text-brand-400" onClick={() => setAbierta(false)}>
            Plegar
          </button>
        </span>
      </div>

      {ultimo && (
        <p className="mt-2 flex items-start gap-1.5 text-[13px] text-generar-700 dark:text-generar-400" role="status">
          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {ultimo}
        </p>
      )}

      <div className="mt-3 space-y-3">
        {ahora.map((p) => (
          <div key={p.id} className="rounded-xl border border-border bg-background px-4 py-3">
            <p className="text-[11.5px] font-medium uppercase tracking-wide text-muted-foreground">
              {TIPO[p.tipo]} · {p.apartado}
            </p>
            <p className={cn('mt-1 text-[14px] font-medium', p.tipo === 'contraste' && 'text-amber-800 dark:text-amber-300')}>{p.texto}</p>
            {p.ayuda && (
              // La instrucción del formato puede ser larga: tres líneas y, si se quiere, entera.
              <p className={cn('mt-1 text-[13px] text-muted-foreground', !enteras.has(p.id) && 'line-clamp-3')}>
                {p.ayuda}
              </p>
            )}
            {p.ayuda && p.ayuda.length > 220 && !enteras.has(p.id) && (
              <button type="button" className="mt-0.5 text-[12.5px] font-medium text-brand-600 hover:underline dark:text-brand-400" onClick={() => setEnteras((s) => new Set(s).add(p.id))}>
                Ver la instrucción entera
              </button>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {p.opciones?.map((o) => (
                <Button key={o.valor} size="sm" variant="outline" className="h-auto whitespace-normal py-1.5 text-left" onClick={() => elegir(p, o.valor, o.texto)}>
                  {o.texto}
                </Button>
              ))}
              {p.destino.clase === 'campo' && !p.opciones && (
                <form
                  className="flex w-full max-w-md gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    guardar(p);
                  }}
                >
                  <Input
                    value={escrito[p.id] ?? ''}
                    onChange={(e) => setEscrito((x) => ({ ...x, [p.id]: e.target.value }))}
                    inputMode={p.destino.tipo === 'dias' || p.destino.tipo === 'numero' ? 'numeric' : undefined}
                    placeholder={p.destino.tipo === 'dias' ? 'Días calendario' : 'Escribe aquí'}
                    aria-label={p.texto}
                    className="h-8"
                  />
                  <Button size="sm" type="submit" disabled={!(escrito[p.id] ?? '').trim()}>
                    Guardar
                  </Button>
                </form>
              )}
              {(p.destino.clase === 'ir' || p.destino.clase === 'reparto' || p.tipo === 'mixta') && (
                <Button size="sm" variant={p.destino.clase === 'ir' ? 'default' : 'ghost'} onClick={() => onIr(p.raiz, p.ancla)}>
                  {p.destino.clase === 'ir' ? 'Ir al apartado' : p.destino.clase === 'reparto' ? 'Lo corrijo en el cuadro' : 'Otra: la escribo en el apartado'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              )}
              {!enDuda.has(p.id) && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-[13px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  onClick={() => (p.tipo === 'contraste' ? aplazar(p) : setEnDuda((s) => new Set(s).add(p.id)))}
                >
                  <CircleHelp className="h-3.5 w-3.5" />
                  Aún no lo sé
                </button>
              )}
            </div>
            {enDuda.has(p.id) && <ComoAveriguarlo pregunta={p} onAplazar={() => aplazar(p)} />}
          </div>
        ))}
        {todas.length === 0 && <p className="text-[13.5px] text-muted-foreground">Ya respondiste todo lo que se podía preguntar.</p>}
      </div>

      {estado.aplazadas.length > 0 && (
        <button
          type="button"
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-600 underline-offset-4 hover:underline dark:text-brand-400"
          onClick={() => setEstado((e) => ({ ...e, aplazadas: [] }))}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Dejaste {estado.aplazadas.length} para después: volver a verlas
        </button>
      )}
    </section>
  );
}
