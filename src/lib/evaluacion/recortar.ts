/**
 * Corta un texto largo donde termina una oración, o al menos una palabra.
 *
 * El acta del caso de medicamentos (14/12/2026) decía «el comité debe decidir
 * si son s.» y «como tabletas (ej.»: cortes a tantos caracteres, o en el punto
 * de una abreviatura. Un acta se firma; no puede llevar frases a medias.
 */
const ABREVIATURA = /(?:^|[\s(«"])(?:ej|p|pág|págs|art|arts|num|núm|inc|lit|nro|no|sr|sra|dr|dra|ing|arq|abg|cta|cte|av|jr|etc|aprox|máx|mín|tab|cap|sol|susp?|iny)\.$/i;

/** Las oraciones de un texto, sin partir abreviaturas, siglas ni montos. */
export function oraciones(texto: string): string[] {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  const trozos = limpio.split(/(?<=[a-záéíóúñ0-9)\]»"%]{2}[.;])\s+(?=[A-ZÁÉÍÓÚÑ«(¿])/);
  const salida: string[] = [];
  for (const t of trozos) {
    const previa = salida[salida.length - 1];
    const abierto = previa !== undefined && (previa.match(/\(/g) ?? []).length > (previa.match(/\)/g) ?? []).length;
    if (previa !== undefined && (ABREVIATURA.test(previa) || abierto)) salida[salida.length - 1] = `${previa} ${t}`;
    else salida.push(t);
  }
  return salida;
}

export function recortar(texto: string, maximo: number): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (limpio.length <= maximo) return limpio;
  let corto = '';
  for (const o of oraciones(limpio)) {
    if (corto.length + o.length + 1 > maximo) break;
    corto = corto ? `${corto} ${o}` : o;
  }
  // Una primera oración más larga que el tope se corta en una palabra.
  return corto.length >= maximo * 0.3 ? corto : `${limpio.slice(0, maximo).replace(/[\s,;:(]+\S*$/, '')}…`;
}
