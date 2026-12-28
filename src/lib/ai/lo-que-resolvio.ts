/**
 * Lo que una resolución del Tribunal concluyó sobre un punto, y su parte
 * resolutiva, sacados del texto por código.
 *
 * POR QUÉ
 *
 * Probado el 27/12/2026 con «¿en qué resoluciones se analizó la omisión de la
 * declaración jurada…?»: el chat encontró las resoluciones y contó dos al
 * revés. De la N° 4708-2025-TCP-S1 dijo que ratificó la descalificación, y la
 * Sala la revocó; de la N° 9047-2026-TCP-S1, que la omisión del anexo impedía
 * calificar, y la Sala dijo que no bastaba para descalificar. Al modelo le
 * llegaba el motivo del comité o el alegato, que ocupan la primera mitad, y no
 * la conclusión. Con las frases de la decisión delante no tiene que deducirla.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { variantesDeTermino } from '@/lib/busqueda/todas-las-palabras';

export interface FilaDeResolucion {
  id: string;
  chunk_index: number;
  content: string;
}

export interface LoQueResolvio {
  /** Frases del Colegiado sobre el punto, en el orden del documento. */
  frases: string[];
  /** La parte resolutiva sin el nombre del procedimiento. */
  resolutiva: string | null;
  /** Los fragmentos donde están esas frases y la parte resolutiva. */
  ids: string[];
  /** Cuánto decide sobre el punto: ordena los casos. */
  puntos: number;
}

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');
const ENCABEZADO = /Tribunal de Contrataciones (?:P[úu]blicas|del Estado)\s+Resoluci[óo]n\s+N[º°.]*\s*[\w-]+(?:\s*-\s*\w+)*\s+P[áa]gina\s+\d+\s+de\s+\d+/gi;
const limpio = (t: string) => t.replace(/\s+/g, ' ').replace(ENCABEZADO, ' ').replace(/\s+/g, ' ');

const INICIO_DEL_ANALISIS = /AN[ÁA]LISIS\s+DE(?:L)?\s+(?:LOS\s+)?PUNTOS?\s+CONTROVERTIDOS?|(?:PRIMER|[ÚU]NICO)\s+PUNTO\s+CONTROVERTIDO\s*:/i;
const RESUELVE = /\b(?:LA\s+SALA\s+RESUELVE|SE\s+RESUELVE|RESUELVE\s*:)/;
const VOTO = /VOTO\s+(?:SINGULAR|EN\s+DISCORDIA|DIRIMENTE)|FUNDAMENTO\s+DE\s+VOTO/;

/** Habla una parte, o el Tribunal cuenta lo que dijo. */
const ALEGA =
  /\b(?:solicita|solicito|sostiene|sostuvo|senala que|senalo|refiere|refirio|manifiesta|manifesto|indica que|indico|alega|alego|argumenta|argumento|afirma|afirmo|precisa que|preciso que|agrega que|anade|cuestiona|cuestiono|a (?:su )?criterio (?:de la entidad|del comite|del impugnante)|segun (?:el|la) (?:impugnante|entidad|comite|adjudicatari)|el comite (?:de seleccion )?(?:concluyo|considero|determino|decidio|sustento|descalifico|senalo)|los evaluadores (?:concluyeron|consideraron))\b/;
const ANUNCIA = /\b(?:determinar si|corresponde (?:revisar|analizar|determinar|verificar|evaluar|remitir|traer|precisar)|es pertinente (?:remitir|traer|revisar))\b/;
const CONCLUYE =
  /\b(?:en consecuencia|por (?:lo )?tanto|por lo expuesto|en ese sentido|en esa medida|en el caso concreto|en el presente caso|este (?:colegiado|tribunal)|esta sala|se concluye|concluye que|corresponde|correspondia|no (?:resulta|impidio|impide|constituye|es)|carece de|queda acreditad|no se configura)\b/;
const CONSECUENCIA = /subsana|descalific|exigib|obligatori|no admi|admision|calificad|valida|incertidumbre|contenido esencial|motivacion|nulidad|suficiente|incumpl|no (?:se haya |ha |haya )?cumpli|forma de acreditacion/;
/** Vuelve a hablar el Tribunal. */
const COLEGIADO = /\b(?:este (?:colegiado|tribunal)|esta sala|la sala|el tribunal (?:advierte|concluye|considera)|al respecto|ahora bien|sobre el particular|en el presente caso|en el caso concreto)\b/;
const FALTA = /omisi|omiti|no (?:se )?(?:present|adjunt|inclu|acompan|incorpor)|falta de|ausencia|no fue (?:present|incorpor)/;

