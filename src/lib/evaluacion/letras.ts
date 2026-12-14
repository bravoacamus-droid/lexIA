/**
 * Un monto en letras, como va en las cartas: «trescientos sesenta y cinco
 * mil con 00/100 soles» (modelo de carta de César, doc 23, 14/12/2026).
 * Lo contrario —leer un monto escrito en letras— está en `precio.ts`.
 */
const HASTA_29 = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CENTENAS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

function hastaMil(n: number): string {
  if (n === 100) return 'cien';
  const c = Math.floor(n / 100);
  const r = n % 100;
  const resto = r === 0 ? '' : r < 30 ? HASTA_29[r] : `${DECENAS[Math.floor(r / 10)]}${r % 10 ? ` y ${HASTA_29[r % 10]}` : ''}`;
  return [CENTENAS[c], resto].filter(Boolean).join(' ');
}
/** «veintiuno» delante de «mil» o «millones» pierde la «o». */
const delante = (t: string) => t.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');

export function enteroEnLetras(n: number): string {
  if (n === 0) return 'cero';
  const millones = Math.floor(n / 1_000_000);
  const miles = Math.floor((n % 1_000_000) / 1000);
  const resto = n % 1000;
  return [
    millones === 1 ? 'un millón' : millones ? `${delante(enteroEnLetras(millones))} millones` : '',
    miles === 1 ? 'mil' : miles ? `${delante(hastaMil(miles))} mil` : '',
    resto ? hastaMil(resto) : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function solesEnLetras(monto: number): string {
  const centimos = Math.round(monto * 100);
  return `${enteroEnLetras(Math.floor(centimos / 100))} con ${String(centimos % 100).padStart(2, '0')}/100 soles`;
}
