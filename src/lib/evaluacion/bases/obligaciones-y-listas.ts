/**
 * Obligaciones sin plazo y listas de protección personal que no coinciden.
 *
 * POR QUÉ (César, documento 32, 28/12/2026)
 *
 * Comparó una evaluación nuestra con lo que después dispuso el OECE sobre
 * el mismo requerimiento. No habíamos visto que:
 *   · la confidencialidad era «indefinida» en un numeral y de diez años en
 *     otro;
 *   · un numeral pedía tres equipos de protección personal y otro, cinco.
 * En la prueba con IA de ese día la primera tampoco salió: por eso las dos
 * van por código. Las demás comparaciones entre partes del documento las
 * hace la lectura de conjunto (`requerimiento/lectura-de-conjunto.ts`,
 * parte «consistencia»).
 *
 * Y si la confidencialidad tiene dos plazos distintos (diez años en el
 * requerimiento y otro en la proforma), también se avisa: es su «BAS-06»
 * (Pronunciamiento N° 729-2026/OECE-DSAT, que dejó un solo plazo).
 *
 * SUS REGLAS PARA NO EQUIVOCARSE
 *   · Una obligación sin plazo no es ilegal por sí sola si una ley la
 *     sostiene: si la cláusula nombra datos personales, historias clínicas
 *     o secretos protegidos, se consulta.
 *   · No se da por buena la lista más larga: se pide uniformarla según lo
 *     que de verdad haga falta. Y dos listas para puestos o riesgos
 *     distintos no se contradicen.
 *
 * LO QUE RESOLVIÓ EL OECE, LEÍDO EN LA BIBLIOTECA EL 28/12/2026
 *   · 280-2026 y 286-2026: la confidencialidad perpetua, o que sigue
 *     «incluso luego de la culminación», contraviene el 44.6 del
 *     Reglamento. El segundo la dejó hasta la conformidad.
 *   · 195-2026: de «a perpetuidad» a tres años. 645-2026: de indefinida a
 *     dos. 073-2026: la Entidad propuso cinco y quedó en dos, porque «debe
 *     ser proporcional al plazo de prestación». No hay un número fijo.
 */
import type { PrecedenteFijo } from './precedentes-fijos';
import type { FichaDelPunto, PuntoHallado } from './personal-y-garantia';
import { literal, renglon } from './renglon';
import { plegarConLongitud } from './similares-obras';

type Tramo = { inicio: number; fin: number; frase: string };

// ───────────── Obligaciones sin plazo ─────────────

const RESERVA = /confidencial|\breserva\b|\bsecreto\b|no\s+(?:divulg|revel)/;
const OTRA_OBLIGACION = /\bcustodi|conserva(?:r|cion)\s+(?:de\s+)?(?:la\s+|los\s+)?(?:informacion|document|archiv|registr)|garantia|soporte\s+tecnico|repuestos?|responsabilidad/;
/** No es una obligación que siga después: es cómo se trabaja, o un derecho que se cede. */
const NO_ES = /fiel\s+cumplimiento|contrato\s+(?:de\s+trabajo|laboral)|\bplanilla|inscripcion|certificad\w+|propiedad\s+intelectual|derechos\s+(?:de\s+autor|patrimoniales)|licencia\w*|personal\s+(?:de\s+manera\s+)?permanente|supervision\s+permanente/;
const SIN_FIN =
  /\bindefinidamente\b|\b(?:de\s+)?(?:manera|forma|caracter|duracion|vigencia)\s+(?:indefinid|indeterminad|ilimitad|perpetu)[oa]|\b(?:tiempo|plazo|periodo)\s+(?:indefinido|indeterminado|ilimitado)|\bperpetu(?:idad|amente|[oa])\b|\bsin\s+limit(?:e|es|acion)\s+(?:de\s+)?(?:tiempo|plazo|temporal)|\btodo\s+el\s+tiempo\s+que\s+(?:la\s+entidad|esta)\b/g;
