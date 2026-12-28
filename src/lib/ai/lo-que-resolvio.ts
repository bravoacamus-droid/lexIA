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
  /**
   * `false`: el análisis de la Sala ni nombra el punto; solo está en lo que
   * alegaron las partes. En la N° 7259-2025-TCP-S3 se apeló también por el
   * certificado de aceptabilidad, la Sala falló por el plan HACCP y el chat
   * dijo que la razón había sido el certificado (28/12/2026).
   */
  trata: boolean;
  /** La frase en que la Sala dice por qué decidió así el punto, y su fragmento. */
  motivo?: { texto: string; id: string } | null;
  /** Las frases cierran el tramo del factor, pero no lo nombran. */
  porCierre?: boolean;
  /** El fragmento con más conclusiones de la Sala sobre el punto. */
  idDeLaConclusion?: string | null;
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
  /\b(?:solicita|solicito|sostiene|sostuvo|senala que|senalo|refiere|refirio|manifiesta|manifesto|indica que|indico|alega|alego|argumenta|argumento|afirma|afirmo|ha(?:n)? (?:senalado|sostenido|indicado|manifestado|alegado|referido|precisado|argumentado|afirmado|cuestionado)|precisa que|preciso que|agrega que|anade|cuestiona|cuestiono|a (?:su )?criterio (?:de la entidad|del comite|del impugnante)|la entidad (?:contratante )?(?:expreso|informo|reconoc|concluyo|ha dado cuenta)|segun (?:lo indicado por la propia entidad|(?:el|la) (?:impugnante|entidad|comite|adjudicatari))|el comite (?:de seleccion )?(?:concluyo|considero|determino|decidio|sustento|descalifico|senalo)|los evaluadores (?:concluyeron|consideraron))\b/;
const ANUNCIA = /\b(?:determinar si|corresponde (?:revisar|analizar|determinar|verificar|evaluar|remitir(?:nos|se)?|traer|precisar)|es pertinente (?:remitir(?:nos|se)?|traer|revisar))\b/;
const CONCLUYE =
  /\b(?:en consecuencia|por (?:lo )?tanto|por lo expuesto|en ese sentido|en esa medida|en el caso concreto|en el presente caso|este (?:colegiado|tribunal)|esta sala|se concluye|concluye que|corresponde|correspondia|no (?:resulta|impidio|impide|constituye|es)|carece de|queda acreditad|no se configura)\b/;
const CONSECUENCIA = /subsana|descalific|exigib|obligatori|no admi|admision|calificad|valida|incertidumbre|contenido esencial|motivacion|nulidad|suficiente|incumpl|no (?:se haya |ha |haya )?cumpl[ie]|no (?:se encuentra|esta) acreditad|forma de acreditacion/;
/** La frase dice por qué, y no solo qué. */
const POR_QUE = /\b(?:toda vez que|debido a|en la medida (?:en )?que|dado que|ya que|puesto que|en tanto|en vista (?:de )?que|al no|al haber|basad[ao] en|sino que|no (?:se encuentra|esta) acreditad|no fue previst|por cuanto)\b/;
/** Más lejos, la conclusión ya puede ser de otra cosa. */
const CERCA_DEL_FACTOR = 30;
/** Así empieza la conclusión de un punto, aunque no lo nombre. */
const CIERRA_EL_PUNTO = /^(?:\d{1,3}\. )?(?:en consecuencia|por (?:lo )?tanto|por lo expuesto|en conclusion|en tal sentido|de lo expuesto|estando a lo expuesto)\b/;
/** Lo que cierra el recurso y no el punto. */
const DE_TRAMITE = /garantia|por estos fundamentos|no se advierte la concurrencia|causal(?:es)? de improcedencia|agotad[ao] la via|puntos? controvertidos?/;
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

