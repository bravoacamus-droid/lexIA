/**
 * Ensamblador de requerimientos.
 *
 * Toma una plantilla codificada (ver plantilla-tipos.ts) más las
 * respuestas del usuario y produce el documento dos veces: en Markdown,
 * para la vista previa y la descarga en .md, y en piezas (piezas.ts),
 * de las que sale el Word (documento.ts). El Word salía antes del
 * Markdown y en el viaje perdía la forma del formato de César.
 *
 * EL ENSAMBLADOR NO REDACTA. Recorre la plantilla en orden y decide, por
 * el tipo de cada bloque, si copia texto invariable, sustituye un dato o
 * inserta una redacción ya producida. Esto es deliberado: si el armado
 * dependiera del modelo, la cláusula antisoborno y los párrafos de
 * acreditación saldrían distintos en cada generación. El modelo redacta
 * solo los bloques `redactado`, y lo hace antes, fuera de aquí.
 *
 * Tres garantías que ofrece:
 *
 *  1. Nada se emite en silencio. Un dato obligatorio sin respuesta
 *     aparece como [PENDIENTE: …] en el documento y en `faltantes`. Es
 *     preferible un documento que enseña sus huecos a uno que los
 *     disimula.
 *  2. Las secciones condicionales se omiten enteras si no aplican, en
 *     vez de quedar como títulos vacíos.
 *  3. Los topes normativos de la plantilla se verifican contra la
 *     cuantía y se devuelven como avisos.
 */
import type {
  MarcadorLista,
  PlantillaRequerimiento,
  Seccion,
  Bloque,
  BloqueCampo,
  BloqueTabla,
} from './plantilla-tipos';
import {
  elementosDeLista,
  tramosConCuadros,
  textoAPiezas,
  type Pieza,
} from '../documentos/piezas';
import { aRomano } from '../documentos/numeracion';
import { controlesDelDocumento } from './controles-del-documento';
import { plazoEnElDocumento } from './lo-que-ya-se-sabe';
import { z } from 'zod';
import type { Expediente } from './fichas/tipos';

export interface RespuestasRequerimiento {
  /** id de campo → valor que escribió el usuario. */
  campos: Record<string, string>;
  /** id de bloque redactado → texto producido por el modelo. */
  redacciones: Record<string, string>;
  /** id de bloque de opción → `valor` de la alternativa elegida. */
  opciones: Record<string, string>;
  /** id de tabla → filas (sin la cabecera). */
  tablas: Record<string, string[][]>;
  /**
   * Cuadros repetidos, cada uno con su título.
   *
   * Para las características técnicas: el formato pone un cuadro por
   * bien —"Bien N.° 01: XYZ" y debajo su tabla— y A-LexIA tenía uno solo.
   * Observación de César de agosto de 2026.
   *
   * El PRIMER cuadro sigue viviendo en `tablas`, sin título, para no
   * romper lo que ya haya guardado ninguna entidad: aquí van los que se
   * añaden después. Un requerimiento de un solo bien no cambia en nada.
   */
  gruposTabla: Record<string, Array<{ titulo: string; filas: string[][] }>>;
  /**
   * En qué orden van las subsecciones dentro de cada apartado.
   *
   * id de la sección madre → ids de sus hijas, en el orden que eligió la
   * entidad. Lo que no figure va detrás, en el orden del formato.
   *
   * Observación de César (agosto de 2026): "la funcionalidad de subir y
   * bajar debe añadirse para todos los numerales y no solo para los
   * principales". Se podía reordenar el apartado 5 entero, pero no
   * mover el 5.3 por delante del 5.2.
   */
  ordenHijas: Record<string, string[]>;
  /**
   * Títulos que la entidad cambió, en las secciones que lo admiten.
   *
   * id de la sección → título propio. Solo se aplica donde la plantilla
   * declara `renombrable`; ver `Seccion`.
   */
  titulos: Record<string, string>;
  /** id de condición → si la sección aplica. */
  condiciones: Record<string, boolean>;
  /**
   * Apartados que añade la entidad por su cuenta.
   *
   * El formato oficial no lo prevé todo y cada entidad tiene sus
   * particularidades. Van como apartados de primer nivel, se numeran
   * con los demás y se colocan donde el usuario los ponga. Observación
   * de César del 18/08/2026: "debe permitir agregar otros campos según
   * la necesidad de cada entidad".
   */
  extras: ApartadoExtra[];
  /**
   * Con qué se marca cada apartado que va en lista.
   *
   * id del bloque → viñeta, literal (a, b, c) o número. Lo eligió cada
   * entidad: los objetivos específicos se suelen numerar con literales
   * y las actividades con viñetas, y el formato no lo impone. Petición
   * de César del 19/08/2026. Lo que no figure aquí va con viñeta.
   */
  marcadores: Record<string, MarcadorLista>;
  /**
   * Orden de los apartados de primer nivel, por id.
   *
   * Lo que no figure aquí conserva el orden del formato y se coloca
   * detrás. La numeración se recalcula al armar, así que mover un
   * apartado renumera el documento entero sin tocar un solo texto
   * invariable. Observación de César: "cada componente debe permitir
   * ser reubicado en la posición que cada entidad lo crea conveniente".
   */
  orden: string[];
  /**
   * Lo que se contestó en el asistente y la verificación de fichas (César,
   * propuesta v4, 14/12/2026). No sale en el documento: es el expediente del
   * requerimiento, y va aquí para no abrir otra tabla. Falta en los que se
   * crearon antes.
   */
  expediente?: Expediente;
  /**
   * Campos y cuadros que el requerimiento trajo, al crearse, de los
   * anteriores de la misma persona (`datos-de-la-entidad.ts`): se avisan
   * para que los revise.
   */
  heredados?: string[];
  /**
   * Por qué no corresponde cada apartado que quedó fuera (id de la condición →
   * motivo). Registro interno de la guía maestra de César (28/12/2026): no
   * sale en el documento. Ver `fuera-del-documento.ts`.
   */
  motivos?: Record<string, string>;
}

/** Con qué se marca cada elemento de una lista. */
export type { MarcadorLista };

export const MARCADORES: MarcadorLista[] = ['vineta', 'literal', 'numero'];