/** «Permanente» también describe cómo se atiende o se vigila: solo vale para la reserva. */
const PERMANENTE = /\b(?:de\s+(?:manera|forma)\s+permanente|permanentemente|con\s+caracter\s+permanente)\b/g;
const DESPUES =
  /\b(?:aun|incluso|inclusive|tambien|subsist\w+|continu\w+|manten\w+|vigente)\b[^.;]{0,80}?\b(?:despues|luego|posterior\w*|posterioridad)\s+(?:de|a|al|del)\s+(?:(?:la|el|su|que|haber|haya)\s+)*(?:culmin|termin|conclu|finaliz|vencim|extin|resoluc|cese)\w*/g;
const PLAZO = /(?:\d+\s*\)?|\b(?:un|dos|tres|cuatro|cinco|seis|diez))\s*(?:anos?|meses|mes)\b/;
/**
 * «…mientras la información conserve su carácter confidencial» tiene un fin
 * que se puede determinar, y así lo dicen los modelos de César para los
 * contratos menores (M01 a M03). No se observa hasta que él diga otra cosa.
 */
const DETERMINABLE = /mientras\s+(?:la\s+|dicha\s+|esta\s+)?(?:informacion|documentacion)[^.;]{0,40}\b(?:conserv|manten|teng|sea)\w*/;
/** Una ley puede sostener que la reserva no termine. */
const LO_SOSTIENE_UNA_LEY = /datos\s+personales|29733|historias?\s+clinicas?|secreto\s+(?:bancario|tributario|profesional)|seguridad\s+nacional|informacion\s+(?:secreta|clasificada)/;

export function obligacionSinPlazo(texto: string): PuntoHallado | null {
  const plano = plegarConLongitud(texto);
  const halladas: Array<Tramo & { deLey: boolean }> = [];
  const probar = (re: RegExp, soloReserva: boolean, sinPlazoCerca: boolean) => {
    for (const m of plano.matchAll(re)) {
      const pos = m.index ?? 0;
      const [inicio, fin] = renglon(texto, pos, pos + m[0].length);
      const oracion = plano.slice(inicio, fin);
      // El rótulo («14. CONFIDENCIALIDAD») queda fuera del renglón.
      const conRotulo = `${plano.slice(Math.max(0, inicio - 60), inicio)} ${oracion}`;
      const reserva = RESERVA.test(conRotulo);
      if (!reserva && (soloReserva || !OTRA_OBLIGACION.test(oracion))) continue;
      if (NO_ES.test(oracion) && !RESERVA.test(oracion)) continue;
      if (/\bno\s+(?:podra|puede|sera|debe)\s+ser\b[^.;]{0,30}$/.test(plano.slice(inicio, pos))) continue;
      // «…y por dos años posteriores a su culminación» sí tiene plazo.
      if (sinPlazoCerca && PLAZO.test(plano.slice(inicio, fin + 220))) continue;
      if (halladas.some((h) => inicio < h.fin && h.inicio < fin)) continue;
      halladas.push({ inicio, fin, frase: literal(texto, inicio, fin), deLey: LO_SOSTIENE_UNA_LEY.test(plano.slice(Math.max(0, inicio - 200), fin + 200)) });
    }
  };
  probar(SIN_FIN, false, false);
  probar(PERMANENTE, true, false);
  // Si otra cláusula ya dice hasta cuándo, «aun después del contrato» se lee con ella.
  if (!DETERMINABLE.test(plano)) probar(DESPUES, true, true);
  halladas.sort((a, b) => a.inicio - b.inicio);
  const [primera, ...resto] = halladas;
  if (!primera) return plazosDistintos(texto, plano);
  // El otro numeral que sí le pone plazo.
  const conPlazo = [...plano.matchAll(/confidencial\w*[^;]{0,320}?\d+\s*\)?\s*(?:anos?|meses)\b/g)]
    .map((m) => renglon(texto, (m.index ?? 0) + m[0].length - 4, (m.index ?? 0) + m[0].length))
    .find(([a, b]) => !halladas.some((h) => a < h.fin && h.inicio < b));
  return {
    regla: 'duracion',
    inicio: primera.inicio,
    fin: primera.fin,
    frase: primera.frase,
    repetido: resto.map(({ inicio, fin, frase }) => ({ inicio, fin, frase })),
    nota: {
      deLey: halladas.every((h) => h.deLey),
      reserva: RESERVA.test(plano.slice(Math.max(0, primera.inicio - 60), primera.fin)),
      ...(conPlazo ? { enOtraParte: literal(texto, ...conPlazo).replace(/^\[[^\]]*\]\s*/, '') } : {}),
    },
  };
}

