/**
 * Consistencia matemática, aritmética y económica del requerimiento y de
 * las bases: lo que se puede recalcular, se recalcula.
 *
 * POR QUÉ (César, documento 32, fase 4, 28/12/2026)
 *
 * «No te limites a reproducir los importes consignados por la entidad:
 * realiza independientemente las operaciones», con «herramientas de cálculo
 * determinístico». Va por código, con fracciones exactas
 * (`cuentas-exactas.ts`):
 *   · los límites de la oferta económica: el inferior sube al céntimo si le
 *     sobran decimales y el superior se corta, sin redondeo matemático;
 *   · la estructura de costos: gastos generales, utilidad, subtotal, IGV y
 *     total, y si el total es la cuantía;
 *   · los cuadros de precios: cantidad × precio unitario = parcial, y la suma;
 *   · los montos en números y en letras;
 *   · los coeficientes de la fórmula polinómica, que suman 1.
 * Lo que está escrito en frases («dos visitas al mes durante 36 meses») lo
 * encuentra el modelo y lo calcula el código (`requerimiento/operaciones.ts`).
 *
 * UN PORCENTAJE CORTADO NO ES UN ERROR
 *
 * César: «distingue entre una inconsistencia real y una diferencia
 * explicable por la precisión decimal». Si el porcentaje efectivo,
 * redondeado a los decimales que declara el documento, da el declarado, sale
 * como consulta y nunca propone cambiar el importe.
 *
 * LO QUE DICEN LOS PRONUNCIAMIENTOS, LEÍDOS EN LA BIBLIOTECA EL 28/12/2026
 *
 *   · 319-2026: el comité defendió el redondeo matemático y el límite se
 *     corrigió por un céntimo. 724-2026 y 708-2026, lo mismo.
 *   · 256-2024: «el redondeo se realiza al valor final calculado y no a
 *     valores numéricos intermedios». Por eso el límite sin IGV sale de la
 *     cuantía y no del límite con IGV ya redondeado.
 *   · 403-2025: se corrigió un céntimo en la suma del subtotal y el IGV sin
 *     modificar la cuantía. Tampoco aquí se propone modificarla.
 *
 * CON LAS RESPUESTAS DE CÉSAR DEL 29/12/2026
 *
 *   · Un céntimo en la estructura de costos no es de gravedad media:
 *     «jurisprudencialmente conduce al rechazo de la oferta». La Resolución
 *     N° 10091-2026-TCP-S5 lo hizo por un costo que el postor mostró como
 *     cero; la N° 8446-2026-TCP-S1 dice lo contrario si el error no cambia el
 *     monto ofertado. Se citan las dos, sin priorizar ninguna: decide el
 *     comité (César, 30/12/2026).
 *   · La consultoría de obra también lleva el cuadro de límites: el OECE lo
 *     mandó incluir en los pronunciamientos 171, 279 y 684-2026 y 528-2025.
 *
 * Cuando una fila no se puede leer con seguridad, no se dice nada: los
 * cuadros llegan de un PDF con las celdas sueltas.
 */
import type { PrecedenteFijo } from './precedentes-fijos';
import type { FichaDelPunto, PuntoHallado } from './personal-y-garantia';
import { numeroEnLetras } from '@/lib/evaluacion/precio';
import {
  absoluto,
  comparar,
  conComas,
  cortarAlCentimo,
  decimal,
  enSoles,
  entre,
  exacto,
  iguales,
  leerImporte,
  mas,
  menos,
  por,
  redondear,
  subirAlCentimo,
  type Exacto,
} from '@/lib/evaluacion/cuentas-exactas';
import { plegarConLongitud } from './similares-obras';
import { literal } from './renglon';

export type ReglaDeCuentas =
  | 'limites'
  | 'limites_omitidos'
  | 'limites_base'
  | 'costos'
  | 'costos_precision'
  | 'costos_cuantia'
  | 'precios'
  | 'precios_precision'
  | 'letras'
  | 'polinomica';

/** El rango de la oferta limitada, en la fracción de la cuantía. */
export interface RangoDeLaOferta {
  inferior: string;
  superior?: string;
}

export interface OpcionesDeCuentas {
  /** El de las bases estándar del procedimiento, si la oferta es limitada. */
  rango?: RangoDeLaOferta;
  /** Las bases eligieron la oferta limitada y el formato exige el cuadro. */
  exigeLimites?: boolean;
  /** Se leyeron todas las páginas. */
  completo?: boolean;
}

/** Lo que se halló, ya escrito: cada cuenta trae su desarrollo. */
export interface NotaDeCuentas {
  /** Una línea por error, con la operación, el resultado y lo consignado. */
  cuentas: string[];
  /** Qué valor corresponde en cada una. */
  corregir: string[];
  /** Para el título, cuando hay una sola. */
  breve?: string;
  /** Solo cambian los céntimos. */
  centimos?: boolean;
}

const HASTA_UN_CENTIMO = exacto('0.01');
const CIEN = exacto(100);
const IGV_GENERAL = exacto('1.18');
const cerca = (a: Exacto, b: Exacto) => comparar(absoluto(menos(a, b)), HASTA_UN_CENTIMO) <= 0;
const menor = (a: Exacto, b: Exacto) => comparar(a, b) < 0;
const pct = (fraccion: string | Exacto, dec = 6) => `${decimal(por(typeof fraccion === 'string' ? exacto(fraccion) : fraccion, CIEN), dec)} %`;

/** Un importe con dos decimales. «con 00/100» y los porcentajes no lo son. */
const IMPORTE = /(?:s\/\s*\.?\s*)?(?<![\d.,/'’´])(\d{1,3}(?:[,'’´]\d{3})+\.\d{2}|\d+\.\d{2}|\d{1,3}(?:[. ]\d{3})+,\d{2})(?![\d/]|[.,]\d|\s*%)/g;

export interface Leido {
  valor: Exacto;
  inicio: number;
  fin: number;
}
export function importes(plano: string, a: number, b: number): Leido[] {
  return [...plano.slice(a, b).matchAll(IMPORTE)].flatMap((m) => {
    const valor = leerImporte(m[1]);
    return valor ? [{ valor, inicio: a + (m.index ?? 0), fin: a + (m.index ?? 0) + m[0].length }] : [];
  });
}

const punto = (regla: ReglaDeCuentas, texto: string, inicio: number, fin: number, cuentas: NotaDeCuentas): PuntoHallado => ({
  regla,
  inicio,
  fin,
  frase: literal(texto, inicio, Math.min(fin, inicio + 700)),
  repetido: [],
  cuentas,
});

// ───────────── La cuantía ─────────────

