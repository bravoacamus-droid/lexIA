/**
 * Cuatro puntos del personal y de la garantía comercial que se revisan por
 * código, en el requerimiento y en las bases.
 *
 * POR QUÉ (César, documento 32, 28/12/2026)
 *
 *   · «Carreras afines», así, sin decir cuáles: no se usa el término
 *     abierto; se listan todas las carreras admitidas, y tampoco una sola.
 *     Hasta entonces nuestros controles decían lo contrario («las carreras
 *     admiten afines»).
 *   · Personal no clave que se acredita para perfeccionar el contrato: es
 *     posible si está previsto de forma expresa y tiene sustento técnico;
 *     si no, se acredita antes de que ese personal empiece a participar.
 *     Sale como consulta, igual que la carta del fabricante (César,
 *     respuesta 5 del 14/12/2026), porque el sustento no viene en el
 *     documento que se sube.
 *   · Las funciones del personal: es obligatorio decirlas.
 *   · La garantía comercial dice cuatro cosas: el período, desde cuándo se
 *     cuenta, qué cubre y en cuánto tiempo se atiende.
 *
 * LO QUE DICEN LOS PRONUNCIAMIENTOS, LEÍDOS EN LA BIBLIOTECA EL 28/12/2026
 *
 * Los que César citó están todos, pero no todos sostienen el punto con la
 * misma fuerza. Se citan los que sí, con lo que resolvieron:
 *   · 550-2026: no trasladó la acreditación; el OECE decidió NO ACOGER el
 *     pedido porque la Entidad la había sustentado. Va con los que la
 *     admiten.
 *   · 397-2026 (no acogió ampliar las carreras), 585-2026 (dedicación del
 *     Jefe de Proyecto) y 004-2025 (la garantía comercial solo como factor)
 *     no resuelven estos puntos: no se citan. El 349-2023, tampoco: uniformó
 *     perfiles, no la oportunidad de acreditarlos.
 *   · El artículo 40 de la Ley N° 32069 trata de las emergencias. La
 *     responsabilidad por la calidad y los vicios ocultos está en el 69.2.
 *
 * La fase 3 (capacidad legal, experiencia, capacitación, equipamiento,
 * infraestructura y consorcios) entra por aquí y está en
 * `requisitos-de-calificacion.ts`.
 *
 * Aquí solo se lee y se redacta. Lo pone en las bases `evaluar.ts` y en el
 * requerimiento, `requerimiento/personal-y-garantia.ts`.
 */
import type { TipoHallazgoBases } from './tipos';
import type { FuenteCitada } from './fuentes';
import type { PrecedenteFijo } from './precedentes-fijos';
import { momentoEn } from './carta-del-fabricante';
import { plegarConLongitud } from './similares-obras';
import { unirBloques, type BloqueDeAnalisis } from './analisis-en-bloques';
import { PRECEDENTES_DE_LA_DURACION, PRECEDENTE_DE_LOS_DOS_PLAZOS, fichaDeLaDuracion, fichaDeLaProteccion, listasDeProteccion, obligacionSinPlazo } from './obligaciones-y-listas';
import {
  PRECEDENTES_DE_CALIFICACION,
  esDeCalificacion,
  fichaDeCalificacion,
  requisitosDeCalificacion,
  type NotaDelRequisito,
  type OpcionesDeCalificacion,
  type ReglaDeCalificacion,
} from './requisitos-de-calificacion';
import { PRECEDENTES_DE_CUENTAS, cuentasDelDocumento, esDeCuentas, fichaDeCuentas, type NotaDeCuentas, type OpcionesDeCuentas, type ReglaDeCuentas } from './cuentas';
import { literal, renglon } from './renglon';

/** «duracion» y «proteccion» son de la fase 2 del documento 32 (`obligaciones-y-listas.ts`); las de calificación, de la fase 3; las cuentas, de la 4 (`cuentas.ts`). */
export type ReglaDelPersonal = 'afines' | 'no_clave' | 'funciones' | 'garantia' | 'duracion' | 'proteccion' | ReglaDeCalificacion | ReglaDeCuentas;

export interface PuntoHallado {
  regla: ReglaDelPersonal;
  inicio: number;
  fin: number;
  /** El renglón, literal. */
  frase: string;
  /** Las otras veces que el documento dice lo mismo. */
  repetido: Array<{ inicio: number; fin: number; frase: string }>;
  /** Lo que falta o está mal, solo en la garantía. */
  falta?: FaltaEnLaGarantia[];
  /** Lo que se halló al comparar, en las obligaciones sin plazo y en las listas. */
  nota?: { deLey?: boolean; reserva?: boolean; enOtraParte?: string; distintos?: [string, string]; soloEnLaPrimera?: string[]; soloEnLaOtra?: string[] };
  /** Lo que se halló en un requisito de calificación. */
  requisito?: NotaDelRequisito;
  /** Las operaciones que no cuadran, con su desarrollo. */
  cuentas?: NotaDeCuentas;
}

export interface FaltaEnLaGarantia {
  aspecto: 'periodo' | 'inicio' | 'alcance' | 'atencion';
  /** «no dice…», «cuenta el plazo desde…». */
  dicho: string;
  /** Todo el aspecto, o solo una parte del alcance. */
  parcial?: boolean;
}

