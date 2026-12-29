/**
 * La oferta económica revisada por controles, con un hallazgo por cada
 * inconsistencia.
 *
 * POR QUÉ (César, documento 32, fase 7, 28/12/2026)
 *
 * El Anexo N° 6 salía con un solo párrafo. César pide que cada inconsistencia
 * diga dónde está, qué operación se hizo, cuánto representa, qué corresponde
 * y con qué sustento, «sin utilizar indistintamente» no admisión,
 * descalificación, error corregible o subsanable. Y agrega lo que no se
 * miraba: el IGV sobre su base, los porcentajes de gastos generales y
 * utilidad, las unidades, los precios en blanco (que no son cero), las
 * prestaciones accesorias sin su monto y la exoneración sin su declaración.
 *
 * CON LA RESPUESTA 16 DE CÉSAR (29/12/2026): cada hallazgo lleva su clase
 * —error aritmético, divergencia que resuelve la prevalencia, error material,
 * incongruencia sustancial o no verificable—, si se puede corregir sin tocar
 * los precios unitarios, los montos en números y en letras, y las filas cuya
 * multiplicación no da. La clase es la naturaleza de la inconsistencia; quién
 * decide lo dice el resultado de la ficha.
 *
 * Las cuentas van con fracciones exactas (`cuentas-exactas.ts`). El módulo
 * señala y explica; no cambia el monto de la oferta: eso solo lo hace la
 * rectificación del numeral 78.3 (`precio.ts`).
 *
 * Fuentes leídas en la biblioteca el 28/12/2026: Resoluciones N°
 * 4146-2026-TCP-S2, 4299-2026-TCP-S2, 5954-2025-TCP-S3, 3525-2025-TCP-S4 y
 * 130-2025-TCE-S1, el artículo 78 del Reglamento y el Anexo N° 6 de las bases
 * estándar. Es puro: lo usan la pantalla y el Word.
 */
import { absoluto, comparar, decimal, enSoles, entre, exacto, iguales, mas, menos, por, redondear, type Exacto } from './cuentas-exactas';
import type { AnexoDePrecio, ComponenteDeObra, JuicioDelPrecio, ModalidadDePago, VersionesDistintas } from './precio';

export type ControlEconomico = 'formato' | 'prestaciones' | 'unidades' | 'aritmetica' | 'tributo' | 'limites' | 'documentos' | 'juridica';
export type ResultadoDelHallazgo =
  | 'aritmetico_corregible'
  | 'prevalencia'
  | 'material_intrascendente'
  | 'subsanable'
  | 'incongruencia'
  | 'no_admitido'
  | 'no_verificable'
  | 'por_verificar'
  | 'conforme';

/** Una fila cuya multiplicación no da lo que dice. */
export interface FilaMalMultiplicada {
  partida: string;
  cantidad: string;
  precioUnitario: string;
  declarado: string;
  correcto: string;
  diferencia: string;
}

export interface HallazgoEconomico {
  /** «OE-001». */
  codigo: string;
  control: ControlEconomico;
  titulo: string;
  gravedad: 'alto' | 'medio' | 'bajo';
  /** Página, fila o partida del anexo. */
  ubicacion: string;
  exigencia?: string;
  ofertado: string;
  observacion: string;
  enNumeros?: string;
  enLetras?: string;
  filas?: FilaMalMultiplicada[];
  operacion?: string;
  correcto?: string;
  diferencia?: string;
  /** ¿Se corrige sin cambiar los precios unitarios? */
  corregible?: string;
  consecuencia?: string;
  sustento: string;
  resultado: ResultadoDelHallazgo;
  recomendacion: string;
}

export interface EstadoDelControl {
  control: ControlEconomico;
  estado: 'sin_observacion' | 'observado' | 'no_verificable' | 'no_aplica' | 'aparte';
  nota: string;
}

export interface OfertaEconomicaRevisada {
  hallazgos: HallazgoEconomico[];
  controles: EstadoDelControl[];
}

export const NOMBRE_DEL_CONTROL: Record<ControlEconomico, string> = {
  formato: 'Formato y contenido',
  prestaciones: 'Integridad de las prestaciones',
  unidades: 'Unidades y cantidades',
  aritmetica: 'Consistencia aritmética',
  tributo: 'IGV y exoneraciones',
  limites: 'Límites económicos',
  documentos: 'Montos en números y en letras',
  juridica: 'Qué corresponde hacer',
};
export const NOMBRE_DEL_RESULTADO: Record<ResultadoDelHallazgo, string> = {
  aritmetico_corregible: 'Error aritmético: lo corrigen los evaluadores',
  prevalencia: 'Divergencia resuelta: prevalecen las letras',
  material_intrascendente: 'Error material intrascendente',
  subsanable: 'Error material subsanable',
  incongruencia: 'Incongruencia sustancial, no subsanable',
  no_admitido: 'No admitido',
  no_verificable: 'No verificable: faltan datos',
  por_verificar: 'Requiere verificación',
  conforme: 'Conforme, con observación',
};

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const CIEN = exacto(100);
const UNO_Y_MEDIO_CENTIMO = exacto('0.015');
const x = (n: number) => exacto(n);
const directoMas = (c: ComponenteDeObra) => mas(x(c.costoDirecto!), x(c.gastosGenerales!), x(c.utilidad!));

