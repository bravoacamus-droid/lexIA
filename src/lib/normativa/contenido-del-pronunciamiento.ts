/**
 * De qué trata un pronunciamiento o un informe de vicio de nulidad, leído por
 * código de su propio texto: entidad, procedimiento, objeto, los
 * cuestionamientos que resuelve y lo que se revisó de oficio.
 *
 * POR QUÉ
 *
 * El 23/12/2026 se le pidió al chat «un pronunciamiento distinto de cada
 * objeto de contratación, el que tenga mayor observaciones» y respondió que
 * no aparecía, con 2 693 en la biblioteca. Una búsqueda por parecido no puede
 * responder eso: hay que haberlos contado. Todos empiezan igual (Entidad,
 * Referencia y la lista de cuestionamientos), así que se cuentan sin modelo.
 *
 * Lo que el texto no deja leer queda en null o vacío: no se adivina.
 */

export type ObjetoDelPronunciamiento = 'bienes' | 'servicios' | 'consultoria' | 'consultoria_obra' | 'obras';

export const NOMBRE_DEL_OBJETO: Record<ObjetoDelPronunciamiento, string> = {
  bienes: 'bienes',
  servicios: 'servicios en general',
  consultoria: 'consultoría en general',
  consultoria_obra: 'consultoría de obra',
  obras: 'ejecución de obras',
};

export interface ContenidoDelPronunciamiento {
  entidad: string;
  /** «Concurso Público de Servicios N.° 13-2025-…». */
  procedimiento: string;
  /** Lo que se contrata. */
  contratacion: string;
  objeto: ObjetoDelPronunciamiento | null;
  ley: '32069' | '30225' | null;
  /** El tema de cada cuestionamiento, en orden. */
  cuestionamientos: string[];
  /** Los títulos de lo que se revisó de oficio. */
  deOficio: string[];
}