/** «La cuantía de la contratación asciende a (la suma de) S/ …». Null si hay varias distintas: hay ítems. */
export function cuantiaDeclarada(plano: string): Leido | null {
  const todas = [...plano.matchAll(/cuantia\s+de\s+(?:la\s+)?contratacion\b[^.;\d]{0,160}?asciende\s+a\b[^\d]{0,60}/g)].flatMap((m) => {
    const desde = (m.index ?? 0) + m[0].length;
    const [x] = importes(plano, desde - 4, desde + 30);
    return x ? [x] : [];
  });
  return todas.length && todas.every((x) => iguales(x.valor, todas[0].valor)) ? todas[0] : null;
}

// ───────────── Los límites de la oferta ─────────────

/** Dónde deja de ser el cuadro de los límites. */
const FIN_DEL_CUADRO = /para\s+la\s+determinacion|expediente\s+de\s+contratacion|fuente\s+de\s+financiamiento|importante\s+para|advertencia/;
const TRAMO_DE_LIMITES = 900;

interface Celda {
  cual: 'inferior' | 'superior';
  sinIgv: boolean;
  dicho: Leido;
}

/** Por qué el límite no es el que corresponde. */
function causaDelLimite(c: Celda, exactoSinRedondear: Exacto, correcto: Exacto, conIgv?: Exacto): string {
  const d = c.dicho.valor;
  if (comparar(absoluto(menos(d, exactoSinRedondear)), exacto(1)) > 0) return 'el importe no corresponde a ese porcentaje de la cuantía';
  if (c.sinIgv && conIgv && c.cual === 'inferior' && iguales(d, subirAlCentimo(entre(subirAlCentimo(conIgv), IGV_GENERAL)))) return 'se calculó sobre el límite con IGV ya redondeado, y solo se redondea el resultado final';
  if (c.cual === 'inferior') {
    if (iguales(d, redondear(exactoSinRedondear)) && !iguales(correcto, redondear(exactoSinRedondear))) return 'se usó el redondeo matemático, que las bases estándar no admiten para los límites';
    if (iguales(d, cortarAlCentimo(exactoSinRedondear))) return 'se cortaron los decimales, y en el límite inferior se sube al céntimo siguiente';
    if (iguales(d, menos(correcto, exacto('-0.01')))) return 'se aumentó un céntimo que no correspondía';
  } else if (iguales(d, subirAlCentimo(exactoSinRedondear))) return 'se subió al céntimo siguiente, y en el límite superior los decimales que sobran se eliminan';
  return 'el importe no es el que resulta de la operación';
}

/**
 * Los cuadros de límites. El formato los trae de cuatro formas: con uno o
 * dos límites, y con o sin las columnas «Sin IGV» de la Ley N° 27037; la
 * primera columna es siempre la cuantía.
 */
export function limitesDelDocumento(texto: string, plano: string, o: OpcionesDeCuentas): { puntos: PuntoHallado[]; hay: boolean } {
  const malas: string[] = [];
  const corregir: string[] = [];
  const zonas: Array<[number, number]> = [];
  const bases: string[] = [];
  let zonaDeBases: [number, number] | null = null;
  let hay = false;
  let soloCentimos = true;
  let leidas = 0;
  let hasta = 0;
  const declarada = cuantiaDeclarada(plano);

  for (const m of plano.matchAll(/limites?\s+inferior/g)) {
    const pos = m.index ?? 0;
    if (pos < hasta) continue;
    const antes = plano.slice(Math.max(0, pos - 140), pos);
    const q = antes.lastIndexOf('cuantia');
    const inicio = q >= 0 ? pos - antes.length + q : pos;
    const resto = plano.slice(pos, pos + TRAMO_DE_LIMITES);
    const corte = resto.search(FIN_DEL_CUADRO);
    const fin = pos + (corte > 0 ? corte : resto.length);
    const celdas = importes(plano, pos, fin);
    if (celdas.length < 2) continue;
    const cabecera = plano.slice(inicio, celdas[0].inicio);
    // Una frase que habla de los límites no es un cuadro.
    if (cabecera.length > 420 || /[.;]\s+[a-z]{3,}[^.;]{60,}/.test(cabecera)) continue;
    const dosLimites = /superior/.test(cabecera);
    const conIgv = /con\s+igv|incluye\s+igv/.test(cabecera);
    const sinIgv = /sin\s+igv/.test(cabecera);
    const deDiseno = /diseno/.test(cabecera);
    const forma: Array<Pick<Celda, 'cual' | 'sinIgv'>> = [];
    for (const cual of dosLimites ? (['inferior', 'superior'] as const) : (['inferior'] as const)) {
      if (sinIgv && conIgv) forma.push({ cual, sinIgv: false }, { cual, sinIgv: true });
      else forma.push({ cual, sinIgv: false });
    }
    // Con solo «sin IGV» en la cabecera, la cuantía del cuadro es la que ya
    // no lo incluye: se compara como viene, con su medio céntimo de duda.
    const soloSin = sinIgv && !conIgv;
    const ancho = forma.length + 1;
    for (let i = 0; i + ancho <= celdas.length; i += ancho) {
      const Q = celdas[i].valor;
      const fila = forma.map((f, k): Celda => ({ ...f, dicho: celdas[i + 1 + k] }));
      const cabe = fila.every((c) => {
        const r = entre(c.dicho.valor, c.sinIgv ? entre(Q, IGV_GENERAL) : Q);
        return c.cual === 'inferior' ? menor(exacto('0.5'), r) && !menor(exacto('1.02'), r) : !menor(r, exacto('0.98')) && menor(r, exacto('1.5'));
      });
      if (Q.n <= BigInt(0) || !cabe) break;
      hay = true;
      leidas++;
      hasta = fila[fila.length - 1].dicho.fin;
      for (const c of fila) {
        const base = c.sinIgv ? entre(Q, IGV_GENERAL) : Q;
        const r = entre(c.dicho.valor, base);
        const deCerca = (x: string) => comparar(absoluto(menos(r, exacto(x))), exacto('0.002')) <= 0;
        const p =
          c.cual === 'superior'
            ? (o.rango?.superior ?? '1.10')
            : deDiseno
              ? '0.90'
              : (o.rango?.inferior ?? ['0.90', '0.95'].find(deCerca));
        // Sin las bases estándar delante no se sabe qué porcentaje toca.
        if (!p) continue;
        const sinRedondear = por(base, exacto(p));
        const ajustar = c.cual === 'inferior' ? subirAlCentimo : cortarAlCentimo;
        const correcto = ajustar(sinRedondear);
        if (iguales(c.dicho.valor, correcto)) continue;
        if (soloSin) {
          const medio = exacto('0.005');
          const a = ajustar(por(menos(base, medio), exacto(p)));
          const b = ajustar(por(mas(base, medio), exacto(p)));
          if (!menor(c.dicho.valor, a) && !menor(b, c.dicho.valor)) continue;
        }
        const nombre = `Límite ${c.cual} (${pct(p)})${c.sinIgv || soloSin ? ' sin IGV' : sinIgv ? ' con IGV' : ''}`;
        const operacion = `${enSoles(Q)} × ${decimal(exacto(p), 4, 2)}${c.sinIgv ? ' ÷ 1.18' : ''} = ${enSoles(sinRedondear, 6)}`;
        const diferencia = absoluto(menos(c.dicho.valor, correcto));
        if (menor(exacto(1), diferencia)) soloCentimos = false;
        malas.push(
          `${nombre}: ${operacion}. Corresponde ${enSoles(correcto)} y dice ${enSoles(c.dicho.valor)} (${pct(r, 8)} de la cuantía${c.sinIgv ? ' sin IGV' : ''}; diferencia de ${enSoles(diferencia)}). Causa probable: ${causaDelLimite(c, sinRedondear, correcto, c.sinIgv ? por(Q, exacto(p)) : undefined)}.`,
        );
        corregir.push(`${nombre}: ${enSoles(correcto)}`);
        zonas.push([inicio, c.dicho.fin]);
      }
      if (celdas.length < ancho * 2 && declarada && !deDiseno && !soloSin && !iguales(Q, declarada.valor) && !/item|tramo|componente/.test(cabecera)) {
        bases.push(`El cuadro de límites parte de ${enSoles(Q)} y las bases declaran una cuantía de ${enSoles(declarada.valor)}: hay ${enSoles(absoluto(menos(Q, declarada.valor)))} de diferencia.`);
        zonaDeBases = [inicio, celdas[i + ancho - 1].fin];
      }
    }
  }
  const puntos: PuntoHallado[] = [];
  if (malas.length) puntos.push(punto('limites', texto, zonas[0][0], zonas[0][1], { cuentas: malas, corregir, centimos: soloCentimos, breve: malas.length === 1 ? corregir[0] : undefined }));
  // Una sola fila: con varias, cada una puede ser la de un ítem.
  if (zonaDeBases && leidas <= 2 && bases.length === 1) puntos.push(punto('limites_base', texto, zonaDeBases[0], zonaDeBases[1], { cuentas: bases, corregir: [] }));
  if (!hay && o.exigeLimites && o.completo !== false && declarada) {
    const cuadro = /limites?\s+inferior/.test(plano.slice(declarada.inicio, declarada.inicio + 1_500));
    // Si el rótulo está y no se pudo leer su fila, no se dice que falta.
    if (!cuadro) {
      const p = o.rango ?? { inferior: '0.95', superior: '1.10' };
      const q = declarada.valor;
      const inicio = Math.max(0, plano.lastIndexOf('cuantia', declarada.inicio));
      puntos.push(
        punto('limites_omitidos', texto, inicio, declarada.fin, {
          cuentas: [
            `Límite inferior (${pct(p.inferior)}): ${enSoles(q)} × ${decimal(exacto(p.inferior), 4)} = ${enSoles(por(q, exacto(p.inferior)), 6)}, que se consigna como ${enSoles(subirAlCentimo(por(q, exacto(p.inferior))))}.`,
            ...(p.superior ? [`Límite superior (${pct(p.superior)}): ${enSoles(q)} × ${decimal(exacto(p.superior), 4)} = ${enSoles(por(q, exacto(p.superior)), 6)}, que se consigna como ${enSoles(cortarAlCentimo(por(q, exacto(p.superior))))}.`] : []),
          ],
          corregir: [],
        }),
      );
    }
  }
  return { puntos, hay };
}