/** Entre «confidencial» y el plazo se habla de otra cosa: ese plazo no es el suyo. */
const DE_OTRA_COSA = /garantia|experiencia|penalidad|mantenimiento|plazo\s+de\s+(?:entrega|ejecucion|prestacion|pago)|entregable|capacitacion|vicios\s+ocultos|responsabilidad\s+(?:del\s+contratista|por)|soporte|suscripcion\s+del\s+contrato/;
const EN_LETRAS: Record<string, number> = { un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, diez: 10 };

/** La confidencialidad con un plazo en un numeral y otro distinto en otro. */
function plazosDistintos(texto: string, plano: string): PuntoHallado | null {
  const plazos: Array<Tramo & { meses: number; dicho: string }> = [];
  for (const m of plano.matchAll(/(?:confidencial\w*|\breserva\s+(?:de|sobre)\s+(?:la\s+)?informacion)([^;]{0,420}?)\b(?:(\d{1,2})\s*\)?|(un|dos|tres|cuatro|cinco|seis|diez))\s*(anos?|meses|mes)\b/g)) {
    if (DE_OTRA_COSA.test(m[1])) continue;
    const n = m[2] ? Number(m[2]) : EN_LETRAS[m[3]];
    const pos = (m.index ?? 0) + m[0].length;
    const [inicio, fin] = renglon(texto, pos - 4, pos);
    plazos.push({ inicio, fin, frase: literal(texto, inicio, fin), meses: /^a/.test(m[4]) ? n * 12 : n, dicho: `${n} ${m[4].replace('ano', 'año')}` });
  }
  const [a] = plazos;
  const b = plazos.find((x) => x.meses !== a.meses && (x.inicio >= a.fin || x.fin <= a.inicio));
  if (!a || !b) return null;
  return { regla: 'duracion', inicio: a.inicio, fin: a.fin, frase: a.frase, repetido: [{ inicio: b.inicio, fin: b.fin, frase: b.frase }], nota: { reserva: true, distintos: [a.dicho, b.dicho] } };
}

// ───────────── Listas de equipos de protección personal ─────────────

const EQUIPOS: Array<[string, RegExp]> = [
  ['casco', /\bcascos?\b/],
  ['chaleco', /\bchalecos?\b/],
  ['calzado de seguridad', /\b(?:botas?|botines?|zapatos?|calzado)\b/],
  ['guantes', /\bguantes?\b/],
  ['lentes de seguridad', /\b(?:lentes?|gafas?|anteojos)\b/],
  ['mascarilla o respirador', /\b(?:mascarillas?|respirador(?:es)?|barbijos?)\b/],
  ['protección auditiva', /\b(?:tapones?|orejeras?|protector(?:es)?\s+auditivos?|proteccion\s+auditiva)\b/],
  ['arnés', /\barnes(?:es)?\b/],
  ['careta o protector facial', /\b(?:caretas?|protector(?:es)?\s+facial(?:es)?)\b/],
  ['ropa de trabajo', /\b(?:overol(?:es)?|mamelucos?|ropa\s+de\s+trabajo|uniformes?)\b/],
];
const PROTECCION = /\b(?:equipos?|implementos?|elementos?)\s+de\s+(?:proteccion|seguridad)(?:\s+(?:personal|individual))?\b|\bepps?\b/;
const LISTA_ABIERTA = /entre\s+otr|\betc\b|y\s+(?:los\s+)?demas|segun\s+(?:corresponda|el\s+riesgo|la\s+actividad)|como\s+minimo|por\s+ejemplo|tales\s+como|u\s+otr/;
/** Para quién o para qué es la lista. */
const PARA = /\b(?:altura|electric\w*|quimic\w*|soldadura|fumigaci\w+|residuos|espacios?\s+confinados?|visitantes?|supervisor\w*|operari\w+|conductor\w*|chofer\w*|ingenier\w+|cociner\w*|vigilant\w*)\b/g;

