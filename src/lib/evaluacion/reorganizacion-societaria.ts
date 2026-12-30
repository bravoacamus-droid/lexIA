/**
 * La experiencia que viene de otra empresa: cambio de nombre,
 * transformación, fusión o escisión.
 *
 * POR QUÉ (César, documento 32, fase 7, 28/12/2026)
 *
 * «Cuando el postor pretenda acreditar experiencia proveniente de otra
 * persona jurídica como consecuencia de una reorganización societaria,
 * verifica que haya presentado la documentación sustentatoria de la
 * transmisión y la declaración jurada correspondiente al literal c) del
 * numeral 72.3». A-LexIA veía a otro contratista en los documentos y lo
 * dejaba siempre al comité, sin buscar en la oferta la escritura que lo
 * explicaba («buscar evidencias en la totalidad de la oferta, incluso fuera
 * de la sección evaluada») ni decir que faltaba la declaración.
 *
 * LAS REGLAS, cotejadas con la biblioteca el 28/12/2026
 *   · La misma persona jurídica con otro nombre: la declaración no se exige.
 *   · Fusión o escisión sin la declaración que piden las bases: no se
 *     subsana, porque es un documento que emite el propio postor
 *     (Resoluciones N° 651-2019-TCE-S1 y N° 9097-2026-TCP-S3). La
 *     contratación no se cuenta y se ve si las demás alcanzan.
 *   · En una escisión solo pasa lo que está en el bloque que se transfiere:
 *     el contrato tiene que reconocerse ahí.
 *
 * LO QUE RESPONDIÓ CÉSAR EL 29/12/2026 (pregunta 15), cotejado ese día
 *   · Transformación (la misma persona, otro tipo de sociedad): se prioriza
 *     que la declaración NO se exige (Resolución N° 8710-2026-TCP-S3,
 *     fundamentos 41 a 48). La otra Sala la exige pero deja subsanarla
 *     (Resolución N° 4678-2026-TCP-S4): se dicen las dos y con ninguna se
 *     descalifica. Antes iba siempre al comité.
 *   · La N° 9097-2026-TCP-S3 resolvió una fusión: en una escisión se dice que
 *     se aplica por similitud.
 *   · La declaración presentada con un dato que falta es subsanable (78.1);
 *     la que no se presentó, no. La escritura o la partida se ven aparte
 *     (78.2).
 *   · Cambio de denominación: la experiencia sigue siendo suya, lo prueba el
 *     asiento registral y la declaración no se exige (Resolución N°
 *     3396-2024-TCE-S6 y Opinión N° 173-2019/DTN, que César envió el
 *     30/12/2026).
 *   · La declaración que sobra, porque la experiencia es propia, no quita ni
 *     pone nada (Resolución N° 9047-2026-TCP-S1).
 *
 * Lo hace el código sobre el texto de las páginas. No encontrar una hoja no
 * es que no exista: si la oferta tiene páginas que no se pudieron leer, o si
 * no aparece la que une a las dos empresas, decide el comité.
 */