/**
 * Lo que va antes del voto en discordia o singular. 523 resoluciones lo traen
 * al final, a veces más largo que la propia resolución, y dice lo que quería el
 * vocal que perdió: en la N° 7259-2025-TCP-S3 la Sala declaró fundado el
 * recurso y revocó la buena pro, y el voto, infundado. El chat contó el voto.
 */
export function antesDelVoto<T extends { chunk_index: number; content: string }>(filas: T[]): T[] {
  const orden = [...filas].sort((a, b) => a.chunk_index - b.chunk_index);
  const k = orden.findIndex((f) => VOTO.test(f.content));
  if (k < 0) return orden;
  return [...orden.slice(0, k), { ...orden[k], content: orden[k].content.slice(0, orden[k].content.search(VOTO)) }];
}

/**
 * A 363 resoluciones de 18 328 les falta el rótulo «LA SALA RESUELVE» en el
 * texto cargado. Se busca su primer numeral al final. Si el texto habla de un
 * voto y no se ve dónde empieza, mejor ninguna.
 */
const PRIMER_NUMERAL = /(?:^|\s)1\s?[.)]{0,2}\s*(?=(?:Declarar|Sancionar|Imponer|No ha lugar|Rectificar|Revocar|Confirmar|Disponer)\b)/i;
function sinRotulo(filas: FilaDeResolucion[], conVoto: boolean): { f: FilaDeResolucion; t: string; i: number } | null {
  const ultimo = Math.max(-1, ...filas.map((f) => f.chunk_index));
  const cierre = filas.filter((f) => f.chunk_index >= ultimo - 6);
  if (!conVoto && cierre.some((f) => /presente\s+voto|voto\s+en\s+discordia|por\s+mayor[íi]a/i.test(f.content))) return null;
  // El que más texto trae detrás del numeral: los fragmentos se solapan.
  return (
    cierre
      .map((f) => ({ f, t: limpio(f.content) }))
      .map((x) => ({ ...x, i: x.t.search(PRIMER_NUMERAL) }))
      .filter((x) => x.i >= 0 && x.t.length - x.i > 60)
      .sort((a, b) => b.t.length - b.i - (a.t.length - a.i))[0] ?? null
  );
}