/**
 * Dos listas cerradas de lo mismo con distinto contenido. Si una dice
 * «entre otros», o cada una es para otro puesto o riesgo, no se afirma nada.
 */
export function listasDeProteccion(texto: string): PuntoHallado | null {
  const plano = plegarConLongitud(texto);
  const listas: Array<Tramo & { tiene: string[]; para: string }> = [];
  // Cada equipo puede venir en su viñeta: la lista es la seguidilla, y se
  // corta donde pasan más de noventa letras sin nombrar otro.
  const menciones = EQUIPOS.flatMap(([, re]) => [...plano.matchAll(new RegExp(re.source, 'g'))].map((m) => [m.index ?? 0, (m.index ?? 0) + m[0].length] as [number, number])).sort((a, b) => a[0] - b[0]);
  const grupos: Array<[number, number]> = [];
  for (const [a, b] of menciones) {
    const ultimo = grupos[grupos.length - 1];
    const enMedio = ultimo ? plano.slice(ultimo[1], a) : '';
    // Otro rótulo, u otro numeral («4.3 …»), empieza otra lista.
    if (ultimo && a - ultimo[1] < 90 && !PROTECCION.test(enMedio) && !/\s\d+(?:\.\d+)+\.?\s/.test(enMedio)) ultimo[1] = b;
    else grupos.push([a, b]);
  }
  for (const [desde, hasta] of grupos) {
    const inicio = renglon(texto, desde, desde + 1)[0];
    const fin = renglon(texto, hasta - 1, hasta)[1];
    const oracion = plano.slice(inicio, fin);
    // El rótulo de la lista puede estar en el renglón de antes.
    const antes = plano.slice(Math.max(0, inicio - 130), inicio);
    const tiene = EQUIPOS.filter(([, re]) => re.test(oracion)).map(([n]) => n);
    if (tiene.length < 2 || !PROTECCION.test(`${antes} ${oracion}`) || LISTA_ABIERTA.test(`${antes.slice(-60)} ${plano.slice(inicio, fin + 60)}`)) continue;
    listas.push({ inicio, fin, frase: literal(texto, inicio, fin), tiene, para: [...new Set([...`${antes} ${oracion}`.matchAll(PARA)].map((x) => x[0].slice(0, 6)))].sort().join() });
  }
  for (const [i, a] of listas.entries()) {
    const b = listas.slice(i + 1).find((x) => x.para === a.para && x.tiene.join() !== a.tiene.join());
    if (!b) continue;
    return {
      regla: 'proteccion',
      inicio: a.inicio,
      fin: a.fin,
      frase: a.frase,
      repetido: [{ inicio: b.inicio, fin: b.fin, frase: b.frase }],
      nota: { soloEnLaPrimera: a.tiene.filter((x) => !b.tiene.includes(x)), soloEnLaOtra: b.tiene.filter((x) => !a.tiene.includes(x)) },
    };
  }
  return null;
}

// ───────────── Lo que se dice ─────────────

const p = (numero: string, criterio: string): PrecedenteFijo => ({ tipo: 'pronunciamiento', numero, criterio });