function reunir(regla: ReglaDelPersonal, halladas: Array<{ inicio: number; fin: number; frase: string }>): PuntoHallado | null {
  const [primera, ...resto] = halladas;
  return primera ? { regla, ...primera, repetido: resto } : null;
}

// ───────────── «Carreras afines» ─────────────

/** Una carrera, un título o un grado: de eso se habla. */
const FORMACION = /\b(?:carreras?|profesion(?:es)?|titul\w+|bachiller\w*|licenciad\w+|egresad\w+|ingenier\w+|arquitect\w+|contador\w*|contabilidad|economist\w+|economia|administrador\w*|abogad\w+|grado\s+academico|formacion\s+academica|especialidades?)\b/g;
/** Lo que también puede ser «afín» sin ser una carrera. */
const OTRA_COSA = /\b(?:experiencia|servicios?|obras?|cursos?|capacitaci\w+|diplomados?|actividades|cargos?|puestos?|funciones|temas?|materias?|edificaciones|viales|puertos|saneamiento|irrigaciones|electromecanicas|telecomunicaciones|rubros?|productos?|bienes|labores|trabajos|similares)\b/g;
const NEGADO = /\bno\s+(?:se\s+)?(?:acept|admit|consider|usar|emple|correspond)\w*[^.;]{0,40}$/;
/** Así lo dice el artículo 222.2 del Reglamento, sobre los gerentes de proyecto. */
const LO_DICE_EL_REGLAMENTO = /^\s*a\s+la\s+gestion\s+de\s+proyectos/;
/** Lo que sigue abre la lista en vez de cerrarla. */
const ABIERTA = /tales\s+como|como\s+por\s+ejemplo|por\s+ejemplo|entre\s+otr|\betc\b|y\/?o?\s+similares|o\s+similares|u\s+otr/;

export function carrerasAfines(texto: string): PuntoHallado | null {
  const plano = plegarConLongitud(texto);
  const halladas: Array<{ inicio: number; fin: number; frase: string }> = [];
  for (const m of plano.matchAll(/\bafin(?:es)?\b/g)) {
    const pos = m.index ?? 0;
    const antes = plano.slice(Math.max(0, pos - 150), pos).replace(/^.*[.;•✓|\n]\s/s, '');
    const ultima = (re: RegExp) => [...antes.matchAll(re)].pop()?.index ?? -1;
    const formacion = ultima(FORMACION);
    if (formacion < 0 || ultima(OTRA_COSA) > formacion || NEGADO.test(antes)) continue;
    // «Especialidades afines», sin nada más, puede ser de la obra.
    if (/especialidad(?:es)?\s*$/.test(antes) && [...antes.matchAll(FORMACION)].length < 2) continue;
    const despues = plano.slice(pos + m[0].length, pos + m[0].length + 260);
    if (LO_DICE_EL_REGLAMENTO.test(despues) || (/arquitectura\s+o\s*$/.test(antes) && /geren\w+\s+de\s+proyectos?/.test(plano.slice(Math.max(0, pos - 320), pos)))) continue;
    const lista = despues.match(/^[^.;:()]{0,70}(?:[:(]|\blas\s+siguientes\b)([^.;)]{8,})/);
    if (lista && !ABIERTA.test(despues.slice(0, (lista.index ?? 0) + lista[0].length + 20))) continue;
    const [inicio, fin] = renglon(texto, pos, pos + m[0].length);
    if (halladas.some((h) => inicio < h.fin && h.inicio < fin)) continue;
    halladas.push({ inicio, fin, frase: literal(texto, inicio, fin) });
  }
  return reunir('afines', halladas);
}

// ───────────── Personal no clave para perfeccionar el contrato ─────────────

const DOCUMENTA = /acredit|present|adjunt|copia|document|titulo|constancia|certificad|diploma|curriculum|\bcv\b|hoja\s+de\s+vida/;
/** Ya lo deja para cuando empieza a trabajar. */
const ANTES_DE_PARTICIPAR =
  /(?:antes|previ[oa](?:mente)?|anterioridad|anticipacion|inicio|inici[ae]r?)\b[^.;]{0,50}\b(?:participacion|incorporacion|ingreso|labores|prestacion|servicio|ejecucion|actividades)/;
/** Una negación, o la nota del formato del requerimiento, que no es de la Entidad. */
const NO_LO_PIDE = /salvo\s+disposicion\s+distinta|\bno\s+(?:se\s+(?:exig|requier|requer|solicit)|es\s+(?:necesari|exigible)|sera\s+(?:necesari|exigible)|corresponde|resulta\s+exigible)/;

export function noClaveParaElContrato(texto: string): PuntoHallado | null {
  const plano = plegarConLongitud(texto);
  const halladas: Array<{ inicio: number; fin: number; frase: string }> = [];
  for (const m of plano.matchAll(/\bno\s+clave\b/g)) {
    const pos = m.index ?? 0;
    const [inicio, fin] = renglon(texto, pos, pos + m[0].length);
    const renglonPlano = plano.slice(inicio, fin);
    if (!DOCUMENTA.test(renglonPlano) || NO_LO_PIDE.test(renglonPlano) || ANTES_DE_PARTICIPAR.test(renglonPlano)) continue;
    if (halladas.some((h) => inicio < h.fin && h.inicio < fin)) continue;
    const frase = literal(texto, inicio, fin);
    if (momentoEn(texto, plano, pos, frase) !== 'perfeccionamiento') continue;
    halladas.push({ inicio, fin, frase });
  }
  return reunir('no_clave', halladas);
}

