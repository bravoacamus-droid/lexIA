'use client';

/**
 * Formulario de requerimiento generado desde la plantilla.
 *
 * Recorre las secciones de la plantilla y pinta el control que
 * corresponde a cada bloque. No hay ningún campo escrito a mano aquí: al
 * codificar las catorce plantillas restantes, esta pantalla las soporta
 * sin cambios.
 *
 * El panel derecho muestra lo que devuelve el servidor —qué falta, qué
 * topes se incumplen, qué secciones quedaron fuera— y no lo recalcula por
 * su cuenta, para que el aviso que ve el usuario sea exactamente el que
 * se aplica al exportar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ArrowRight,
  FileDown,
  AlertTriangle,
  CircleAlert,
  EyeOff,
  FileText,
  LayoutList,
  Check,
  Loader2,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Plus,
  RotateCcw,
  ListChecks,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { ArchivosOriginales } from '@/components/app/archivos-originales';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import type {
  PlantillaRequerimiento,
  Seccion,
  Bloque,
} from '@/lib/generadores/plantilla-tipos';
import type {
  RespuestasRequerimiento,
  Falta,
  Aviso,
  ApartadoExtra,
  DestinoRespuesta,
  MarcadorLista,
} from '@/lib/generadores/ensamblador';
import {
  apartadosOrdenados,
  hijasOrdenadas,
  // Se renombra: aquí `bloqueVisible` ya es la función que PINTA un
  // bloque, y esta decide si el bloque existe.
  bloqueVisible as bloqueAplica,
  campoOpcionPropia,
  ensamblarRequerimiento,
  seccionVisible,
  montoDe,
  nuevoIdExtra,
  numeralDeHija,
  rotuloDeNumeral,
  serieDeLetras,
} from '@/lib/generadores/ensamblador';
import {
  anclaApartado,
  anclaBloque,
  construirIndice,
  resumenIndice,
} from '@/lib/generadores/indice';
import { huecosEnElTexto, rellenarHueco } from '@/lib/generadores/huecos-en-el-texto';
import { apartadosFuera, motivosDeLaGeneracion } from '@/lib/generadores/fuera-del-documento';
import type { RevisionTabla } from '@/lib/generadores/revisor-tabla';
import {
  ControlCampo,
  ControlOpcion,
  ControlParrafo,
  ControlRedactado,
  ControlTabla,
  ControlTablaRepetible,
  TextoFijo,
} from './bloques';
import { RevisionGlobal } from './revision-global';
import { CargarProyecto } from './cargar-proyecto';
import { EvaluarLoGenerado } from './evaluar-lo-generado';
import { ListaDeFuera, MotivoDeFuera, QuitarApartado } from './fuera-del-documento';
import { Entrevista } from './entrevista';
import { ApartadoPropio } from './apartado-propio';
import { BarraDePendientes, DocumentoVivo } from './documento-vivo';
import { IndiceDocumento, irA } from './indice-documento';
import { MigaDePan } from '@/components/app/seccion/piezas';
import { expedienteVacio } from '@/lib/generadores/fichas/expediente';
import { relatoDelExpediente } from '@/lib/generadores/fichas/reglas';
import { seguirAlAsistente } from '@/lib/generadores/lo-que-ya-se-sabe';
import type { Expediente } from '@/lib/generadores/fichas/tipos';
import { tipoDePlantilla } from '@/lib/generadores/rutas';
import { BarraDePasos } from './nuevo/barra-de-pasos';
import { guardarBorrador, tomarRecado, type Recado } from './nuevo/borradores-locales';
import { PasoNecesidad } from './nuevo/paso-necesidad';
import { PasoRevision } from './nuevo/paso-revision';
import { EntrevistaAdaptativa } from './nuevo/entrevista-adaptativa';
import { PasoVerificacion, type Cambio } from './nuevo/paso-verificacion';
import { RutaDelRequerimiento } from './nuevo/ruta-del-requerimiento';
import { etiquetaDe } from '@/lib/generadores/datos-de-la-entidad';

interface Estado {
  faltantes: Falta[];
  avisos: Aviso[];
  omitidas: string[];
}

interface Props {
  id: string;
  /** De quién es, para el borrador que se empieza con otra vía. */
  usuario: string;
  plantilla: PlantillaRequerimiento;
  inicial: {
    denominacion: string;
    cuantia: number | null;
    respuestas: RespuestasRequerimiento;
    status: string;
  };
  estadoInicial: Estado;
}

const BORRADOR = 3;
const REVISION = 4;

