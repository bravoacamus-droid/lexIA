/**
 * Dos preguntas sobre un certificado de experiencia del personal clave que
 * César resolvió en su documento 23 (14/12/2026): si el cargo que dice vale
 * para el que piden las Bases, y si se sabe quién lo emitió.
 *
 * EL CARGO
 *
 * Las Bases estándar mandan valorar los documentos de manera integral: no
 * se rechaza por la denominación si las actividades corresponden. De ahí su
 * cuadro de decisión:
 *   · A. El cargo coincide con el de las Bases: válido. No hace falta que el
 *     certificado detalle las funciones.
 *   · B. El cargo es otro y las funciones constan en el certificado o en
 *     otro documento de la oferta: válido si corresponden.
 *   · C. El cargo es otro y las funciones no constan en ningún lado: no se
 *     computa, por falta de prueba y no por rigidez literal.
 * «Coincide» incluye el cargo con un prefijo jerárquico o profesional:
 * «Jefe Responsable de Calidad» vale por «Responsable de calidad»
 * (Resolución N° 05569-2026-TCP-S1, fundamento 35). Uno neutro —«Ingeniero
 * de Campo», «Coordinador de Obra»— no.
 *
 * LA FIRMA
 *
 *   · trazo ilegible, pero el nombre y el cargo constan en el texto, el
 *     sello o el membrete: válido (7897-2026-TCP-S1);
 *   · sin firma: no se computa (9491-2026-TCP-S6), y no se busca fuera de la
 *     oferta quién pudo ser;
 *   · ilegible y sin que se lea el nombre en ninguna parte: hay dos posiciones
 *     del Tribunal, se subsana o no, y decide el comité (César, 30/12/2026;
 *     hasta ese día no se computaba). Ver `copia_ilegible`, en
 *     `criterios-resueltos.ts`;
 *   · firma escaneada, o de un integrante del consorcio emisor en lugar de
 *     su representante común: no lo invalida (8071-2026-TCP-S6 y
 *     8100-2026-TCP-S1).
 *
 * Es puro: lo usa `personal.ts`, que pone las lecturas.
 */
// Sin tildes ni mayúsculas, pero con su puntuación: «y/o» y las comas
// separan los cargos que admiten las Bases (`equipos.plano` las quita).
const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

// Nombran la jerarquía o el lugar, no la especialidad.
const GENERICA = /^(?:obra|servic|jefe|especi|respon|superv|encarg|profes|genera|person|clave|coordi|asiste|tecnic|ingeni|gerent|admini)/;
const PROFESION = /^(?:ingeni|arquit|licenc|bachil|profes|titula|colegi)/;
const VACIA = /^(?:para|como|con|del|los|las|una|uno|que|por|este|esta|desde|hasta)$/;

const raices = (t: string): string[] =>
  plano(t)
    .replace(/\([oa]s?\)|\/[ao]\b/g, ' ')
    .split(/[^\p{L}]+/u)
    .filter((w) => w.length >= 4 && !VACIA.test(w))
    .map((w) => w.slice(0, 6));

/**
 * Los cargos que admiten las Bases para un puesto: el suyo y los que
 * enumeran después de «como», «cargo de» o «en el cargo» («como chef y/o jefe de cocina y/o
 * asistente de cocina en preparación…»).
 */
export function cargosAdmitidos(cargo: string, exigencia: string): string[] {
  const salida = [cargo];
  for (const m of plano(exigencia).matchAll(/\b(?:como|cargos? de|puestos? de|desempenandose como)\s*:?\s+([^.;]{4,500})/g)) {
    for (const parte of m[1].split(/\s*(?:\by\/o\b|\bo\b|,|\/)\s*/)) {
      // «…, en la ejecución y/o supervisión, en la especialidad…»: ahí ya no se
      // enumeran cargos sino el tipo de obra.
      if (/^(?:en?|de)\s+(?:la|el|las|los|obras?|servicios?|proyectos?)\b/.test(parte.trim())) break;
      // El cargo acaba donde empieza el tipo de obra o la actividad: «… en
      // la ejecución de obras similares».
      const c = parte.split(/\s+en\s+(?:la\s+|el\s+)?(?:ejecucion|supervision|elaboracion|preparacion|obras?|servicios?|proyectos?|general|entidad|empresa|el sector|sector|mantenimiento|actividad)/)[0].trim();
      if (c.length >= 4 && c.split(' ').length <= 9) salida.push(c);
    }
  }
  return [...new Set(salida)];
}