/** «23.1724» → 4 decimales. */
const decimalesDe = (n: number) => (String(n).split('.')[1] ?? '').length;

// ───────────────────────── gastos generales y utilidad ─────────────────────────

/**
 * El importe de los gastos generales o de la utilidad frente al porcentaje
 * que declara la oferta. «No califiques automáticamente la diferencia como
 * error aritmético»: si el porcentaje es el redondeo del que resulta del
 * importe, la diferencia es de precisión y se dice.
 */
export function revisarPorcentaje(args: { concepto: 'gastos generales' | 'utilidad'; importe: number; porcentaje: number; bases: Array<{ nombre: string; monto: Exacto }> }): Pick<HallazgoEconomico, 'titulo' | 'gravedad' | 'ofertado' | 'observacion' | 'operacion' | 'correcto' | 'diferencia' | 'consecuencia' | 'sustento' | 'resultado' | 'recomendacion'> | null {
  const importe = x(args.importe);
  const pct = x(args.porcentaje);
  const calculado = (b: Exacto) => redondear(entre(por(b, pct), CIEN));
  // La utilidad puede ir sobre el costo directo o sobre este más los gastos
  // generales: si una de las dos bases da el importe, no hay nada que decir.
  if (args.bases.some((b) => comparar(absoluto(menos(calculado(b.monto), importe)), UNO_Y_MEDIO_CENTIMO) <= 0)) return null;
  const cerca = [...args.bases].sort((a, b) => comparar(absoluto(menos(calculado(a.monto), importe)), absoluto(menos(calculado(b.monto), importe))))[0];
  if (cerca.monto.n === BigInt(0)) return null;
  const debia = calculado(cerca.monto);
  const resta = absoluto(menos(debia, importe));
  const efectivo = entre(por(importe, CIEN), cerca.monto);
  const dec = decimalesDe(args.porcentaje);
  const esRedondeo = iguales(redondear(efectivo, dec), pct);
  const conIgv = redondear(por(resta, exacto('1.18')));
  return {
    titulo: `Diferencia en el cálculo de ${args.concepto === 'utilidad' ? 'la utilidad' : 'los gastos generales'}`,
    gravedad: esRedondeo ? 'bajo' : comparar(resta, exacto(1)) > 0 ? 'medio' : 'bajo',
    ofertado: `${enSoles(importe)} (${args.porcentaje} %)`,
    operacion: `${enSoles(cerca.monto)} (${cerca.nombre}) × ${args.porcentaje} % = ${enSoles(debia)}`,
    correcto: enSoles(debia),
    diferencia: enSoles(resta),
    observacion: esRedondeo
      ? `El importe no es el que da aplicar el porcentaje declarado, pero el porcentaje efectivo es ${decimal(redondear(efectivo, 6), 6)} %, que redondeado a ${dec === 1 ? 'un decimal' : `${dec} decimales`} es el que señala el postor: la diferencia se explica por la precisión con que se escribió.`
      : `El importe no es el que da aplicar el porcentaje declarado: el porcentaje efectivo es ${decimal(redondear(efectivo, 4), 4)} %.`,
    consecuencia: `Incidencia en el total con IGV: ${enSoles(conIgv)}. La diferencia no es por sí sola una causal de exclusión.`,
    sustento: 'Artículo 78 del Reglamento. Una diferencia de un céntimo al sumar los gastos generales no justificó excluir la oferta (Resolución N° 3525-2025-TCP-S4, con el régimen anterior).',
    resultado: 'por_verificar',
    recomendacion: `Revisar el desagregado de ${args.concepto === 'utilidad' ? 'la utilidad' : 'los gastos generales'} y la precisión que usó el postor antes de hablar de un error aritmético.`,
  };
}

// ───────────────────────── el IGV ─────────────────────────

const TASA = exacto('0.18');