/** Apartado escrito enteramente por la entidad. */
export interface ApartadoExtra {
  /** Identificador propio; lleva el prefijo `extra:` para no chocar. */
  id: string;
  titulo: string;
  texto: string;
  /**
   * Sección dentro de la que vive, si no es de primer nivel.
   *
   * Las prestaciones accesorias más comunes —mantenimiento, soporte,
   * capacitación— vienen en el formato, pero hay otras: monitoreo,
   * asistencia técnica especializada. Con esto la entidad las añade
   * donde corresponde en vez de al final del documento. Petición de
   * César del 19/08/2026.
   */
  dentroDe?: string;
}

/**
 * Si un apartado entero entra en el documento.
 *
 * Dos motivos para que no entre: su interruptor está apagado, o depende
 * de una alternativa que no es la elegida —los seis sistemas de entrega
 * de consultoría de obras—. Vive aquí porque lo consultan el
 * ensamblador, el índice, el revisor, la redacción en lote y la
 * pantalla: si cada uno lo decidiera por su cuenta, lo que se ve y lo
 * que se exporta acabarían discrepando.
 */
export function seccionVisible(
  s: { id?: string; condicion?: string; visibleSi?: Seccion['visibleSi']; bloques?: Bloque[]; subsecciones?: Seccion[] },
  respuestas: RespuestasRequerimiento,
): boolean {
  if (s.condicion && !respuestas.condiciones[s.condicion]) return false;
  // Un título que solo agrupa y al que no le quedó nada dentro no sale: la
  // limpieza generada el 28/12/2026 traía «6.11 Confidencialidad, seguridad de
  // la información y propiedad intelectual» y debajo, nada.
  if (
    s.bloques?.length === 0 &&
    s.subsecciones?.length &&
    s.subsecciones.every((h) => !seccionVisible(h, respuestas)) &&
    !respuestas.extras.some((e) => e.dentroDe === s.id)
  )
    return false;
  return bloqueVisible(s, respuestas);
}

/**
 * Si un bloque condicionado por una opción está a la vista.
 *
 * Vive aquí y no en cada sitio porque lo consultan el ensamblador, el
 * índice, el revisor y el reparto de proyectos: si cada uno decidiera
 * por su cuenta, el documento y la pantalla acabarían discrepando.
 */
export function bloqueVisible(
  bloque: {
    visibleSi?: { condicion?: string; opcion?: string; valor?: string | string[]; salvo?: string };
  },
  respuestas: RespuestasRequerimiento,
): boolean {
  const cond = bloque.visibleSi;
  if (!cond) return true;
  if (cond.condicion && !respuestas.condiciones[cond.condicion]) return false;
  if (!cond.opcion) return true;
  const elegida = respuestas.opciones[cond.opcion] ?? '';
  if (cond.salvo) return elegida !== cond.salvo;
  if (cond.valor === undefined) return !!elegida;
  return Array.isArray(cond.valor) ? cond.valor.includes(elegida) : cond.valor === elegida;
}

/**
 * El texto con el que sale un apartado redactado: lo que escribió la
 * entidad o, si no escribió nada, el que trae el formato.
 *
 * Vive aquí porque lo leen el ensamblador y el índice. El índice lo leía
 * a su manera, sin el texto del formato, y marcaba en rojo como
 * pendiente el procedimiento de penalidades de las quince plantillas
 * aunque el documento ya salía con él.
 */
export function textoRedactado(
  b: { id: string; predeterminado?: string },
  respuestas: RespuestasRequerimiento,
): string {
  return (respuestas.redacciones[b.id] ?? b.predeterminado ?? '').trim();
}

/** Dónde se guarda un texto del usuario. Lo comparten revisor y reparto. */
export type DestinoRespuesta = 'redacciones' | 'campos' | 'extras' | 'tablas';

/**
 * Valor que marca "ninguna de las alternativas del formato me sirve".
 *
 * El texto lo escribe entonces la entidad y se guarda en `campos` bajo
 * `<id de la opción>__propia`. Los ids del formato no llevan doble
 * guion bajo, así que no puede chocar con ninguno. Observación de César
 * del 18/08/2026 sobre la forma de contratación: las opciones "deben
 * dejar agregar".
 */
export const OPCION_PROPIA = '__propia';

/** Dónde se guarda el texto de una alternativa escrita por la entidad. */
export const campoOpcionPropia = (idOpcion: string) => `${idOpcion}${OPCION_PROPIA}`;

/** Prefijo con el que se distinguen de los apartados del formato. */
export const PREFIJO_EXTRA = 'extra:';

/** Un id de apartado propio, único dentro del documento. */
export function nuevoIdExtra(existentes: ApartadoExtra[]): string {
  let n = existentes.length + 1;
  const usados = new Set(existentes.map((e) => e.id));
  while (usados.has(`${PREFIJO_EXTRA}${n}`)) n++;
  return `${PREFIJO_EXTRA}${n}`;
}

/** Datos económicos contra los que se contrastan los topes. */
export interface ContextoContratacion {
  /** Cuantía de la contratación o del ítem, en la moneda del proceso. */
  cuantia?: number;
  /**
   * El monto del contrato NO se pide.
   *
   * Cuando se redacta el requerimiento todavía no hay contrato: lo
   * único que existe es la cuantía. Se pedía como un dato más del
   * expediente y solo alimentaba una comprobación de la JPRD que nunca
   * llegaba a ejecutarse —ninguna plantilla enciende esa condición; el
   * umbral de los S/ 10 000 000,00 viaja al lector como nota del propio
   * formato—. Observación de César del 18/08/2026: "la opción de monto
   * contratado la veo innecesaria".
   */
}

export interface Falta {
  seccion: string;
  bloque: string;
  etiqueta: string;
  ayuda?: string;
}

export interface Aviso {
  validacion: string;
  mensaje: string;
  fundamento: string;
  /** `error` bloquea; `advertencia` solo señala. */
  nivel: 'error' | 'advertencia';
  /** El cuadro o campo al que se refiere, para llevar a la persona hasta él. */
  bloque?: string;
}

/**
 * Qué piezas son de cada apartado, sin las de sus hijas. Lo usa el borrador,
 * que muestra el documento y deja editar cada apartado en su sitio.
 */