// ───────────── La estructura de costos ─────────────

type Concepto = 'directo' | 'gg' | 'fijos' | 'variables' | 'utilidad' | 'subtotal' | 'igv' | 'total';
const CONCEPTOS: Array<[Concepto, RegExp]> = [
  ['directo', /(?:total\s+)?costos?\s+directos?(?:\s*\(\s*c\.?\s?d\.?\s*\))?/g],
  ['fijos', /gastos\s+(?:generales\s+)?fijos/g],
  ['variables', /gastos\s+(?:generales\s+)?variables/g],
  ['gg', /gastos\s+generales(?!\s+(?:fijos|variables))(?:\s*\(\s*g\.?\s?g\.?\s*\))?/g],
  ['utilidad', /utilidad(?:es)?\b(?:\s*\(\s*u\.?\s*\))?/g],
  ['subtotal', /sub\s?-?\s?total(?:\s*\(\s*st\b[^)]{0,20}\))?/g],
  ['igv', /(?:impuesto\s+(?:general\s+a\s+las\s+ventas\s*)?)?\(?\s*\bi\.?\s?g\.?\s?v\b\.?\s*\)?/g],
  ['total', /(?:monto|costo|valor|presupuesto|cuantia)\s+(?:de\s+(?:la\s+)?contratacion\s*)?\(?\s*total\)?(?:\s+de\s+la\s+cuantia|\s+del?\s+presupuesto)?|cuantia\s+(?:total|de\s+(?:la\s+)?contratacion)|(?<!sub\s?-?\s?)\btotal\b/g],
];
const NOMBRE_DEL_CONCEPTO: Record<Concepto, string> = {
  directo: 'Costo directo',
  gg: 'Gastos generales',
  fijos: 'Gastos generales fijos',
  variables: 'Gastos generales variables',
  utilidad: 'Utilidad',
  subtotal: 'Subtotal',
  igv: 'IGV',
  total: 'Total',
};

interface Renglon {
  concepto: Concepto;
  rotulo: string;
  inicio: number;
  fin: number;
  porcentaje?: { valor: Exacto; decimales: number };
  montos: Leido[];
  /** Entre este renglón y el siguiente no hay nada más: ningún concepto se quedó sin leer. */
  limpio: boolean;
}

function renglonesDesde(plano: string, desde: number): Renglon[] {
  const zona = plano.slice(desde, desde + 1_300);
  const rotulos = CONCEPTOS.flatMap(([concepto, re]) => [...zona.matchAll(re)].map((m) => ({ concepto, a: m.index ?? 0, b: (m.index ?? 0) + m[0].length, rotulo: m[0] })))
    .sort((x, y) => x.a - y.a || y.b - x.b)
    .filter((x, i, todos) => !todos.slice(0, i).some((y) => x.a < y.b && y.a <= x.a && (y.b > x.b || (y.b === x.b && y.a <= x.a && y !== x))));
  const salida: Renglon[] = [];
  for (const [i, r] of rotulos.entries()) {
    // Otro costo directo: empieza otro presupuesto.
    if (r.concepto === 'directo' && salida.length) break;
    const hasta = rotulos[i + 1]?.a ?? Math.min(zona.length, r.b + 90);
    const tramo = zona.slice(r.b, hasta);
    const montos = importes(plano, desde + r.b, desde + hasta);
    const p = /\(?\s*(\d{1,3}(?:[.,]\d{1,10})?)\s*%\s*\)?/.exec(tramo.slice(0, montos[0] ? montos[0].inicio - desde - r.b : 40));
    // El rótulo suelto de un título no es un renglón; el de un total sin monto corta la lectura.
    if (!montos.length) {
      if (salida.length && !['subtotal', 'total'].includes(r.concepto)) break;
      continue;
    }
    const sobra = tramo.slice(montos[montos.length - 1].fin - desde - r.b).replace(/s\/\s*\.?|[^a-z0-9]/g, '');
    salida.push({
      concepto: r.concepto,
      rotulo: r.rotulo,
      inicio: desde + r.a,
      fin: montos[montos.length - 1].fin,
      ...(p ? { porcentaje: { valor: entre(exacto(p[1].replace(',', '.')), CIEN), decimales: (/[.,](\d+)/.exec(p[1])?.[1] ?? '').length } } : {}),
      montos,
      limpio: sobra.length === 0,
    });
    if (r.concepto === 'total' && salida.some((x) => x.concepto === 'igv')) break;
  }
  return salida;
}