function parteResolutiva(todas: FilaDeResolucion[]): { texto: string; entero: string; id: string } | null {
  const filas = antesDelVoto(todas);
  const conVoto = todas.some((f) => VOTO.test(f.content));
  // Los fragmentos se solapan: el rótulo sale en dos, y en el primero cortado.
  const con = filas.filter((f) => RESUELVE.test(f.content)).map((f) => ({ f, t: limpio(f.content) }));
  const cola = ({ t }: { t: string }) => t.slice(t.search(RESUELVE)).replace(RESUELVE, '').replace(/^[\s:]+/, '');
  const otra = con.length ? null : sinRotulo(filas, conVoto);
  if (!con.length && !otra) return null;
  const mejor = otra ?? con.sort((a, b) => cola(b).length - cola(a).length)[0];
  let texto = otra ? otra.t.slice(otra.i).trim() : cola(mejor);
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

/**
 * `porPunto`: si el punto controvertido trata de la figura, valen también las
 * conclusiones que lo cierran sin volver a nombrarla («corresponde declarar
 * infundada la pretensión en este extremo»).
 */
export function loQueResolvio(filas: FilaDeResolucion[], figuras: string[], porPunto = false, tambien: string[] = []): LoQueResolvio {
  const nombres = figuras.flatMap((x) => variantesDeTermino(x).split('|')).map((v) => llano(v).trim()).filter(Boolean);
  const inicio = filas.findIndex((f) => INICIO_DEL_ANALISIS.test(f.content) && f.chunk_index > filas.length / 10);
  const analisis = filas.slice(inicio >= 0 ? inicio : Math.floor(filas.length / 3));
  const anexo = anexoDeLaFigura(llano(filas.map((f) => limpio(f.content)).join(' ')), nombres);
  const delAnexo = anexo ? new RegExp(`anexo n[^\\w]{0,4}${anexo}\\b`) : null;
  const nombra = (t: string) => nombres.some((n) => t.includes(n)) || (delAnexo?.test(t) ?? false);

  // Solo se afirma que no lo trata si se ve dónde empieza el análisis.
  const otros = tambien.flatMap((x) => variantesDeTermino(x).split('|')).map((v) => llano(v).trim()).filter(Boolean);
  const delAnalisis = antesDelVoto(analisis).map((f, k) => llano(limpio(k === 0 && inicio >= 0 ? f.content.slice(f.content.search(INICIO_DEL_ANALISIS)) : f.content)));
  // «Entrevista» es una palabra corriente: salía en casos de documentos falsos,
  // por las que se hicieron para verificarlos (28/12/2026). Ahí hace falta que
  // se hable del factor o de su puntaje. A los de nombre propio no se les pide:
  // la N° 9711-2026-TCP-S3 trata la infraestructura estratégica sin decirlo.
  const corriente = porPunto && !!figuras[0] && !/\s/.test(figuras[0].trim());
  const comoFactor = (t: string) =>
    nombres.some((n) => {
      for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + n.length)) if (/\bfactor|puntaje|\bpuntos\b(?! controvertid)|requisitos? de calificacion/.test(t.slice(Math.max(0, i - 220), i + 220))) return true;
      return false;
    });
  const trata = corriente ? delAnalisis.some(comoFactor) : inicio < 0 || delAnalisis.some((t) => nombra(t) || otros.some((n) => t.includes(n)));

  const vistas = new Set<string>();
  const frases: Array<{ texto: string; id: string; puntos: number; orden: number }> = [];
  // La Sala cierra el punto sin volver a nombrar el factor: «En consecuencia, la
  // precisión consignada en el certificado no implica el incumplimiento…». Sin
  // esto, de la N° 3269-2026-TCP-S6 solo quedaba el alegato, y el chat la citó a
  // favor de lo que la Sala rechazó (28/12/2026). Se usa si no hay otra cosa.
  const deCierre: typeof frases = [];
  /** Frases desde la última vez que se nombró el factor en este punto. */
  let trasElFactor = Infinity;
  // «El comité concluyó… Finalmente, no es susceptible de subsanación»: la
  // segunda frase sigue siendo del comité hasta el párrafo siguiente. De ahí
  // salió que la N° 4708-2025-TCP-S1 confirmaba lo que en verdad revocó.
  let habla: 'sala' | 'parte' = 'sala';
  let desdeLaFigura = 99;
  let enSuPunto = false;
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
      // El título sale dos veces: en la lista de puntos y donde se resuelve.
      if (/puntos? controvertidos?\s*:/.test(t)) {
        enSuPunto = porPunto && nombra(t);
        trasElFactor = enSuPunto ? 0 : Infinity;
        if (enSuPunto) habla = 'sala';
        continue;
      }
      // …o con el número del párrafo siguiente pegado al final.
      const clave = t.replace(/\s\d{1,3}\.$/, '').slice(-90);
      if (t.length < 50 || vistas.has(clave)) continue;
      vistas.add(clave);
      orden++;
      const directa = nombra(t);
      // «Entrevista» también sale en un caso de documentos falsos: hace falta que se hable del factor.
      trasElFactor = porPunto && directa && /\bfactor|puntaje|\bpuntos\b/.test(t) ? 0 : trasElFactor + 1;
      if (trasElFactor <= CERCA_DEL_FACTOR && !deParte && !ANUNCIA.test(t.slice(0, 160)) && CIERRA_EL_PUNTO.test(t) && !DE_TRAMITE.test(t)) deCierre.push({ texto, id: f.id, puntos: 5, orden });
      const cierra = enSuPunto && /\b(?:por lo expuesto|en consecuencia|por (?:lo )?tanto|estando a lo expuesto|en ese sentido|en atencion a lo expuesto)\b/.test(t) && /(?:in)?fundad|acog|ampara|desestima|otorga|asigna|puntaje|puntos|revoca|confirma|ratifica|cumpl|acredita/.test(t);
      desdeLaFigura = directa ? 0 : desdeLaFigura + 1;
      const remite = desdeLaFigura <= 3 && /\b(?:dicho|referido|citado|mencionado|aludido) (?:anexo|documento)|dicha (?:omision|declaracion|exigencia|finalidad|transformacion)/.test(t);
      if (!(directa || remite || cierra) || !CONCLUYE.test(t) || deParte || ANUNCIA.test(t)) continue;
      // «Corresponde descontar diez puntos por el factor…»: en un factor, eso es lo resuelto.
      const mueve = porPunto && directa && /\bpuntos?\b|puntaje/.test(t) && /descont|otorgar|retir|asign|revoca|confirma|restar|manten/.test(t);
      const puntos = (cierra || mueve ? 4 : 0) + (directa ? 2 : 0) + (FALTA.test(t) ? 3 : 0) + (CONSECUENCIA.test(t) ? 3 : 0) + (/\b(?:en consecuencia|por (?:lo )?tanto|por lo expuesto|se concluye|concluye)\b/.test(t) ? 2 : 0);
      if (puntos >= 5) frases.push({ texto, id: f.id, puntos, orden });
    }
  }
  const mejores = frases.length
    ? [...frases].sort((a, b) => b.puntos - a.puntos || b.orden - a.orden).slice(0, 4).sort((a, b) => a.orden - b.orden)
    : deCierre.slice(-3);
  const resolutiva = parteResolutiva(filas);
  // El motivo: la conclusión que dice por qué. Las que cierran el tramo sin
  // nombrar el punto no valen para ponerlas en boca de la Sala sobre él.
  const conPorQue = trata ? frases.filter((x) => POR_QUE.test(llano(x.texto))).sort((a, b) => b.puntos - a.puntos || b.orden - a.orden)[0] : undefined;
  return {
    motivo: conPorQue ? { texto: recortarMotivo(conPorQue.texto), id: conPorQue.id } : null,
    // Se recorta por el medio: lo que se decide suele estar al final de la frase.
    frases: mejores.map((x) => (x.texto.length > 600 ? `${x.texto.slice(0, 200)} (…) ${x.texto.slice(-380)}` : x.texto)),
    resolutiva: resolutiva?.texto ?? null,
    trata,
    porCierre: !frases.length && mejores.length > 0,
    idDeLaConclusion: [...mejores].reverse().sort((a, b) => mejores.filter((x) => x.id === b.id).length - mejores.filter((x) => x.id === a.id).length)[0]?.id ?? null,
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
/**
 * El fallo salía bien y el motivo no: de la N° 4961-2025-TCP-S4 el chat dijo que
 * faltaba el certificado de aceptabilidad, y era el microbiológico; de la N°
 * 4187-2026-TCP-S1, que lo decidió una nota del certificado, y fue que el emisor
 * no estaba acreditado (28/12/2026).
 */
export const MOTIVO_TEXTUAL =
  ' El MOTIVO de cada resolución es el de esas frases: no cambies el nombre del documento, de la prueba o de quien incumplió. La frase textual la añade la aplicación junto a cada resolución, así que no la copies ni escribas «En palabras de la Sala». Si en el análisis o en la conclusión sacas una regla de esas resoluciones, que sea la de esas frases y no una más amplia; si dos parecen opuestas, di qué hecho las distingue.';

export function citarLoResuelto(r: LoQueResolvio): string {
  if (!r.trata) return '\n      LA SALA NO DECIDIÓ ESTE PUNTO: solo aparece en lo que alegaron las partes, y el recurso se resolvió por otro motivo. No la presentes como un caso sobre este punto ni digas que se resolvió por él.';
  const punto = r.frases.length && r.porCierre
    ? `\n      Así cerró la Sala el tramo donde trata este factor, sin nombrarlo: ${r.frases.map((x) => `«${x}»`).join(' ')} Es lo que decidió la Sala, no una parte. Comprueba en el fragmento que se refiera a este punto; si es de otro, no se lo atribuyas.`
    : r.frases.length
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

/** Mejor decirlo que callar: sin aviso, el modelo tomó por fallo lo que alegó una parte. */
export const NO_LEIDA = 'NO SE PUDO LEER su parte resolutiva. No digas qué resolvió: cuenta solo lo que se discutía, salvo que el fragmento muestre a la Sala decidiéndolo.';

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
  // Las que no traen el rótulo se leen enteras: hay que ver si traen un voto.
  await Promise.all(
    pedidos
      .filter((id) => !filas.some((f) => f.document_id === id))
      .map(async (id) => {
        const r = await db.from('normative_chunks').select('id, document_id, chunk_index, content').eq('document_id', id).order('chunk_index').limit(200);
        if (!r.error) filas.push(...((r.data ?? []) as typeof filas));
      }),
  );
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
    else salida.set(id, NO_LEIDA);
  }
  return salida;
}