/** El IGV del resumen: 18 % del subtotal, una sola vez. */
export function revisarIgv(c: ComponenteDeObra, sinIgv: boolean): Pick<HallazgoEconomico, 'titulo' | 'gravedad' | 'ofertado' | 'observacion' | 'operacion' | 'correcto' | 'diferencia' | 'sustento' | 'resultado' | 'recomendacion'> | null {
  if (c.costoDirecto === null || c.gastosGenerales === null || c.utilidad === null || c.igv === null || (sinIgv && c.igv === 0)) return null;
  const subtotal = directoMas(c);
  if (subtotal.n <= BigInt(0)) return null;
  const debia = redondear(por(subtotal, TASA));
  const igv = x(c.igv);
  const resta = absoluto(menos(debia, igv));
  // Cada sumando va redondeado al céntimo: hasta dos céntimos no dicen nada.
  if (comparar(resta, exacto('0.02')) <= 0) return null;
  const vacio = c.igv === 0;
  return {
    titulo: sinIgv ? 'Consigna IGV y declara no incluirlo' : vacio ? 'El IGV está en cero' : 'El IGV no es el 18 % de su base',
    gravedad: comparar(resta, exacto(1)) > 0 ? 'medio' : 'bajo',
    ofertado: enSoles(igv),
    operacion: `${enSoles(subtotal)} (costo directo + gastos generales + utilidad) × 18 % = ${enSoles(debia)}`,
    correcto: sinIgv ? 'Sin IGV, si le corresponde la exoneración' : enSoles(debia),
    diferencia: enSoles(resta),
    observacion: sinIgv
      ? 'El postor declara que su oferta no incluye el IGV y el resumen del presupuesto lo suma.'
      : vacio
        ? 'El resumen no suma IGV y el anexo no declara una exoneración.'
        : comparar(resta, exacto(1)) <= 0
          ? 'La diferencia es de menos de un sol: puede venir de los decimales con que el postor hizo la cuenta.'
          : `El importe equivale al ${decimal(redondear(entre(por(igv, CIEN), subtotal), 4), 4)} % del subtotal.`,
    sustento: 'La tasa general es de 18 % (IGV e Impuesto de Promoción Municipal). La corrección de un error aritmético sigue el numeral 78.3 del Reglamento, según la modalidad de pago.',
    resultado: 'por_verificar',
    recomendacion: 'Comprobar la base y la tasa que usó el postor, y si le corresponde otro tratamiento tributario. No se añade ni se quita IGV por él.',
  };
}

// ───────────────────────── blancos y ceros ─────────────────────────

const nombreDeLaFila = (i: { descripcion?: string }, k: number) => (i.descripcion ? `«${i.descripcion.slice(0, 80)}»` : `la fila ${k + 1}`);

/** Filas sin precio cuando las demás lo tienen. Una casilla vacía no es un precio de cero. */
function preciosQueFaltan(a: AnexoDePrecio): { blancos: string[]; ceros: string[] } {
  const conPrecio = a.items.filter((i) => (i.precioUnitario ?? 0) > 0 || (i.subtotal ?? 0) > 0);
  if (a.items.length < 2 || conPrecio.length < a.items.length / 2) return { blancos: [], ceros: [] };
  const usaUnitarios = conPrecio.filter((i) => (i.precioUnitario ?? 0) > 0).length > conPrecio.length / 2;
  const blancos: string[] = [];
  const ceros: string[] = [];
  a.items.forEach((i, k) => {
    const v = usaUnitarios ? i.precioUnitario : i.subtotal;
    if (v === 0) ceros.push(nombreDeLaFila(i, k));
    else if (v === null) blancos.push(nombreDeLaFila(i, k));
  });
  return { blancos, ceros };
}

/** Las filas en que cantidad por precio unitario no da lo escrito, más allá del redondeo del precio. */
export function filasMalMultiplicadas(a: AnexoDePrecio): FilaMalMultiplicada[] {
  return a.items.flatMap((i, k) => {
    if (i.cantidad === null || i.precioUnitario === null || i.subtotal === null) return [];
    const correcto = por(x(i.cantidad), x(i.precioUnitario));
    const resta = absoluto(menos(correcto, x(i.subtotal)));
    // El precio unitario puede estar escrito con dos decimales de los que tiene.
    if (comparar(resta, mas(por(x(i.cantidad), exacto('0.005')), exacto('0.011'))) <= 0) return [];
    return [{
      partida: i.descripcion?.slice(0, 120) || `Fila ${k + 1}`,
      cantidad: i.cantidad.toLocaleString('es-PE', { maximumFractionDigits: 6 }),
      precioUnitario: enSoles(x(i.precioUnitario), Math.max(2, decimalesDe(i.precioUnitario))),
      declarado: enSoles(x(i.subtotal)),
      correcto: enSoles(redondear(correcto)),
      diferencia: enSoles(redondear(resta)),
    }];
  });
}

// ───────────────────────── prestaciones accesorias ─────────────────────────

const DESCARTADAS = /no (?:se )?(?:corresponde|aplica|contempla|considera|incluye|existen?|hay|requiere)|sin prestacion|eliminar este|en caso|de ser el caso|consignar|cuando corresponda|garantia/;
/**
 * ¿El requerimiento trae de verdad prestaciones accesorias? Las bases estándar
 * las nombran siempre («En caso el requerimiento contenga…»): cuenta el
 * título o la frase que las describe, con contenido propio.
 */
export function hayAccesorias(textoBases: string): string | null {
  const t = plano(textoBases);
  for (const m of t.matchAll(/prestacion(?:es)? accesorias?(?: a la prestacion principal)?\s*[:.)-]?\s*/g)) {
    const antes = t.slice(Math.max(0, m.index! - 90), m.index!);
    const despues = t.slice(m.index! + m[0].length, m.index! + m[0].length + 160);
    if (DESCARTADAS.test(antes) || DESCARTADAS.test(despues.slice(0, 90))) continue;
    const que = despues.match(/^[^.;]{0,90}?\b(mantenimiento preventivo(?: y\/?o? correctivo)?|mantenimiento|soporte tecnico|capacitacion|entrenamiento)\b/);
    if (que) return que[1];
  }
  return null;
}

// ───────────────────────── la exoneración ─────────────────────────