// ───────────── Las funciones del personal ─────────────

/**
 * Lo que las bases estándar dicen de las actividades sin decir cuáles son:
 * si no se aparta, parece que el documento las trae.
 */
const DE_LAS_BASES_ESTANDAR =
  /ejecut(?:a|ara|e)\s+las\s+actividades\s+para\s+las\s+que\s+se\s+le\s+requiere|actividades\s+que\s+realizo\s+el\s+personal[^.]{0,120}|funcion\s+propia\s+del\s+cargo|vinculado\s+con\s+las\s+actividades\s+que\s+va\s+a\s+desempenar|relacionada\s+(?:al\s+campo\s+[^.\]]{0,80}|con\s+las\s+)actividades[^.\]]{0,80}|descripcion\s+de\s+actividades\s+minimas\s*\(de\s+corresponder\)|actividades\s+de\s+integracion\s+y\s+capacitacion/g;
const FUNCIONES =
  /\b(?:funciones|responsabilidades|labores|tareas|actividades)\b(?:\s+(?:principales|minimas|especificas|generales|basicas))?(?:\s+(?:del?|de\s+la|que|a|y|o|en)\b[^.;]{0,60}?\b(?:personal|cargo|puesto|profesional|jef[ea]|residente|especialista|supervisor|coordinador|tecnico|operari|desarroll|realiz|cumpl|desempen|ejecut)\w*|\s*[:\-•|])|\b(?:encargad[oa]|responsable)\s+de\s+\w+|\btendra\s+a\s+su\s+cargo\b|\bfunciones\b/;
/** Se pide a alguien: un cargo con experiencia o con formación. */
const PIDE_PERSONAL = /\bpersonal\s+clave\b[\s\S]{0,900}?\b(?:experiencia|titulo|bachiller|ingenier\w+|formacion\s+academica|colegiad\w+)\b/;

/**
 * Personal clave pedido y ninguna función en todo el documento. Si las hay
 * de unos cargos y de otros no, lo ve el modelo: hay que leer cada cargo.
 */
export function personalSinFunciones(texto: string): PuntoHallado | null {
  const plano = plegarConLongitud(texto).replace(DE_LAS_BASES_ESTANDAR, (x) => ' '.repeat(x.length));
  const pide = plano.match(PIDE_PERSONAL);
  if (!pide || FUNCIONES.test(plano)) return null;
  const pos = pide.index ?? 0;
  const fin = Math.min(texto.length, pos + 220);
  const corte = texto.slice(pos + 40, fin).search(/[.;](?:\s|$)/);
  const hasta = corte >= 0 ? pos + 40 + corte + 1 : fin;
  return { regla: 'funciones', inicio: pos, fin: hasta, frase: literal(texto, pos, hasta), repetido: [] };
}

// ───────────── La garantía comercial ─────────────

/** La del postor como factor, o la de fiel cumplimiento, no son esta. */
const GARANTIA = /\bgarantia\s+(?:comercial|tecnica|de\s+(?:fabrica|los\s+(?:bienes|equipos|productos))|del?\s+(?:bien|equipo|producto|fabricante|la\s+marca)|minima)\b(?!\s+(?:del\s+postor|ofertada))/g;
const ES_FACTOR = /factores?\s+de\s+evaluacion|[\d\]…]\s*puntos?\b|puntaje|metodologia\s+para\s+su\s+asignacion/;
/** El siguiente apartado numerado cierra la garantía. */
const OTRO_APARTADO = /(?:^|\s)\d{1,2}(?:\.\d{1,2}){0,4}\.?\s+[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ]{3,}/g;

/** Un alimento o un medicamento se garantiza hasta que vence. */
const TIEMPO = /\d+\s*\)?\s*(?:anos?|meses|mes|dias)\b|hasta\s+(?:la\s+)?(?:fecha\s+de\s+)?(?:su\s+)?(?:vencimiento|expiracion|caducidad)/;
const HITO_BUENO = /conformidad|recepcion|recibid|entrega|instalacion|puesta\s+en\s+(?:marcha|funcionamiento|operacion)|\bacta\b/;
const DESDE = /(?:contad\w*|posterior\w*|comput\w*|a\s+partir|desde|rige|regira|inici\w*|vigencia)[^.;]{0,110}/g;
const HITO_MALO = /(?:suscripcion|firma|perfeccionamiento)\s+del\s+contrato|orden\s+de\s+compra|notificacion\s+de\s+la\s+orden/;
const ATENCION =
  /(?:atencion|atend\w+|atiend\w+|respuesta|respond\w+|repar\w+|repon\w+|reposicion|reemplaz\w+|cambi\w+|sustitu\w+|subsan\w+|soluci\w+|diagnostic\w+)[^.;]{0,170}?\d+\s*\)?\s*(?:horas?|dias?)\b|\d+\s*\)?\s*(?:horas?|dias?)\b[^.;]{0,120}?(?:atencion|atend\w+|atiend\w+|respond\w+|repar\w+|repon\w+|reposicion|reemplaz\w+|cambi\w+|sustitu\w+|subsan\w+|soluci\w+)/;