export function FormularioRequerimiento({ id, usuario, plantilla, inicial, estadoInicial }: Props) {
  const router = useRouter();
  const [denominacion, setDenominacion] = useState(inicial.denominacion);
  const [cuantia, setCuantia] = useState(inicial.cuantia?.toString() ?? '');
  const [r, setR] = useState<RespuestasRequerimiento>(inicial.respuestas);
  const [estado, setEstado] = useState<Estado>(estadoInicial);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(true);
  /**
   * En cuál de los cinco pasos se está (prototipo de César, 14/12/2026). Un
   * requerimiento ya creado abre en el borrador, que es lo que se venía a ver.
   */
  const [paso, setPaso] = useState(BORRADOR);
  /**
   * El borrador se lee como documento y se edita por apartados (César,
   * 28/12/2026). El formulario entero sigue estando para quien quiera ordenar
   * apartados o ver todas las casillas juntas.
   */
  const [vista, setVista] = useState<'documento' | 'formulario'>('documento');
  const [editando, setEditando] = useState<string | null>(null);
  const [masOpciones, setMasOpciones] = useState(false);
  const [escribiendo, setEscribiendo] = useState(false);
  /** El último hueco al que se saltó, para seguir desde ahí. */
  const ultimoHueco = useRef<{ id: string; puesto: number } | null>(null);
  const [status, setStatus] = useState(inicial.status);
  const [cambiandoEstado, setCambiandoEstado] = useState(false);
  const [vistaPrevia, setVistaPrevia] = useState('');
  const [descargando, setDescargando] = useState(false);
  /** Lo que dejó el asistente al crearlo. Se lee una vez y se borra. */
  const [recado, setRecado] = useState<Recado | null>(null);
  useEffect(() => {
    const r = tomarRecado(id);
    if (r) setRecado(r);
  }, [id]);

  /** Los que se crearon antes del asistente no tienen expediente: se deduce. */
  const expediente = useMemo<Expediente>(() => {
    if (r.expediente) return r.expediente;
    const tipo = tipoDePlantilla(plantilla.id);
    const vacio = expedienteVacio(tipo?.via ?? null);
    return {
      ...vacio,
      objeto: tipo?.objeto ?? null,
      tipo: tipo?.id ?? null,
      que: inicial.denominacion,
      monto: inicial.cuantia?.toString() ?? '',
      items: [{ ...vacio.items[0], nombre: inicial.denominacion.slice(0, 400) }],
    };
  }, [inicial.cuantia, inicial.denominacion, plantilla.id, r.expediente]);
  const expedienteActual = useRef(expediente);
  expedienteActual.current = expediente;

  // ── Guardado ────────────────────────────────────────────────────────
  // Se agrupa el guardado en vez de disparar uno por tecla: escribir un
  // párrafo largo lanzaría cientos de peticiones.
  const pendiente = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ultimo = useRef({ denominacion, cuantia, r });
  ultimo.current = { denominacion, cuantia, r };

  const guardar = useCallback(async () => {
    if (pendiente.current) clearTimeout(pendiente.current);
    pendiente.current = null;
    setGuardando(true);
    const v = ultimo.current;
    try {
      const res = await fetch(`/api/generadores/requerimientos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          denominacion: v.denominacion,
          // Se manda tal cual: el servidor la interpreta con el mismo
          // analizador que lee los importes de las plantillas. Antes se
          // convertía aquí con Number(), y "100,000.00" salía NaN, la
          // petición devolvía 400 y no se guardaba nada de lo escrito.
          cuantia: v.cuantia.trim() || null,
          respuestas: v.r,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      // El servidor avisa de lo que no pudo interpretar —una cuantía mal
      // escrita, por ejemplo—. Sin esto el usuario ve "Guardado" y el
      // dato no está, que es justo la queja que hubo.
      const guardado = (await res.json().catch(() => null)) as { avisos?: string[] } | null;
      for (const aviso of guardado?.avisos ?? []) toast.warning(aviso);

      // Se relee el estado del servidor: los avisos de topes dependen de
      // la cuantía, que también acaba de cambiar.
      const detalle = await fetch(`/api/generadores/requerimientos/${id}`, {
        cache: 'no-store',
      });
      if (detalle.ok) {
        // Se comprueba la forma antes de guardarla: un `estado` ausente
        // dejaba el componente con undefined y la siguiente pintada
        // reventaba en estado.avisos, que es justo la pantalla en blanco
        // sin información que reportó César.
        const j = (await detalle.json()) as { estado?: Partial<Estado>; vista_previa?: string };
        setVistaPrevia(j?.vista_previa ?? '');
        if (j?.estado && Array.isArray(j.estado.avisos)) {
          setEstado({
            faltantes: j.estado.faltantes ?? [],
            avisos: j.estado.avisos ?? [],
            omitidas: j.estado.omitidas ?? [],
          });
        }
      }
      // Si se siguió escribiendo mientras guardaba, aún queda por guardar.
      if (ultimo.current.r === v.r && ultimo.current.cuantia === v.cuantia) setGuardado(true);
      return true;
    } catch (e) {
      toast.error('No se pudo guardar', { description: (e as Error).message });
      return false;
    } finally {
      setGuardando(false);
    }
  }, [id]);

  const marcarSucio = useCallback(() => {
    setGuardado(false);
    if (pendiente.current) clearTimeout(pendiente.current);
    pendiente.current = setTimeout(guardar, 1200);
  }, [guardar]);

  useEffect(() => {
    // Al salir se guarda lo de los últimos segundos: antes solo se cancelaba
    // el guardado y lo recién escrito se perdía.
    return () => {
      if (pendiente.current) void guardar();
    };
  }, [guardar]);

  const cambiarExpediente = useCallback(
    (c: Cambio) => {
      const previo = expedienteActual.current;
      const cambio = typeof c === 'function' ? c(previo) : c;
      const nuevo = { ...previo, ...cambio };
      expedienteActual.current = nuevo;
      // Lo que se cambia en los pasos del asistente se cambia también en el
      // documento, salvo que ahí se haya escrito otra cosa.
      setR((p) => ({ ...seguirAlAsistente(plantilla, p, previo, nuevo), expediente: nuevo }));
      // El monto del paso 2 y la cuantía del documento son el mismo dato.
      if (cambio.monto !== undefined) setCuantia(cambio.monto);
      marcarSucio();
    },
    [marcarSucio, plantilla],
  );

  const irAlPaso = (n: number) => {
    setPaso(n);
    window.scrollTo({ top: 0 });
    // La revisión habla de lo guardado: los topes los calcula el servidor.
    if (n === REVISION) void guardar();
  };

  /** Otro requerimiento con los mismos datos y, si toca, otra vía. */
  const empezarOtro = (cambio: Partial<Expediente>) => {
    const nuevo = crypto.randomUUID();
    const ok = guardarBorrador(usuario, {
      id: nuevo,
      expediente: { ...expediente, ...cambio },
      paso: 0,
      documento: null,
      actualizado: new Date().toISOString(),
    });
    if (ok) router.push(`/generador/requerimiento-plantilla/nuevo?b=${nuevo}`);
    else toast.error('El navegador no permite guardar el borrador');
  };

  async function cambiarEstado(s: 'draft' | 'review') {
    setCambiandoEstado(true);
    try {
      await guardar();
      const res = await fetch(`/api/generadores/requerimientos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: s }),
      });
      if (!res.ok) throw new Error('Vuelve a intentarlo en un momento.');
      setStatus(s);
      toast.success(s === 'review' ? 'Listo para revisión de la DEC' : 'Vuelve a ser un borrador');
    } catch (e) {
      toast.error('No se pudo cambiar el estado', { description: (e as Error).message });
    } finally {
      setCambiandoEstado(false);
    }
  }

  async function descargar() {
    setDescargando(true);
    // El Word sale de lo guardado: sin esto salía sin lo último escrito.
    const ok = guardado || (await guardar());
    setDescargando(false);
    if (ok) window.location.assign(`/api/generadores/requerimientos/${id}/export?format=docx`);
  }

  // ── Mutadores ───────────────────────────────────────────────────────
  const setCampo = (k: string, v: string) => {
    setR((p) => ({ ...p, campos: { ...p.campos, [k]: v } }));
    // La denominación del expediente y la del cuadro de datos son la misma:
    // se escribe en el documento y el expediente la sigue. Antes se
    // pedía tres veces —al crear, en el expediente y en el cuadro de datos—.
    if (k === 'denominacion') setDenominacion(v);
    marcarSucio();
  };
  const setRedaccion = (k: string, v: string) => {
    setR((p) => ({ ...p, redacciones: { ...p.redacciones, [k]: v } }));
    marcarSucio();
  };
  const setOpcion = (k: string, v: string) => {
    setR((p) => ({ ...p, opciones: { ...p.opciones, [k]: v } }));
    marcarSucio();
  };
  const setTabla = (k: string, v: string[][]) => {
    setR((p) => ({ ...p, tablas: { ...p.tablas, [k]: v } }));
    marcarSucio();
  };
  /** Escribe un texto donde corresponda, venga de donde venga. */
  const escribirEn = (destino: DestinoRespuesta, bloqueId: string, texto: string) => {
    if (destino === 'campos') setCampo(bloqueId, texto);
    else if (destino === 'redacciones') setRedaccion(bloqueId, texto);
    else cambiarExtra(bloqueId, { texto });
  };

  // ── Apartados propios y su colocación ───────────────────────────────

  const cambiarExtra = (idExtra: string, cambio: Partial<ApartadoExtra>) => {
    setR((p) => ({
      ...p,
      extras: p.extras.map((e) => (e.id === idExtra ? { ...e, ...cambio } : e)),
    }));
    marcarSucio();
  };

  /**
   * Crea un apartado propio.
   *
   * Sin `dentroDe` es de primer nivel y se coloca al final del orden,
   * desde donde el usuario lo sube. Con `dentroDe` cuelga de esa
   * sección y no entra en el orden de primer nivel: su sitio es el de
   * su madre.
   */
  const anadirExtra = (dentroDe?: string) => {
    setR((p) => {
      const extra: ApartadoExtra = {
        id: nuevoIdExtra(p.extras),
        titulo: '',
        texto: '',
        ...(dentroDe ? { dentroDe } : {}),
      };
      if (dentroDe) return { ...p, extras: [...p.extras, extra] };
      const orden = apartadosOrdenados(plantilla, p).map((a) => a.id);
      return { ...p, extras: [...p.extras, extra], orden: [...orden, extra.id] };
    });
    marcarSucio();
  };

  const borrarExtra = (idExtra: string) => {
    setR((p) => ({
      ...p,
      extras: p.extras.filter((e) => e.id !== idExtra),
      orden: p.orden.filter((x) => x !== idExtra),
    }));
    marcarSucio();
  };

  /**
   * Sube o baja un apartado de primer nivel.
   *
   * Se intercambia con el siguiente apartado VISIBLE, no con el
   * siguiente de la lista: si en medio hay una sección apagada por su
   * condición, saltársela es lo que el usuario espera —de lo contrario
   * pulsa y no se mueve nada—.
   */
  /**
   * Sube o baja una subsección dentro de su apartado.
   *
   * Observación de César (agosto de 2026): "la funcionalidad de subir y
   * bajar debe añadirse para todos los numerales y no solo para los
   * principales". Se salta lo que está apagado, igual que arriba: mover
   * por encima de un apartado que no va a salir en el documento
   * confunde, porque el número no cambia.
   */
  const moverHija = (madre: Seccion, idHija: string, direccion: -1 | 1) => {
    setR((p) => {
      const hijas = hijasOrdenadas(madre, p);
      const visible = (h: Seccion) => !h.condicion || p.condiciones[h.condicion];
      const i = hijas.findIndex((h) => h.id === idHija);
      if (i < 0) return p;
      let j = i + direccion;
      while (j >= 0 && j < hijas.length && !visible(hijas[j])) j += direccion;
      if (j < 0 || j >= hijas.length) return p;
      const ids = hijas.map((h) => h.id);
      [ids[i], ids[j]] = [ids[j], ids[i]];
      return { ...p, ordenHijas: { ...p.ordenHijas, [madre.id]: ids } };
    });
    marcarSucio();
  };

  const mover = (idApartado: string, direccion: -1 | 1) => {
    setR((p) => {
      const orden = apartadosOrdenados(plantilla, p);
      const visible = (a: (typeof orden)[number]) =>
        a.tipo === 'extra' || !a.seccion.condicion || p.condiciones[a.seccion.condicion];
      const i = orden.findIndex((a) => a.id === idApartado);
      if (i < 0) return p;
      let j = i + direccion;
      while (j >= 0 && j < orden.length && !visible(orden[j])) j += direccion;
      if (j < 0 || j >= orden.length) return p;
      const ids = orden.map((a) => a.id);
      [ids[i], ids[j]] = [ids[j], ids[i]];
      return { ...p, orden: ids };
    });
    marcarSucio();
  };

  /**
   * Apartados plegados.
   *
   * Un requerimiento entero es una lista vertical larguísima —solo la
   * garantía de la prestación trae tres textos invariables seguidos— y
   * recorrerla para llegar a un apartado concreto es el problema que
   * César describió. Se pliegan por apartado, y el índice despliega
   * solo el que necesita antes de saltar.
   *
   * No se guarda en la base: es cómo mira el documento cada uno, no
   * parte del documento.
   */
  const [plegados, setPlegados] = useState<Set<string>>(new Set());

  const alternarPliegue = (idApartado: string) =>
    setPlegados((p) => {
      const n = new Set(p);
      if (n.has(idApartado)) n.delete(idApartado);
      else n.add(idApartado);
      return n;
    });

  const desplegar = useCallback((idApartado: string) => {
    setPlegados((p) => {
      if (!p.has(idApartado)) return p;
      const n = new Set(p);
      n.delete(idApartado);
      return n;
    });
  }, []);

  /** Vuelve al orden del formato oficial, sin borrar nada. */
  const restaurarOrden = () => {
    setR((p) => ({ ...p, orden: [] }));
    marcarSucio();
  };

  /**
   * Escribe de una vez el reparto de un proyecto cargado.
   *
   * Un solo `setR` en lugar de uno por apartado: veinte llamadas
   * sueltas encadenan veinte pintadas y veinte guardados.
   */
  const aplicarLote = (
    cambios: Array<{
      destino: DestinoRespuesta;
      bloqueId: string;
      texto: string;
      /** Cuando el apartado es un cuadro. */
      filas?: string[][];
    }>,
    condicionesEncendidas: string[],
  ) => {
    setR((p) => {
      const campos = { ...p.campos };
      const redacciones = { ...p.redacciones };
      const tablas = { ...p.tablas };
      let extras = p.extras;
      for (const c of cambios) {
        if (c.destino === 'campos') campos[c.bloqueId] = c.texto;
        else if (c.destino === 'redacciones') redacciones[c.bloqueId] = c.texto;
        else if (c.destino === 'tablas') {
          // El cuadro del proyecto se añade a lo que ya haya escrito la
          // entidad, detrás y sin pisarlo: si alguien ya puso dos
          // penalidades a mano, no se las borra el reparto.
          const previas = (p.tablas[c.bloqueId] ?? []).filter((f) => f.some((x) => x.trim()));
          tablas[c.bloqueId] = [...previas, ...(c.filas ?? [])];
        } else extras = extras.map((e) => (e.id === c.bloqueId ? { ...e, texto: c.texto } : e));
      }
      const condiciones = { ...p.condiciones };
      for (const k of condicionesEncendidas) condiciones[k] = true;
      return { ...p, campos, redacciones, tablas, extras, condiciones };
    });
    marcarSucio();
  };


  /**
   * Coloca lo que devolvió «Generar requerimiento».
   *
   * Los interruptores se aplican tal cual —encender y apagar—; los textos
   * y los cuadros, solo donde siga en blanco. Se generó sobre lo que había
   * en pantalla, pero la generación tarda un par de minutos y en ese rato
   * alguien puede haber escrito: lo suyo manda.
   */
  const aplicarGeneracion = (
    condicionesNuevas: Record<string, boolean>,
    cambios: Array<{ destino: DestinoRespuesta; bloqueId: string; texto: string; filas?: string[][] }>,
    nuevosExtras: Array<{ titulo: string; texto: string }> = [],
    opcionesNuevas: Record<string, string> = {},
    apagados: Array<{ id: string; razon: string }> = [],
  ) => {
    setR((p) => {
      // Lo del proyecto que el formato no prevé entra como apartado propio,
      // al final y una sola vez (César, 15/12/2026: «la clasificación del
      // tipo de envío… eso no está»). Si ya hay uno con el mismo título, no
      // se duplica.
      let extrasActuales = p.extras;
      let ordenActual = p.orden;
      const yaTitulos = new Set(p.extras.map((e) => e.titulo.trim().toLowerCase()));
      for (const n of nuevosExtras) {
        if (yaTitulos.has(n.titulo.trim().toLowerCase())) continue;
        yaTitulos.add(n.titulo.trim().toLowerCase());
        const extra: ApartadoExtra = { id: nuevoIdExtra(extrasActuales), titulo: n.titulo, texto: n.texto };
        const orden = ordenActual?.length ? ordenActual : apartadosOrdenados(plantilla, p).map((a) => a.id);
        extrasActuales = [...extrasActuales, extra];
        ordenActual = [...orden, extra.id];
      }
      const campos = { ...p.campos };
      const redacciones = { ...p.redacciones };
      const tablas = { ...p.tablas };
      const vacio = (t?: string) => !(t ?? '').trim();
      for (const c of cambios) {
        if (c.destino === 'campos' && vacio(campos[c.bloqueId])) campos[c.bloqueId] = c.texto;
        else if (c.destino === 'redacciones' && vacio(redacciones[c.bloqueId])) redacciones[c.bloqueId] = c.texto;
        else if (c.destino === 'tablas' && c.filas?.length) {
          const previas = (tablas[c.bloqueId] ?? []).filter((f) => f.some((x) => x.trim()));
          if (previas.length === 0) tablas[c.bloqueId] = c.filas;
        }
      }
      // La alternativa que el proyecto ya elegía, solo donde no se eligió.
      const opciones = { ...p.opciones };
      for (const [k, v] of Object.entries(opcionesNuevas)) if (!opciones[k]) opciones[k] = v;
      return {
        ...p,
        campos,
        redacciones,
        tablas,
        opciones,
        extras: extrasActuales,
        orden: ordenActual,
        condiciones: { ...p.condiciones, ...condicionesNuevas },
        motivos: motivosDeLaGeneracion(p.motivos, apagados),
      };
    });
    marcarSucio();
  };

  /** El título propio de un numeral que admite renombrarse. */
  const setTitulo = (id: string, v: string) => {
    setR((p) => ({ ...p, titulos: { ...p.titulos, [id]: v } }));
    marcarSucio();
  };

  /** Los cuadros que la entidad añadió a un bloque repetible. */
  const setGruposTabla = (
    k: string,
    v: Array<{ titulo: string; filas: string[][] }>,
  ) => {
    setR((p) => ({ ...p, gruposTabla: { ...p.gruposTabla, [k]: v } }));
    marcarSucio();
  };

  /** Con qué se marca una lista. Es del documento, así que se guarda. */
  const setMarcador = (k: string, v: MarcadorLista) => {
    setR((p) => ({ ...p, marcadores: { ...p.marcadores, [k]: v } }));
    marcarSucio();
  };

  const setCondicion = (k: string, v: boolean) => {
    // Si vuelve a corresponder, el motivo por el que se quitó ya no vale.
    setR((p) => ({ ...p, condiciones: { ...p.condiciones, [k]: v }, ...(v && p.motivos?.[k] ? { motivos: { ...p.motivos, [k]: '' } } : {}) }));
    marcarSucio();
  };
  /** Por qué no corresponde un apartado. No sale en el documento. */
  const setMotivo = (k: string, v: string) => {
    setR((p) => ({ ...p, motivos: { ...p.motivos, [k]: v } }));
    marcarSucio();
  };

  /**
   * Pide a A-LexIA el texto de un apartado.
   *
   * Cuando el apartado ya tiene texto, se envia: el modelo lo mejora en
   * vez de escribir otro. Antes no se enviaba nunca y el boton
   * descartaba en silencio lo que habia escrito el area usuaria.
   */
  async function redactar(
    bloqueId: string,
    aporte: string,
    textoActual: string,
  ): Promise<string | null> {
    try {
      const res = await fetch(`/api/generadores/requerimientos/${id}/redactar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bloque_id: bloqueId,
          aporte,
          texto_actual: textoActual.trim() || undefined,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        toast.error('A-LexIA no pudo redactar este apartado', {
          description: j?.detail ?? j?.error ?? `HTTP ${res.status}`,
        });
        return null;
      }
      if (!j.con_sustento) {
        toast.warning(
          j.modo === 'mejorado' ? 'Mejorado sin sustento normativo' : 'Redactado sin sustento normativo',
          {
            description: 'No se encontró norma aplicable en la biblioteca; revisa las citas.',
          },
        );
      }
      return j.texto as string;
    } catch (e) {
      toast.error('Fallo al redactar', { description: (e as Error).message });
      return null;
    }
  }

  /**
   * Pide a A-LexIA que revise una tabla.
   *
   * Se manda lo que hay en pantalla, no lo guardado: si no, revisaría la
   * versión de hace unos segundos y las observaciones no cuadrarían con
   * lo que el usuario está viendo.
   */
  async function revisarTabla(bloqueId: string, filas: string[][]) {
    try {
      const res = await fetch(`/api/generadores/requerimientos/${id}/revisar-tabla`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bloque_id: bloqueId, filas }),
      });
      const j = await res.json();
      if (!res.ok) {
        toast.error('A-LexIA no pudo revisar la tabla', {
          description: j?.detail ?? j?.error ?? `HTTP ${res.status}`,
        });
        return null;
      }
      if (!j.con_sustento && !j.vacio) {
        toast.warning('Revisada sin sustento normativo', {
          description: 'No se encontró norma aplicable en la biblioteca.',
        });
      }
      return j as { observaciones: RevisionTabla['observaciones']; filas: string[][] | null };
    } catch (e) {
      toast.error('Fallo al revisar la tabla', { description: (e as Error).message });
      return null;
    }
  }

  // ── Pintado ─────────────────────────────────────────────────────────
  const bloqueVisible = (b: Bloque, clave: string) => {
    switch (b.clase) {
      case 'campo':
        return (
          <ControlCampo
            key={clave}
            bloque={b}
            valor={r.campos[b.id] ?? ''}
            onChange={(v) => setCampo(b.id, v)}
            onMejorar={
              b.tipo === 'texto_largo'
                ? (aporte, textoActual) => redactar(b.id, aporte, textoActual)
                : undefined
            }
          />
        );
      case 'parrafo':
        return (
          <ControlParrafo
            key={clave}
            bloque={b}
            valores={r.campos}
            onChange={setCampo}
            onRedactar={(campoId, aporte, actual) => redactar(campoId, aporte, actual)}
          />
        );
      case 'opcion':
        return (
          <ControlOpcion
            key={clave}
            bloque={b}
            valor={r.opciones[b.id] ?? ''}
            onChange={(v) => setOpcion(b.id, v)}
            textoPropio={r.campos[campoOpcionPropia(b.id)] ?? ''}
            onTextoPropio={(v) => setCampo(campoOpcionPropia(b.id), v)}
          />
        );
      case 'redactado':
        return (
          <ControlRedactado
            key={clave}
            bloque={b}
            // El texto institucional se muestra desde el principio: es
            // lo que ira al documento si nadie lo toca, y el area
            // usuaria tiene que verlo para poder adaptarlo.
            valor={r.redacciones[b.id] ?? b.predeterminado ?? ''}
            onChange={(v) => setRedaccion(b.id, v)}
            marcador={r.marcadores[b.id] ?? 'vineta'}
            onMarcador={(m) => setMarcador(b.id, m)}
            onRedactar={(aporte, textoActual) => redactar(b.id, aporte, textoActual)}
          />
        );
      case 'tabla':
        // Un cuadro que se puede repetir —las características por bien—
        // se pinta con su envoltura; el resto, como siempre.
        return b.repetible ? (
          <ControlTablaRepetible
            key={clave}
            bloque={b}
            filas={r.tablas[b.id] ?? b.filasIniciales ?? []}
            grupos={r.gruposTabla[b.id] ?? []}
            onChangeFilas={(f) => setTabla(b.id, f)}
            onChangeGrupos={(g) => setGruposTabla(b.id, g)}
            onRevisar={(f) => revisarTabla(b.id, f)}
          />
        ) : (
          <ControlTabla
            key={clave}
            bloque={b}
            filas={r.tablas[b.id] ?? b.filasIniciales ?? []}
            onChange={(f) => setTabla(b.id, f)}
            onRevisar={(f) => revisarTabla(b.id, f)}
          />
        );
      case 'nota':
        return (
          // Advertencia del formato oficial. En rojo, no en ámbar: es
          // una condición que si se pasa por alto invalida el
          // requerimiento, no un consejo. Petición de César del
          // 18/08/2026.
          <p
            key={clave}
            className="flex gap-2 rounded-md border-l-2 border-destructive/70 bg-destructive/5 px-3 py-2 text-xs leading-relaxed text-destructive dark:bg-destructive/10"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{b.texto}</span>
          </p>
        );
      case 'fijo':
        // Texto invariable: se muestra para que el usuario sepa que
        // estará en el documento, pero no es editable. Ese es justo el
        // punto de la plantilla.
        return <TextoFijo key={clave} texto={b.texto} lista={b.lista} marcador={b.marcador} />;
      default:
        return null;
    }
  };

  const conInterruptor = (b: Bloque | undefined) =>
    b && 'visibleSi' in b && b.visibleSi?.condicion ? b.visibleSi.condicion : null;
  const bloquesUtiles = (s: Seccion) =>
    s.bloques.filter((b) => b.clase !== 'titulo' && (conInterruptor(b) !== null || bloqueAplica(b, r)));

  /** Las casillas de un apartado, sin las de sus hijas. Las usan el formulario y el documento. */
  const pintarBloques = (s: Seccion, utiles: Bloque[]) =>
    utiles.length === 0 ? null : (
      <div className="mt-3 space-y-4">
        {utiles.map((b, i) => {
          // El ancla la lleva la envoltura, no el control: un
          // párrafo con huecos no tiene id propio y una tabla
          // tampoco expone uno en el DOM.
          const idBloque =
            b.clase === 'parrafo'
              ? b.campos[0]?.id
              : 'id' in b && typeof b.id === 'string'
                ? b.id
                : undefined;
          const condicion = conInterruptor(b);
          const bloqueApagado = !!condicion && !r.condiciones[condicion];
          // Un interruptor por condición, no por bloque. Cuando dos
          // bloques seguidos dependen de lo mismo —la frase que
          // anuncia la lista y la lista— salían dos interruptores
          // con el mismo rótulo y había que encender los dos.
          const repiteInterruptor = condicion !== null && conInterruptor(utiles[i - 1]) === condicion;
          // El rótulo del interruptor. Si el bloque no trae etiqueta
          // —un texto fijo no la tiene— se busca en el siguiente
          // que dependa de la misma condición: el interruptor manda
          // sobre el grupo, y quien lo describe es el bloque con
          // nombre, no el título del apartado entero.
          const conEtiqueta = [b, ...(condicion ? utiles.slice(i + 1) : [])].find(
            (x, k) =>
              (k === 0 || conInterruptor(x) === condicion) &&
              'etiqueta' in x &&
              typeof x.etiqueta === 'string',
          ) as { etiqueta?: string } | undefined;
          const etiqueta = conEtiqueta?.etiqueta ?? s.titulo;

          return (
            <div
              key={`${s.id}-${i}`}
              id={idBloque ? anclaBloque(idBloque) : undefined}
              className="scroll-mt-24 transition"
            >
              {condicion && !repiteInterruptor && (
                <label className="mb-2 flex items-center justify-between gap-3 rounded-md border border-dashed px-3 py-2 text-sm">
                  <span className={cn(bloqueApagado && 'text-muted-foreground')}>
                    {etiqueta}
                  </span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    {bloqueApagado ? 'No corresponde' : 'Corresponde'}
                    <Switch
                      checked={!bloqueApagado}
                      onCheckedChange={(v) => setCondicion(condicion, v)}
                      aria-label={`${etiqueta}: incluir en el documento`}
                    />
                  </span>
                </label>
              )}
              {bloqueApagado && condicion && !repiteInterruptor && (
                <MotivoDeFuera titulo={etiqueta} valor={r.motivos?.[condicion] ?? ''} onGuardar={(v) => setMotivo(condicion, v)} />
              )}
              {!bloqueApagado && bloqueVisible(b, `${s.id}-${i}`)}
            </div>
          );
        })}
      </div>
    );

  const pintarSeccion = (
    s: Seccion,
    numero: string,
    nivel: number,
    siguienteLetra: () => string,
    controles?: ReactNode,
  ) => {
    // Un apartado "de corresponder" ya no desaparece de la pantalla: se
    // muestra con su interruptor al lado del título, encendido o
    // apagado. Es la observación de César de agosto: "el botón de
    // activación y desactivación, lo mejor sería ponerlo al costado de
    // cada condición del requerimiento. Esto facilita a la medida que
    // uno va avanzando con el llenado".
    //
    // Antes vivían todos juntos en un panel al principio, lejos del
    // apartado que encendían: había que recordar cuál era cuál.
    // Un apartado que depende de una alternativa NO se pinta apagado:
    // se esconde. No hay interruptor que enseñar —lo decide la opción
    // elegida arriba— y dejarlo a la vista sería un título con nada
    // debajo. Las seis tablas de consultoría de obras son así.
    if (s.visibleSi && !bloqueAplica(s, r)) return null;
    const apagado = !!s.condicion && !r.condiciones[s.condicion];
    // Como sale en el Word: «IV.», «4.1», «A.». Vacío en el cuadro de
    // datos, que no se numera.
    const rotulo = numero === '—' ? '' : rotuloDeNumeral(plantilla, numero, nivel);
    // Fuera los títulos, que ya los pinta la sección, y fuera lo que
    // depende de una opción que no se ha elegido.
    //
    // Un bloque atado a un interruptor —el pago anticipado, la
    // conformidad de las accesorias— se muestra igual, con el suyo al
    // lado. Lo que sí se sigue ocultando es lo que depende de una OPCIÓN
    // que el usuario aún no ha elegido: ahí no hay nada que encender.
    const utiles = apagado ? [] : bloquesUtiles(s);
    return (
      <div
        key={s.id}
        // El ancla de primer nivel la pone la envoltura que además
        // lleva los controles de colocación; aquí solo las hijas, para
        // no repetir un id en el documento.
        id={nivel > 1 ? anclaApartado(s.id) : undefined}
        className={cn('scroll-mt-24 transition', nivel > 1 && 'border-l pl-4')}
      >
        <div className="flex items-start justify-between gap-3">
          {s.renombrable ? (
            // El formato propone tres prestaciones accesorias, pero hay
            // más —monitoreo, asistencia técnica— y cada entidad tiene
            // las suyas. Observación de César de agosto de 2026.
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span
                className={cn(
                  'font-semibold',
                  nivel === 1 ? 'text-base' : 'text-sm text-muted-foreground',
                )}
              >
                {rotulo}
              </span>
              <Input
                value={r.titulos[s.id] ?? s.titulo}
                onChange={(e) => setTitulo(s.id, e.target.value)}
                placeholder={s.titulo}
                aria-label={`Título del numeral ${rotulo}`}
                className="h-8 max-w-md border-transparent bg-transparent px-1 font-semibold hover:border-input focus:border-input"
              />
            </div>
          ) : (
            <h3
              className={cn(
                'font-semibold',
                nivel === 1 ? 'text-base' : 'text-sm text-muted-foreground',
                apagado && 'text-muted-foreground/70',
              )}
            >
              {apagado || !rotulo ? s.titulo : `${rotulo} ${s.titulo}`}
            </h3>
          )}
          <div className="flex shrink-0 items-center gap-1">
            {controles}
            {s.condicion && (
              <label className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                <span>{apagado ? 'No corresponde' : 'Corresponde'}</span>
                <Switch
                  checked={!apagado}
                  onCheckedChange={(v) => setCondicion(s.condicion!, v)}
                  aria-label={`${s.titulo}: incluir en el documento`}
                />
              </label>
            )}
          </div>
        </div>

        {apagado && s.condicion && (
          <MotivoDeFuera titulo={s.titulo} valor={r.motivos?.[s.condicion] ?? ''} onGuardar={(v) => setMotivo(s.condicion!, v)} />
        )}
        {pintarBloques(s, utiles)}
        {(() => {
          // Tampoco se esconden las hijas apagadas: cada una lleva su
          // interruptor. Lo que sí hacen es no consumir numeración.
          const hijas = hijasOrdenadas(s, r);
          const propias = r.extras.filter((e) => e.dentroDe === s.id);
          // Solo se ofrece añadir donde el formato ya agrupa apartados:
          // las prestaciones accesorias del formato son tres, pero hay
          // más —monitoreo, asistencia técnica— y cada entidad tiene las
          // suyas.
          const admiteAnadir = (s.subsecciones?.length ?? 0) > 0;
          if (hijas.length === 0 && propias.length === 0 && !admiteAnadir) return null;
          // Un solo contador para las hijas y los apartados propios, como
          // en el ensamblador: los propios siguen donde acabaron las hijas
          // que de verdad entran.
          let sub = 0;
          return (
            <div className="mt-4 space-y-5">
              {(() => {
                // La numeración de las hijas sigue la del documento: una
                // subsección apagada no gasta número, igual que arriba.
                return hijas.map((h, iHija) => {
                  if (h.visibleSi && !bloqueAplica(h, r)) return null;
                  const entra = seccionVisible(h, r);
                  const suNumero = entra
                    ? numeralDeHija(numero, () => ++sub, h, siguienteLetra)
                    : '—';
                  return (
                    <div key={h.id} className="group/hija">
                      {pintarSeccion(
                        h,
                        suNumero,
                        nivel + 1,
                        siguienteLetra,
                        // Van en la fila del título, no flotando sobre
                        // ella: encima del interruptor le tapaban la
                        // palabra «Corresponde».
                        <span className="flex gap-1 opacity-0 transition focus-within:opacity-100 group-hover/hija:opacity-100">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0"
                            disabled={iHija === 0}
                            title="Subir este numeral"
                            aria-label={`Subir ${suNumero}`}
                            onClick={() => moverHija(s, h.id, -1)}
                          >
                            <ChevronUp className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0"
                            disabled={iHija === hijas.length - 1}
                            title="Bajar este numeral"
                            aria-label={`Bajar ${suNumero}`}
                            onClick={() => moverHija(s, h.id, 1)}
                          >
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                        </span>,
                      )}
                    </div>
                  );
                });
              })()}
              {propias.map((e, i) => (
                <div key={e.id} id={anclaApartado(e.id)} className="scroll-mt-24 border-l pl-4">
                  <ApartadoPropio
                    extra={e}
                    numero={rotuloDeNumeral(plantilla, `${numero}.${sub + i + 1}`, nivel + 1)}
                    onChange={(cambio) => cambiarExtra(e.id, cambio)}
                    onBorrar={() => borrarExtra(e.id)}
                  />
                </div>
              ))}
              {admiteAnadir && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  // Los títulos del formato son largos: en el teléfono el
                  // botón ensanchaba la página entera.
                  className="h-auto whitespace-normal py-1.5 text-left text-xs"
                  onClick={() => anadirExtra(s.id)}
                >
                  <Plus className="mr-1 h-3.5 w-3.5 shrink-0" />
                  Añadir un apartado dentro de &ldquo;{s.titulo.toLowerCase()}&rdquo;
                </Button>
              )}
            </div>
          );
        })()}
      </div>
    );
  };

  /**
   * Los apartados de primer nivel, en su orden y con su número.
   *
   * La numeración se calcula igual que en el ensamblador —solo cuentan
   * los que salen— para que el número que se ve en pantalla sea el que
   * saldrá en el Word.
   */
  const apartados = useMemo(() => {
    // Ya no se filtran los apagados: se muestran con su interruptor al
    // lado del título, y solo desaparecen del documento final.
    //
    // La numeración, en cambio, sí los salta: si el apartado no va a
    // salir en el Word, no puede gastar un número, porque el que ve el
    // usuario tiene que ser el que va a leer en el documento.
    let n = 0;
    return apartadosOrdenados(plantilla, r).map((a) => {
      const entra =
        a.tipo === 'extra' ||
        seccionVisible(a.seccion, r);
      // El cuadro de datos no gasta número: en el formato no lo tiene.
      if (a.tipo === 'seccion' && a.seccion.sinNumero) return { apartado: a, numero: '' };
      return { apartado: a, numero: entra ? String(++n) : '—' };
    });
  }, [plantilla, r]);

  // El índice se calcula aquí y no en el servidor: tiene que ponerse en
  // verde según se escribe, no en el siguiente guardado.
  /** El índice, cuando no cabe en su columna, se abre desde el botón. */
  const [panelAbierto, setPanelAbierto] = useState(false);

  /**
   * ¿Cabe la columna del índice al lado del formulario?
   *
   * Se MIDE el sitio que hay, no el ancho de la ventana. Con un corte
   * por ventana —`lg:`, 1024 px— pasaban las dos cosas malas: con la
   * barra lateral desplegada, una ventana de 1100 px pintaba las dos
   * columnas y dejaba el formulario en 444 px; y con la barra plegada,
   * una de 1000 px daba sitio de sobra y no las pintaba. La barra se
   * pliega y se despliega sin que la ventana cambie, así que la ventana
   * no es el dato.
   *
   * El índice pide 320 px y el formulario necesita unos 620 para que
   * los interruptores no se salgan del borde —eso ya pasó en agosto—.
   */
  const zona = useRef<HTMLDivElement>(null);
  const [cabeElIndice, setCabeElIndice] = useState(true);
  useEffect(() => {
    const el = zona.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const mirar = new ResizeObserver(([entrada]) => {
      // Escondido en otro paso mide cero: no es que no quepa.
      if (entrada.contentRect.width > 0) setCabeElIndice(entrada.contentRect.width >= 980);
    });
    mirar.observe(el);
    return () => mirar.disconnect();
  }, []);

  const indice = useMemo(() => construirIndice(plantilla, r), [plantilla, r]);
  const resumen = useMemo(() => resumenIndice(indice), [indice]);

  // ── El borrador como documento ──────────────────────────────────────
  const doc = useMemo(
    () => (vista === 'documento' ? ensamblarRequerimiento(plantilla, r, { cuantia: montoDe(cuantia) ?? undefined }) : null),
    [cuantia, plantilla, r, vista],
  );
  const secciones = useMemo(() => {
    const m = new Map<string, { s: Seccion; madre: Seccion | null }>();
    const recorrer = (ss: Seccion[], madre: Seccion | null) => {
      for (const s of ss) {
        m.set(s.id, { s, madre });
        recorrer(s.subsecciones ?? [], s);
      }
    };
    recorrer(plantilla.secciones, null);
    return m;
  }, [plantilla]);
  const porPrecisar = useMemo(() => {
    const m = new Map<string, number>();
    for (const h of huecosEnElTexto(indice, r)) m.set(h.grupo, (m.get(h.grupo) ?? 0) + 1);
    return m;
  }, [indice, r]);
  const pendientesPor = useMemo(() => new Map(indice.map((g) => [g.id, g.pendientes + (porPrecisar.get(g.id) ?? 0)])), [indice, porPrecisar]);
  /** Todo lo que falta, en el orden del documento: los datos y lo que la redacción dejó por precisar. */
  const huecos = useMemo(() => {
    const delTexto = huecosEnElTexto(indice, r);
    return indice.flatMap((g) => [
      ...g.entradas.filter((e) => e.estado === 'pendiente').map((e) => ({ id: e.id, etiqueta: e.etiqueta, ancla: e.ancla, grupo: g.id, raiz: g.raiz, marca: e.etiqueta })),
      ...delTexto.filter((h) => h.grupo === g.id).map((h, i) => ({ id: `${g.id}:${i}:${h.marcador}`, etiqueta: h.que, ancla: g.ancla, grupo: g.id, raiz: g.raiz, marca: h.marcador })),
    ]);
  }, [indice, r]);
  const huecosActuales = useRef(huecos);
  huecosActuales.current = huecos;
  /** Lo «de corresponder» que quedó fuera, para incluirlo desde el documento. */
  const fuera = useMemo(() => apartadosFuera(plantilla, r), [plantilla, r]);

  /** Lleva a un dato esté como esté el borrador: despliega o abre su apartado. */
  const irAlDato = (raiz: string, ancla: string) => {
    if (vista === 'formulario') desplegar(raiz);
    else {
      const g = indice.find((x) => x.entradas.some((e) => e.ancla === ancla)) ?? indice.find((x) => x.ancla === ancla);
      const esDato = !!g?.entradas.some((e) => e.ancla === ancla);
      if (g && esDato) setEditando(g.id);
    }
    // Un respiro para que el apartado se pinte antes de saltar.
    setTimeout(() => irA(ancla), 60);
  };

  /** Tras saltar uno, el siguiente; tras llenarlo, el que quedó en su puesto. */
  const elSiguiente = (lista: typeof huecos) => {
    if (lista.length === 0) return null;
    const u = ultimoHueco.current;
    const k = u ? lista.findIndex((h) => h.id === u.id) : -1;
    return lista[(k >= 0 ? k + 1 : (u?.puesto ?? 0)) % lista.length];
  };
  const siguienteHueco = elSiguiente(huecos);

  const irAlSiguiente = () => {
    const h = elSiguiente(huecosActuales.current);
    if (!h) return;
    ultimoHueco.current = { id: h.id, puesto: huecosActuales.current.indexOf(h) };
    setEditando(null);
    // Se pulsa el propio hueco: él sabe si se escribe ahí o abre su apartado.
    setTimeout(() => {
      const boton = [...document.querySelectorAll<HTMLElement>(`#${CSS.escape(anclaApartado(h.grupo))} [data-hueco]`)].find((x) => x.dataset.hueco === h.marca);
      if (!boton) return irAlDato(h.raiz, h.ancla);
      boton.scrollIntoView({ behavior: 'smooth', block: 'center' });
      boton.click();
    }, 60);
  };

  const campoDe = (idTramo: string, etiqueta: string) => {
    const s = secciones.get(idTramo)?.s;
    const campos = s?.bloques.flatMap((b) => (b.clase === 'campo' ? [b] : b.clase === 'parrafo' ? b.campos : [])) ?? [];
    return campos.find((c) => c.etiqueta === etiqueta && !(r.campos[c.id] ?? '').trim());
  };
  const esCorto = (idTramo: string, etiqueta: string) => {
    const c = campoDe(idTramo, etiqueta);
    return !!c && c.tipo !== 'texto_largo' && c.tipo !== 'opciones';
  };

  const incluir = (condicion: string) => {
    setCondicion(condicion, true);
    for (const { s } of secciones.values()) {
      if (s.condicion === condicion || s.bloques.some((b) => conInterruptor(b) === condicion)) {
        setEditando(s.id);
        setTimeout(() => irA(anclaApartado(s.id)), 80);
        return;
      }
    }
  };

  /** Las casillas de un apartado del documento, abierto en su sitio. */
  const controlesDe = (idTramo: string): ReactNode => {
    const extra = r.extras.find((e) => e.id === idTramo);
    if (extra) {
      return (
        <ApartadoPropio
          extra={extra}
          numero=""
          onChange={(cambio) => cambiarExtra(extra.id, cambio)}
          onBorrar={() => {
            borrarExtra(extra.id);
            setEditando(null);
          }}
        />
      );
    }
    const s = secciones.get(idTramo)?.s;
    if (!s) return null;
    return (
      <>
        {s.renombrable && (
          <div>
            <Label htmlFor={`titulo-${s.id}`} className="text-[13px]">
              Título del apartado
            </Label>
            <Input id={`titulo-${s.id}`} value={r.titulos[s.id] ?? s.titulo} onChange={(e) => setTitulo(s.id, e.target.value)} className="mt-1" />
          </div>
        )}
        {pintarBloques(s, bloquesUtiles(s))}
        {s.condicion && (
          <QuitarApartado
            valor={r.motivos?.[s.condicion] ?? ''}
            onQuitar={(motivo) => {
              setCondicion(s.condicion!, false);
              setMotivo(s.condicion!, motivo);
              setEditando(null);
            }}
          />
        )}
      </>
    );
  };
  const seEdita = (idTramo: string) => {
    if (r.extras.some((e) => e.id === idTramo)) return true;
    const s = secciones.get(idTramo)?.s;
    return !!s && (!!s.condicion || !!s.renombrable || bloquesUtiles(s).some((b) => conInterruptor(b) !== null || (b.clase !== 'fijo' && b.clase !== 'nota')));
  };

  const errores = estado.avisos.filter((a) => a.nivel === 'error');
  const advertencias = estado.avisos.filter((a) => a.nivel === 'advertencia');

  const guardadoTexto = guardando ? (
    <>
      <Loader2 className="h-4 w-4 animate-spin" /> Guardando…
    </>
  ) : guardado ? (
    <>
      <Check className="h-4 w-4 text-generar-600 dark:text-generar-400" /> Guardado
    </>
  ) : (
    'Sin guardar'
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-24 md:pb-6">
      {/* Cabecera */}
      <MigaDePan
        trozos={[
          { label: 'Inicio', href: '/app' },
          { label: 'Generar', href: '/generar' },
          { label: 'Requerimientos', href: '/generador/requerimiento-plantilla' },
          { label: 'Documento' },
        ]}
      />
      <div className="mb-5 mt-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-80">
          <h1 className="line-clamp-2 text-pretty text-xl font-bold tracking-tight sm:text-2xl">
            {denominacion.trim() || plantilla.encabezado}
          </h1>
          <p className="mt-1 text-[13.5px] text-muted-foreground">
            {tipoDePlantilla(plantilla.id)?.documento ?? plantilla.subtitulo}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground" role="status">
            {guardadoTexto}
          </span>
          {paso !== REVISION && (
            <Button size="sm" variant="outline" onClick={() => void descargar()} disabled={descargando}>
              {descargando ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              Descargar Word
            </Button>
          )}
        </div>
      </div>

      <div className="mb-6">
        <BarraDePasos
          actual={paso}
          alcanzable={() => true}
          hecho={(i) =>
            i === 0
              ? true
              : i === 1
                ? !!expediente.que.trim()
                : i === 2
                  ? expediente.items.some((x) => x.consultadoCon)
                  : i === BORRADOR
                    ? huecos.length === 0
                    : status === 'review' || status === 'final'
          }
          onIr={irAlPaso}
        />
      </div>

      {paso === 0 && <RutaDelRequerimiento expediente={expediente} onOtra={empezarOtro} />}
      {paso === 1 && (
        <PasoNecesidad
          expediente={expediente}
          onCambio={cambiarExpediente}
          bajada="Si cambias algo aquí, vuelve a generar en el borrador: A-LexIA completa lo que siga en blanco."
        />
      )}
      {paso === 2 && (
        <PasoVerificacion expediente={expediente} onCambio={cambiarExpediente} onVia={empezarOtro} />
      )}
      {paso === REVISION && (
        <PasoRevision
          expediente={expediente}
          indice={indice}
          resumen={resumen}
          huecos={huecos}
          avisos={estado.avisos}
          status={status}
          fuera={fuera}
          onIncluir={(c) => {
            setPaso(BORRADOR);
            incluir(c);
          }}
          onMotivo={setMotivo}
          vistaPrevia={guardando ? '' : vistaPrevia}
          ocupado={cambiandoEstado}
          descargando={descargando}
          onIr={(raiz, ancla) => {
            setPaso(BORRADOR);
            irAlDato(raiz, ancla);
          }}
          onPaso={irAlPaso}
          onVer={() => {
            if (!guardado || !vistaPrevia) void guardar();
          }}
          onDescargar={() => void descargar()}
          onStatus={(s) => void cambiarEstado(s)}
        />
      )}
      {/* Montada siempre: ir a corregir un hallazgo no debe borrar la lista. */}
      <div className={cn('mt-5', paso !== REVISION && 'hidden')}>
        <RevisionGlobal id={id} guardarPrimero={async () => void (await guardar())} onAplicar={escribirEn} />
        <div className="mt-5">
          <EvaluarLoGenerado id={id} pendientes={huecos.length} guardarPrimero={guardar} />
        </div>
      </div>

      {/* El borrador tampoco se desmonta: la generación tarda dos minutos y
          se puede mirar otro paso mientras. */}
      <div className={cn(paso !== BORRADOR && 'hidden')}>
      {/* `1fr` es en realidad `minmax(auto, 1fr)`: la columna no baja del
          tamaño mínimo de su contenido, así que una tabla ancha o un
          párrafo largo la estiran y el formulario se sale de la
          ventana. Medido el 10/09/2026 a 1440 px: la tarjeta medía
          1492 y los interruptores «Corresponde» de los apartados
          —Entregable, Adelanto directo— quedaban fuera de pantalla,
          imposibles de ver y de pulsar. Con `minmax(0,1fr)` la
          columna puede encogerse y el contenido se ajusta. */}
      <div
        ref={zona}
        className={cn('grid gap-6', cabeElIndice ? 'grid-cols-[minmax(0,1fr)_320px]' : 'grid-cols-[minmax(0,1fr)]')}
      >
        {/* Formulario */}
        <div className="space-y-6">
          <Entrevista
            id={id}
            respuestas={r}
            relatoInicial={r.expediente ? relatoDelExpediente(r.expediente) : ''}
            objeto={plantilla.objeto}
            heredados={(r.heredados ?? []).map((h) => etiquetaDe(plantilla, h))}
            // Recién creado desde el asistente se genera solo, con el proyecto
            // adjunto si lo hay: César no quiere un segundo botón (15/12/2026).
            empezar={!!recado}
            documento={recado?.documento ? { nombre: recado.documento.nombre, texto: recado.documento.texto } : null}
            onGenerado={aplicarGeneracion}
            onGenerando={setEscribiendo}
            onCondicion={setCondicion}
          />

          <EntrevistaAdaptativa
            id={id}
            plantilla={plantilla}
            respuestas={r}
            avisos={estado.avisos}
            onCampo={setCampo}
            onOpcion={setOpcion}
            onCondicion={setCondicion}
            onTabla={setTabla}
            onIr={irAlDato}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-border bg-secondary/40 p-0.5" role="group" aria-label="Cómo ver el borrador">
              {(
                [
                  ['documento', 'Documento', FileText],
                  ['formulario', 'Todas las casillas', LayoutList],
                ] as const
              ).map(([v, nombre, Icono]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={vista === v}
                  onClick={() => setVista(v)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13.5px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    vista === v ? 'bg-card text-foreground shadow-soft' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icono className="h-4 w-4" />
                  {nombre}
                </button>
              ))}
            </div>
            <Button type="button" variant="ghost" size="sm" aria-expanded={masOpciones} onClick={() => setMasOpciones((v) => !v)}>
              Cargar un proyecto o cambiar la cuantía
              <ChevronDown className={cn('h-4 w-4 transition-transform', masOpciones && 'rotate-180')} />
            </Button>
          </div>

          <ArchivosOriginales de="requerimiento" id={id} />

          {/* Sin desmontar: un proyecto a medio repartir no se pierde al plegar. */}
          <div className={cn('space-y-4', !masOpciones && 'hidden')}>
          <CargarProyecto id={id} onAplicar={aplicarLote} />

          <Card className="flex flex-wrap items-center gap-x-5 gap-y-3 p-5">
            <div className="min-w-0 flex-1 basis-64">
              <Label htmlFor="cuantia" className="text-sm font-semibold">
                Cuantía de la contratación
              </Label>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Sin este dato no se pueden verificar los topes de experiencia. Se admite con separadores.
              </p>
            </div>
            <Input
              id="cuantia"
              value={cuantia}
              onChange={(e) => {
                setCuantia(e.target.value);
                // Es el monto del paso 2: se cambian juntos.
                if (r.expediente) cambiarExpediente({ monto: e.target.value.slice(0, 60) });
                else marcarSucio();
              }}
              inputMode="decimal"
              placeholder="S/ 100,000.00"
              className="w-full sm:w-56"
            />
          </Card>
          </div>

          {doc && (
            <>
              {escribiendo ? (
                <p role="status" className="flex items-center gap-2.5 rounded-xl border border-brand-200 bg-brand-50/60 px-4 py-3 text-[14px] dark:border-brand-900 dark:bg-brand-950/30">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-600 dark:text-brand-400" />
                  A-LexIA está escribiendo este documento. En uno o dos minutos aparecerá aquí con tus datos.
                </p>
              ) : (
              <BarraDePendientes total={huecos.length} siguiente={siguienteHueco?.etiqueta ?? null} onSiguiente={irAlSiguiente} />
              )}
              <DocumentoVivo
                piezas={doc.piezas}
                tramos={doc.tramos}
                editando={editando}
                editable={seEdita}
                pendientes={pendientesPor}
                controles={(t) => controlesDe(t.id)}
                onEditar={setEditando}
                corto={esCorto}
                onRellenar={(idTramo, que, valor, seguido) => {
                  if ('marcador' in que) {
                    setR((p) => rellenarHueco(p, indice, idTramo, que.marcador, valor));
                    marcarSucio();
                  } else {
                    const c = campoDe(idTramo, que.etiqueta);
                    if (c) setCampo(c.id, valor);
                  }
                  if (seguido) setTimeout(irAlSiguiente, 120);
                }}
                onPendiente={(idTramo, etiqueta) => {
                  const suyos = indice.find((g) => g.id === idTramo)?.entradas ?? [];
                  const e = suyos.find((x) => x.etiqueta === etiqueta) ?? suyos.find((x) => x.estado === 'pendiente');
                  if (e) ultimoHueco.current = { id: e.id, puesto: Math.max(0, huecos.findIndex((h) => h.id === e.id)) };
                  setEditando(idTramo);
                  setTimeout(() => irA(e?.ancla ?? anclaApartado(idTramo)), 60);
                }}
                pie={
                  <div className="space-y-4">
                    {fuera.length > 0 && (
                      <details className="group">
                        <summary className="flex cursor-pointer list-none items-center gap-2 text-[14px] font-semibold [&::-webkit-details-marker]:hidden">
                          <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-90" />
                          Fuera del documento ({fuera.length})
                        </summary>
                        <p className="mb-1 mt-1.5 text-[13px] text-muted-foreground">Apartados que el formato pide solo cuando corresponden. Incluye los que tu contratación necesite; de los demás, anota el motivo.</p>
                        <ListaDeFuera fuera={fuera} onIncluir={incluir} onMotivo={setMotivo} />
                      </details>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const nuevo = nuevoIdExtra(r.extras);
                        anadirExtra();
                        setEditando(nuevo);
                        setTimeout(() => irA(anclaApartado(nuevo)), 80);
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      Añadir un apartado propio
                    </Button>
                  </div>
                }
              />
            </>
          )}

          {/* Qué apartados aplican */}
          {vista === 'formulario' && (
          <Card className="space-y-8 p-5">
            {apartados.map(({ apartado, numero }, i) => {
              const plegado = plegados.has(apartado.id);
              const titulo =
                apartado.tipo === 'extra'
                  ? apartado.extra.titulo.trim() || 'Apartado adicional'
                  : apartado.seccion.titulo;
              // Como en el Word: «IV.» en los anexos de 8 UIT, nada en el
              // cuadro de datos.
              const rotulo =
                numero && numero !== '—' ? rotuloDeNumeral(plantilla, numero, 1) : '';
              return (
                <div
                  key={apartado.id}
                  id={anclaApartado(apartado.id)}
                  className="group/apartado relative scroll-mt-24 transition"
                >
                  {/* Plegar y colocar. Cada entidad ordena el documento
                      como le conviene, y no tiene por qué recorrerlo
                      entero para llegar a un apartado. */}
                  {(() => {
                    const colocacion = (
                      <span className="flex gap-1 opacity-0 transition focus-within:opacity-100 group-hover/apartado:opacity-100">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0"
                          disabled={i === 0}
                          title="Subir este apartado"
                          aria-label={`Subir ${numero}`}
                          onClick={() => mover(apartado.id, -1)}
                        >
                          <ChevronUp className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0"
                          disabled={i === apartados.length - 1}
                          title="Bajar este apartado"
                          aria-label={`Bajar ${numero}`}
                          onClick={() => mover(apartado.id, 1)}
                        >
                          <ChevronDown className="h-4 w-4" />
                        </Button>
                      </span>
                    );

                    // Plegado o apartado propio no tienen fila de título
                    // donde encajarlas, así que ahí flotan como antes; en
                    // una sección normal van dentro de la fila para no
                    // taparle el título.
                    if (plegado)
                      return (
                        <>
                          <div className="absolute -top-1 right-0 z-10 flex gap-1">{colocacion}</div>
                          <button
                            type="button"
                            onClick={() => alternarPliegue(apartado.id)}
                            className="flex w-full items-center gap-2 rounded-md py-1 pr-16 text-left text-base font-semibold hover:text-primary"
                          >
                            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                            <span>
                              {rotulo ? `${rotulo} ${titulo}` : titulo}
                            </span>
                          </button>
                        </>
                      );

                    return (
                      <>
                        {/* SIEMPRE VISIBLE, Y NO ES UN CAPRICHO.
                            Estaba con `hidden ... group-hover/apartado:block`,
                            y el boton vive FUERA de la caja del apartado
                            (-left-5). Al moverse hacia el se cruza la franja
                            muerta entre el borde y el boton, el group-hover
                            se apaga y el boton desaparece antes de que el
                            puntero llegue: no habia forma de plegar.
                            Observacion 4 de Cesar (setiembre de 2026), y la
                            marca como presente en TODOS los formatos.
                            Plegado si funcionaba porque ahi el chevron va
                            dentro del titulo y siempre visible. */}
                        <button
                          type="button"
                          onClick={() => alternarPliegue(apartado.id)}
                          title="Plegar este apartado"
                          aria-label={`Plegar ${rotulo || titulo}`}
                          className="absolute -left-5 top-1 text-muted-foreground/60 transition hover:text-foreground"
                        >
                          <ChevronDown className="h-4 w-4" />
                        </button>
                        {apartado.tipo === 'extra' ? (
                          <>
                            <div className="absolute -top-1 right-0 z-10 flex gap-1">
                              {colocacion}
                            </div>
                            <ApartadoPropio
                              extra={apartado.extra}
                              numero={rotulo}
                              onChange={(cambio) => cambiarExtra(apartado.id, cambio)}
                              onBorrar={() => borrarExtra(apartado.id)}
                            />
                          </>
                        ) : (
                          pintarSeccion(
                            apartado.seccion,
                            numero,
                            1,
                            serieDeLetras(),
                            colocacion,
                          )
                        )}
                      </>
                    );
                  })()}
                </div>
              );
            })}

            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              <Button type="button" variant="outline" size="sm" onClick={() => anadirExtra()}>
                <Plus className="mr-1.5 h-4 w-4" />
                Añadir un apartado propio
              </Button>
              {r.orden.length > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={restaurarOrden}>
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  Volver al orden del formato
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setPlegados((p) =>
                    p.size === apartados.length
                      ? new Set()
                      : new Set(apartados.map((a) => a.apartado.id)),
                  )
                }
              >
                {plegados.size === apartados.length ? (
                  <>
                    <ChevronDown className="mr-1.5 h-3.5 w-3.5" />
                    Desplegar todo
                  </>
                ) : (
                  <>
                    <ChevronRight className="mr-1.5 h-3.5 w-3.5" />
                    Plegar todo
                  </>
                )}
              </Button>
              <span className="text-xs text-muted-foreground">
                Los apartados se pliegan y se ordenan con las flechas; el documento se renumera
                solo.
              </span>
            </div>
          </Card>
          )}
        </div>

        {/* Estado del documento
            ────────────────────────────────────────────────────────────
            El mismo panel en dos sitios. En pantalla ancha va en su
            columna; por debajo de 1024 px CSS la rejilla se colapsa y
            ese panel caía al final de un documento larguísimo: en la
            práctica, invisible. César, 17/09/2026: "tengo que reducir
            para ver el índice a un 67%, el cual dificulta su
            visualización" —un portátil con la escala de Windows al
            125% deja el navegador en 1092 px, y al 150% en 910—.
            Ahora, en esos anchos, se abre desde el botón flotante. */}
        <div className={cn('space-y-4 lg:sticky lg:top-6 lg:self-start', !cabeElIndice && 'hidden')}>
          {errores.length > 0 && (
            <Card className="border-destructive/40 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-destructive">
                <CircleAlert className="h-4 w-4" />
                Topes incumplidos ({errores.length})
              </h3>
              <ul className="mt-2 space-y-2">
                {errores.map((a, i) => (
                  <li key={i} className="text-xs leading-relaxed">
                    {a.mensaje}
                    <span className="mt-0.5 block text-muted-foreground">{a.fundamento}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {advertencias.length > 0 && (
            <Card className="border-amber-400/40 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-amber-600">
                <AlertTriangle className="h-4 w-4" />
                No se pudo verificar
              </h3>
              <ul className="mt-2 space-y-2">
                {advertencias.map((a, i) => (
                  <li key={i} className="text-xs leading-relaxed">
                    {a.mensaje}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <IndiceDocumento grupos={indice} resumen={resumen} porPrecisar={porPrecisar} onIr={irAlDato} />

          {estado.omitidas.length > 0 && (
            <Card className="p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                <EyeOff className="h-4 w-4" />
                Fuera del documento ({estado.omitidas.length})
              </h3>
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {estado.omitidas.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        {/* El mismo panel, al alcance en pantallas que no dan para dos
            columnas. El botón lleva la cuenta, así que sirve de aviso
            aun sin abrirlo. */}
        <Sheet open={panelAbierto} onOpenChange={setPanelAbierto}>
          <Button
            type="button"
            onClick={() => setPanelAbierto(true)}
            className={cn('fixed bottom-20 right-4 z-40 shadow-lg md:bottom-6 md:right-6', cabeElIndice && 'hidden')}
            size="sm"
          >
            <ListChecks className="mr-1.5 h-4 w-4" />
            Índice
            {huecos.length > 0 && (
              <span
                className="ml-2 rounded-full bg-primary-foreground/20 px-1.5 py-0.5 text-xs"
                title={`${huecos.length} datos por completar`}
              >
                {huecos.length}
              </span>
            )}
          </Button>
          <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
            <SheetHeader className="mb-4">
              <SheetTitle>Estado del documento</SheetTitle>
            </SheetHeader>
            <div className="space-y-4">
          {errores.length > 0 && (
            <Card className="border-destructive/40 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-destructive">
                <CircleAlert className="h-4 w-4" />
                Topes incumplidos ({errores.length})
              </h3>
              <ul className="mt-2 space-y-2">
                {errores.map((a, i) => (
                  <li key={i} className="text-xs leading-relaxed">
                    {a.mensaje}
                    <span className="mt-0.5 block text-muted-foreground">{a.fundamento}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {advertencias.length > 0 && (
            <Card className="border-amber-400/40 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-amber-600">
                <AlertTriangle className="h-4 w-4" />
                No se pudo verificar
              </h3>
              <ul className="mt-2 space-y-2">
                {advertencias.map((a, i) => (
                  <li key={i} className="text-xs leading-relaxed">
                    {a.mensaje}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <IndiceDocumento
                grupos={indice}
                resumen={resumen}
                // Al saltar a un apartado se cierra: si no, el propio panel
                // tapa el sitio al que acaba de llevarte.
                porPrecisar={porPrecisar}
                onIr={(raiz, ancla) => {
                  setPanelAbierto(false);
                  irAlDato(raiz, ancla);
                }}
              />

          {estado.omitidas.length > 0 && (
            <Card className="p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                <EyeOff className="h-4 w-4" />
                Fuera del documento ({estado.omitidas.length})
              </h3>
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {estado.omitidas.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            </Card>
          )}
            </div>
          </SheetContent>
        </Sheet>
      </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <Button variant="outline" onClick={() => (paso === 0 ? router.push('/generador/requerimiento-plantilla') : irAlPaso(paso - 1))}>
          <ArrowLeft className="h-4 w-4" />
          {paso === 0 ? 'Requerimientos' : 'Anterior'}
        </Button>
        {paso < REVISION && (
          <Button onClick={() => irAlPaso(paso + 1)}>
            {paso === BORRADOR ? 'Revisar el documento' : 'Continuar'}
            <ArrowRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