export interface TramoDelDocumento {
  id: string;
  titulo: string;
  nivel: number;
  /** Índices en `piezas`: desde, incluido; hasta, sin incluir. */
  desde: number;
  hasta: number;
  /** La primera pieza es su título. El cuadro de datos no lo lleva. */
  conTitulo: boolean;
  /** Lo añadió la entidad: no es del formato. */
  propio?: boolean;
}

/**
 * Cuántas filas de un cuadro están llenas, para decir si falta. Una fila que el
 * formato trae con su nombre y el resto en blanco («Longitud | ») no lo está
 * mientras siga igual: el índice la daba por pendiente y el Word por hecha
 * (28/12/2026).
 */
export function filasLlenas(b: BloqueTabla, respuestas: RespuestasRequerimiento): { llenas: number; sinTocar: number } {
  const porLlenar = (b.filasIniciales ?? []).filter((f) => f.some((c) => c.trim()) && f.some((c) => !c.trim()));
  const igual = (f: string[]) => porLlenar.some((i) => i.every((c, k) => c.trim() === (f[k] ?? '').trim()));
  const conAlgo = (respuestas.tablas[b.id] ?? b.filasIniciales ?? []).filter((f) => f.some((c) => c.trim()));
  const sinTocar = conAlgo.filter(igual).length;
  return { llenas: conAlgo.length - sinTocar, sinTocar };
}
/** Un cuadro exigido falta si no llega al mínimo o le queda una fila del formato sin llenar. */
export const cuadroIncompleto = (b: BloqueTabla, respuestas: RespuestasRequerimiento): boolean => {
  const { llenas, sinTocar } = filasLlenas(b, respuestas);
  return (b.minimo ?? 0) > 0 && (llenas < (b.minimo ?? 0) || sinTocar > 0);
};

export interface DocumentoEnsamblado {
  /** Para la vista previa y la descarga en `.md`. */
  markdown: string;
  /**
   * El mismo documento, con su estructura. De aquí sale el Word: ver
   * `piezas.ts` para por qué no sale del Markdown.
   */
  piezas: Pieza[];
  tramos: TramoDelDocumento[];
  faltantes: Falta[];
  avisos: Aviso[];
  /** Secciones omitidas por no cumplirse su condición. */
  omitidas: string[];
}

export const respuestasVacias = (): RespuestasRequerimiento => ({
  campos: {},
  redacciones: {},
  opciones: {},
  tablas: {},
  gruposTabla: {},
  ordenHijas: {},
  titulos: {},
  condiciones: {},
  extras: [],
  orden: [],
  marcadores: {},
});

/**
 * Completa los grupos ausentes de unas respuestas leídas de la base.
 *
 * El JSONB guardado puede venir con grupos faltantes —de una versión
 * anterior, o de un guardado parcial—, y el ensamblador no debería tener
 * que comprobar la existencia de cada uno. Se normaliza una vez, aquí.
 */
/**
 * Las condiciones que la plantilla declara encendidas de origen.
 *
 * Se mezclan DEBAJO de lo guardado, de modo que si el area usuaria apago
 * una a mano, su decision manda. Va en un solo sitio a proposito: hay
 * doce lugares que evaluan condiciones entre el formulario, el indice,
 * el distribuidor y este archivo, y si el valor por defecto se calculara
 * en cada uno acabarian discrepando el formulario y el Word.
 */
/**
 * Con qué interruptores nace un requerimiento: con TODOS encendidos.
 *
 * Hasta el 16/09/2026 nacían apagados salvo los pocos marcados
 * `condicionPorDefecto`, porque los apartados «de corresponder» del
 * formato son, por definición, los que no siempre van. Pero eso obliga
 * al área usuaria a descubrir uno por uno qué existe: lo que no se ve
 * no se enciende, y el apartado acaba faltando en el documento.
 *
 * César lo zanjó al absolver las preguntas pendientes: «todos los
 * botones sin excepción dejar encendido, el área usuaria apagará en
 * caso no corresponda». Apagar lo que sobra se ve; encontrar lo que
 * falta, no.
 *
 * Se recorren las secciones Y los bloques: un interruptor que solo
 * gobierna un bloque suelto —el pago anticipado, la conformidad de las
 * accesorias— también es un botón de la pantalla.
 */
export function condicionesPorDefecto(
  plantilla: PlantillaRequerimiento | null | undefined,
): Record<string, boolean> {
  const fuera: Record<string, boolean> = {};
  const recorrer = (secciones: Seccion[]) => {
    for (const s of secciones) {
      if (s.condicion) fuera[s.condicion] = true;
      for (const b of s.bloques) {
        const condicion = 'visibleSi' in b ? b.visibleSi?.condicion : undefined;
        if (condicion) fuera[condicion] = true;
      }
      if (s.subsecciones) recorrer(s.subsecciones);
    }
  };
  recorrer(plantilla?.secciones ?? []);
  return fuera;
}

export function normalizarRespuestas(
  r: Partial<RespuestasRequerimiento> | null | undefined,
  /**
   * Denominación del expediente. Si viene, rellena el campo homónimo
   * del formato cuando está vacío.
   *
   * La denominación se pedía tres veces —al crear, en los datos del
   * expediente y en el cuadro de datos— y era la misma. Se escribe una vez y
   * el campo del documento la toma de ahí. Observación de César del
   * 18/08/2026.
   */
  denominacion?: string,
  /** La plantilla, para saber que interruptores nacen encendidos. */
  plantilla?: PlantillaRequerimiento | null,
): RespuestasRequerimiento {
  const campos = { ...(r?.campos ?? {}) };
  if (denominacion?.trim() && !(campos.denominacion ?? '').trim()) {
    campos.denominacion = denominacion.trim();
  }
  return {
    campos,
    redacciones: { ...(r?.redacciones ?? {}) },
    opciones: { ...(r?.opciones ?? {}) },
    tablas: { ...(r?.tablas ?? {}) },
    gruposTabla: { ...(r?.gruposTabla ?? {}) },
    ordenHijas: { ...(r?.ordenHijas ?? {}) },
    titulos: { ...(r?.titulos ?? {}) },
    condiciones: { ...condicionesPorDefecto(plantilla), ...(r?.condiciones ?? {}) },
    extras: [...(r?.extras ?? [])],
    orden: [...(r?.orden ?? [])],
    marcadores: { ...(r?.marcadores ?? {}) },
    ...(r?.expediente ? { expediente: r.expediente } : {}),
    // Vacío también cuenta: dice que ya se ofreció y no se vuelve a traer.
    ...(Array.isArray(r?.heredados) ? { heredados: [...r.heredados] } : {}),
    ...(r?.motivos ? { motivos: { ...r.motivos } } : {}),
  };
}

