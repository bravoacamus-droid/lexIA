/**
 * Lo que se llena solo al subir el documento: el nombre, la nomenclatura,
 * la ruta, el objeto y, en un requerimiento, si es un contrato menor.
 *
 * César, documentos 23 y 24 (14/12/2026): «este nombre debe extraer de
 * manera automática a partir de haber cargado las bases y evitar el relleno
 * manual»; «la ruta del procedimiento, la nomenclatura y el objeto debe ser
 * reconocida de manera automática»; «esto debe ser detectado a partir de
 * haber cargado el requerimiento».
 *
 * Primero por código, con el texto del PDF o del Word. Las Bases que se
 * publican en la Pladicop suelen ser escaneos firmados: ahí no hay texto y
 * todo quedaba en blanco. Entonces el modelo mira las primeras páginas
 * (`caratula-con-ia.ts`). Lo detectado siempre se puede corregir.
 */
import type { DatosDelExpediente } from './expediente';
import { rutaDeLasBases } from './ruta-de-las-bases';

export type ObjetoDelRequerimiento = 'bienes' | 'servicios' | 'consultoria_obras' | 'obras';
export type Regimen = 'menor_8uit' | 'seleccion';

export interface DatosDeCaratula extends Pick<DatosDelExpediente, 'ruta' | 'objeto' | 'nomenclatura'> {
  denominacion?: string | null;
  /** Solo en un requerimiento. */
  objetoDelRequerimiento?: ObjetoDelRequerimiento;
  regimen?: Regimen;
}

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

const PROCEDIMIENTO =
  'licitaci[oó]n\\s+p[uú]blica|concurso\\s+p[uú]blico|subasta\\s+inversa\\s+electr[oó]nica|comparaci[oó]n\\s+de\\s+precios|procedimiento\\s+de\\s+selecci[oó]n\\s+no\\s+competitivo';
/** «Nº 008-2026-EF/43», «N° 01-2026/GOB.REG.HVCA/C – 2» (la segunda convocatoria va tras el guion). */
const NUMERO = '[0-9]{1,4}\\s?[-–]\\s?20[0-9]{2}(?:\\s?[-–/]\\s?[A-ZÁÉÍÓÚÑ0-9][\\w.ÁÉÍÓÚÑ°]*)*';
const LARGA = new RegExp(`((?:${PROCEDIMIENTO})(?:\\s+(?:abreviad[oa]|para|de|del|bienes|servicios|obras?|consultor[ií]a|en|general|mantenimiento|vial))*)\\s*(?:N\\s?\\.?\\s?[°ºo]?\\.?|N[uú]mero)\\s*(${NUMERO})`, 'gi');
/** La de la Pladicop: «CP SER-SM-6-2026-GRA-DRTCA/CS-1», «LP-ABR-12-2026-MDP/CS». */
const CORTA = /\b((?:LP|CP|SIE|COMPRE|CDP|PNC|DIRECTA|CPA|LPA)(?:[\s-]{1,3}(?:ABR|SM|SER|BIE|OBR|CON|CONS|SIE|A|S|B)){0,4}[\s-]{1,3}\d{1,4}\s?-\s?20\d{2}(?:\s?[-/]\s?[A-Z0-9][\w.]*)+)/g;

function arreglar(t: string): string {
  return t
    .replace(/\s+/g, ' ')
    .replace(/[–—]/g, '-')
    .replace(/\s*([-/])\s*/g, '$1')
    .replace(/[-./]+$/, '')
    .trim();
}

/**
 * La nomenclatura, tal como la escriben las Bases. Se toma la que más se
 * repite: va en el encabezado de cada hoja, y la de la carátula puede venir
 * partida en dos renglones o con un número de página pegado.
 */
export function nomenclaturaDeLasBases(texto: string): string | undefined {
  const cabeza = texto.slice(0, 40_000).replace(/[–—]/g, '-');
  const votos = new Map<string, { veces: number; texto: string }>();
  const votar = (t: string) => {
    const k = plano(t);
    const v = votos.get(k);
    if (v) v.veces++;
    else votos.set(k, { veces: 1, texto: t });
  };
  for (const m of cabeza.matchAll(CORTA)) votar(arreglar(m[1]));
  if (!votos.size) for (const m of cabeza.matchAll(LARGA)) votar(`${m[1].replace(/\s+/g, ' ').trim()} N.° ${arreglar(m[2])}`);
  return [...votos.values()].sort((a, b) => b.veces - a.veces)[0]?.texto.slice(0, 200);
}