const plano = (t: string) => t.replace(/\s+/g, ' ').trim();
const base = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const recortar = (t: string, n: number) => (t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, '')}…`);

/** El objeto, por el nombre del procedimiento y, si no lo dice, por lo que se contrata. */
export function objetoDeLaReferencia(procedimiento: string, contratacion: string): ObjetoDelPronunciamiento | null {
  const p = base(procedimiento);
  const c = base(contratacion);
  const deObra =
    /consultoria de obras?|supervision (?:de|del|para)\b.{0,60}\b(?:obras?|proyecto|ejecucion|mejoramiento|creacion|ampliacion|construccion|rehabilitacion|saldo|servicio de)|(?:elaboracion|formulacion|actualizacion|reformulacion|revision)\b.{0,50}expediente\w* tecnico|estudio\w* definitivo/.test(c);
  if (/consultoria/.test(p)) return deObra || /de obra/.test(p) ? 'consultoria_obra' : 'consultoria';
  if (/^licitacion/.test(p)) {
    if (/ de obras?| para obras?/.test(p)) return 'obras';
    if (/bienes/.test(p)) return 'bienes';
    const obra =
      /ejecucion (?:de |del |de la |de las |integral de )?(?:\w+ )?(?:obras?|saldo|proyecto|ioarr|ficha tecnica)|contratacion de (?:la )?(?:ejecucion|obra)|saldo de (?:la )?obra|\bobra ?[:“"]|^[“" ]*(?:mejoramiento|creacion|construccion|rehabilitacion|ampliacion|reparacion|renovacion|remodelacion|recuperacion|instalacion del servicio)/;
    // «Adquisición de tubería para la obra…» es un bien aunque nombre la obra.
    const bien = /^[“" ]*(?:la )?(?:contratacion (?:de |del |para )?(?:la |los |el )?)?[“" ]*(?:adquisicion|suministro|compra|bienes?\b)/;
    if (bien.test(c)) return 'bienes';
    return obra.test(c) ? 'obras' : 'bienes';
  }
  if (/^concurso/.test(p)) {
    if (deObra) return 'consultoria_obra';
    if (/consultoria/.test(c)) return 'consultoria';
    return 'servicios';
  }
  return null;
}

/** Cada tema una vez, con lo que va entre comillas o detrás de «referida a». */
function temaDe(trozo: string): string {
  const t = trozo.replace(/^[\s:.\-–]+/, '');
  const comillas = t.match(/[“"«]([^”"»]{3,160})[”"»]/)?.[1];
  const referida = t.match(/referid[ao]s? (?:a|al|a la|a los|a las|sobre)\s+(.{3,160}?)(?:[.;●]|$)/i)?.[1];
  return recortar(plano(comillas ?? referida ?? t.split(/[.;●]/)[0]).replace(/[.,:;\s]+$/, ''), 160);
}

const SIN_TEMA = '(tema no legible)';

function cuestionamientosDe(t: string): string[] {
  // La relación va al comienzo; el desarrollo vuelve a empezar por el N° 1.
  // A veces sigue detrás del título «2. CUESTIONAMIENTOS» (la hoja la parte) o
  // viene desordenada: se toma la primera mención de cada número.
  const cabeza = t.slice(0, 40_000);
  const marcas = [...cabeza.matchAll(/Cuestionamiento\s*(?:N\s*[.°ºo]*\s*0*(\d{1,3})(?=\s*:|\s+(?:a la |al )?[Rr]especto|\s*[●“"]|\s+[A-ZÁÉÍÓÚÑ])|0*(\d{1,3})(?=\s*:)|([ÚU]nico))\s*:*/gi)].map((m) => ({
    n: m[3] ? 0 : Number(m[1] ?? m[2]),
    desde: m.index! + m[0].length,
    en: m.index!,
  }));
  if (!marcas.length) return [];
  const temaEn = (i: number) => {
    const desde = marcas[i].desde;
    return temaDe(cabeza.slice(desde, Math.min(marcas[i + 1]?.en ?? desde + 600, desde + 600))) || SIN_TEMA;
  };
  if (marcas[0].n === 0) return [temaEn(0)];
  const unos = marcas.filter((m) => m.n === 1);
  const fin = unos[1]?.en ?? unos[0]?.en + 15_000;
  const porNumero = new Map<number, string>();
  marcas.forEach((m, i) => {
    if (m.en < fin && m.n > 0 && !porNumero.has(m.n)) porNumero.set(m.n, temaEn(i));
  });
  // Un número suelto muy por encima viene de lo que escribió el participante.
  let ultimo = 0;
  [...porNumero.keys()].sort((x, y) => x - y).forEach((n) => {
    if (n <= ultimo + 3) ultimo = n;
  });
  // Los que faltan en la relación (una hoja partida) se toman de su título en
  // el desarrollo, si siguen la numeración.
  for (;;) {
    const m = t.match(new RegExp(`Cuestionamiento\\s*N\\s*[.°ºo]*\\s*0*${ultimo + 1}\\s*:?\\s*((?:Respecto|Referid[ao])\\b.{0,500})`, 'i'));
    if (!m) break;
    porNumero.set(++ultimo, temaDe(m[1]) || SIN_TEMA);
  }
  return Array.from({ length: ultimo }, (_, i) => porNumero.get(i + 1) ?? SIN_TEMA);
}

/** El número de la nota al pie pegado al título: «Otras penalidades 72». El del «Anexo N.° 6» se queda. */
const NOTA_AL_PIE = /(?<=[a-záéíóúñ”"])\s\d{1,3}$/;
const ENTRADA = /\s(?:De (?:la|los|las|lo|una|forma)\s|Con (?:relaci[oó]n|respecto|motivo)|Al respecto|Sobre el particular|Cabe (?:se[ñn]alar|precisar|indicar)|En (?:el|la|los|las|relaci[oó]n|principio|atenci[oó]n)\s|Conforme|De acuerdo|Seg[uú]n|Mediante|Se (?:aprecia|advierte)|El (?:numeral|literal|art[ií]culo)|Las Bases|Es preciso|Es (?:de|importante)|Asimismo|Adicionalmente|Ahora bien|Por (?:su|otro)|De (?:otro|manera|conformidad))/;

function deOficioDe(t: string): string[] {
  const inicios = [...t.matchAll(/ASPECTOS\s+(?:REVISADOS\s+)?DE\s+OFICIO/g)];
  if (!inicios.length) return [];
  const desde = inicios.at(-1)!.index!;
  const resto = t.slice(desde);
  const fin = resto.search(/\b4\s*\.\s*CONCLUSI[OÓ]N(?:ES)?\b/);
  const zona = fin > 0 ? resto.slice(0, fin) : resto;
  const titulos: string[] = [];
  let desdeAqui = 0;
  // 3.1, 3.2, 3.3… uno detrás de otro. Las bases transcritas también traen
  // numerales 3.x: solo cuenta el que sigue y abre un apartado.
  const abre = (n: number): { titulo: string; fin: number } | null => {
    const re = new RegExp(`(?<![\\d.])3\\s?\\.\\s?${n}\\.?\\s+(?=[“"«]?[A-ZÁÉÍÓÚÑ])`, 'g');
    re.lastIndex = desdeAqui;
    for (let m = re.exec(zona); m; m = re.exec(zona)) {
      const fin = m.index + m[0].length;
      const despues = zona.slice(fin, fin + 420);
      let corte = despues.search(ENTRADA);
      // «3.9. Respecto a…» abre un apartado aunque no se vea dónde acaba el título.
      if (corte < 2 && /^Respecto/.test(despues)) corte = 140;
      // Con otro numeral dentro, el que se encontró era de las bases transcritas.
      if (corte < 2 || /(?<![\d.])3\s?\.\s?\d/.test(despues.slice(0, corte))) continue;
      return { titulo: recortar(plano(despues.slice(0, corte)).replace(NOTA_AL_PIE, '').replace(/[.:,\s]+$/, ''), 140), fin };
    }
    return null;
  };
  for (let n = 1; n <= 60; n++) {
    const este = abre(n);
    // Uno con la numeración errada o partido por la hoja no corta la cuenta.
    const siguiente = este ? null : abre(n + 1);
    if (!este && !siguiente) break;
    titulos.push(este?.titulo ?? SIN_TEMA);
    if (este) desdeAqui = este.fin;
  }
  return titulos;
}

