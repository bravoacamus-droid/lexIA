/**
 * De un pronunciamiento, lo que dijo el OECE y lo que decidió.
 *
 * Un pronunciamiento copia primero, entre comillas y a lo largo de páginas,
 * lo que alega el participante y lo que contesta la Entidad; el análisis del
 * OECE viene después y acaba en «ha decidido ACOGER / NO ACOGER / ACOGER
 * PARCIALMENTE». La búsqueda trae el fragmento que más se parece a la
 * pregunta, que suele ser el alegato.
 *
 * El 28/12/2026, al probar la redacción de una observación contra la
 * antigüedad de unas camionetas, la IA citó el Pronunciamiento
 * N° 301-2025/OECE-DSAT con lo que alegaba el participante. El OECE había
 * decidido no acoger ese pedido: el escrito citaba en su favor un documento
 * que lo contradecía.
 */
export type DecisionDelOece = 'acoge' | 'acoge_parcialmente' | 'no_acoge' | 'de_oficio';

export const TEXTO_DE_LA_DECISION: Record<DecisionDelOece, string> = {
  acoge: 'ACOGIÓ el cuestionamiento del participante',
  acoge_parcialmente: 'ACOGIÓ EN PARTE el cuestionamiento del participante',
  no_acoge: 'NO ACOGIÓ el cuestionamiento del participante',
  de_oficio: 'lo revisó de oficio',
};

export interface FragmentoDePronunciamiento {
  id: string;
  chunk_index: number;
  content: string;
}

const DECISION = /ha(?:n)?\s+decidido\s+(?:lo\s+siguiente:?\s+)?(NO\s+)?ACOGER(\s+PARCIALMENTE)?/gi;
/** Donde acaba una transcripción larga: «(…)”», con lo que se suele añadir. */
const FIN_DE_LO_COPIADO = /(?:\(\s*(?:…|\.{3,}|\.{2}…?)\s*\)|[.;:])\s*[”"]\s*\)?\.?\s*(?:\(?\s*El (?:subrayado|resaltado)[^.]{0,60}(?:agregado|nuestro)s?\.?\s*\)?)?/gi;
/** Lo que cuentan las partes fuera de las comillas. */
const HABLA_UNA_PARTE = /\b(?:el|la|los) (?:participante|recurrente|postor|solicitante|Entidad(?: contratante)?|área usuaria)[^.]{0,120}\b(?:señal[óa]|indic[óa]|precis[óa]|sostiene|sostuvo|cuestion[óa]|solicit[óa]|manifest[óa]|refiri[óo]|argument[óa]|alega|alegó)\b/i;

const HABLA_EL_OECE = /\b(?:al respecto|sobre el particular|cabe (?:precisar|señalar|indicar)|corresponde (?:precisar|señalar|indicar)|este Organismo Técnico|en ese sentido)\b/i;

const TOPE = 1300;

/** El final de un texto, desde el principio de una frase. */
function cola(t: string): string {
  if (t.length <= TOPE) return t;
  const c = t.slice(-TOPE);
  const i = c.search(/[.;]\s+(?=[A-ZÁÉÍÓÚÑ])/);
  return i >= 0 && i < TOPE / 2 ? c.slice(i + 1).trim() : `…${c.replace(/^\S*\s+/, '')}`;
}

/**
 * Lo que dijo el OECE sobre el cuestionamiento al que pertenece el
 * fragmento, o `null` si no se puede saber: entonces no se cita.
 */
export function loQueDijoElOece(filas: FragmentoDePronunciamiento[], idDelFragmento: string): { decision: DecisionDelOece; texto: string } | null {
  const orden = [...filas].sort((a, b) => a.chunk_index - b.chunk_index);
  let desde = -1;
  let texto = '';
  for (const f of orden) {
    if (f.id === idDelFragmento) desde = texto.length;
    texto += `${f.content.replace(/\s+/g, ' ').trim()} `;
  }
  if (desde < 0) return null;
  const propio = orden.find((f) => f.id === idDelFragmento)!.content.replace(/\s+/g, ' ').trim();
  const decisiones = [...texto.matchAll(DECISION)];
  if (!decisiones.length) return null;

  const deOficio = texto.search(/ASPECTOS\s+REVISADOS\s+DE\s+OFICIO/);
  // La que cierra el cuestionamiento: la primera desde el fragmento.
  const i = decisiones.findIndex((m) => m.index! >= desde);
  if (i < 0 || (deOficio >= 0 && desde > deOficio)) {
    if (deOficio < 0 || desde < deOficio) return null;
    // La mitad de esos fragmentos solo transcribe las bases revisadas.
    if (HABLA_UNA_PARTE.test(propio) || !HABLA_EL_OECE.test(propio)) return null;
    return { decision: 'de_oficio', texto: propio.slice(0, TOPE) };
  }
  const m = decisiones[i];
  // Los fragmentos se solapan: la misma decisión puede venir dos veces seguidas.
  let j = i - 1;
  while (j >= 0 && m.index! - decisiones[j].index! < 900) j--;
  const anterior = j >= 0 ? decisiones[j].index! + decisiones[j][0].length : 0;
  const tramo = texto.slice(anterior, m.index! + m[0].length);
  const finales = [...tramo.matchAll(FIN_DE_LO_COPIADO)];
  const ultimo = finales[finales.length - 1];
  const analisis = tramo.slice(ultimo ? ultimo.index! + ultimo[0].length : 0).trim();
  if (analisis.length < 200) return null;
  return { decision: m[1] ? 'no_acoge' : m[2] ? 'acoge_parcialmente' : 'acoge', texto: cola(analisis) };
}