const LO_QUE_CUBRE: Array<[string, RegExp]> = [
  ['los defectos de diseño', /disen/],
  ['los defectos de fabricación', /fabrica|defectos?\s+de\s+(?:origen|material)/],
  ['las fallas de funcionamiento', /falla|funcionamiento|desperfecto|mal\s+funcion/],
  ['las averías por el uso normal', /averia|uso\s+(?:normal|habitual|regular)/],
];
const REPARA_O_REPONE = /repara|subsan|reposicion|repon|reemplaz|cambio|cambiar|sustitu/;
const SIN_COSTO = /sin\s+(?:\w+\s+)?costo|costo\s+cero|gratuit|asum\w+|(?:cuenta|cargo)\s+del?\s+(?:contratista|proveedor|postor)|sin\s+(?:generar|irrogar)/;
/**
 * Las cuatro coberturas son de lo que funciona y se avería. En un alimento
 * o en un servicio basta con que se diga qué defectos cubre.
 */
const ALGUNA_COBERTURA = /defecto|falla|averia|desperfecto|deficiencia|error|vicio|alteracion|deterior|incumplimiento/;
const FUNCIONA =
  /\b(?:adquisicion|compra|suministro)\b[^.;]{0,160}?\b(?:equip(?:os?|amiento)|maquin\w+|vehicul\w+|camion\w*|camioneta\w*|motociclet\w*|computador\w*|impresor\w*|servidor\w*|laptops?|aparatos?|electr\w+|instrument\w+|herramient\w+|motor\w*|bombas?|generador\w*|ascensor\w*|ecograf\w*|monitor\w*)\b/;
/** Solo tienen sentido en lo que se repara. */
const DE_LO_QUE_SE_REPARA: Array<[string, RegExp]> = [
  ['los repuestos', /repuesto|componente|partes|piezas/],
  ['la mano de obra', /mano\s+de\s+obra|personal\s+tecnico/],
];

const enumerar = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0]);

/**
 * `completo`: se leyeron todas las páginas. Si no, lo que falta puede estar
 * en las que no se leyeron y solo se dice lo que está mal.
 */
export function garantiaComercial(texto: string, completo = true): PuntoHallado | null {
  const plano = plegarConLongitud(texto);
  const trozos: Array<{ inicio: number; fin: number; frase: string; de: string }> = [];
  for (const m of plano.matchAll(GARANTIA)) {
    const pos = m.index ?? 0;
    if (ES_FACTOR.test(plano.slice(Math.max(0, pos - 60), pos + 420))) continue;
    const resto = texto.slice(pos + m[0].length, pos + 2_200);
    const otro = [...resto.matchAll(OTRO_APARTADO)].find((x) => (x.index ?? 0) > 30 && !/garant/i.test(x[0]));
    const hasta = pos + m[0].length + (otro ? (otro.index ?? 0) : resto.length);
    const [inicio, corte] = renglon(texto, pos, pos + m[0].length);
    // El rótulo solo («GARANTÍA COMERCIAL») no dice nada: se cita con lo
    // que le sigue, y así también se ubica su página.
    let fin = corte;
    while (fin - inicio < 60 && fin < hasta) {
      const sigue = texto.slice(fin, hasta).search(/\S[^.;]*[.;](?:\s|$)/);
      const punto = sigue < 0 ? -1 : texto.slice(fin + sigue, hasta).search(/[.;](?:\s|$)/);
      fin = punto < 0 ? hasta : fin + sigue + punto + 1;
    }
    trozos.push({ inicio, fin, frase: literal(texto, inicio, fin), de: plano.slice(inicio, Math.max(fin, hasta)) });
  }
  // Una sola mención sin plazo ni cobertura («garantía comercial» en una
  // lista de documentos) no es el apartado.
  const propios = trozos.filter((t) => TIEMPO.test(t.de) || /cubr|cobertura|alcance|defecto|falla/.test(t.de) || /^\W*(?:[\d.]+\s*)?garantia\b/.test(t.de));
  if (propios.length === 0) return null;
  const todo = propios.map((t) => t.de).join(' . ');
  const falta: FaltaEnLaGarantia[] = [];

  if (completo && !TIEMPO.test(todo)) falta.push({ aspecto: 'periodo', dicho: 'no dice cuánto dura (el plazo mínimo)' });
  const desde = [...todo.matchAll(DESDE)].map((x) => x[0]);
  // «Desde la orden de compra» puede ser el plazo de entrega: solo cuenta
  // junto a la garantía o en una oración que la nombra.
  const malo = propios
    .flatMap((t) => t.de.split(/[.;]\s+/).filter((o, i) => i < 3 || /garantia/.test(o)))
    .flatMap((o) => [...o.matchAll(DESDE)].map((x) => x[0]))
    .find((d) => HITO_MALO.test(d) && !HITO_BUENO.test(d));
  if (malo) falta.push({ aspecto: 'inicio', dicho: `cuenta el plazo desde ${/orden/.test(malo) ? 'la orden de compra' : 'la firma del contrato'}, antes de que la Entidad reciba y dé su conformidad` });
  else if (completo && !desde.some((d) => HITO_BUENO.test(d))) falta.push({ aspecto: 'inicio', dicho: 'no dice desde cuándo se cuenta' });

  if (completo) {
    const seAveria = propios.some((t) => /repuesto|\bequipos?\b|maquin/.test(t.de.slice(0, 700)) && !/consumo\s+humano|ejecucion\s+del\s+servicio/.test(t.de.slice(0, 700))) || FUNCIONA.test(plano.slice(0, 3_000));
    const cubre = seAveria ? LO_QUE_CUBRE.filter(([, re]) => !re.test(todo)).map(([n]) => n) : [];
    const hace = [
      ...(REPARA_O_REPONE.test(todo) ? [] : ['la reparación o la reposición']),
      ...(seAveria ? DE_LO_QUE_SE_REPARA : []).filter(([, re]) => !re.test(todo)).map(([n]) => n),
    ];
    if (!ALGUNA_COBERTURA.test(todo)) falta.push({ aspecto: 'alcance', dicho: 'no dice qué cubre' });
    else if (cubre.length) falta.push({ aspecto: 'alcance', parcial: true, dicho: `no dice si cubre ${enumerar(cubre)}` });
    if (hace.length) falta.push({ aspecto: 'alcance', parcial: true, dicho: `no dice si incluye ${enumerar(hace)}` });
    if (!SIN_COSTO.test(todo)) falta.push({ aspecto: 'alcance', parcial: true, dicho: 'no dice que los gastos corren por cuenta del contratista' });
    if (!ATENCION.test(todo)) falta.push({ aspecto: 'atencion', dicho: 'no dice en cuánto tiempo responde, repara o repone el contratista' });
  }
  if (falta.length === 0) return null;
  const [p, ...resto] = propios;
  return { regla: 'garantia', inicio: p.inicio, fin: p.fin, frase: p.frase, repetido: resto.map(({ inicio, fin, frase }) => ({ inicio, fin, frase })), falta };
}

