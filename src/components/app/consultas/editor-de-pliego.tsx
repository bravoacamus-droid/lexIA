'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Plus,
  Trash2,
  Loader2,
  Sparkles,
  Check,
  Search,
  CircleAlert,
  CircleCheck,
  FileText,
  Link2,
  Pencil,
  Upload,
  X,
  TriangleAlert,
  Copy,
  ClipboardCheck,
} from 'lucide-react';
import { ArchivosOriginales } from '@/components/app/archivos-originales';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { avisoDePlan, creditosCambiaron } from '@/lib/billing/aviso-de-plan';
import {
  TEXTO_DECISION,
  TERMINOS_DE_ACLARACION,
  temaDe,
  veredictoDe,
  type Encabezado,
  type PrecisionDeLaEntidad,
  tramoTieneTexto,
  type AvisoDeCita,
  type Decision,
  type Tramo,
} from '@/lib/consultas/tipos';
import { AbrirSeace } from './abrir-seace';
import type { PliegoGuardado } from '@/lib/consultas/repositorio';
import { diagnosticar, estadoDelRegistro, TEXTO_ESTADO, type EntradaDelPliego, type EstadoDelRegistro } from '@/lib/consultas/diagnostico';
import { denominacionDe, nomenclaturaDe } from '@/lib/consultas/incorporar';
import { useConfirmarConsumo } from '@/components/app/billing/consumo-estimado';
import {
  LIMITES_SEACE,
  absolucionEnTextoSeace,
  estadoEnElSeace,
  formulacionEnTextoSeace,
} from '@/lib/consultas/seace';
import { Etiqueta, Tarjeta, Ventana, type Tono } from './piezas';
import { DatosDelProcedimiento, DocumentosDeContraste, PortadaDelExpediente } from './cabecera-del-expediente';
import { TarjetaDeIncorporar, VentanaDeIncorporar, type Incorporado, type QueIncorporar } from './incorporar';
import { DiagnosticoDelPliego, ListaDeFaltas, PrepararSeace } from './diagnostico-y-seace';
import { LlevarAAbsolucion } from './llevar-a-absolucion';
import type { ResumenDePliego } from './nueva-absolucion';

/**
 * El expediente de consultas y observaciones, con la forma del prototipo de
 * César (alexia-consultas-observaciones, 21/12/2026): portada, datos del
 * procedimiento, documentos de contraste, de dónde se incorporan las
 * solicitudes, contadores, la matriz y, al pie, el Word y el SEACE.
 *
 * Al pulsar «Revisar», un cajón lateral con el registro entero. El escrito
 * **no** es una caja de texto: son sus apartados —de la referencia a la
 * solicitud (`consultas/tipos.ts`)— cada uno editable por separado. Esa
 * estructura es la que viaja al Word, y es lo que César viene reclamando:
 * «los formatos que están en el software aún no están de acuerdo a la
 * estructura alcanzada».
 */

type Entrada = EntradaDelPliego;
type Filtro = 'todas' | 'consultas' | 'observaciones' | 'pendientes' | 'revisados' | 'seace';

function unir(p: PliegoGuardado): Entrada[] {
  const porNumero = new Map(p.absoluciones.map((a) => [a.numero, a]));
  return p.formulaciones.map((f) => ({ ...f, absolucion: porNumero.get(f.numero) ?? null }));
}

const TINTE_ESTADO: Record<EstadoDelRegistro, Tono> = { pendiente: 'ambar', por_validar: 'azul', revisado: 'verde' };