/**
 * Apartado de primer nivel: uno del formato o uno propio de la entidad.
 */
export type ApartadoOrdenado =
  | { tipo: 'seccion'; id: string; seccion: Seccion }
  | { tipo: 'extra'; id: string; extra: ApartadoExtra };

/**
 * Los apartados en el orden en que van a salir.
 *
 * Lo usan el ensamblador y el formulario, para que lo que se ve en
 * pantalla y lo que sale en el Word sean el mismo documento. Un id que
 * ya no existe —una plantilla que cambió, un apartado propio
 * borrado— simplemente se ignora, y lo que nadie colocó conserva el
 * orden del formato al final.
 */
/**
 * Las subsecciones de un apartado, en el orden que eligió la entidad.
 *
 * Lo que la entidad no haya movido conserva el orden del formato, y una
 * hija que ya no exista en la plantilla se ignora: el orden guardado es
 * una preferencia, no una fuente de verdad.
 */
export function hijasOrdenadas(
  seccion: Seccion,
  respuestas: RespuestasRequerimiento,
): Seccion[] {
  const hijas = seccion.subsecciones ?? [];
  const orden = respuestas.ordenHijas[seccion.id];
  if (!orden || orden.length === 0) return hijas;
  const porId = new Map(hijas.map((h) => [h.id, h]));
  const out: Seccion[] = [];
  const vistos = new Set<string>();
  for (const id of orden) {
    const h = porId.get(id);
    if (h && !vistos.has(id)) {
      out.push(h);
      vistos.add(id);
    }
  }
  for (const h of hijas) if (!vistos.has(h.id)) out.push(h);
  return out;
}

export function apartadosOrdenados(
  plantilla: PlantillaRequerimiento,
  respuestas: RespuestasRequerimiento,
): ApartadoOrdenado[] {
  const base: ApartadoOrdenado[] = [
    ...plantilla.secciones.map(
      (seccion) => ({ tipo: 'seccion', id: seccion.id, seccion }) as ApartadoOrdenado,
    ),
    ...respuestas.extras
      .filter((extra) => !extra.dentroDe)
      .map((extra) => ({ tipo: 'extra', id: extra.id, extra }) as ApartadoOrdenado),
  ];
  const porId = new Map(base.map((a) => [a.id, a]));
  const out: ApartadoOrdenado[] = [];
  const vistos = new Set<string>();
  for (const id of respuestas.orden) {
    const a = porId.get(id);
    if (a && !vistos.has(id)) {
      out.push(a);
      vistos.add(id);
    }
  }
  for (const a of base) if (!vistos.has(a.id)) out.push(a);
  return out;
}

/**
 * Extrae el importe de un texto como "S/ 150 000,00 (ciento cincuenta
 * mil con 00/100 soles)".
 *
 * La plantilla pide el monto "en números y letras", así que el campo
 * llega con ambos. Se toma el primer número y se normaliza el formato
 * peruano —punto o espacio para miles, coma para decimales— sin
 * confundirlo con el anglosajón.
 */