/** Todo lo que se halla en el documento. */
export function personalYGarantia(texto: string, o: OpcionesDeCalificacion & OpcionesDeCuentas = {}): PuntoHallado[] {
  const completo = o.completo !== false;
  return [
    // En un contrato menor no hay perfeccionamiento, y sus condiciones se
    // justifican una por una (`contratos-menores.ts`).
    ...(o.menor ? [] : [noClaveParaElContrato(texto), completo ? personalSinFunciones(texto) : null]),
    carrerasAfines(texto),
    garantiaComercial(texto, completo),
    obligacionSinPlazo(texto),
    listasDeProteccion(texto),
    ...requisitosDeCalificacion(texto, o),
    ...cuentasDelDocumento(texto, o),
  ].filter((p): p is PuntoHallado => !!p);
}

// ───────────── Los precedentes ─────────────

const p = (numero: string, criterio: string): PrecedenteFijo => ({ tipo: 'pronunciamiento', numero, criterio });

/** El número, tal como lo trae la biblioteca: unos con «N.°» y otros con «Nº». */
export const PRECEDENTES: Record<ReglaDelPersonal, PrecedenteFijo[]> = {
  afines: [
    p('Pronunciamiento N° 641-2026/OECE-DSAT', 'Se eliminó la expresión genérica «carreras afines» y se incorporó el listado de las carreras admitidas.'),
    p('Pronunciamiento N.° 643-2026/OECE-DSAT', 'La Entidad precisó qué comprendían las «carreras afines» del perfil y las bases quedaron con esa lista.'),
    p('Pronunciamiento N° 616-2026/OECE-DSAT', 'El perfil del capacitador admitía «carreras afines» sin precisarlas: se ajustó por usar un término abierto.'),
    p('Pronunciamiento N° 330-2026/OECE-DSAT', '«Carreras afines al objeto del servicio, tales como…» no es predecible, aunque dé ejemplos: se modificó el requisito.'),
    p('Pronunciamiento Nº 548-2026/OECE-DSAT', 'Se acogió en parte el pedido: se añadieron carreras por su nombre, y no «cualquier carrera» ni «afines».'),
  ],
  no_clave: [
    p('Pronunciamiento N° 080-2025/OECE-DSAT', 'La Entidad explicó que, por la envergadura de la obra, el personal no clave era esencial: se admitió acreditarlo para suscribir el contrato y se añadió a los requisitos para perfeccionarlo.'),
    p('Pronunciamiento N° 386-2026/OECE-DSAT', 'Se dispuso incluir, entre los requisitos para perfeccionar el contrato, la acreditación de las certificaciones de los técnicos no clave, que la Entidad había sustentado.'),
    p('Pronunciamiento N°550-2026/OECE-DSAT', 'No se acogió el pedido de presentar los documentos de los técnicos antes de que empezaran a trabajar, porque la Entidad sustentó que debía verificarlos para perfeccionar el contrato.'),
    p('Pronunciamiento N° 329-2026/OECE-DSAT', 'Se acogió el cuestionamiento: los documentos del personal no clave se presentan antes de su participación efectiva, y no para perfeccionar el contrato.'),
    p('Pronunciamiento N° 024-2025/OECE-DSAT', 'Las bases dejaron la acreditación del personal no clave para el inicio de la prestación, lo que «permite una mayor pluralidad de proveedores».'),
  ],
  funciones: [
    p('Pronunciamiento N° 187-2026/OECE-DSAT', 'Se acogió el cuestionamiento y se incorporaron las funciones del personal clave al requerimiento.'),
    p('Pronunciamiento N° 306-2025/OECE-DSAT', 'Las bases no decían qué haría cada profesional: se incorporaron sus actividades. Cita la Resolución N° 2520-2023-TCE-S1, que vio en esa omisión una vulneración del principio de transparencia.'),
    p('Pronunciamiento N° 286-2025/OECE-DSAT', 'Se incorporaron las actividades del personal en la integración definitiva de las bases.'),
    p('Pronunciamiento N° 222-2025/OECE-DSAT', 'Se incorporaron en el requerimiento las funciones del personal que faltaban.'),
    p('Pronunciamiento N° 235-2025/OSCE-DGR', 'Se incluyeron las actividades del personal, que las bases habían omitido (régimen anterior).'),
  ],
  garantia: [
    p('Pronunciamiento N° 241-2026/OECE-DSAT', 'Dos partes de las bases daban plazos distintos. Se uniformó: un año como mínimo desde la conformidad, contra defectos de diseño o de fabricación y averías, entre otros.'),
    p('Pronunciamiento N° 428-2025/OECE-DSAT', 'La garantía se cuenta desde la conformidad de la recepción y cubre los defectos de fabricación y los componentes principales, de forma compatible con el factor de evaluación.'),
    p('Pronunciamiento N° 710-2024/OSCE-DGR', 'Se uniformó el período de la garantía, que las bases describían de dos maneras (régimen anterior).'),
  ],
  duracion: PRECEDENTES_DE_LA_DURACION,
  // Que dos listas del mismo documento no coincidan se comprueba en él.
  proteccion: [],
  ...PRECEDENTES_DE_CALIFICACION,
  ...PRECEDENTES_DE_CUENTAS,
};