/** Escenario A: el cargo del certificado es el de las Bases, o lo contiene con un prefijo. */
export function cargoCoincide(delCertificado: string, cargo: string, exigencia = ''): boolean {
  const suyas = new Set(raices(delCertificado));
  if (suyas.size === 0) return false;
  // «Responsable en ejecución» es el residente de obra (César, 14/12/2026).
  if (/\bresident/.test(plano(cargo)) && /\bresponsable (?:de|en) (?:la )?ejecucion\b/.test(plano(delCertificado))) return true;
  return cargosAdmitidos(cargo, exigencia).some((c) => {
    const pide = raices(c).filter((r) => !PROFESION.test(r));
    // «Jefe» o «especialista» a secas no identifican ninguna función.
    return pide.some((r) => !GENERICA.test(r)) && pide.every((r) => suyas.has(r));
  });
}

/**
 * Si las Bases piden que la experiencia sea en cierto tipo de obras o
 * servicios. Solo entonces el certificado tiene que nombrar la obra: en la
 * Resolución N° 08305-2026-TCP-S2 no se pudo comprobar que la experiencia
 * fuera en las obras similares que pedían las Bases. Si solo piden el cargo,
 * los datos mínimos del certificado no incluyen la obra (César, 14/12/2026).
 * Y aun entonces no tiene que decirlo el certificado mismo: si la oferta trae
 * el contrato, la conformidad, los términos de referencia o la resolución de
 * esa prestación, «el evaluador está obligado a validar la experiencia
 * mediante una revisión integral» (`paginasDeLaPrestacion`, en `personal.ts`).
 */
export function pideTipoDeObra(exigencia: string): boolean {
  const t = plano(exigencia);
  const desde = t.search(/\b(?:meses|anos?)\b/);
  const pide = desde < 0 ? t : t.slice(desde);
  return (
    // «obras similares», «servicios iguales o similares al objeto».
    /\b(?:obras?|servicios?|proyectos?|consultorias?|contrataciones|prestaciones|mantenimientos?)\b[^.]{0,60}\b(?:similar|igual)/.test(pide) ||
    /\b(?:sub)?especialidad(?:es)?\b[^.]{0,60}\btipologia|\btipologias?\b/.test(pide) ||
    // «en la ejecución de obras viales», «en proyectos de saneamiento»; no
    // «en obras en general», que el propio cargo acredita.
    /\b(?:en|de)\s+(?:la\s+)?(?:(?:ejecucion|supervision|elaboracion|inspeccion|residencia)(?:\s+y\/o\s+[a-z]+)*\s+de\s+)?(?:obras?|proyectos?|carreteras|edificaciones|infraestructura|mantenimiento vial)\b(?!\s*(?:$|[.,;)]|en general|publicos? y\/o privados?|publicas? y\/o privadas?|en el sector|en entidades))/.test(pide)
 );
}

export interface FirmaLeida {
  /** Si hay firma: manuscrita, digital o escaneada. */
  firma: 'si' | 'no' | 'no_se_sabe';
  /** El nombre de quien firma, en el texto, el sello o el membrete. */
  emisor: string;
}

/** Hay firma, pero no se lee de quién es: lo decide el comité, no el código. */
export const firmaIlegible = (x: FirmaLeida): boolean => x.firma === 'si' && !x.emisor.trim();

/** Por qué no se sabe quién emitió el certificado; null si se sabe. */
export function defectoDeFirma(x: FirmaLeida): string | null {
  if (x.firma === 'no')
    return 'no está firmado —ni firma manuscrita, ni digital, ni escaneada—, y consignar los datos de una persona no equivale a suscribirlo (Resolución N° 9491-2026-TCP-S6)';
  if (firmaIlegible(x))
    return 'la firma es ilegible y no se lee el nombre de quien lo suscribe en el texto, el sello ni el membrete. Si el nombre está en el original y solo falla la copia, hay dos posiciones: se subsana con la misma constancia legible (Resoluciones N° 4104-2026-TCP-S1 y N° 9547-2026-TCP-S2), o el documento no es idóneo y no se computa (Resolución N° 5037-2025-TCP-S6)';
  return null;
}

/** El reparo se apoya solo en que el documento no detalla las funciones. */
export const soloFaltanFunciones = (motivo: string) => {
  const t = plano(motivo);
  return /\b(?:no|sin|falta)\b[^.]{0,80}\b(?:funcion|actividad|labor|tarea)/.test(t) && !/\b(?:otr[oa]s? (?:obra|servicio|tipo|especialidad)|no es similar|distint[oa] (?:obra|tipo|especialidad)|no corresponde a (?:una )?(?:obra|servicio))/.test(t);
};
