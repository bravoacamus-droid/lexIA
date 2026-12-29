/**
 * Lo que está mal escrito en el monto en letras de una oferta.
 *
 * POR QUÉ (César, 29/12/2026, respuesta 16)
 *
 * «Diferencia una verdadera divergencia entre dos importes monetarios de un
 * error material manifiesto en la redacción del monto en letras (…): omisión
 * de una palabra, como “mil”; ubicación incorrecta de una palabra; redacción
 * literal defectuosa que no constituye por sí misma una cifra monetaria
 * válida». A-LexIA sacaba un número de cualquier frase («sesenta y cuatro
 * trescientos cincuenta mil») y lo comparaba como si fuera otro precio.
 *
 * Aquí solo se dice si la frase es un número posible en castellano. Qué se
 * hace con ella lo decide `precio.ts`. Es puro.
 */
const DECENAS = new Set(['diez', 'veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa']);
const DE_DIEZ_A_VEINTINUEVE = /^(?:once|doce|trece|catorce|quince|dieci\w+|veinti\w+)$/;
const FUNDIDA = /^(?:treinti|cuarenti|cincuenti|sesenti|setenti|ochenti|noventi)\w+$/;
const DE_UNO_A_NUEVE = new Set(['un', 'uno', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve']);
const CENTENA = /^(?:cien|ciento|(?:dos|tres|tre|cuatro|seis|sete|ocho|nove)cient[oa]s|quinient[oa]s)$/;
const SUELTAS = new Set(['y', 'de', 'soles', 'sol', 'nuevos', 'nuevo', 'son', 'la', 'suma', 's', 'cero']);

const enPalabras = (texto: string) =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    // Los céntimos van después de «con», de «y 00/100» o de la moneda: no
    // son del número.
    .replace(/(?:\by\s+)?\d{1,2}\s*\/\s*\d+[\s\S]*$/, '')
    .replace(/(?<=[a-z]\s)(?:con|(?:nuevos\s+)?sol(?:es)?)\b[\s\S]*$/, '')
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

/**
 * `fraccion`: los céntimos no son sobre cien («00/200 soles»).
 * `orden`: las palabras no forman un número («… mil … mil», «cuatro
 * trescientos»). `null`: es un número posible, o hay una palabra que no se
 * reconoce y no se puede decir.
 */
export function defectoDeLasLetras(texto: string): 'orden' | 'fraccion' | null {
  if (!texto.trim()) return null;
  const f = texto.match(/\b\d{1,2}\s*\/\s*(\d{3,4})\b/);
  if (f && f[1] !== '100') return 'fraccion';
  let nivel = 4;
  let mil = false;
  let millon = false;
  let malo = false;
  let algo = false;
  for (const w of enPalabras(texto)) {
    if (SUELTAS.has(w)) continue;
    algo = true;
    if (w === 'mil') {
      if (mil) malo = true;
      mil = true;
      nivel = 4;
    } else if (w === 'millon' || w === 'millones') {
      if (millon) malo = true;
      millon = true;
      mil = false;
      nivel = 4;
    } else if (CENTENA.test(w)) {
      if (nivel <= 3) malo = true;
      nivel = 3;
    } else if (DECENAS.has(w)) {
      if (nivel <= 2) malo = true;
      nivel = 2;
    } else if (DE_DIEZ_A_VEINTINUEVE.test(w) || FUNDIDA.test(w)) {
      if (nivel <= 2) malo = true;
      nivel = 1;
    } else if (DE_UNO_A_NUEVE.has(w)) {
      if (nivel <= 1) malo = true;
      nivel = 1;
    } else return null;
  }
  return algo && malo ? 'orden' : null;
}

/** ¿Las letras dirían ese monto si no se hubiera omitido la palabra «mil»? */
export function faltaLaPalabraMil(texto: string, monto: number, leer: (t: string) => number | null): boolean {
  const palabras = enPalabras(texto);
  const centimos = Math.round((monto - Math.floor(monto)) * 100);
  return palabras.some((_, i) => {
    const t = [...palabras.slice(0, i + 1), 'mil', ...palabras.slice(i + 1)].join(' ');
    if (defectoDeLasLetras(t)) return false;
    const n = leer(t);
    return n !== null && Math.abs(n + centimos / 100 - monto) < 0.005;
  });
}