/** Con cuántos decimales, como mínimo, el porcentaje reproduce el importe. */
function porcentajeQueLoReproduce(base: Exacto, importe: Exacto): string | null {
  const efectivo = por(entre(importe, base), CIEN);
  for (let d = 2; d <= 10; d++) {
    const p = redondear(efectivo, d);
    if (iguales(redondear(por(base, entre(p, CIEN))), importe)) return decimal(p, d);
  }
  return null;
}

function costosDelDocumento(texto: string, plano: string): PuntoHallado[] {
  const errores: Array<{ dicho: string; bien: string; centimo: boolean }> = [];
  const precision: string[] = [];
  let zonaError: [number, number] | null = null;
  let zonaPrecision: [number, number] | null = null;
  const totales: Leido[] = [];
  let hasta = -1;
  for (const m of plano.matchAll(/costos?\s+directos?/g)) {
    const pos = m.index ?? 0;
    if (pos < hasta) continue;
    const filas = renglonesDesde(plano, pos);
    const directo = filas[0];
    if (!directo || directo.concepto !== 'directo' || filas.length < 3) continue;
    hasta = filas[filas.length - 1].fin;
    // Dos columnas (la cuantía y su límite): se comprueba cada una.
    const columnas = directo.montos.length;
    if (columnas > 3 || filas.some((f) => f.montos.length !== columnas)) continue;
    const zona: [number, number] = [pos, hasta];
    for (let c = 0; c < columnas; c++) {
      const de = (k: Concepto) => filas.find((f) => f.concepto === k);
      const v = (k: Concepto) => de(k)?.montos[c].valor;
      const CD = directo.montos[c].valor;
      if (CD.n <= BigInt(0)) continue;
      const mal = (dicho: string, bien: string, centimo: boolean) => {
        if (errores.some((e) => e.dicho === dicho)) return;
        errores.push({ dicho, bien, centimo });
        zonaError ??= zona;
      };
      const gastos = v('gg') ?? (v('fijos') && v('variables') ? mas(v('fijos')!, v('variables')!) : undefined);

      // Un porcentaje sobre su base. La de la utilidad puede ser el costo
      // directo o este más los gastos generales: cualquiera de las dos vale.
      const comprobar = (k: Concepto, bases: Array<[string, Exacto]>) => {
        const f = de(k);
        if (!f?.porcentaje) return;
        const dicho = f.montos[c].valor;
        const p = f.porcentaje;
        const candidatas = bases.map(([nombre, b]) => ({ nombre, b, sale: redondear(por(b, p.valor)) }));
        if (candidatas.some((x) => cerca(x.sale, dicho))) return;
        const explicada = candidatas.find((x) => iguales(redondear(por(entre(dicho, x.b), CIEN), p.decimales), por(p.valor, CIEN)));
        const x = explicada ?? candidatas[0];
        const cuenta = `${NOMBRE_DEL_CONCEPTO[k]}: ${enSoles(x.b)} (${x.nombre}) × ${pct(p.valor, 10)} = ${enSoles(x.sale)}, y dice ${enSoles(dicho)}: ${enSoles(absoluto(menos(dicho, x.sale)))} de diferencia. El porcentaje efectivo es ${pct(entre(dicho, x.b), 10)}`;
        if (explicada) {
          const justo = porcentajeQueLoReproduce(x.b, dicho);
          precision.push(`${cuenta}${justo ? `; con ${justo} % se obtiene el importe consignado` : ''}.`);
          zonaPrecision ??= zona;
        } else mal(`${cuenta}.`, `${NOMBRE_DEL_CONCEPTO[k]}: ${enSoles(x.sale)} si el porcentaje es el correcto, o ${pct(entre(dicho, x.b), 4)} si lo es el importe`, false);
      };
      comprobar('gg', [['costo directo', CD]]);
      comprobar('fijos', [['costo directo', CD]]);
      comprobar('variables', [['costo directo', CD]]);
      comprobar('utilidad', [['costo directo', CD], ...(gastos ? ([['costo directo más gastos generales', mas(CD, gastos)]] as Array<[string, Exacto]>) : [])]);

      const total = v('total');
      const sub = v('subtotal');
      const igv = v('igv');
      const suma = (k: Concepto, partes: Array<[string, Exacto]>, dicho: Exacto) => {
        const s = mas(...partes.map(([, x]) => x));
        if (iguales(s, dicho)) return;
        const d = absoluto(menos(s, dicho));
        mal(
          `${NOMBRE_DEL_CONCEPTO[k]}: ${partes.map(([n, x]) => `${enSoles(x)} (${n})`).join(' + ')} = ${enSoles(s)}, y dice ${enSoles(dicho)}: ${enSoles(d)} de diferencia.`,
          `${NOMBRE_DEL_CONCEPTO[k]}: ${enSoles(s)}`,
          comparar(d, exacto('0.05')) <= 0,
        );
      };
      // La suma solo se juzga si entre los renglones no quedó ningún
      // concepto sin leer (liquidación, equipamiento, plan de trabajo…).
      const antesDelSub = filas.slice(0, filas.findIndex((f) => f.concepto === 'subtotal'));
      if (sub && antesDelSub.every((f) => f.limpio) && antesDelSub.length >= 2 && antesDelSub.every((f) => ['directo', 'gg', 'fijos', 'variables', 'utilidad'].includes(f.concepto))) {
        // Los fijos y los variables pueden ser el detalle de los generales.
        const conDetalle = de('gg') && (de('fijos') || de('variables'));
        const partes = antesDelSub.filter((f) => !(conDetalle && ['fijos', 'variables'].includes(f.concepto))).map((f): [string, Exacto] => [NOMBRE_DEL_CONCEPTO[f.concepto].toLowerCase(), f.montos[c].valor]);
        suma('subtotal', partes, sub);
        if (conDetalle && v('fijos') && v('variables')) suma('gg', [['fijos', v('fijos')!], ['variables', v('variables')!]], v('gg')!);
      }
      if (sub && igv) comprobar('igv', [['subtotal', sub]]);
      const iSub = filas.findIndex((f) => f.concepto === 'subtotal');
      const iIgv = filas.findIndex((f) => f.concepto === 'igv');
      const iTotal = filas.findIndex((f) => f.concepto === 'total');
      if (sub && igv && total && iIgv === iSub + 1 && iTotal === iIgv + 1 && filas[iSub].limpio && filas[iIgv].limpio) suma('total', [['subtotal', sub], ['IGV', igv]], total);
      const deLaCuantia = de('total');
      if (deLaCuantia && /cuantia/.test(deLaCuantia.rotulo) && c === 0) totales.push(deLaCuantia.montos[0]);
    }
  }
  const salida: PuntoHallado[] = [];
  if (errores.length) {
    const z = zonaError!;
    salida.push(punto('costos', texto, z[0], z[1], { cuentas: errores.map((e) => e.dicho), corregir: errores.map((e) => e.bien), centimos: errores.every((e) => e.centimo), breve: errores.length === 1 ? errores[0].bien : undefined }));
  }
  if (precision.length) salida.push(punto('costos_precision', texto, zonaPrecision![0], zonaPrecision![1], { cuentas: [...new Set(precision)], corregir: [] }));
  const declarada = cuantiaDeclarada(plano);
  // Con un solo total: si hay varios, cada uno es de un componente o un ítem.
  if (declarada && totales.length === 1 && !iguales(totales[0].valor, declarada.valor)) {
    const d = absoluto(menos(totales[0].valor, declarada.valor));
    salida.push(
      punto('costos_cuantia', texto, Math.max(0, plano.lastIndexOf('cuantia', totales[0].inicio)), totales[0].fin, {
        cuentas: [`El desagregado termina en ${enSoles(totales[0].valor)} y la cuantía declarada es ${enSoles(declarada.valor)}: ${enSoles(d)} de diferencia.`],
        corregir: [],
      }),
    );
  }
  return salida;
}

