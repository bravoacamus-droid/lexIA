/**
 * Lo que A-LexIA puede completar sin preguntar y sin modelo.
 *
 * POR QUÉ EXISTE
 *
 * El Sr. César quiere que el generador se use «como si fuera a un
 * supermercado» (18/12/2026): quien pide una camioneta la cuenta en tres
 * líneas y A-LexIA arma el resto. En las corridas del 17/12/2026 quedaban 23
 * apartados sin completar, y parte de ellos ya estaba dicho:
 *
 *   · El área usuaria, el lugar, el plazo y las cantidades se escriben en el
 *     asistente, pero solo llegaban al documento si el modelo los repartía.
 *     Con la camioneta no repartió ninguno. Y el área usuaria de OTRO
 *     requerimiento ganaba a la que la persona acababa de escribir.
 *   · Con un solo bien, la contratación es por ítem único.
 *   · Si nada habla de instalar, operar ni de comodato, no hay sistema de
 *     entrega que declarar.
 *
 * Lo del asistente se copia (`datosDelAsistente`): lo escribió la persona.
 * Lo que se deduce del relato (`loEvidente`) se propone para confirmar. Ante
 * la duda —dos cantidades distintas, dos plazos— no se pone nada: un dato
 * equivocado que parece bueno es peor que un hueco a la vista.
 */
import { enteroEnLetras } from '@/lib/evaluacion/letras';
import type { Bloque, BloqueCampo, PlantillaRequerimiento, Seccion } from './plantilla-tipos';
import type { RespuestasRequerimiento } from './ensamblador';
import type { Expediente } from './fichas/tipos';
import { claseDeLaObra, cuiEn, ENCARGOS, esEncargo, esSupervision, partirDenominacion, ubicacionEn } from './consultoria-de-obra';
import { encargoDe, esFormatoVial } from './encargo';
import { esEquipamientoMedico, NORMA_EQUIPAMIENTO_MEDICO } from './equipamiento-medico';
import { alcanceDeLaGestion, esEncargoDeInstalaciones, esFormatoDeInstalaciones } from './operacion-y-mantenimiento';
import { esEncargoVial, longitudEn, tipoDeMantenimiento, viaEn } from './encargo-vial';
import { formaDePago, modalidadDePago, responsabilidadPorVicios, subcontratacion, type CasoHabitual, type OpcionHabitual } from './opciones-habituales';

type Tabla = Extract<Bloque, { clase: 'tabla' }>;
type Opcion = Extract<Bloque, { clase: 'opcion' }>;

interface Formato {
  campos: Map<string, BloqueCampo>;
  tablas: Map<string, Tabla>;
  opciones: Map<string, Opcion>;
}

function formatoDe(plantilla: PlantillaRequerimiento): Formato {
  const f: Formato = { campos: new Map(), tablas: new Map(), opciones: new Map() };
  const recorrer = (ss: Seccion[]) => {
    for (const s of ss) {
      for (const b of s.bloques) {
        if (b.clase === 'campo') f.campos.set(b.id, b);
        else if (b.clase === 'parrafo') for (const c of b.campos) f.campos.set(c.id, c);
        else if (b.clase === 'tabla') f.tablas.set(b.id, b);
        else if (b.clase === 'opcion') f.opciones.set(b.id, b);
      }
      recorrer(s.subsecciones ?? []);
    }
  };
  recorrer(plantilla.secciones);
  return f;
}

const vacio = (t?: string) => !(t ?? '').trim();
const conAlgo = (filas?: string[][]) => (filas ?? []).filter((f) => f.some((c) => c.trim()));

// ── Plazos ────────────────────────────────────────────────────────────

const NUMEROS: Record<string, number> = Object.fromEntries(
  [...Array(120).keys()].slice(1).map((n) => [sinTildes(enteroEnLetras(n)).toLowerCase(), n]),
);
for (const [p, n] of [['un', 1], ['una', 1], ['veintiuna', 21], ['treinta y una', 31], ['ciento cincuenta', 150], ['ciento ochenta', 180], ['doscientos', 200], ['doscientas', 200], ['trescientos', 300], ['trescientas', 300], ['quinientos', 500], ['quinientas', 500], ['mil', 1000]] as const) NUMEROS[p] = n;