const NO_INCLUYE = /\b(?:mi|nuestra|la) oferta (?:economica )?no incluye (?:el )?(?:igv|impuesto general a las ventas|\[?i\.g\.v)/;
const DECLARA_CONDICIONES = /condiciones para la aplicacion de la exoneracion/;

// ───────────────────────── unidades ─────────────────────────

const UNIDADES: Array<[string, RegExp]> = [
  ['metro cúbico', /^(?:m3|m³|metros? cubicos?|mt3)$/],
  ['metro cuadrado', /^(?:m2|m²|metros? cuadrados?|mt2)$/],
  // «ml» es metro lineal en una obra y mililitro en un jarabe: no se decide.
  ['ml', /^ml$/],
  ['metro', /^(?:m|mts?|metros?(?: lineal(?:es)?)?)$/],
  ['kilómetro', /^(?:km|kilometros?)$/],
  ['kilogramo', /^(?:kg|kgs|kilos?|kilogramos?)$/],
  ['gramo', /^(?:g|gr|grs|gramos?)$/],
  ['tonelada', /^(?:t|tn|ton|toneladas?)$/],
  ['litro', /^(?:l|lt|lts|litros?)$/],
  ['galón', /^(?:gl|gal|gln|galon(?:es)?)$/],
  ['mililitro', /^mililitros?$/],
  ['hora', /^(?:h|hr|hrs|horas?)$/],
  ['mes', /^(?:mes|meses)$/],
];
/** La unidad con su nombre; `null` si no es de las que se pueden comparar. */
export function unidadCanonica(u: string | undefined): string | null {
  const t = plano(u ?? '').replace(/[.()]/g, '').trim();
  return UNIDADES.find(([, rx]) => rx.test(t))?.[0] ?? null;
}

/** ¿Son dos unidades que se conocen y no son la misma? */
export function sonDistintas(a: string | undefined, b: string | undefined): boolean {
  const [u, v] = [unidadCanonica(a), unidadCanonica(b)];
  if (!u || !v || u === v) return false;
  return !([u, v].includes('ml') && [u, v].some((z) => z === 'metro' || z === 'mililitro'));
}

export interface UnidadDistinta {
  bien: string;
  pedida: string;
  ofertada: string;
}

// ───────────────────────── todo junto ─────────────────────────

/** Lo que ya decidió `precio.ts` sobre el anexo. */
export interface DecisionDelPrecio {
  resultado: 'cumple' | 'subsanable' | 'no_cumple' | 'revision_humana';
  montoRectificado?: number;
  hallazgo: string;
}

export function revisarOfertaEconomica(args: {
  anexos: Array<{ a: AnexoDePrecio; j: JuicioDelPrecio }>;
  decision: DecisionDelPrecio;
  modalidad: ModalidadDePago | null;
  textoOferta: string;
  textoBases: string;
  unidades?: UnidadDistinta[];
  /** Los bienes del requerimiento que el anexo no lista, ya redactado. */
  bienesQueFaltan?: { texto: string; comprobada: boolean } | null;
  /** ¿Se comparó la lista del anexo con la del requerimiento? Sin eso no se dice que esté completa. */
  bienesComparados?: boolean;
  /** Dos Anexos N° 6 que ofertan lo mismo a distinto precio. */
  versiones?: VersionesDistintas | null;
}): OfertaEconomicaRevisada {
  const { decision, modalidad } = args;
  const hallazgos: HallazgoEconomico[] = [];
  const pon = (h: Omit<HallazgoEconomico, 'codigo'>) => hallazgos.push({ codigo: `OE-${String(hallazgos.length + 1).padStart(3, '0')}`, ...h });
  // Un Anexo N° 6 repetido en la oferta técnica y en la económica se dice una vez.
  const vistos = new Set<string>();
  const anexos = args.anexos.filter(({ a }) => {
    const k = `${a.totalEnNumeros}|${plano(a.totalEnLetras)}|${a.items.length}`;
    return vistos.has(k) ? false : (vistos.add(k), true);
  });
  const hayPresupuesto = anexos.some(({ a }) => a.presupuesto?.length);
  const oferta = plano(args.textoOferta);

  if (args.bienesQueFaltan) {
    pon({
      control: 'prestaciones',
      titulo: 'Falta un bien del requerimiento',
      gravedad: 'alto',
      ubicacion: 'Anexo N° 6',
      ofertado: 'La lista del anexo no es la del requerimiento',
      observacion: args.bienesQueFaltan.texto,
      sustento: 'Artículo 78 del Reglamento: la subsanación no altera el contenido esencial de la oferta.',
      resultado: args.bienesQueFaltan.comprobada ? 'no_admitido' : 'por_verificar',
      recomendacion: args.bienesQueFaltan.comprobada ? 'No admitir la oferta: omitir un bien no se subsana.' : 'Comparar la lista del anexo con la del requerimiento.',
    });
  }

  const reglaDeLetras = /prevalece/.test(plano(args.textoBases));
  if (args.versiones) {
    const v = args.versiones;
    const [p, q] = v.paginas;
    pon({
      control: 'documentos',
      titulo: 'Dos Anexos N° 6 con precios distintos',
      gravedad: 'alto',
      ubicacion: p && q && p !== q ? `Anexo N° 6, páginas ${p} y ${q}` : 'Anexo N° 6',
      ofertado: v.filas.slice(0, 4).map((f) => `${f.descripcion.slice(0, 80)}: ${enSoles(x(f.montos[0]))} y ${enSoles(x(f.montos[1]))}`).join('; '),
      observacion: `Para lo mismo hay dos ${v.filas.some((f) => f.unitario) ? 'precios unitarios' : 'precios'}. No se elige uno porque coincida con el total ni se pide al postor que diga cuál quiso ofertar.`,
      corregible: 'No: habría que escoger o cambiar un precio ofertado.',
      sustento: 'Resolución N° 9810-2026-TCP-S2; Reglamento, numeral 78.3.',
      resultado: 'incongruencia',
      recomendacion: decision.resultado === 'no_cumple' ? 'No admitir la oferta: no se sabe cuál es el precio.' : 'El comité comprueba en los dos anexos que sean del mismo ítem y que los precios se leyeron bien. Si es así, la oferta no se admite.',
    });
  }

  for (const { a, j } of anexos) {
    const donde = a.pagina ? `Anexo N° 6, página ${a.pagina}` : 'Anexo N° 6';
    const soloLetras = j.estado === 'incongruente' && !a.presupuesto && a.totalEnNumeros !== null && j.suma !== null && Math.abs(a.totalEnNumeros - j.suma) <= 0.05;

    // Tal como están en el anexo: César pide ver los dos en cada inconsistencia.
    const montos = {
      ...(a.totalEnNumeros !== null ? { enNumeros: enSoles(x(a.totalEnNumeros)) } : {}),
      ...(a.totalEnLetras ? { enLetras: `«${a.totalEnLetras.slice(0, 200)}»${j.letras !== null ? ` (${enSoles(x(j.letras))})` : ''}` } : {}),
    };
    const aUnitarios = modalidad === 'precios_unitarios';
    if (j.estado === 'error_material' || j.estado === 'letras_defectuosas') {
      const claro = j.estado === 'error_material';
      pon({
        control: 'documentos',
        titulo: 'El monto en letras no es un número',
        gravedad: claro ? 'bajo' : 'alto',
        ubicacion: donde,
        ofertado: a.totalEnNumeros !== null ? enSoles(x(a.totalEnNumeros)) : 'No se leyó con certeza',
        ...montos,
        observacion: j.detalle,
        ...(claro ? { correcto: enSoles(x(a.totalEnNumeros!)) } : {}),
        corregible: claro ? 'No hace falta corregir nada: los precios unitarios y el total no cambian.' : 'Depende de si el resto de la oferta permite saber el precio sin duda.',
        sustento: claro ? 'Resolución N° 6589-2026-TCP-S3.' : 'Resoluciones N° 6589-2026-TCP-S3 y N° 1763-2025-TCE-S6, con criterios distintos.',
        resultado: claro ? 'material_intrascendente' : 'por_verificar',
        recomendacion: claro ? `Evaluar la oferta con ${enSoles(x(a.totalEnNumeros!))} y dejar constancia en el acta. No se pide al postor que lo corrija.` : 'Comprobar cómo está escrito en el anexo, elegir el criterio que corresponde a estos hechos y motivarlo en el acta.',
      });
    } else if (j.estado === 'incongruente' || j.estado === 'partidas_por_revisar') {
      const total = j.letras ?? a.totalEnNumeros;
      const corregido = typeof decision.montoRectificado === 'number' ? decision.montoRectificado : null;
      const malas = j.suma !== null ? filasMalMultiplicadas(a) : [];
      const sinTocarPrecios = soloLetras && aUnitarios;
      pon({
        ...montos,
        ...(malas.length ? { filas: malas } : {}),
        corregible:
          corregido !== null
            ? 'Sí: se rehace la operación con las cantidades y los precios unitarios ofertados.'
            : j.faltaMil
              ? 'No se toca ningún precio: se discute cómo se escribió el monto.'
              : sinTocarPrecios
                ? 'No: hacer valer las letras cambiaría los precios unitarios.'
                : modalidad === 'suma_alzada'
                  ? 'No: a suma alzada el precio global no se reemplaza por la suma de su desglose.'
                  : 'Lo determina el comité con el anexo a la vista.',
        control: soloLetras ? 'documentos' : 'aritmetica',
        titulo: j.faltaMil ? 'En las letras parece faltar la palabra «mil»' : soloLetras ? 'El monto en letras no es el de los números' : a.presupuesto ? 'El presupuesto no da el monto ofertado' : 'El total no es la suma de lo ofertado',
        gravedad: 'alto',
        ubicacion: donde,
        ofertado: total !== null ? enSoles(x(total)) : 'No se leyó con certeza',
        observacion: j.detalle.replace(/ Hacer prevalecer las letras[\s\S]*$/, ''),
        ...(j.suma !== null ? { correcto: enSoles(x(j.suma)), ...(total !== null ? { diferencia: enSoles(absoluto(menos(x(j.suma), x(total)))) } : {}) } : {}),
        sustento:
          corregido !== null
            ? 'Reglamento, numeral 78.3; Resoluciones N° 4299-2026-TCP-S2 y N° 601-2025-TCE-S5 (régimen anterior).'
            : j.faltaMil
              ? 'Resoluciones N° 6589-2026-TCP-S3 (error material) y N° 4623-2026-TCP-S6 (valen las letras), con criterios distintos.'
            : sinTocarPrecios
              ? 'Reglamento, numeral 78.3; Resoluciones N° 9409-2026-TCP-S1, N° 9810-2026-TCP-S2 y N° 4146-2026-TCP-S2. En sentido distinto, N° 4623-2026-TCP-S6: valen las letras.'
            : soloLetras
              ? 'Resolución N° 4146-2026-TCP-S2: la discrepancia entre números y letras no es el error aritmético del numeral 78.3; la regulan las bases.'
              : modalidad === 'suma_alzada'
                ? 'Resolución N° 5954-2025-TCP-S3: a suma alzada no se corrigen errores aritméticos con el numeral 78.3.'
                : 'Reglamento, numeral 78.3: la corrección procede a precios unitarios, en el esquema mixto, en el pago por consumo y en tarifas, sin variar los precios unitarios.',
        resultado: corregido !== null ? 'aritmetico_corregible' : j.faltaMil ? 'por_verificar' : decision.resultado === 'no_cumple' || sinTocarPrecios ? 'incongruencia' : 'por_verificar',
        recomendacion:
          corregido !== null
            ? `Rectificar de oficio el total a ${enSoles(x(corregido))} y dejarlo en el acta, sin tocar los precios unitarios.`
            : decision.resultado === 'no_cumple'
              ? 'No admitir la oferta: no se sabe cuál es el precio, y elegir uno cambiaría su contenido esencial.'
              : sinTocarPrecios && !j.faltaMil
                ? 'Cotejar el monto en letras con el anexo. Si dice lo que se leyó, la oferta no se admite; si el comité sigue el otro criterio, lo motiva en el acta.'
              : 'Cotejar los montos con el anexo y motivar en el acta si se corrige o no.',
      });
    } else if (j.estado === 'prevalecen_letras' && a.totalEnNumeros !== null && j.letras !== null) {
      // «Si el resultado es compatible con los precios unitarios»: hay que tenerlos.
      const porComprobar = aUnitarios && j.suma === null && !a.presupuesto;
      pon({
        control: 'documentos',
        titulo: 'El total en números no es el de las letras',
        gravedad: porComprobar ? 'medio' : 'bajo',
        ubicacion: donde,
        ...montos,
        exigencia: `«En caso de divergencia entre el precio de la oferta en dígitos y en letras, prevalece este último» (Anexo N° 6 de las bases estándar${reglaDeLetras ? '' : '; no se encontró en el texto leído de estas Bases'}).`,
        ofertado: `${enSoles(x(a.totalEnNumeros))} en números y ${enSoles(x(j.letras))} en letras`,
        observacion: porComprobar
          ? 'La modalidad es a precios unitarios y no se pudieron leer todos: no se sabe si el monto en letras sale de ellos, y sin eso no se aplica la regla de prevalencia.'
          : 'La regla de las bases permite saber cuál es el precio sin cambiar los precios unitarios.',
        corregible: porComprobar ? 'No se puede saber sin los precios unitarios.' : 'No se corrige nada: la regla dice cuál de los dos montos vale.',
        correcto: enSoles(x(j.letras)),
        diferencia: enSoles(absoluto(menos(x(j.letras), x(a.totalEnNumeros)))),
        sustento: 'Anexo N° 6 de las bases estándar; Resolución N° 272-2025-TCE-S5, del régimen anterior.',
        resultado: porComprobar ? 'no_verificable' : 'prevalencia',
        recomendacion: porComprobar ? 'Mirar los precios unitarios en el anexo y multiplicarlos por las cantidades antes de decidir.' : `Evaluar la oferta con ${enSoles(x(j.letras))} y dejarlo en el acta.`,
      });
    }

    // Con otra fila sin precio no hay suma que comparar, y una multiplicación
    // mal hecha pasaba callada.
    const sueltas = j.suma === null && !a.presupuesto ? filasMalMultiplicadas(a) : [];
    if (sueltas.length) {
      pon({
        control: 'aritmetica',
        titulo: sueltas.length === 1 ? 'Una fila no da cantidad por precio unitario' : `${sueltas.length} filas no dan cantidad por precio unitario`,
        gravedad: 'medio',
        ubicacion: donde,
        ofertado: a.totalEnNumeros !== null ? enSoles(x(a.totalEnNumeros)) : 'No se leyó con certeza',
        ...montos,
        observacion: 'La multiplicación no da el monto de la fila, y no se pudo rehacer el total porque faltan precios o cantidades de otras.',
        filas: sueltas,
        corregible: aUnitarios ? 'Sí, la de esta fila: los precios unitarios no cambian. El total, cuando se conozcan todos.' : 'Lo determina el comité según la modalidad de pago.',
        sustento: 'Reglamento, numeral 78.3; Resolución N° 601-2025-TCE-S5, del régimen anterior.',
        resultado: 'por_verificar',
        recomendacion: 'Leer en el anexo lo que falta, rehacer la cuenta con los precios unitarios ofertados y dejarla en el acta.',
      });
    }

    for (const c of a.presupuesto ?? []) {
      const de = `${donde}${(a.presupuesto?.length ?? 0) > 1 && c.nombre ? `, ${c.nombre}` : ', resumen del presupuesto'}`;
      const igv = revisarIgv(c, !!a.sinIgv);
      if (igv) pon({ control: 'tributo', ubicacion: de, ...igv });
      if (c.costoDirecto) {
        const directo = { nombre: 'costo directo', monto: x(c.costoDirecto) };
        if (c.gastosGenerales && c.gastosGeneralesPct) {
          const h = revisarPorcentaje({ concepto: 'gastos generales', importe: c.gastosGenerales, porcentaje: c.gastosGeneralesPct, bases: [directo] });
          if (h) pon({ control: 'aritmetica', ubicacion: de, ...h });
        }
        if (c.utilidad && c.utilidadPct) {
          const h = revisarPorcentaje({
            concepto: 'utilidad',
            importe: c.utilidad,
            porcentaje: c.utilidadPct,
            bases: [directo, ...(c.gastosGenerales ? [{ nombre: 'costo directo más gastos generales', monto: mas(directo.monto, x(c.gastosGenerales)) }] : [])],
          });
          if (h) pon({ control: 'aritmetica', ubicacion: de, ...h });
        }
      }
    }

    const { blancos, ceros } = preciosQueFaltan(a);
    if (blancos.length) {
      pon({
        control: 'aritmetica',
        titulo: blancos.length === 1 ? 'Una fila sin precio' : `${blancos.length} filas sin precio`,
        gravedad: 'medio',
        ubicacion: donde,
        ofertado: 'Casilla sin precio',
        observacion: `No se leyó el precio de ${blancos.slice(0, 6).join('; ')}${blancos.length > 6 ? `; y ${blancos.length - 6} más` : ''}. Una casilla en blanco no es un precio de cero.`,
        sustento: 'Artículo 78 del Reglamento: subsanar o corregir no puede alterar el contenido esencial de la oferta, y el precio lo es.',
        resultado: 'por_verificar',
        recomendacion: 'Mirar la hoja: si la casilla está vacía, no se completa el precio que el postor no puso.',
      });
    }
    if (ceros.length) {
      pon({
        control: 'aritmetica',
        titulo: ceros.length === 1 ? 'Una fila con precio cero' : `${ceros.length} filas con precio cero`,
        gravedad: 'medio',
        ubicacion: donde,
        ofertado: 'S/ 0.00',
        observacion: `El anexo pone cero en ${ceros.slice(0, 6).join('; ')}${ceros.length > 6 ? `; y ${ceros.length - 6} más` : ''}.`,
        sustento: 'Anexo N° 6 de las bases estándar: el precio incluye todos los conceptos que incidan en el costo de lo contratado.',
        resultado: 'por_verificar',
        recomendacion: 'Comprobar si las Bases admiten ofertar ese concepto sin costo o si está incluido en otro.',
      });
    }
  }

  for (const u of args.unidades ?? []) {
    pon({
      control: 'unidades',
      titulo: 'La unidad de medida no es la del requerimiento',
      gravedad: 'medio',
      ubicacion: `Anexo N° 6, «${u.bien.slice(0, 80)}»`,
      exigencia: u.pedida,
      ofertado: u.ofertada,
      observacion: `El requerimiento pide «${u.bien.slice(0, 80)}» en ${u.pedida} y el anexo lo ofrece en ${u.ofertada}.`,
      sustento: 'Resolución N° 130-2025-TCE-S1: el símbolo equivocado de una unidad es un error material si la descripción, la cantidad y los precios permiten identificar la partida.',
      resultado: 'por_verificar',
      recomendacion: 'Ver si la cantidad y el precio permiten saber qué se oferta. Si es así, es un error material; si cambia lo ofrecido, no. Comprobar también que la unidad no esté mal en las Bases.',
    });
  }

  const accesoria = hayAccesorias(args.textoBases);
  const hojas = args.textoOferta.split(/(?==== P[áa]gina \d+ ===)/);
  const delAnexo = anexos.flatMap(({ a }) => (a.pagina ? hojas.filter((h) => h.startsWith(`=== Página ${a.pagina} ===`)) : []));
  const nombraAccesoria = (t: string) => /accesori/.test(t) || (accesoria ? t.includes(accesoria) : false);
  const separa = anexos.some(({ a }) => a.items.some((i) => nombraAccesoria(plano(i.descripcion ?? '')))) || delAnexo.some((h) => nombraAccesoria(plano(h)));
  if (accesoria && anexos.length && delAnexo.length && !separa) {
    pon({
      control: 'prestaciones',
      titulo: 'No separa el monto de la prestación accesoria',
      gravedad: 'medio',
      ubicacion: anexos[0].a.pagina ? `Anexo N° 6, página ${anexos[0].a.pagina}` : 'Anexo N° 6',
      exigencia: '«En caso el requerimiento contenga prestaciones accesorias, la oferta económica individualiza los montos correspondientes a las prestaciones principales y las prestaciones accesorias» (bases estándar).',
      ofertado: 'Un solo monto',
      observacion: `El requerimiento trae una prestación accesoria (${accesoria}) y el anexo no muestra cuánto cuesta aparte de la principal.`,
      sustento: 'Bases estándar, contenido de la oferta económica.',
      resultado: 'por_verificar',
      recomendacion: 'Ver si el Anexo N° 6 de las Bases traía esa fila: si no la traía, la omisión no es del postor. El monto separado hace falta para la garantía de las prestaciones accesorias.',
    });
  }

  const m = NO_INCLUYE.exec(oferta);
  const noIncluye = anexos.some(({ a }) => a.sinIgv) || (!!m && !/^[^.]{0,20}\[consignar/.test(oferta.slice(m.index + m[0].length)));
  if (noIncluye && !DECLARA_CONDICIONES.test(oferta)) {
    pon({
      control: 'tributo',
      titulo: 'Oferta sin IGV y sin la declaración de la exoneración',
      gravedad: 'medio',
      ubicacion: 'Anexo N° 6',
      exigencia: 'Quien goza de la exoneración del IGV de la Ley N° 27037 presenta además la declaración jurada de cumplimiento de condiciones para la aplicación de la exoneración (bases estándar).',
      ofertado: 'Declara que su oferta no incluye el IGV',
      observacion: 'No se encontró en la oferta la declaración jurada que acompaña a la exoneración.',
      sustento: 'Bases estándar, contenido de la oferta económica. En consorcio, todos los integrantes deben reunir las condiciones.',
      resultado: 'por_verificar',
      recomendacion: 'Buscar la declaración en la oferta y comprobar el beneficio que invoca. Estar domiciliado en la Amazonía no basta por sí solo.',
    });
  }

  const observado = (c: ControlEconomico) => hallazgos.filter((h) => h.control === c);
  const leido = anexos.length > 0;
  const estado = (control: ControlEconomico, nota: string, sinDatos = false): EstadoDelControl => {
    const suyos = observado(control);
    return suyos.length ? { control, estado: 'observado', nota: suyos.map((h) => h.codigo).join(', ') } : sinDatos ? { control, estado: 'no_verificable', nota } : { control, estado: 'sin_observacion', nota };
  };
  const cuadran = anexos.some(({ j }) => ['conforme', 'prevalecen_letras', 'error_material'].includes(j.estado));
  const comparadas = anexos.some(({ a }) => a.items.some((i) => unidadCanonica(i.unidad)));
  const controles: EstadoDelControl[] = !leido
    ? []
    : [
        estado('formato', `Se leyó el Anexo N° 6${anexos[0].a.pagina ? ` (página ${anexos[0].a.pagina})` : ''}. La firma se revisa con los demás anexos.`),
        estado(
          'prestaciones',
          [args.bienesComparados ? 'El anexo lista los bienes del requerimiento.' : '', accesoria && separa ? 'Separa la prestación accesoria.' : ''].filter(Boolean).join(' ') || 'No se pudo comparar el anexo con una lista de prestaciones del requerimiento.',
          !args.bienesComparados && !(accesoria && separa),
        ),
        hayPresupuesto ? { control: 'unidades', estado: 'no_verificable', nota: 'Las partidas se comparan con el presupuesto del expediente técnico, que no está en el texto de las Bases.' } : estado('unidades', comparadas ? 'Las unidades que se pudieron comparar coinciden.' : 'El anexo no trae unidades que se puedan comparar.', !comparadas),
        estado('aritmetica', cuadran ? 'Las cuentas del anexo dan el total.' : 'No se leyeron todos los montos para rehacer la cuenta.', !cuadran),
        hayPresupuesto || noIncluye ? estado('tributo', noIncluye ? 'Trae la declaración de la exoneración.' : 'El IGV es el 18 % de su base.') : { control: 'tributo', estado: 'no_aplica', nota: 'El anexo da un precio que ya incluye el impuesto.' },
        { control: 'limites', estado: 'aparte', nota: 'Se comprueban con la cuantía, en la evaluación económica.' },
        estado('documentos', 'El monto en números y en letras coincide.', !anexos.some(({ j }) => j.letras !== null)),
      ];
  return { hallazgos, controles };
}

/** ¿Algún hallazgo pide que lo mire el comité? Los de gravedad baja solo se informan. */
export const pideVerificar = (r: OfertaEconomicaRevisada) => r.hallazgos.some((h) => (h.resultado === 'por_verificar' || h.resultado === 'no_verificable') && h.gravedad !== 'bajo');

/** Para el texto de la ficha: los hallazgos que el párrafo del precio no dice ya. */
export function hallazgosEnTexto(r: OfertaEconomicaRevisada): string {
  return r.hallazgos
    .filter((h) => (h.resultado === 'por_verificar' || h.resultado === 'no_verificable') && !/^(?:En las letras parece|El monto en letras no|El total no es|El presupuesto no da|El monto en letras|Falta un bien)/.test(h.titulo))
    .map((h) => `${h.codigo}, ${h.titulo.charAt(0).toLowerCase()}${h.titulo.slice(1)}: ${h.observacion}${h.diferencia ? ` Diferencia: ${h.diferencia}.` : ''}`)
    .join(' ');
}
