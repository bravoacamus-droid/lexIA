/**
 * Quita los caracteres de control que llegan al pegar desde Word.
 *
 * PostgreSQL NO admite \u0000 en jsonb: rechaza la fila entera con
 * "unsupported Unicode escape sequence". El resto de controles no
 * rompen la base pero ensucian el Word exportado. Es la misma clase de
 * fallo que ya obligó a limpiar el texto de los PDF en la ingesta.
 *
 * Se conservan el salto de línea y el tabulador, que sí son
 * significativos en los apartados redactados.
 */
export function limpiarTexto(v: string): string {
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

/** Lo mismo, en todos los textos de un objeto. */
export function limpiarProfundo<T>(v: T): T {
  if (typeof v === 'string') return limpiarTexto(v) as T;
  if (Array.isArray(v)) return v.map(limpiarProfundo) as T;
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, limpiarProfundo(x)])) as T;
  }
  return v;
}