// ───────────── Los cuadros de precios ─────────────

const CABECERA_DE_PRECIOS = /(?:precio|costo|valor)s?\s+unitario|\bp\.\s?u\.|\bp\.?\s?unit\b/g;
const CON_PARCIAL = /parcial|sub\s?-?total|importe|(?:precio|costo|valor|monto)\s+total|\btotal\b/;
/** Cantidad, precio unitario y parcial, seguidos. */
const FILA_DE_PRECIOS =
  /(?<![\d.,/])(\d{1,3}(?:,\d{3})+(?:\.\d{1,4})?|\d+(?:\.\d{1,4})?)\s+\|?\s*(?:s\/\s*\.?\s*)?(\d{1,3}(?:,\d{3})+\.\d{2,6}|\d+\.\d{2,6})\s+\|?\s*(?:s\/\s*\.?\s*)?(\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2})(?![\d/]|[.,]\d)/g;

function preciosDelDocumento(texto: string, plano: string): PuntoHallado[] {
  const errores: Array<{ dicho: string; bien: string }> = [];
  const precision: string[] = [];
  let zona: [number, number] | null = null;
  let zonaPrecision: [number, number] | null = null;
  let hasta = 0;
  for (const m of plano.matchAll(CABECERA_DE_PRECIOS)) {
    const pos = m.index ?? 0;
    if (pos < hasta || !CON_PARCIAL.test(plano.slice(pos, pos + 160))) continue;
    const zonaPlana = plano.slice(pos, pos + 9_000);
    const filas: Array<{ a: number; b: number; cantidad: Exacto; pu: Exacto; decimales: number; parcial: Exacto; dicho: string }> = [];
    let ultimo = 0;
    for (const f of zonaPlana.matchAll(FILA_DE_PRECIOS)) {
      const a = f.index ?? 0;
      // Muy lejos de la anterior: ya es otra cosa.
      if (a - ultimo > 700) break;
      ultimo = a + f[0].length;
      filas.push({ a: pos + a, b: pos + ultimo, cantidad: leerImporte(f[1])!, pu: leerImporte(f[2])!, decimales: f[2].split('.')[1].length, parcial: leerImporte(f[3])!, dicho: `${f[1]} × ${f[2]}` });
    }
    if (filas.length < 3) continue;
    hasta = filas[filas.length - 1].b;
    const noCuadran = filas.filter((f) => !cerca(redondear(por(f.cantidad, f.pu)), f.parcial));
    // 722.50 entre 100 es 7.225, y el cuadro muestra 7.23: el precio está
    // redondeado y el parcial puede ser el correcto.
    const redondeado = (f: (typeof filas)[number]) => f.cantidad.n > BigInt(0) && iguales(redondear(entre(f.parcial, f.cantidad), f.decimales), f.pu);
    const malas = noCuadran.filter((f) => !redondeado(f));
    for (const f of noCuadran.filter(redondeado)) {
      precision.push(`${f.dicho} = ${enSoles(redondear(por(f.cantidad, f.pu)))}, y el parcial dice ${enSoles(f.parcial)}: el precio unitario efectivo es ${decimal(entre(f.parcial, f.cantidad), 6)}.`);
      zonaPrecision ??= [f.a, f.b];
    }
    // El propio cuadro dice si esas tres columnas son las que creemos: si la
    // mayoría no cuadra, hay otra columna en medio y no se afirma nada.
    if (malas.length * 10 > filas.length * 3) continue;
    for (const f of malas) {
      const sale = redondear(por(f.cantidad, f.pu));
      errores.push({ dicho: `${f.dicho} = ${enSoles(sale)}, y el parcial dice ${enSoles(f.parcial)}: ${enSoles(absoluto(menos(sale, f.parcial)))} de diferencia.`, bien: `Parcial de ${f.dicho}: ${enSoles(sale)}` });
      zona ??= [f.a, f.b];
    }
    // La suma, si no hubo entre las filas otro importe que no se leyó.
    const sueltos = filas.slice(1).some((f, i) => importes(plano, filas[i].b, f.a).length > 0);
    const cola = plano.slice(hasta, hasta + 160);
    const t = /^[^\d]{0,80}?(?:sub\s?-?total|total)\b[^\d%]{0,60}/.exec(cola);
    const [total] = t ? importes(plano, hasta + t[0].length - 4, hasta + t[0].length + 30) : [];
    const antes = importes(plano, pos, filas[0].a).length > 0;
    if (total && !sueltos && !antes) {
      const s = mas(...filas.map((f) => f.parcial));
      const conIgv = redondear(por(s, IGV_GENERAL));
      if (!iguales(s, total.valor) && !cerca(conIgv, total.valor)) {
        errores.push({ dicho: `La suma de los ${filas.length} parciales es ${enSoles(s)}, y el total dice ${enSoles(total.valor)}: ${enSoles(absoluto(menos(s, total.valor)))} de diferencia.`, bien: `Total: ${enSoles(s)}, si los parciales son correctos` });
        zona ??= [hasta, total.fin];
      }
    }
  }
  return [
    ...(zona ? [punto('precios', texto, zona[0], zona[1], { cuentas: errores.slice(0, 12).map((e) => e.dicho), corregir: errores.slice(0, 12).map((e) => e.bien), breve: errores.length === 1 ? errores[0].bien : undefined })] : []),
    ...(zonaPrecision ? [punto('precios_precision', texto, zonaPrecision[0], zonaPrecision[1], { cuentas: precision.slice(0, 12), corregir: [] })] : []),
  ];
}