export const PRECEDENTES_DE_LA_DURACION: PrecedenteFijo[] = [
  p('Pronunciamiento N° 280-2026/OECE-DSAT', 'La confidencialidad «de manera perpetua» deja al contratista obligado sin fin después del contrato y contraviene el numeral 44.6 del Reglamento.'),
  p('Pronunciamiento N° 286-2026/OECE-DSAT', 'La obligación seguía «incluso luego de la culminación» sin decir hasta cuándo: se limitó a la vigencia del contrato, hasta la conformidad.'),
  p('Pronunciamiento N° 195-2026/OECE-DSAT', 'La confidencialidad «a perpetuidad» se cambió por un plazo de tres años.'),
  p('Pronunciamiento N.° 645-2026/OECE-DSAT', 'De una reserva indefinida se pasó a la vigencia del contrato y dos años más.'),
  p('Pronunciamiento N° 073-2026/OECE-DSAT', 'La Entidad propuso cinco años y quedó en dos: el plazo debe ser proporcional al de la prestación.'),
];

export const PRECEDENTE_DE_LOS_DOS_PLAZOS: PrecedenteFijo[] = [
  p('Pronunciamiento N° 729-2026/OECE-DSAT', 'La confidencialidad tenía condiciones distintas en el requerimiento y en otras partes de las bases: se dejó un solo plazo en todas.'),
];

const enumerar = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0]);
const LEY = 'Ley N° 32069, Ley General de Contrataciones Públicas';
const REGLAMENTO = 'Reglamento de la Ley N° 32069';
const CLARO = { norma: LEY, articulo: 'Numeral 46.4 del artículo 46 (el requerimiento se formula de manera clara y objetiva)' };
const DESPROPORCION = { norma: REGLAMENTO, articulo: 'Numeral 44.6 del artículo 44 (sin exigencias desproporcionadas e innecesarias)' };

export function fichaDeLaDuracion(x: PuntoHallado, documento: 'El requerimiento' | 'Las bases', menor: boolean): FichaDelPunto {
  const { deLey, reserva, enOtraParte, distintos } = x.nota ?? {};
  if (distintos) {
    return {
      control: '5.2.1',
      solicitudEs: 'modificar',
      tipo: 'observacion',
      severidad: 'medio',
      clase: 'inconsistencia',
      titulo: 'La confidencialidad tiene dos plazos distintos',
      problema: `${documento} ${documento === 'Las bases' ? 'fijan' : 'fija'} la confidencialidad en ${distintos[0]} en una parte («${x.frase.replace(/[.;]$/, '')}») y en ${distintos[1]} en otra («${x.repetido[0]?.frase.replace(/[.;]$/, '')}»).`,
      porQueImporta: 'El contratista no sabe hasta cuándo queda obligado, y la Entidad puede reclamarle con el plazo que le convenga. Si las dos cláusulas protegen información distinta, hay que decirlo en cada una.',
      solicitud: 'Se solicita dejar un solo plazo de confidencialidad, proporcional a la duración de la prestación y a lo sensible de la información, contado desde la misma fecha en todas las partes del documento.',
      correccion: 'El área usuaria define un plazo y desde cuándo se cuenta, y lo repite igual en el requerimiento, en la proforma del contrato y en los anexos. No se adopta el más largo solo por serlo.',
      fundamento: menor ? [CLARO] : [CLARO, DESPROPORCION],
      tema: /confidencial|reserva/i,
      salvo: /otras\s+penalidades|garant[íi]a\s+comercial/i,
    };
  }
  const pone = documento === 'Las bases' ? 'ponen' : 'pone';
  const que = reserva ? 'la obligación de confidencialidad' : 'esta obligación';
  const otra = enOtraParte ? ` En otra parte sí le fija un plazo: «${enOtraParte.replace(/[.;]$/, '')}». Las dos no pueden cumplirse a la vez.` : '';
  const repite = x.repetido.length ? ` Lo mismo se lee en: ${x.repetido.slice(0, 3).map((r) => `«${r.frase.replace(/[.;]$/, '').slice(0, 160)}»`).join('; ')}.` : '';
  const comun = {
    control: '5.2.1',
    solicitudEs: 'modificar' as const,
    problema: `${documento} no le ${pone} un plazo a ${que}: sigue después del contrato y no se sabe hasta cuándo.${otra}${repite}`,
    porQueImporta: 'El contratista queda obligado, y expuesto a que se le reclame, por un tiempo que nadie puede calcular ni poner en su precio. El plazo que siga a la prestación debe ser proporcional a lo que dura el servicio y a la información que se entrega.',
    fundamento: menor ? [CLARO] : [DESPROPORCION, CLARO],
    tema: /confidencial|reserva|indefinid|indeterminad|perpetu|custodia|sin\s+(?:l[íi]mite|plazo)|temporal/i,
    salvo: /otras\s+penalidades|garant[íi]a\s+comercial/i,
  };
  const correccion = `Fijar hasta cuándo rige ${que}: durante el contrato y, si hace falta, por un plazo posterior determinado, contado desde la conformidad. El área usuaria lo define en proporción a la duración de la prestación y a lo sensible de la información, y lo deja igual en todo el documento.`;
  if (deLey) {
    return {
      ...comun,
      tipo: 'consulta',
      severidad: 'bajo',
      clase: 'por_sustentar',
      titulo: `Confirmar por qué ${que} no tiene plazo`,
      solicitud: `Se consulta a la Entidad:\n1. ¿Qué norma sostiene que esta obligación no termine, y a qué información alcanza?\n2. Para la demás información, ¿cuál es el plazo posterior a la conformidad?`,
      correccion: `Separar la información que una ley protege sin plazo, citando esa ley, de la demás. ${correccion}`,
    };
  }
  return {
    ...comun,
    tipo: 'observacion',
    severidad: 'medio',
    clase: enOtraParte ? 'inconsistencia' : 'restriccion_injustificada',
    titulo: `${reserva ? 'La confidencialidad' : 'Una obligación posterior al contrato'} no tiene un plazo${enOtraParte ? ' y en otra parte sí' : ''}`,
    solicitud: `Se solicita fijar un plazo determinado para ${que}, proporcional a la duración de la prestación, y dejarlo igual en todas las partes del documento.`,
    correccion,
  };
}

