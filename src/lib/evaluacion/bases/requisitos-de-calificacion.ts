/**
 * Los requisitos de calificación que se revisan por código: capacidad
 * legal, experiencia, capacitación, equipamiento, infraestructura y
 * participación en consorcio.
 *
 * POR QUÉ (César, documento 32, fase 3, 28/12/2026)
 *
 * Dedica una sección a cada requisito y repite dos ideas: el requisito es
 * el que prevén las bases estándar, sin agregarle nada, y lo que la Entidad
 * quiera pedir de más va en el requerimiento o para perfeccionar el
 * contrato. Aquí va lo que se reconoce por cómo está escrito y las cuentas
 * del consorcio. Lo que hay que valorar (si faltó una habilitación que la
 * ley exige, si los años son razonables, si un cargo equivale a otro) lo
 * ve el modelo, con `REQUISITOS_PARA_EL_MODELO`.
 *
 * CONSULTA U OBSERVACIÓN
 *
 * Se observa lo que las bases estándar no permiten. Se consulta lo que la
 * Entidad puede haber sustentado en su estrategia, que no viene en el
 * documento: el área, el distrito o la distancia de un local, una oficina
 * administrativa, un reparto fijo del consorcio.
 *
 * LO QUE DICEN LOS PRECEDENTES, LEÍDOS EN LA BIBLIOTECA EL 28/12/2026
 *
 * No todos los que citó César resuelven el punto, y algunos lo resuelven al
 * revés. Se citan los que lo sostienen, con lo que decidieron:
 *   · 209-2024: mantuvo el área de 400 m² del taller, porque la Entidad la
 *     explicó ambiente por ambiente. Sirve para pedir el sustento, no para
 *     decir que el área es ilegal.
 *   · 688-2026: mantuvo el reparto de 50 % y 50 %, sustentado y con varios
 *     proveedores. Por eso se consulta.
 *   · 279-2026: el nivel topográfico quedó «con certificado de
 *     calibración». No se observa ese certificado por código.
 *   · 240-2026: las bases quedaron con «horas lectivas», aunque nadie
 *     discutió ese punto; la Resolución N° 3168-2026 vio en lo mismo un
 *     vicio y anuló. Se citan los dos.
 *   · 711-2026: la Entidad suprimió un local de 600 m² al responder el
 *     cuestionamiento, y 233-2026 mantuvo uno de 200 m² porque explicó para
 *     qué servía. Es lo que respondió César el 29/12/2026: un área sin razón
 *     se cae sola; con su sustento, se queda.
 *   · 243-2024, 544-2025 y 074-2025 no resuelven estos puntos.
 *
 * LOS QUE ENVIÓ CÉSAR EL 29/12/2026, leídos ese día. Todos son del régimen
 * anterior y así se dice:
 *   · 196-2021: al revés de como se citó. Mantuvo tres talleres de 700 m²
 *     porque la Entidad los sustentó. Va como la posición contraria.
 *   · 1907-2024: no resuelve los créditos de posgrado; anuló porque no se
 *     dijeron las horas del personal técnico.
 *   · 2530-2024: el postor ganó porque sí acreditó que disponía del local.
 *     Sirve por lo que entiende por «disponibilidad».
 */
import type { PrecedenteFijo } from './precedentes-fijos';
import type { FichaDelPunto, PuntoHallado } from './personal-y-garantia';
import { literal, renglon } from './renglon';
import { plegarConLongitud } from './similares-obras';

export type ReglaDeCalificacion =
  | 'no_previsto'
  | 'legal_ajeno'
  | 'legal_generico'
  | 'postor_minimos'
  | 'postor_tipologias'
  | 'solo_publico'
  | 'desde_colegiatura'
  | 'horas_lectivas'
  | 'sin_horas'
  | 'emisor'
  | 'certificacion'
  | 'equipo_condiciones'
  | 'equipo_accesorios'
  | 'equipo_local'
  | 'propio'
  | 'infra_oficina'
  | 'infra_medidas'
  | 'infra_anticipada'
  | 'infra_vaga'
  | 'infra_equipos'
  | 'infra_licencia'
  | 'consorcio_cuentas'
  | 'consorcio_integrantes'
  | 'consorcio_fijo'
  | 'consorcio_todos'
  | 'consorcio_prohibido'
  | 'consorcio_contrato';

type Tramo = { inicio: number; fin: number; frase: string };
type Hallada = Tramo & { que?: string };

/** Lo que cada regla halló, para decirlo con sus palabras. */
export interface NotaDelRequisito {
  /** «la ficha RUC», «el SOAT»… */
  cosas?: string[];
  /** El requisito al que pertenece, cuando la regla vale para varios. */
  apartado?: Apartado;
  cuentas?: CuentasDelConsorcio;
}

// ───────────── Los apartados ─────────────

export type Apartado = 'capacidad' | 'postor' | 'personal' | 'capacitacion' | 'equipamiento' | 'infraestructura' | 'consorcio';

const ROTULOS: Array<[Apartado | null, RegExp]> = [
  ['capacidad', /capacidad\s+legal/g],
  ['postor', /experiencia\s+del\s+(?:postor|proveedor)(?:\s+en\s+la\s+especialidad)?/g],
  ['personal', /experiencia\s+del\s+personal(?:\s+clave)?/g],
  ['capacitacion', /capacitacion\s+del\s+personal(?:\s+clave)?/g],
  ['equipamiento', /equipamiento\s+estrategico/g],
  ['infraestructura', /infraestructura\s+estrategica/g],
  ['consorcio', /participacion\s+en\s+consorcios?/g],
  // Lo que cierra el apartado anterior.
  [null, /formacion\s+academica|calificacion(?:es)?\s+del\s+personal|capacidad\s+(?:economica|tecnica)|solvencia\s+economica|factores\s+de\s+evaluacion|otras\s+penalidades|capitulo\s+[ivx]+|anexo\s+n/g],
];

interface Seccion {
  de: Apartado;
  /** Desde que acaba el rótulo. */
  inicio: number;
  fin: number;
  /** Donde empieza «Acreditación:»; si no la hay, `fin`. */
  acreditacion: number;
}

const NO_APLICA = /^[\s:.\-–—*•]*(?:requisitos?\s*:?\s*)?(?:no\s+(?:aplica|corresponde|se\s+(?:requiere|exige|solicita))|ninguno|n\/a)\b/;
const ES_FACTOR = /\b\d+\s*puntos?\b|\bse\s+evalua\w*\s+en\s+funcion|\bpuntaje\b|metodologia\s+para\s+su\s+asignacion/;
const LARGO = 4_500;

/**
 * Un rótulo va en mayúsculas o detrás de su literal («C.4», «7.2»). Una
 * mención en medio de una oración no abre un apartado.
 */
export function apartados(texto: string, plano = plegarConLongitud(texto)): Seccion[] {
  const rotulos: Array<{ de: Apartado | null; a: number; b: number }> = [];
  for (const [de, re] of ROTULOS) {
    for (const m of plano.matchAll(re)) {
      const a = m.index ?? 0;
      const b = a + m[0].length;
      const tal = texto.slice(a, b);
      const numerado = /(?:^|[\s(])(?:[A-Z]|[a-z]\)|\d{1,2})(?:\.\d{1,2}){0,4}[.)]?\s*[-–]?\s*$/.test(texto.slice(Math.max(0, a - 14), a)) && /^[A-ZÁÉÍÓÚ]/.test(tal);
      if (tal === tal.toUpperCase() || numerado) rotulos.push({ de, a, b });
    }
  }
  rotulos.sort((x, y) => x.a - y.a);
  const salida: Seccion[] = [];
  for (const [i, r] of rotulos.entries()) {
    if (!r.de) continue;
    // «EQUIPAMIENTO ESTRATÉGICO E INFRAESTRUCTURA ESTRATÉGICA»: el mismo
    // cuerpo es de los dos.
    let j = i + 1;
    while (rotulos[j] && rotulos[j].a - rotulos[j - 1].b < 8) j++;
    const inicio = rotulos[j - 1].b;
    const fin = Math.min(texto.length, inicio + LARGO, rotulos[j]?.a ?? texto.length);
    const cuerpo = plano.slice(inicio, fin);
    if (cuerpo.trim().length < 15 || NO_APLICA.test(cuerpo) || ES_FACTOR.test(cuerpo.slice(0, 900))) continue;
    const ac = cuerpo.search(/\bacreditacion\s*:/);
    salida.push({ de: r.de, inicio, fin, acreditacion: ac < 0 ? fin : inicio + ac });
  }
  return salida;
}

/** Una negación, o una instrucción del formato, no es una exigencia. */
const NO_LO_PIDE =
  /\bno\s+(?:se\s+(?:puede\w*|podra\w*|debe\w*|exig\w+|requier\w+|requer\w+|solicit\w+|admit\w+|acept\w+|consider\w+)|(?:puede|podra|debe)n?\s+(?:exig|solicit|requer)\w*|corresponde|constituye\w*|resulta\w*\s+exigible\w*|es\s+(?:exigible|necesari[oa]|obligatori[oa])|sera\s+(?:exigible|necesari[oa]))|importante\s+para\s+la\s+entidad|instruccion\s+para\s+la\s+entidad/;

/** «Requisitos:» no es parte de lo que se exige. */
const SIN_ROTULO = /^[:.\-–\s]*(?:Requisitos?\s*:\s*)?/i;

interface Busqueda {
  /** Solo lo que va antes de «Acreditación:». */
  enRequisitos?: boolean;
  /** La negación es la exigencia («no se aceptan alquileres»). */
  aunNegado?: boolean;
  salvo?: RegExp;
}

type Lista = Array<[string, RegExp]>;

function buscar(texto: string, plano: string, secciones: Array<Pick<Seccion, 'inicio' | 'fin' | 'acreditacion'>>, lista: Lista, o: Busqueda = {}): Hallada[] {
  const halladas: Hallada[] = [];
  for (const s of secciones) {
    const hasta = o.enRequisitos ? s.acreditacion : s.fin;
    const cuerpo = plano.slice(s.inicio, hasta);
    for (const [que, re] of lista) {
      for (const m of cuerpo.matchAll(new RegExp(re.source, 'g'))) {
        const a = s.inicio + (m.index ?? 0);
        const [i, f] = renglon(texto, a, a + m[0].length);
        // El renglón no se sale del apartado: el rótulo no es la exigencia.
        const inicio = Math.max(i, s.inicio);
        const fin = Math.min(f, Math.max(hasta, a + m[0].length));
        const oracion = plano.slice(inicio, fin);
        if ((!o.aunNegado && NO_LO_PIDE.test(oracion)) || o.salvo?.test(oracion)) continue;
        const misma = halladas.find((h) => inicio < h.fin && h.inicio < fin);
        if (misma) {
          if (misma.que && !misma.que.split('|').includes(que)) misma.que += `|${que}`;
          continue;
        }
        halladas.push({ inicio, fin, frase: literal(texto, inicio, fin).replace(SIN_ROTULO, ''), que });
      }
    }
  }
  return halladas.sort((x, y) => x.inicio - y.inicio);
}

