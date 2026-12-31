/**
 * La experiencia del personal clave, certificado por certificado, con el
 * criterio de la Resolución N° 08305-2026-TCP-S2.
 *
 * POR QUÉ
 *
 * César (documento 13, 10/10/2026): la experiencia del personal clave se
 * acredita detallando de qué obras o servicios proviene; no bastan el
 * cargo y el plazo. Si el Tribunal tiene una sola posición, se descalifica
 * con ella; si tiene dos, se advierten ambas (eso lo hace el contraste,
 * jurisprudencia.ts). La 08305 confirmó la descalificación del Consorcio
 * Mantenimiento Vial Ayacucho en este mismo concurso por el certificado de
 * su especialista de suelos.
 *
 * Pedido dentro de la lectura general, el modelo dejaba vacíos los datos
 * de cada certificado y la regla no se aplicaba. Aquí es una consulta por
 * cargo, sobre las páginas de certificados, y la cuenta la hace el código.
 *
 * CON EL DOCUMENTO 23 (14/12/2026)
 *
 * La obra solo se exige si las Bases piden cierto tipo de obra o servicio
 * —como en el concurso de la 08305—; si piden el cargo, basta con el cargo.
 * Y se añaden las reglas de César sobre el cargo con otro nombre y sobre la
 * firma (`cargo-y-firma.ts`).
 */
