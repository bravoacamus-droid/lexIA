'use client';

/**
 * Verifica las fichas por ítem (César, propuesta v4, 14/12/2026).
 *
 * En su prototipo la consulta era a mano: abrir cuatro portales y copiar lo
 * encontrado. Aquí A-LexIA busca sola en la relación de homologación y en el
 * buscador de catálogos al entrar al paso, y la persona solo dice si la
 * ficha cubre todo, una parte o no es. La ficha técnica y su documento
 * complementario se siguen registrando a mano: su listado está en el SEACE.
 *
 * Nada de aquí impide seguir: lo que falte queda pendiente para la DEC.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  BookOpenCheck,
  Check,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  ExternalLink,
  FileSearch,
  FileStack,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Store,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { NOMBRE_DE_FUENTE, nuevoItem, type Fuente } from '@/lib/generadores/fichas/expediente';
import {
  alertasDeRuta,
  consultaVencida,
  fuentesDe,
  fuentesPendientes,
  ponerConsulta,
  quitarItem,
} from '@/lib/generadores/fichas/reglas';
import type { Candidata, DecisionDeFuente, Expediente, ItemDeFichas } from '@/lib/generadores/fichas/tipos';
import { leerRespuesta } from '@/lib/subidas/leer-respuesta';
import { cn } from '@/lib/utils';
import { CalculoDeLaCantidad } from './calculo-de-la-cantidad';
import { AvisoDeRuta, cambioDeVia } from './paso-clasificacion';
import { Nota, Panel } from './piezas';
import { prestacionPorId, validacionesDe } from '@/lib/generadores/prestaciones';
import { ValidacionesDeLaPrestacion } from './validaciones';

export type Cambio = Partial<Expediente> | ((previo: Expediente) => Partial<Expediente>);

const FUENTE: Record<Fuente, { icono: LucideIcon; explica: string; portal: string; enlace: string }> = {
  FH: {
    icono: BookOpenCheck,
    explica: 'Características que un ministerio fijó como obligatorias para este bien o servicio.',
    portal: 'https://central.perucompras.gob.pe/homologacion/relacion-fichas-homologacion-aprobadas.php',
    enlace: 'Relación de Perú Compras',
  },
  FT: {
    icono: FileSearch,
    explica: 'Si el bien o servicio está en el listado de bienes y servicios comunes.',
    portal: 'https://www.gob.pe/45799',
    enlace: 'Listado de bienes y servicios comunes',
  },
  DIC: {
    icono: FileStack,
    explica: 'Qué habilitación y qué documentos exige la ficha técnica, según su rubro.',
    portal:
      'https://www.gob.pe/institucion/perucompras/colecciones/23576-documentos-de-informacion-complementaria-del-listado-de-bienes-y-servicios-comunes',
    enlace: 'Los 16 rubros',
  },
  CEAM: {
    icono: Store,
    explica: 'Si ya está ofertado en un acuerdo marco vigente.',
    portal: 'https://www.catalogos.perucompras.gob.pe/AccesoGeneral',
    enlace: 'Plataforma de acuerdos marco',
  },
};

const ROTULO: Record<DecisionDeFuente['decision'], string> = {
  total: 'Cubre todo el ítem',
  parcial: 'Cubre una parte',
  sin_coincidencia: 'Sin coincidencia',
  no_corresponde: 'No corresponde',
  pendiente: 'Pendiente',
};

const enLima = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  );

type Consultar = (items: Array<{ id: string; nombre: string; cubso?: string }>) => Promise<Record<string, ItemDeFichas['resultados']>>;

/** La consulta de verdad. La vista previa de desarrollo pasa otra. */
const consultarEnServidor: Consultar = async (items) => {
  const res = await fetch('/api/generadores/fichas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });
  const leida = await leerRespuesta<{ resultados: Record<string, ItemDeFichas['resultados']> }>(res);
  if (!leida.ok || !leida.datos) throw new Error(leida.mensaje);
  return leida.datos.resultados;
};

export function PasoVerificacion({
  expediente: ex,
  onCambio,
  consultar = consultarEnServidor,
  onVia,
}: {
  expediente: Expediente;
  onCambio: (c: Cambio) => void;
  consultar?: Consultar;
  /** En el editor la vía ya no se cambia: el aviso sale sin botón. */
  onVia?: (c: Partial<Expediente>) => void;
}) {
  const [activo, setActivo] = useState(ex.items[0]?.id);
  const [consultando, setConsultando] = useState<Set<string>>(new Set());
  const item = ex.items.find((x) => x.id === activo) ?? ex.items[0];
  const indice = ex.items.indexOf(item);

  const buscar = useCallback(
    async (items: ItemDeFichas[]) => {
      const listos = items.filter((x) => x.nombre.trim().length >= 3);
      if (listos.length === 0) {
        toast.error('Escribe el nombre del ítem para buscar sus fichas');
        return;
      }
      setConsultando((p) => new Set([...p, ...listos.map((x) => x.id)]));
      try {
        const resultados = await consultar(listos.map(({ id, nombre, cubso }) => ({ id, nombre: nombre.trim(), cubso: cubso || undefined })));
        // Con la versión que haya al llegar la respuesta: mientras se
        // consultaba se pudo añadir o cambiar otro ítem.
        onCambio((previo) => {
          let junto = previo;
          for (const x of listos) {
            // Si el propio ítem cambió durante la consulta, esta respuesta es
            // de otra cosa: no se le pone.
            const ahora = junto.items.find((y) => y.id === x.id);
            if (!ahora || ahora.nombre !== x.nombre || (ahora.cubso ?? '') !== (x.cubso ?? '') || !resultados[x.id]) continue;
            junto = { ...junto, ...ponerConsulta(junto, x.id, resultados[x.id]) };
          }
          return { items: junto.items, historial: junto.historial };
        });
      } catch (e) {
        toast.error('No se pudieron consultar las fichas', {
          description: `${(e as Error).message} Puedes registrarlas a mano o seguir con el borrador.`,
        });
      } finally {
        setConsultando((p) => {
          const n = new Set(p);
          for (const x of listos) n.delete(x.id);
          return n;
        });
      }
    },
    [consultar, onCambio],
  );

  // Al entrar se busca sola, una vez, lo que todavía no se consultó.
  const entrada = useRef(false);
  useEffect(() => {
    if (entrada.current) return;
    entrada.current = true;
    const nuevos = ex.items.filter((x) => !x.consultadoCon && x.nombre.trim().length >= 3).slice(0, 10);
    if (nuevos.length > 0) void buscar(nuevos);
  }, [buscar, ex.items]);

  const cambiarItem = (c: Partial<ItemDeFichas>) =>
    onCambio((p) => ({ items: p.items.map((x) => (x.id === item.id ? { ...x, ...c } : x)) }));

  const decidir = (fuente: Fuente, d: DecisionDeFuente | undefined) =>
    onCambio((p) => ({
      items: p.items.map((x) => {
        if (x.id !== item.id) return x;
        const decisiones = { ...x.decisiones };
        if (d) decisiones[fuente] = d;
        else delete decisiones[fuente];
        return { ...x, decisiones };
      }),
    }));

  const anadir = () => {
    const n = Math.max(0, ...ex.items.map((x) => Number(x.id.slice(1)) || 0)) + 1;
    onCambio((p) => ({ items: [...p.items, nuevoItem(n)] }));
    setActivo(`i${n}`);
  };

  const alertas = alertasDeRuta(ex).filter((a) => a.control !== 'R33' && a.control !== 'V5' && a.control !== 'R03' && a.control !== 'R01');
  const buscando = consultando.has(item.id);
  const vencida = consultaVencida(item, ex.lugar);

  const prestacion = prestacionPorId(ex.prestacion);
  const fichas = (
    <Panel className="space-y-6">
      <header>
        <h2 className="text-xl font-bold tracking-tight">Verifica las fichas por ítem</h2>
        <p className="mt-1 text-[14.5px] text-muted-foreground">
          A-LexIA busca en las fuentes oficiales de Perú Compras. Tú confirmas si la ficha cubre lo que necesitas; lo que falte
          queda pendiente para la DEC.
        </p>
      </header>

      {alertas.map((a) => (
        <AvisoDeRuta
          key={`${a.control}-${a.titulo}`}
          alerta={a}
          onProponer={onVia ? (p) => onVia(cambioDeVia(ex, p.via, p.tipo)) : undefined}
        />
      ))}

      <div className="flex flex-wrap items-center gap-2">
        {ex.items.map((x, i) => {
          const quedan = fuentesPendientes(ex, x).length;
          return (
            <button
              key={x.id}
              type="button"
              aria-pressed={x.id === item.id}
              onClick={() => setActivo(x.id)}
              className={cn(
                'inline-flex max-w-[260px] items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                x.id === item.id
                  ? 'border-brand-600 bg-brand-50 text-brand-700 dark:border-brand-500 dark:bg-brand-950/50 dark:text-brand-300'
                  : 'border-border hover:border-brand-400',
              )}
            >
              {consultando.has(x.id) ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              ) : quedan === 0 ? (
                <CircleCheck className="h-4 w-4 shrink-0 text-generar-600 dark:text-generar-400" aria-label="Verificado" />
              ) : (
                <CircleDashed className="h-4 w-4 shrink-0 text-amber-500" aria-label={`${quedan} pendientes`} />
              )}
              <span className="truncate">{x.nombre.trim() || `Ítem ${i + 1}`}</span>
            </button>
          );
        })}
        {ex.items.length < 30 && (
          <Button variant="ghost" size="sm" className="h-8 text-[13.5px]" onClick={anadir}>
            <Plus className="h-4 w-4" />
            Agregar ítem
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_110px_140px_170px_auto] md:items-end">
        <div>
          <Label htmlFor="item-nombre">Bien, servicio o componente</Label>
          <Input id="item-nombre" value={item.nombre} maxLength={400} onChange={(e) => cambiarItem({ nombre: e.target.value })} className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="item-cantidad">Cantidad</Label>
          <Input id="item-cantidad" inputMode="decimal" value={item.cantidad} maxLength={60} onChange={(e) => cambiarItem({ cantidad: e.target.value })} className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="item-unidad">Unidad</Label>
          <Input id="item-unidad" value={item.unidad} maxLength={80} onChange={(e) => cambiarItem({ unidad: e.target.value })} className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="item-cubso">CUBSO, si lo sabes</Label>
          <Input id="item-cubso" inputMode="numeric" value={item.cubso ?? ''} maxLength={40} onChange={(e) => cambiarItem({ cubso: e.target.value })} className="mt-1.5" />
        </div>
        <div className="flex gap-2">
          <Button variant={item.consultadoCon && !vencida ? 'outline' : 'default'} onClick={() => void buscar([item])} disabled={buscando}>
            {buscando ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {buscando ? 'Buscando…' : item.consultadoCon ? 'Volver a buscar' : 'Buscar fichas'}
          </Button>
          {ex.items.length > 1 && (
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10"
              aria-label={`Quitar el ítem ${indice + 1}`}
              onClick={() => {
                const sig = ex.items[indice + 1] ?? ex.items[indice - 1];
                onCambio((p) => quitarItem(p, item.id));
                setActivo(sig?.id);
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {ex.objeto === 'bienes' && <CalculoDeLaCantidad key={item.id} item={item} onCambio={cambiarItem} />}

      <div className="divide-y divide-border border-t border-border" aria-busy={buscando}>
        {fuentesDe(ex).map((f) => (
          <FilaDeFuente key={`${item.id}-${f}`} fuente={f} item={item} buscando={buscando} vencida={vencida} onDecidir={(d) => decidir(f, d)} />
        ))}
      </div>

      {fuentesDe(ex).length === 1 && (
        <Nota icono={CircleAlert}>
          En {ex.objeto === 'obras' ? 'obras' : 'consultorías'} solo se busca homologación. Si hay bienes o servicios que se contratan
          aparte, agrégalos en su propio requerimiento.
        </Nota>
      )}

      {ex.historial.length > 0 && (
        <details className="group rounded-xl border border-border px-4 py-3">
          <summary className="flex cursor-pointer items-center gap-2 text-[13.5px] font-medium">
            <History className="h-4 w-4 text-muted-foreground" />
            Verificaciones anteriores ({ex.historial.length})
          </summary>
          <ul className="mt-3 space-y-2 text-[13px] text-muted-foreground">
            {[...ex.historial].reverse().map((h, i) => (
              <li key={i}>
                <span className="font-medium text-foreground">{h.item}</span>, {NOMBRE_DE_FUENTE[h.fuente].toLowerCase()}:{' '}
                {ROTULO[h.decision.decision].toLowerCase()}
                {h.decision.ficha ? ` («${h.decision.ficha.nombre}»)` : ''}. {h.motivo}, {enLima(h.fecha)}.
              </li>
            ))}
          </ul>
        </details>
      )}
    </Panel>
  );
  if (!prestacion || validacionesDe(prestacion).length === 0) return fichas;
  const validaciones = (
    <Panel>
      <ValidacionesDeLaPrestacion prestacion={prestacion} expediente={ex} onCambio={onCambio} />
    </Panel>
  );
  // En obras y encargos técnicos lo primero son las validaciones, como en el
  // prototipo de César; en bienes y servicios, las fichas.
  return (
    <div className="space-y-5">
      {prestacion.tecnica ? validaciones : fichas}
      {prestacion.tecnica ? fichas : validaciones}
    </div>
  );
}

function FilaDeFuente({
  fuente,
  item,
  buscando,
  vencida,
  onDecidir,
}: {
  fuente: Fuente;
  item: ItemDeFichas;
  buscando: boolean;
  vencida: boolean;
  onDecidir: (d: DecisionDeFuente | undefined) => void;
}) {
  const [registrando, setRegistrando] = useState(false);
  const f = FUENTE[fuente];
  const r = item.resultados[fuente];
  const d = item.decisiones[fuente];
  const resuelta = d && d.decision !== 'pendiente';
  const positiva = d?.decision === 'total' || d?.decision === 'parcial';
  const automatica = fuente === 'FH' || fuente === 'CEAM';
  const sinFichaTecnica = fuente === 'DIC' && item.decisiones.FT?.decision !== 'total' && item.decisiones.FT?.decision !== 'parcial';
  const elegir = (c: Candidata, decision: 'total' | 'parcial') => onDecidir({ decision, ficha: c, fecha: new Date().toISOString() });

  return (
    <div className={cn('py-5', sinFichaTecnica && !resuelta && 'opacity-75')}>
      <div className="flex items-start gap-4">
        <span
          className={cn(
            'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
            positiva ? 'bg-generar-500 text-white' : 'bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400',
          )}
        >
          {positiva ? <Check className="h-5 w-5" strokeWidth={2.5} /> : <f.icono className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <h3 className="text-[15px] font-semibold">
              {NOMBRE_DE_FUENTE[fuente]} <span className="font-normal text-muted-foreground">({fuente})</span>
            </h3>
            <EstadoDeFuente buscando={buscando && automatica} vencida={vencida && !!r} decision={d} hayCandidatas={!!r?.candidatas.length} noHaceFalta={sinFichaTecnica && !resuelta} />
          </div>
          <p className="mt-0.5 text-[13.5px] text-muted-foreground">{f.explica}</p>

          {resuelta ? (
            <div className="mt-3 rounded-xl border border-border bg-secondary/40 px-4 py-3 text-[13.5px]">
              {d.ficha && <p className="font-medium">{d.ficha.nombre}</p>}
              {d.ficha && <DatosDeFicha ficha={d.ficha} pasaje={fuente === 'DIC'} />}
              {d.sustento && <p className={cn('whitespace-pre-line text-muted-foreground', d.ficha && 'mt-1')}>{d.sustento}</p>}
              <p className="mt-1 text-xs text-muted-foreground">Registrado el {enLima(d.fecha)}</p>
            </div>
          ) : (
            <>
              {r?.nota && !buscando && <p className="mt-2 text-[13.5px]">{r.nota}</p>}
              {!buscando && r && r.candidatas.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {r.candidatas.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background px-4 py-3">
                      <div className="min-w-0 flex-1 basis-72">
                        <p className="text-[14px] font-medium">{c.nombre}</p>
                        <DatosDeFicha ficha={c} pasaje={fuente === 'DIC'} />
                      </div>
                      {fuente === 'DIC' ? (
                        // Un pasaje del DIC no «cubre» nada: se elige el que
                        // corresponde al bien, y la DEC lo coteja.
                        <Button size="sm" variant="outline" onClick={() => elegir(c, 'total')}>
                          Es el de mi bien
                        </Button>
                      ) : c.vigente ? (
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => elegir(c, 'total')}>
                            Cubre todo
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => elegir(c, 'parcial')}>
                            Una parte
                          </Button>
                        </div>
                      ) : (
                        <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">En revisión</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {registrando && !resuelta && (
            <FormularioDeRegistro
              fuente={fuente}
              onCancelar={() => setRegistrando(false)}
              onGuardar={(x) => {
                onDecidir(x);
                setRegistrando(false);
              }}
            />
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13.5px]">
            {!resuelta && !registrando && !buscando && fuente === 'FH' && r?.estado === 'sin_candidatas' && (
              <button
                type="button"
                className="font-medium text-brand-600 underline-offset-4 hover:underline dark:text-brand-400"
                onClick={() => onDecidir({ decision: 'sin_coincidencia', sustento: r.nota, fecha: new Date().toISOString() })}
              >
                Confirmar que no hay
              </button>
            )}
            {resuelta ? (
              <button type="button" className="font-medium text-brand-600 underline-offset-4 hover:underline dark:text-brand-400" onClick={() => onDecidir(undefined)}>
                Cambiar
              </button>
            ) : (
              !registrando && (
                <button type="button" className="font-medium text-brand-600 underline-offset-4 hover:underline dark:text-brand-400" onClick={() => setRegistrando(true)}>
                  {r?.candidatas.length ? 'Ninguna es' : 'Registrar lo que encontré'}
                </button>
              )
            )}
            <a
              href={fuente === 'DIC' && r?.url ? r.url : f.portal}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {fuente === 'DIC' && r?.url ? 'Documento del rubro' : f.enlace}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            {automatica && r && !buscando && <span className="text-xs text-muted-foreground">Consultado el {enLima(r.consultadoEn)}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

function EstadoDeFuente({
  buscando,
  vencida,
  decision,
  hayCandidatas,
  noHaceFalta,
}: {
  buscando: boolean;
  vencida: boolean;
  decision?: DecisionDeFuente;
  hayCandidatas: boolean;
  noHaceFalta: boolean;
}) {
  const [texto, clase] = buscando
    ? ['Buscando…', 'text-brand-700 dark:text-brand-300']
    : vencida
      ? ['Vuelve a buscar', 'text-amber-700 dark:text-amber-400']
      : decision && decision.decision !== 'pendiente'
        ? [
            ROTULO[decision.decision],
            decision.decision === 'total' || decision.decision === 'parcial'
              ? 'text-generar-700 dark:text-generar-400'
              : 'text-muted-foreground',
          ]
        : noHaceFalta
          ? ['Solo si hay ficha técnica', 'text-muted-foreground']
          : hayCandidatas
            ? ['Posible coincidencia: confírmala', 'text-amber-700 dark:text-amber-400']
            : ['Pendiente', 'text-amber-700 dark:text-amber-400'];
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[13px] font-semibold', clase)} role="status">
      {buscando && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {texto}
    </span>
  );
}

function DatosDeFicha({ ficha: c, pasaje = false }: { ficha: Candidata; pasaje?: boolean }) {
  const datos = [
    c.cantidad !== undefined ? `${c.cantidad.toLocaleString('es-PE')} fichas-producto ofertadas` : null,
    c.version ? `Versión ${c.version}` : null,
    c.organismo,
    c.vigenteDesde ? `Uso obligatorio desde ${c.vigenteDesde.replace(/\./g, '/')}` : null,
  ].filter(Boolean);
  return (
    <div className="mt-0.5 space-y-0.5 text-[13px] text-muted-foreground">
      {c.detalle &&
        (pasaje ? (
          // El pasaje del DIC tal como está en el PDF, para leerlo sin abrirlo.
          <p className="mt-1 whitespace-pre-line rounded-lg bg-secondary/50 px-3 py-2 font-mono text-[12px] leading-relaxed">{c.detalle}</p>
        ) : (
          <p className="line-clamp-2">{c.detalle}</p>
        ))}
      {datos.length > 0 && <p>{datos.join('. ')}</p>}
      {(c.url || c.resolucion) && (
        <p className="flex flex-wrap gap-x-4">
          {c.url && (
            <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-600 underline-offset-4 hover:underline dark:text-brand-400">
              {c.cantidad !== undefined ? 'Abrir el buscador' : pasaje ? 'Abrir esa página' : 'Ver la ficha'}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {c.resolucion &&
            (c.resolucionUrl ? (
              <a href={c.resolucionUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-600 underline-offset-4 hover:underline dark:text-brand-400">
                {c.resolucion}
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <span>{c.resolucion}</span>
            ))}
        </p>
      )}
    </div>
  );
}

/**
 * Lo que la persona encontró por su cuenta. El sustento es obligatorio:
 * «no corresponde» sin motivo es lo que la DEC no puede validar.
 */
function FormularioDeRegistro({
  fuente,
  onGuardar,
  onCancelar,
}: {
  fuente: Fuente;
  onGuardar: (d: DecisionDeFuente) => void;
  onCancelar: () => void;
}) {
  const [decision, setDecision] = useState<DecisionDeFuente['decision']>('sin_coincidencia');
  const [sustento, setSustento] = useState('');
  const [falta, setFalta] = useState(false);
  const positiva = decision === 'total' || decision === 'parcial';
  const id = `registro-${fuente}`;

  return (
    <form
      className="mt-3 space-y-3 rounded-xl border border-border bg-secondary/30 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (sustento.trim().length < 5) {
          setFalta(true);
          return;
        }
        onGuardar({ decision, sustento: sustento.trim(), fecha: new Date().toISOString() });
      }}
    >
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Qué encontraste">
        {(['total', 'parcial', 'sin_coincidencia', 'no_corresponde'] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={decision === v}
            onClick={() => setDecision(v)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              decision === v ? 'border-brand-600 bg-brand-600 text-white dark:border-brand-500 dark:bg-brand-500' : 'border-border bg-background hover:border-brand-400',
            )}
          >
            {ROTULO[v]}
          </button>
        ))}
      </div>
      <div>
        <Label htmlFor={id}>{positiva ? 'Código o nombre, versión y resolución' : 'En qué te basas'}</Label>
        <Textarea
          id={id}
          rows={2}
          value={sustento}
          maxLength={1500}
          onChange={(e) => {
            setSustento(e.target.value);
            setFalta(false);
          }}
          aria-invalid={falta}
          placeholder={positiva ? 'Como figura en el portal' : 'Qué buscaste, dónde y por qué no aplica a este ítem'}
          className="mt-1.5 bg-background"
        />
        {falta && (
          <p role="alert" className="mt-1 text-xs text-destructive">
            Escribe el sustento: la DEC lo necesita para validar.
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          Guardar
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancelar}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