function punto(regla: ReglaDeCalificacion, halladas: Hallada[], nota: NotaDelRequisito = {}): PuntoHallado | null {
  const [primera, ...resto] = halladas;
  if (!primera) return null;
  const cosas = [...new Set(halladas.flatMap((h) => h.que?.split('|') ?? []))].filter(Boolean);
  const tal = ({ inicio, fin, frase }: Hallada) => ({ inicio, fin, frase });
  return { regla, ...tal(primera), repetido: resto.map(tal), requisito: { ...nota, cosas } };
}

// ───────────── Lo que se busca en cada uno ─────────────

/** Una autoridad que sí habilita: su «licencia de funcionamiento» es otra cosa. */
const DEL_SECTOR = /sucamec|discamec|digemid|digesa|susalud|mincetur|osinergmin|\bsbs\b|senasa|\bmtc\b|\bmintra\b|\bmtpe\b|\bminam\b|\bminem\b|\boefa\b|eo-?rs|reneeil|sanipes/;

const NO_HABILITAN: Lista = [
  ['la licencia municipal de funcionamiento', /licencias?\s+(?:municipal(?:es)?\s+)?(?:de\s+)?(?:apertura|funcionamiento)/],
  ['la ficha RUC o la actividad económica principal', /ficha\s+(?:del?\s+)?ruc|consulta\s+(?:del?\s+)?ruc|\bciiu\b|actividad\s+(?:economica\s+)?principal/],
  ['la inscripción en el RNP', /\brnp\b|registro\s+nacional\s+de\s+proveedores/],
  ['una certificación ISO', /\biso\s*(?:\/\s*iec\s*)?(?:n[°º]?\s*)?\d{4,5}/],
  ['certificados de calidad o fichas técnicas del producto', /certificados?\s+de\s+calidad|fichas?\s+tecnicas?\s+del?\s+(?:bien|producto|equipo|fabricante)/],
  ['la colegiatura o la habilidad de los profesionales', /(?:colegiatura|(?:certificado|constancia)\s+de\s+habilidad)[^.;]{0,80}\b(?:personal|profesional(?:es)?|jefe|residente|supervisor|ingeniero)\b|\b(?:personal|profesional(?:es)?|jefe|residente|supervisor|ingeniero)\b[^.;]{0,80}(?:colegiatura|(?:certificado|constancia)\s+de\s+habilidad)/],
  ['documentos de los vehículos o de los equipos', /tarjetas?\s+de\s+(?:propiedad|identificacion\s+vehicular)|\bsoat\b|revision(?:es)?\s+tecnicas?/],
];

const GENERICO: Lista = [
  ['', /\b(?:permisos?|autorizacion(?:es)?|licencias?|registros?|habilitacion(?:es)?)\b(?:\s*(?:,|y|o|y\/o)\s*(?:permisos?|autorizacion(?:es)?|licencias?|registros?|certificados?))*\s+(?:(?:vigentes?|municipales|sectoriales)\s+)?(?:correspondientes?|necesari[oa]s?|pertinentes?|que\s+correspondan?|de\s+ley|exigid[oa]s?\s+por\s+(?:la\s+|las\s+)?(?:ley|leyes|normas?|normativa|autoridad(?:es)?)(?!\s+(?:n[°º.]|sanitaria|de\s+\w+)))/],
];

const CANTIDAD = String.raw`(?:un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|diez|\d{1,2})`;
const MINIMOS: Lista = [
  ['una cantidad mínima de contratos', new RegExp(String.raw`\b(?:minimo|al\s+menos|no\s+menos\s+de|como\s+minimo)\s+(?:de\s+)?(?:con\s+)?${CANTIDAD}\s*(?:\(\s*\d+\s*\)\s*)?(?:contratos?|contrataciones?|servicios?|ordenes|ventas|obras?|consultorias?)\b`)],
  ['un monto mínimo en cada contrato', /\bcada\s+(?:un[oa]\s+de\s+(?:los|las)\s+)?(?:contratos?|contratacion(?:es)?|servicios?|orden(?:es)?|obras?)\b[^.;]{0,100}?\b(?:no\s+(?:(?:sea|debe\s+ser|podra\s+ser)\s+)?(?:menor|inferior)|(?:monto|importe|valor)\s+minimo|igual\s+o\s+(?:mayor|superior))\b/],
  ['que todo se acredite en un solo contrato', /\b(?:en|con|mediante)\s+un\s+(?:solo|unico)\s+(?:contrato|servicio)\b/],
];

const TIPOLOGIAS: Lista = [
  ['«afines»', /\b(?:sub\s?especialidad(?:es)?|tipologias?)\s+(?:(?:similares|iguales)\s+)?(?:y\/?o\s+|o\s+|y\s+)?afines\b/],
  ['tipologías específicas', /\btipologias?\s*:\s*(?!\[)[a-z]{4,}/],
];

const PUBLICO: Lista = [
  [
    '',
    /\bexperiencia\b[^.;]{0,170}?\b(?:en|para|con)\s+(?:(?:el|la|las|los)\s+)?(?:sector\s+publico|administracion\s+publica|gestion\s+publica|entidades\s+(?:publicas|del\s+(?:estado|sector\s+publico)|estatales)|instituciones\s+(?:publicas|del\s+estado))\b/,
  ],
];
/** Con el sector privado al lado no es exclusiva; y saber de gestión pública es una materia. */
const NO_ES_EXCLUSIVA = /privad|sector\s+publico\s+(?:o|y)\b|puntos?\b|puntaje|de\s+preferencia|preferentemente|deseable|no\s+necesariamente/;
/** «Experiencia en gestión pública» puede ser un curso o una materia, no un cliente. */
const ES_MATERIA = /\b(?:curso|diplomado|capacitacion|maestria|conocimiento)s?\b/;

/**
 * El campo del formato sin llenar lo ve otro control. Y los modelos de César
 * (M02 y M03) la usan para las labores propias de la ingeniería, donde una
 * ley la exige: si se dice por qué, no hay nada que preguntar.
 */
const CON_SU_RAZON = /\[\s*consignar|desde\s+bachiller\s+o|\bley(?:es)?\b|decreto|reglamento|labores\s+propias\s+de\s+(?:la\s+)?ingenieria|cuando\s+la\s+norm|solo\s+se\s+puede/;
const COLEGIATURA: Lista = [
  ['', /\b(?:contad[oa]s?|comput\w+|contabiliz\w+|a\s+partir|desde)\b[^.;]{0,70}?\b(?:colegiatura|colegiacion|incorporacion\s+al\s+colegio|obtencion\s+de\s+(?:la\s+)?(?:colegiatura|habilitacion))\b/],
];

const ES_DE_LA_ENTIDAD = /impartir|brindar|dirigid|servidores|usuarios|personal\s+de\s+la\s+entidad|el\s+contratista|prestacion\s+accesoria|transferencia/;
const EMISOR: Lista = [
  [
    '',
    /\b(?:dictad|emitid|otorgad|expedid|impartid|realizad|certificad)[oa]s?\s+(?:(?:unica|exclusiva|sola)mente\s+|solo\s+)?(?:por|en)\s+(?:(?:una?|las?|los|el)\s+)*(?:universidad(?:es)?|institutos?|(?:el\s+)?fabricante|marca|colegio\s+(?:de|profesional)|sencico|senati|capeco|servir|esan|\w+\s+del\s+fabricante)\b/,
  ],
];
const ADMITE_OTROS = /y\/?o\b|\bo\s+(?:por\s+)?(?:una?\s+|la\s+|el\s+)?(?:otr|cualqu|centro|entidad|institu|empresa|universidad|equival)|\bu\s+otr|cualquier|entre\s+otr|,\s*(?:institu|centro|empresa|entidad)|instituciones\s+(?:educativas|publicas|privadas)/;

const CERTIFICACION: Lista = [
  ['la certificación PMP', /\bpmp\b|project\s+management\s+professional/],
  ['la homologación o calificación de soldadores', /(?:homologa\w+|calificad[oa]s?|calificacion)\b[^.;]{0,40}\bsolda\w+|\bsolda\w+[^.;]{0,40}\b(?:homologa\w+|[3-6]\s?g\b|aws\b)|\b[3-6]\s?g\s*(?:,|y|o|\/)\s*[3-6]\s?g\b/],
  ['una certificación profesional', /\bcertificacion\s+(?:internacional|profesional|oficial|scrum|itil|cisco|microsoft|autodesk)\b/],
];

const CONDICIONES: Lista = [
  ['la antigüedad o el año de fabricación', /antiguedad\b|\b(?:ano|anio)\s+(?:de\s+)?(?:fabricacion|modelo)|\b(?:fabricad[oa]s?|modelo)\s+(?:del?\s+)?(?:ano\s+)?20\d\d|\bno\s+mayor(?:es)?\s+(?:de|a)\s+(?:\w+\s*)?\(?\d{0,2}\)?\s*anos\b/],
  ['que sea «de última generación»', /ultima\s+generacion|tecnologia\s+de\s+punta/],
  ['el estado de conservación, sin decir cómo se mide', /\b(?:optim[oa]s?|buen(?:as?|os)?|perfect[oa]s?|excelentes?)\s+(?:condicion(?:es)?|estado)\b/],
  ['la tarjeta de propiedad, el SOAT, la revisión técnica o seguros', /tarjetas?\s+de\s+(?:propiedad|identificacion\s+vehicular)|\bsoat\b|revision(?:es)?\s+tecnicas?|polizas?\s+de\s+seguro|seguro\s+(?:vehicular|contra\s+todo\s+riesgo)/],
];

const ACCESORIOS: Lista = [
  ['las herramientas manuales', /herramientas?\s+manuales|\b(?:martillos?|alicates?|destornilladores?|desarmadores?|llaves?\s+(?:stilson|francesas?|mixtas?)|palas|picos|lampas?|carretillas?|wincha(?:s)?|machetes?)\b/],
  ['los implementos de protección o los uniformes', /\b(?:cascos?|guantes|chalecos?\s+(?:reflect\w+|de\s+seguridad)|botas|lentes\s+de\s+(?:seguridad|proteccion)|mascarillas?|uniformes?|silbatos?|linternas?)\b/],
  ['los útiles o materiales de consumo', /utiles\s+de\s+(?:escritorio|oficina|limpieza)|\b(?:escobas?|baldes?|trapeadores?|mopas?|papel\s+bond)\b/],
];

const LOCAL: Lista = [
  ['', /(?:^|[\s:,•\-])(?:(?:un|una|01|0?1)\s*(?:\(\s*(?:0?1|un|una)\s*\)\s*)?)?(?:oficinas?(?!\s*:)|local(?:es)?|almacen(?:es)?|ambientes?\s+(?:fisicos?|de\s+trabajo)|depositos?|inmuebles?)\b/],
];
/** «Muebles de oficina», «computadora para la oficina». */
const NO_ES_LOCAL = /(?:muebles?|escritorios?|sillas?|equipos?|utiles|mobiliario|computador\w*|laptops?|impresor\w*|software)\b[^.;]{0,40}\b(?:oficinas?|local)|almacenamiento|\bred(?:es)?\s+(?:de\s+area\s+)?local/;

const PROPIO: Lista = [
  ['', /\b(?:de\s+)?propiedad\s+(?:exclusiva\s+)?del\s+(?:postor|proveedor|contratista)\b|\b(?:local|inmueble|oficina|almacen|taller|planta|equipos?|vehiculos?|maquinaria|unidad(?:es)?)\s+propi[oa]s?\b|\bno\s+se\s+(?:acepta\w*|admit\w+|permit\w+)\s+(?:\w+\s+){0,4}(?:alquil\w+|arrend\w+|compromisos?)|\b(?:deb\w+\s+ser|sean?)\s+propi[oa]s?\b/],
];
const ADMITE_TITULOS = /no\s+(?:se\s+)?(?:exig|requier|correspond|es\s+necesari|debe\w*\s+(?:exig|ser))\w*|posesion|\balquil\w+\s+(?:o|u|y\/o)|\bo\s+(?:en\s+)?(?:alquil|arrend)\w+|o\s+de\s+terceros|no\s+(?:es|sera|resulta)\s+necesari\w+|\bo\s+alquilad/;

const OFICINA: Lista = [['', /\boficinas?\s+(?:administrativas?|de\s+(?:enlace|coordinacion|atencion|representacion)|principal|central|comercial)\b/]];

const MEDIDAS: Lista = [
  ['el área mínima', /\b\d[\d.,]*\s*\)?\s*(?:m2|m²|mts?2?|m\b(?=\s*(?:[.,;:)]|de\b|como\b|cuadr|$|\s))|metros\s+cuadrados)/],
  ['la distancia máxima', /\b(?:radio|distancia|no\s+(?:mayor|mas))\b[^.;]{0,60}?\b\d[\d.,]*\s*\)?\s*(?:kms?|kilometros|cuadras|metros\b(?!\s+cuadrados)|minutos)/],
  ['el distrito o la zona', /\b(?:ubicad[oa]s?|situad[oa]s?|localizad[oa]s?)\b[^.;]{0,50}?\b(?:en\s+(?:el|los|la|las)\s+(?:distritos?|zona|cercado)|dentro\s+del?\s+(?:distrito|radio))|\b(?:en|dentro\s+de)\s+(?:el|los)\s+(?:mismo\s+)?distritos?\b/],
];