const plano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ%.]+/g, ' ')
    .replace(/(?<!\d)\.|\.(?!\d)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export type ClaseDeReorganizacion = 'mismo_nombre_anterior' | 'transformacion' | 'fusion' | 'escision';

export interface Reorganizacion {
  /** `null` si no se encontró la hoja que une a las dos empresas. */
  clase: ClaseDeReorganizacion | null;
  /** Las páginas que lo sustentan. */
  paginas: number[];
  /** La página de la declaración jurada del numeral 72.3. */
  declaracion: number | null;
  efecto: 'computa' | 'no_computa' | 'comite';
  /** Lo que se escribe en la tarjeta del contrato. */
  nota: string;
  /** Lo que César pide ver de cada contrato (29/12/2026): de quién es, quién la aporta y qué pasa con la declaración. */
  datos: DatosDeLaTitularidad;
}

export interface DatosDeLaTitularidad {
  /** El titular original: a quién nombran los documentos. */
  titular: string;
  /** El postor o el integrante que la aporta; vacío si no se sabe cuál. */
  aportante: string;
  tipo: string;
  declaracion: string;
  /** Con las palabras de César: «No exigible», «Subsanable», «No subsanable»… */
  resultado: string;
}
const NOMBRE_DE_LA_CLASE: Record<ClaseDeReorganizacion, string> = {
  mismo_nombre_anterior: 'Propia (cambio de denominación)',
  transformacion: 'Propia (transformación societaria)',
  fusion: 'Transferida por fusión',
  escision: 'Transferida por escisión',
};

const GENERICAS =
  /^(?:consorcio|empresa|sociedad|anonima|cerrada|abierta|comercial|responsabilidad|limitada|individual|contratistas?|generales?|servicios?|ingenieria|ingenieros?|construcciones?|constructora|constructores|inversiones|negocios|grupo|corporacion|peru|asociados|consultores?|consultoria|multiservicios)$/;
const propias = (nombre: string) => plano(nombre).split(' ').filter((w) => w.length >= 3 && !/^(?:sac|eirl|srl|saa|sa|del|las|los|por|con)$/.test(w));
/** ¿La hoja nombra a esa empresa? Todas sus palabras propias; si solo tiene genéricas, el nombre seguido. */
export function laNombra(hoja: string, nombre: string): boolean {
  const palabras = propias(nombre);
  if (palabras.length === 0) return false;
  const distintivas = palabras.filter((w) => !GENERICAS.test(w));
  if (distintivas.length === 0) return hoja.includes(palabras.join(' '));
  // Una sola palabra corta («sol») puede ser cualquier cosa: va con la que la acompaña.
  if (distintivas.length === 1 && distintivas[0].length < 5) return hoja.includes(palabras.slice(0, 2).join(' '));
  return distintivas.every((w) => new RegExp(`\\b${w}\\b`).test(hoja));
}

const CAMBIO_DE_NOMBRE = /cambio de (?:su |la )?(?:denominacion|razon social|nombre)|modific\w+ (?:de |su |la )*(?:denominacion|razon) social|nueva denominacion|anterior(?:mente)? (?:denominacion|denominada)|antes denominada|cuya denominacion (?:anterior|era)/;
const TRANSFORMACION = /transformacion (?:societaria|de (?:la |su )?(?:empresa|sociedad|eirl|srl|sac))|se transform[ao] (?:en|a) |(?:acuerdo|escritura(?: publica)?|junta general) de transformacion/;
const FUSION = /fusion por (?:absorcion|incorporacion|constitucion)|(?:sociedad|empresa) absorb(?:ente|ida)|(?:proyecto|escritura(?: publica)?|acuerdo|junta general) de fusion/;
// «En caso de fusión, escisión o transformación…» es una cláusula de cualquier contrato: no cuenta.
const ESCISION = /escision (?:parcial|total|societaria|de (?:la |su |un )?(?:bloque|sociedad|empresa|patrimonio))|(?:escritura(?: publica)?|proyecto|acuerdo|junta general|por) (?:de )?escision|sociedad escindida|bloque patrimonial|segregacion (?:de |del )?(?:un )?(?:bloque|patrimoni)|reorganizacion simple/;

const claseDe = (hoja: string): ClaseDeReorganizacion | null =>
  ESCISION.test(hoja) ? 'escision' : FUSION.test(hoja) ? 'fusion' : TRANSFORMACION.test(hoja) ? 'transformacion' : CAMBIO_DE_NOMBRE.test(hoja) ? 'mismo_nombre_anterior' : null;

/**
 * La declaración jurada del literal c) del numeral 72.3: el postor declara
 * que la experiencia que recibió no es de una empresa inhabilitada.
 */
export function esLaDeclaracion(hoja: string): boolean {
  return /\bdeclar[oa]/.test(hoja) && /reorganizacion societaria/.test(hoja) && /72\.3|literal c|inhabilita/.test(hoja) && !/bases estandar|capitulo i[iv]|requisitos de calificacion/.test(hoja);
}

/** El anexo que piden las Bases para esa declaración: «N° 14». `null` si no lo piden. */
export function anexoQuePidenLasBases(textoBases: string): string | null {
  const m = plano(textoBases).match(/reorganizacion societaria debe presentar adicionalmente el anexo n (?:o )?(\d{1,2})/);
  return m ? `Anexo N° ${m[1]}` : null;
}

/** El RUC que una hoja le pone a esa empresa: el primero que sigue a su nombre. */
function rucDe(hojas: Iterable<string>, nombre: string): Set<string> {
  const salida = new Set<string>();
  const primera = propias(nombre).slice(0, 2).join(' ');
  if (primera.length < 5) return salida;
  for (const h of hojas) {
    for (let i = h.indexOf(primera); i >= 0; i = h.indexOf(primera, i + primera.length)) {
      const m = h.slice(i, i + 160).match(/^.{0,120}?\bruc\b[^0-9]{0,12}((?:10|15|17|20)\d{9})\b/);
      if (m) salida.add(m[1]);
    }
  }
  return salida;
}

/** ¿Este contrato se reconoce en las hojas de lo que se transfiere? */
function loIdentifican(hojas: string[], c: { contrato?: string; objeto: string; cliente: string }): boolean {
  const junto = (t: string) => t.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const numero = junto(c.contrato?.match(/\d[\w./-]*(?:\s*[-/]\s*[\w./-]+)+/)?.[0] ?? '');
  if (numero.length >= 7 && hojas.some((h) => junto(h).includes(numero))) return true;
  // Sin el número: el cliente y el objeto, los dos en la misma hoja.
  const claves = (t: string) => [...new Set(plano(t).split(' ').filter((w) => w.length >= 5 && !/^(?:servicio|servicios|adquisicion|suministro|ejecucion|contratacion|municipalidad|gobierno|regional|distrital|provincial|proyecto|obra|bienes)$/.test(w)))];
  const [deEl, delObjeto] = [claves(c.cliente), claves(c.objeto)];
  if (deEl.length === 0 || delObjeto.length < 3) return false;
  return hojas.some((h) => deEl.every((w) => h.includes(w)) && delObjeto.filter((w) => h.includes(w)).length / delObjeto.length >= 0.7);
}

const enLista = (n: number[]) => (n.length === 1 ? `página ${n[0]}` : `páginas ${n.slice(0, 6).join(', ')}${n.length > 6 ? ' y otras' : ''}`);

export function reorganizacionDe(args: {
  /** El contratista que nombran los documentos. */
  ajeno: string;
  /** El postor o los integrantes del consorcio. */
  propios: string[];
  /** Sus RUC, si se saben. */
  rucs?: string[];
  textoOferta: string;
  textoBases: string;
  contrato: { contrato?: string; objeto: string; cliente: string };
}): Reorganizacion {
  const { ajeno, propios } = args;
  const hojas = args.textoOferta
    .split(/(?==== P[áa]gina \d+ ===)/)
    .map((t) => ({ n: Number(/^=== P[áa]gina (\d+)/.exec(t)?.[1]), texto: plano(t.replace(/^=== P[áa]gina \d+ ===/, '')) }))
    .filter((h) => Number.isFinite(h.n));
  const ilegibles = hojas.filter((h) => h.texto.length < 40 || /pagina sin texto legible/.test(h.texto)).map((h) => h.n);
  const declaraciones = hojas.filter((h) => esLaDeclaracion(h.texto));
  // La que nombra a esta empresa o, si no nombra a ninguna otra, la única que hay.
  const declaracion = declaraciones.find((h) => laNombra(h.texto, ajeno))?.n ?? (declaraciones.length === 1 ? declaraciones[0].n : null);
  const generica = declaracion !== null && !declaraciones.some((h) => laNombra(h.texto, ajeno));
  const anexo = anexoQuePidenLasBases(args.textoBases);

  // Las hojas que hablan de una reorganización y nombran a las dos: la que
  // solo dice «en caso de fusión…» en una cláusula no prueba nada.
  const societarias = hojas.filter((h) => !declaraciones.includes(h) && claseDe(h.texto) !== null);
  const puentes = societarias.filter((h) => laNombra(h.texto, ajeno) && propios.some((p) => laNombra(h.texto, p)));
  const paginas = puentes.map((h) => h.n);
  const clases = new Set(puentes.map((h) => claseDe(h.texto)!));
  const clase: ClaseDeReorganizacion | null = (['escision', 'fusion', 'transformacion', 'mismo_nombre_anterior'] as const).find((c) => clases.has(c)) ?? null;

  const suyos = rucDe(hojas.map((h) => h.texto), ajeno);
  const mismoRuc = !!args.rucs?.length && suyos.size === 1 && args.rucs.includes([...suyos][0]);
  const otroRuc = !!args.rucs?.length && suyos.size > 0 && ![...suyos].some((r) => args.rucs!.includes(r));

  const de = `sus documentos nombran como contratista a «${ajeno}»`;
  // Quién la aporta: el que nombran las hojas que unen a las dos o, si el
  // postor va solo, él. Entre varios integrantes no se adivina.
  const nombrados = propios.filter((p) => puentes.some((h) => laNombra(h.texto, p)));
  const aportante = nombrados.length === 1 ? nombrados[0] : propios.length === 1 ? propios[0] : '';
  type Salida = Omit<Reorganizacion, 'paginas' | 'declaracion' | 'clase' | 'datos'> & { clase?: ClaseDeReorganizacion | null; resultado: string; exige: boolean };
  const sale = ({ resultado, exige, ...r }: Salida): Reorganizacion => {
    const suya = r.clase === undefined ? clase : r.clase;
    return {
      clase: suya,
      paginas,
      declaracion,
      ...r,
      datos: {
        titular: ajeno,
        aportante,
        tipo: suya ? NOMBRE_DE_LA_CLASE[suya] : 'Sin acreditar',
        declaracion: `${exige ? `Exigible${anexo ? ` (${anexo})` : ''}` : 'No exigible'}; ${declaracion !== null ? `presentada en la página ${declaracion}` : 'no está en la oferta'}`,
        resultado,
      },
    };
  };
  const NO_DETERMINANTE = 'Experiencia propia – declaración jurada no determinante';
  const NO_EXIGIBLE = 'No exigible – sin observación';

  if ((clase === 'transformacion' && !otroRuc) || (clase === null && mismoRuc)) {
    const prueba = clase ? `según la ${enLista(paginas)} se transformó en el postor` : `y tiene el mismo RUC que el postor (${[...suyos][0]})`;
    const propia = `${de}, ${prueba}: es la misma persona jurídica y la experiencia es propia`;
    if (clase === null || declaracion !== null || !anexo) {
      return sale({
        clase: clase ?? 'mismo_nombre_anterior',
        efecto: 'computa',
        exige: false,
        resultado: declaracion !== null ? NO_DETERMINANTE : NO_EXIGIBLE,
        nota: `${propia}${declaracion !== null ? `. La declaración jurada de la página ${declaracion} no era necesaria y no cambia el resultado` : ''}`,
      });
    }
    return sale({
      efecto: 'computa',
      exige: false,
      resultado: NO_EXIGIBLE,
      nota: `${propia}. No se observa que falte la declaración jurada del ${anexo}: en una transformación nadie transfiere experiencia a otro (Resolución N° 8710-2026-TCP-S3). Hay un criterio distinto: otra Sala la consideró exigible, pero subsanable (Resolución N° 4678-2026-TCP-S4). Con ninguno de los dos se descalifica por esa omisión`,
    });
  }
  if (clase === 'mismo_nombre_anterior' && !otroRuc) {
    return sale({
      efecto: 'computa',
      exige: false,
      resultado: declaracion !== null ? NO_DETERMINANTE : NO_EXIGIBLE,
      nota: `${de}, que es la denominación anterior del postor (${enLista(paginas)}): es la misma persona jurídica y la declaración jurada del numeral 72.3 no se exige (Resolución N° 3396-2024-TCE-S6; Opinión N° 173-2019/DTN)`,
    });
  }
  if (clase === 'fusion' || clase === 'escision') {
    const que = clase === 'fusion' ? 'una fusión' : 'una escisión';
    const consta = `${de}, y la oferta sustenta que su experiencia pasó al postor por ${que} (${enLista(paginas)})`;
    if (declaracion === null && anexo) {
      if (ilegibles.length) {
        return sale({ efecto: 'comite', exige: true, resultado: 'Requiere revisión: hay hojas sin leer', nota: `${consta}, pero no se encontró la declaración jurada del literal c) del numeral 72.3 (${anexo}) y hay hojas que no se pudieron leer (${enLista(ilegibles)}): el comité comprueba si está ahí. Si no está, la omisión no se subsana y la contratación no se cuenta` });
      }
      return sale({
        efecto: 'no_computa',
        exige: true,
        resultado: 'No subsanable – experiencia no computable',
        nota: `${consta}, pero no presenta la declaración jurada del literal c) del numeral 72.3 que piden las Bases (${anexo}). La escritura no la reemplaza. Su omisión total no se subsana: no es un error dentro de un documento presentado (numeral 78.1 del artículo 78) ni un documento público (numeral 78.2), porque la emite el propio postor (Resolución N° 9097-2026-TCP-S3; en el régimen anterior, N° 651-2019-TCE-S1)${clase === 'escision' ? '. Esa resolución trató una fusión y aquí se aplica por similitud' : ''}. La contratación no se cuenta`,
      });
    }
    if (clase === 'escision' && !loIdentifican(societarias.map((h) => h.texto), args.contrato)) {
      return sale({ efecto: 'comite', exige: true, resultado: 'No acreditado: el contrato no se reconoce en lo transferido', nota: `${consta}. En una escisión solo se transmite lo que está en el bloque que se transfiere, y este contrato no se reconoció en esas hojas: el comité comprueba que forme parte de él` });
    }
    if (generica) {
      return sale({
        efecto: 'comite',
        exige: true,
        resultado: 'Subsanable',
        nota: `${consta}. La declaración jurada del numeral 72.3 está (página ${declaracion}), pero no se lee ahí el nombre de esa empresa. Que falte un dato en una declaración presentada se puede subsanar, si no cambia al titular de la experiencia ni agrega contratos (numeral 78.1 del artículo 78 del Reglamento): el comité lo comprueba y, si falta, pide corregirla`,
      });
    }
    return sale({
      efecto: 'computa',
      exige: !!anexo,
      resultado: 'Conforme',
      nota: `${consta}${declaracion !== null ? `, con la declaración jurada del numeral 72.3 (página ${declaracion})` : ''}: se cuenta. El comité comprueba en el Registro Nacional de Proveedores que «${ajeno}» no tenga una inhabilitación vigente o definitiva, porque esa experiencia no valdría`,
    });
  }
  if (clase !== null) {
    return sale({ efecto: 'comite', exige: false, resultado: 'Requiere revisión: los RUC no coinciden', nota: `${de}. La ${enLista(paginas)} trata${paginas.length === 1 ? '' : 'n'} de ${clase === 'transformacion' ? 'una transformación' : 'un cambio de denominación'}, pero esa empresa aparece con un RUC distinto del que tiene el postor (${[...suyos].join(', ')}): el comité comprueba si es la misma persona jurídica` });
  }
  const sueltas = societarias.filter((h) => laNombra(h.texto, ajeno)).map((h) => h.n);
  return {
    ...sale({ efecto: 'comite', exige: !!anexo, resultado: 'No acreditado', nota: '' }),
    paginas: sueltas,
    nota: `${de}, que no es el postor ni uno de sus integrantes; la experiencia de un tercero no se computa, salvo que se acredite que es la misma persona (cambio de denominación, fusión o escisión). Se buscó en toda la oferta y ${
      sueltas.length ? `la ${enLista(sueltas)} trata${sueltas.length === 1 ? '' : 'n'} de una reorganización de esa empresa sin nombrar al postor` : 'no se encontró la escritura ni la partida que lo sustente'
    }${ilegibles.length ? `; hay hojas que no se pudieron leer (${enLista(ilegibles)})` : ''}. Si la escritura o la partida ya existían antes de presentar la oferta, el comité evalúa si se pueden pedir (numeral 78.2 del artículo 78 del Reglamento)`,
  };
}

/**
 * La página de una declaración jurada de reorganización que nadie necesita,
 * porque todos los contratos son del postor. No es una irregularidad.
 */
export function declaracionQueSobra(textoOferta: string): number | null {
  for (const t of textoOferta.split(/(?==== P[áa]gina \d+ ===)/)) {
    const n = Number(/^=== P[áa]gina (\d+)/.exec(t)?.[1]);
    if (Number.isFinite(n) && esLaDeclaracion(plano(t.replace(/^=== P[áa]gina \d+ ===/, '')))) return n;
  }
  return null;
}