/** Lo que se guarda en `metadata.contenido` de la biblioteca: lo justo para elegir y ordenar. */
export interface FichaDeContenido {
  objeto: ObjetoDelPronunciamiento | null;
  ley: '32069' | '30225' | null;
  entidad: string;
  procedimiento: string;
  contratacion: string;
  cuestionamientos: number;
  de_oficio: number;
  total: number;
  temas: string[];
}

/** La ficha de un pronunciamiento o de un informe IVN; undefined en los demás tipos y si no se puede leer. */
export function fichaDeContenido(tipo: string, texto: string): FichaDeContenido | undefined {
  if (tipo !== 'pronunciamiento' && tipo !== 'informe_vicio_nulidad') return undefined;
  const c = contenidoDelPronunciamiento(texto);
  if (!c) return undefined;
  return {
    objeto: c.objeto,
    ley: c.ley,
    entidad: c.entidad,
    procedimiento: c.procedimiento,
    contratacion: c.contratacion,
    cuestionamientos: c.cuestionamientos.length,
    de_oficio: c.deOficio.length,
    total: c.cuestionamientos.length + c.deOficio.length,
    temas: [...new Set([...c.cuestionamientos, ...c.deOficio].filter((x) => x !== SIN_TEMA))].slice(0, 40),
  };
}

function leyDelTexto(t: string): '32069' | '30225' | null {
  const m = t.match(/(Transitoria de la Ley\s*(?:N\s*[.°ºo]*\s*)?)?(30225|32069)/i);
  return m ? (m[1] ? '30225' : (m[2] as '32069' | '30225')) : null;
}

/** null si el texto no tiene el encabezado de estos documentos (escaneado roto, anexo suelto). */
export function contenidoDelPronunciamiento(texto: string): ContenidoDelPronunciamiento | null {
  const t = plano(texto);
  const cab = t.slice(0, 6_000);
  const m = cab.match(/Entidad(?:\s+contratante)?\s*:\s*(.{3,220}?)\s*(?:Referencia|Procedimiento(?:\s+de\s+selecci[oó]n)?)\s*:\s*(.{10,1200}?)(?=\s*(?:1\s*\.\s*ANTECEDENTES|I\s*\.\s*ANTECEDENTES|Referencia\s*:|Mediante\s|$))/i);
  if (!m) return null;
  const referencia = m[2];
  const corte = referencia.search(/,?\s*(?:convocad[oa]|para\s+la\s+contrataci[oó]n|cuyo objeto|[“"«])/i);
  const procedimiento = plano(corte > 5 ? referencia.slice(0, corte) : referencia.slice(0, 120)).replace(/[,.\s]+$/, '');
  const contratacion = plano(corte > 5 ? referencia.slice(corte) : '')
    .replace(/^,?\s*convocad[oa]s?\s*(?:por .{3,120}?,?\s)?(?:para|a fin de|con el objeto de)?\s*(?:la\s+|el\s+|los\s+)?/i, '')
    .replace(/^[,:\s]*(?:para\s+)?(?:la|el)?\s*:?\s*(?=[“"«A-Za-zÁÉÍÓÚáéíóú])/i, '')
    .replace(/_{3,}.*$/, '')
    .replace(/[.\s]+$/, '');
  return {
    entidad: recortar(plano(m[1]), 160),
    procedimiento: recortar(procedimiento, 120),
    contratacion: recortar(contratacion, 300),
    objeto: objetoDeLaReferencia(procedimiento, contratacion),
    // La que se cita primero: «en cumplimiento del artículo 21 de la Ley N° 30225 […] conforme lo
    // dispuesto en la Cuarta Disposición Complementaria Transitoria de la Ley N° 32069». Los que
    // empezaron con la ley anterior nombran las dos (unos 245, entre ellos el 196-2026; 27/12/2026).
    // Y alguno solo cita la transitoria, sin el número de la anterior.
    ley: leyDelTexto(cab) ?? leyDelTexto(t),
    cuestionamientos: cuestionamientosDe(t),
    deOficio: deOficioDe(t),
  };
}
