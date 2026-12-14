/**
 * El texto transcrito sin marcas de formato.
 *
 * El modelo a veces transcribe en Markdown: «**CAPÍTULO II** **DEL
 * PROCEDIMIENTO DE SELECCIÓN**», con saltos «<br>» dentro de las tablas.
 * El código que busca rótulos no los reconocía, y en unas bases de Vaso de
 * Leche el Capítulo II y la proforma se quedaban sin revisar (14/12/2026).
 */
export function sinMarcado(texto: string): string {
  return texto
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?(?:math|b|strong|u|i|em|sup|sub)>/gi, '')
    .replace(/\*\*/g, '')
    .replace(/^[ \t]*#{1,6}[ \t]+(?=\S)/gm, '');
}