/** El número de anexo con que esta resolución llama a la figura: cambia en cada base. */
function anexoDeLaFigura(texto: string, nombres: string[]): string | null {
  const veces = new Map<string, number>();
  for (const m of texto.matchAll(/anexo n[^\w]{0,4}(\d{1,2})\b/g)) {
    const cerca = texto.slice(Math.max(0, m.index - 160), m.index + 160);
    if (nombres.some((n) => cerca.includes(n))) veces.set(m[1], (veces.get(m[1]) ?? 0) + 1);
  }
  return [...veces.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function parteResolutiva(filas: FilaDeResolucion[]): { texto: string; entero: string; id: string } | null {
  // Los fragmentos se solapan: el rótulo sale en dos, y en el primero cortado.
  const con = filas.filter((f) => RESUELVE.test(f.content)).map((f) => ({ f, t: limpio(f.content) }));
  if (!con.length) return null;
  const cola = ({ t }: { t: string }) => t.slice(t.search(RESUELVE)).replace(RESUELVE, '').replace(/^[\s:]+/, '');
  const mejor = con.sort((a, b) => cola(b).length - cola(a).length)[0];
  let texto = cola(mejor);
  const siguiente = filas.find((f) => f.chunk_index === mejor.f.chunk_index + 1);
  if (siguiente && !RESUELVE.test(siguiente.content)) {
    // El solape: lo que ya estaba al final de uno abre el siguiente.
    const sig = limpio(siguiente.content);
    const corte = sig.indexOf(texto.trim().slice(-40));
    texto += ` ${corte >= 0 ? sig.slice(corte + 40) : sig}`;
  }
  // Lo que sigue es trámite: la garantía, las comunicaciones y las firmas.
  const fin = texto.search(/\d+\.\s+(?:Devolver|Ejecutar)\s+la\s+garant|\d+\.\s+(?:Dar por agotada|Comunicar la presente|Disponer que la Entidad cumpla)|Declarar que la presente resoluci|Reg[íi]strese/i);
  if (fin > 80) {
    // Tras la garantía puede venir otra decisión: la N° 5550-2025-TCP-S2
    // declara improcedente el recurso, ejecuta la garantía y anula de oficio.
    const nulidad = texto.slice(fin).match(/\d+\.\s+Declarar\s+(?:de oficio\s+)?la\s+nulidad[^]{20,}?(?=\s\d+\.\s+[A-ZÁÉÍÓÚ]|$)/i)?.[0];
    texto = texto.slice(0, fin) + (nulidad ? ` ${nulidad}` : '');
  }
  texto = texto.replace(/[“"«][^”"»]{60,}[”"»]/g, '«…»').trim();
  return { texto: texto.length > 1100 ? `${texto.slice(0, 1100)}…` : texto, entero: texto, id: mejor.f.id };
}

export function loQueResolvio(filas: FilaDeResolucion[], figuras: string[]): LoQueResolvio {
  const nombres = figuras.flatMap((x) => variantesDeTermino(x).split('|')).map((v) => llano(v).trim()).filter(Boolean);
  const inicio = filas.findIndex((f) => INICIO_DEL_ANALISIS.test(f.content) && f.chunk_index > filas.length / 10);
  const analisis = filas.slice(inicio >= 0 ? inicio : Math.floor(filas.length / 3));
  const anexo = anexoDeLaFigura(llano(filas.map((f) => limpio(f.content)).join(' ')), nombres);
  const delAnexo = anexo ? new RegExp(`anexo n[^\\w]{0,4}${anexo}\\b`) : null;
  const nombra = (t: string) => nombres.some((n) => t.includes(n)) || (delAnexo?.test(t) ?? false);

  const vistas = new Set<string>();
  const frases: Array<{ texto: string; id: string; puntos: number; orden: number }> = [];
  // «El comité concluyó… Finalmente, no es susceptible de subsanación»: la
  // segunda frase sigue siendo del comité hasta el párrafo siguiente. De ahí
  // salió que la N° 4708-2025-TCP-S1 confirmaba lo que en verdad revocó.
  let habla: 'sala' | 'parte' = 'sala';
  let desdeLaFigura = 99;
  let orden = 0;
  recorrido: for (const f of analisis) {
    for (const cruda of limpio(f.content).split(/(?<=[.;])\s+(?=(?:\d{1,3}\.\s+)?[A-ZÁÉÍÓÚÑ¿«“"])/)) {
      if (VOTO.test(cruda) || RESUELVE.test(cruda)) break recorrido;
      const texto = cruda.trim();
      const t = llano(texto);
      // El solape repite frases, y a veces cortadas por delante.
      if (ALEGA.test(t)) habla = 'parte';
      else if (COLEGIADO.test(t)) habla = 'sala';
      const deParte = habla === 'parte';
      if (/(?:^|\s)\d{1,3}\.$/.test(t)) habla = 'sala';
      const clave = t.slice(-90);
      if (t.length < 50 || vistas.has(clave)) continue;
      vistas.add(clave);
      orden++;
      const directa = nombra(t);
      desdeLaFigura = directa ? 0 : desdeLaFigura + 1;
      const remite = desdeLaFigura <= 3 && /\b(?:dicho|referido|citado|mencionado|aludido) (?:anexo|documento)|dicha (?:omision|declaracion|exigencia|finalidad|transformacion)/.test(t);
      if (!(directa || remite) || !CONCLUYE.test(t) || deParte || ANUNCIA.test(t)) continue;
      const puntos = (directa ? 2 : 0) + (FALTA.test(t) ? 3 : 0) + (CONSECUENCIA.test(t) ? 3 : 0) + (/\b(?:en consecuencia|por (?:lo )?tanto|por lo expuesto|se concluye|concluye)\b/.test(t) ? 2 : 0);
      if (puntos >= 5) frases.push({ texto, id: f.id, puntos, orden });
    }
  }
  const mejores = [...frases].sort((a, b) => b.puntos - a.puntos || b.orden - a.orden).slice(0, 4).sort((a, b) => a.orden - b.orden);
  const resolutiva = parteResolutiva(filas);
  return {
    // Se recorta por el medio: lo que se decide suele estar al final de la frase.
    frases: mejores.map((x) => (x.texto.length > 600 ? `${x.texto.slice(0, 200)} (…) ${x.texto.slice(-380)}` : x.texto)),
    resolutiva: resolutiva?.texto ?? null,
    ids: [...new Set([...mejores.map((x) => x.id), ...(resolutiva ? [resolutiva.id] : [])])],
    puntos: mejores.length ? Math.max(...mejores.map((x) => x.puntos)) : 0,
  };
}

/**
 * Qué posición tomó sobre lo que faltaba. Solo cuando sus palabras lo dicen: lo
 * demás queda sin clasificar y el modelo lo cuenta por sus frases.
 */
export function posicionSobreLaOmision(r: LoQueResolvio): 'salva' | 'no_salva' | null {
  // La última conclusión manda: antes se plantea, después se decide.
  for (const cruda of [...r.frases].reverse()) {
    const t = llano(cruda);
    if (!FALTA.test(t) && !/subsan/.test(t)) continue;
    if (/insubsanable|\bno (?:es|son|resulta|resultan|era|seria|cabe|corresponde|procede|admite|contemplan?|preven?|permiten?)\b[^.]{0,70}subsan|no (?:se haya |ha |haya )?cumpli\w* (?:integramente )?(?:con )?(?:la|el|lo) (?:forma|requisito|exig)/.test(t)) return 'no_salva';
    if (/(?:es|era|resulta|resultaba|son|defectos? formal\w*|error material) (?:un aspecto )?(?:subsanable|susceptibles? de subsan)|(?:oportunidad|plazo)[^.]{0,80}subsan|debio (?:requerir|solicitar|otorgar)[^.]{0,60}subsan|no (?:resulta suficiente|es suficiente|puede sustentar|constituye (?:un )?motivo)|no (?:resulta|resultaba|era|es) (?:exigible|obligatori)/.test(t)) return 'salva';
  }
  return null;
}

/** Lo resuelto, como va bajo el nombre de cada resolución en el aviso al modelo. */
export function citarLoResuelto(r: LoQueResolvio): string {
  const punto = r.frases.length
    ? `\n      Lo que concluyó el Tribunal sobre el punto: ${r.frases.map((x) => `«${x}»`).join(' ')}`
    : '\n      No se halló una conclusión del Tribunal sobre este punto. No le atribuyas ninguna: di que la resolución lo menciona y quién lo planteó.';
  return `${punto}${r.resolutiva ? `\n      Parte resolutiva: «${r.resolutiva}»` : ''}`;
}

/**
 * La parte resolutiva en pocas palabras: qué se declaró y cada decisión, sin
 * el nombre del procedimiento.
 */
export function resumirResolutiva(texto: string): string {
  const cabeza = texto.match(/Declarar[^,;:]{0,80}recursos?[^,;]{0,160}/i)?.[0] ?? texto.replace(/^\d+\.\s*/, '').slice(0, 260);
  const resto = texto.slice(texto.indexOf(cabeza) + cabeza.length);
  const extremos = resto.split(/\s\d\.\d+\.?\s/)[0].match(/\b(?:in)?fundado\s+(?:en|respecto|únicamente)[^]{10,420}/i)?.[0];
  const puntos = (texto.match(/\s\d\.\d+\.?\s+[A-ZÁÉÍÓÚ][^]*?(?=\s\d\.\d+\.?\s|\s\d+\.\s+[A-ZÁÉÍÓÚ]|$)/g) ?? []).map((p) => p.trim());
  const corto = (t: string, n: number) => (t.length > n ? `${t.slice(0, n)}…` : t);
  // Varios recursos en una misma resolución: cada uno con su resultado.
  const otros = [...resto.matchAll(/Declarar[^,;:]{0,80}recursos?[^,;]{0,160}/gi)].map((m) => m[0]).slice(0, 3);
  const nulidad = resto.match(/Declarar\s+(?:de oficio\s+)?la\s+nulidad[^]*/i)?.[0];
  return [corto(cabeza, 260), ...otros.map((o) => corto(o, 220)), ...(extremos ? [corto(extremos, 320)] : []), ...puntos.slice(0, 4).map((p) => corto(p, 190)), ...(puntos.length > 4 ? ['(siguen otras decisiones)'] : []), ...(nulidad ? [corto(nulidad, 220)] : [])].join(' | ').replace(/\s+/g, ' ');
}

const TOPE_DE_RESOLUTIVAS = 10;

/**
 * La parte resolutiva de las resoluciones que el modelo tiene entre sus
 * fuentes, en dos consultas cortas para todas.
 *
 * El 17/12/2026 el chat citó la N° 3688-2026-TCP-S6 diciendo que la Sala
 * confirmó una descalificación; la Sala la revocó. Esa vez pidieron una
 * resolución, pero cualquier respuesta que cite una puede contarla al revés si
 * solo le llegó el fragmento con el motivo del comité.
 */
export async function resolutivasDe(db: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  const pedidos = [...new Set(ids)].slice(0, TOPE_DE_RESOLUTIVAS);
  const salida = new Map<string, string>();
  if (!pedidos.length) return salida;
  const { data, error } = await db.from('normative_chunks').select('id, document_id, chunk_index, content').in('document_id', pedidos).like('content', '%RESUELVE%').order('chunk_index');
  if (error) throw new Error(error.message);
  const filas = (data ?? []) as Array<FilaDeResolucion & { document_id: string }>;
  // La decisión suele seguir en el fragmento siguiente.
  const ultimos = pedidos.flatMap((id) => filas.filter((f) => f.document_id === id).slice(-1));
  if (ultimos.length) {
    const mas = await db.from('normative_chunks').select('id, document_id, chunk_index, content').or(ultimos.map((f) => `and(document_id.eq.${f.document_id},chunk_index.eq.${f.chunk_index + 1})`).join(','));
    if (mas.error) throw new Error(mas.error.message);
    filas.push(...((mas.data ?? []) as typeof filas));
  }
  for (const id of pedidos) {
    const r = parteResolutiva(filas.filter((f) => f.document_id === id));
    // Cortada tras el rótulo no dice nada: mejor ninguna.
    if (r && r.texto.length > 60) salida.set(id, resumirResolutiva(r.entero));
  }
  return salida;
}

export function avisoDeResolutivas(lista: Array<{ numero: string; fuentes: number[]; resolutiva: string }>): string {
  if (!lista.length) return '';
  return `\n\nQUÉ SE RESOLVIÓ EN CADA RESOLUCIÓN QUE TIENES ENTRE TUS FUENTES (copiado de su parte resolutiva):\n${lista
    .map((x) => `  - ${x.numero} ${x.fuentes.slice(0, 3).map((n) => `[${n}]`).join(' ')}: «${x.resolutiva}»`)
    .join('\n')}\nNo hace falta citarlas todas. Pero si dices que el Tribunal confirmó, revocó, admitió, descalificó o anuló algo, tiene que coincidir con esta lista: los fragmentos suelen traer el motivo del comité o el alegato de una parte, que la Sala pudo rechazar. La lista resuelve el recurso entero; si no dice qué pasó con el punto de la pregunta y el fragmento tampoco muestra a la Sala decidiéndolo, cuéntalo como lo que se discutió y no como lo que se resolvió.`;
}
