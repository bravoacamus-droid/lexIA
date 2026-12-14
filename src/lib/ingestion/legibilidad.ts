/**
 * ¿El texto que sacó el lector de PDF se puede leer?
 *
 * Un PDF sin capa de texto se nota: sale vacío, y se transcribe. Pero
 * hay otro caso peor, porque no sale vacío: el PDF trae la capa de
 * texto con una codificación de fuente rota. El Acuerdo de Sala Plena
 * N° 007-2021/TCE, tal como lo publica gob.pe, da cosas como estas:
 *
 *   · «determinaciÛn», «p˙blica», «cu·l», «N∫»: los acentos leídos con
 *     la tabla de Mac en vez de la latina (ó → Û, ú → ˙, á → ·, º → ∫).
 *   · «FRQWUDWDFLyQ» separado por caracteres de control U+0003: las
 *     letras corridas tres puestos («contratación»), de una fuente
 *     subconjunto sin tabla de caracteres.
 *
 * Ese texto se trocea, se vectoriza y se guarda sin que nada falle, y
 * luego ninguna búsqueda lo encuentra. Aquí se detecta para que la
 * ingesta lo trate como un escaneo y lo transcriba de la imagen.
 *
 * Los umbrales dejan pasar el ruido suelto —una tilde mal leída en una
 * nota al pie— y saltan con el daño que se midió: 109 palabras con
 * acento de Mac y cientos de U+0003 en un acuerdo de trece mil
 * caracteres.
 */

/** Una letra, un acento leído con la tabla de Mac, otra letra: «ciÛn». */
const ACENTO_DE_MAC = /\p{L}[ÛÒ∫˙È·Ì¿]\p{L}/gu;

/** Caracteres de control que no son salto de línea ni tabulador. */
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;

/**
 * Lo que sale en una hoja legible: letras, números, puntuación, símbolos de
 * tablas y casillas, y las pocas letras griegas de las fichas técnicas.
 */
const CORRIENTE = /[A-Za-z0-9ÁÉÍÓÚÜÑÇÀÈÌÒÙÂÊÎÔÛÄËÏÖáéíóúüñçàèìòùâêîôûäëïö.,;:()[\]/\-–—_°ºª"'“”‘’«»%&$#@+*=<>|!¡?¿•·…\\{}~^`´¨¸©®™€£¢§¶†‡¹²³½¼¾×÷±≤≥≠≈√∑∞µμαβΩΔπΦ→←↑↓✓✔✗✘□☐☒☑■●○◦▪►◆★\uF000-\uF0FF]/gu;

/**
 * ¿La transcripción de UNA hoja es un amasijo?
 *
 * Algunos escáneres dejan debajo de la imagen un texto invisible mal
 * codificado, y el modelo copia ese texto en vez de mirar la hoja. Pasó
 * igual las tres veces que se leyó la oferta de medicamentos del
 * 13/12/2026: la factura de S/ 52 104.00 salió como «l̀qb̀Y ?fdmdqh bn»
 * («MARCA: GENERICO» corrido una letra) y el acta dijo que no constaban los
 * bienes vendidos. En las hojas buenas de esas ofertas los caracteres raros
 * no pasan del 1 %; en esa eran el 13 %.
 */
export function hojaIlegible(texto: string): boolean {
  const c = texto.replace(/=== P[áa]gina \d+ ===/g, '').replace(/\s+/g, '');
  if (c.length < 60) return false;
  if (c.replace(CORRIENTE, '').length / c.length > 0.05) return true;
  // Corrida de letras sin símbolos: casi ninguna palabra tiene vocales.
  const palabras = texto.match(/\p{L}{3,}/gu) ?? [];
  const conVocal = palabras.filter((p) => /[aeiouáéíóúü]/i.test(p)).length;
  return palabras.length >= 30 && conVocal / palabras.length < 0.5;
}

export function textoIlegible(texto: string): boolean {
  const acentosDeMac = (texto.match(ACENTO_DE_MAC) ?? []).length;
  const controles = (texto.match(CONTROL) ?? []).length;
  return acentosDeMac >= 5 || controles >= 20;
}