export function avisoDeResolutivas(lista: Array<{ numero: string; fuentes: number[]; resolutiva: string }>): string {
  if (!lista.length) return '';
  return `\n\nQUÉ SE RESOLVIÓ EN CADA RESOLUCIÓN QUE TIENES ENTRE TUS FUENTES (copiado de su parte resolutiva):\n${lista
    .map((x) => `  - ${x.numero} ${x.fuentes.slice(0, 3).map((n) => `[${n}]`).join(' ')}: ${x.resolutiva === NO_LEIDA ? NO_LEIDA : `«${x.resolutiva}»`}`)
    .join('\n')}\nNo hace falta citarlas todas. Pero si dices que el Tribunal confirmó, revocó, admitió, descalificó o anuló algo, tiene que coincidir con esta lista: los fragmentos suelen traer el motivo del comité o el alegato de una parte, que la Sala pudo rechazar. La lista resuelve el recurso entero; si no dice qué pasó con el punto de la pregunta y el fragmento tampoco muestra a la Sala decidiéndolo, cuéntalo como lo que se discutió y no como lo que se resolvió.`;
}

/** De esos fragmentos, los que salen del voto de un vocal: id → qué voto es. */
export async function fragmentosDeVoto(db: SupabaseClient, lista: Array<{ document_id: string; chunk_id: string }>): Promise<Map<string, string>> {
  const salida = new Map<string, string>();
  if (!lista.length) return salida;
  const { data, error } = await db
    .from('normative_chunks')
    .select('document_id, chunk_index, content')
    .in('document_id', [...new Set(lista.map((f) => f.document_id))])
    .or('content.like.%VOTO%EN%DISCORDIA%,content.like.%VOTO%SINGULAR%');
  if (error) throw new Error(error.message);
  const desde = new Map<string, { i: number; voto: string }>();
  for (const f of (data ?? []) as Array<{ document_id: string; chunk_index: number; content: string }>) {
    const m = f.content.match(VOTO);
    if (m && f.chunk_index < (desde.get(f.document_id)?.i ?? Infinity)) desde.set(f.document_id, { i: f.chunk_index, voto: m[0].replace(/\s+/g, ' ').toLowerCase() });
  }
  const dudosos = lista.filter((f) => desde.has(f.document_id));
  if (!dudosos.length) return salida;
  const r = await db.from('normative_chunks').select('id, chunk_index').in('id', dudosos.map((f) => f.chunk_id));
  if (r.error) throw new Error(r.error.message);
  const indice = new Map(((r.data ?? []) as Array<{ id: string; chunk_index: number }>).map((x) => [x.id, x.chunk_index]));
  // El fragmento donde empieza trae también el final de la resolución.
  for (const f of dudosos) if ((indice.get(f.chunk_id) ?? -1) > desde.get(f.document_id)!.i) salida.set(f.chunk_id, desde.get(f.document_id)!.voto);
  return salida;
}