import { generateText } from 'ai';
import { chatModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { cargoCoincide, defectoDeFirma, firmaIlegible, pideTipoDeObra, soloFaltanFunciones, type FirmaLeida } from './cargo-y-firma';
import { plano } from './equipos';
import { paginasDonde, preguntarALasPaginas, type LectorDePaginas } from './lectura-visual';
import { NOMBRE_ESPECIALIDAD, clasificarObra, fraseDelJuicio, juzgarEspecialidad, type Exigida } from './especialidades-de-obra';
import type { CertificadoEvaluado } from './etapas';
import { dia, diasSinTraslape, mesesPorMesYAnio, periodoImposible } from './dias';

/**
 * Un certificado de obras de otra especialidad o subespecialidad que la que
 * piden las Bases (RD N° 0016-2025-EF/54.01; art. 72.3 del Reglamento;
 * César, doc 26, 18/12/2026). Lo dice el código por el nombre de la obra:
 * si la lectura no lo dio ya por ajeno, va al comité como duda.
 */
export function conLaEspecialidad(x: Record<string, unknown>, exigida: Exigida | null | undefined): Record<string, unknown> {
  const obra = String(x.obraOServicio ?? '').trim();
  if (!exigida || !obra || x.cumpleTipo === false) return x;
  const juicio = juzgarEspecialidad(obra, exigida);
  if (juicio.estado !== 'otra_especialidad' && juicio.estado !== 'otra_subespecialidad') return x;
  const frase = fraseDelJuicio(juicio, exigida);
  return { ...x, cumpleTipo: null, enDuda: [x.enDuda, `la obra «${obra.slice(0, 160)}»: ${frase}`].filter(Boolean).join('; ') };
}

export interface CargoDeBases {
  cargo: string;
  meses: number;
  exigencia: string;
}

/** «RESIDENTE DE OBRA Con 60 meses como: … en obras y/o servicios en …». */
export function cargosDeBases(extracto: string): CargoDeBases[] {
  const salida: CargoDeBases[] = [];
  // «RESIDENTE DE OBRA Con 60 meses como…», «ESPECIALISTA… Con experiencia
  // mínima de 36 meses…», «1.1 UN RESPONSABLE DE LA EJECUCION DEL SERVICIO.
  // Con experiencia de 02 años, contados a partir del título…».
  const rx = /([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ ()/,-]{4,90}?)[.:]?\s+Con\s+(?:(?:una\s+)?experiencia\s+(?:m[íi]nima\s+)?de\s+)?(?:un\s+)?(\d{1,3})\s+(meses|mes|años|año)/g;
  const ms = [...extracto.matchAll(rx)];
  ms.forEach((m, i) => {
    const fin = i + 1 < ms.length ? ms[i + 1].index! : Math.min(extracto.length, m.index! + 1500);
    const cargo = m[1].replace(/^(?:EXPERIENCIA DEL PERSONAL CLAVE|B\.\d(?:\.\d)?\.?)\s*/g, '').trim();
    const meses = /^a/.test(m[3]) ? Number(m[2]) * 12 : Number(m[2]);
    salida.push({ cargo, meses, exigencia: extracto.slice(m.index!, fin).replace(/\s+/g, ' ').slice(0, 1200) });
  });
  if (salida.length) return salida;
  const deObra = cargosDeObra(extracto);
  return deObra.length ? deObra : cargosEnCuadro(extracto);
}

/**
 * El cuadro del plantel con los cargos en minúsculas: «1 | Supervisor de
 * Obra | Ingeniero Civil y/o Arquitecto | Experiencia mínima de 24 meses en
 * la especialidad…». Así venían las Bases de la supervisión de una obra vial
 * (17/12/2026) y no se leía ningún cargo: el personal clave no se revisaba.
 */
export function cargosEnCuadro(extracto: string): CargoDeBases[] {
  const rx = /(?:^|\s)\d{1,2}\s*\|\s*([^|]{4,90}?)\s*\|\s*[^|]{3,400}?\|\s*(experiencia\s+m[íi]nima\s+de\s+(?:[a-záéíóúñ]+\s*)?\(?\s*(\d{1,3})\s*\)?\s*(meses|años)[^|]*)/gi;
  return [...extracto.matchAll(rx)].map((m) => ({
    cargo: m[1].replace(/\s+/g, ' ').trim(),
    meses: /^a/i.test(m[4]) ? Number(m[3]) * 12 : Number(m[3]),
    exigencia: `${m[1].trim()}: ${m[2]}`.replace(/\s+/g, ' ').slice(0, 1200),
  }));
}

const DE_CARGO = /RESIDENTE|ESPECIALISTA|INGENIER|ARQUITECT|JEFE|SUPERVISOR|COORDINADOR|RESPONSABLE|PREVENCIONISTA|ASISTENTE|T[ÉE]CNICO|MAESTRO|GERENTE|ADMINISTRADOR/;

/**
 * Las Bases de obras lo escriben de otra forma y no se leía ningún cargo
 * (13/12/2026):
 *   · en tabla, con las actividades y la profesión entre el cargo y el
 *     tiempo: «INGENIERO RESIDENTE DE OBRA | … | Experiencia mínima de
 *     Veinticuatro (24) meses, computados desde la colegiatura como…»
 *     (LP Abreviada de Obras N° 01-2026/GOB.REG.HVCA/C-2);
 *   · en una frase: «El RESIDENTE DE OBRA debe acreditar una experiencia
 *     mínima de veinticuatro (24) meses» (LP de Obras N° 001-2026-MDP/J).
 * El cargo es el primero escrito en mayúsculas desde el tiempo anterior: la
 * profesión puede ir también en mayúsculas («INGENIERO INDUSTRIAL…»), pero
 * va después.
 */
function cargosDeObra(extracto: string): CargoDeBases[] {
  const texto = extracto.split(/\n\s*Acreditaci[óo]n\s*:/i)[0];
  const tiempos = [...texto.matchAll(/\(\s*(\d{1,3})\s*\)\s*(meses|años)|experiencia\s+(?:m[íi]nima\s+)?(?:de\s+)?(\d{1,3})\s+(meses|años)/gi)];
  const inicio = (i: number) => (i < 0 ? 0 : tiempos[i].index! + tiempos[i][0].length);
  const cargos = tiempos.map((_, i) => {
    const desde = inicio(i - 1);
    const tramo = texto.slice(desde, tiempos[i].index!);
    const m = [...tramo.matchAll(/(?<![\p{L}])\p{Lu}[\p{Lu} ().,/-]{6,90}(?![\p{Ll}])/gu)].find((x) => DE_CARGO.test(x[0]));
    return m ? { cargo: m[0].replace(/[\s.,(/-]+$/, '').replace(/\s+/g, ' ').trim(), en: desde + m.index! } : null;
  });
  return tiempos.flatMap((m, i) => {
    const c = cargos[i];
    if (!c) return [];
    const n = Number(m[1] ?? m[3]);
    const fin = cargos.slice(i + 1).find(Boolean)?.en ?? Math.min(texto.length, m.index! + 1500);
    return [{ cargo: c.cargo, meses: /^a/i.test(m[2] ?? m[4]) ? n * 12 : n, exigencia: texto.slice(c.en, fin).replace(/\s+/g, ' ').slice(0, 1200) }];
  });
}

/**
 * Los meses de varios períodos contando una sola vez lo que se traslapa,
 * como mandan las Bases («sólo se considera una vez el periodo
 * traslapado»). Null si a algún período le falta una fecha.
 */
export function mesesSinTraslape(periodos: Array<{ desde?: unknown; hasta?: unknown }>): number | null {
  const ps = periodos.map((p) => ({ a: dia(p.desde), b: dia(p.hasta) }));
  if (!ps.length || ps.some((p) => !p.a || !p.b || p.b < p.a)) return null;
  const orden = ps.map((p) => ({ a: p.a!.getTime(), b: p.b!.getTime() + 86_400_000 })).sort((x, y) => x.a - y.a);
  const unidos: Array<{ a: number; b: number }> = [];
  for (const p of orden) {
    const u = unidos.at(-1);
    if (u && p.a <= u.b) u.b = Math.max(u.b, p.b);
    else unidos.push({ ...p });
  }
  const meses = unidos.reduce((s, u) => {
    const a = new Date(u.a);
    const b = new Date(u.b);
    return s + (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) + (b.getUTCDate() - a.getUTCDate()) / 30;
  }, 0);
  return Math.round(meses * 10) / 10;
}

export interface ResultadoCargo {
  cargo: string;
  profesional: string;
  exigidos: number;
  /** Meses de certificados que nombran la obra o servicio. */
  conObra: number;
  /** De esos, los que además son del tipo de obra o servicio exigido. */
  delTipo: number;
  /** Todos los meses que suman los certificados leídos. */
  total: number;
  /** Los días de `delTipo`, sin traslapes ni paralizaciones; falta si alguna fecha no se leyó. */
  dias?: number;
  /** Meses contados dos veces porque los períodos se traslapan. */
  traslape?: number;
  /** Meses de paralización o suspensión que constan en la oferta: no son prestación efectiva. */
  paralizados?: number;
  sinObra: Array<{ empleador: string; folio: string; meses: number }>;
  otroTipo: Array<{ empleador: string; folio: string; meses: number; motivo: string }>;
  /** Meses del tipo exigido sin los certificados en duda; falta si no hay duda. */
  seguros?: number;
  /** Otro cargo, sin que las funciones consten en ningún documento de la oferta (escenario C de César, doc 23). */
  otroCargo?: Array<{ empleador: string; folio: string; meses: number; cargo: string }>;
  /** Sin firma, o sin que se sepa quién lo emitió. */
  sinEmisor?: Array<{ empleador: string; folio: string; meses: number; motivo: string }>;
  /** Emitidos antes de que termine el período que acreditan (`emitidoAntesDelFin`). */
  incongruentes?: Array<{ empleador: string; folio: string; meses: number; motivo: string }>;
  /** Los que una lectura acepta y otra no: se cuentan, y decide el comité. */
  enDuda?: Array<{ empleador: string; folio: string; meses: number; motivo: string }>;
  /** Cada certificado con su resultado, para su tarjeta (César, doc 27, 21/12/2026). */
  certificados?: CertificadoEvaluado[];
}

type Certificado = Record<string, unknown>;

/**
 * Dos lecturas de los certificados de un cargo. Uno solo queda fuera por su
 * tipo si las DOS lo dicen: con una, el Consorcio Prueba Dos quedó
 * descalificado en una corrida (13/12/2026) por un certificado que en la
 * anterior valía, porque «no acredita plenamente» las funciones. Es el mismo
 * criterio que con la experiencia del postor.
 */
export function cruzarLecturas(a: Certificado[], b: Certificado[] | null): Certificado[] {
  const clave = (x: Certificado) => `${plano(String(x.desde ?? ''))}|${plano(String(x.hasta ?? ''))}`;
  const folio = (x: Certificado) => String(x.folio ?? '').match(/\d+/)?.[0]?.replace(/^0+/, '') ?? '';
  return a.map((x) => {
    const otro = b?.find((y) => clave(y) === clave(x) && clave(x) !== '|') ?? b?.find((y) => folio(x) !== '' && folio(y) === folio(x));
    const obraOServicio = String(x.obraOServicio ?? '').trim() || String(otro?.obraOServicio ?? '').trim();
    // Del cargo, las funciones y la firma vale lo que alguna de las dos
    // encontró: solo falta lo que falta en ambas.
    const alguna = (k: string) => String(x[k] ?? '').trim() || String(otro?.[k] ?? '').trim();
    const leido = {
      ...x,
      obraOServicio,
      funciones: alguna('funciones'),
      emisor: alguna('emisor'),
      documento: alguna('documento'),
      actividad: alguna('actividad'),
      // La fecha de emisión deja fuera un certificado: si las dos lecturas
      // dicen otra cosa, no se usa.
      emitido: otro && String(x.emitido ?? '').trim() && String(otro.emitido ?? '').trim() && plano(String(x.emitido)) !== plano(String(otro.emitido)) ? '' : alguna('emitido'),
      funcionesCorresponden: [x, otro].some((y) => y?.funcionesCorresponden === true) ? true : x.funcionesCorresponden,
      cargoCoincide: !!x.cargoCoincide && (!otro || !!otro.cargoCoincide),
      firma: !otro || x.firma === otro.firma ? x.firma : 'no_se_sabe',
      lecturas: otro ? 2 : 1,
    };
    const niegan = [x, otro].filter((y) => y?.cumpleTipo === false);
    if (niegan.length === 0 || (otro && niegan.length === 2)) return leido;
    return { ...leido, cumpleTipo: null, enDuda: String(niegan[0]!.motivoTipo ?? '').trim() || 'las lecturas no coinciden' };
  });
}

/**
 * Cómo queda cada certificado según el cuadro de decisión de César (doc 23,
 * 14/12/2026): el cargo que coincide vale sin funciones; el que difiere,
 * solo si sus funciones constan en la oferta y corresponden. `consta` dice
 * si una frase está de verdad en la oferta.
 */
export function segunElCargo(x: Certificado, c: CargoDeBases, consta: (frase: string) => boolean): Certificado {
  const coincide = x.cargoCoincide === true || cargoCoincide(String(x.cargo ?? ''), c.cargo, c.exigencia);
  if (coincide) {
    // Pedirle funciones a quien trae el cargo exigido es un hiperformalismo.
    const reparo = `${x.enDuda ?? ''} ${x.cumpleTipo === false ? (x.motivoTipo ?? '') : ''}`.trim();
    if (!reparo || !soloFaltanFunciones(reparo)) return x;
    const { enDuda: _e, ...limpio } = x;
    return { ...limpio, cumpleTipo: null };
  }
  const funciones = String(x.funciones ?? '').trim();
  if (funciones && consta(funciones)) {
    if (x.funcionesCorresponden === true) return x;
    return { ...x, cumpleTipo: x.cumpleTipo === false ? false : null, enDuda: x.enDuda ?? `el cargo que dice es «${String(x.cargo ?? '').trim()}» y hay que comprobar si las funciones descritas corresponden al exigido` };
  }
  // Una sola lectura no descalifica: va al comité.
  if (Number(x.lecturas ?? 1) < 2 || !String(x.cargo ?? '').trim())
    return { ...x, enDuda: x.enDuda ?? `el cargo que dice es «${String(x.cargo ?? '').trim() || 'ilegible'}» y no se encontró qué funciones cumplió` };
  return { ...x, otroCargo: true };
}

/**
 * El certificado emitido antes de que termine el período que acredita
 * (César, doc 26, 18/12/2026): «menciona que el trabajador prestó sus
 * servicios desde el 01/01/2025 al 30/06/2025, sin embargo el certificado
 * es emitido el 25/06/2025, es decir antes de la culminación del servicio:
 * debe ser considerado como información incongruente». La Resolución N°
 * 7837-2026-TCP-S4 (cuestionamiento 2) no lo computó: no da certeza del
 * período efectivamente ejecutado, no se completa fuera de la oferta ni se
 * presume un error de fecha. No es una declaración de falsedad.
 */
/**
 * «Laboró desde el 01/03/2019 hasta la actualidad»: vale hasta la fecha en
 * que se emitió el certificado (Resolución N° 01580-2026-TCP-S5; matriz del
 * documento 22: «cierra el periodo en … su fecha de emisión»). Sin la fecha
 * de emisión, el período queda sin fin y se cuentan los meses leídos.
 */
export function conHastaLaActualidad<T extends Record<string, unknown>>(x: T): T & { hastaLaActualidad?: boolean } {
  if (!/actualidad|a la fecha|al presente|presente fecha|continua|sigue laborando|vigente/.test(plano(String(x.hasta ?? '')))) return x;
  const emitido = String(x.emitido ?? '').trim();
  return dia(emitido) ? { ...x, hasta: emitido, hastaLaActualidad: true } : x;
}

/**
 * Lo anterior a la colegiatura, cuando las Bases cuentan la experiencia desde
 * ella (César, doc 32, 28/12/2026: «excluye periodos anteriores a la fecha de
 * colegiatura exigible»). La fecha tiene que ser la misma en las dos lecturas.
 */
export function desdeLaColegiatura(x: Certificado, colegiatura: string, exigencia: string): Certificado {
  if (!/(?:computad|contad|contabiliz)\w*[^.;|]{0,60}colegiatura|desde (?:la |su )?(?:fecha de (?:la |su )?)?colegiatura/.test(plano(exigencia))) return x;
  const [c, a, b] = [dia(colegiatura), dia(x.desde), dia(x.hasta)];
  if (!c || !a || !b || b < a || a >= c) return x;
  if (b < c) return { ...x, incongruente: `es anterior a la colegiatura (${colegiatura.trim()}), desde la que las Bases cuentan la experiencia` };
  return { ...x, desde: colegiatura.trim(), recorte: `las Bases cuentan la experiencia desde la colegiatura (${colegiatura.trim()}): no se cuenta lo anterior, desde el ${String(x.desde).trim()}` };
}

const DE_FECHAS = /colegiatura|\bcip\b|\bfechas?\b|\bperiodos?\b/;

/**
 * El tipo de obra negado por algo que no es del tipo. En la prueba del
 * 28/12/2026 las dos lecturas pusieron que un certificado no era «del tipo de
 * obra» porque empezaba antes de la colegiatura: el tramo que sí valía quedó
 * en cero y el profesional, descalificado. Las fechas las cuenta el código.
 * Y si por el nombre la obra es de la subespecialidad que piden las Bases (RD
 * N° 0016-2025-EF/54.01), quien la niega se contradice: decide el comité.
 */
export function sinConfundirElTipo(x: Certificado, exigida?: Exigida | null): Certificado {
  const reparo = `${x.enDuda ?? ''} ${x.cumpleTipo === false ? (x.motivoTipo ?? '') : ''}`.trim();
  if (!reparo) return x;
  const t = plano(reparo);
  if (DE_FECHAS.test(t) && !/\b(?:obras?|servicios?|cargos?|(?:sub)?especialidad\w*|funcion\w*|tipo|vias?|componentes?)\b/.test(t)) {
    const { enDuda: _e, ...limpio } = x;
    // Ya se recortó o se apartó por la fecha: no hace falta dudar otra vez.
    return x.recorte || x.incongruente ? { ...limpio, cumpleTipo: null } : { ...limpio, cumpleTipo: null, enDuda: reparo };
  }
  const obra = String(x.obraOServicio ?? '').trim();
  if (x.cumpleTipo === false && x.cargoCoincide === true && exigida && obra && juzgarEspecialidad(obra, exigida).estado === 'corresponde')
    return { ...x, cumpleTipo: null, enDuda: `la lectura no la dio por válida (${reparo.replace(/[.;\s]+$/, '')}), pero por su nombre la obra es de la subespecialidad que piden las Bases` };
  return x;
}

/**
 * La lectura general da por incumplido el tiempo y la cuenta de los
 * certificados llega a lo exigido: decide el comité. Solo si todo lo que
 * objeta es de fechas o de meses; un título o un documento que falta, no.
 */
export function tiempoQueSiAlcanza(observaciones: string[], r: Pick<ResultadoCargo, 'delTipo' | 'exigidos'>): string | null {
  if (r.delTipo < r.exigidos || observaciones.length === 0) return null;
  const deTiempo = (o: string) => {
    const t = plano(o);
    return (DE_FECHAS.test(t) || /\bmeses\b/.test(t)) && !/\b(?:titulos?|grado|profesion|habilitacion|firmas?|firmad[oa]|suscrit[oa])\b|\bno (?:se )?(?:presenta|adjunta|acompana|incluye|declara)/.test(t);
  };
  return observaciones.every(deTiempo)
    ? `Los certificados leídos suman ${Math.floor(r.delTipo)} de ${r.exigidos} meses, contando los que están por verificar: lo observado es de fechas y no basta para tener por no acreditada la experiencia. Decide el comité`
    : null;
}

export function emitidoAntesDelFin(x: { emitido?: unknown; hasta?: unknown }): string | null {
  const emitido = dia(x.emitido);
  const hasta = dia(x.hasta);
  if (!emitido || !hasta || emitido >= hasta) return null;
  return `fue emitido el ${String(x.emitido).trim()}, antes de que terminara el período que acredita (hasta el ${String(x.hasta).trim()}): no da certeza del período efectivamente ejecutado (Resolución N° 7837-2026-TCP-S4)`;
}

/** Los días del certificado sin los de paralización o suspensión que consten (César, doc 23). */
export function sinParalizaciones(x: { desde: unknown; hasta: unknown }, pausas: Array<{ desde: unknown; hasta: unknown }>): Array<{ desde: string; hasta: string }> {
  const a = dia(x.desde);
  const b = dia(x.hasta);
  const original = [{ desde: String(x.desde ?? ''), hasta: String(x.hasta ?? '') }];
  if (!a || !b) return original;
  const DIA = 86_400_000;
  let tramos = [{ a: a.getTime(), b: b.getTime() }];
  let cambio = false;
  for (const p of pausas) {
    const pa = dia(p.desde)?.getTime();
    const pb = dia(p.hasta)?.getTime();
    if (!pa || !pb || pb < pa || pa > b.getTime() || pb < a.getTime()) continue;
    cambio = true;
    tramos = tramos.flatMap((t) => (pb < t.a || pa > t.b ? [t] : [...(pa > t.a ? [{ a: t.a, b: pa - DIA }] : []), ...(pb < t.b ? [{ a: pb + DIA, b: t.b }] : [])]));
  }
  if (!cambio) return original;
  const f = (n: number) => new Date(n).toISOString().slice(0, 10).split('-').reverse().join('/');
  return tramos.map((t) => ({ desde: f(t.a), hasta: f(t.b) }));
}

/**
 * Mirar la imagen del certificado antes de decir que no está firmado: la
 * transcripción de un escaneo no siempre anota una firma manuscrita. Sin
 * la imagen, lo decide el comité.
 */
async function firmaEnLaImagen(x: Certificado, profesional: string, texto: string, lector?: LectorDePaginas): Promise<FirmaLeida | null> {
  const n = Number(String(x.folio ?? '').match(/\d+/)?.[0]);
  // El folio que se cita puede no ser la página del PDF: la hoja tiene que
  // nombrar al profesional y a quien emite.
  const nombre = plano(profesional).split(' ').filter((w) => w.length >= 4);
  const empleador = String(x.empleador ?? '').trim();
  const paginas = (empleador ? paginasDonde(texto, empleador.slice(0, 40), 30) : [])
    .filter((p) => nombre.filter((w) => plano(texto.split(`=== Página ${p} ===`)[1]?.split('=== Página ')[0] ?? '').includes(w)).length >= 2)
    .sort((a, b) => Math.abs(a - n) - Math.abs(b - n))
    .slice(0, 1);
  const o = await preguntarALasPaginas({
    lector,
    paginas,
    sistema: 'Miras la imagen de un certificado o constancia de trabajo. Respondes solo lo que se ve. Devuelve SOLO JSON.',
    pregunta: `¿El certificado de «${String(x.empleador ?? '')}» a favor de ${profesional} está firmado (a mano, con firma digital o con una firma escaneada)? ¿Qué nombre de quien lo emite se lee en el texto, el sello o el membrete? {"firma": "si"|"no"|"no_se_sabe", "emisor": "nombre y cargo, vacío si no consta"}`,
    nombre: 'certificado',
  });
  if (!o) return null;
  return { firma: o.firma === 'si' || o.firma === 'no' ? o.firma : 'no_se_sabe', emisor: String(o.emisor ?? '').trim() };
}

const ES_ANEXO = /^.{0,250}\banexo n \d/;
const DE_UNA_PRESTACION = /^.{0,400}\b(?:contrato|conformidad|terminos de referencia|resolucion|orden de servicio|acta de recepcion|liquidacion)\b/;
const SIN_VALOR = /^(?:empresa|consorcio|constru\w*|servicio\w*|general\w*|contratist\w*|ingenier\w*|consultor\w*|inversion\w*|grupo|peru|sociedad|anonima|cerrada|municipalidad|distrital|provincial|gobierno|regional)$/;

/**
 * Las páginas de la oferta que son de una prestación de quien emite el
 * certificado: su contrato, su conformidad… Sirven para saber de qué obra es
 * un certificado que no la nombra (César, 14/12/2026: «revisión integral»).
 */
export function paginasDeLaPrestacion(paginas: string[], empleador: string): string[] {
  const palabras = plano(empleador).split(' ').filter((w) => w.length >= 4);
  const propias = palabras.filter((w) => !SIN_VALOR.test(w));
  const clave = propias.length ? propias : palabras;
  if (!clave.length) return [];
  return paginas.filter((p) => {
    const t = plano(p);
    return DE_UNA_PRESTACION.test(t) && !ES_ANEXO.test(t) && !/^.{0,400}\b(?:certificado|constancia) de (?:trabajo|servicios?|experiencia)\b/.test(t) && clave.every((w) => t.includes(w));
  });
}

const numeroDe = (pagina: string) => pagina.match(/=== P[áa]gina (\d+) ===/)?.[1] ?? '';

const PALABRAS: Array<[RegExp, RegExp]> = [
  [/residente|responsable/, /residente|responsable|jefe de (?:obra|servicio)|supervisor|inspector|coordinador/],
  [/estructura/, /estructur/],
  [/electric|electro/, /electric|electro/],
  [/suelos|pavimento/, /suelos|pavimento|geotecn/],
  [/ambiental|ssoma|seguridad/, /ambiental|ssoma|seguridad|medio ambiente/],
  [/soldad/, /soldad|operario/],
];

const SISTEMA = `Revisas la experiencia del PERSONAL CLAVE de un cargo en una oferta.
1. Identifica a cada profesional propuesto para el cargo (Anexo N° 16 o equivalente). Si el cargo pide varias personas («tres especialistas»), cada una por separado.
2. Para cada profesional, lista CADA certificado, constancia o contrato que la oferta presenta para acreditar SU experiencia: empleador, folio (página), cargo que dice el documento, fechas ("desde" y "hasta" en formato dd/mm/aaaa, tal como constan; vacío si el documento no da el día; si dice «hasta la actualidad», «a la fecha» o que sigue laborando, pon en "hasta" la palabra "actualidad"), meses que computa (sin traslapes con los demás), y:
   · "obraOServicio": el nombre de la obra o servicio de la que proviene la experiencia, COPIADO LITERAL del certificado o, si ahí no está, de otro documento de la oferta que sea de ESA MISMA prestación (el contrato, la conformidad, los términos de referencia, la resolución o el acta de recepción, del mismo empleador y en el mismo período). Vacío si ninguno lo dice. Lo que diga el Anexo N° 16 o una declaración del postor no cuenta.
   · "cumpleTipo": true si esa obra o servicio Y el cargo corresponden a lo que exigen las Bases para este cargo; false si no; null si no se puede saber. Revisa CADA condición que ponen las Bases (el cargo; el tipo de obra o servicio, p. ej. espacios deportivos o áreas recreativas; los componentes, p. ej. instalación de coberturas o estructuras metálicas) y di en "motivoTipo" cuáles se cumplen y cuál falta, con lo que dice el certificado. Que dos períodos se traslapen no lo hace false: eso se cuenta aparte. Que el certificado no detalle las funciones tampoco, si nombra el cargo. Que una parte del período sea anterior a la colegiatura, que una fecha no exista o que el CIP no coincida tampoco: las fechas se revisan aparte.
   · "cargoCoincide": true si el cargo del certificado es el exigido, uno de los que admiten las Bases, o lo contiene con un prefijo jerárquico o profesional («Jefe Responsable de Calidad» por «Responsable de calidad»; «Responsable en ejecución» por «Residente de obra»). Un nombre neutro o más amplio («Ingeniero de Campo», «Coordinador de Obra», «Especialista Técnico») es false.
   · "funciones": si el cargo NO coincide, las funciones o actividades que cumplió, COPIADAS LITERALES del certificado o, si ahí no están, del contrato, la conformidad, los términos de referencia o el acta de recepción que traiga la oferta; y en "folioFunciones", dónde. Vacío si no constan en ningún documento: no las deduzcas del cargo ni de la empresa.
   · "funcionesCorresponden": true si esas funciones son las propias del cargo que exigen las Bases, aunque el nombre sea otro; false si no; null si no hay o no se puede saber.
   · "paralizaciones": los períodos de paralización o suspensión de esa obra o servicio que consten en la oferta, con "desde" y "hasta"; [] si no constan.
   · "firma": "si" si el documento está firmado (a mano, digital o escaneada), "no" si solo lleva el espacio o los datos sin firma, "no_se_sabe" si la transcripción no permite saberlo.
   · "emisor": el nombre de quien lo suscribe, en el texto, el sello o el membrete; vacío si no consta en ninguna parte. No lo supongas.
   · "documento": qué documento es y su número si lo tiene («Certificado de trabajo», «Constancia de prestación N° 012-2024», «Contrato y conformidad»).
   · "actividad": la actividad o el trabajo que desempeñó, COPIADO LITERAL del documento y breve («supervisión de la ejecución de la obra»); vacío si solo dice el cargo.
   · "emitido": la fecha en que se emitió o suscribió el documento (dd/mm/aaaa), tal como consta («Lima, 25 de junio de 2026» → "25/06/2026"); vacío si no la trae. No la deduzcas de las fechas del período.
3. La experiencia se cuenta por certificados, NO por los años transcurridos desde el título: el título solo marca desde cuándo se cuenta.
4. De cada profesional, "colegiatura": la fecha de su colegiatura o incorporación al colegio profesional (dd/mm/aaaa), si algún documento de la oferta la dice; vacío si no consta. No es la fecha de la habilitación ni la del título.
Devuelve SOLO JSON: {"profesionales": [{"nombre": "", "colegiatura": "", "certificados": [{"empleador": "", "folio": "", "cargo": "", "desde": "", "hasta": "", "meses": número, "obraOServicio": "", "cumpleTipo": true|false|null, "motivoTipo": "", "cargoCoincide": true|false, "funciones": "", "folioFunciones": "", "funcionesCorresponden": true|false|null, "paralizaciones": [{"desde": "", "hasta": ""}], "firma": "si"|"no"|"no_se_sabe", "emisor": "", "emitido": "", "documento": "", "actividad": ""}]}]}`;

/**
 * Las hojas del tramo de un cargo cuando la oferta lo separa: «PERSONAL
 * CLAVE DOCUMENTO INDIVIDUAL Supervisor de obra - Formación académica -
 * Experiencia» y, detrás, su título y sus constancias, hasta el separador
 * siguiente. En la supervisión de una obra vial (17/12/2026) las primeras
 * cuarenta páginas con «supervisor» eran los contratos del postor y las
 * constancias del supervisor (págs. 127 en adelante) no se leían.
 */
export function paginasDelCargo(paginas: string[], cargo: string): string[] {
  const palabras = plano(cargo)
    .split(' ')
    .filter((w) => w.length >= 5 && !/^(?:ingenier|especialista|profesional)/.test(w));
  if (!palabras.length) return [];
  const cabeza = (p: string) => plano(p.replace(/^=== P[áa]gina \d+ ===/, '').slice(0, 400));
  const esSeparador = (p: string) => /personal clave|factores de evaluacion|requisitos de calificacion/.test(cabeza(p)) && p.replace(/^=== P[áa]gina \d+ ===/, '').trim().length < 600;
  const inicio = paginas.findIndex((p) => esSeparador(p) && palabras.every((w) => cabeza(p).includes(w)));
  if (inicio < 0) return [];
  const salida: string[] = [];
  for (let i = inicio + 1; i < paginas.length && salida.length < 30; i++) {
    if (esSeparador(paginas[i])) break;
    salida.push(paginas[i]);
  }
  return salida;
}

/** La página del anexo del personal clave que quedó con la plantilla sin llenar, o null. */
export function anexoDelPersonalSinLlenar(texto: string): number | null {
  for (const p of texto.split(/(?==== P[áa]gina \d+ ===)/)) {
    const t = plano(p.slice(0, 3000));
    if (/experiencia y calificaciones del personal clave|personal clave propuesto/.test(t) && /\[\s*completar (?:el|los|otros) profesional/i.test(p)) {
      return Number(p.match(/=== P[áa]gina (\d+) ===/)?.[1]) || null;
    }
  }
  return null;
}

export async function comprobarPersonal(texto: string, cargos: CargoDeBases[], lector?: LectorDePaginas, exigida?: Exigida | null): Promise<ResultadoCargo[]> {
  const textoPlano = plano(texto);
  const paginas = texto.split(/(?==== P[áa]gina \d+ ===)/).filter((p) => /=== P[áa]gina \d+ ===/.test(p));
  // La obra que solo declara el postor en un anexo no está acreditada.
  const sinAnexos = paginas.length ? paginas.map(plano).filter((t) => !ES_ANEXO.test(t)).join(' ') : textoPlano;
  const porCargo = await Promise.all(
    cargos.map(async (c): Promise<ResultadoCargo[]> => {
      const claves = PALABRAS.find(([rx]) => rx.test(plano(c.cargo)))?.[1] ?? new RegExp(plano(c.cargo).split(' ').filter((w) => w.length > 4)[0] ?? 'experiencia');
      const acredita = (t: string) => /certific|constancia|contrato|conformidad|anexo n 1[69]|experiencia/.test(t);
      // Si la oferta separa los documentos de cada cargo, primero ese tramo.
      const delTramo = paginasDelCargo(paginas, c.cargo);
      let suyas = [
        ...delTramo,
        ...paginas.filter((p) => {
          if (delTramo.includes(p)) return false;
          const t = plano(p);
          return claves.test(t) && acredita(t);
        }),
      ].slice(0, 40);
      if (suyas.length === 0) return [];
      const leer = async () => {
        const { text } = await generateText({
          model: chatModel,
          system: SISTEMA,
          prompt: `CARGO: ${c.cargo}
LO QUE EXIGEN LAS BASES: ${c.exigencia}

PÁGINAS DE LA OFERTA:
${suyas.map((p) => p.slice(0, 6000)).join('\n\n')}`,
          temperature: 0,
          maxTokens: 12000,
          abortSignal: AbortSignal.timeout(150_000),
        });
        const o = parseJsonLoose(text) as { profesionales?: Array<Record<string, unknown>> } | null;
        return o?.profesionales ?? [];
      };
      const deEl = (pr?: Record<string, unknown>) => (Array.isArray(pr?.certificados) ? (pr!.certificados as Certificado[]) : []);
      const cuantos = (l: Array<Record<string, unknown>>) => l.reduce((s, pr) => s + deEl(pr).length, 0);
      let intentos = await Promise.allSettled([leer(), leer()]);
      // El certificado con otro cargo («Jefe de Proyecto» por «Residente») no
      // tiene las palabras del exigido y quedaba fuera de las páginas leídas.
      // Con los nombres ya se sabe cuáles faltan: se lee otra vez con ellas.
      const nombres = intentos.flatMap((x) => (x.status === 'fulfilled' ? x.value.map((pr) => plano(String(pr.nombre ?? '')).split(' ').filter((w) => w.length >= 4).slice(-2).join(' ')) : [])).filter((n) => n.length >= 8);
      // Y si el certificado no nombra la obra que piden las Bases, los demás
      // documentos de esa prestación (César, 14/12/2026).
      const conLaObra = pideTipoDeObra(c.exigencia);
      const callan = conLaObra ? [...new Set(intentos.flatMap((x) => (x.status === 'fulfilled' ? x.value.flatMap(deEl) : [])).filter((x) => !String(x.obraOServicio ?? '').trim()).map((x) => String(x.empleador ?? '')))] : [];
      const deLaPrestacion = callan.flatMap((e) => paginasDeLaPrestacion(paginas, e)).slice(0, 8);
      const faltan = paginas
        .filter((p) => !suyas.includes(p) && (deLaPrestacion.includes(p) || (acredita(plano(p)) && nombres.some((n) => plano(p).includes(n)))))
        .slice(0, 20);
      if (faltan.length) {
        const previas = suyas;
        suyas = paginas.filter((p) => previas.includes(p) || faltan.includes(p));
        const otra = await Promise.allSettled([leer(), leer()]);
        if (otra.some((x) => x.status === 'fulfilled')) intentos = otra;
      }
      const lecturas = intentos.flatMap((x) => (x.status === 'fulfilled' ? [x.value] : [])).sort((x, y) => cuantos(y) - cuantos(x));
      if (lecturas.length === 0) throw (intentos[0] as PromiseRejectedResult).reason;
      const [una, otra] = lecturas;
      const consta = (frase: string) => {
        const t = plano(frase);
        return t.length >= 12 && textoPlano.includes(t.slice(0, 40));
      };
      return (await Promise.all(una.map(async (pr): Promise<ResultadoCargo[]> => {
        const mismo = otra?.find((x) => plano(String(x.nombre ?? '')) === plano(String(pr.nombre ?? '')));
        const [deUna, deOtra] = [String(pr.colegiatura ?? '').trim(), String(mismo?.colegiatura ?? '').trim()];
        const colegiatura = dia(deUna) && dia(deUna)?.getTime() === dia(deOtra)?.getTime() ? deUna : '';
        const leidos = cruzarLecturas(deEl(pr), mismo ? deEl(mismo) : null)
          .map(conHastaLaActualidad)
          .map((x) => desdeLaColegiatura(x, colegiatura, c.exigencia))
          .map((x) => sinConfundirElTipo(x, exigida))
          .map((x) => segunElCargo(x, c, consta))
          .map((x) => conLaEspecialidad(x, exigida));
        if (leidos.length === 0) return [];
        const profesional = String(pr.nombre ?? '');
        const todos = await Promise.all(
          leidos.map(async (y): Promise<Certificado> => {
            // Una fecha que no puede ser la mira el comité (César, doc 32).
            const mala = periodoImposible(y);
            if (mala) {
              y.enDuda = [mala, y.enDuda].filter(Boolean).join('; ');
              // El modelo ponía unas veces 0 y otras 12: que no dependa de él.
              y.meses = mesesPorMesYAnio(y) ?? y.meses;
            }
            // Con una sola lectura, la fecha puede estar mal leída: al comité.
            const antes = mala ? null : emitidoAntesDelFin(y);
            const x: Certificado = !antes || y.incongruente ? y : Number(y.lecturas ?? 1) >= 2 ? { ...y, incongruente: antes } : { ...y, enDuda: y.enDuda ?? `según una sola lectura, ${antes}` };
            const leida: FirmaLeida = { firma: x.firma === 'si' || x.firma === 'no' ? x.firma : 'no_se_sabe', emisor: String(x.emisor ?? '') };
            if (!defectoDeFirma(leida)) return x;
            const vista = await firmaEnLaImagen(x, profesional, texto, lector);
            if (!vista) return { ...x, enDuda: x.enDuda ?? `según el texto leído, ${defectoDeFirma(leida)}` };
            const final: FirmaLeida = { firma: vista.firma, emisor: vista.emisor || leida.emisor };
            const defecto = defectoDeFirma(final);
            // Ilegible no es lo mismo que sin firma: decide el comité (César, 30/12/2026).
            if (defecto && firmaIlegible(final)) return { ...x, enDuda: [x.enDuda, defecto].filter(Boolean).join('; ') };
            return defecto ? { ...x, sinEmisor: defecto } : x;
          }),
        );
        // No se computan: ni el cargo distinto sin funciones ni el que nadie firma.
        const noComputa = (x: Certificado) => !!x.otroCargo || !!x.sinEmisor || !!x.incongruente;
        const certificados = todos.filter((x) => !noComputa(x));
        // Una obra que el modelo dice haber leído tiene que estar en la oferta.
        const tieneObra = (x: Record<string, unknown>) => {
          const obra = plano(String(x.obraOServicio ?? ''));
          return !conLaObra || (obra.length >= 12 && sinAnexos.includes(obra.slice(0, 30)));
        };
        // No la nombra, pero la oferta trae documentos de esa prestación: se
        // cuenta como duda y lo ve el comité, no como incumplimiento.
        for (const x of certificados) {
          if (tieneObra(x) || x.enDuda) continue;
          const hojas = paginasDeLaPrestacion(paginas, String(x.empleador ?? '')).map(numeroDe).filter(Boolean).slice(0, 5);
          if (hojas.length) x.porRevisar = `el certificado no nombra la obra o servicio, pero la oferta trae otros documentos de ese empleador (pág. ${hojas.join(', ')}) que hay que revisar en conjunto`;
        }
        const meses = (x: Record<string, unknown>) => Number(x.meses) || 0;
        const conObra = certificados.filter((x) => tieneObra(x) || x.porRevisar).map((x): Certificado => (x.porRevisar ? { ...x, cumpleTipo: null, enDuda: x.porRevisar } : x));
        const periodos = (x: Certificado) => sinParalizaciones({ desde: x.desde, hasta: x.hasta }, Array.isArray(x.paralizaciones) ? (x.paralizaciones as Array<{ desde: unknown; hasta: unknown }>) : []);
        const uno = (x: Record<string, unknown>) => mesesSinTraslape([{ desde: x.desde, hasta: x.hasta }]) ?? meses(x);
        // Las fechas las suma el código; de los que les falta alguna, los
        // meses leídos. Lo recortado no vuelve a contarse entero.
        const suma = (xs: typeof certificados) => {
          const todosCon = mesesSinTraslape(xs.flatMap(periodos));
          if (todosCon !== null) return todosCon;
          return xs.some((x) => x.recorte || periodoImposible(x)) ? Math.round(xs.reduce((s, x) => s + uno(x), 0) * 10) / 10 : xs.reduce((s, x) => s + meses(x), 0);
        };
        const deQuien = (x: Certificado) => ({ empleador: String(x.empleador ?? ''), folio: String(x.folio ?? ''), meses: uno(x) });
        const bruto = todos.reduce((s, x) => s + uno(x), 0);
        const corridos = mesesSinTraslape(certificados) ?? suma(certificados);
        const enDuda = conObra.filter((x) => x.enDuda);
        const dias = diasSinTraslape(conObra.filter((x) => x.cumpleTipo !== false).flatMap(periodos));
        return [
          {
            cargo: c.cargo,
            profesional: String(pr.nombre ?? ''),
            exigidos: c.meses,
            conObra: suma(conObra),
            delTipo: suma(conObra.filter((x) => x.cumpleTipo !== false)),
            total: bruto,
            ...(dias !== null ? { dias } : {}),
            ...(enDuda.length
              ? {
                  seguros: suma(conObra.filter((x) => x.cumpleTipo !== false && !x.enDuda)),
                  enDuda: enDuda.map((x) => ({ empleador: String(x.empleador ?? ''), folio: String(x.folio ?? ''), meses: meses(x), motivo: String(x.enDuda) })),
                }
              : {}),
            ...(todos.some((x) => x.otroCargo) ? { otroCargo: todos.filter((x) => x.otroCargo).map((x) => ({ ...deQuien(x), cargo: String(x.cargo ?? '').trim() })) } : {}),
            ...(todos.some((x) => x.incongruente && !x.otroCargo) ? { incongruentes: todos.filter((x) => x.incongruente && !x.otroCargo).map((x) => ({ ...deQuien(x), motivo: String(x.incongruente) })) } : {}),
            ...(todos.some((x) => x.sinEmisor) ? { sinEmisor: todos.filter((x) => x.sinEmisor && !x.otroCargo).map((x) => ({ ...deQuien(x), motivo: String(x.sinEmisor) })) } : {}),
            ...(corridos - suma(certificados) >= 0.1 ? { paralizados: Math.round((corridos - suma(certificados)) * 10) / 10 } : {}),
            traslape: Math.max(0, Math.round((certificados.reduce((s, x) => s + uno(x), 0) - corridos) * 10) / 10),
            certificados: todos.map((x): CertificadoEvaluado => {
              const sinLaObra = !x.otroCargo && !x.sinEmisor && !x.incongruente && !tieneObra(x) && !x.porRevisar;
              const motivo = x.otroCargo
                ? `el cargo («${String(x.cargo ?? '').trim()}») es distinto del exigido y ningún documento de la oferta describe las funciones que cumplió`
                : x.sinEmisor
                  ? String(x.sinEmisor)
                  : x.incongruente
                    ? String(x.incongruente)
                    : sinLaObra
                      ? 'no indica la obra o servicio de la que proviene la experiencia'
                      : x.cumpleTipo === false
                        ? `no proviene del tipo de obra o servicio que exigen las Bases${String(x.motivoTipo ?? '').trim() ? ` (${String(x.motivoTipo).trim()})` : ''}`
                        : x.enDuda || x.porRevisar
                          ? String(x.enDuda ?? x.porRevisar)
                          : String(x.recorte ?? '');
              const noComputaEste = !!(x.otroCargo || x.sinEmisor || x.incongruente || sinLaObra || x.cumpleTipo === false);
              const suyos = diasSinTraslape(periodos(x));
              const obra = String(x.obraOServicio ?? '').trim();
              const clases = exigida && obra ? clasificarObra(obra) : [];
              const actividad = String(x.actividad ?? '').trim() || String(x.funciones ?? '').trim();
              return {
                ...(String(x.documento ?? '').trim() ? { documento: String(x.documento).trim().slice(0, 160) } : {}),
                // Solo la que está de verdad en la oferta.
                ...(actividad && consta(actividad) ? { actividad: actividad.slice(0, 300) } : {}),
                ...(noComputaEste ? { dias: 0 } : suyos !== null ? { dias: suyos } : {}),
                ...(clases.length ? { especialidad: [...new Set(clases.map((k) => NOMBRE_ESPECIALIDAD[k.especialidad]))].join(' / '), subespecialidad: [...new Set(clases.map((k) => k.subespecialidad))].join(' / ') } : {}),
                empleador: String(x.empleador ?? '').trim(),
                folio: String(x.folio ?? '').trim(),
                cargo: String(x.cargo ?? '').trim(),
                desde: String(x.desde ?? '').trim(),
                hasta: String(x.hasta ?? '').trim(),
                emitido: String(x.emitido ?? '').trim(),
                obra: String(x.obraOServicio ?? '').trim(),
                meses: noComputaEste ? 0 : Math.round(uno(x) * 10) / 10,
                estado: noComputaEste ? 'no_computa' : x.enDuda || x.porRevisar ? 'por_verificar' : 'computa',
                motivo,
              };
            }),
            sinObra: certificados
              .filter((x) => !tieneObra(x) && !x.porRevisar)
              .map((x) => ({ empleador: String(x.empleador ?? ''), folio: String(x.folio ?? ''), meses: meses(x) })),
            otroTipo: conObra
              .filter((x) => x.cumpleTipo === false)
              .map((x) => ({
                empleador: String(x.empleador ?? ''),
                folio: String(x.folio ?? ''),
                meses: meses(x),
                motivo: String(x.motivoTipo ?? '').trim(),
              })),
          },
        ];
      }))).flat();
    }),
  );
  return porCargo.flat();
}

const CRITERIO =
  'la Resolución N° 08305-2026-TCP-S2 exige que la experiencia del personal clave se acredite detallando de qué obras o servicios proviene, sin que basten el cargo y el plazo';

/**
 * Los meses de cada profesional para el factor que los puntúa. El cargo del
 * que no se leyó ningún certificado va sin cuenta: no saber no es «cero».
 */
export function personalVerificado(cargos: CargoDeBases[], resultados: ResultadoCargo[]) {
  return cargos.flatMap((c) => {
    const suyos = resultados.filter((r) => r.cargo === c.cargo);
    return suyos.length
      ? suyos.map((r) => ({ cargo: c.cargo, profesional: r.profesional, exigidos: c.meses, acreditados: (r.seguros !== undefined && r.seguros !== r.delTipo ? null : r.delTipo) as number | null }))
      : [{ cargo: c.cargo, profesional: '', exigidos: c.meses, acreditados: null }];
  });
}

/**
 * La observación para el ítem del cargo, y si lo deja sin cumplir. Solo
 * decide cuando con todos los certificados leídos se llega a lo exigido
 * y sin los observados no: si ni con todos se llega, la lista leída puede
 * estar incompleta y decide la lectura general.
 */
export function observacionDeCargo(r: ResultadoCargo): { noCumple: boolean; alComite: boolean; observacion: string } | null {
  const traslape = r.traslape ?? 0;
  // La duda solo importa si de ella depende llegar a lo exigido.
  const alComite = r.seguros !== undefined && r.delTipo >= r.exigidos && r.seguros < r.exigidos;
  if (r.sinObra.length === 0 && r.otroTipo.length === 0 && !r.otroCargo?.length && !r.sinEmisor?.length && !r.incongruentes?.length && !r.paralizados && traslape < 1 && !alComite) return null;
  const quien = r.profesional ? `${r.profesional}: ` : '';
  const partes: string[] = [];
  if (r.otroCargo?.length) {
    partes.push(
      `no se computa la experiencia de ${r.otroCargo.map((x) => `${x.empleador}${x.folio ? ` (folio ${x.folio})` : ''} como «${x.cargo}»`).join('; ')}: el cargo es distinto del exigido y ningún documento de la oferta —certificado, contrato, conformidad o términos de referencia— describe las funciones que cumplió, así que no hay prueba de que sean las del cargo requerido`,
    );
  }
  if (r.sinEmisor?.length) {
    partes.push(`no se computa ${r.sinEmisor.map((x) => `el certificado de ${x.empleador}${x.folio ? ` (folio ${x.folio})` : ''}, que ${x.motivo}`).join('; ')}`);
  }
  if (r.incongruentes?.length) {
    partes.push(`no se computa ${r.incongruentes.map((x) => `el certificado de ${x.empleador}${x.folio ? ` (folio ${x.folio})` : ''}, que ${x.motivo}`).join('; ')}`);
  }
  if (r.sinObra.length) {
    partes.push(
      `los certificados de ${r.sinObra.map((x) => `${x.empleador}${x.folio ? ` (folio ${x.folio})` : ''}`).join('; ')} no indican la obra o servicio de la que proviene la experiencia, y ningún otro documento de la oferta permite saberlo (${CRITERIO})`,
    );
  }
  if (r.otroTipo.length) {
    partes.push(
      `la experiencia de ${r.otroTipo
        .map((x) => `${x.empleador}${x.folio ? ` (folio ${x.folio})` : ''}${x.motivo ? ` — ${x.motivo}` : ''}`)
        .join('; ')} no proviene del tipo de obra o servicio que exigen las Bases para el cargo`,
    );
  }
  if (alComite) {
    partes.push(
      `no es seguro que la experiencia de ${r.enDuda!.map((x) => `${x.empleador}${x.folio ? ` (folio ${x.folio})` : ''} — ${x.motivo}`).join('; ')} valga para el cargo que exigen las Bases; sin ella se acreditan ${Math.round(r.seguros!)} de ${r.exigidos} meses y el comité debe decidirlo`,
    );
  }
  if (r.paralizados) partes.push(`se descuentan ${r.paralizados} meses de paralización o suspensión, que no son prestación efectiva`);
  if (traslape >= 1) partes.push(`hay ${traslape} meses traslapados entre sus certificados, que se cuentan una sola vez`);
  const decide = r.delTipo < r.exigidos && r.total >= r.exigidos;
  return {
    noCumple: decide,
    alComite: alComite && !decide,
    observacion: decide
      ? `${quien}${partes.join('; ')}. Con esa corrección se acreditan ${Math.round(r.delTipo)} de ${r.exigidos} meses exigidos.`
      : `${quien}${partes.join('; ')}${r.delTipo >= r.exigidos && !alComite ? `; aun así se alcanzan los meses exigidos (${Math.round(r.delTipo)} de ${r.exigidos})` : ''}.`,
  };
}