// ───────────── En números y en letras ─────────────

const PALABRA_DE_NUMERO = String.raw`(?:un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\w+|veint\w+|treint\w+|cuarent\w+|cincuent\w+|sesent\w+|setent\w+|ochent\w+|novent\w+|cien(?:to)?|\w+cientos|quinientos|mil|millon(?:es)?)`;
const EN_LETRAS = new RegExp(String.raw`^\s*[([\-–—:]?\s*(${PALABRA_DE_NUMERO}\b[a-z\s,]{3,190}?(?:\d{1,2}\s*\/\s*100|\bsoles\b))`);

function letrasDelDocumento(texto: string, plano: string): PuntoHallado[] {
  const errores: string[] = [];
  let zona: [number, number] | null = null;
  for (const x of importes(plano, 0, plano.length)) {
    const m = EN_LETRAS.exec(plano.slice(x.fin, x.fin + 230));
    if (!m) continue;
    const dice = numeroEnLetras(m[1]);
    // Una palabra que no se entiende («trecientos») no es otro monto.
    if (dice === null) continue;
    const enPalabras = exacto(dice.toFixed(2));
    if (iguales(enPalabras, x.valor)) continue;
    // «S/ 5 000,000.00», con un espacio de millar: se leía desde el «000».
    const delante = /(\d{1,3})\s$/.exec(plano.slice(Math.max(0, x.inicio - 5), x.inicio))?.[1];
    const escrito = plano.slice(x.inicio, x.fin);
    if (/^0{2,}/.test(escrito) || (delante && /^\d{3}\D/.test(escrito) && iguales(enPalabras, leerImporte(`${delante},${escrito}`) ?? exacto(0)))) continue;
    // Sin «/100», las letras pueden dejar fuera los céntimos.
    if (!/\/\s*100/.test(m[1]) && iguales(enPalabras, exacto(decimal(x.valor, 0)))) continue;
    const linea = `En números dice ${enSoles(x.valor)} y en letras, «${literal(texto, x.fin + m[0].indexOf(m[1]), x.fin + m[0].length)}» (${enSoles(enPalabras)}).`;
    if (errores.includes(linea)) continue;
    errores.push(linea);
    zona ??= [x.inicio, x.fin + m[0].length];
  }
  return zona ? [punto('letras', texto, zona[0], zona[1], { cuentas: errores.slice(0, 8), corregir: [] })] : [];
}

// ───────────── La fórmula polinómica ─────────────

const MONOMIO = String.raw`0[.,]\d{2,4}\s*[*x×.]?\s*\(?\s*[a-z]{1,8}\s?r\s*\/\s*[a-z]{1,8}\s?o\s*\)?`;
const POLINOMICA = new RegExp(String.raw`\bk\s*=\s*${MONOMIO}(?:\s*\+\s*${MONOMIO}){1,9}`, 'g');

function polinomicaDelDocumento(texto: string, plano: string): PuntoHallado[] {
  for (const m of plano.matchAll(POLINOMICA)) {
    const pos = m.index ?? 0;
    // Un «+» que sigue es un monomio que no se pudo leer.
    if (/^\s*\+/.test(plano.slice(pos + m[0].length))) continue;
    const coeficientes = [...m[0].matchAll(/0[.,]\d{2,4}/g)].map((c) => c[0].replace(',', '.'));
    const s = mas(...coeficientes.map(exacto));
    if (iguales(s, exacto(1))) continue;
    return [punto('polinomica', texto, pos, pos + m[0].length, { cuentas: [`${coeficientes.join(' + ')} = ${conComas(s, 4)}, y debe ser 1.000.`], corregir: [] })];
  }
  return [];
}

export function cuentasDelDocumento(texto: string, o: OpcionesDeCuentas = {}): PuntoHallado[] {
  const plano = plegarConLongitud(texto);
  return [...limitesDelDocumento(texto, plano, o).puntos, ...costosDelDocumento(texto, plano), ...preciosDelDocumento(texto, plano), ...letrasDelDocumento(texto, plano), ...polinomicaDelDocumento(texto, plano)];
}

// ───────────── Lo que se escribe ─────────────

const p = (numero: string, criterio: string): PrecedenteFijo => ({ numero, tipo: 'pronunciamiento', criterio });
const r = (numero: string, criterio: string): PrecedenteFijo => ({ numero, tipo: 'resolucion_tce', criterio });
const P319 = p('Pronunciamiento N° 319-2026/OECE-DSAT', 'El comité había defendido el redondeo matemático. La Entidad corrigió el límite inferior del 90 %, de S/ 831,452.12 a S/ 831,452.13: es el importe que garantiza que ninguna oferta quede por debajo del mínimo.');
const P403 = p('Pronunciamiento N° 403-2025/OECE-DSAT', 'La suma del subtotal y el IGV tenía un céntimo de más: se corrigió el desagregado y la cuantía de la contratación no se modificó.');

/** Con el número tal como está en la biblioteca. */
export const PRECEDENTES_DE_CUENTAS: Record<ReglaDeCuentas, PrecedenteFijo[]> = {
  limites: [
    P319,
    p('Pronunciamiento N° 724-2026/OECE-DSAT', 'El límite inferior de dos ítems estaba mal calculado: el 90 % de S/ 350,764.00 es S/ 315,687.60, y las bases decían S/ 315,687.61. Se corrigió.'),
    p('Pronunciamiento Nº 708-2026/OECE-DSAT', 'El límite inferior del componente de diseño sin IGV se corrigió por un céntimo.'),
    p('Pronunciamiento N° 256-2024/OSCE-DGR', '«El redondeo se realiza al valor final calculado y no a valores numéricos intermedios»: el límite sin IGV no se calcula sobre el límite con IGV ya redondeado (régimen anterior).'),
  ],
  limites_omitidos: [
    p('Pronunciamiento N° 279-2026/OECE-DSAT', 'En una supervisión de obra, el numeral 1.4 no consignaba el límite inferior del 90 %. El OECE dispuso incluirlo con su importe exacto.'),
    p('Pronunciamiento N° 528-2025/OECE-DSAT', 'En la consultoría para un expediente técnico: «resulta obligatorio que, en las presentes Bases se consigne el límite inferior, el cual corresponde al 90% de la cuantía de la contratación».'),
    p('Pronunciamiento Nº 684-2026/OECE-DSAT', 'Las bases de una supervisión de obra no traían los límites de la cuantía: se incluyeron en el numeral 1.4.'),
    p('Pronunciamiento N° 171-2026/OECE-DSAT', 'Se adecuó el numeral 1.4 de una supervisión de obra para consignar el límite inferior del 90 %, en soles.'),
  ],
  limites_base: [],
  costos: [
    P403,
    r('Resolución N° 10091-2026-TCP-S5', 'Se confirmó el rechazo de una oferta cuya estructura de costos mostraba un insumo en S/ 0.00 y sumaba un céntimo de más: el postor alegó un redondeo de presentación y la Sala no lo admitió.'),
    r('Resolución N° 8446-2026-TCP-S1', 'En sentido distinto: los errores aritméticos de la estructura de costos no llevan al rechazo si no cambian el monto ofertado ni lo hacen insuficiente.'),
  ],
  costos_precision: [],
  costos_cuantia: [],
  precios: [p('Pronunciamiento N° 404-2025/OECE-DSAT', 'Una partida no había multiplicado la tarifa por el número de días: se corrigió la operación.')],
  precios_precision: [],
  letras: [p('Pronunciamiento N° 289-2025/OECE-DSAT', 'El límite superior terminaba en 93 céntimos en números y en 98/100 en letras: se uniformó con el importe que resulta de la operación.')],
  polinomica: [],
};