/**
 * Los precedentes sin los votos de los vocales: el evaluador los citaba como
 * criterio del Tribunal. Si no se puede comprobar, quedan como vinieron.
 */
export async function sinVotos<T>(db: SupabaseClient, lista: T[], de: (f: T) => { document_id?: string | null; chunk_id?: string | null; tipo: string }): Promise<T[]> {
  const suyos = lista.map(de).flatMap((x) => (x.tipo === 'resolucion_tce' && x.document_id && x.chunk_id ? [{ document_id: x.document_id, chunk_id: x.chunk_id }] : []));
  const votos = await fragmentosDeVoto(db, suyos).catch((e: Error) => {
    console.error('[votos] no comprobados:', e.message);
    return new Map<string, string>();
  });
  return votos.size ? lista.filter((f) => !votos.has(de(f).chunk_id ?? '')) : lista;
}

/** El fragmento con el motivo o, si no lo hay, con la conclusión. */
export const delQueConcluye = <F extends { id: string }>(r: LoQueResolvio, filas: F[]): F | undefined =>
  r.frases.length ? filas.find((x) => x.id === (r.motivo?.id ?? r.idDeLaConclusion)) : undefined;

/** Quien pregunta por los votos sí los quiere leer. */
export const pideLosVotos = (pregunta: string) => /\bvotos?\b|en discordia|dirimente/i.test(pregunta);