const ANTICIPADA: Lista = [
  ['que ya esté implementado al presentar la oferta', /\b(?:implementad|instalad|habilitad|acondicionad|equipad)[oa]s?\b[^.;]{0,60}?\b(?:antes|previ\w+|(?:a|al|para)\s+(?:la\s+)?(?:fecha\s+de\s+)?(?:la\s+)?presentacion)\b[^.;]{0,40}\boferta|\b(?:operativ|funcionando|en\s+funcionamiento)\w*\s+(?:a|al\s+momento\s+de|antes\s+de)\s+(?:la\s+)?(?:presentacion|presentar)/],
  ['que sea de uso exclusivo para este contrato', /\b(?:uso|dedicacion)\s+exclusiv[oa]|\ben\s+exclusividad|\bexclusivamente\s+(?:para|al)\s+(?:el\s+|este\s+)?(?:servicio|contrato)/],
];

const VAGO: Lista = [
  ['', /\b(?:local(?:es)?|oficinas?|ambientes?|almacen(?:es)?|taller(?:es)?|instalaciones|infraestructura|espacios?|inmuebles?)\s+(?:\w+\s+){0,2}?(?:ampli[oa]s?|cercan[oa]s?|modern[oa]s?|adecuad[oa]s?|apropiad[oa]s?|comod[oa]s?|suficientes?|idone[oa]s?|funcional(?:es)?)\b/],
];

const NO_ES_INFRA: Lista = [
  ['las computadoras o impresoras', /\b(?:computador\w*|laptops?|impresor\w*|servidor(?:es)?)\b/],
  ['la central telefónica, las cámaras o las radios', /central(?:es)?\s+telefonicas?|\bcamaras?\s+(?:de\s+)?(?:video\w*|seguridad|vigilancia)|\bcctv\b|\bradios?\s+(?:de\s+)?comunicacion/],
  ['el servicio de internet o de telefonía', /(?:servicio|conexion|linea|acceso)\s+(?:de|a|telefonic\w+)\s*(?:internet|telefon\w+)/],
  // «Un taller para atender tres vehículos» dice qué debe permitir el local.
  ['los vehículos o la maquinaria', /(?<!\b(?:atender|atencion|para|capacidad|mantenimiento|reparacion)\b[^.;]{0,50})\b(?:camionetas?|camion(?:es)?|vehiculos?|maquinaria)\b(?!\s+(?:que|en\s+(?:atencion|reparacion)))/],
];

const LICENCIA: Lista = [['', /licencias?\s+(?:municipal(?:es)?\s+)?(?:de\s+)?(?:apertura|funcionamiento)|certificado\s+de\s+(?:autorizacion\s+municipal|inspeccion\s+tecnica)/]];

const TODOS: Lista = [
  [
    '',
    /\b(?:cada\s+(?:uno\s+de\s+(?:los\s+)?)?(?:integrantes?|consorciados?)|tod[oa]s\s+(?:los|las)\s+(?:integrantes|consorciados))\b[^.;]{0,120}?\bacredit\w+[^.;]{0,100}?\b(?:experiencia|monto\s+facturado|facturacion|(?:el\s+)?100\s*%|la\s+totalidad|tod[oa]s\s+los\s+requisitos)\b/,
  ],
];
const PROHIBE: Lista = [
  ['', /\bno\s+(?:se\s+)?(?:permit\w+|admit\w+|acept\w+|podran?)\b[^.;]{0,60}?\b(?:consorcios?|participa\w+\s+en\s+consorcio)\b/],
];
const CONTRATO: Lista = [['', /\bacredita\w*\b[^.;]{0,60}?\bcontrato\s+de\s+consorcio\b|\bcontrato\s+de\s+consorcio\b[^.;]{0,120}?\b(?:oferta|legalizad\w+)\b/]];

// ───────────── Las cuentas del consorcio ─────────────

export interface CuentasDelConsorcio {
  /** Máximo de integrantes. */
  maximo?: number;
  /** Mínimo de cada uno, en %. */
  cadaUno?: number;
  /** Mínimo de quien acredita la mayor experiencia, en %. */
  mayor?: number;
  /** Con cuántos se cumplen todas las reglas; 0, con ninguno. */
  efectivo: number;
  problema: 'imposible' | 'menos_integrantes' | 'uno_solo' | 'mayor_es_menor' | null;
}

/** ¿Suman 100 % o menos los mínimos de `n` integrantes? */
const caben = (n: number, cada: number, mayor: number) => Math.max(cada, mayor) + (n - 1) * cada <= 100 + 1e-9;

/** Pura: solo aritmética. */
export function cuentasDelConsorcio(d: { maximo?: number; cadaUno?: number; mayor?: number }): CuentasDelConsorcio {
  const { maximo, cadaUno, mayor } = d;
  const base = { maximo, cadaUno, mayor };
  if (maximo === 1) return { ...base, efectivo: 0, problema: 'uno_solo' };
  const tope = maximo ?? 2;
  let efectivo = 0;
  for (let n = 2; n <= tope; n++) if (caben(n, cadaUno ?? 0, mayor ?? 0)) efectivo = n;
  if (efectivo === 0) return { ...base, efectivo, problema: 'imposible' };
  if (maximo && efectivo < maximo) return { ...base, efectivo, problema: 'menos_integrantes' };
  if (cadaUno !== undefined && mayor !== undefined && mayor < cadaUno) return { ...base, efectivo, problema: 'mayor_es_menor' };
  return { ...base, efectivo, problema: null };
}

const num = (s: string) => Number(s.replace(',', '.'));
const RE_MAXIMO = /(?:numero|cantidad)\s+maxim[oa]\s+de\s+(?:consorciados|integrantes|participantes|empresas|miembros)[^.%\d]{0,60}(\d{1,2})\b|\bmaximo\s+(?:de\s+)?(?:\w+\s*)?\(?\s*(\d{1,2})\s*\)?\s+(?:integrantes|consorciados|proveedores|empresas|miembros)\b/;
const RE_CADA_UNO = /(?:porcentaje|numero|participacion)\s+minim[oa]\s+(?:de\s+participacion\s+)?(?:de|por|para|exigid[oa]\s+a)\s+cada\s+(?:consorciado|integrante|uno)[^.\d]{0,90}(\d{1,3}(?:[.,]\d+)?)\s*(?:\)\s*)?(integrantes?|consorciados?|empresas?)?/;
const RE_MAYOR = /mayor\s+experiencia[^.\d]{0,80}(\d{1,3}(?:[.,]\d+)?)\s*\)?\s*(?:%|por\s*ciento)?/;

function leerConsorcio(texto: string, plano: string, secciones: Seccion[]): PuntoHallado[] {
  const suyas = secciones.filter((s) => s.de === 'consorcio');
  // En un requerimiento las condiciones pueden ir sin su rótulo.
  const donde = suyas.length ? suyas : [{ inicio: 0, fin: plano.length, acreditacion: plano.length }];
  const salida: Array<PuntoHallado | null> = [];
  for (const s of donde) {
    const cuerpo = plano.slice(s.inicio, s.fin);
    const lee = (re: RegExp) => {
      const m = cuerpo.match(re);
      if (!m) return null;
      const a = s.inicio + (m.index ?? 0);
      const [i, f] = renglon(texto, a, a + m[0].length);
      const desde = Math.max(i, s.inicio);
      const fin = Math.min(texto.length, Math.max(f, a + m[0].length));
      // El encabezado de la página puede quedar delante de su literal («D.2»).
      const literales = [...texto.slice(desde, a + 1).matchAll(/(?:^|\s)[A-Z]\.\d{1,2}\.?\s/g)];
      const inicio = desde + (literales[literales.length - 1]?.index ?? 0);
      return { m, t: { inicio, fin, frase: literal(texto, inicio, fin) } as Hallada };
    };
    const N = lee(RE_MAXIMO);
    const P = lee(RE_CADA_UNO);
    const E = lee(RE_MAYOR);
    if (P?.m[2]) {
      // «El porcentaje mínimo de cada consorciado es de dos (2) integrantes».
      salida.push(punto('consorcio_integrantes', [P.t]));
      break;
    }
    if (!P && !E && !N) continue;
    const c = cuentasDelConsorcio({
      ...(N ? { maximo: num(N.m[1] ?? N.m[2]) } : {}),
      ...(P ? { cadaUno: num(P.m[1]) } : {}),
      ...(E ? { mayor: num(E.m[1]) } : {}),
    });
    // Un número leído de otra cosa (un año, un monto) no es un porcentaje.
    if ([c.cadaUno, c.mayor].some((v) => v !== undefined && (v > 100 || v <= 0)) || (c.maximo !== undefined && c.maximo < 1)) continue;
    const lugares = (c.problema === 'mayor_es_menor' ? [E, P] : [P, E, N]).filter((x): x is NonNullable<typeof x> => !!x).map((x) => x.t);
    const sinRepetir = lugares.filter((t, i) => lugares.findIndex((u) => t.inicio < u.fin && u.inicio < t.fin) === i);
    if (c.problema) salida.push(punto('consorcio_cuentas', sinRepetir, { cuentas: c }));
    else if (c.maximo === 2 && Math.max(c.cadaUno ?? 0, c.mayor ?? 0) + (c.cadaUno ?? 0) === 100) salida.push(punto('consorcio_fijo', sinRepetir, { cuentas: c }));
    break;
  }
  return salida.filter((x): x is PuntoHallado => !!x);
}

