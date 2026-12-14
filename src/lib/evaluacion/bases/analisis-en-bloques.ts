/**
 * El análisis de una observación, por partes con subtítulo.
 *
 * César, documento 25 (14/12/2026): en cada resultado, «Por qué importa» y
 * la solicitud «deben fundamentarse de manera detallada, fundamentada y
 * explicativa como para un usuario que tienen conocimiento básico en la
 * norma de contrataciones», con un análisis como el del Pronunciamiento
 * N° 726-2026/OECE-DSAT.
 *
 * El análisis sigue siendo un solo texto, porque la persona lo edita en un
 * cuadro de texto («Editar propuesta») y así va al Word y al pliego. La
 * forma la da una convención sencilla: las partes se separan con una línea
 * en blanco y, si la primera línea es corta, es su subtítulo.
 *
 * Sin dependencias: lo usan la pantalla, el Word y el motor.
 */

export interface BloqueDeAnalisis {
  subtitulo?: string;
  texto: string;
}

const MAXIMO_DE_UN_SUBTITULO = 90;

export function bloquesDelAnalisis(analisis: string): BloqueDeAnalisis[] {
  return analisis
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const corte = p.indexOf('\n');
      const primera = corte < 0 ? '' : p.slice(0, corte).trim();
      // Un renglón que termina en punto es una oración, no un subtítulo.
      if (!primera || primera.length > MAXIMO_DE_UN_SUBTITULO || /[.;,:]$/.test(primera) || /^[•\-\d]/.test(primera)) return { texto: p };
      return { subtitulo: primera, texto: p.slice(corte + 1).trim() };
    });
}

export function unirBloques(bloques: BloqueDeAnalisis[]): string {
  return bloques
    .filter((b) => b.texto.trim())
    .map((b) => (b.subtitulo ? `${b.subtitulo}\n${b.texto.trim()}` : b.texto.trim()))
    .join('\n\n');
}

/** Para una celda o un párrafo de Word: el subtítulo en negrita. */
export function analisisParaWord(analisis: string): string {
  return bloquesDelAnalisis(analisis)
    .map((b) => (b.subtitulo ? `**${b.subtitulo}**\n${b.texto}` : b.texto))
    .join('\n');
}

/** La parte del derecho, para el «Sustento Jurídico» del pliego. */
const ES_DEL_DERECHO = /\bnorma|\bOECE\b|\bTribunal\b|bases est[áa]ndar/i;

export function separarHechosYDerecho(analisis: string): { hechos: BloqueDeAnalisis[]; derecho: BloqueDeAnalisis[] } {
  const bloques = bloquesDelAnalisis(analisis);
  const derecho = bloques.filter((b) => b.subtitulo && ES_DEL_DERECHO.test(b.subtitulo));
  return { hechos: bloques.filter((b) => !derecho.includes(b)), derecho };
}