export const esDeCuentas = (regla: string): regla is ReglaDeCuentas => regla in PRECEDENTES_DE_CUENTAS;

const LEY = 'Ley N° 32069, Ley General de Contrataciones Públicas';
const REGLAMENTO = 'Reglamento de la Ley N° 32069';
const CLARO = { norma: LEY, articulo: 'Numeral 46.4 del artículo 46 (el requerimiento se formula de manera clara y objetiva)' };
const CUANTIA = { norma: REGLAMENTO, articulo: 'Numeral 53.2 del artículo 53 (la cuantía incluye todos los conceptos aplicables a la contratación)' };
const RANGO = { norma: REGLAMENTO, articulo: 'Artículos 133 (mantenimiento vial), 165 (obras, solo construcción) y 166 (diseño y consultoría de obra), según el objeto: la oferta fuera del rango se descalifica' };
const DECIMALES = { norma: 'Bases estándar aprobadas por la DGA', articulo: 'Cuantía de la contratación (el límite inferior con más de dos decimales aumenta en un dígito el segundo; el superior conserva el segundo; sin redondeo matemático)' };
const SIN_IGV = { norma: REGLAMENTO, articulo: 'Décima Disposición Complementaria Final (límites con y sin IGV, por la Ley N° 27037)' };

export function fichaDeCuentas(x: PuntoHallado, documento: 'El requerimiento' | 'Las bases'): FichaDelPunto {
  const regla = x.regla as ReglaDeCuentas;
  const n = x.cuentas ?? { cuentas: [], corregir: [] };
  const lista = n.cuentas.length === 1 ? n.cuentas[0] : `\n${n.cuentas.map((c) => `• ${c}`).join('\n')}`;
  const valores = n.corregir.length === 1 ? n.corregir[0] : `\n${n.corregir.map((c) => `• ${c}`).join('\n')}`;
  const varias = n.cuentas.length > 1;
  const comun = { tipo: 'observacion' as const, severidad: 'alto' as const, clase: 'inconsistencia' as const, solicitudEs: 'modificar' as const, control: '2.2.13', salvo: /$^/ };
  switch (regla) {
    case 'limites':
      return {
        ...comun,
        severidad: 'critico',
        titulo: varias ? 'Los límites de la oferta económica están mal calculados' : `Un límite de la oferta económica está mal calculado. ${n.breve ?? ''}`.trim(),
        problema: `Se recalcularon los límites que consignan las bases${varias ? ':' : '.'}${varias ? '' : ' '}${lista}`,
        porQueImporta: `Los límites deciden quién sigue: la oferta fuera del rango se descalifica.${n.centimos ? ' Aunque la diferencia sea de céntimos, una' : ' Una'} oferta puede quedar fuera por un error de la Entidad, o seguir en carrera sin cumplir el porcentaje.`,
        solicitud: `Se solicita corregir ${varias ? 'los límites' : 'el límite'} de la oferta económica: ${valores}`.replace(': \n', ':\n'),
        correccion: `Consignar, en todas las partes de las bases donde aparezca${varias ? 'n' : ''}: ${valores}`.replace(': \n', ':\n'),
        fundamento: [RANGO, DECIMALES, ...(/sin IGV/.test(n.cuentas.join()) ? [SIN_IGV] : [])],
        tema: /l[íi]mite|rango|95 ?%|110 ?%|90 ?%|redonde|decimal/i,
      };
    case 'limites_omitidos':
      return {
        ...comun,
        titulo: 'La oferta económica es limitada y las bases no consignan sus límites',
        problema: `Las bases evalúan una oferta económica limitada y declaran la cuantía, pero no traen el cuadro con los límites en soles. Con esa cuantía, serían: ${lista}`.replace(': \n', ':\n'),
        porQueImporta: 'La oferta fuera del rango se descalifica. Sin el importe exacto, cada postor hace su propio cálculo y un céntimo de diferencia lo deja fuera.',
        solicitud: 'Se solicita incorporar, en el numeral 1.4 del Capítulo I de la Sección Específica, el cuadro con la cuantía y los límites de la oferta económica, con su porcentaje y su importe exacto en soles.',
        correccion: 'Incorporar en el numeral 1.4, «Cuantía de la contratación», el cuadro de las bases estándar, con los importes calculados según su regla de decimales. Si puede participar un proveedor exonerado del IGV por la Ley N° 27037, también los límites sin IGV.',
        solicitudEs: 'incorporar',
        fundamento: [RANGO, DECIMALES],
        tema: /l[íi]mites?\b|rango/i,
      };
    case 'limites_base':
      return {
        ...comun,
        severidad: 'critico',
        titulo: 'Los límites de la oferta se calcularon sobre una cuantía distinta de la declarada',
        problema: lista,
        porQueImporta: 'Si la cuantía de partida no es la correcta, los dos límites tampoco, y una oferta puede ser descalificada por un error de la Entidad.',
        solicitud: 'Se solicita precisar cuál es la cuantía de la contratación y calcular sobre ella los límites de la oferta económica.',
        correccion: 'Confirmar la cuantía con el expediente de contratación, consignar la misma en todas las partes y recalcular los límites.',
        fundamento: [RANGO, DECIMALES],
        tema: /cuant[íi]a|l[íi]mite/i,
      };
    case 'costos':
      return {
        ...comun,
        // César, 29/12/2026: el céntimo no es una incidencia de gravedad media.
        severidad: 'alto',
        titulo: varias ? 'La estructura de costos tiene operaciones que no cuadran' : `La estructura de costos no cuadra en ${n.centimos ? 'céntimos' : 'una operación'}. ${n.breve ?? ''}`.trim(),
        problema: `Se rehicieron las operaciones de la estructura de costos${varias ? ':' : '.'}${varias ? '' : ' '}${lista}`,
        porQueImporta: `De esas cifras salen la cuantía, la oferta de cada postor y, después, los adicionales y las liquidaciones. Si no cuadran, no se sabe cuál es la correcta.${n.centimos ? ' Que sean céntimos no lo hace irrelevante: el Tribunal ha confirmado el rechazo de una oferta cuya estructura de costos no cuadraba por un redondeo, y quien parta de este desagregado arrastra el error.' : ''}`,
        solicitud: 'Se solicita revisar la estructura de costos y corregir la operación que no cuadra, o precisar cómo se obtuvo el importe.',
        correccion: `Cotejar con el desagregado y con la hoja de cálculo original antes de corregir. Lo que resulta de la operación es: ${valores}\nLa cuantía no se modifica sin su sustento en el expediente.`.replace(': \n', ':\n'),
        fundamento: [CUANTIA, CLARO],
        tema: /estructura\s+de\s+costos|gastos\s+generales|utilidad|sub\s?total|\bIGV\b|costo\s+directo|presupuesto|suma/i,
      };
    case 'costos_precision':
      return {
        ...comun,
        tipo: 'consulta',
        severidad: 'bajo',
        clase: 'por_precisar',
        titulo: 'El porcentaje de la estructura de costos está cortado y no reproduce el importe',
        problema: `${lista}${varias ? '\n' : ' '}No es necesariamente un error de cálculo: el porcentaje efectivo, con los decimales que muestra el documento, da el declarado.`,
        porQueImporta: 'Quien use el porcentaje escrito obtendrá otro importe. Conviene decir con cuántos decimales se calculó.',
        solicitud: 'Se consulta a la Entidad:\n1. ¿Con qué porcentaje exacto se calculó el importe, o salió de un desagregado?\n2. ¿Qué prevalece si no coinciden, el porcentaje o el importe?',
        correccion: 'Consignar el porcentaje con los decimales que reproducen el importe, o indicar que es referencial y que prevalece el desagregado. No hace falta cambiar el importe ni la cuantía.',
        fundamento: [CLARO],
        tema: /porcentaje|gastos\s+generales|utilidad|decimal|redonde/i,
      };
    case 'costos_cuantia':
      return {
        ...comun,
        titulo: 'La estructura de costos y la cuantía de la contratación no dan el mismo total',
        problema: lista,
        porQueImporta: 'La cuantía es la referencia de las ofertas y de los requisitos de experiencia. Con dos totales no se sabe sobre cuál se ofrece ni sobre cuál se evalúa.',
        solicitud: 'Se solicita precisar cuál es la cuantía de la contratación y uniformar el desagregado.',
        correccion: 'Confirmar el importe con el expediente de contratación y consignar el mismo en la cuantía, el desagregado y los límites de la oferta.',
        fundamento: [CUANTIA, CLARO],
        tema: /cuant[íi]a|total|presupuesto/i,
      };
    case 'precios':
      return {
        ...comun,
        titulo: varias ? 'El cuadro de precios tiene operaciones que no cuadran' : `Una operación del cuadro de precios no cuadra. ${n.breve ?? ''}`.trim(),
        problema: `Se multiplicó cada cantidad por su precio unitario y se sumaron los parciales${varias ? ':' : '.'}${varias ? '' : ' '}${lista}`,
        porQueImporta: 'No se sabe si está mal la cantidad, el precio o el parcial, y de ese cuadro salen la cuantía y lo que el postor cotiza.',
        solicitud: 'Se solicita revisar el cuadro de precios y corregir la cantidad, el precio unitario o el parcial que no corresponda.',
        correccion: `Revisar qué dato está errado antes de corregir. Con la cantidad y el precio consignados, resulta: ${valores}`.replace(': \n', ':\n'),
        fundamento: [CUANTIA, CLARO],
        tema: /precio|parcial|sub\s?total|cantidad|suma|total/i,
      };
    case 'precios_precision':
      return {
        ...comun,
        tipo: 'consulta',
        severidad: 'bajo',
        clase: 'por_precisar',
        titulo: 'Los precios unitarios están redondeados y no reproducen los parciales',
        problema: `${lista}${varias ? '\n' : ' '}No es necesariamente un error: el precio que se muestra puede ser el redondeo del que se usó.`,
        porQueImporta: 'En precios unitarios se paga la cantidad ejecutada por el precio escrito. Si ese precio está redondeado, el pago total no será el del cuadro.',
        solicitud: 'Se consulta a la Entidad:\n1. ¿Con cuántos decimales se calculó el precio unitario?\n2. ¿Qué prevalece si no coinciden, el precio unitario o el parcial?',
        correccion: 'Consignar el precio unitario con los decimales con que se calculó o recalcular los parciales con el precio que se muestra.',
        fundamento: [CLARO],
        tema: /precio|parcial|decimal|redonde/i,
      };
    case 'letras':
      return {
        ...comun,
        titulo: varias ? 'Hay montos que no dicen lo mismo en números y en letras' : 'Un monto no dice lo mismo en números y en letras',
        problema: `${documento} ${documento === 'Las bases' ? 'consignan' : 'consigna'} dos importes para lo mismo${varias ? ':' : '.'}${varias ? '' : ' '}${lista}`,
        porQueImporta: 'Cada lector puede tomar uno distinto, y con ese importe se ofrece, se acredita la experiencia o se calcula un límite.',
        solicitud: 'Se solicita precisar el importe correcto y consignarlo igual en números y en letras.',
        correccion: 'Confirmar el importe con el expediente de contratación y escribirlo igual en números y en letras en todo el documento.',
        fundamento: [CLARO],
        tema: /letras|n[úu]meros|cuant[íi]a|monto/i,
      };
    case 'polinomica':
      return {
        ...comun,
        control: '3.8',
        titulo: 'Los coeficientes de la fórmula polinómica no suman 1',
        problema: lista,
        porQueImporta: 'Cada coeficiente es la parte del costo que representa ese monomio. Si no suman la unidad, cada reajuste paga de más o de menos.',
        solicitud: 'Se solicita revisar los coeficientes de incidencia de la fórmula polinómica para que sumen 1.000.',
        correccion: 'Recalcular la incidencia de cada monomio con el presupuesto y el agrupamiento preliminar, y publicar la fórmula corregida con su sustento.',
        fundamento: [{ norma: 'Decreto Supremo N° 011-79-VC', articulo: 'Fórmulas polinómicas (los coeficientes de incidencia suman la unidad)' }, CLARO],
        tema: /polin[óo]mica|coeficiente|monomio/i,
      };
  }
}

/** Lo mismo, para el modelo: qué hay que comprobar en los factores y en las fórmulas. */
export const CUENTAS_PARA_EL_MODELO =
  'Los límites de la oferta, la estructura de costos, los cuadros de precios y los montos en letras ya se recalculan por código: no los observes. Comprueba tú los tramos de cada factor: escríbelos en orden y mira si algún valor cae en dos tramos, en ninguno, o si el primero empieza por debajo de lo exigido como requisito de calificación; y las fórmulas: que cada variable esté definida, que no den más que el puntaje máximo, ni un negativo, ni una división entre cero. Si haces una cuenta, escríbela con sus números.';