export function fichaDeLaProteccion(x: PuntoHallado, documento: 'El requerimiento' | 'Las bases'): FichaDelPunto {
  const { soloEnLaPrimera = [], soloEnLaOtra = [] } = x.nota ?? {};
  const dif = [
    ...(soloEnLaOtra.length ? [`${enumerar(soloEnLaOtra)} solo ${soloEnLaOtra.length > 1 ? 'están' : 'está'} en la segunda`] : []),
    ...(soloEnLaPrimera.length ? [`${enumerar(soloEnLaPrimera)}, solo en la primera`] : []),
  ].join('; ');
  return {
    tipo: 'observacion',
    severidad: 'medio',
    clase: 'inconsistencia',
    control: '2.2.13',
    solicitudEs: 'modificar',
    titulo: 'Las listas de equipos de protección personal no coinciden',
    problema: `${documento} ${documento === 'Las bases' ? 'traen' : 'trae'} dos listas distintas de equipos de protección personal: «${x.frase.replace(/[.;]$/, '')}» y «${x.repetido[0]?.frase.replace(/[.;]$/, '')}». ${dif.charAt(0).toUpperCase()}${dif.slice(1)}.`,
    porQueImporta: 'Cada postor puede calcular su costo con una lista distinta, y en la ejecución no se sabe cuál se exige ni qué se penaliza.',
    solicitud: 'Se solicita precisar qué equipos de protección personal debe entregar el contratista y dejar la misma lista en todo el documento o, si son para puestos o riesgos distintos, decirlo en cada una.',
    correccion: 'Definir una sola lista según los riesgos de las tareas y repetirla igual en todas las partes. No se adopta la más larga solo por serlo: el área usuaria confirma qué hace falta. Si cada lista es para un puesto o un riesgo distinto, indicarlo.',
    fundamento: [CLARO],
    tema: /protecci[óo]n\s+personal|\bEPPs?\b|equipos?\s+de\s+(?:protecci[óo]n|seguridad)/i,
    salvo: /otras\s+penalidades/i,
  };
}