export function montoDe(texto: string): number | null {
  const m = texto.match(/\d[\d.,\u00a0 ]*\d|\d/);
  if (!m) return null;
  // El signo va delante del número y no entra en la coincidencia. Sin
  // esto "-5000" se leía como 5000, que es peor que no leerlo.
  const negativo = m.index !== undefined && texto[m.index - 1] === '-';
  let s = m[0].replace(/[\u00a0 ]/g, '');
  const coma = s.lastIndexOf(',');
  const punto = s.lastIndexOf('.');
  // Grupos de tres desde el inicio: 1.234.567 o 100,000. No hay forma
  // de leerlo como decimales.
  const milesConComa = /^\d{1,3}(?:,\d{3})+$/;
  const milesConPunto = /^\d{1,3}(?:\.\d{3})+$/;

  if (coma >= 0 && punto >= 0) {
    // Están los dos: manda el último. "1.234.567,89" es peruano;
    // "1,234,567.89" es anglosajón.
    s = coma > punto ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (coma >= 0) {
    // Solo comas. "1,50" son decimales; "100,000" son miles —que es
    // como se escribió la cuantía que no se conseguía guardar—.
    s = milesConComa.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (punto >= 0) {
    // Solo puntos, mismo criterio: "1.50" es decimal, "150.000" son
    // miles.
    s = milesConPunto.test(s) ? s.replace(/\./g, '') : s;
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negativo ? -n : n;
}

/**
 * Importe tal como lo escribe una persona, para los cuerpos de petición.
 *
 * Acepta número o cadena —"100,000.00", "S/ 150 000,00"— y devuelve el
 * número, o null si el campo viene vacío. Antes las rutas exigían un
 * número ya convertido: `Number("100,000.00")` daba NaN, Zod lo
 * rechazaba y la petición entera fallaba con 400, de modo que no se
 * guardaba ni la cuantía ni el texto escrito en ese mismo intervalo.
 */
export const MontoSchema = z.preprocess((v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : typeof v === 'string' ? montoDe(v) : null;
  // Un importe que no se entiende —o negativo— se ignora: el campo se
  // queda como estaba y el resto de lo que se guardaba en ese envío se
  // guarda igual. Rechazar la petición entera por una cifra mal escrita
  // es exactamente el fallo que se está corrigiendo.
  if (n === null || !Number.isFinite(n) || n <= 0) return undefined;
  return n;
}, z.number().positive().nullable().optional());

const soles = (n: number) =>
  `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Contrasta los topes que la plantilla enuncia contra lo respondido. */
function verificarTopes(
  plantilla: PlantillaRequerimiento,
  respuestas: RespuestasRequerimiento,
  contexto: ContextoContratacion,
): Aviso[] {
  const avisos: Aviso[] = [];
  const validacionDe = (id: string) => plantilla.validaciones.find((v) => v.id === id);
  const fundamentoDe = (id: string) => validacionDe(id)?.fundamento ?? 'Plantilla';

  const pct = respuestas.campos.adelanto_porcentaje;
  if (pct) {
    const v = montoDe(pct);
    if (v !== null && v > 30) {
      avisos.push({
        validacion: 'adelanto_directo_max',
        mensaje: `El adelanto directo indicado (${v}%) excede el 30% del monto del contrato original.`,
        fundamento: fundamentoDe('adelanto_directo_max'),
        nivel: 'error',
      });
    }
  }

  if (contexto.cuantia && contexto.cuantia > 0) {
    const exp = respuestas.campos.experiencia_monto;
    if (exp) {
      const v = montoDe(exp);
      // El multiplicador lo fija la plantilla: tres veces en bienes y
      // servicios, una sola vez en consultoría en general.
      const factor = validacionDe('experiencia_max')?.factor ?? 3;
      const tope = contexto.cuantia * factor;
      if (v !== null && v > tope) {
        const veces = factor === 1 ? 'una vez' : `${factor} veces`;
        avisos.push({
          validacion: 'experiencia_max',
          mensaje: `La experiencia exigida (${soles(v)}) supera el máximo de ${veces} la cuantía (${soles(tope)}).`,
          fundamento: fundamentoDe('experiencia_max'),
          nivel: 'error',
        });
      }
    }
    const mype = respuestas.campos.experiencia_monto_mype;
    if (mype) {
      const v = montoDe(mype);
      const tope = contexto.cuantia * 0.25;
      if (v !== null && v > tope) {
        avisos.push({
          validacion: 'experiencia_mype',
          mensaje: `La experiencia exigida a micro y pequeña empresa (${soles(v)}) supera el 25% de la cuantía del ítem (${soles(tope)}).`,
          fundamento: fundamentoDe('experiencia_mype'),
          nivel: 'error',
        });
      }
    }
  } else if (respuestas.campos.experiencia_monto || respuestas.campos.experiencia_monto_mype) {
    // Sin cuantía no se puede afirmar que el tope se respeta. Decirlo es
    // más útil que dar por buena una cifra que nadie contrastó.
    avisos.push({
      validacion: 'experiencia_max',
      mensaje:
        'No se indicó la cuantía de la contratación, por lo que no fue posible verificar los topes de experiencia (3 veces la cuantía y 25% para MYPE).',
      fundamento: fundamentoDe('experiencia_max'),
      nivel: 'advertencia',
    });
  }

  return avisos;
}

/** Convierte una tabla a Markdown; el exportador a Word ya lo entiende. */
function tablaMarkdown(columnas: string[], filas: string[][]): string {
  const limpiar = (c: string) => (c ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' ').trim();
  const ancho = columnas.length;
  const cuerpo = filas.map((f) => {
    const r = f.map(limpiar);
    while (r.length < ancho) r.push('');
    return `| ${r.slice(0, ancho).join(' | ')} |`;
  });
  return [
    `| ${columnas.map(limpiar).join(' | ')} |`,
    `|${Array(ancho).fill('---').join('|')}|`,
    ...cuerpo,
  ].join('\n');
}

/**
 * Las contracciones que deja un hueco al rellenarse.
 *
 * "presentar la documentación a través de {{medio}}" con el medio "el
 * correo electrónico institucional" salía como "a través de el correo".
 * No es cosa de un párrafo: le pasa a cualquiera que termine en "de" o
 * en "a" y reciba un valor que empieza por "el".
 */
function contraer(texto: string): string {
  return (
    texto
      .replace(/\bde el\b/g, 'del')
      .replace(/\ba el\b/g, 'al')
      // Un hueco opcional que desaparece deja doble espacio o un
      // espacio antes del punto.
      .replace(/ {2,}/g, ' ')
      .replace(/ ([.,;:])/g, '$1')
      .trim()
  );
}

/** Marca visible en el documento cuando falta un dato obligatorio. */
const pendiente = (etiqueta: string) => `**[PENDIENTE: ${etiqueta}]**`;

export function ensamblarRequerimiento(
  plantilla: PlantillaRequerimiento,
  respuestas: RespuestasRequerimiento,
  contexto: ContextoContratacion = {},
): DocumentoEnsamblado {
  const partes: string[] = [];
  const piezas: Pieza[] = [];
  const tramos: TramoDelDocumento[] = [];
  const faltantes: Falta[] = [];
  const omitidas: string[] = [];
  /** Los cuadros que quedaron en el documento, para sus controles. */
  const cuadros = new Set<string>();

  partes.push(`# ${plantilla.encabezado}`, '', `## ${plantilla.subtitulo}`, '');
  piezas.push(
    { clase: 'titulo', rol: 'encabezado', nivel: 0, texto: plantilla.encabezado },
    { clase: 'titulo', rol: 'subtitulo', nivel: 0, texto: plantilla.subtitulo },
  );

  const valorCampo = (campo: BloqueCampo, seccion: string): string | null => {
    const v = (respuestas.campos[campo.id] ?? '').trim();
    if (v) return v;
    if (campo.obligatorio) {
      faltantes.push({
        seccion,
        bloque: campo.id,
        etiqueta: campo.etiqueta,
        ayuda: campo.ayuda,
      });
    }
    return null;
  };

  const escribirBloques = (bloques: Bloque[], seccion: string) => {
    for (const b of bloques) {
      // Un bloque que depende de una opción no elegida no está en el
      // documento: ni su texto ni su hueco pendiente.
      if (!bloqueVisible(b, respuestas)) continue;
      switch (b.clase) {
        case 'titulo':
          partes.push(`${'#'.repeat(Math.min(b.nivel + 2, 6))} ${b.texto}`, '');
          piezas.push({ clase: 'titulo', nivel: b.nivel, texto: b.texto });
          break;

        case 'fijo':
          if (b.lista) {
            // Una enumeración del formato: cada renglón, su viñeta.
            //
            // Salvo el encabezado. "Se considera información
            // confidencial, sin carácter limitativo:" no es un elemento
            // de la lista: es lo que la abre, y salía con viñeta como si
            // fuera uno más. Se reconoce porque termina en dos puntos.
            const renglones = b.texto.split('\n').map((l) => l.trim()).filter(Boolean);
            // El encabezado no cuenta para la numeración: si la lista
            // va con literales, el primer supuesto debe ser el a).
            let n = 0;
            for (const [i, t] of renglones.entries()) {
              if (i === 0 && t.endsWith(':')) partes.push(t, '');
              else partes.push(`${marcaDeLista(b.marcador ?? 'vineta', n++)} ${t}`);
            }
            partes.push('');
            const conEncabezado = renglones[0]?.endsWith(':') ?? false;
            piezas.push({
              clase: 'lista',
              encabezado: conEncabezado ? renglones[0] : undefined,
              marca: b.marcador ?? 'vineta',
              elementos: conEncabezado ? renglones.slice(1) : renglones,
            });
          } else {
            partes.push(b.texto, '');
            piezas.push(...textoAPiezas(b.texto));
          }
          break;

        case 'nota':
          // Las notas son advertencias para quien redacta, no parte del
          // requerimiento. Van en cursiva para que se distingan y puedan
          // retirarse antes de remitir el expediente.
          partes.push(`> *${b.texto}*`, '');
          piezas.push({ clase: 'nota', texto: b.texto });
          break;

        case 'campo': {
          const crudo = valorCampo(b, seccion);
          const v = crudo !== null && b.tipo === 'dias' ? plazoEnElDocumento(crudo).texto : crudo;
          // Un campo opcional vacío no es un pendiente: es que no
          // corresponde. Salía en el Word como "Otra documentación
          // exigible para el pago: [PENDIENTE: ...]" aunque el formato
          // diga "según corresponda".
          if (v === null && !b.obligatorio) break;
          partes.push(`**${b.etiqueta}:** ${v ?? pendiente(b.etiqueta)}`, '');
          piezas.push({
            clase: 'campo',
            etiqueta: b.etiqueta,
            valor: v ?? '',
            pendiente: v === null,
          });
          break;
        }

        case 'parrafo': {
          let texto = b.texto;
          for (const campo of b.campos) {
            const v = valorCampo(campo, seccion);
            // Lo mismo dentro de un párrafo: el hueco opcional que
            // nadie rellenó desaparece y la frase se cierra sola.
            const hueco = `{{${campo.id}}}`;
            // Dos huecos seguidos («{{forma}}{{detalle}}»): el detalle de la
            // lista ya trae su coma; el escrito a mano o por la IA, no, y salía
            // «pagos a cuentapago mensual» (28/12/2026).
            const pegado = v !== null && b.texto.includes(`}}${hueco}`) && /^[\p{L}\d]/u.test(v);
            const relleno = v !== null ? (pegado ? `, ${v}` : v) : campo.obligatorio ? pendiente(campo.etiqueta) : '';
            if (v !== null && campo.tipo === 'dias') {
              // «30» sale con sus letras y su unidad, sin repetir la que el
              // formato ya trae detrás del hueco.
              for (let i = texto.indexOf(hueco); i >= 0; i = texto.indexOf(hueco)) {
                const sigue = texto.slice(i + hueco.length);
                const p = plazoEnElDocumento(v, sigue || ' ');
                texto = texto.slice(0, i) + p.texto + sigue.slice(p.sobra);
              }
              continue;
            }
            texto = texto.replaceAll(hueco, relleno);
          }
          partes.push(contraer(texto), '');
          piezas.push({ clase: 'parrafo', texto: contraer(texto) });
          break;
        }

        case 'opcion': {
          const elegida = respuestas.opciones[b.id];
          const op = b.opciones.find((o) => o.valor === elegida);
          const propia =
            elegida === OPCION_PROPIA
              ? (respuestas.campos[campoOpcionPropia(b.id)] ?? '').trim()
              : '';
          if (op) {
            partes.push(op.texto, '');
            piezas.push(...textoAPiezas(op.texto));
          } else if (propia) {
            partes.push(propia, '');
            piezas.push(...textoAPiezas(propia));
          } else {
            faltantes.push({
              seccion,
              bloque: b.id,
              etiqueta: b.etiqueta,
              ayuda: b.instruccion,
            });
            partes.push(pendiente(b.etiqueta), '');
            piezas.push({ clase: 'pendiente', etiqueta: b.etiqueta });
          }
          break;
        }

        case 'redactado': {
          // Si el area usuaria no escribio nada pero el formato trae
          // su texto, ese texto va al documento y el apartado NO se
          // cuenta como pendiente: no le falta nada.
          const texto = textoRedactado(b, respuestas);
          if (texto) {
            if (b.extension === 'lista') {
              // Los cuadros van como cuadros y la lista sigue después.
              let desde = 0;
              for (const tramo of tramosConCuadros(texto)) {
                if (tramo.cuadro) {
                  partes.push(tramo.texto.trim(), '');
                  piezas.push(...textoAPiezas(tramo.texto));
                  continue;
                }
                const elementos = elementosDeLista(tramo.texto);
                partes.push(enLista(tramo.texto, respuestas.marcadores[b.id], desde), '');
                piezas.push({
                  clase: 'lista',
                  marca: respuestas.marcadores[b.id] ?? 'vineta',
                  elementos,
                  ...(desde ? { desde } : {}),
                });
                desde += elementos.length;
              }
            } else {
              partes.push(texto, '');
              piezas.push(...textoAPiezas(texto));
            }
          } else {
            faltantes.push({
              seccion,
              bloque: b.id,
              etiqueta: b.etiqueta,
              ayuda: b.instruccion,
            });
            partes.push(pendiente(b.etiqueta), '');
            piezas.push({ clase: 'pendiente', etiqueta: b.etiqueta });
          }
          break;
        }

        case 'tabla': {
          // Lo que haya escrito la entidad; si no ha tocado nada, las
          // filas que el formato ya trae.
          const filas = respuestas.tablas[b.id] ?? b.filasIniciales ?? [];
          cuadros.add(b.id);
          const minimo = b.minimo ?? 0;
          // Se cuentan las filas con algo escrito: pulsar "agregar fila"
          // y dejarla en blanco no completa nada, y el índice lateral
          // tiene que decir lo mismo que esto.
          const conContenido = filas.filter((f) => f.some((c) => c.trim())).length;
          if (cuadroIncompleto(b, respuestas)) {
            faltantes.push({
              seccion,
              bloque: b.id,
              etiqueta:
                minimo === 1
                  ? `${b.etiqueta} (al menos una fila)`
                  : `${b.etiqueta} (al menos ${minimo} filas)`,
              ayuda: b.instruccion,
            });
          }
          if (conContenido === 0 && b.complementaria) {
            // Cuadro que acompaña a un texto: si no se llena, no sale.
            // Ni siquiera el "no aplica", que aquí sería ruido.
          } else if (filas.length === 0 && minimo === 0) {
            // Tabla opcional y vacía: una cabecera suelta sin filas se ve
            // como un error de armado en el Word. Se omite y se deja
            // constancia de por qué.
            partes.push(`*No aplica: ${b.etiqueta.toLowerCase()}.*`, '');
            piezas.push({ clase: 'parrafo', texto: `*No aplica: ${b.etiqueta.toLowerCase()}.*` });
          } else {
            // Con filas exigidas se emite igual, aunque estén vacías: el
            // formato oficial lleva la tabla y quitarla cambiaría el
            // documento. El hueco ya quedó anotado en `faltantes`.
            partes.push(tablaMarkdown(b.columnas, filas), '');
            piezas.push({ clase: 'tabla', columnas: b.columnas, filas, conContenido });
          }

          // Los cuadros que la entidad añadió después, cada uno con su
          // título encima, como en el formato: "Bien N.° 02: ABC" y
          // debajo su tabla.
          if (b.repetible) {
            for (const grupo of respuestas.gruposTabla[b.id] ?? []) {
              const conAlgo = grupo.filas.filter((f) => f.some((c) => c.trim()));
              if (conAlgo.length === 0 && !grupo.titulo.trim()) continue;
              if (grupo.titulo.trim()) partes.push(`**${grupo.titulo.trim()}**`, '');
              partes.push(tablaMarkdown(b.columnas, grupo.filas), '');
              piezas.push({
                clase: 'tabla',
                titulo: grupo.titulo.trim() || undefined,
                columnas: b.columnas,
                filas: grupo.filas,
                conContenido: conAlgo.length,
              });
            }
          }
          break;
        }
      }
    }
  };

  /** Numeración jerárquica: 1, 1.1, 1.1.1 — como el formato original. */
  const escribirSeccion = (
    s: Seccion,
    numero: string,
    nivel: number,
    siguienteLetra: () => string,
  ) => {
    if (!seccionVisible(s, respuestas)) {
      omitidas.push(s.titulo);
      return;
    }
    const suTitulo = (s.renombrable && respuestas.titulos[s.id]?.trim()) || s.titulo;
    const rotulo = rotuloDeNumeral(plantilla, numero, nivel);
    partes.push(`${'#'.repeat(Math.min(nivel + 2, 6))} ${rotulo} ${suTitulo}`, '');
    const desde = piezas.length;
    piezas.push({ clase: 'titulo', nivel, numero: rotulo, texto: suTitulo });
    escribirBloques(s.bloques, s.titulo);
    tramos.push({ id: s.id, titulo: suTitulo, nivel, desde, hasta: piezas.length, conTitulo: true });
    let sub = 0;
    for (const hija of hijasOrdenadas(s, respuestas)) {
      if (!seccionVisible(hija, respuestas)) {
        omitidas.push(hija.titulo);
        continue;
      }
      escribirSeccion(
        hija,
        numeralDeHija(numero, () => ++sub, hija, siguienteLetra),
        nivel + 1,
        siguienteLetra,
      );
    }

    // Los apartados que la entidad añadió dentro de esta sección van
    // detrás de los del formato, numerados con ellos.
    for (const extra of respuestas.extras) {
      if (extra.dentroDe !== s.id) continue;
      sub++;
      const titulo = extra.titulo.trim() || 'Apartado adicional';
      const texto = extra.texto.trim();
      const rotulo = rotuloDeNumeral(plantilla, `${numero}.${sub}`, nivel + 1);
      partes.push(`${'#'.repeat(Math.min(nivel + 3, 6))} ${rotulo} ${titulo}`, '');
      const desde = piezas.length;
      piezas.push({ clase: 'titulo', nivel: nivel + 1, numero: rotulo, texto: titulo });
      if (texto) {
        partes.push(texto, '');
        piezas.push(...textoAPiezas(texto));
      } else {
        partes.push(pendiente(titulo), '');
        piezas.push({ clase: 'pendiente', etiqueta: titulo });
        faltantes.push({
          seccion: s.titulo,
          bloque: extra.id,
          etiqueta: titulo,
          ayuda: 'Apartado añadido por la entidad; está sin escribir.',
        });
      }
      tramos.push({ id: extra.id, titulo, nivel: nivel + 1, desde, hasta: piezas.length, conTitulo: true, propio: true });
    }
  };

  /**
   * El cuadro que abre el formato: órgano, POI, CMN y denominación.
   *
   * Sus campos se escriben como los de cualquier apartado —para que el
   * Markdown y los pendientes sigan igual—, y después se recogen en un
   * solo cuadro de dos columnas. No lleva título: en el formato no lo
   * tiene.
   */
  const escribirDatos = (s: Seccion) => {
    const desde = piezas.length;
    escribirBloques(s.bloques, s.titulo);
    const propias = piezas.splice(desde);
    const filas = propias.flatMap((p) =>
      p.clase === 'campo' ? [{ etiqueta: p.etiqueta, valor: p.valor, pendiente: p.pendiente }] : [],
    );
    if (filas.length > 0) piezas.push({ clase: 'datos', filas });
    // Lo que no sea un campo —no lo hay hoy en ninguna plantilla— sale
    // detrás del cuadro en vez de perderse.
    piezas.push(...propias.filter((p) => p.clase !== 'campo'));
    tramos.push({ id: s.id, titulo: s.titulo, nivel: 1, desde, hasta: piezas.length, conTitulo: false });
  };

  let n = 0;
  for (const apartado of apartadosOrdenados(plantilla, respuestas)) {
    if (apartado.tipo === 'extra') {
      const { extra } = apartado;
      const titulo = extra.titulo.trim() || 'Apartado adicional';
      const texto = extra.texto.trim();
      n++;
      const rotulo = rotuloDeNumeral(plantilla, String(n), 1);
      partes.push(`### ${rotulo} ${titulo}`, '');
      const desde = piezas.length;
      piezas.push({ clase: 'titulo', nivel: 1, numero: rotulo, texto: titulo });
      if (texto) {
        partes.push(texto, '');
        piezas.push(...textoAPiezas(texto));
      } else {
        // Un apartado propio sin contenido es un olvido, no una
        // sección "de corresponder": se marca como pendiente igual que
        // cualquier otro dato obligatorio.
        partes.push(pendiente(titulo), '');
        piezas.push({ clase: 'pendiente', etiqueta: titulo });
        faltantes.push({
          seccion: titulo,
          bloque: extra.id,
          etiqueta: titulo,
          ayuda: 'Apartado añadido por la entidad; está sin escribir.',
        });
      }
      tramos.push({ id: extra.id, titulo, nivel: 1, desde, hasta: piezas.length, conTitulo: true, propio: true });
      continue;
    }

    const s = apartado.seccion;
    if (!seccionVisible(s, respuestas)) {
      omitidas.push(s.titulo);
      continue;
    }
    if (s.sinNumero) {
      escribirDatos(s);
      continue;
    }
    n++;
    // Una serie de letras por apartado de primer nivel.
    escribirSeccion(s, String(n), 1, serieDeLetras());
  }

  const markdown = partes.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  return {
    markdown,
    piezas,
    tramos,
    faltantes,
    avisos: [...verificarTopes(plantilla, respuestas, contexto), ...controlesDelDocumento(plantilla, respuestas, markdown, (id) => cuadros.has(id))],
    omitidas,
  };
}

/**
 * La serie de letras de un apartado: A, B, C… y tras la Z, AA.
 *
 * Se crea una por apartado de primer nivel y se le va pidiendo la
 * siguiente. Tiene que ser una sola para todo el apartado porque en
 * REQUISITOS DE CALIFICACIÓN la serie cruza de un grupo al otro: la
 * capacidad legal es la A dentro de los obligatorios y la experiencia
 * del postor es la B dentro de los adicionales.
 */
export function serieDeLetras(): () => string {
  let i = 0;
  return () => {
    let n = i++;
    let letras = '';
    do {
      letras = String.fromCharCode(65 + (n % 26)) + letras;
      n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    return letras;
  };
}

/**
 * El rótulo de una subsección: "10.1" normalmente, "A" cuando el formato
 * la numera con letra.
 *
 * Vive aquí porque lo consultan los tres sitios que numeran —el
 * documento, la pantalla y el índice—. Cuando cada uno lo decidía por su
 * cuenta, lo que se veía y lo que se exportaba podían no coincidir.
 */
export { aRomano } from '../documentos/numeracion';

/**
 * El numeral tal como se imprime en el formato de César.
 *
 * Se midió en los quince formatos, en la numeración de Word de cada uno:
 *
 *   · Los procedimientos de selección numeran «1.», «2.»… y las hijas
 *     «1.1», «1.1.1», sin punto al final: Word las pinta con numeración
 *     legal.
 *   · Los tres anexos de menores a 8 UIT numeran en romanos —«I.»,
 *     «IV.»— y las hijas igual que los otros: «4.1». La numeración legal
 *     convierte el IV del padre en 4.
 *   · Las hijas con letra van con punto: «A.», «B.3.». El formato no es
 *     del todo constante con «B.3» —mantenimiento vial lo escribe sin
 *     punto—, y se sigue a la mayoría.
 *
 * `numero` es el numeral interno, siempre en arábigos, porque de él se
 * derivan los de las hijas. Esto solo decide cómo se escribe. Lo usan el
 * documento, el formulario y el índice: si cada uno lo escribiera a su
 * manera, la pantalla diría una cosa y el Word otra.
 */
export function rotuloDeNumeral(
  plantilla: Pick<PlantillaRequerimiento, 'familia'>,
  numero: string,
  nivel: number,
): string {
  if (!numero) return '';
  if (nivel === 1) {
    const base =
      plantilla.familia === 'menor_8_uit' && /^\d+$/.test(numero) ? aRomano(Number(numero)) : numero;
    return `${base}.`;
  }
  if (/^\d+(?:\.\d+)+$/.test(numero)) return numero;
  return /[.)]$/.test(numero) ? numero : `${numero}.`;
}

export function numeralDeHija(
  padre: string,
  siguienteNumero: () => number,
  hija: { numeralLiteral?: boolean; numeralPropio?: string },
  siguienteLetra: () => string,
): string {
  // Un rótulo escrito en el formato manda sobre todo lo demás.
  if (hija.numeralPropio) return hija.numeralPropio;
  // Una hija con letra no consume el número que le habría tocado: en el
  // formato, los obligatorios son 10.1 y su único requisito es "A.".
  return hija.numeralLiteral ? siguienteLetra() : `${padre}.${siguienteNumero()}`;
}

/**
 * Etiqueta de un elemento según el marcador elegido.
 *
 * Pasada la z se sigue con aa, ab… No es un capricho: un apartado de
 * actividades con treinta puntos existe, y quedarse sin letras a mitad
 * de lista sería peor que numerarlas.
 */
export function marcaDeLista(marcador: MarcadorLista, i: number): string {
  if (marcador === 'numero') return `${i + 1}.`;
  if (marcador !== 'literal') return '-';
  let n = i;
  let letras = '';
  do {
    letras = String.fromCharCode(97 + (n % 26)) + letras;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return `${letras})`;
}

/**
 * Convierte un texto de varias líneas en la lista que toque.
 *
 * Las viñetas y los números los entiende el exportador a Word como
 * lista de verdad; los literales viajan como texto —"a) …"— porque es
 * la forma que pide el documento, no una lista de procesador de
 * textos.
 */
function enLista(texto: string, marcador: MarcadorLista = 'vineta', desde = 0): string {
  return texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    // Se quita la marca que el usuario o el modelo hayan puesto
    // delante: la pone el documento, no el texto.
    .map((l) => l.replace(/^(?:[-*•]|\d+[.)]|[a-z]{1,2}\))\s+/i, ''))
    .map((l, i) => `${marcaDeLista(marcador, desde + i)} ${l}`)
    .join('\n');
}