/**
 * Lo que queda entre las fuentes es lo que resolvió la Sala: fuera los votos
 * y, si se pregunta por un factor, las resoluciones cuyo análisis no lo trata.
 *
 * Al modelo ya se le avisaba y no bastó: el 28/12/2026 contó otra vez que la
 * N° 7259-2025-TCP-S3 rechazaba el certificado de aceptabilidad, con un
 * fragmento del voto en discordia, que además lo daba por válido. La Sala
 * resolvió por otro motivo.
 */
export async function soloLoDeLaSala<T>(
  db: SupabaseClient,
  lista: T[],
  de: (f: T) => { document_id?: string | null; chunk_id?: string | null; tipo: string },
  factor: string | null,
  /** El mismo documento con otro fragmento: el que concluye, por el que solo alega. */
  con?: (f: T, fila: FilaDeResolucion) => T,
): Promise<T[]> {
  const sin = await sinVotos(db, lista, de);
  if (!factor) return sin;
  const docs = [...new Set(sin.map(de).flatMap((x) => (x.tipo === 'resolucion_tce' && x.document_id ? [x.document_id] : [])))].slice(0, 12);
  const no = new Set<string>();
  const concluye = new Map<string, FilaDeResolucion>();
  await Promise.all(
    docs.map(async (id) => {
      const { data, error } = await db.from('normative_chunks').select('id, document_id, chunk_index, content').eq('document_id', id).order('chunk_index').limit(200);
      // Sin poder leerla entera no se afirma que no lo trata.
      if (error || !data?.length) return;
      const r = loQueResolvio(data as FilaDeResolucion[], [factor], true);
      if (!r.trata) no.add(id);
      const mejor = delQueConcluye(r, data as FilaDeResolucion[]);
      // De la N° 4187-2026-TCP-S1 llegaba el fragmento siguiente al del motivo.
      if (mejor && !sin.some((f) => de(f).chunk_id === mejor.id)) concluye.set(id, mejor);
    }),
  );
  const suyos = (id: string) => sin.filter((x) => de(x).document_id === id).length;
  const pasados = new Map<string, number>();
  return sin.flatMap((f) => {
    const id = de(f).document_id ?? '';
    // Cede el último de esa resolución: el primero es el que más se parece a la pregunta.
    pasados.set(id, (pasados.get(id) ?? 0) + 1);
    if (con && concluye.has(id) && !no.has(id) && pasados.get(id)! < suyos(id)) return [f];
    if (no.has(id)) return [];
    const mejor = con && concluye.get(id);
    if (!mejor) return [f];
    concluye.delete(id);
    return [con(f, mejor)];
  });
}