/** Los del punto. La confidencialidad con dos plazos y la que no tiene ninguno se resolvieron en casos distintos. */
export const precedentesDelPunto = (x: PuntoHallado): PrecedenteFijo[] =>
  x.nota?.distintos ? PRECEDENTE_DE_LOS_DOS_PLAZOS : PRECEDENTES[x.regla];

const corto = (n: string) => n.replace(/^Pronunciamiento\s+N\.?[°º]\s*/, 'N° ');
const citar = (fuentes: FuenteCitada[]) =>
  fuentes.map((f) => `• ${/^Resoluci/.test(f.numero) ? f.numero : `Pronunciamiento ${corto(f.numero)}`}: ${f.criterio}`).join('\n');

/** El Tribunal no es el OECE: el subtítulo dice quién resolvió. */
export const quienResolvio = (fuentes: FuenteCitada[]) => {
  const tribunal = fuentes.some((f) => f.tipo === 'resolucion_tce');
  if (!tribunal) return 'Qué ha resuelto el OECE';
  return fuentes.every((f) => f.tipo === 'resolucion_tce') ? 'Qué ha resuelto el Tribunal' : 'Qué han resuelto el Tribunal y el OECE';
};

/** Los que dicen cosas distintas van aparte (César, 14/12/2026, respuesta 4). */
export function loResuelto(regla: ReglaDelPersonal, precedentes: FuenteCitada[]): string {
  if (precedentes.length === 0) return '';
  if (regla !== 'no_clave') return citar(precedentes);
  const antes = precedentes.filter((f) => /329-2026|024-2025/.test(f.numero));
  const contrato = precedentes.filter((f) => !antes.includes(f));
  return [
    contrato.length ? `Lo admiten para el contrato, si está sustentado:\n${citar(contrato)}` : '',
    antes.length ? `Lo dejan para antes de que ese personal participe:\n${citar(antes)}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

// ───────────── Lo que se dice de cada punto ─────────────

export interface FichaDelPunto {
  tipo: 'consulta' | 'observacion';
  severidad: 'critico' | 'alto' | 'medio' | 'bajo';
  /** El de las bases. */
  clase: TipoHallazgoBases;
  /** El control del índice maestro al que pertenece. */
  control: string;
  solicitudEs: 'incorporar' | 'modificar';
  titulo: string;
  /** Lo que dice el documento y por qué es un problema. */
  problema: string;
  porQueImporta: string;
  /** Lo que se pide a la Entidad. */
  solicitud: string;
  correccion: string;
  fundamento: Array<{ norma: string; articulo: string }>;
  /** Lo que el modelo diga de lo mismo, sobre la misma frase, se descarta… */
  tema: RegExp;
  /** … salvo que vea además otro defecto. */
  salvo: RegExp;
}

const LEY = 'Ley N° 32069, Ley General de Contrataciones Públicas';
const REGLAMENTO = 'Reglamento de la Ley N° 32069';
const CLARO = { norma: LEY, articulo: 'Numeral 46.4 del artículo 46 (el requerimiento se formula de manera clara y objetiva)' };
const IGUALDAD = { norma: LEY, articulo: 'Numeral 46.3 del artículo 46 (acceso de los proveedores en condiciones de igualdad, sin obstaculizar la competencia)' };
const CONDICIONES = { norma: REGLAMENTO, articulo: 'Numeral 44.2 del artículo 44 (contenido mínimo del requerimiento: alcance, condiciones de ejecución y requisitos de calificación)' };
const PERFECCIONAR = { norma: REGLAMENTO, articulo: 'Numeral 88.1 del artículo 88 (documentos para perfeccionar el contrato)' };
const CALIDAD = { norma: LEY, articulo: 'Literal c) del numeral 69.2 del artículo 69 (responsabilidad por la calidad ofrecida y los vicios ocultos, no menor de un año desde la conformidad)' };

/** «También en: …», para que se corrijan todas. */
const tambien = (x: PuntoHallado) =>
  x.repetido.length
    ? ` Lo mismo se repite en ${x.repetido.length === 1 ? 'otra parte' : `otras ${x.repetido.length} partes`}: ${x.repetido
        .slice(0, 3)
        .map((r) => `«${r.frase.length > 160 ? `${r.frase.slice(0, 160)}…` : r.frase.replace(/[.;]$/, '')}»`)
        .join('; ')}.`
    : '';

export const LO_QUE_DICE_LA_GARANTIA = [
  '1. Período: el plazo mínimo, en meses o años, igual en todo el documento y acorde con el mercado.',
  '2. Inicio: desde el día siguiente de la conformidad, de la recepción o de la entrega técnica, según el bien.',
  '3. Alcance: defectos de diseño y de fabricación, fallas de funcionamiento y averías por el uso normal; con la reparación o la reposición, los repuestos y la mano de obra que correspondan, sin costo para la Entidad.',
  '4. Atención: en cuántas horas o días responde, repara o repone, contados desde que se le comunica la falla.',
].join('\n');

export function fichaDelPunto(x: PuntoHallado, documento: 'El requerimiento' | 'Las bases', menor = false): FichaDelPunto {
  const plural = documento === 'Las bases';
  const v = (s: string, pl: string) => (plural ? pl : s);
  const condiciones = menor ? [] : [CONDICIONES];
  if (esDeCalificacion(x.regla)) return fichaDeCalificacion(x, documento);
  if (esDeCuentas(x.regla)) return fichaDeCuentas(x, documento);
  switch (x.regla) {
    case 'duracion':
      return fichaDeLaDuracion(x, documento, menor);
    case 'proteccion':
      return fichaDeLaProteccion(x, documento);
    case 'afines':
      return {
        tipo: 'observacion',
        severidad: 'medio',
        clase: 'por_precisar',
        control: '5.3.1',
        solicitudEs: 'modificar',
        titulo: 'Se admiten «carreras afines» sin decir cuáles son',
        problema: `${documento} ${v('admite', 'admiten')} carreras «afines» sin enumerarlas.${tambien(x)} Quien presenta su oferta no puede saber si su profesional cumple, y quien evalúa tiene que decidirlo después, según su criterio.`,
        porQueImporta: 'Dos evaluadores pueden resolver distinto el mismo título. La solución no es dejar una sola carrera, que cerraría la puerta a profesionales que también pueden cumplir la función, sino nombrar todas las que se admiten.',
        solicitud: 'Se solicita suprimir la expresión «afines» y consignar, con su nombre exacto, la lista de todas las carreras que se admiten para cada cargo por su relación con las funciones que cumplirá.',
        correccion: 'Reemplazar «afines» por la lista completa de las carreras admitidas en cada cargo, con su denominación exacta y sin «tales como» ni «entre otras». El área usuaria la define según las funciones del cargo e incluye todas las que permiten cumplirlas, no una sola.',
        fundamento: [CLARO, IGUALDAD, ...condiciones],
        tema: /\bafin/i,
        salvo: /colegiatura|maestr[íi]a|doctorado|a[ñn]os\s+de\s+experiencia/i,
      };
    case 'no_clave':
      return {
        tipo: 'consulta',
        severidad: 'medio',
        clase: 'por_sustentar',
        control: '5.3.2',
        solicitudEs: 'modificar',
        titulo: 'Confirmar por qué el personal no clave se acredita para perfeccionar el contrato',
        problema: `${documento} ${v('pide', 'piden')} acreditar al personal no clave para perfeccionar el contrato.${tambien(x)} Es posible si está previsto de forma expresa y hay un sustento técnico: la envergadura o la complejidad de la prestación hace esencial a ese personal. Sin ese sustento, lo razonable es acreditarlo antes de que empiece a participar.`,
        porQueImporta: 'El personal no clave es de apoyo u operativo. Pedir sus documentos para firmar obliga al ganador a tenerlo contratado antes de que haga falta y puede alejar a otros proveedores. Presentarlos antes de que empiece a trabajar permite el mismo control.',
        solicitud: [
          'Se consulta a la Entidad:',
          '1. ¿Qué razón técnica hace esencial a este personal desde la firma del contrato, y consta en la estrategia de contratación?',
          '2. Si no la hay, ¿se puede acreditar antes de que empiece a participar en la ejecución?',
          '3. ¿Qué cargos comprende y con qué documentos se acredita cada uno?',
        ].join('\n'),
        correccion: 'Si hay sustento técnico, dejarlo en la estrategia de contratación e indicar de forma expresa, entre los documentos para perfeccionar el contrato, los cargos y con qué se acreditan. Si no lo hay, disponer que se acredite antes de que ese personal empiece a participar en la ejecución.',
        fundamento: [IGUALDAD, PERFECCIONAR],
        tema: /no\s+clave|perfeccion|suscrip|firma\s+del\s+contrato/i,
        salvo: /factor|puntaj|a[ñn]os\s+de\s+experiencia|colegiatura/i,
      };
    case 'funciones':
      return {
        tipo: 'observacion',
        severidad: 'alto',
        clase: 'omision',
        control: '5.3.1',
        solicitudEs: 'incorporar',
        titulo: 'No se indican las funciones del personal',
        problema: `${documento} ${v('pide', 'piden')} personal clave, con su formación o su experiencia, pero no ${v('dice', 'dicen')} qué funciones o actividades cumplirá cada cargo.`,
        porQueImporta: 'Las funciones sirven para comprobar la experiencia: si el cargo de un certificado no se llama igual que el de las bases, se valida cuando las actividades corresponden con las del cargo pedido. Sin ellas, no hay con qué comparar. También muestran si el perfil exigido es razonable.',
        solicitud: 'Se solicita incorporar en el requerimiento las funciones y actividades que cumplirá cada cargo del personal clave y, si se exige, del personal no clave.',
        correccion: 'Añadir, para cada cargo del personal clave y no clave, las actividades que cumplirá durante la ejecución y comprobar que la formación y la experiencia pedidas guarden relación con ellas.',
        fundamento: [CLARO, CONDICIONES],
        tema: /funciones|actividades/i,
        salvo: /a[ñn]os\s+de\s+experiencia|colegiatura|desproporcion/i,
      };
    case 'garantia': {
      const falta = x.falta ?? [];
      const soloParte = falta.every((f) => f.parcial);
      return {
        tipo: 'observacion',
        severidad: soloParte ? 'bajo' : 'medio',
        clase: 'por_precisar',
        control: '2.2.7',
        solicitudEs: 'modificar',
        titulo: falta.some((f) => f.aspecto === 'inicio' && /cuenta/.test(f.dicho))
          ? 'La garantía comercial se cuenta desde antes de la conformidad'
          : soloParte
            ? 'La garantía comercial no precisa todo lo que cubre'
            : 'La garantía comercial está incompleta',
        problema: `La garantía comercial:\n${falta.map((f) => `• ${f.dicho}.`).join('\n')}`,
        porQueImporta: 'Cada postor puede entender una cobertura distinta y ofrecer precios que no se comparan. Y, si el bien falla, la Entidad no tiene con qué exigir la atención: la garantía comercial se suma a la responsabilidad por vicios ocultos, no la reemplaza.',
        solicitud: `Se solicita precisar la garantía comercial, de modo que indique:\n${LO_QUE_DICE_LA_GARANTIA}`,
        correccion: `Completar la garantía comercial en todo el documento:\n${LO_QUE_DICE_LA_GARANTIA}\nSi hay un factor de evaluación por garantía comercial, su plazo se mide sobre este mínimo.`,
        fundamento: [CLARO, CALIDAD, ...condiciones],
        tema: /garant[íi]a/i,
        salvo: /desproporcion|excesiv|restri|contradic|inconsisten|difier|distint|mantenimiento/i,
      };
    }
  }
}

/** Una regla puede salir dos veces: la propiedad del equipo y la del local. */
export const claveDelPunto = (x: PuntoHallado) => (x.requisito?.apartado ? `${x.regla}-${x.requisito.apartado}` : x.regla);

/** El análisis por partes, para las bases (`analisis-en-bloques.ts`). */
export function analisisDelPunto(x: PuntoHallado, ficha: FichaDelPunto, precedentes: FuenteCitada[], delEstandar = ''): string {
  const resuelto = loResuelto(x.regla, precedentes);
  const bloques: BloqueDeAnalisis[] = [
    { subtitulo: x.regla === 'no_clave' ? 'Respuesta en breve' : 'Qué dicen las bases', texto: ficha.problema },
    { subtitulo: 'Por qué importa', texto: ficha.porQueImporta },
    { subtitulo: 'Qué dice la norma', texto: [...ficha.fundamento.map((f) => `• ${f.articulo}, ${f.norma.replace(/, Ley General.*/, '')}.`), ...(delEstandar ? [`• Bases estándar: ${delEstandar}`] : [])].join('\n') },
    ...(resuelto ? [{ subtitulo: quienResolvio(precedentes), texto: resuelto }] : []),
  ];
  return unirBloques(bloques);
}

/**
 * Lo mismo, para el modelo: el código ve la frase; el modelo, cada cargo y
 * las contradicciones entre partes del documento.
 */
export const PARA_EL_MODELO = {
  afines: 'La formación se pide con una lista cerrada de carreras, con su nombre. «Carreras afines», «similares» o «tales como» es un término abierto y se observa; una sola carrera, cuando otras también cumplen la función, también. No propongas nunca una redacción con «afines»: nombra las carreras.',
  noClave: 'El personal no clave no se acredita en la oferta. Para perfeccionar el contrato solo si está previsto de forma expresa y con sustento técnico (se consulta); si no, antes de que empiece a participar.',
  funciones: 'Dice las funciones o actividades de cada cargo, clave y no clave. Si falta la de alguno, se observa y se nombra el cargo. Las que hay guardan relación con la formación y la experiencia pedidas.',
  garantia: 'La garantía comercial dice su período, desde cuándo se cuenta (la conformidad, la recepción o la entrega técnica; nunca la firma del contrato ni la orden de compra), qué cubre y quién asume el costo, y en cuánto tiempo se atiende. Su plazo es el mismo en las especificaciones y en los factores de evaluación.',
  duracion: 'La confidencialidad, la custodia y las demás obligaciones que siguen después del contrato dicen hasta cuándo rigen, con un plazo proporcional a la prestación y el mismo en todo el documento. «Indefinida» o «permanente» se observa, salvo que una ley la sostenga.',
} as const;