function sinTildes(t: string): string {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// Del más largo al más corto: «treinta y seis» antes que «treinta».
const PALABRA_NUMERO = Object.keys(NUMEROS).sort((a, b) => b.length - a.length).join('|');
/** Un número en cifras o en letras, con las cifras repetidas entre paréntesis o sin ellas. */
const NUMERO = `(?<![\\w.,])(\\d{1,3}(?:[ ,.]\\d{3})+|\\d{1,5}|${PALABRA_NUMERO})(?:\\s*\\(\\s*\\d+\\s*\\))?`;

function valorDe(t: string): number | null {
  const limpio = t.trim();
  if (/^\d/.test(limpio)) return Number(limpio.replace(/[ ,.]/g, ''));
  return NUMEROS[limpio] ?? null;
}

const UNIDAD_DE_TIEMPO = 'dias?(?:\\s+(?:calendario|habiles?))?|semanas?|meses|mes|anos?';

interface Duracion {
  n: number;
  unidad: 'dia' | 'dia hábil' | 'semana' | 'mes' | 'año';
}

/**
 * Cuántos meses son, para saber si se paga cada mes. «365 días calendario» es
 * como más se escribe un servicio anual, y no proponía el pago mensual
 * (24/12/2026). Por debajo de sesenta días no se habla de meses.
 */
const mesesDe = (d: Duracion): number | null =>
  d.unidad === 'mes' ? d.n : d.unidad === 'año' ? d.n * 12 : d.unidad === 'dia' && d.n >= 60 ? Math.round(d.n / 30.4) : null;

const unidadDe = (t: string): Duracion['unidad'] =>
  /^dia/.test(t) ? (/habil/.test(t) ? 'dia hábil' : 'dia') : /^sem/.test(t) ? 'semana' : /^mes/.test(t) ? 'mes' : 'año';

/**
 * Cómo se guarda un plazo: los días calendario, solo el número (el campo es
 * numérico y el documento pone las letras y la unidad); lo demás, completo.
 */
function comoCampo(d: Duracion, enTexto: boolean): string {
  if (d.unidad === 'dia' && !enTexto) return String(d.n);
  const s = d.n === 1 ? '' : 's';
  const unidad = { dia: `día${s} calendario`, 'dia hábil': d.n === 1 ? 'día hábil' : 'días hábiles', semana: `semana${s}`, mes: d.n === 1 ? 'mes' : 'meses', año: `año${s}` }[d.unidad];
  const letras = enteroEnLetras(d.n).toLowerCase();
  // «un (1) mes», «una (1) semana», «veintiún (21) días».
  const conGenero = d.unidad === 'semana' ? letras.replace(/uno?$/, 'una') : letras.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
  return `${conGenero} (${d.n}) ${unidad}`;
}

/**
 * Un plazo, como sale en el documento.
 *
 * El campo pide días y la gente escribe «30»: salía «en el plazo de 30,
 * computado…». Y el servicio de mensajería, con «Doce (12) meses» en una
 * frase que ya traía «días calendario», salía «Doce (12) meses días
 * calendario». `sigue` es lo que el formato trae después del hueco.
 *
 * Devuelve el valor y cuánto de `sigue` sobra.
 */
export function plazoEnElDocumento(valor: string, sigue = ''): { texto: string; sobra: number } {
  const v = valor.trim();
  const delFormato = sigue.match(/^\s*,?\s*d[ií]as(?:\s+calendario)?/i)?.[0] ?? '';
  if (/^\d{1,4}$/.test(v)) {
    const n = Number(v);
    if (n === 0) return { texto: v, sobra: 0 };
    const [numero, ...unidad] = comoCampo({ n, unidad: 'dia' }, true).split(') ');
    // «en los ocho (8) días siguientes»: la unidad la pone el formato.
    return delFormato
      ? { texto: `${numero}) ${/calendario/i.test(delFormato) ? unidad.join('') : `día${n === 1 ? '' : 's'}`}`, sobra: delFormato.length }
      : { texto: `${numero}) ${unidad.join('')}`, sobra: 0 };
  }
  const traeUnidad = new RegExp(`\\b(${UNIDAD_DE_TIEMPO})\\b`, 'i').test(sinTildes(v));
  // A mitad de frase, «Doce (12) meses» va en minúscula.
  const texto = sigue ? v.replace(/^[A-ZÁÉÍÓÚ](?=[a-záéíóú ]+\(\d)/, (c) => c.toLowerCase()) : v;
  return { texto, sobra: traeUnidad ? delFormato.length : 0 };
}

/** La primera duración de un texto corto: lo que se escribió en «Plazo». */
function duracion(texto: string): Duracion | null {
  const t = sinTildes(texto).toLowerCase();
  const halladas = [...t.matchAll(new RegExp(`${NUMERO}\\s+(${UNIDAD_DE_TIEMPO})\\b`, 'g'))];
  if (halladas.length === 1) {
    const n = valorDe(halladas[0][1]);
    return n ? { n, unidad: unidadDe(halladas[0][2]) } : null;
  }
  // «30» a secas en la casilla del plazo son días.
  return halladas.length === 0 && /^\d{1,4}$/.test(t.trim()) ? { n: Number(t), unidad: 'dia' } : null;
}

/** Desde cuándo se cuenta, si se dijo, con las palabras de la lista del formato. */
function hito(texto: string, campo: BloqueCampo | undefined): string | null {
  if (!campo?.opciones?.length) return null;
  const t = sinTildes(texto).toLowerCase();
  const pista = /orden de (compra|servicio)/.test(t)
    ? /orden de (compra|servicio)/
    : /(firma|suscripcion|suscrito|perfeccion\w*)/.test(t)
      ? /perfeccionamiento/
      : null;
  if (!pista) return null;
  const o = campo.opciones.filter((x) => pista.test(sinTildes(x.texto).toLowerCase()));
  return o.length === 1 ? o[0].texto : null;
}

// ── Lo que se escribió en el asistente ────────────────────────────────

export interface DatosDelAsistente {
  campos: Record<string, string>;
  tablas: Record<string, string[][]>;
}

const CAMPOS_DEL_PLAZO = ['plazo_entrega', 'plazo_servicio', 'plazo_suministro'];
const CAMPOS_DEL_LUGAR = ['lugar_entrega', 'lugar_servicio'];
const CAMPOS_DEL_HITO = ['hito_inicio', 'inicio_computo'];
const CUADROS_DE_ITEMS = ['items', 'descripcion_items'];

/**
 * Las filas del cuadro de bienes o servicios, por el nombre de cada columna.
 * `null` si el cuadro pide cantidad y alguna falta: la fila se daría por
 * completa y la cantidad no se volvería a pedir.
 */
function filasDeItems(
  tabla: Tabla,
  items: Array<{ nombre: string; cantidad: string; unidad: string; ficha?: string }>,
): string[][] | null {
  const cols = tabla.columnas.map((c) => sinTildes(c).toLowerCase());
  if (cols.some((c) => /^cantidad/.test(c)) && items.some((i) => vacio(i.cantidad))) return null;
  // La ficha-producto del catálogo lleva su código: el nombre solo no basta.
  if (cols.some((c) => /ficha-producto/.test(c)) && items.some((i) => vacio(i.ficha))) return null;
  return items.map((it, i) =>
    cols.map((c) =>
      /^(n\W|n$|item)/.test(c)
        ? String(i + 1)
        : /^cantidad/.test(c)
          ? it.cantidad.trim()
          : /^unidad/.test(c)
            ? it.unidad.trim()
            : /ficha-producto/.test(c)
              ? it.ficha!.trim()
              : /descripcion|denominacion/.test(c)
                ? it.nombre.trim()
                : '',
    ),
  );
}

/** Lo que la persona escribió en el asistente, en los campos de este formato. */
export function datosDelAsistente(plantilla: PlantillaRequerimiento, ex: Expediente | undefined): DatosDelAsistente {
  const out: DatosDelAsistente = { campos: {}, tablas: {} };
  if (!ex) return out;
  const f = formatoDe(plantilla);
  const pon = (ids: string[], valor: (c: BloqueCampo) => string | null) => {
    for (const id of ids) {
      const c = f.campos.get(id);
      const v = c && valor(c);
      if (v) out.campos[id] = v;
    }
  };

  // En el formato, la conformidad la da «{{área}} en calidad de área usuaria».
  if (!vacio(ex.area)) pon(['organo', 'area_conformidad'], () => ex.area.trim());
  if (!vacio(ex.lugar)) pon(CAMPOS_DEL_LUGAR, () => ex.lugar.trim().replace(/[.;,]+$/, ''));
  const d = duracion(ex.plazo ?? '');
  if (d) {
    pon(CAMPOS_DEL_PLAZO, (c) => comoCampo(d, c.tipo !== 'dias'));
    pon(CAMPOS_DEL_HITO, (c) => hito(ex.plazo, c));
  }

  const items = (ex.items ?? []).filter((i) => !vacio(i.nombre));
  if (items.length > 0) {
    for (const id of CUADROS_DE_ITEMS) {
      const tabla = f.tablas.get(id);
      if (!tabla) continue;
      const filas = filasDeItems(
        tabla,
        items.map((i) => {
          const ceam = i.decisiones?.CEAM;
          return {
            ...i,
            ficha: ceam && (ceam.decision === 'total' || ceam.decision === 'parcial') ? ceam.ficha?.nombre : undefined,
          };
        }),
      );
      if (filas) out.tablas[id] = filas;
    }
  }
  return out;
}

/** Pone lo del asistente donde siga en blanco (cambia `respuestas`). Devuelve lo que puso. */
export function completarConElAsistente(
  plantilla: PlantillaRequerimiento,
  respuestas: Pick<RespuestasRequerimiento, 'campos' | 'tablas'> & { expediente?: Expediente },
): DatosDelAsistente {
  const datos = datosDelAsistente(plantilla, respuestas.expediente);
  const puesto: DatosDelAsistente = { campos: {}, tablas: {} };
  for (const [id, v] of Object.entries(datos.campos)) {
    if (!vacio(respuestas.campos[id])) continue;
    respuestas.campos[id] = puesto.campos[id] = v;
  }
  for (const [id, filas] of Object.entries(datos.tablas)) {
    if (conAlgo(respuestas.tablas[id]).length > 0) continue;
    respuestas.tablas[id] = puesto.tablas[id] = filas;
  }
  return puesto;
}

/**
 * Cambiar un dato en los pasos del asistente después de crear el documento.
 *
 * El documento sigue al asistente mientras nadie lo haya tocado a mano: si
 * dice lo que el asistente decía antes, pasa a decir lo nuevo. Lo que la
 * persona escribió en el documento se queda.
 */
export function seguirAlAsistente<R extends Pick<RespuestasRequerimiento, 'campos' | 'tablas'>>(
  plantilla: PlantillaRequerimiento,
  respuestas: R,
  previo: Expediente,
  nuevo: Expediente,
): R {
  const antes = datosDelAsistente(plantilla, previo);
  const ahora = datosDelAsistente(plantilla, nuevo);
  const campos = { ...respuestas.campos };
  const tablas = { ...respuestas.tablas };
  for (const id of new Set([...Object.keys(antes.campos), ...Object.keys(ahora.campos)])) {
    const a = antes.campos[id] ?? '';
    const b = ahora.campos[id] ?? '';
    if (a !== b && (campos[id] ?? '').trim() === a) campos[id] = b;
  }
  for (const id of new Set([...Object.keys(antes.tablas), ...Object.keys(ahora.tablas)])) {
    const a = antes.tablas[id] ?? [];
    const b = ahora.tablas[id] ?? [];
    const actual = JSON.stringify(conAlgo(tablas[id]));
    if (JSON.stringify(a) !== JSON.stringify(b) && actual === JSON.stringify(a)) tablas[id] = b;
  }
  return { ...respuestas, campos, tablas };
}

// ── Lo que se deduce del relato ───────────────────────────────────────

/** Un dato que A-LexIA propone y la persona confirma. */
export interface DatoEvidente {
  destino: 'campos' | 'tablas' | 'opciones';
  campo: string;
  etiqueta: string;
  /** Lo que se guarda (en una opción, su valor). */
  valor: string;
  filas?: string[][];
  /** Lo que se le enseña a la persona. */
  texto: string;
  motivo: string;
}

const MEDIDAS =
  'unidades|cajas?|resmas?|paquetes?|kilos?|kilogramos?|kg|litros?|galones|galon|bolsas?|sacos?|metros?(?:\\s+(?:cubicos|cuadrados|lineales))?|juegos?|kits?|pares|docenas?|millares?|toneladas?|frascos?|ampollas?|tabletas?|rollos?|baldes?|cilindros?|planchas?|varillas?';

/** «Adquisición de camioneta pick up para la Gerencia» → «Camioneta pick up». */
function soloLoQueSeCompra(denominacion: string): string {
  const t = denominacion
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:contrataci[oó]n\s+(?:de\s+la|para\s+la|de)\s+)?(?:adquisici[oó]n|compra|suministro|provisi[oó]n|dotaci[oó]n|contrataci[oó]n)\s+(?:e\s+instalaci[oó]n\s+)?(?:del|de)\s+/i, '')
    .replace(/^(?:un|una|unos|unas|el|la|los|las)\s+/i, '')
    .replace(/\s+(?:para|destinad[oa]s?\s+a)\s+.*$/i, '')
    .replace(/[.,;:]+$/, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** «camionetas» y «camioneta»: la misma raíz. */
const raiz = (p: string) => p.replace(/(?:es|s)$/, '').replace(/[^a-z0-9]/g, '');

/** Cuántos y en qué unidad, si el texto lo dice de una sola manera. */
function cantidadDe(nombre: string, texto: string): { cantidad: string; unidad: string } | null {
  const t = sinTildes(texto).toLowerCase();
  const primera = sinTildes(nombre).toLowerCase().split(/\s+/)[0] ?? '';
  const r = raiz(primera);
  if (r.length < 3) return null;
  const re = new RegExp(`${NUMERO}\\s+(?:(${MEDIDAS})\\s+de\\s+)?(?:nuev[oa]s?\\s+)?(${r}\\w{0,3})\\b`, 'g');
  const halladas = new Map<string, { cantidad: string; unidad: string }>();
  for (const m of t.matchAll(re)) {
    const n = valorDe(m[1]);
    if (!n || raiz(m[3]) !== r) continue;
    const medida = m[2] && !/^unidades$/.test(m[2]) ? m[2] : 'unidad';
    // «una resma de papel» es una medida; «una camioneta» y «camionetas» no
    // cuadran: ahí no se sabe cuántas.
    if (n === 1 && !m[2] && /s$/.test(primera) && !/s$/.test(m[3])) return null;
    halladas.set(`${n} ${medida}`, { cantidad: String(n), unidad: medida.charAt(0).toUpperCase() + medida.slice(1) });
  }
  return halladas.size === 1 ? [...halladas.values()][0] : null;
}

/** Un plazo que NO es el de la contratación. */
const OTRO_PLAZO = /(garant|pago|adelanto|vigencia|vida util|respuesta|vicios|conformidad|experiencia|antig|soporte|mantenimiento prevent|atencion|reposici|cambio)\w*[^.;\n]{0,40}$/;

function plazoDelRelato(relato: string, objeto: PlantillaRequerimiento['objeto']): Duracion | null {
  const t = sinTildes(relato).toLowerCase();
  // En un servicio, «por doce meses» es lo que dura; en una compra puede
  // ser la garantía, y solo vale lo que habla de entregar.
  const antes =
    objeto === 'bienes'
      ? '(?:plazo\\s+(?:de\\s+entrega\\s+)?(?:(?:es|sera)\\s+)?(?:de\\s+)?|entreg\\w+\\s+(?:\\w+\\s+){0,4}?(?:en|dentro\\s+de|a\\s+los)\\s+(?:un\\s+plazo\\s+de\\s+)?)'
      : '(?:plazo\\s+(?:de\\s+(?:ejecucion|prestacion|entrega)\\s+)?(?:(?:es|sera)\\s+)?(?:de\\s+)?|(?:dura|durara|duracion)\\s+(?:(?:es\\s+)?de\\s+)?|(?:durante|por|en)\\s+(?:un\\s+(?:periodo|plazo)\\s+de\\s+|el\\s+plazo\\s+de\\s+)?)';
  const re = new RegExp(`${antes}(?:los\\s+)?${NUMERO}\\s+(${UNIDAD_DE_TIEMPO})\\b(?!\\s+de\\s+(?:experiencia|garantia|antiguedad|uso|servicio\\s+prestado))`, 'g');
  const halladas = new Map<string, Duracion>();
  for (const m of t.matchAll(re)) {
    if (OTRO_PLAZO.test(t.slice(Math.max(0, m.index! - 60), m.index!))) continue;
    const n = valorDe(m[1]);
    if (!n) continue;
    const d: Duracion = { n, unidad: unidadDe(m[2]) };
    halladas.set(`${d.n} ${d.unidad}`, d);
  }
  return halladas.size === 1 ? [...halladas.values()][0] : null;
}

const SITIO =
  'sede|almac[eé]n|local|oficina|palacio|hospital|centro|puesto|instituci[oó]n educativa|colegio|escuela|planta|dep[oó]sito|edificio|municipalidad|taller|laboratorio|biblioteca|campus|terminal|estadio';

function lugarDelRelato(relato: string, objeto: PlantillaRequerimiento['objeto']): string | null {
  // Un bien se entrega; un servicio se presta. Dónde se entregan los informes
  // de un servicio no es donde se presta.
  const verbos = objeto === 'bienes' ? 'entreg|recib' : 'prest|realiz|ejecut|brind';
  const re = new RegExp(
    `\\b(?:${verbos})\\p{L}+\\s+(?:\\p{L}+\\s+){0,3}?en\\s+((?:(?:el|la|los|las|nuestr[oa]s?|su|sus)\\s+)?(?:${SITIO})(?=[\\s,])[^.;\\n]{0,200}|(?:el\\s+|la\\s+)?(?:jr|av|jir[oó]n|avenida|calle|psje|pasaje)\\b\\.?[^;\\n]{4,200}?(?=\\.\\s|\\.?$|;|\\n))`,
    'giu',
  );
  const halladas = new Set<string>();
  for (const m of relato.matchAll(re)) {
    const lugar = m[1]
      // Lo que sigue ya no es el lugar: el plazo, el personal, la finalidad.
      .replace(/,?\s+(?:en\s+(?:un\s+plazo|el\s+plazo|\d)|dentro\s+de|durante|por\s+(?:un|\d)|con\s|para\s|desde\s|a\s+los\s|y\s+(?:se|debe|(?:el|la|los|las)\s+\p{L}+\s+(?:se|es|ser[áa]))\s).*$/iu, '')
      .replace(new RegExp(`,?\\s+en\\s+(?:${PALABRA_NUMERO})\\s.*$`, 'iu'), '')
      .replace(/^nuestr[oa]\s/i, 'la ')
      .replace(/[.,;:\s]+$/, '')
      .trim();
    if (lugar.length >= 6) halladas.add(lugar);
  }
  return halladas.size === 1 ? [...halladas][0] : null;
}

/** Señales de que sí puede haber un sistema de entrega (art. 129 del Reglamento). */
const SENAL_DE_SISTEMA =
  /llave en mano|comodato|instalacion\b|\binstalar|\binstalad|puesta en (?:marcha|funcionamiento|operacion|servicio)|montaje|configurac|diseno y operacion|gestion de instalaciones|operacion y mantenimiento|(?:equip\w*|dispositivos?) (?:bio)?medic|biomedic|ecograf|tomograf|mamograf|rayos x|resonador|incubadora|desfibrilador|ventilador mecanico|monitor(?:es)? multiparametr|ambulancia/;

/** Señales de que no es un único ítem. */
const SENAL_DE_VARIOS = /\bitems\b|\bpaquetes?\b|\blotes?\b|\bitem\s+(?:n\W*)?\d|relacion de items/;

/**
 * Lo que se deduce de la denominación y del relato, donde siga en blanco.
 * `apagado` dice qué bloques no están en el documento.
 */
export function loEvidente(
  plantilla: PlantillaRequerimiento,
  r: Pick<RespuestasRequerimiento, 'campos' | 'tablas' | 'opciones'>,
  ctx: { denominacion: string; relato: string; documento?: string; apagado?: (id: string) => boolean; /** El tipo elegido en el asistente. */ prestacion?: string | null },
): DatoEvidente[] {
  const f = formatoDe(plantilla);
  const out: DatoEvidente[] = [];
  const apagado = ctx.apagado ?? (() => false);
  const libre = (id: string) => f.campos.has(id) && vacio(r.campos[id]) && !apagado(id);
  const dicho = `${ctx.denominacion}\n${ctx.relato}`;
  const todo = sinTildes(`${dicho}\n${ctx.documento ?? ''}`).toLowerCase();
  const campo = (id: string, valor: string, texto: string, motivo: string) =>
    out.push({ destino: 'campos', campo: id, etiqueta: f.campos.get(id)!.etiqueta, valor, texto, motivo });

  // En obras y consultoría de obra, el nombre ya trae casi toda la ficha del
  // proyecto (v5 de César, 15/12/2026).
  const deObra = plantilla.objeto === 'obras' || plantilla.objeto === 'consultoria_obras';
  const elegido = r.opciones.tipo_consultoria;
  const cualquiera = encargoDe(plantilla, r.opciones, ctx.denominacion, ctx.relato);
  const encargo = esEncargo(cualquiera) ? cualquiera : null;
  const vial = esEncargoVial(cualquiera) ? cualquiera : null;
  const instalaciones = esEncargoDeInstalaciones(cualquiera) ? cualquiera : null;
  const proyecto = deObra ? partirDenominacion(ctx.denominacion).proyecto : null;
  if (deObra) {
    const poner = (id: string, valor: string | null, motivo: string) => {
      if (valor && libre(id)) campo(id, valor, valor, motivo);
    };
    const servicio = f.opciones.get('tipo_consultoria');
    if (encargo && servicio && !elegido) {
      out.push({ destino: 'opciones', campo: servicio.id, etiqueta: servicio.etiqueta, valor: encargo, texto: servicio.opciones.find((o) => o.valor === encargo)!.texto, motivo: 'Lo dice el nombre de la contratación o lo que contaste. De esto dependen el sistema de entrega, el pago y la responsabilidad.' });
    }
    poner('nombre_proyecto', proyecto, 'Está en el nombre de la contratación. Cotéjalo con el del Banco de Inversiones.');
    poner('cui', cuiEn(dicho), 'Es el código que escribiste.');
    poner('ubicacion', ubicacionEn(dicho), 'Es la ubicación que escribiste.');
    const clase = claseDeLaObra(proyecto ?? ctx.denominacion);
    if (clase) {
      poner('especialidad', clase.especialidad, clase.motivo);
      poner('subespecialidad', clase.subespecialidad, clase.motivo);
      poner('tipologia', clase.tipologia, clase.motivo);
      const cuadro = f.tablas.get('especialidades');
      if (cuadro && clase.subespecialidad && !apagado(cuadro.id) && conAlgo(r.tablas[cuadro.id]).length === 0) {
        out.push({ destino: 'tablas', campo: cuadro.id, etiqueta: cuadro.etiqueta, valor: '', filas: [['1', clase.especialidad, clase.subespecialidad]], texto: `${clase.especialidad} · ${clase.subespecialidad}`, motivo: `${clase.motivo} La experiencia del postor debe ser de la misma especialidad y subespecialidad (numeral 72.3 del Reglamento).` });
      }
    }
    if (encargo) {
      poner('objeto_experiencia', ENCARGOS[encargo].objetoDeLaExperiencia, 'Es la experiencia que corresponde a este servicio, con las palabras del formato.');
      const sis = f.opciones.get('sistema_entrega');
      const cual = esSupervision(encargo) ? 'no_aplica' : encargo === 'formulacion_diseno' ? 'formulacion_diseno' : 'solo_formulacion';
      const o = sis?.opciones.find((x) => x.valor === cual);
      if (sis && o && !r.opciones[sis.id] && !apagado(sis.id)) {
        out.push({ destino: 'opciones', campo: sis.id, etiqueta: sis.etiqueta, valor: cual, texto: o.texto, motivo: cual === 'no_aplica' ? 'A la supervisión no le corresponde un sistema de entrega: el formato manda consignar «No aplica».' : 'Es el sistema que corresponde a lo que se encarga (artículos 159 y 160 del Reglamento). Confírmalo con la estrategia de contratación.' });
      }
    }
  }

  // En el mantenimiento vial, qué comprende y los datos de la vía.
  const esVial = esFormatoVial(plantilla);
  const viaDicha = esVial ? viaEn(ctx.denominacion) : null;
  if (esVial) {
    const comprende = f.opciones.get('encargo_vial');
    if (vial && comprende && !r.opciones.encargo_vial) {
      out.push({ destino: 'opciones', campo: comprende.id, etiqueta: comprende.etiqueta, valor: vial, texto: comprende.opciones.find((o) => o.valor === vial)!.texto, motivo: 'Lo dice el nombre de la contratación o lo que contaste. De esto dependen las partidas, los plazos y el pago.' });
    }
    const cuadro = f.tablas.get('datos_tramo');
    const valores = [tipoDeMantenimiento(dicho), longitudEn(dicho), ubicacionEn(dicho)];
    if (cuadro && !apagado(cuadro.id) && valores.some(Boolean) && !conAlgo((r.tablas[cuadro.id] ?? []).map((x) => x.slice(1))).length) {
      out.push({ destino: 'tablas', campo: cuadro.id, etiqueta: cuadro.etiqueta, valor: '', filas: cuadro.filasIniciales!.map(([aspecto], i) => [aspecto, valores[i] ?? '']), texto: valores.filter(Boolean).join(' · '), motivo: 'Son los datos de la vía que escribiste. Cotéjalos con el inventario vial.' });
    }
    if (vial && vial !== 'plan' && libre('periodo_valorizacion')) {
      campo('periodo_valorizacion', 'mensual', 'mensual', 'El mantenimiento se valoriza al finalizar cada mes, salvo que las bases fijen otro periodo (numeral 149.1 del Reglamento).');
    }
    const sis = f.opciones.get('sistema_entrega');
    // Con el plan y la ejecución juntos la norma admite dos lecturas: se elige.
    const cual = vial === 'plan' ? 'diseno_operacion' : vial === 'ejecucion' ? 'no_aplica' : null;
    if (sis && cual && !r.opciones[sis.id] && !apagado(sis.id)) {
      out.push({ destino: 'opciones', campo: sis.id, etiqueta: sis.etiqueta, valor: cual, texto: sis.opciones.find((o) => o.valor === cual)!.texto, motivo: cual === 'no_aplica' ? 'Es lo que consigna el formato de mantenimiento vial. Cámbialo si tu estrategia de contratación determinó un sistema.' : 'El plan de gestión vial es el diseño de la operación y mantenimiento (literal d del artículo 129 del Reglamento).' });
    }
  }

  // En la gestión de instalaciones, lo mismo.
  if (esFormatoDeInstalaciones(plantilla)) {
    const elegir = (id: string, valor: string | null, motivo: string) => {
      const b = f.opciones.get(id);
      const o = valor && b?.opciones.find((x) => x.valor === valor);
      if (b && o && !r.opciones[id] && !apagado(id)) out.push({ destino: 'opciones', campo: id, etiqueta: b.etiqueta, valor: o.valor, texto: o.texto, motivo });
    };
    elegir('encargo_instalaciones', instalaciones, 'Lo dice el nombre de la contratación o lo que contaste. De esto dependen los plazos, los entregables y el pago.');
    if (instalaciones && instalaciones !== 'diseno_gestion') {
      elegir('alcance_gestion', alcanceDeLaGestion(ctx.denominacion) ?? alcanceDeLaGestion(ctx.relato), 'Es lo que dijiste que hará el contratista en la instalación.');
      if (libre('periodo_valorizacion')) campo('periodo_valorizacion', 'mensual', 'mensual', 'La operación y el mantenimiento se valorizan al finalizar cada mes, salvo que las bases fijen otro periodo (numeral 149.1 del Reglamento).');
    }
    if (instalaciones) {
      elegir('sistema_entrega', { diseno_gestion: 'diseno_operacion', gestion: 'gestion_instalaciones', diseno_y_gestion: 'gestion_con_diseno' }[instalaciones], 'Es el que corresponde a lo que se encarga (literales d y e del artículo 129 del Reglamento). Confírmalo con la estrategia de contratación.');
    }
    const cuadro = f.tablas.get('datos_instalacion');
    const donde = ubicacionEn(dicho);
    if (cuadro && donde && !apagado(cuadro.id) && !conAlgo((r.tablas[cuadro.id] ?? []).map((x) => x.slice(1))).length) {
      out.push({ destino: 'tablas', campo: cuadro.id, etiqueta: cuadro.etiqueta, valor: '', filas: cuadro.filasIniciales!.map(([a]) => [a, a === 'Ubicación' ? donde : '']), texto: donde, motivo: 'Es la ubicación que escribiste.' });
    }
  }

  // Qué se contrata y cuánto.
  const idItems = CUADROS_DE_ITEMS.find((id) => f.tablas.has(id) && !apagado(id));
  let filas = idItems ? conAlgo(r.tablas[idItems]) : [];
  // En el Vaso de Leche y en el catálogo, el cuadro pide las raciones o la
  // ficha-producto; en el mantenimiento vial, los tramos. La denominación no
  // los dice, salvo que nombre la vía.
  const seDeduce = !/vaso-de-leche|mantenimiento-vial|^cat-/.test(plantilla.id) || (!!viaDicha && !/\bitem|paquete|tramo (?:i|1|01)\b/i.test(ctx.denominacion));
  if (idItems && filas.length === 0 && seDeduce) {
    const tabla = f.tablas.get(idItems)!;
    let nuevas: string[][] | null = null;
    if (plantilla.objeto === 'bienes') {
      const nombre = soloLoQueSeCompra(ctx.denominacion);
      const sinNumero = nombre.replace(new RegExp(`^${NUMERO}\\s+`, 'i'), '');
      // «Laptops e impresoras», «útiles, tóner y papel»: son varios bienes.
      if (sinNumero && !/,|\s(?:y|e)\s/i.test(sinNumero)) {
        const c = cantidadDe(sinNumero, dicho);
        if (c) nuevas = filasDeItems(tabla, [{ nombre: sinNumero.charAt(0).toUpperCase() + sinNumero.slice(1), ...c }]);
      }
    } else if (plantilla.objeto !== 'obras') {
      const nombre = ctx.denominacion.replace(/\s+/g, ' ').trim().replace(/^contrataci[oó]n\s+(?:del|de\s+la|de\s+un|de\s+una|de)\s+/i, '').replace(/[.,;:]+$/, '');
      if (nombre.length >= 8 && !SENAL_DE_VARIOS.test(sinTildes(nombre).toLowerCase())) {
        nuevas = filasDeItems(tabla, [{ nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1), cantidad: '', unidad: '' }]);
      }
    }
    if (nuevas) {
      filas = nuevas;
      out.push({
        destino: 'tablas',
        campo: idItems,
        etiqueta: tabla.etiqueta,
        valor: '',
        filas: nuevas,
        texto: nuevas[0].slice(1).filter((x) => x.trim()).join(' · '),
        motivo: 'Lo tomé del nombre de la contratación y de lo que contaste. Si son varios, añade una fila por cada uno.',
      });
    }
  }

  // Una sola fila es un solo ítem. Con varias, por ítems o por paquete lo
  // decide la estrategia de contratación.
  const forma = f.opciones.get('forma_contratacion');
  const unico = forma?.opciones.find((o) => o.valor === 'item_unico');
  if (forma && unico && !r.opciones[forma.id] && !apagado(forma.id) && (filas.length === 1 || (!idItems && !!proyecto)) && !SENAL_DE_VARIOS.test(todo)) {
    out.push({ destino: 'opciones', campo: forma.id, etiqueta: forma.etiqueta, valor: unico.valor, texto: unico.texto, motivo: idItems ? 'El cuadro tiene un solo renglón.' : 'Es un solo proyecto.' });
  }

  // Sistema de entrega: «No aplica» salvo que algo apunte a uno.
  const sistema = f.opciones.get('sistema_entrega');
  const conMantenimiento = sistema?.opciones.find((o) => o.valor === 'llave_en_mano_mantenimiento');
  if (sistema && conMantenimiento && plantilla.familia !== 'menor_8_uit' && !r.opciones[sistema.id] && !apagado(sistema.id) && esEquipamientoMedico(ctx.denominacion)) {
    out.push({ destino: 'opciones', campo: sistema.id, etiqueta: sistema.etiqueta, valor: conMantenimiento.valor, texto: conMantenimiento.texto, motivo: `Es obligatorio para adquirir equipamiento médico (${NORMA_EQUIPAMIENTO_MEDICO}).` });
  }
  const noAplica = sistema?.opciones.find((o) => o.valor === 'no_aplica');
  if (sistema && noAplica && !r.opciones[sistema.id] && !apagado(sistema.id) && !esVial && !/consultoria_obras|obras/.test(plantilla.objeto) && !SENAL_DE_SISTEMA.test(todo) && !esEquipamientoMedico(ctx.denominacion)) {
    out.push({
      destino: 'opciones',
      campo: sistema.id,
      etiqueta: sistema.etiqueta,
      valor: noAplica.valor,
      texto: 'No aplica.',
      motivo:
        plantilla.objeto === 'bienes'
          ? 'No mencionas instalación, puesta en funcionamiento, mantenimiento incluido ni comodato.'
          : 'No mencionas que el contratista diseñe y opere, ni que gestione instalaciones.',
    });
  }

  // El plazo y el lugar que se contaron de corrido.
  const idPlazo = CAMPOS_DEL_PLAZO.find(libre);
  const plazo = idPlazo ? plazoDelRelato(ctx.relato, plantilla.objeto) : null;
  if (idPlazo && plazo) {
    campo(idPlazo, comoCampo(plazo, f.campos.get(idPlazo)!.tipo !== 'dias'), comoCampo(plazo, true), 'Es el plazo que contaste.');
    const idHito = CAMPOS_DEL_HITO.find(libre);
    // «Firma digital» no es desde cuándo se cuenta: tiene que decirlo.
    const desde = sinTildes(ctx.relato).match(/(?:desde|a partir|contad\w+)[^.;\n]{0,60}/i)?.[0] ?? '';
    const h = idHito ? hito(desde, f.campos.get(idHito)) : null;
    if (idHito && h) campo(idHito, h, h, 'Lo dijiste al contar el plazo.');
  }
  const idLugar = CAMPOS_DEL_LUGAR.find(libre);
  const lugar = idLugar && !esVial ? lugarDelRelato(ctx.relato, plantilla.objeto) : null;
  if (idLugar && viaDicha) {
    // La ubicación, solo si el nombre de la vía no la trae ya.
    const donde = /distrito|provincia|departamento/i.test(viaDicha) ? null : ubicacionEn(dicho);
    const completo = donde ? `${viaDicha}, ${donde}` : viaDicha;
    campo(idLugar, completo, completo, `Es la vía del nombre de la contratación.${donde || viaDicha !== completo || /distrito/i.test(viaDicha) ? '' : ' Añade el distrito, la provincia y el departamento.'}`);
  }
  if (idLugar && lugar) campo(idLugar, lugar, lugar, 'Es el lugar que contaste. Añade la dirección exacta y el horario.');

  // La conformidad la da el área usuaria.
  const organo = (r.campos.organo ?? '').trim();
  if (organo) {
    for (const id of ['area_conformidad', 'area_responsable_conformidad']) {
      if (libre(id)) campo(id, organo, organo, 'Es el área usuaria, que es quien da la conformidad. Cámbiala si en tu Entidad la firma otra.');
    }
  }

  // Cómo se paga, si se subcontrata y los vicios ocultos (César, 22/12/2026).
  const enPlazo = duracion(r.campos[CAMPOS_DEL_PLAZO.find((id) => f.campos.has(id)) ?? ''] ?? '') ?? plazo;
  const entregables = [...f.tablas.keys()].filter((id) => /^entregables/.test(id) && !apagado(id)).map((id) => conAlgo(r.tablas[id]).length);
  const colCantidad = idItems ? f.tablas.get(idItems)!.columnas.findIndex((c) => /cantidad/i.test(c)) : -1;
  const caso: CasoHabitual = {
    plantilla,
    texto: sinTildes(dicho).toLowerCase(),
    denominacion: sinTildes(ctx.denominacion).toLowerCase(),
    conCantidad: colCantidad >= 0 && filas.some((x) => /\d/.test(x[colCantidad] ?? '')),
    meses: enPlazo ? mesesDe(enPlazo) : null,
    entregables: Math.max(0, ...entregables),
    encargo,
    vial,
    mantenimiento: esVial ? tipoDeMantenimiento(dicho) : null,
    instalaciones,
    prestacion: ctx.prestacion ?? null,
  };
  const opcion = (id: string, o: OpcionHabitual | null) => {
    const b = f.opciones.get(id);
    const elegida = o && b?.opciones.find((x) => x.valor === o.valor);
    if (o && b && elegida && !r.opciones[id] && !apagado(id)) out.push({ destino: 'opciones', campo: id, etiqueta: b.etiqueta, valor: o.valor, texto: elegida.texto, motivo: o.motivo });
  };
  opcion('modalidad_pago', modalidadDePago(caso));
  opcion('subcontratacion', subcontratacion(caso));
  const deLista = (id: string, valor?: string) => f.campos.get(id)?.opciones?.find((o) => o.valor === valor)?.texto;
  const pago = libre('modalidad_pago_principal') ? formaDePago(caso) : null;
  const como = pago && deLista('modalidad_pago_principal', pago.principal);
  if (pago && como) {
    const cada = libre('modalidad_pago_detalle') ? pago.conOtroDetalle ?? (pago.detalle ? deLista('modalidad_pago_detalle', pago.detalle) : undefined) : undefined;
    campo('modalidad_pago_principal', como, `${como}${cada ?? ''}`, pago.motivo);
    if (cada) campo('modalidad_pago_detalle', cada, cada.replace(/^,\s*/, ''), pago.motivo);
  }
  if (vial && vial !== 'plan' && libre('otra_documentacion_pago')) {
    const v = 'Valorización del periodo, sustentada con el informe de ejecución, los metrados, el registro fotográfico y los controles de calidad.';
    campo('otra_documentacion_pago', v, v, 'Es el sustento de las valorizaciones que señala el formato de mantenimiento vial.');
  }
  if (instalaciones && instalaciones !== 'diseno_gestion' && libre('otra_documentacion_pago')) {
    const v = 'Valorización del periodo, sustentada con el informe de las actividades por activo o sistema y la medición de los niveles de servicio.';
    campo('otra_documentacion_pago', v, v, 'Las bases piden señalar qué sustenta cada valorización. Ajústalo a tus registros.');
  }
  const vicios = responsabilidadPorVicios(caso);
  for (const id of ['vicios_ocultos_plazo', 'plazo_responsabilidad']) if (vicios && libre(id)) campo(id, vicios.valor, vicios.valor, vicios.motivo);
  return out;
}
