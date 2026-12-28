/**
 * Aritmética exacta para comprobar los importes de un documento.
 *
 * POR QUÉ (César, documento 32, fase 4, 28/12/2026)
 *
 * «Emplea aritmética decimal de precisión suficiente y evita errores
 * derivados del punto flotante binario. Conserva los resultados intermedios
 * sin redondearlos prematuramente». Un céntimo en el límite inferior puede
 * descalificar una oferta, y `1000000.01 * 0.95` en coma flotante no es
 * exactamente 950000.0095.
 *
 * Los números son fracciones de enteros (BigInt): también es exacta la
 * división entre 1.18 de los límites sin IGV, que en decimales no termina.
 * Solo se redondea al final, y diciendo cómo:
 *   · `subirAlCentimo`: el límite inferior de las bases estándar («se aumenta
 *     en un dígito el valor del segundo decimal»), solo si sobra algo.
 *   · `cortarAlCentimo`: el límite superior («se considera el valor del
 *     segundo decimal»).
 *   · `redondear`: el redondeo matemático de siempre.
 */
export interface Exacto {
  n: bigint;
  /** Siempre positivo. */
  d: bigint;
}

const CERO = BigInt(0);
const UNO = BigInt(1);
const DIEZ = BigInt(10);

const mcd = (a: bigint, b: bigint): bigint => {
  let x = a < CERO ? -a : a;
  let y = b;
  while (y > CERO) [x, y] = [y, x % y];
  return x || UNO;
};
const fraccion = (n: bigint, d: bigint): Exacto => {
  const [a, b] = d < CERO ? [-n, -d] : [n, d];
  const m = mcd(a, b);
  return { n: a / m, d: b / m };
};
const potencia = (e: number) => DIEZ ** BigInt(e);

/** «1234.56» o 1234.56. Un número de JavaScript entra por cómo se escribe, no por su valor binario. */
export function exacto(v: string | number): Exacto {
  const t = typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(10).replace(/0+$/, '')) : v;
  const m = /^(-?)(\d+)(?:\.(\d*))?$/.exec(t.trim());
  if (!m) throw new Error(`No es un número: ${t}`);
  const decimales = m[3] ?? '';
  const n = BigInt(m[2] + decimales);
  return fraccion(m[1] ? -n : n, potencia(decimales.length));
}

export const mas = (...v: Exacto[]): Exacto => v.reduce((a, b) => fraccion(a.n * b.d + b.n * a.d, a.d * b.d), exacto(0));
export const menos = (a: Exacto, b: Exacto): Exacto => fraccion(a.n * b.d - b.n * a.d, a.d * b.d);
export const por = (...v: Exacto[]): Exacto => v.reduce((a, b) => fraccion(a.n * b.n, a.d * b.d), exacto(1));
export const entre = (a: Exacto, b: Exacto): Exacto => {
  if (b.n === CERO) throw new Error('División entre cero');
  return fraccion(a.n * b.d, a.d * b.n);
};
/** Negativo si a < b, 0 si son iguales, positivo si a > b. */
export const comparar = (a: Exacto, b: Exacto): number => {
  const x = a.n * b.d - b.n * a.d;
  return x === CERO ? 0 : x < CERO ? -1 : 1;
};
export const iguales = (a: Exacto, b: Exacto) => comparar(a, b) === 0;
export const absoluto = (a: Exacto): Exacto => ({ n: a.n < CERO ? -a.n : a.n, d: a.d });
export const aNumero = (a: Exacto): number => Number(decimal(a, 12));

const piso = (n: bigint, d: bigint) => (n >= CERO ? n / d : -((-n + d - UNO) / d));
const conDecimales = (a: Exacto, dec: number, como: 'arriba' | 'abajo' | 'cerca'): Exacto => {
  const e = potencia(dec);
  const n = a.n * e;
  const abajo = piso(n, a.d);
  const sobra = n - abajo * a.d;
  const sube = como === 'arriba' ? sobra > CERO : como === 'cerca' ? sobra * BigInt(2) >= a.d : false;
  return fraccion(sube ? abajo + UNO : abajo, e);
};
/** El límite inferior: al céntimo de arriba si sobra algo. */
export const subirAlCentimo = (a: Exacto) => conDecimales(a, 2, 'arriba');
/** El límite superior: sin lo que pasa del segundo decimal. */
export const cortarAlCentimo = (a: Exacto) => conDecimales(a, 2, 'abajo');
export const redondear = (a: Exacto, dec = 2) => conDecimales(a, dec, 'cerca');

/** Con `dec` decimales como mucho, cortados: «950000.0095». */
export function decimal(a: Exacto, dec = 10, minimo = 0): string {
  const signo = a.n < CERO ? '-' : '';
  const x = absoluto(a);
  const t = ((x.n * potencia(dec)) / x.d).toString().padStart(dec + 1, '0');
  const entero = t.slice(0, t.length - dec);
  let resto = dec ? t.slice(-dec).replace(/0+$/, '') : '';
  resto = resto.padEnd(minimo, '0');
  return `${signo}${entero}${resto ? `.${resto}` : ''}`;
}
const conMiles = (t: string) => t.replace(/^(-?)(\d+)/, (_, s: string, e: string) => s + e.replace(/\B(?=(\d{3})+$)/g, ','));
/** «S/ 950,000.01», y con `dec` mayor, el resultado antes de redondear. */
export const enSoles = (a: Exacto, dec = 2) => `S/ ${conMiles(decimal(a, dec, 2))}`;
export const conComas = (a: Exacto, dec = 6) => conMiles(decimal(a, dec));

/**
 * Un importe como lo escriben las bases: «1,250,300.40», «6’739,943.43»,
 * «1.234.567,89», «3 476 417,42». Null si no se puede saber cuál es el
 * separador decimal.
 */
export function leerImporte(texto: string): Exacto | null {
  const t = texto.replace(/^\s*S\/\s*\.?\s*/i, '').trim();
  if (/^\d+$/.test(t) || /^\d{1,3}(?:[,'’´]\d{3})+$/.test(t)) return exacto(t.replace(/\D/g, ''));
  const conPunto = /^(\d{1,3}(?:[,'’´]\d{3})+|\d+)\.(\d+)$/.exec(t);
  if (conPunto) return exacto(`${conPunto[1].replace(/\D/g, '')}.${conPunto[2]}`);
  const conComa = /^(\d{1,3}(?:[.\s]\d{3})+|\d{4,}),(\d{1,2})$/.exec(t);
  if (conComa) return exacto(`${conComa[1].replace(/\D/g, '')}.${conComa[2]}`);
  return null;
}