/** Lo que cabe en una línea, sin cortar la palabra ni el por qué. */
function recortarMotivo(texto: string): string {
  const limpia = texto.replace(/^\d{1,3}\.\s+/, '').replace(/\s\d{1,3}\.$/, '').replace(/[«»]/g, '"').trim();
  if (limpia.length <= 520) return limpia;
  const porQue = llano(limpia).search(POR_QUE);
  if (porQue < 0 || porQue < 420) return `${limpia.slice(0, 500).replace(/\s+\S*$/, '')}…`;
  const desde = limpia.slice(Math.max(0, porQue - 180)).replace(/^\S*\s+/, '');
  return `…${desde.length > 500 ? `${desde.slice(0, 480).replace(/\s+\S*$/, '')}…` : desde}`;
}

/** «Resolución N° 04187-2026-TCP-S1» → «4187-2026-TCP-S1». */
const NUMERO_DE_RESOLUCION = /\b0*(\d{1,5}-20\d\d-T(?:CE|CP)-S\d)\b/gi;
export const numeroCorto = (x: string): string | null => {
  const m = [...x.matchAll(NUMERO_DE_RESOLUCION)][0];
  return m ? m[1].toUpperCase() : null;
};

/**
 * Pone la frase de la Sala junto a la resolución que el modelo cuenta.
 *
 * Pedírselo no bastó: en la prueba del 28/12/2026 no copió ninguna, y el motivo
 * de la N° 4187-2026-TCP-S1 salió cambiado por segunda vez. Lo escribe el
 * código, al acabar el párrafo que la nombra, y una sola vez por resolución. Si
 * el párrafo nombra varias no se pone: no se sabría de cuál es.
 */
export function conMotivosTextuales(motivos: Map<string, string>) {
  const puestas = new Set<string>();
  let linea = '';
  const anade = (): string => {
    const nombradas = [...new Set([...linea.matchAll(NUMERO_DE_RESOLUCION)].map((m) => m[1].toUpperCase()))];
    const suya = nombradas.length === 1 ? nombradas[0] : null;
    const motivo = suya && !puestas.has(suya) ? motivos.get(suya) : undefined;
    // En una tabla o en un título rompería el formato.
    if (!motivo || /^\s*(?:\||#)/.test(linea) || linea.length < 90) return '';
    puestas.add(suya!);
    return ` **En palabras de la Sala:** «${motivo}»`;
  };
  return {
    /** Lo que se manda por cada trozo de texto que llega. */
    trozo(texto: string): string {
      let salida = '';
      for (const [i, parte] of texto.split('\n').entries()) {
        if (i > 0) {
          salida += `${anade()}\n`;
          linea = '';
        }
        linea += parte;
        salida += parte;
      }
      return salida;
    },
    /** Lo que falta por mandar cuando la respuesta termina sin salto de línea. */
    fin(): string {
      const x = anade();
      linea = '';
      return x;
    },
  };
}

export const avisoDelVoto = (lista: Array<{ n: number; voto: string }>): string =>
  lista.length
    ? `\n\nESTAS FUENTES NO SON LO QUE RESOLVIÓ LA SALA: ${lista.map((x) => `[${x.n}] es de un ${x.voto}`).join('; ')}. Es la opinión de un vocal; la de un voto en discordia perdió la votación. No la cites como criterio del Tribunal. Si aporta, di expresamente que es el voto de un vocal y qué decidió la mayoría, según la parte resolutiva.`
    : '';