export function EditorDePliego({
  pliego,
  otros = [],
  puedeAbsolver = true,
}: {
  pliego: PliegoGuardado;
  /** Los pliegos propios de la otra cara: formulaciones que traer, o absoluciones a las que llevar. */
  otros?: ResumenDePliego[];
  puedeAbsolver?: boolean;
}) {
  const esAbsolucion = pliego.cara === 'absolucion';
  const [encabezado, setEncabezado] = useState(pliego.encabezado);
  const [entradas, setEntradas] = useState<Entrada[]>(() => unir(pliego));
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [busqueda, setBusqueda] = useState('');
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [abierta, setAbierta] = useState<string | null>(null);
  const [anadiendo, setAnadiendo] = useState(false);
  const [bases, setBases] = useState(pliego.basesNombre);
  const [informe, setInforme] = useState<{ nombre: string } | null>(pliego.informe ?? null);
  const [incorporando, setIncorporando] = useState<QueIncorporar>(null);
  const [ventana, setVentana] = useState<'diagnostico' | 'seace' | null>(null);
  const [porBorrar, setPorBorrar] = useState<Entrada | null>(null);

  async function guardarEncabezado(nuevo: Encabezado): Promise<boolean> {
    const res = await fetch(`/api/consultas/pliegos/${pliego.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nuevo),
    }).catch(() => null);
    if (!res?.ok) {
      toast.error('No se pudieron guardar los datos. Vuelve a intentarlo.');
      return false;
    }
    setEncabezado(nuevo);
    return true;
  }

  /** Lo que se cargó o se trajo entra a la matriz sin recargar la página. */
  function alIncorporar(r: Incorporado) {
    setEntradas((p) => [...p, ...r.entradas.map((f) => ({ ...f, absolucion: null }))].sort((a, b) => a.numero - b.numero));
    setEncabezado((p) => ({ ...p, ...r.encabezado }));
    if (r.basesNombre) setBases(r.basesNombre);
    setFiltro('todas');
    setBusqueda('');
    setIncorporando(null);
  }

  const cuentas = useMemo(() => {
    const consultas = entradas.filter((e) => e.tipo === 'consulta').length;
    const observaciones = entradas.filter((e) => e.tipo === 'observacion').length;
    const revisados = entradas.filter((e) => estadoDelRegistro(e, esAbsolucion) === 'revisado').length;
    const registradas = entradas.filter((e) => e.registradaEnSeace).length;
    return { total: entradas.length, consultas, observaciones, revisados, pendientes: entradas.length - revisados, registradas };
  }, [entradas, esAbsolucion]);

  /** Solo lo marcado, si hay algo marcado. */
  const seleccion =
    marcadas.size > 0
      ? `?numeros=${entradas.filter((e) => marcadas.has(e.id)).map((e) => e.numero).join(',')}`
      : '';

  const elegidas = marcadas.size > 0 ? entradas.filter((e) => marcadas.has(e.id)) : entradas;

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return entradas.filter((e) => {
      if (filtro === 'consultas' && e.tipo !== 'consulta') return false;
      if (filtro === 'observaciones' && e.tipo !== 'observacion') return false;
      if (filtro === 'pendientes' && estadoDelRegistro(e, esAbsolucion) === 'revisado') return false;
      if (filtro === 'revisados' && estadoDelRegistro(e, esAbsolucion) !== 'revisado') return false;
      if (filtro === 'seace' && e.registradaEnSeace) return false;
      if (!q) return true;
      return [e.participante, e.ruc ?? '', temaDe(e), e.ubicacion.numeral, String(e.numero)]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [entradas, filtro, busqueda, esAbsolucion]);

  const todasMarcadas = visibles.length > 0 && visibles.every((e) => marcadas.has(e.id));

  // De a uno y en orden: al salir de un campo para marcar «He revisado…»
  // salen dos cambios seguidos, y si el del campo llegara después borraría
  // el visto.
  const colaDeGuardado = useRef<Promise<unknown>>(Promise.resolve());
  function guardarEntrada(id: string, cambio: Record<string, unknown>): Promise<boolean> {
    const turno = colaDeGuardado.current.then(async () => {
      const res = await fetch(`/api/consultas/entradas/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cambio),
        // Lo último que se escribió se guarda aunque se cierre la pestaña.
        keepalive: JSON.stringify(cambio).length < 20_000,
      }).catch(() => null);
      if (!res?.ok) toast.error('No se pudo guardar');
      return !!res?.ok;
    });
    colaDeGuardado.current = turno;
    return turno;
  }

  /**
   * La marca de lo que la persona ya pegó en el SEACE, una por una o lo
   * marcado (doc 29). Es suya: A-LexIA no entra al SEACE a comprobarlo.
   */
  function marcarEnSeace(ids: string[], registrada: boolean) {
    const hora = registrada ? new Date().toISOString() : null;
    setEntradas((p) => p.map((x) => (ids.includes(x.id) ? { ...x, registradaEnSeace: hora } : x)));
    for (const id of ids) void guardarEntrada(id, { registradaEnSeace: registrada });
  }

  /**
   * Absolver de una vez las filas que tienen la consulta u observación y
   * todavía no tienen respuesta (César, doc 29, 21/12/2026). Una fila
   * tras otra desde el navegador, para no chocar con el tiempo máximo de
   * la ruta, y con el consumo a la vista antes de empezar: se cobra cada
   * fila redactada y se devuelve la que falla. Solo en la absolución: en
   * la formulación cada fila necesita el relato de la persona, y sin él
   * el modelo tendría que inventar.
   */
  const { confirmar, dialogo } = useConfirmarConsumo();
  const [enLote, setEnLote] = useState<{ hechas: number; total: number } | null>(null);
  const porAbsolver = entradas.filter((e) => !e.absolucion && e.cuerpo.some(tramoTieneTexto));
  const objetivo = marcadas.size > 0 ? porAbsolver.filter((e) => marcadas.has(e.id)) : porAbsolver;
  async function absolverTodas() {
    const filas = objetivo;
    if (!filas.length) return;
    const n = filas.length;
    if (!(await confirmar({ herramienta: 'absolucion_consultas', unidades: n, que: n === 1 ? 'Esta absolución' : `Estas ${n} absoluciones`, porUnidad: 'por fila' }))) return;
    let hechas = 0;
    let fallidas = 0;
    setEnLote({ hechas, total: n });
    for (const e of filas) {
      const res = await fetch(`/api/consultas/entradas/${e.id}/redactar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ que: 'absolucion' }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) {
        // Sin créditos o sin plan: parar y mostrar el aviso de siempre.
        if (avisoDePlan(j)) break;
        fallidas++;
      } else {
        setEntradas((p) =>
          p.map((x) =>
            x.id === e.id
              ? { ...x, revisadaEn: null, absolucion: { id: x.id, numero: x.numero, decision: j.decision, fundamentos: j.fundamentos, conclusion: j.conclusion, precisionEnBases: j.precisionEnBases, avisos: j.avisos ?? [], termino: j.termino ?? '', precisiones: j.precisiones ?? [] } }
              : x,
          ),
        );
      }
      hechas++;
      setEnLote({ hechas, total: n });
    }
    creditosCambiaron();
    setEnLote(null);
    if (fallidas) toast.warning(`${hechas - fallidas} de ${n} absueltas; ${fallidas} no se pudieron redactar y no se cobraron.`);
    else toast.success(`${hechas} ${hechas === 1 ? 'absolución redactada' : 'absoluciones redactadas'}. Revísalas antes de publicarlas.`);
  }

  async function anadir() {
    setAnadiendo(true);
    try {
      const res = await fetch(`/api/consultas/pliegos/${pliego.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo: 'consulta' }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.detail ?? 'No se pudo añadir');
      const nueva: Entrada = {
        id: j.id,
        numero: j.numero,
        tipo: 'consulta',
        participante: esAbsolucion ? '' : (encabezado.participante ?? ''),
        tema: '',
        ubicacion: { seccion: 'Específica', capitulo: '', numeral: '', literal: '', pagina: '' },
        ruc: '',
        revisadaEn: null,
        cuerpo: [],
        normaVulnerada: '',
        avisos: [],
        absolucion: null,
      };
      setEntradas((p) => [...p, nueva]);
      setAbierta(j.id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setAnadiendo(false);
    }
  }

  async function borrar(id: string) {
    const res = await fetch(`/api/consultas/entradas/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      toast.error('No se pudo eliminar');
      return;
    }
    setEntradas((p) => p.filter((x) => x.id !== id));
    setAbierta((a) => (a === id ? null : a));
    setMarcadas((m) => {
      const n = new Set(m);
      n.delete(id);
      return n;
    });
  }

  const entradaAbierta = entradas.find((e) => e.id === abierta) ?? null;

  return (
    <>
      <PortadaDelExpediente
        encabezado={encabezado}
        esAbsolucion={esAbsolucion}
        revisado={cuentas.total > 0 && cuentas.pendientes === 0}
        accion={
          !esAbsolucion &&
          puedeAbsolver && (
            <LlevarAAbsolucion
              formulacion={{ id: pliego.id, denominacion: denominacionDe(encabezado), nomenclatura: nomenclaturaDe(encabezado), entidad: encabezado.entidad ?? '', referencia: encabezado.referenciaBases ?? '', registros: entradas.length }}
              absoluciones={otros}
            />
          )
        }
      />

      <DatosDelProcedimiento encabezado={encabezado} esAbsolucion={esAbsolucion} creado={pliego.creado} alGuardar={guardarEncabezado} />

      <ArchivosOriginales de="pliego" id={pliego.id} version={`${bases ?? ''}|${informe?.nombre ?? ''}|${entradas.length}`} />

      <DocumentosDeContraste
        pliegoId={pliego.id}
        esAbsolucion={esAbsolucion}
        basesNombre={bases}
        referencia={encabezado.referenciaBases ?? ''}
        informe={informe}
        alCargarBases={(nombre, e) => {
          setBases(nombre);
          setEncabezado((p) => ({ ...p, ...e }));
        }}
        alCambiarInforme={(i) => {
          // Un informe nuevo deja por validar lo que se revisó sin él.
          if (i) setEntradas((p) => p.map((x) => ({ ...x, revisadaEn: null })));
          setInforme(i);
        }}
      />

      {esAbsolucion && <TarjetaDeIncorporar alAbrir={setIncorporando} formulaciones={otros.length} />}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            ['Registros', cuentas.total],
            ['Consultas', cuentas.consultas],
            ['Observaciones', cuentas.observaciones],
            ['Revisados', cuentas.revisados],
          ] as const
        ).map(([rotulo, valor]) => (
          <div key={rotulo} className="rounded-2xl border border-border bg-card px-4 py-3.5">
            <dt className="text-[13px] text-muted-foreground">{rotulo}</dt>
            <dd className="mt-1 text-2xl font-bold leading-none tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>

      {/* ── La matriz ── */}
      <Tarjeta
        titulo={esAbsolucion ? 'Matriz de absolución' : 'Solicitudes del participante'}
        bajada="Selecciona registros, comprueba sus fuentes y prepara el documento."
        accion={
          <>
            {esAbsolucion && porAbsolver.length > 0 && (
              <Button variant="outline" onClick={absolverTodas} disabled={enLote !== null || objetivo.length === 0}>
                {enLote ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {enLote
                  ? `Absolviendo ${enLote.hechas + 1} de ${enLote.total}…`
                  : `Absolver ${objetivo.length === 1 ? 'la pendiente' : `las ${objetivo.length} pendientes`}${marcadas.size > 0 ? ' marcadas' : ''} con A-LexIA`}
              </Button>
            )}
            <Button onClick={anadir} loading={anadiendo}>
              <Plus className="h-4 w-4" />
              Añadir registro
            </Button>
            {!esAbsolucion && (
              <Button variant="outline" onClick={() => setIncorporando('archivo')}>
                <Upload className="h-4 w-4" /> Importar
              </Button>
            )}
          </>
        }
      >
        <div className="mt-4 flex flex-wrap gap-2 border-b border-border pb-3">
          {(
            [
              ['todas', `Todos (${cuentas.total})`],
              ['consultas', `Consultas (${cuentas.consultas})`],
              ['observaciones', `Observaciones (${cuentas.observaciones})`],
              ['pendientes', `Pendientes (${cuentas.pendientes})`],
              ['revisados', `Revisados (${cuentas.revisados})`],
              // Aparece cuando ya se empezó a registrar en el SEACE.
              ...(cuentas.registradas > 0 ? [['seace', `Sin registrar en el SEACE (${cuentas.total - cuentas.registradas})`]] : []),
            ] as Array<[Filtro, string]>
          ).map(([clave, texto]) => (
            <button
              key={clave}
              type="button"
              aria-pressed={filtro === clave}
              onClick={() => setFiltro(clave)}
              className={cn(
                'h-9 rounded-lg border px-3 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                filtro === clave ? 'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-200' : 'border-border bg-background hover:bg-secondary',
              )}
            >
              {texto}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por tema, participante o numeral" aria-label="Buscar en la matriz" className="pl-9" />
          </div>
          <Button
            variant="subtle"
            disabled={!visibles.length}
            onClick={() => setMarcadas(todasMarcadas ? new Set() : new Set(visibles.map((e) => e.id)))}
          >
            <Check className="h-4 w-4" /> {todasMarcadas ? 'Quitar selección' : 'Seleccionar visibles'}
          </Button>
        </div>
        {dialogo}


        {entradas.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-[15px] font-semibold">{esAbsolucion ? 'Todavía no hay nada que absolver' : 'Todavía no hay consultas ni observaciones'}</p>
            <p className="mx-auto mt-1 max-w-md text-[13.5px] text-muted-foreground">
              {esAbsolucion ? 'Carga el archivo del SEACE o trae las que formulaste con A-LexIA. También puedes añadirlas una por una.' : 'Añade la primera, impórtalas de un archivo o tráelas desde la evaluación de las bases.'}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button variant="subtle" onClick={() => setIncorporando('archivo')}>
                <Upload className="h-4 w-4" /> Cargar archivo
              </Button>
              {esAbsolucion && (
                <Button variant="subtle" onClick={() => setIncorporando('alexia')}>
                  <Link2 className="h-4 w-4" /> Traer formulación
                </Button>
              )}
            </div>
          </div>
        ) : visibles.length === 0 ? (
          <p className="py-12 text-center text-[13.5px] text-muted-foreground">Ningún registro coincide con el filtro.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[13.5px]">
              <thead>
                <tr className="bg-secondary/70 text-[12.5px] text-muted-foreground">
                  <th className="w-20 px-3 py-3 font-semibold">Selección</th>
                  <th className="w-32 px-3 py-3 font-semibold">N.° / Tipo</th>
                  <th className="px-3 py-3 font-semibold">Tema y participante</th>
                  <th className="w-52 px-3 py-3 font-semibold">Ubicación</th>
                  <th className="w-44 px-3 py-3 font-semibold">Estado</th>
                  <th className="w-44 px-3 py-3 font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibles.map((e) => {
                  const estado = estadoDelRegistro(e, esAbsolucion);
                  const u = e.ubicacion;
                  const donde = [u.capitulo && `Cap. ${u.capitulo}`, u.numeral && `Num. ${u.numeral}`, u.literal && `Lit. ${u.literal}`, u.pagina && `Pág. ${u.pagina}`].filter(Boolean).join(' · ');
                  return (
                    <tr key={e.id} className={cn('align-top', (abierta === e.id || marcadas.has(e.id)) && 'bg-brand-50/50 dark:bg-brand-950/30')}>
                      <td className="px-3 py-4">
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar el registro ${e.numero}`}
                          checked={marcadas.has(e.id)}
                          onChange={(ev) =>
                            setMarcadas((m) => {
                              const n = new Set(m);
                              if (ev.target.checked) n.add(e.id);
                              else n.delete(e.id);
                              return n;
                            })
                          }
                          className="h-4 w-4 rounded border-border accent-brand-600"
                        />
                      </td>
                      <td className="px-3 py-4">
                        <span className="block font-bold tabular-nums">{e.numero}</span>
                        <Etiqueta tono={e.tipo === 'observacion' ? 'ambar' : 'azul'} className="mt-1">
                          {e.tipo === 'observacion' ? 'Observación' : 'Consulta'}
                        </Etiqueta>
                      </td>
                      <td className="px-3 py-4">
                        <span className="line-clamp-2 font-semibold">{temaDe(e) || 'Sin tema'}</span>
                        <span className="mt-0.5 block text-[12.5px] text-muted-foreground">{e.participante || (esAbsolucion ? 'Participante sin indicar' : encabezado.participante)}</span>
                      </td>
                      <td className="px-3 py-4">
                        {u.seccion}
                        <span className="mt-0.5 block text-[12.5px] text-muted-foreground">{donde || 'Sin ubicación'}</span>
                      </td>
                      <td className="px-3 py-4">
                        <Etiqueta tono={TINTE_ESTADO[estado]}>{TEXTO_ESTADO[estado]}</Etiqueta>
                        {esAbsolucion && (
                          <span className="mt-1 block text-[12.5px] text-muted-foreground">{e.absolucion ? sentencia(veredictoDe(e.absolucion)) : 'Sin absolver'}</span>
                        )}
                        {e.registradaEnSeace && (
                          <span className="mt-1 flex items-center gap-1 text-[12px] font-medium text-emerald-700 dark:text-emerald-300">
                            <ClipboardCheck className="h-3.5 w-3.5" /> En el SEACE
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex gap-2">
                          <Button variant="subtle" onClick={() => setAbierta(e.id)}>
                            <Pencil className="h-4 w-4" /> Revisar
                          </Button>
                          <Button variant="outline" size="icon" className="h-10 w-10 text-destructive hover:text-destructive" aria-label={`Eliminar el registro ${e.numero}`} onClick={() => setPorBorrar(e)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>

      <Tarjeta
        titulo="Validación y fuentes normativas"
        bajada={esAbsolucion ? 'Comprueba que las respuestas tengan sustento, estén motivadas y no dejen extremos sin atender.' : 'Comprueba que cada solicitud tenga su sustento y pida algo concreto.'}
        accion={
          <Button variant="outline" onClick={() => setVentana('diagnostico')}>
            <Search className="h-4 w-4" /> Diagnóstico del pliego
          </Button>
        }
      >
        <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
          {esAbsolucion
            ? 'El diagnóstico exige una fuente identificable, la decisión motivada y el texto que se incorpora a las bases, y señala cuando no se menciona la finalidad pública o el principio aplicable.'
            : 'El diagnóstico exige el numeral y el folio, el sustento, la norma que se vulnera si es una observación y lo que se solicita, dentro de los límites del SEACE.'} Las citas se comprueban contra la biblioteca normativa de A-LexIA.
        </p>
      </Tarjeta>

      {/* ── La barra de abajo, con lo seleccionado ── */}
      <div className="sticky bottom-20 z-20 md:bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/95 px-4 py-3 shadow-ficha-alta backdrop-blur-sm sm:px-5 sm:py-3.5">
        <div>
          <p className="text-[14px] font-bold">
            {marcadas.size > 0 ? `${marcadas.size} ${marcadas.size === 1 ? 'registro seleccionado' : 'registros seleccionados'}` : entradas.length === 1 ? 'El único registro' : `Todos los ${entradas.length} registros`}
          </p>
          <p className="hidden text-[12.5px] text-muted-foreground sm:block">
            Word institucional y preparación para el SEACE
            {cuentas.registradas > 0 && ` · ${cuentas.registradas} de ${cuentas.total} ya en el SEACE`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href={`/api/consultas/pliegos/${pliego.id}/export${seleccion}`}>
              <FileText className="h-4 w-4" /> Descargar Word
            </a>
          </Button>
          <Button variant="evaluar" onClick={() => setVentana('seace')}>
            <Link2 className="h-4 w-4" /> <span><span className="hidden sm:inline">Preparar exportación</span><span className="sm:hidden">Pasar al</span> SEACE</span>
          </Button>
        </div>
      </div>

      {incorporando && (
        <VentanaDeIncorporar
          abierta={incorporando}
          alCerrar={() => setIncorporando(null)}
          pliegoId={pliego.id}
          nomenclatura={nomenclaturaDe(encabezado)}
          formulaciones={esAbsolucion ? otros : []}
          alIncorporar={alIncorporar}
        />
      )}
      <DiagnosticoDelPliego
        abierta={ventana === 'diagnostico'}
        alCerrar={() => setVentana(null)}
        entradas={elegidas}
        esAbsolucion={esAbsolucion}
        alRevisar={(id) => {
          setVentana(null);
          setAbierta(id);
        }}
      />
      <PrepararSeace
        abierta={ventana === 'seace'}
        alCerrar={() => setVentana(null)}
        entradas={elegidas}
        esAbsolucion={esAbsolucion}
        nomenclatura={nomenclaturaDe(encabezado)}
        excel={`/api/consultas/pliegos/${pliego.id}/export${seleccion}${seleccion ? '&' : '?'}formato=excel`}
        alDiagnostico={() => setVentana('diagnostico')}
        alMarcar={() => marcarEnSeace(elegidas.map((e) => e.id), true)}
      />
      <Ventana
        abierta={porBorrar !== null}
        alCerrar={() => setPorBorrar(null)}
        titulo={`¿Eliminar el registro ${porBorrar?.numero ?? ''}?`}
        bajada="Se borra con su respuesta y no se puede recuperar. El resto del expediente no cambia."
        ancho="sm:max-w-lg"
        acciones={
          <>
            <Button variant="outline" onClick={() => setPorBorrar(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (porBorrar) void borrar(porBorrar.id);
                setPorBorrar(null);
              }}
            >
              <Trash2 className="h-4 w-4" /> Eliminar registro
            </Button>
          </>
        }
      >
        <p className="text-[14px]">{porBorrar ? temaDe(porBorrar) || 'Sin tema' : ''}</p>
      </Ventana>

      {/* ── El cajón con el detalle ── */}
      {entradaAbierta && (
        <CajonDeEntrada
          entrada={entradaAbierta}
          esAbsolucion={esAbsolucion}
          onCerrar={() => setAbierta(null)}
          onGuardar={guardarEntrada}
          onMarcarEnSeace={(r) => marcarEnSeace([entradaAbierta.id], r)}
          onBorrar={() => setPorBorrar(entradaAbierta)}
          onRevisar={(revisada) => setEntradas((p) => p.map((x) => (x.id === entradaAbierta.id ? { ...x, revisadaEn: revisada ? new Date().toISOString() : null } : x)))}
          // Un cambio devuelve el registro a «Por validar», como en el servidor.
          onCambio={(nueva) => setEntradas((p) => p.map((x) => (x.id === nueva.id ? { ...nueva, revisadaEn: null } : x)))}
        />
      )}
    </>
  );
}

/** «NO SE ACOGE» → «No se acoge»: en la tabla las mayúsculas gritan. */
const sentencia = (t: string) => t.charAt(0) + t.slice(1).toLowerCase();

/** El cajón lateral con el escrito de una solicitud. */
function CajonDeEntrada({
  entrada,
  esAbsolucion,
  onCerrar,
  onGuardar,
  onMarcarEnSeace,
  onBorrar,
  onRevisar,
  onCambio,
}: {
  entrada: Entrada;
  esAbsolucion: boolean;
  onCerrar: () => void;
  onGuardar: (id: string, cambio: Record<string, unknown>) => Promise<boolean>;
  onMarcarEnSeace: (registrada: boolean) => void;
  onBorrar: () => void;
  onRevisar: (revisada: boolean) => void;
  onCambio: (e: Entrada) => void;
}) {
  const [relato, setRelato] = useState('');
  const [bases, setBases] = useState('');
  const [redactando, setRedactando] = useState(false);
  const [decision, setDecision] = useState<Decision | ''>(entrada.absolucion?.decision ?? '');

  useEffect(() => {
    setRelato('');
    setBases('');
    setDecision(entrada.absolucion?.decision ?? '');
  }, [entrada.id, entrada.absolucion?.decision]);

  /**
   * Guarda el escrito un segundo después de la última tecla.
   *
   * Sin esto cada pulsación mandaba un PATCH con el `jsonb` entero de
   * los tramos, que son varios miles de caracteres. Un solo
   * temporizador: el último cambio gana, y se vacía al cerrar el
   * cajón para no dejar una escritura en el aire.
   */
  const pendiente = useRef<{
    reloj: ReturnType<typeof setTimeout>;
    id: string;
    cambios: Record<string, unknown>;
  } | null>(null);

  const guardarYa = useRef<() => void>(() => {});
  guardarYa.current = () => {
    const p = pendiente.current;
    if (!p) return;
    clearTimeout(p.reloj);
    pendiente.current = null;
    void onGuardar(p.id, p.cambios);
  };

  function guardarConRetardo(cambio: Record<string, unknown>) {
    // Al pasar a otra fila, lo que quedaba pendiente se escribe en la
    // suya antes de empezar a acumular para la nueva.
    if (pendiente.current && pendiente.current.id !== entrada.id) {
      guardarYa.current();
    }
    const cambios = { ...(pendiente.current?.cambios ?? {}), ...cambio };
    if (pendiente.current) clearTimeout(pendiente.current.reloj);
    const id = entrada.id;
    pendiente.current = {
      id,
      cambios,
      reloj: setTimeout(() => {
        pendiente.current = null;
        void onGuardar(id, cambios);
      }, 1000),
    };
  }

  /**
   * «He revisado…» se guarda junto con lo que quedara por escribir: si no,
   * ese cambio llegaría después y lo volvería a dejar sin revisar.
   */
  async function marcarRevisada(revisada: boolean) {
    const p = pendiente.current;
    const cambios = p && p.id === entrada.id ? p.cambios : {};
    if (p && p.id === entrada.id) {
      clearTimeout(p.reloj);
      pendiente.current = null;
    }
    onRevisar(revisada);
    if (!(await onGuardar(entrada.id, { ...cambios, revisada }))) onRevisar(!revisada);
  }

  const [editandoTexto, setEditandoTexto] = useState(false);
  useEffect(() => setEditandoTexto(false), [entrada.id]);
  const diagnostico = diagnosticar(entrada, esAbsolucion);

  // Al cerrar el cajón no se pierde el último segundo de escritura.
  useEffect(() => () => guardarYa.current(), []);

  // Escape cierra, como cualquier cajón.
  useEffect(() => {
    function alPulsar(e: KeyboardEvent) {
      if (e.key === 'Escape') onCerrar();
    }
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [onCerrar]);

  const tramos = esAbsolucion ? (entrada.absolucion?.fundamentos ?? []) : entrada.cuerpo;

  async function redactar() {
    setRedactando(true);
    try {
      const res = await fetch(`/api/consultas/entradas/${entrada.id}/redactar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          que: esAbsolucion ? 'absolucion' : 'formulacion',
          relato,
          textoDeBases: bases || undefined,
          decision: esAbsolucion && decision ? decision : undefined,
          precisiones: esAbsolucion ? entrada.absolucion?.precisiones : undefined,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        if (avisoDePlan(j)) return;
        throw new Error(j?.detail ?? j?.message ?? 'No se pudo redactar');
      }
      creditosCambiaron();

      if (esAbsolucion) {
        onCambio({
          ...entrada,
          absolucion: {
            id: entrada.id,
            numero: entrada.numero,
            decision: j.decision,
            fundamentos: j.fundamentos,
            conclusion: j.conclusion,
            precisionEnBases: j.precisionEnBases,
            avisos: j.avisos ?? [],
            termino: j.termino ?? '',
            precisiones: j.precisiones ?? [],
          },
        });
        setDecision(j.decision);
      } else {
        onCambio({
          ...entrada,
          cuerpo: j.cuerpo,
          normaVulnerada: j.normaVulnerada,
          avisos: j.avisos ?? [],
        });
      }
      const avisos = (j.avisos ?? []) as AvisoDeCita[];
      if (avisos.length > 0) {
        toast.warning(
          avisos.length === 1
            ? `Redactado, pero revisa «${avisos[0].cita}»`
            : `Redactado, pero revisa ${avisos.length} citas`,
        );
      } else {
        toast.success('Redactado');
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRedactando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 !mt-0 flex justify-end">
      <div
        className="absolute inset-0 bg-noche-950/40 backdrop-blur-[2px]"
        onClick={onCerrar}
        aria-hidden
      />
      <aside
        role="dialog"
        aria-label={`Solicitud ${entrada.numero}`}
        className="relative flex h-full w-full max-w-2xl flex-col overflow-y-auto border-l border-border bg-background shadow-2xl"
      >
        <header className="sticky top-0 z-10 flex items-start gap-3 border-b border-border bg-background/95 px-5 py-4 backdrop-blur">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[13px] font-bold text-white">
            {entrada.numero}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-bold tracking-tight">
              Revisar {entrada.tipo === 'observacion' ? 'observación' : 'consulta'} · {temaDe(entrada) || 'Sin tema'}
            </h2>
            <p className="text-[12.5px] text-muted-foreground">
              Sección {entrada.ubicacion.seccion}
              {entrada.ubicacion.numeral && ` · numeral ${entrada.ubicacion.numeral}`}
              {entrada.ubicacion.literal && ` ${entrada.ubicacion.literal}`}
              {entrada.ubicacion.pagina && ` · folio ${entrada.ubicacion.pagina}`}
            </p>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onCerrar} aria-label="Cerrar">
            <X className="h-4 w-4" />
          </Button>
        </header>

        <div className="space-y-5 px-5 py-5">
          {/* Quién y de qué */}
          <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
            <CampoCorto
              rotulo="Participante"
              valor={entrada.participante}
              ejemplo="Constructora Andina S.A.C."
              onGuardar={(v) => {
                onCambio({ ...entrada, participante: v });
                void onGuardar(entrada.id, { participante: v });
              }}
            />
            <CampoCorto
              rotulo="RUC"
              valor={entrada.ruc ?? ''}
              ejemplo="20000000001"
              onGuardar={(v) => {
                const ruc = v.replace(/\D/g, '').slice(0, 11);
                onCambio({ ...entrada, ruc });
                void onGuardar(entrada.id, { ruc });
              }}
            />
            <div className="sm:col-span-2">
            <CampoCorto
              rotulo="Tema"
              valor={entrada.tema}
              ejemplo="Experiencia del personal clave"
              onGuardar={(v) => {
                onCambio({ ...entrada, tema: v });
                void onGuardar(entrada.id, { tema: v });
              }}
            />
            </div>
          </div>

          {/* Dónde recae */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1.6fr_1.4fr_1fr_1fr_1fr_1fr]">
            <div>
              <Label className="text-[11.5px]">Tipo</Label>
              <select
                value={entrada.tipo}
                onChange={(e) => {
                  const tipo = e.target.value as 'consulta' | 'observacion';
                  onCambio({ ...entrada, tipo });
                  void onGuardar(entrada.id, { tipo });
                }}
                className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-[13px]"
              >
                <option value="consulta">Consulta</option>
                <option value="observacion">Observación</option>
              </select>
            </div>
            <div>
              <Label className="text-[11.5px]">Sección</Label>
              <select
                value={entrada.ubicacion.seccion}
                onChange={(e) => {
                  const seccion = e.target.value as 'General' | 'Específica';
                  onCambio({ ...entrada, ubicacion: { ...entrada.ubicacion, seccion } });
                  void onGuardar(entrada.id, { seccion });
                }}
                className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-[13px]"
              >
                <option value="General">General</option>
                <option value="Específica">Específica</option>
              </select>
            </div>
            {(
              [
                ['capitulo', 'Capítulo', 'III'],
                ['numeral', 'Numeral', '3.5.1'],
                ['literal', 'Literal', 'A.'],
                ['pagina', 'Página', '67'],
              ] as const
            ).map(([clave, rotulo, ejemplo]) => (
              <CampoCorto
                key={clave}
                rotulo={rotulo}
                valor={entrada.ubicacion[clave] ?? ''}
                ejemplo={ejemplo}
                onGuardar={(v) => {
                  onCambio({ ...entrada, ubicacion: { ...entrada.ubicacion, [clave]: v } });
                  void onGuardar(entrada.id, { [clave]: v });
                }}
              />
            ))}
          </div>

          {/* En la absolución hace falta delante lo que presentó el
              participante: es lo que se absuelve. Se transcribe o se
              pega, y A-LexIA lo tiene para fundamentar. En el modelo de
              César la columna del documento lleva la respuesta, no la
              solicitud, así que esto no sale al Word: sirve para
              trabajar. */}
          {esAbsolucion && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[12.5px]" htmlFor="texto-presentado">
                  Texto presentado por el participante
                </Label>
                {entrada.cuerpo.some(tramoTieneTexto) && !editandoTexto && (
                  <Button variant="ghost" size="sm" onClick={() => setEditandoTexto(true)}>
                    <Pencil className="h-3.5 w-3.5" /> Corregir
                  </Button>
                )}
              </div>
              {entrada.cuerpo.some(tramoTieneTexto) && !editandoTexto ? (
                // Lo importado se enseña entero, con sus rótulos y sus normas.
                <p id="texto-presentado" className="mt-1 max-h-80 overflow-y-auto whitespace-pre-line break-words rounded-lg border border-border bg-secondary/30 px-3 py-2.5 text-[13px] leading-relaxed">
                  {formulacionEnTextoSeace(entrada)}
                </p>
              ) : (
                <AreaDeParrafos
                  id="texto-presentado"
                  parrafos={entrada.cuerpo.length === 1 && !entrada.cuerpo[0].rotulo && !entrada.cuerpo[0].vinetas?.length ? entrada.cuerpo[0].parrafos : formulacionEnTextoSeace(entrada).split(/\n\n+/).filter((x) => x.trim())}
                  alCambiar={(parrafos) => {
                    const cuerpo: Tramo[] = parrafos.length > 0 ? [{ rotulo: null, parrafos }] : [];
                    setEditandoTexto(true);
                    onCambio({ ...entrada, cuerpo });
                    guardarConRetardo({ cuerpo });
                  }}
                  filas={6}
                  placeholder="Transcribe o pega aquí la consulta u observación tal como la presentó el participante."
                  className="mt-1 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-[13px] leading-relaxed outline-none focus:border-brand-400 focus-visible:ring-2 focus-visible:ring-ring"
                />
              )}
              <p className="mt-1 text-[12px] text-muted-foreground">
                {entrada.cuerpo.length === 0 ? 'Sin esto no se puede absolver: A-LexIA necesita saber qué se pregunta.' : 'Conserva el texto original completo.'}
              </p>
            </div>
          )}

          {/* Lo que se le cuenta a A-LexIA */}
          <div className="rounded-xl border border-brand-100 bg-brand-50/50 p-4 dark:border-brand-900 dark:bg-brand-950/30">
            {esAbsolucion && (
              <div className="mb-3 sm:max-w-xs">
                <Label className="text-[11.5px]">Decisión del comité</Label>
                <select
                  value={decision}
                  onChange={(e) => setDecision(e.target.value as Decision | '')}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-[13px]"
                >
                  <option value="">Que A-LexIA la proponga</option>
                  {(Object.keys(TEXTO_DECISION) as Decision[]).map((d) => (
                    <option key={d} value={d}>
                      {TEXTO_DECISION[d]}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <Label className="text-[11.5px]">
              {esAbsolucion
                ? 'Qué quiere argumentar el comité'
                : 'Cuenta el caso con tus palabras'}
            </Label>
            <textarea
              value={relato}
              onChange={(e) => setRelato(e.target.value)}
              rows={3}
              placeholder={
                esAbsolucion
                  ? 'Ej.: la exigencia se sostiene por la envergadura del tramo, 91 km y S/ 5.3 millones…'
                  : 'Ej.: las bases limitan la experiencia a vías departamentales y dejan fuera la red vecinal, que es técnicamente idéntica…'
              }
              className="mt-1 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-[13px] outline-none focus:border-brand-400"
            />
            <details className="mt-2">
              <summary className="cursor-pointer text-[12px] font-medium text-muted-foreground hover:text-foreground">
                Pegar el extremo de las bases (opcional, mejora la redacción)
              </summary>
              <textarea
                value={bases}
                onChange={(e) => setBases(e.target.value)}
                rows={4}
                placeholder="Copia aquí el texto del numeral, tal como figura en las bases."
                className="mt-2 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-[12.5px] outline-none focus:border-brand-400"
              />
            </details>
            <Button
              size="sm"
              onClick={redactar}
              disabled={redactando || (esAbsolucion && entrada.cuerpo.length === 0)}
              className="mt-3"
            >
              {redactando ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {esAbsolucion ? 'Redactar la absolución' : 'Redactar con A-LexIA'}
            </Button>
          </div>

          <CitasPorRevisar
            avisos={esAbsolucion ? (entrada.absolucion?.avisos ?? []) : entrada.avisos}
          />

          {/* El escrito, tramo por tramo */}
          <TramosEditables
            tramos={tramos}
            vacio={
              esAbsolucion
                ? 'Todavía no hay absolución. Elige la decisión, cuenta el argumento y pulsa «Redactar la absolución».'
                : 'Todavía no hay escrito. Cuenta el caso arriba y pulsa «Redactar con A-LexIA».'
            }
            onCambio={(nuevos) => {
              if (esAbsolucion && entrada.absolucion) {
                onCambio({
                  ...entrada,
                  absolucion: { ...entrada.absolucion, fundamentos: nuevos },
                });
                guardarConRetardo({ fundamentos: nuevos });
              } else {
                onCambio({ ...entrada, cuerpo: nuevos });
                guardarConRetardo({ cuerpo: nuevos });
              }
            }}
          />

          {esAbsolucion && entrada.absolucion && (
            <LoQuePrecisaLaEntidad
              precisiones={entrada.absolucion.precisiones ?? []}
              redactando={redactando}
              alCambiar={(precisiones) => {
                if (!entrada.absolucion) return;
                onCambio({ ...entrada, absolucion: { ...entrada.absolucion, precisiones } });
                guardarConRetardo({ precisiones });
              }}
              alRedactar={redactar}
            />
          )}

          {esAbsolucion && entrada.absolucion?.decision === 'aclara' && (
            <div className="sm:max-w-xs">
              <Label htmlFor="termino" className="text-[11.5px]">Cómo empieza la respuesta</Label>
              <select
                id="termino"
                value={entrada.absolucion.termino || TEXTO_DECISION.aclara}
                onChange={(e) => {
                  if (!entrada.absolucion) return;
                  onCambio({ ...entrada, absolucion: { ...entrada.absolucion, termino: e.target.value } });
                  void onGuardar(entrada.id, { termino: e.target.value });
                }}
                className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-[13px]"
              >
                {[...new Set([...TERMINOS_DE_ACLARACION, ...(entrada.absolucion.termino ? [entrada.absolucion.termino] : [])])].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          )}

          {esAbsolucion ? (
            <>
              <CampoLargo
                rotulo="Conclusión"
                valor={entrada.absolucion?.conclusion ?? ''}
                ejemplo="En consecuencia, se ratifica el requisito conforme a las bases originales."
                onGuardar={(v) => {
                  if (entrada.absolucion) {
                    onCambio({
                      ...entrada,
                      absolucion: { ...entrada.absolucion, conclusion: v },
                    });
                  }
                  void onGuardar(entrada.id, { conclusion: v });
                }}
              />
              <CampoLargo
                rotulo="Precisión que se incorpora a las bases integradas"
                valor={entrada.absolucion?.precisionEnBases ?? ''}
                ejemplo="Se reformula el numeral 3.5.1.A incorporando la red vial vecinal o rural."
                onGuardar={(v) => {
                  if (entrada.absolucion) {
                    onCambio({
                      ...entrada,
                      absolucion: { ...entrada.absolucion, precisionEnBases: v },
                    });
                  }
                  void onGuardar(entrada.id, { precisionEnBases: v });
                }}
              />
            </>
          ) : (
            entrada.tipo === 'observacion' && (
              <CampoLargo
                rotulo="Artículo y norma que se vulnera"
                valor={entrada.normaVulnerada}
                ejemplo="Artículo 46.3 de la Ley N° 32069 y numeral 44.6 de su Reglamento."
                onGuardar={(v) => {
                  onCambio({ ...entrada, normaVulnerada: v });
                  void onGuardar(entrada.id, { normaVulnerada: v });
                }}
              />
            )
          )}

          <ParaElSeace entrada={entrada} esAbsolucion={esAbsolucion} onMarcar={onMarcarEnSeace} />

          <Button variant="ghost" size="sm" onClick={onBorrar} className="text-destructive">
            <Trash2 className="h-3.5 w-3.5" />
            Eliminar este registro
          </Button>
        </div>

        {/* El visto de la persona, siempre a la mano (prototipo de César):
            no se puede dar mientras falte algo. */}
        <footer className="sticky bottom-0 z-10 mt-auto space-y-3 border-t border-border bg-background px-5 py-4">
          <details open={diagnostico.faltan.length > 0 && diagnostico.faltan.length <= 4}>
            <summary className="flex cursor-pointer items-center gap-2 text-[13.5px] font-bold">
              {diagnostico.faltan.length ? <CircleAlert className="h-4 w-4 text-amber-600" /> : <CircleCheck className="h-4 w-4 text-emerald-600" />}
              Diagnóstico del sustento: {diagnostico.faltan.length === 0 ? 'completo' : diagnostico.faltan.length === 1 ? 'un punto por resolver' : `${diagnostico.faltan.length} puntos por resolver`}
            </summary>
            <div className="max-h-32 overflow-y-auto">
              <ListaDeFaltas faltan={diagnostico.faltan} conviene={diagnostico.conviene} completo="Tiene lo que exige el formato. Revísalo y dale tu visto." />
            </div>
          </details>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className={cn('flex min-w-0 flex-1 basis-64 items-start gap-2.5 text-[13px]', diagnostico.faltan.length ? 'text-muted-foreground' : 'cursor-pointer')}>
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-border accent-brand-600"
                disabled={diagnostico.faltan.length > 0 || redactando}
                checked={!!entrada.revisadaEn && diagnostico.faltan.length === 0}
                onChange={(e) => void marcarRevisada(e.target.checked)}
              />
              He revisado el texto, la evidencia y la aplicabilidad de las fuentes.
            </label>
            <Button onClick={onCerrar}>
              <Check className="h-4 w-4" /> Guardar y cerrar
            </Button>
          </div>
        </footer>
      </aside>
    </div>
  );
}

/** Lo que solo puede definir la entidad: A-LexIA pregunta y no lo inventa. */
function LoQuePrecisaLaEntidad({
  precisiones,
  redactando,
  alCambiar,
  alRedactar,
}: {
  precisiones: PrecisionDeLaEntidad[];
  redactando: boolean;
  alCambiar: (p: PrecisionDeLaEntidad[]) => void;
  alRedactar: () => void;
}) {
  if (!precisiones.length) return null;
  const faltan = precisiones.filter((p) => !p.respuesta.trim()).length;
  return (
    <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50/70 p-4 dark:border-amber-800 dark:bg-amber-950/30">
      <div>
        <p className="text-[13px] font-bold text-amber-900 dark:text-amber-200">Lo que debe precisar la entidad</p>
        <p className="text-[12.5px] text-amber-900/80 dark:text-amber-200/80">
          {faltan ? 'Estos datos no constan en las bases ni en el informe. Respóndelos y vuelve a redactar para que la absolución los incluya.' : 'Respondido. Vuelve a redactar si la absolución todavía no lo incluye.'}
        </p>
      </div>
      {precisiones.map((p, i) => (
        <div key={i}>
          <Label htmlFor={`precision-${i}`} className="text-[12.5px]">{p.pregunta}</Label>
          <Input
            id={`precision-${i}`}
            value={p.respuesta}
            maxLength={2000}
            placeholder="Lo que define el área usuaria"
            onChange={(e) => alCambiar(precisiones.map((x, k) => (k === i ? { ...x, respuesta: e.target.value } : x)))}
            className="mt-1 bg-background text-[13px]"
          />
        </div>
      ))}
      <Button size="sm" onClick={alRedactar} disabled={redactando || faltan === precisiones.length}>
        {redactando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
        Redactar con estos datos
      </Button>
    </div>
  );
}

/**
 * Las citas que el auditor no pudo respaldar.
 *
 * No se borran del escrito ni se corrigen solas: se enseñan aquí para
 * que quien firma decida. Un escrito que va a una entidad no puede
 * llevar una norma que un programa quitó por su cuenta, ni una que
 * nadie comprobó.
 */
/**
 * Cada campo del formulario del SEACE, en su orden, listo para copiar y
 * pegar con la sesión de la persona (César, doc 29, 21/12/2026: «no estar
 * copiando y pegando» todo el escrito). El SEACE no tiene carga masiva ni
 * API, y A-LexIA no entra con sus credenciales.
 */
function ParaElSeace({
  entrada,
  esAbsolucion,
  onMarcar,
}: {
  entrada: Entrada;
  esAbsolucion: boolean;
  onMarcar: (registrada: boolean) => void;
}) {
  const a = entrada.absolucion;
  if (esAbsolucion && !a) return null;
  const u = entrada.ubicacion;
  const campos: Array<{ rotulo: string; valor: string; limite?: number }> = esAbsolucion && a
    ? [
        { rotulo: 'Estado', valor: estadoEnElSeace(a.decision) ?? '' },
        { rotulo: 'Análisis', valor: absolucionEnTextoSeace(a), limite: LIMITES_SEACE.texto },
        { rotulo: 'Precisión de aquello que se incorporará en las Bases', valor: a.precisionEnBases.trim(), limite: LIMITES_SEACE.precision },
      ]
    : [
        { rotulo: 'Tipo', valor: entrada.tipo === 'observacion' ? 'Observación' : 'Consulta' },
        { rotulo: 'Sección', valor: u.seccion },
        { rotulo: 'Numeral', valor: u.numeral.trim(), limite: LIMITES_SEACE.numeral },
        { rotulo: 'Literal', valor: u.literal.trim(), limite: LIMITES_SEACE.literal },
        { rotulo: 'Página', valor: u.pagina.trim(), limite: LIMITES_SEACE.pagina },
        { rotulo: 'Consulta u observación', valor: formulacionEnTextoSeace(entrada), limite: LIMITES_SEACE.texto },
        ...(entrada.tipo === 'observacion'
          ? [{ rotulo: 'Artículo y norma que se vulnera', valor: entrada.normaVulnerada.trim(), limite: LIMITES_SEACE.norma }]
          : []),
      ];
  const sinEstado = esAbsolucion && a && !estadoEnElSeace(a.decision);
  return (
    <details className="rounded-xl border border-border">
      <summary className="cursor-pointer px-4 py-3 text-[13px] font-semibold">Para registrarla en el SEACE</summary>
      <div className="space-y-3 border-t border-border px-4 py-3">
        <p className="text-[12.5px] leading-relaxed text-muted-foreground">
          Cada campo en el orden del formulario, en texto plano. Entra al SEACE con tu usuario y pega cada uno.
        </p>
        <AbrirSeace size="sm" />
        {sinEstado && (
          <p className="text-[12.5px] leading-relaxed text-amber-700 dark:text-amber-300">
            El SEACE solo tiene tres estados: elige en el formulario el que corresponda. «{veredictoDe(a)}» ya va al inicio del análisis.
          </p>
        )}
        {campos.map((c) => {
          const largo = c.valor.length;
          const pasa = c.limite !== undefined && largo > c.limite;
          return (
            <div key={c.rotulo} className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold">{c.rotulo}</span>
                {c.limite !== undefined && (
                  <span className={cn('font-mono text-[11.5px]', pasa ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
                    {largo}/{c.limite}
                  </span>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto h-7"
                  disabled={!c.valor}
                  onClick={() =>
                    void navigator.clipboard.writeText(c.valor).then(
                      () => toast.success(`«${c.rotulo}» copiado`),
                      () => toast.error('No se pudo copiar'),
                    )
                  }
                >
                  <Copy className="h-3.5 w-3.5" /> Copiar
                </Button>
              </div>
              <p className={cn('line-clamp-3 whitespace-pre-line rounded-lg bg-secondary/50 px-3 py-2 text-[12.5px]', !c.valor && 'text-muted-foreground')}>
                {c.valor || 'Vacío'}
              </p>
              {pasa && <p className="text-[12px] text-destructive">No cabe: el SEACE admite {c.limite} caracteres. Acórtalo antes de registrarlo.</p>}
            </div>
          );
        })}
        {entrada.registradaEnSeace ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-[12.5px] text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            <ClipboardCheck className="h-3.5 w-3.5" />
            Marcaste que la registraste en el SEACE el{' '}
            {new Date(entrada.registradaEnSeace).toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })}.
            <Button variant="ghost" size="sm" className="ml-auto h-7" onClick={() => onMarcar(false)}>
              Desmarcar
            </Button>
          </div>
        ) : (
          <Button variant="outline" size="sm" onClick={() => onMarcar(true)}>
            <ClipboardCheck className="h-3.5 w-3.5" />
            Ya la registré en el SEACE
          </Button>
        )}
      </div>
    </details>
  );
}

function CitasPorRevisar({ avisos }: { avisos: AvisoDeCita[] }) {
  if (avisos.length === 0) return null;
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 dark:border-amber-800 dark:bg-amber-950/30">
      <p className="flex items-center gap-1.5 text-[12px] font-bold text-amber-800 dark:text-amber-300">
        <TriangleAlert className="h-3.5 w-3.5" />
        {avisos.length === 1 ? 'Una cita por comprobar' : `${avisos.length} citas por comprobar`}
      </p>
      <ul className="mt-2 space-y-1.5">
        {avisos.map((a, i) => (
          <li key={i} className="text-[12px] leading-relaxed text-amber-900 dark:text-amber-200">
            <span className="font-semibold">{a.cita}</span> — {a.motivo}.
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11.5px] text-amber-700 dark:text-amber-400">
        A-LexIA no las borra. Corrígelas o quítalas del texto antes de presentar el
        escrito.
      </p>
    </div>
  );
}

/** Los tramos del escrito, cada uno editable por separado. */
function TramosEditables({
  tramos,
  vacio,
  onCambio,
}: {
  tramos: Tramo[];
  vacio: string;
  onCambio: (t: Tramo[]) => void;
}) {
  /**
   * Cambia, o quita con `null`, la viñeta `k` del tramo `i`.
   *
   * «Qué dice la norma» viene en viñetas y una de sus normas puede
   * estar mal citada: sin esto habría que rehacer el tramo entero para
   * corregir un artículo.
   */
  function onVineta(
    i: number,
    k: number,
    cambio: { titulo?: string; texto?: string } | null,
  ) {
    onCambio(
      tramos.map((t, j) => {
        if (j !== i) return t;
        const vinetas = [...(t.vinetas ?? [])];
        if (cambio === null) vinetas.splice(k, 1);
        else vinetas[k] = { ...vinetas[k], ...cambio };
        return { ...t, vinetas };
      }),
    );
  }

  if (tramos.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-[12.5px] text-muted-foreground">
        {vacio}
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {tramos.map((t, i) => (
        <div
          key={`${t.rotulo ?? 'sin'}-${i}`}
          className="rounded-xl border border-border bg-card p-3.5"
        >
          <p
            data-rotulo-tramo
            className="text-[11px] font-bold uppercase tracking-[0.1em] text-brand-700 dark:text-brand-300"
          >
            {t.rotulo ?? 'Cierre'}
          </p>
          <AreaDeParrafos
            etiqueta={t.rotulo ?? 'Cierre'}
            parrafos={t.parrafos}
            alCambiar={(parrafos) => onCambio(tramos.map((x, j) => (j === i ? { ...x, parrafos } : x)))}
            filas={Math.min(14, Math.max(3, Math.ceil(t.parrafos.join(' ').length / 90)))}
            className="mt-1.5 w-full resize-y bg-transparent text-[13px] leading-relaxed outline-none"
          />
          {(t.vinetas ?? []).length > 0 && (
            <ul className="mt-2 space-y-2.5 border-t border-border pt-2.5">
              {(t.vinetas ?? []).map((v, k) => (
                <li key={k} className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                  <div className="min-w-0 flex-1">
                    <input
                      value={v.titulo ?? ''}
                      onChange={(e) => onVineta(i, k, { titulo: e.target.value })}
                      placeholder="Norma o principio"
                      className="w-full bg-transparent text-[12.5px] font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground"
                    />
                    <textarea
                      value={v.texto}
                      onChange={(e) => onVineta(i, k, { texto: e.target.value })}
                      rows={Math.min(6, Math.max(2, Math.ceil(v.texto.length / 80)))}
                      className="w-full resize-y bg-transparent text-[12.5px] leading-relaxed text-muted-foreground outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onVineta(i, k, null)}
                    title="Quitar esta norma"
                    className="mt-1 h-6 w-6 shrink-0 rounded-md text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  >
                    <X className="mx-auto h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

function CampoCorto({
  rotulo,
  valor,
  ejemplo,
  onGuardar,
}: {
  rotulo: string;
  valor: string;
  ejemplo: string;
  onGuardar: (v: string) => void;
}) {
  const [texto, setTexto] = useState(valor);
  useEffect(() => setTexto(valor), [valor]);
  return (
    <div>
      <Label className="text-[11.5px]">{rotulo}</Label>
      <Input
        value={texto}
        placeholder={ejemplo}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => texto !== valor && onGuardar(texto)}
        className="mt-1 h-9 text-[13px]"
      />
    </div>
  );
}

function CampoLargo({
  rotulo,
  valor,
  ejemplo,
  onGuardar,
}: {
  rotulo: string;
  valor: string;
  ejemplo: string;
  onGuardar: (v: string) => void;
}) {
  const [texto, setTexto] = useState(valor);
  useEffect(() => setTexto(valor), [valor]);
  return (
    <div>
      <Label className="text-[11.5px]">{rotulo}</Label>
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => texto !== valor && onGuardar(texto)}
        rows={2}
        placeholder={ejemplo}
        className="mt-1 w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-[13px] outline-none focus:border-brand-400"
      />
    </div>
  );
}

/**
 * Un texto de varios párrafos. Guarda lo que se teclea tal cual y entrega los
 * párrafos: con el valor atado a la lista, la línea en blanco desaparecía al
 * escribirla y no se podía empezar un párrafo nuevo.
 */
function AreaDeParrafos({ parrafos, alCambiar, filas, etiqueta, ...resto }: { parrafos: string[]; alCambiar: (p: string[]) => void; filas: number; etiqueta?: string; id?: string; placeholder?: string; className?: string }) {
  const partir = (t: string) => t.split(/\n\n+/).filter((x) => x.trim());
  const [texto, setTexto] = useState(() => parrafos.join('\n\n'));
  const fuera = parrafos.join('\n\n');
  const ultimo = useRef(fuera);
  useEffect(() => {
    // Solo si cambió desde fuera (otra fila, o A-LexIA volvió a redactar).
    if (fuera !== ultimo.current) setTexto(fuera);
    ultimo.current = fuera;
  }, [fuera]);
  return (
    <textarea
      {...resto}
      aria-label={etiqueta}
      rows={filas}
      value={texto}
      onChange={(e) => {
        setTexto(e.target.value);
        const p = partir(e.target.value);
        ultimo.current = p.join('\n\n');
        alCambiar(p);
      }}
    />
  );
}