// ───────────── Todo junto ─────────────

export interface OpcionesDeCalificacion {
  /** Se leyeron todas las páginas. */
  completo?: boolean;
  menor?: boolean;
  /** Requisitos que las bases estándar del objeto no traen. */
  noPrevistos?: Array<'equipamiento' | 'infraestructura'>;
}

export function requisitosDeCalificacion(texto: string, o: OpcionesDeCalificacion = {}): PuntoHallado[] {
  const plano = plegarConLongitud(texto);
  const todo = [{ inicio: 0, fin: plano.length, acreditacion: plano.length }];
  const publico = () => punto('solo_publico', buscar(texto, plano, todo, PUBLICO, { salvo: new RegExp(`${NO_ES_EXCLUSIVA.source}|${ES_MATERIA.source}`) }));
  // Un contrato menor no tiene requisitos de calificación de las bases
  // estándar: solo se mira lo que cierra la competencia en cualquiera.
  if (o.menor) return [publico()].filter((x): x is PuntoHallado => !!x);

  const secciones = apartados(texto, plano);
  const de = (...a: Apartado[]) => secciones.filter((s) => a.includes(s.de));
  const noPrevistos = o.noPrevistos ?? [];
  const equipo = noPrevistos.includes('equipamiento') ? [] : de('equipamiento');
  const infra = noPrevistos.includes('infraestructura') ? [] : de('infraestructura');
  const capacitacion = de('capacitacion');

  const pideDeMas = (que: 'equipamiento' | 'infraestructura') => {
    const s = noPrevistos.includes(que) ? de(que)[0] : undefined;
    // El corchete del formato, sin llenar, lo ve otro control.
    if (!s || /^\W*(?:requisitos?\s*:?\s*)?\[/.test(plano.slice(s.inicio, s.fin))) return null;
    const fin = Math.min(s.acreditacion, s.inicio + 240);
    return punto('no_previsto', [{ inicio: s.inicio, fin, frase: literal(texto, s.inicio, fin).replace(SIN_ROTULO, '') }], { apartado: que });
  };

  // Las horas: si el documento ya admite los tres tipos, no hay nada que decir.
  const admiteTodas = /lectivas\s*,?\s*(?:y\/?o\s+|o\s+)?academicas/.test(plano);
  const lectivas: Lista = [['', /\bhoras\s+(?:\w+\s+)?lectivas\b/]];
  const sinHoras = o.completo === false
    ? []
    : capacitacion
        .filter((s) => {
          const c = plano.slice(s.inicio, s.acreditacion);
          return /curso|capacitaci|diplomad|especializaci|taller/.test(c) && !/\bhoras?\b|\bhrs?\b|\bcreditos?\b/.test(c) && !/^\W*(?:requisitos?\s*:?\s*)?\[/.test(c);
        })
        .slice(0, 1)
        .map((s): Hallada => {
          const fin = Math.min(s.acreditacion, s.inicio + 260);
          return { inicio: s.inicio, fin, frase: literal(texto, s.inicio, fin).replace(SIN_ROTULO, '') };
        });

  const propio = (que: 'equipamiento' | 'infraestructura', donde: Seccion[]) => punto('propio', buscar(texto, plano, donde, PROPIO, { salvo: ADMITE_TITULOS, aunNegado: true }), { apartado: que });

  return [
    pideDeMas('equipamiento'),
    pideDeMas('infraestructura'),
    punto('legal_ajeno', buscar(texto, plano, de('capacidad'), NO_HABILITAN, { salvo: DEL_SECTOR })),
    punto('legal_generico', buscar(texto, plano, de('capacidad'), GENERICO, { salvo: DEL_SECTOR })),
    punto('postor_minimos', buscar(texto, plano, de('postor'), MINIMOS, { salvo: /maximo\s+de\s+veinte/ })),
    punto('postor_tipologias', buscar(texto, plano, de('postor'), TIPOLOGIAS, { salvo: /cualquiera\s+de\s+las\s+tipologias/ })),
    publico(),
    punto('desde_colegiatura', buscar(texto, plano, todo, COLEGIATURA, { salvo: CON_SU_RAZON })),
    admiteTodas ? null : punto('horas_lectivas', buscar(texto, plano, capacitacion, lectivas, { salvo: ES_DE_LA_ENTIDAD })),
    punto('sin_horas', sinHoras),
    punto('emisor', buscar(texto, plano, capacitacion, EMISOR, { salvo: ADMITE_OTROS })),
    punto('certificacion', buscar(texto, plano, capacitacion, CERTIFICACION)),
    punto('equipo_condiciones', buscar(texto, plano, equipo, CONDICIONES)),
    punto('equipo_accesorios', buscar(texto, plano, equipo, ACCESORIOS, { enRequisitos: true })),
    punto('equipo_local', buscar(texto, plano, equipo.filter((s) => !infra.some((i) => i.inicio === s.inicio)), LOCAL, { enRequisitos: true, salvo: NO_ES_LOCAL })),
    propio('equipamiento', equipo),
    propio('infraestructura', infra.filter((s) => !equipo.some((e) => e.inicio === s.inicio))),
    punto('infra_oficina', buscar(texto, plano, infra, OFICINA, { enRequisitos: true })),
    punto('infra_medidas', buscar(texto, plano, infra, MEDIDAS, { enRequisitos: true })),
    punto('infra_anticipada', buscar(texto, plano, infra, ANTICIPADA, { enRequisitos: true })),
    punto('infra_vaga', buscar(texto, plano, infra, VAGO, { enRequisitos: true })),
    punto('infra_equipos', buscar(texto, plano, infra.filter((s) => !equipo.some((e) => e.inicio === s.inicio)), NO_ES_INFRA, { enRequisitos: true })),
    punto('infra_licencia', buscar(texto, plano, infra, LICENCIA)),
    ...leerConsorcio(texto, plano, secciones),
    punto('consorcio_todos', buscar(texto, plano, de('consorcio', 'postor'), TODOS, { salvo: /ejecut\w+[^.;]{0,60}(?:conjuntamente|obligaciones)|obligaciones\s+vinculadas|segun\s+corresponda/ })),
    punto('consorcio_prohibido', buscarProhibicion(texto, plano)),
    punto('consorcio_contrato', buscar(texto, plano, de('consorcio'), CONTRATO, { salvo: /perfeccion|suscripcion/ })),
  ].filter((x): x is PuntoHallado => !!x);
}

/** Aquí la negación es la exigencia: no pasa por `NO_LO_PIDE`. */
function buscarProhibicion(texto: string, plano: string): Hallada[] {
  return PROHIBE.flatMap(([, re]) =>
    [...plano.matchAll(new RegExp(re.source, 'g'))].flatMap((m) => {
      const a = m.index ?? 0;
      const [inicio, fin] = renglon(texto, a, a + m[0].length);
      // «No se admitirá la oferta del consorcio que…», «no podrán participar
      // en más de un consorcio», «no podrán ser modificados»: son otra cosa.
      if (/oferta|mas\s+de\s+un|modific|incorpora|sustitu|integrantes?|individual|si\s+el\s+consorcio|experiencia/.test(plano.slice(a, fin))) return [];
      return [{ inicio, fin, frase: literal(texto, inicio, fin) }];
    }),
  );
}

// ───────────── Los precedentes ─────────────

const p = (numero: string, criterio: string): PrecedenteFijo => ({ tipo: 'pronunciamiento', numero, criterio });
const r = (numero: string, criterio: string): PrecedenteFijo => ({ tipo: 'resolucion_tce', numero, criterio });

const P365 = p('Pronunciamiento N° 365-2024/OSCE-DGR', 'La licencia de funcionamiento no acredita la habilitación del proveedor: se suprimió de la capacidad legal y pasó a los requisitos para perfeccionar el contrato (régimen anterior).');
const O186: PrecedenteFijo = {
  tipo: 'opinion',
  numero: 'Opinión N° 186-2016/DTN',
  criterio: 'La habilitación se relaciona con las actividades que una norma regula: son los requisitos que esa norma pide para ejecutar un servicio o comercializar un bien (régimen anterior).',
};
const P261 = p('Pronunciamiento N° 261-2026/OECE-DSAT', 'La antigüedad, la tarjeta de propiedad y el estado de los equipos no van en el requisito según las bases estándar: se suprimieron.');
const P022 = p('Pronunciamiento N° 022-2026/OECE-DSAT', 'El porcentaje mínimo de cada consorciado decía «dos (2) integrantes»: se corrigió, porque ese número era el máximo de integrantes.');
const P638 = p('Pronunciamiento N° 638-2026/OECE-DSAT', 'Pedía 40 % a cada consorciado y 30 % a quien acreditara la mayor experiencia: «ambos porcentajes mínimos no guardan coherencia entre sí». Quedaron 30 % y 40 %, con tres integrantes como máximo.');

export const PRECEDENTES_DE_CALIFICACION: Record<ReglaDeCalificacion, PrecedenteFijo[]> = {
  no_previsto: [],
  legal_ajeno: [
    P365,
    p('Pronunciamiento N° 285-2026/OECE-DSAT', 'La ficha técnica del fabricante, el certificado de calidad y el vehículo no son habilitaciones: se retiraron de la capacidad legal y pasaron al perfeccionamiento del contrato.'),
    p('Pronunciamiento N° 319-2021/OSCE-DGR', 'Se pedía la licencia de funcionamiento u otro documento que demostrara la actividad principal del postor. Con la conformidad de la Entidad, se suprimió de la capacidad legal (régimen anterior).'),
    O186,
  ],
  legal_generico: [O186],
  postor_minimos: [],
  postor_tipologias: [
    r('Resolución N° 4034-2026-TCP-S3', 'La Entidad quitó y agregó tipologías a la subespecialidad. El Tribunal declaró la nulidad y retrotrajo el procedimiento a la convocatoria: una subespecialidad incluye todas las tipologías del listado de la Resolución Directoral N° 0016-2025-EF/54.01.'),
  ],
  solo_publico: [
    p('Pronunciamiento N° 657-2026/OECE-DSAT', 'La Entidad aclaró que valen las actividades cumplidas en entidades públicas o privadas, y que no hacía falta restringir la experiencia a determinadas entidades del Estado.'),
  ],
  desde_colegiatura: [],
  horas_lectivas: [
    r('Resolución N° 3168-2026-TCP-S4', 'Las bases limitaban la capacitación del personal clave a un tipo de horas y a ciertos emisores, lo que no prevén las bases estándar. El Tribunal declaró de oficio la nulidad y retrotrajo el procedimiento a la convocatoria.'),
    p('Pronunciamiento N° 240-2026/OECE-DSAT', 'En sentido distinto: la Entidad precisó que eran «horas lectivas» y así quedaron las bases, sin que nadie cuestionara ese punto.'),
  ],
  sin_horas: [
    r('Resolución N° 2854-2023-TCE-S2', 'Las bases pedían un «curso completo» sin decir cuántas horas: cada postor podía entender algo distinto. El Tribunal declaró de oficio la nulidad y retrotrajo el procedimiento a la convocatoria (régimen anterior).'),
    r('Resolución N° 1907-2024-TCE-S3', 'No se precisaron las horas de capacitación del personal técnico, contra lo que piden las bases estándar. El Tribunal declaró de oficio la nulidad y retrotrajo el procedimiento a la convocatoria (régimen anterior).'),
  ],
  emisor: [r('Resolución N° 3168-2026-TCP-S4', 'Limitar la capacitación a ciertos emisores restringe la concurrencia y no está en las bases estándar. El Tribunal declaró de oficio la nulidad y retrotrajo el procedimiento a la convocatoria.')],
  certificacion: [
    p('Pronunciamiento N° 733-2024/OSCE-DGR', 'El certificado PMP no dice cuántas horas se estudiaron: no acredita el requisito de capacitación, y se dejó sin efecto la respuesta que lo admitía (régimen anterior).'),
  ],
  equipo_condiciones: [
    P261,
    r('Resolución N° 2621-2024-TCE-S6', 'Para calificar solo se acredita la disponibilidad del equipo, no su antigüedad ni su fecha de fabricación. El Tribunal declaró de oficio la nulidad; esas condiciones pueden exigirse en otro momento, como el inicio del servicio (régimen anterior).'),
    p('Pronunciamiento N° 357-2019/OSCE-DGR', 'En una obra: no se piden características, años de antigüedad ni otras condiciones del equipamiento que no estén en el expediente técnico o que sean desproporcionadas (régimen anterior).'),
  ],
  equipo_accesorios: [
    p('Pronunciamiento N° 261-2026/OECE-DSAT', 'Los silbatos, las linternas y otros accesorios del puesto no son equipamiento estratégico: se suprimieron del requisito.'),
  ],
  equipo_local: [],
  propio: [
    r('Resolución N° 4188-2024-TCE-S4', 'El equipo solo podía acreditarse con facturas o boletas, o con un compromiso de alquiler. Las bases estándar no ponen ese límite: admiten todo documento que acredite la disponibilidad. El Tribunal declaró de oficio la nulidad (régimen anterior).'),
  ],
  infra_oficina: [
    p('Pronunciamiento N° 293-2026/OECE-DSAT', 'Una oficina administrativa de 50 m² no guardaba relación con un servicio que se ejecuta en campo: la Entidad la suprimió.'),
  ],
  infra_medidas: [
    p('Pronunciamiento N° 711-2026/OECE-DSAT', 'Se cuestionó un local de 600 m² dentro del distrito para un servicio que se presta de forma itinerante. La Entidad reconsideró, lo suprimió, y el OECE acogió el pedido.'),
    p('Pronunciamiento N° 233-2026/OECE-DSAT', 'En sentido distinto: el área de 200 m² se mantuvo porque la Entidad explicó qué se hacía ahí. Se retiraron la cochera y la zona de poca afluencia de tránsito, que no tenían relación directa con el servicio.'),
    p('Pronunciamiento N° 209-2024/OSCE-DGR', 'La Entidad explicó el área del taller ambiente por ambiente, según los vehículos por atender, y el área se mantuvo. Sobre la distancia, reconoció que fijarla limitaría la participación (régimen anterior).'),
    p('Pronunciamiento N° 196-2021/OSCE-DGR', 'También en sentido distinto: se mantuvieron tres talleres de 700 m² cada uno, porque la Entidad explicó por qué los necesitaba y había varios proveedores que podían cumplir (régimen anterior).'),
  ],
  infra_anticipada: [
    r('Resolución N° 2530-2024-TCE-S2', 'La disponibilidad de la infraestructura es la capacidad de usarla de inmediato al iniciarse la ejecución del contrato. Se revocó la descalificación de quien la acreditó con un contrato de arrendamiento (régimen anterior).'),
  ],
  infra_vaga: [],
  infra_equipos: [
    p('Pronunciamiento N° 286-2026/OECE-DSAT', 'La central telefónica, las computadoras, las cámaras y el internet no son equipamiento ni infraestructura estratégica: se retiraron de los requisitos de calificación.'),
  ],
  infra_licencia: [P365],
  consorcio_cuentas: [P638],
  consorcio_integrantes: [P022],
  consorcio_fijo: [
    p('Pronunciamiento N° 688-2026/OECE-DSAT', 'Se mantuvo la participación de 50 % para cada uno de los dos consorciados: la Entidad la sustentó y había varios proveedores que podían cumplirla.'),
  ],
  consorcio_todos: [],
  consorcio_prohibido: [],
  consorcio_contrato: [],
};

// ───────────── Lo que se dice ─────────────

const enumerar = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : (xs[0] ?? ''));
const LEY = 'Ley N° 32069, Ley General de Contrataciones Públicas';
const REGLAMENTO = 'Reglamento de la Ley N° 32069';
const CLARO = { norma: LEY, articulo: 'Numeral 46.4 del artículo 46 (el requerimiento se formula de manera clara y objetiva)' };
const IGUALDAD = { norma: LEY, articulo: 'Numeral 46.3 del artículo 46 (acceso de los proveedores en condiciones de igualdad, sin obstaculizar la competencia)' };
const DESPROPORCION = { norma: REGLAMENTO, articulo: 'Numeral 44.6 del artículo 44 (sin exigencias desproporcionadas e innecesarias)' };
const estandar = (dice: string) => ({ norma: 'Bases estándar aprobadas por la DGA', articulo: `Requisitos de calificación (${dice})` });
const NOMBRE: Record<Apartado, string> = {
  capacidad: 'la capacidad legal',
  postor: 'la experiencia del postor',
  personal: 'la experiencia del personal clave',
  capacitacion: 'la capacitación del personal clave',
  equipamiento: 'el equipamiento estratégico',
  infraestructura: 'la infraestructura estratégica',
  consorcio: 'la participación en consorcio',
};
const TITULOS_DE_DISPONIBILIDAD = estandar('se acredita con la propiedad, la posesión, el compromiso de compraventa o alquiler u otro documento que acredite la disponibilidad');

export const esDeCalificacion = (regla: string): regla is ReglaDeCalificacion => regla in PRECEDENTES_DE_CALIFICACION;

export function fichaDeCalificacion(x: PuntoHallado, documento: 'El requerimiento' | 'Las bases'): FichaDelPunto {
  const regla = x.regla as ReglaDeCalificacion;
  const n = x.requisito ?? {};
  const cosas = enumerar(n.cosas ?? []);
  const plural = documento === 'Las bases';
  const v = (s: string, pl: string) => (plural ? pl : s);
  const pide = v('pide', 'piden');
  const repite = x.repetido.length
    ? ` También: ${x.repetido.slice(0, 3).map((t) => `«${t.frase.replace(/[.;]$/, '').slice(0, 170)}»`).join('; ')}.`
    : '';
  const observa = { tipo: 'observacion' as const, severidad: 'alto' as const, clase: 'exigencia_no_prevista' as const, solicitudEs: 'modificar' as const, salvo: /$^/ };
  const consulta = { tipo: 'consulta' as const, severidad: 'medio' as const, clase: 'por_sustentar' as const, solicitudEs: 'modificar' as const, salvo: /$^/ };
  const ap = NOMBRE[n.apartado ?? 'equipamiento'];

  switch (regla) {
    case 'no_previsto': {
      const id = n.apartado === 'infraestructura' ? '6.3.2' : '6.3.1';
      return {
        ...observa,
        severidad: 'critico',
        control: id,
        titulo: `${n.apartado === 'infraestructura' ? 'Se exige infraestructura estratégica' : 'Se exige equipamiento estratégico'} y las bases estándar no lo prevén`,
        problema: `${documento} ${pide} ${ap} como requisito de calificación. Las bases estándar de este objeto no traen ese requisito.`,
        porQueImporta: 'Un requisito que las bases estándar no contemplan puede descalificar a quien sí cumple los que corresponden, y puede llevar a la nulidad del procedimiento.',
        solicitud: `Se solicita suprimir ${ap} de los requisitos de calificación.`,
        correccion: `Suprimir ${ap} de los requisitos de calificación. Si hace falta para ejecutar la prestación, describirlo en el requerimiento como una condición de la ejecución, sin acreditarlo en la oferta.`,
        fundamento: [estandar('no incluyen este requisito para este objeto'), IGUALDAD],
        tema: n.apartado === 'infraestructura' ? /infraestructura|local|almac[ée]n|taller/i : /equipamiento|equipos?|maquinaria/i,
      };
    }
    case 'legal_ajeno':
      return {
        ...observa,
        control: '6.1.1',
        titulo: 'La capacidad legal pide documentos que no son una habilitación',
        problema: `${documento} ${pide}, para acreditar la capacidad legal, ${cosas}.${repite} Ninguno es el título que una norma exige para ejercer la actividad que se contrata.`,
        porQueImporta: 'La habilitación es la autorización que da el Estado para una actividad regulada. Otros documentos dicen algo distinto —dónde funciona un local, cómo tributa el proveedor, qué calidad tiene un producto— y pueden dejar fuera a quien sí está habilitado.',
        solicitud: `Se solicita suprimir ${cosas} de la capacidad legal o, si una norma lo exige para esta actividad, citar esa norma.`,
        correccion: 'Dejar en la capacidad legal solo la habilitación que exige la norma del sector, con esa norma citada. Si no hay ninguna, el requisito no corresponde. Lo demás, si hace falta, se pide para perfeccionar el contrato o durante la ejecución, a quien realice la actividad.',
        fundamento: [estandar('la capacidad legal solo es obligatoria si la normativa del objeto exige una habilitación'), IGUALDAD],
        tema: /licencia|funcionamiento|\bRUC\b|CIIU|\bRNP\b|\bISO\b|certificado|ficha\s+t[ée]cnica|colegiatura|SOAT|habilitaci|capacidad\s+legal/i,
        // La habilitación que sí corresponde («la autorización de la SUCAMEC»)
        // la nombra el modelo: en la prueba del 28/12/2026 se perdía aquí.
        salvo: /sucamec|digemid|digesa|susalud|osinergmin|reneeil|\bMTC\b|autorizaci[óo]n\s+(?:vigente\s+)?(?:emitida|otorgada)|omit|falta\s+(?:exigir|la\s+habilitaci)|no\s+(?:exige|incluye|solicita)\s+la\s+(?:autorizaci|habilitaci|licencia)/i,
      };
    case 'legal_generico':
      return {
        ...observa,
        severidad: 'medio',
        clase: 'por_precisar',
        control: '6.1.1',
        titulo: 'La capacidad legal no dice qué habilitación se exige',
        problema: `${documento} ${pide} una autorización sin nombrarla: «${x.frase.replace(/[.;]$/, '')}».${repite} No se sabe qué documento es, quién lo emite ni qué norma lo exige.`,
        porQueImporta: 'Cada postor puede presentar un documento distinto y quien evalúa tiene que decidir después cuál valía.',
        solicitud: 'Se solicita precisar qué habilitación se exige, qué autoridad la otorga y la norma que la hace obligatoria para esta actividad.',
        correccion: 'Nombrar la habilitación, la autoridad que la emite y la norma que la exige. Si ninguna norma la pide para esta actividad, retirar el requisito.',
        fundamento: [CLARO, estandar('la capacidad legal solo es obligatoria si la normativa del objeto exige una habilitación')],
        tema: /permiso|autorizaci|licencia|habilitaci|capacidad\s+legal/i,
      };
    case 'postor_minimos':
      return {
        ...observa,
        control: '6.1.2',
        titulo: 'La experiencia del postor exige más que un monto acumulado',
        problema: `${documento} ${pide} ${cosas} para acreditar la experiencia del postor.${repite} Las bases estándar piden un monto facturado acumulado, con un máximo de veinte contrataciones, y nada más.`,
        porQueImporta: 'Dos postores con la misma facturación tienen la misma experiencia, aunque uno la reúna en un contrato y otro en diez. La condición adicional deja fuera a uno de ellos sin que cambie su capacidad.',
        solicitud: `Se solicita suprimir la exigencia de ${cosas} y evaluar la experiencia por el monto facturado acumulado.`,
        correccion: 'Dejar solo el monto facturado acumulado, con el tope y el período de las bases estándar.',
        fundamento: [estandar('monto facturado acumulado, con un máximo de veinte contrataciones'), IGUALDAD],
        tema: /m[íi]nim|cada\s+contrat|un\s+solo|n[úu]mero\s+de\s+contrat|experiencia/i,
        salvo: /similares|per[íi]odo|a[ñn]os|MYPE|cuant[íi]a|regi[óo]n|extranjer|marca/i,
      };
    case 'postor_tipologias':
      return {
        ...observa,
        control: '6.1.2',
        titulo: `La experiencia del postor consigna ${cosas || 'tipologías'}, y no debe`,
        problema: `En la experiencia del postor, ${documento.toLowerCase()} ${v('consigna', 'consignan')} ${cosas}.${repite} En obras y consultoría de obras solo van la especialidad y las subespecialidades.`,
        porQueImporta: 'El postor puede acreditar experiencia en cualquiera de las tipologías de la subespecialidad. Limitarla a algunas lo excluye sin razón, y «afines» deja la decisión a quien evalúa.',
        solicitud: 'Se solicita consignar solo la especialidad y las subespecialidades del listado oficial, sin «afines» ni tipologías específicas.',
        correccion: 'Consignar la especialidad y las subespecialidades con el nombre del listado de la Resolución Directoral N° 0016-2025-EF/54.01, y admitir cualquiera de sus tipologías.',
        fundamento: [estandar('no se consignan subespecialidades «afines» ni tipologías específicas'), { norma: REGLAMENTO, articulo: 'Artículo 157 (especialidades, subespecialidades y tipologías)' }],
        tema: /afines|tipolog|subespecialidad/i,
      };
    case 'solo_publico':
      return {
        ...observa,
        clase: 'restriccion_injustificada',
        control: /personal|jefe|residente|supervisor|especialista|coordinador|profesional|asistente/i.test(x.frase) || !/postor|factur/i.test(x.frase) ? '6.2.2' : '6.1.2',
        titulo: 'Solo se admite experiencia en el sector público',
        problema: `${documento} ${v('limita', 'limitan')} la experiencia a la obtenida en el sector público.${repite}`,
        porQueImporta: 'La experiencia vale por las actividades que se cumplieron, no por quién contrató. Quien hizo el mismo trabajo para una empresa privada tiene la misma aptitud y queda fuera.',
        solicitud: 'Se solicita admitir la experiencia obtenida en el sector público o en el privado, siempre que las actividades correspondan con las que se piden.',
        correccion: 'Admitir la experiencia en entidades públicas o privadas. Si alguna función exige conocer un procedimiento propio del Estado, describir esa función en lugar de limitar el origen de la experiencia.',
        fundamento: [IGUALDAD, DESPROPORCION],
        tema: /sector\s+p[úu]blico|entidades\s+(?:p[úu]blicas|del\s+estado)|administraci[óo]n\s+p[úu]blica|gesti[óo]n\s+p[úu]blica/i,
        // Los años y el nombre exacto del cargo son otro defecto de la misma frase.
        salvo: /a[ñn]os\s+excesiv|tiempo\s+(?:solicitado|exigido)|(?:tiempo|plazo|per[íi]odo)[^.]{0,40}(?:proporcion|razonable)|cargos?\s+(?:equivalentes|similares|iguales|exacto)|(?:[úu]nica|exacta|misma)\s+denominaci/i,
      };
    case 'desde_colegiatura':
      return {
        ...consulta,
        control: '6.2.2',
        titulo: 'Confirmar qué norma obliga a contar la experiencia desde la colegiatura',
        problema: `${documento} ${v('cuenta', 'cuentan')} la experiencia del personal desde la colegiatura.${repite} Las bases estándar solo lo permiten cuando una norma de esa profesión exige estar habilitado en el colegio para cumplir esa función.`,
        porQueImporta: 'Si la función no lo exige, se deja de contar experiencia real, ganada antes de colegiarse.',
        solicitud: 'Se consulta a la Entidad:\n1. ¿Qué norma exige la habilitación profesional para la función de cada cargo?\n2. En los cargos en que ninguna la exija, ¿se contará la experiencia desde antes de la colegiatura?',
        correccion: 'Citar la norma en los cargos que la tengan. En los demás, retirar la condición. La colegiatura y la habilitación se piden para el inicio de la participación efectiva del profesional.',
        fundamento: [estandar('el cómputo desde la colegiatura solo procede si la normativa de la profesión exige la habilitación para la función')],
        tema: /colegiatura|colegiaci|c[óo]mputo/i,
      };
    case 'horas_lectivas':
      return {
        ...observa,
        control: '6.2.3',
        titulo: 'La capacitación solo admite horas lectivas',
        problema: `${documento} ${pide} la capacitación en «horas lectivas».${repite} Las bases estándar admiten horas lectivas, académicas o pedagógicas, «sin distinción entre estas»: el tipo de capacitación es más amplio que el que se pide.`,
        porQueImporta: 'Un certificado puede decir «horas académicas» por el mismo curso y la misma duración. Exigir una sola denominación descarta capacitación válida.',
        solicitud: 'Se solicita precisar que las horas pueden ser lectivas, académicas o pedagógicas, sin distinción.',
        correccion: 'Cambiar «horas lectivas» por «horas», y mantener la advertencia de las bases estándar: pueden ser lectivas, académicas o pedagógicas, sin distinción entre estas.',
        fundamento: [estandar('las horas pueden ser lectivas, académicas o pedagógicas, sin distinción'), IGUALDAD],
        tema: /lectiva|tipo\s+de\s+horas|acad[ée]mica|pedag[óo]gica/i,
        salvo: /120|excesiv|m[áa]ximo/i,
      };
    case 'sin_horas':
      return {
        ...observa,
        clase: 'omision',
        solicitudEs: 'incorporar',
        control: '6.2.3',
        titulo: 'La capacitación no dice cuántas horas se exigen',
        problema: `${documento} ${pide} capacitación al personal clave sin indicar la cantidad de horas.`,
        porQueImporta: 'Sin las horas, un curso de cuatro y uno de cien valen lo mismo, y cada evaluador puede decidir distinto.',
        solicitud: 'Se solicita indicar cuántas horas de capacitación se exigen a cada cargo, dentro del máximo de las bases estándar.',
        correccion: 'Indicar la cantidad de horas y la materia de cada cargo, según las funciones que cumplirá y sin pasar del máximo de las bases estándar.',
        fundamento: [CLARO, estandar('se consigna la cantidad de horas de la capacitación')],
        tema: /horas/i,
        salvo: /lectiva|excesiv/i,
      };
    case 'emisor':
      return {
        ...observa,
        clase: 'restriccion_injustificada',
        control: '6.2.3',
        titulo: 'La capacitación solo vale si la dicta un tipo de institución',
        problema: `${documento} ${v('limita', 'limitan')} quién puede dictar o certificar la capacitación.${repite} Las bases estándar no ponen esa condición.`,
        porQueImporta: 'Lo que importa es la materia y las horas. Un curso equivalente de otra institución da el mismo conocimiento.',
        solicitud: 'Se solicita suprimir la restricción sobre quién dicta la capacitación y admitir la de cualquier institución o empresa que acredite la materia y las horas.',
        correccion: 'Admitir constancias, certificados u otros documentos de cualquier institución, pública o privada, que digan la materia y las horas.',
        fundamento: [estandar('la capacitación se acredita con constancias, certificados u otros documentos, sin limitar al emisor'), IGUALDAD],
        tema: /universidad|instituci|instituto|fabricante|emisor|dictad|emitid/i,
      };
    case 'certificacion':
      return {
        ...observa,
        severidad: 'medio',
        control: '6.2.3',
        titulo: 'Se pide una certificación como si fuera capacitación',
        problema: `En la capacitación del personal clave se pide ${cosas}.${repite} Una certificación reconoce una competencia; no dice cuántas horas se estudiaron.`,
        porQueImporta: 'La capacitación se mide en horas. Quien tenga la certificación no podrá acreditarlas con ella, y quien tenga los cursos quedará fuera.',
        solicitud: 'Se solicita retirar la certificación de la capacitación y, si la función la necesita, indicar en qué parte y en qué momento se acredita.',
        correccion: 'Dejar en este requisito solo cursos, con su materia y sus horas. Si la tarea exige una certificación o una homologación vigente, pedirla en el requerimiento, para antes de que esa persona empiece a trabajar, con su sustento.',
        fundamento: [estandar('la capacitación se pide por materia y horas'), DESPROPORCION],
        tema: /PMP|certificaci|homologa|soldador/i,
      };
    case 'equipo_condiciones':
      return {
        ...observa,
        control: '6.3.1',
        titulo: 'El equipamiento estratégico agrega condiciones que no van en ese requisito',
        problema: `${documento} ${pide}, en el equipamiento estratégico, ${cosas}.${repite} Las bases estándar piden el equipo y su cantidad, y que se acredite su disponibilidad.`,
        porQueImporta: 'Quien tiene el equipo disponible puede quedar descalificado por un dato que no se mide en esta etapa. Las características se comprueban cuando el equipo se usa.',
        solicitud: `Se solicita suprimir del equipamiento estratégico ${cosas}.`,
        correccion: 'Dejar en el requisito el tipo de equipo, su cantidad y, si hace falta, la capacidad que necesita la prestación. Lo demás va en el requerimiento, con un valor que se pueda medir y desde qué fecha se cuenta. En obras y consultoría de obras, solo si consta en el expediente técnico o en la estructura de costos.',
        fundamento: [TITULOS_DE_DISPONIBILIDAD, DESPROPORCION],
        tema: /antig[üu]edad|a[ñn]o\s+de\s+fabricaci|generaci|condiciones|estado|tarjeta|SOAT|revisi[óo]n\s+t[ée]cnica|seguro/i,
        salvo: /cantidad\s+excesiva|marca|duplicad|estructura\s+de\s+costos/i,
      };
    case 'equipo_accesorios':
      return {
        ...observa,
        severidad: 'medio',
        control: '6.3.1',
        titulo: 'Se piden accesorios como equipamiento estratégico',
        problema: `${documento} ${v('incluye', 'incluyen')} en el equipamiento estratégico ${cosas}.${repite}`,
        porQueImporta: 'El equipamiento estratégico es el indispensable y el que no cualquiera tiene disponible. Las herramientas y los implementos comunes se consiguen al empezar, y omitir uno no debería descalificar una oferta.',
        solicitud: `Se solicita retirar del equipamiento estratégico ${cosas}.`,
        correccion: 'Pasar esos elementos al requerimiento, como equipamiento no estratégico: no se acreditan en la oferta.',
        fundamento: [estandar('el equipamiento no estratégico no se acredita durante el procedimiento de selección'), DESPROPORCION],
        tema: /herramienta|accesorio|protecci[óo]n|uniforme|implemento|silbato|linterna|[úu]tiles/i,
      };
    case 'equipo_local':
      return {
        ...observa,
        control: '6.3.1',
        titulo: 'Se pide un local como equipamiento estratégico',
        problema: `${documento} ${v('incluye', 'incluyen')} un espacio físico entre los equipos: «${x.frase.replace(/[.;]$/, '').slice(0, 220)}».${repite} Un local no es un equipo.`,
        porQueImporta: 'En obras y consultoría de obras las bases estándar lo prohíben expresamente: «No corresponde solicitar como equipamiento que el postor cuente con oficinas, locales u otros espacios físicos».',
        solicitud: 'Se solicita retirar el local del equipamiento estratégico.',
        correccion: 'Retirarlo del equipamiento. Solo si las bases estándar del objeto prevén la infraestructura estratégica y la prestación lo necesita, incluirlo ahí con su sustento.',
        fundamento: [estandar('los locales no son equipamiento'), IGUALDAD],
        tema: /oficina|local|almac[ée]n|ambiente|dep[óo]sito|espacio/i,
      };
    case 'propio':
      return {
        ...observa,
        severidad: 'critico',
        clase: 'restriccion_injustificada',
        control: n.apartado === 'infraestructura' ? '6.3.2' : '6.3.1',
        titulo: `Se exige que ${ap} sea de propiedad del postor`,
        problema: `${documento} solo ${v('admite', 'admiten')} la propiedad para acreditar ${ap}.${repite}`,
        porQueImporta: 'Lo que hace falta es tenerlo disponible durante la ejecución. Exigir la propiedad deja fuera a quien lo alquila o lo comprará si gana, que también puede cumplir.',
        solicitud: 'Se solicita admitir, además de la propiedad, la posesión, el compromiso de compraventa o de alquiler y cualquier otro documento que acredite la disponibilidad.',
        correccion: 'Copiar la forma de acreditación de las bases estándar: propiedad, posesión, compromiso de compraventa o alquiler, u otro documento que acredite la disponibilidad.',
        fundamento: [TITULOS_DE_DISPONIBILIDAD, IGUALDAD],
        tema: /propi|alquil|arrend/i,
      };
    case 'infra_oficina':
      return {
        ...consulta,
        control: '6.3.2',
        titulo: 'Confirmar para qué se necesita una oficina administrativa',
        problema: `${documento} ${pide} una oficina administrativa como infraestructura estratégica: «${x.frase.replace(/[.;]$/, '').slice(0, 220)}».${repite}`,
        porQueImporta: 'La infraestructura es estratégica si en ella se ejecuta la prestación. Una oficina para trámites o coordinación, en un servicio que se hace en campo o en la sede de la Entidad, solo encarece la oferta.',
        solicitud: 'Se consulta a la Entidad:\n1. ¿Qué parte de la prestación se ejecuta en esa oficina?\n2. Si es para coordinar o tramitar, ¿se retira de los requisitos de calificación?',
        correccion: 'Si en la oficina no se ejecuta la prestación, retirarla de la infraestructura estratégica. Si se ejecuta, decir qué se hace ahí y dejar el sustento en la estrategia de contratación.',
        fundamento: [DESPROPORCION, estandar('la infraestructura es la requerida para la ejecución del contrato')],
        tema: /oficina/i,
      };
    case 'infra_medidas':
      return {
        ...consulta,
        control: '6.3.2',
        titulo: `Confirmar el sustento de los límites del local: ${cosas}`,
        problema: `${documento} ${v('fija', 'fijan')} ${cosas} de la infraestructura estratégica.${repite} No es ilegal por sí solo, pero cada límite necesita una razón ligada a la prestación.`,
        porQueImporta: 'Un número sin explicación puede dejar fuera locales que sirven igual. Y una distancia sin decir cómo se mide —en línea recta o por la ruta, desde qué punto— se puede calcular de dos maneras.',
        solicitud: `Se consulta a la Entidad:\n1. ¿Qué cálculo o qué necesidad sustenta ${cosas}, y consta en la estrategia de contratación?\n2. ¿Hay varios proveedores que lo cumplan?${n.cosas?.some((c) => /distancia/.test(c)) ? '\n3. ¿Desde qué punto y cómo se mide la distancia?' : ''}`,
        correccion: 'Dejar el cálculo en la estrategia de contratación y expresar la necesidad por lo que el local debe permitir (cuántos equipos atiende, en cuánto tiempo se llega). Si no hay sustento, conviene retirar el límite ahora: es lo que suele pasar cuando un participante lo cuestiona.',
        fundamento: [DESPROPORCION, IGUALDAD],
        tema: /[áa]rea|metr|m2|m²|distancia|radio|kil[óo]metr|\bkm|distrito|ubicaci|zona/i,
        salvo: /propi|licencia/i,
      };
    case 'infra_anticipada':
      return {
        ...observa,
        clase: 'restriccion_injustificada',
        control: '6.3.2',
        titulo: 'Se exige tener el local listo o reservado antes de ganar',
        problema: `${documento} ${pide} ${cosas}.${repite} Las bases estándar admiten un compromiso de alquiler o de compraventa: el local puede conseguirse si se gana.`,
        porQueImporta: 'Obliga a pagar un local, o a dejarlo sin otro uso, sin saber si habrá contrato. Quien ya trabaja en la zona tiene una ventaja que no depende de la calidad de su oferta.',
        solicitud: `Se solicita suprimir la exigencia de ${cosas}.`,
        correccion: 'Admitir la disponibilidad con los documentos de las bases estándar y pedir que el local esté listo para el inicio de la ejecución. El uso exclusivo, solo si la prestación lo necesita y consta el sustento.',
        fundamento: [TITULOS_DE_DISPONIBILIDAD, DESPROPORCION],
        tema: /implementad|instalad|exclusiv|antes\s+de|previ[ao]/i,
      };
    case 'infra_vaga':
      return {
        ...observa,
        severidad: 'medio',
        clase: 'por_precisar',
        control: '6.3.2',
        titulo: 'El local se describe con palabras que no se pueden medir',
        problema: `${documento} ${v('describe', 'describen')} la infraestructura sin un dato que se pueda comprobar: «${x.frase.replace(/[.;]$/, '').slice(0, 220)}».${repite}`,
        porQueImporta: 'Lo que para un evaluador es amplio o adecuado, para otro no lo es. El postor no sabe si cumple hasta que lo califican.',
        solicitud: 'Se solicita reemplazar esa expresión por lo que el local debe permitir, de forma que se pueda comprobar.',
        correccion: 'Decir qué debe permitir el local (para cuántas personas o equipos, qué trabajo se hará ahí) en lugar de calificarlo.',
        fundamento: [CLARO],
        tema: /ampli|cercan|modern|adecuad|apropiad|ambig|subjetiv|preciso|precisar/i,
      };
    case 'infra_equipos':
      return {
        ...observa,
        severidad: 'medio',
        control: '6.3.2',
        titulo: 'Se piden equipos o servicios como infraestructura estratégica',
        problema: `${documento} ${v('incluye', 'incluyen')} en la infraestructura estratégica ${cosas}.${repite} La infraestructura es el espacio físico donde se ejecuta la prestación.`,
        porQueImporta: 'Mezclarlos hace que se acrediten con documentos que no corresponden y suma motivos para descalificar.',
        solicitud: `Se solicita retirar de la infraestructura estratégica ${cosas}.`,
        correccion: 'Pasarlos al requerimiento, como recursos de la ejecución. Solo si alguno es indispensable y las bases estándar lo permiten, va en el equipamiento estratégico.',
        fundamento: [estandar('la infraestructura es distinta del equipamiento'), DESPROPORCION],
        tema: /computador|impresor|servidor|c[áa]mara|internet|tel[ée]fon|veh[íi]cul|equipos?|maquinaria/i,
      };
    case 'infra_licencia':
      return {
        ...observa,
        severidad: 'medio',
        control: '6.3.2',
        titulo: 'Se agrega un permiso municipal a la infraestructura estratégica',
        problema: `${documento} ${pide} la licencia de funcionamiento u otro permiso municipal para acreditar la infraestructura.${repite} Las bases estándar piden acreditar que el local está disponible, no sus permisos.`,
        porQueImporta: 'Quien presenta un compromiso de alquiler todavía no puede tener la licencia de ese local. Pedirla en la oferta anula una forma de acreditación que las bases estándar admiten.',
        solicitud: 'Se solicita retirar la licencia de funcionamiento de los requisitos de calificación y, si la actividad la necesita, pedirla para perfeccionar el contrato o antes de empezar.',
        correccion: 'Dejar la acreditación de las bases estándar y pasar la licencia a los documentos para perfeccionar el contrato o al inicio de la ejecución.',
        fundamento: [TITULOS_DE_DISPONIBILIDAD, IGUALDAD],
        tema: /licencia|municipal|\bITSE\b/i,
      };
    case 'consorcio_cuentas':
      return fichaDeLasCuentas(x, documento);
    case 'consorcio_integrantes':
      return {
        ...observa,
        clase: 'inconsistencia',
        control: '6.3.3',
        titulo: 'El porcentaje mínimo del consorcio está escrito como un número de integrantes',
        problema: `${documento} ${v('dice', 'dicen')}: «${x.frase.replace(/[.;]$/, '')}». Ahí va un porcentaje de participación y se puso una cantidad de integrantes.`,
        porQueImporta: 'No se sabe cuánto debe asumir cada consorciado, y la promesa de consorcio puede no admitirse por una regla que nadie puede entender.',
        solicitud: 'Se solicita precisar cuál es el número máximo de consorciados y, por separado, el porcentaje mínimo de participación de cada uno.',
        correccion: 'Escribir cada condición en su literal: el máximo de integrantes en número y la participación mínima en porcentaje. Si no se quiso fijar un porcentaje, retirar ese literal.',
        fundamento: [CLARO, estandar('el máximo de consorciados y los porcentajes mínimos son condiciones distintas')],
        tema: /porcentaje|integrantes|consorci/i,
      };
    case 'consorcio_fijo':
      return {
        ...consulta,
        severidad: 'bajo',
        control: '6.3.3',
        titulo: 'Confirmar por qué el reparto del consorcio es fijo',
        problema: `Con las reglas del documento, dos consorciados solo pueden repartirse ${n.cuentas?.cadaUno} % y ${100 - (n.cuentas?.cadaUno ?? 0)} %: no queda margen para otra distribución. Se puede cumplir, y el OECE lo ha mantenido cuando la Entidad lo sustentó y lo ratificó en su informe.`,
        porQueImporta: 'Un reparto fijo obliga a que cada empresa asuma una parte que quizá no corresponde con lo que sabe hacer, y puede reducir el número de consorcios.',
        solicitud: 'Se consulta a la Entidad:\n1. ¿Qué característica de la prestación hace necesario ese reparto, y consta en la estrategia de contratación?\n2. ¿Varios proveedores pueden cumplirlo?',
        correccion: 'Dejar el sustento en la estrategia de contratación. Si no lo hay, fijar un mínimo que permita más de una distribución.',
        fundamento: [estandar('las condiciones del consorcio se consignan si están sustentadas en la estrategia de contratación')],
        tema: /50|porcentaje|participaci/i,
        salvo: /n[úu]mero\s+m[áa]ximo/i,
      };
    case 'consorcio_todos':
      return {
        ...observa,
        clase: 'restriccion_injustificada',
        control: '6.3.3',
        titulo: 'Se exige que cada consorciado cumpla por su cuenta lo que se pide al consorcio',
        problema: `${documento} ${pide} que cada integrante acredite la experiencia o los requisitos completos: «${x.frase.replace(/[.;]$/, '').slice(0, 240)}».${repite}`,
        porQueImporta: 'El consorcio sirve para sumar capacidades. Si cada uno debe cumplirlo todo, quien se asocia no gana nada y las empresas más pequeñas quedan fuera.',
        solicitud: 'Se solicita precisar que la experiencia se acredita entre los integrantes que se obligan a ejecutar el objeto, según las bases estándar.',
        correccion: 'Retirar la exigencia individual. La experiencia se suma entre los que ejecutan el objeto, en la forma de las bases estándar, y la capacidad legal la acredita quien realiza la actividad regulada.',
        fundamento: [estandar('el consorcio se califica con lo que acreditan sus integrantes según las obligaciones que asumen'), IGUALDAD],
        tema: /cada\s+(?:integrante|consorciado)|todos\s+los\s+(?:integrantes|consorciados)|consorci/i,
        salvo: /porcentaje/i,
      };
    case 'consorcio_prohibido':
      return {
        ...consulta,
        control: '6.3.3',
        titulo: 'Confirmar por qué no se admiten consorcios',
        problema: `${documento} no ${v('admite', 'admiten')} la participación en consorcio: «${x.frase.replace(/[.;]$/, '').slice(0, 220)}».`,
        porQueImporta: 'Las bases estándar permiten poner condiciones al consorcio —cuántos integrantes, con qué participación—, siempre con sustento. Cerrarlo del todo es una restricción mayor.',
        solicitud: 'Se consulta a la Entidad:\n1. ¿Qué norma o qué característica de la prestación impide ejecutarla en consorcio?\n2. Si no la hay, ¿se retira la prohibición?',
        correccion: 'Retirar la prohibición o, si la prestación tiene un límite real, fijar las condiciones que las bases estándar permiten, con su sustento en la estrategia de contratación.',
        fundamento: [IGUALDAD, estandar('el consorcio se regula con un máximo de integrantes y porcentajes mínimos')],
        tema: /consorci/i,
        salvo: /porcentaje/i,
      };
    case 'consorcio_contrato':
      return {
        ...observa,
        control: '6.3.3',
        titulo: 'Se pide el contrato de consorcio en la oferta',
        problema: `${documento} ${pide} el contrato de consorcio para calificar: «${x.frase.replace(/[.;]$/, '').slice(0, 220)}». En la oferta basta la promesa de consorcio.`,
        porQueImporta: 'El contrato se formaliza si el consorcio gana. Pedirlo antes obliga a pagar la legalización sin saber el resultado.',
        solicitud: 'Se solicita que la participación en consorcio se acredite con la promesa de consorcio, y que el contrato con firmas legalizadas se presente para perfeccionar el contrato.',
        correccion: 'Poner «Se acredita con la promesa de consorcio» y dejar el contrato de consorcio entre los requisitos para perfeccionar el contrato.',
        fundamento: [estandar('la participación en consorcio se acredita con la promesa de consorcio'), { norma: REGLAMENTO, articulo: 'Numeral 88.1 del artículo 88 (documentos para perfeccionar el contrato)' }],
        tema: /contrato\s+de\s+consorcio|promesa/i,
      };
  }
}

/** César: no se dice que es imposible si con menos integrantes sí se puede, ni se inventa el porcentaje. */
function fichaDeLasCuentas(x: PuntoHallado, documento: 'El requerimiento' | 'Las bases'): FichaDelPunto {
  const c = x.requisito?.cuentas ?? { efectivo: 0, problema: 'imposible' as const };
  const cada = c.cadaUno ?? 0;
  const mayor = Math.max(cada, c.mayor ?? 0);
  const pct = (v: number) => `${Math.round(v * 100) / 100} %`;
  const suma = (k: number) =>
    c.mayor !== undefined && c.mayor > cada
      ? `${pct(mayor)} de quien acredita la mayor experiencia${cada ? ` y ${pct(cada)} ${k === 2 ? 'del otro' : `de cada uno de los otros ${k - 1}`}` : ''}, ${pct(mayor + (k - 1) * cada)} en total`
      : `${k} × ${pct(cada)} = ${pct(k * cada)}`;
  const reglas = [
    c.maximo !== undefined ? `hasta ${c.maximo} consorciado${c.maximo === 1 ? '' : 's'}` : '',
    c.cadaUno !== undefined ? `${pct(cada)} como mínimo cada uno` : '',
    c.mayor !== undefined ? `${pct(c.mayor)} como mínimo quien acredita la mayor experiencia` : '',
  ].filter(Boolean);
  const comun = {
    tipo: 'observacion' as const,
    clase: 'inconsistencia' as const,
    control: '6.3.3',
    solicitudEs: 'modificar' as const,
    tema: /consorci|porcentaje|participaci[óo]n|integrantes/i,
    salvo: /promesa|contrato\s+de\s+consorcio|cada\s+(?:integrante|consorciado)\s+acredit/i,
    fundamento: [CLARO, estandar('el máximo de consorciados y sus porcentajes mínimos se sustentan en la estrategia de contratación')],
  };
  const dice = `${documento} ${documento === 'Las bases' ? 'fijan' : 'fija'}: ${enumerar(reglas)}.`;
  const correccion = 'Revisar juntas las tres condiciones y dejar una combinación que pueda cumplirse con todos los integrantes que se permiten. El área usuaria define los porcentajes, con su sustento en la estrategia de contratación.';
  if (c.problema === 'uno_solo') {
    return {
      ...comun,
      severidad: 'critico',
      clase: 'restriccion_injustificada',
      titulo: 'El máximo de consorciados es uno: nadie puede presentarse en consorcio',
      problema: `${dice} Un consorcio tiene al menos dos integrantes, así que la regla lo impide.`,
      porQueImporta: 'Se cierra la participación en consorcio sin decirlo, y quien necesita asociarse para cumplir queda fuera.',
      solicitud: 'Se solicita fijar un número máximo que permita formar un consorcio o retirar la condición.',
      correccion: 'Fijar un máximo de dos o más integrantes, con su sustento, o retirar la condición.',
    };
  }
  if (c.problema === 'imposible') {
    return {
      ...comun,
      severidad: 'critico',
      titulo: 'Ningún consorcio puede cumplir los porcentajes exigidos',
      problema: `${dice} Ni siquiera con dos integrantes se puede cumplir: ${suma(2)}, y la participación de todos debe sumar 100 %.`,
      porQueImporta: 'Todas las promesas de consorcio quedarían fuera de las reglas: se permite el consorcio y a la vez se impide.',
      solicitud: 'Se solicita corregir el número de integrantes o los porcentajes mínimos, de modo que al menos un consorcio pueda cumplirlos.',
      correccion,
    };
  }
  if (c.problema === 'menos_integrantes') {
    return {
      ...comun,
      severidad: 'alto',
      titulo: `Se permiten ${c.maximo} consorciados, pero los porcentajes solo alcanzan para ${c.efectivo}`,
      problema: `${dice} Con ${c.maximo} integrantes se pasa de 100 %: ${suma(c.maximo!)}. Con ${c.efectivo} sí se puede cumplir (${suma(c.efectivo)}), así que el máximo real es ${c.efectivo} y no ${c.maximo}.`,
      porQueImporta: 'Quien forme un consorcio con todos los integrantes que se le permiten no podrá cumplir los mínimos, y puede enterarse cuando ya no se le admita la oferta.',
      solicitud: `Se solicita que el número máximo de consorciados y los porcentajes mínimos se puedan cumplir a la vez.`,
      correccion: `${correccion} Si se quieren ${c.maximo} integrantes, los mínimos no pueden sumar más de 100 %; si se mantienen los porcentajes, el máximo es ${c.efectivo}.`,
    };
  }
  return {
    ...comun,
    severidad: 'medio',
    titulo: 'El mínimo de quien acredita más experiencia es menor que el de los demás',
    problema: `${dice} Como todos deben llegar a ${pct(cada)}, la regla de ${pct(c.mayor ?? 0)} no tiene efecto.`,
    porQueImporta: 'Lo más probable es que los dos porcentajes estén cambiados. Mientras no se corrija, no se sabe cuánto debe asumir quien aporta la experiencia.',
    solicitud: 'Se solicita corregir los porcentajes: el de quien acredita la mayor experiencia no puede ser menor que el de cada consorciado.',
    correccion,
  };
}

/**
 * Lo que hay que valorar leyendo, para el modelo. Sin números que no estén
 * en las bases estándar (César: «no establezcas cifras arbitrarias»).
 */
export const REQUISITOS_PARA_EL_MODELO = {
  capacidad: 'Si la actividad está regulada y no se pide la habilitación que la ley exige, también se observa: nombra la norma solo si la conoces con certeza; si no, pide que la Entidad la confirme. En consorcio la acredita quien realiza esa actividad.',
  postor: 'La experiencia no se limita por tipo de cliente, entidad, región o marca, ni exige una cantidad de contratos, un monto por contrato o que todo esté en uno solo. No se excluye la obtenida en el extranjero. Un contrato con varias prestaciones cuenta por la parte que corresponde al objeto. En obras y consultoría de obras no se agregan especialidades por partidas accesorias.',
  personal: 'Los años se valoran con la complejidad de la función; no propongas un número: pide el sustento o que se reduzca. Los cargos equivalentes se reconocen por las actividades (jefe, responsable, supervisor, encargado); un asistente no equivale por sí solo a quien dirige. El tiempo, los cargos y las actividades son los mismos en todo el documento.',
  capacitacion: 'Suma las horas de todos los cursos de un mismo cargo: varios cursos con el máximo cada uno también exceden. Una maestría es formación académica, y una certificación o una homologación no es capacitación. No se piden constancias de capacitación para admitir la oferta.',
  equipamiento: 'Es estratégico lo indispensable para la prestación y difícil de conseguir. No lo es lo que justamente se contrata (en un alquiler, el equipo alquilado), ni lo que se repite en dos filas. La cantidad y la capacidad salen de la prestación, el expediente técnico o la estructura de costos.',
  infraestructura: 'No se exige que el local esté implementado antes de la oferta, que sea de uso exclusivo ni que sean varios sin una razón de la prestación.',
  consorcio: 'La participación en el consorcio es lo que cada uno ejecuta, no lo que factura. Si el objeto es complejo y no se fija la participación de quien aporta la experiencia, es solo una oportunidad de mejora. No propongas porcentajes.',
} as const;