/** El objeto del requerimiento. Manda la denominación; si no dice, la clase de documento. */
export function objetoDelRequerimiento(texto: string, denominacion?: string | null): ObjetoDelRequerimiento | undefined {
  const d = plano(denominacion ?? '');
  const deConsultoria = /consultoria (?:de|para la|en) (?:la )?(?:obras?|supervision|elaboracion)|supervision de (?:la )?(?:obra|ejecucion)|(?:elaboracion|formulacion) del? (?:expediente tecnico|estudio definitivo)/;
  const deBienes = /^(?:contratacion (?:de|para) (?:bienes:? ?)?(?:la )?)?(?:la )?(?:adquisicion|suministro|compra|provision)\b/;
  const deObra = /^(?:contratacion (?:de|para) )?(?:la )?(?:ejecucion (?:de (?:la )?)?(?:obra|saldo)|construccion|mejoramiento|rehabilitacion|creacion|ampliacion)\b/;
  const deServicio = /^(?:contratacion (?:de|del|para) )?(?:(?:el|la|un) )?(?:servicios?|consultoria|contratacion de una? (?:persona|empresa)|locacion)\b/;
  if (d) {
    // «Servicio de consultoría para la supervisión de la obra…» es consultoría de obra; «Servicio de construcción de un stand», no.
    if (deConsultoria.test(d)) return 'consultoria_obras';
    if (deServicio.test(d)) return 'servicios';
    if (deBienes.test(d)) return 'bienes';
    if (deObra.test(d)) return 'obras';
  }
  const t = plano(texto.slice(0, 15_000));
  if (/terminos de referencia[^.]{0,80}consultoria de obra/.test(t)) return 'consultoria_obras';
  if (/especificaciones tecnicas/.test(t.slice(0, 3_000)) && !/terminos de referencia/.test(t.slice(0, 3_000))) return 'bienes';
  if (/terminos de referencia/.test(t.slice(0, 3_000))) return 'servicios';
  return undefined;
}

/**
 * Contrato menor o procedimiento de selección. Solo si el documento lo dice:
 * de esto depende qué reglas se aplican, y adivinarlo las cambia todas.
 */
export function regimenDelRequerimiento(texto: string): Regimen | undefined {
  const t = plano(texto);
  const menor =
    /contrat(?:o|acion|aciones|os) menor(?:es)?|(?:ocho|8|\(8\)|\(08\)|08) ?(?:\(0?8\) )?(?:uit|unidades impositivas)|articulos? 22[6-9]/.test(t);
  const seleccion =
    /requisitos? de calificacion|factor(?:es)? de evaluacion|bases (?:estandar|integradas)|buena pro|procedimiento de seleccion\b(?! no)|licitacion publica|concurso publico|subasta inversa|comparacion de precios/.test(t);
  if (menor !== seleccion) return menor ? 'menor_8uit' : 'seleccion';
  if (!menor) return undefined;
  // Los dos: un contrato menor suele aclarar que «no es un procedimiento de
  // selección», y uno de selección puede nombrar las 8 UIT al paso.
  if (/requisitos? de calificacion|factor(?:es)? de evaluacion/.test(t)) return 'seleccion';
  return /contratacion(?:es)? (?:menor|por montos? (?:igual|menor))|contratos? menor(?:es)?/.test(t) ? 'menor_8uit' : undefined;
}

/** Todo lo que se reconoce sin IA. */
export function caratulaPorCodigo(texto: string, denominacion: string | null): DatosDeCaratula {
  return {
    denominacion,
    nomenclatura: nomenclaturaDeLasBases(texto),
    ...rutaDeLasBases(texto),
    objetoDelRequerimiento: objetoDelRequerimiento(texto, denominacion),
    regimen: regimenDelRequerimiento(texto),
  };
}
