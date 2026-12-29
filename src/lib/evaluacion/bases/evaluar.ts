/**
 * Evaluación de bases.
 *
 * César, en «Estructura de A-LexIA»: «Revisa las bases del procedimiento
 * para detectar omisiones, modificaciones indebidas, exigencias no
 * previstas por la normativa, restricciones injustificadas u otras
 * inconsistencias. Los proveedores pueden utilizar esta evaluación para
 * identificar aspectos susceptibles de consulta u observación antes de
 * su presentación a través del SEACE. Asimismo, los evaluadores pueden
 * utilizarla como filtro previo a la publicación de las bases».
 *
 * Dos pasadas, porque las dos mitades de unas bases se revisan distinto:
 *
 *   1. Sección General: el estándar dice que «no debe ser modificada en
 *      ningún extremo, bajo sanción de nulidad». Se coteja texto a texto,
 *      sin modelo: lo que falte o esté cambiado es una modificación
 *      indebida. Con las cuatro bases integradas de César: cero avisos,
 *      como debe ser.
 *   2. Sección específica: la llena la Entidad. Se revisa cada capítulo
 *      contra el mismo capítulo del estándar, con sus límites y sus
 *      instrucciones (`revision.ts`).
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import estandaresJson from './estandar.generado.json';
import {
  cotejarBases,
  identificarEstandar,
  perdonarLaTranscripcion, prepararBases,
  type BasesEstandar,
  type BasesPreparadas,
  type ResultadoTexto,
} from './cotejo';
import { partirEnCapitulos, type CapituloDeLasBases, type CapituloEstandar } from './capitulos';
import { revisarCapitulo } from './revision';
import type { OpcionesDeCuentas } from './cuentas';
import { nombrarPaginas } from '@/lib/evaluacion/requerimiento/nombrar-paginas';
import { paginaEn, paginasDeLasBases, ubicarEnCapitulo, type PaginasDeLasBases } from './ubicacion';
import { fundamentarConLaBiblioteca, normaEnJerarquia, ordenar, type FuenteCitada, type TextoLeido } from './biblioteca';
import { desarrollarObservaciones } from './desarrollo';
import { precedentesPorNumero } from './precedentes-fijos';
import {
  precedentesDelPunto,
  analisisDelPunto,
  claveDelPunto,
  fichaDelPunto,
  personalYGarantia,
} from './personal-y-garantia';
import { objetaLaUIT } from '../criterios-validos';
import { unirBloques } from './analisis-en-bloques';
import {
  OTROS_DOCUMENTOS,
  PRECEDENTES_DE_LA_CARTA,
  TEMA_CARTA,
  analisisDeLaCarta,
  cartasDelFabricante,
  correccionDeLaCarta,
  esParaLaOferta,
  normaDeLaCarta,
  solicitudDeLaCarta,
  tituloDeLaCarta,
} from './carta-del-fabricante';
import {
  ADEMAS_DE_DESCARGOS,
  ESTANDAR_DE_PENALIDADES,
  NORMA_DE_PENALIDADES,
  PRECEDENTES_DE_PENALIDADES,
  TEMA_DESCARGOS,
  analisisDePenalidades,
  correccionDePenalidades,
  penalidadesSinProcedimiento,
  solicitudDePenalidades,
  tituloDePenalidades,
} from './otras-penalidades';
import {
  ADEMAS_DEL_SISTEMA,
  NORMA_DE_LLAVE_EN_MANO,
  PRECEDENTES_DE_LLAVE_EN_MANO,
  TEMA_LLAVE_EN_MANO,
  TITULO as TITULO_LLAVE_EN_MANO,
  analisisDeLlaveEnMano,
  correccionDeLlaveEnMano,
  sistemaDelEquipoMedico,
  solicitudDeLlaveEnMano,
} from './llave-en-mano';
import { denominacionDeLaCaratula, denominacionPorRotulo } from '../denominacion';
import { esEquipamientoMedico } from '@/lib/generadores/equipamiento-medico';
import {
  ESTANDARES_DE_SERVICIOS,
  NORMA_OBRAS_COMO_SIMILARES,
  analisisObrasComoSimilares,
  obrasComoSimilares,
  precedentesEnLaBiblioteca,
} from './similares-obras';
import {
  analisisDeDisponibilidad,
  correccionDeDisponibilidad,
  disponibilidadDelBien,
  normaDeDisponibilidad,
  precedentesDeDisponibilidad,
  solicitudDeDisponibilidad,
  TEMA_DISPONIBILIDAD,
} from './disponibilidad-del-bien';
import type { BuscarSustento } from '@/lib/evaluacion/mejora/sustento';
import type { BuscarEnBiblioteca } from '@/lib/normativa/citas';
import type { HallazgoBases, ResultadoBases } from './tipos';
import type { ResultadoDelControl } from '@/lib/evaluacion/requerimiento/indice-maestro';
import { capituloDelRequerimiento, contrastarLasBases, objetoDelEstandar, sumarAlaRevision } from './contraste-de-las-bases';
import { aplicarReglasFijas } from './reglas-fijas';
import { tablaDeFactores } from './factores-de-evaluacion';
import { juntarRepetidosDeLasBases } from './repetidos';
import {
  FORMATOS_DEL_PROYECTO,
  PROYECTO_2027,
  esDelProyecto,
  formatoDelProyectoEnLaPortada,
  idParaLasReglas,
  novedadesDelProyecto,
} from './proyecto-2027';

const ESTANDARES = estandaresJson as unknown as BasesEstandar[];
/** La serie vigente y los formatos 20 a 28 del proyecto 2027 (`proyecto-2027.ts`). */
const TODOS = [...ESTANDARES, ...FORMATOS_DEL_PROYECTO];

export function listaDeEstandares(): Array<{ id: string; titulo: string }> {
  return TODOS.map((e) => ({ id: e.id, titulo: esDelProyecto(e.id) ? `${e.titulo} (proyecto 2027)` : e.titulo }));
}

export async function capitulosDe(id: string): Promise<CapituloEstandar[]> {
  const m = (await import(`./capitulos/${id}.json`)) as { default: CapituloEstandar[] };
  return m.default;
}

/** «2.2.1.1 Documentos para la admisión» → «2.2.1.1». */
function numeralDe(apartado: string): string {
  return apartado.match(/^\d{1,2}(?:\.\d{1,2}){0,4}/)?.[0] ?? '';
}

/**
 * Lo que falta o cambió en la Sección General, agrupado: textos seguidos
 * del mismo apartado son un solo hallazgo.
 */
export function hallazgosDeLaSeccionGeneral(
  cotejo: ResultadoTexto[],
  ubicacion?: { b: BasesPreparadas; paginas?: PaginasDeLasBases },
): HallazgoBases[] {
  const fuera = cotejo.filter((r) => r.fijo.s === 'general' && r.estado !== 'esta');
  // Dónde cae cada texto del estándar en las bases. Lo omitido no tiene
  // posición: se ubica donde está el último texto anterior que sí se
  // encontró, que es donde debería estar.
  const caracterDe = (r: ResultadoTexto): number | null => {
    if (!ubicacion) return null;
    for (let i = cotejo.indexOf(r); i >= 0; i--) {
      const x = cotejo[i];
      if (x.posicion !== undefined && x.estado !== 'falta') return ubicacion.b.inicios[x.posicion] ?? null;
    }
    return null;
  };
  const grupos: ResultadoTexto[][] = [];
  for (const r of fuera) {
    const ultimo = grupos[grupos.length - 1];
    const previo = ultimo?.[ultimo.length - 1];
    if (previo && previo.fijo.a === r.fijo.a && r.fijo.p - previo.fijo.p <= 3) ultimo.push(r);
    else grupos.push([r]);
  }
  return grupos.map((g, i) => {
    const modificado = g.find((r) => r.estado === 'modificado');
    const apartado = g[0].fijo.a;
    const estandar = g.map((r) => r.fijo.t).join(' ');
    const caracter = caracterDe(modificado ?? g[0]);
    const u =
      ubicacion && caracter !== null
        ? ubicarEnCapitulo({
            hallazgo: { numeral: numeralDe(apartado), enLasBases: modificado?.enLasBases ?? '', titulo: '', analisis: '' },
            capitulo: ubicacion.b.texto,
            desde: 0,
            paginas: ubicacion.paginas,
            posicion: caracter,
          })
        : null;
    return {
      id: `general-${i + 1}`,
      ...(u?.literal ? { literal: u.literal } : {}),
      ...(u?.pagina ? { pagina: u.pagina } : {}),
      ...(u?.paginaArchivo ? { paginaArchivo: u.paginaArchivo } : {}),
      tipo: modificado ? 'modificacion_indebida' : 'omision',
      severidad: 'critico',
      titulo: modificado
        ? `Texto de la Sección General modificado${apartado ? ` (${apartado.slice(0, 80)})` : ''}`
        : `Texto de la Sección General omitido${apartado ? ` (${apartado.slice(0, 80)})` : ''}`,
      seccion: 'General',
      capitulo: `Sección General${apartado ? ` — ${apartado.slice(0, 80)}` : ''}`,
      numeral: numeralDe(apartado),
      enLasBases: modificado?.enLasBases ?? '',
      enElEstandar: estandar.length > 900 ? `${estandar.slice(0, 900)}…` : estandar,
      // Con el porqué, para quien no conoce la diferencia entre las dos
      // secciones (César, documento 25, 14/12/2026).
      analisis: unirBloques([
        {
          subtitulo: 'Qué dicen las bases',
          texto: modificado
            ? 'Este texto de la Sección General no coincide con el de las bases estándar: se cambió, se añadió o se quitó una parte.'
            : 'Este texto de las bases estándar no figura en la Sección General de las bases.',
        },
        {
          subtitulo: 'Qué dice la norma',
          texto:
            'Las bases tienen dos partes. La Sección Específica la llena la Entidad con los datos de cada contratación. La Sección General contiene las reglas comunes a todos los procedimientos de ese tipo, y las bases estándar disponen que «no debe ser modificada en ningún extremo, bajo sanción de nulidad». Además, las bases estándar son de uso obligatorio (numeral 55.3 del artículo 55 del Reglamento).',
        },
        {
          subtitulo: 'Qué puede pasar si queda así',
          texto:
            'Los postores se rigen por una regla distinta de la que aprobó el órgano competente. Si el cambio afecta el resultado, puede llevar a que se declare la nulidad y se retroceda a la etapa en que se elaboraron las bases.',
        },
      ]),
      norma: 'Numeral 55.3 del artículo 55 del Reglamento aprobado por Decreto Supremo N° 009-2025-EF (uso obligatorio de las bases estándar); bases estándar aprobadas por el OECE — Sección General',
      paraElProveedor: {
        tipo: 'observacion',
        solicitud:
          'Se solicita al comité restituir, en la Sección General de las bases, el texto de las bases estándar en su redacción original. El pedido se sustenta en que esa sección no admite cambios y en que las bases estándar son de uso obligatorio (numeral 55.3 del artículo 55 del Reglamento). Si la Entidad necesita una regla propia, corresponde ponerla en la Sección Específica, dentro de lo que el formato permite.',
      },
      paraLaEntidad: 'Restituir el texto de la Sección General tal como figura en las bases estándar.',
      origen: 'cotejo',
      avisos: [],
    };
  });
}

const ORDEN: Record<string, number> = { critico: 0, alto: 1, medio: 2, bajo: 3 };

export interface PeticionDeEvaluacion {
  texto: string;
  origen: 'docx' | 'pdf';
  /** El texto de cada página (`leer.ts`); `texto` es su unión con «\n». */
  textoPaginas?: string[];
  /** El número impreso de cada página. */
  folios?: Array<number | null>;
  /** Páginas escaneadas transcritas y las que no se pudieron leer. */
  transcritas?: number[];
  ilegibles?: number[];
  /** Para corregir la bases estándar elegida. */
  estandarId?: string;
  /** Cuánto puede tardar. Lo que no llegue se dice en el resumen. */
  limiteMs?: number;
  buscarSustento: BuscarSustento;
  buscarEnBiblioteca?: BuscarEnBiblioteca;
  /**
   * Para consultar la biblioteca (resoluciones, Sala Plena, opiniones,
   * pronunciamientos). Sin él, las observaciones solo citan lo que ya
   * traían.
   */
  cliente?: SupabaseClient;
  alUsar?: (uso: { entrada: number; salida: number }) => void;
}

/** El capítulo que contiene una posición del texto preparado. */
function capituloEn(capitulos: CapituloDeLasBases[], caracter: number): CapituloDeLasBases | null {
  return capitulos.find((c) => caracter >= c.desde && caracter < c.desde + c.bases.length) ?? null;
}

/** ¿Se solapan dos tramos? */
const solapan = (a: [number, number], b: [number, number]) => a[0] < b[1] && b[0] < a[1];

/**
 * El control de obras como servicios similares (`similares-obras.ts`).
 */
export async function controlDeObrasComoSimilares(
  b: BasesPreparadas,
  capitulos: CapituloDeLasBases[],
  paginas: PaginasDeLasBases | undefined,
  cliente: SupabaseClient | undefined,
): Promise<HallazgoBases[]> {
  const encontradas = obrasComoSimilares(b.texto);
  if (encontradas.length === 0) return [];
  const precedentes = cliente ? await precedentesEnLaBiblioteca(cliente).catch(() => [] as FuenteCitada[]) : [];
  // El numeral 6 de la Directiva N.° 0005-2025-EF/54.01 lo citan la 8067 y
  // la 7146: si ninguna está en la biblioteca, no se cita.
  const conDirectiva = precedentes.some((p) => /8067-2026|7146-2026/.test(p.numero));
  const norma = conDirectiva
    ? NORMA_OBRAS_COMO_SIMILARES
    : NORMA_OBRAS_COMO_SIMILARES.replace(/; numeral 6 de la Directiva[^;]*$/, '');
  return encontradas.map((o, i): HallazgoBases => {
    const cap = capituloEn(capitulos, o.inicio);
    const u = ubicarEnCapitulo({
      hallazgo: { numeral: '', enLasBases: o.frase, titulo: '', analisis: '' },
      capitulo: cap?.bases ?? b.texto,
      desde: cap?.desde ?? 0,
      paginas,
      posicion: o.inicio - (cap?.desde ?? 0),
    });
    return {
      id: `control-obras-${i + 1}`,
      tipo: 'modificacion_indebida',
      severidad: 'critico',
      titulo: 'Se admiten obras como servicios similares en una contratación de servicios',
      seccion: 'Específica',
      capitulo: cap ? `${cap.rotulo} — ${cap.titulo}` : 'Sección Específica',
      numeral: u.numeral,
      ...(u.literal ? { literal: u.literal } : {}),
      ...(u.pagina ? { pagina: u.pagina } : {}),
      ...(u.paginaArchivo ? { paginaArchivo: u.paginaArchivo } : {}),
      enLasBases: o.frase,
      enElEstandar:
        'El postor debe acreditar un monto facturado acumulado […] por la contratación de servicios iguales o similares al objeto de la convocatoria […]. Se consideran servicios similares a los siguientes [CONSIGNAR LOS SERVICIOS SIMILARES AL OBJETO CONVOCADO].',
      analisis: analisisObrasComoSimilares(o, precedentes),
      norma,
      fuentes: ordenar(precedentes),
      paraElProveedor: {
        tipo: 'observacion',
        solicitud:
          'Se solicita retirar de la definición de servicios similares la ejecución de obras y limitarla a servicios iguales o similares al objeto de la convocatoria, acreditables con contratos u órdenes de servicio y su conformidad o constancia de prestación, o con comprobantes de pago, conforme a las bases estándar.',
      },
      paraLaEntidad:
        'Retirar las obras de la definición de servicios similares y definirlos como servicios de la misma naturaleza que el objeto convocado, con los medios de acreditación de las bases estándar de servicios. Mantenerlas expone el procedimiento a la nulidad.',
      origen: 'control',
      avisos: [],
    };
  });
}

/**
 * Lo que la revisión del modelo dijo sobre un tramo que ya cubre un
 * control propio, y del mismo tema, se descarta: el control trae la norma
 * y los precedentes, y no mezcla lo que sí puede pedirse.
 */
export function sinLoQueCubrenLosControles(
  hallazgos: HallazgoBases[],
  controles: ControlPropio[],
  texto: string,
): HallazgoBases[] {
  return hallazgos.filter((h) => {
    const dicho = `${h.titulo} ${h.analisis}`;
    // Una omisión no tiene texto que ubicar: se reconoce por lo que falta.
    if (!h.enLasBases) return !controles.some((c) => c.omision?.test(h.titulo) && !c.salvo?.test(dicho));
    const o = texto.indexOf(h.enLasBases.slice(0, 80));
    if (o < 0) return true;
    return !controles.some(
      (c) => c.tema.test(`${h.enLasBases} ${dicho}`) && !c.salvo?.test(dicho) && solapan(c.tramo, [o, o + h.enLasBases.length]),
    );
  });
}

/**
 * La prueba de aceptabilidad del Vaso de Leche antes de las ofertas no es
 * una exigencia de la Entidad: la ordena el Anexo N° 18 de las bases
 * estándar, con la certificadora contratada por el participante y entre la
 * integración y un día antes de las ofertas. La revisión del Capítulo III
 * no ve ese anexo y la observaba como crítica (14/12/2026). Una
 * contradicción dentro de la propia prueba sí se conserva.
 */
export function sinLoQueMandaElEstandar(hallazgos: HallazgoBases[], estandarId: string): HallazgoBases[] {
  if (!['be-3', 'be-4'].includes(estandarId)) return hallazgos;
  return hallazgos.filter(
    (h) =>
      !(
        h.origen === 'revision' &&
        h.tipo !== 'inconsistencia' &&
        /prueba\s+de\s+aceptabilidad/i.test(h.titulo) &&
        /desproporcionad|excesiv|previ[ao]|costo|onerosa|restrict|indebid|anticipad/i.test(h.titulo)
      ),
  );
}

/** Los capítulos del estándar que no aparecen en las bases, con su título. */
export function capitulosSinEncontrar(estandar: CapituloEstandar[], enLasBases: CapituloDeLasBases[]): string[] {
  const hay = new Set(enLasBases.map((c) => c.rotulo));
  const faltan = new Map<string, string>();
  for (const c of estandar) {
    const rotulo = c.rotulo.trim().toUpperCase();
    if (/^CAP[IÍ]TULO\s+[IVX]+$/.test(rotulo) && !hay.has(rotulo.replace('CAPITULO', 'CAPÍTULO')) && !faltan.has(rotulo)) faltan.set(rotulo, `el ${c.rotulo.trim()} (${c.titulo.trim()})`);
  }
  return [...faltan.values()];
}

/** Un tramo de las bases que ya cubre un control propio, y de qué trata. */
export interface ControlPropio {
  tramo: [number, number];
  tema: RegExp;
  /** Si lo dicho trata además de otro defecto, se conserva. */
  salvo?: RegExp;
  /** El título de una omisión sobre lo mismo, que no trae cita. */
  omision?: RegExp;
}

/**
 * La carta de autorización del fabricante (`carta-del-fabricante.ts`,
 * documento 25 de César).
 */
export async function controlDeLaCartaDelFabricante(
  b: BasesPreparadas,
  capitulos: CapituloDeLasBases[],
  paginas: PaginasDeLasBases | undefined,
  cliente: SupabaseClient | undefined,
): Promise<Array<{ hallazgo: HallazgoBases; control: ControlPropio }>> {
  const halladas = cartasDelFabricante(b.texto);
  if (halladas.length === 0) return [];
  const precedentes = cliente ? await precedentesPorNumero(cliente, PRECEDENTES_DE_LA_CARTA).catch(() => [] as FuenteCitada[]) : [];
  const estandar = capitulos.map((c) => c.estandar).join('\n');
  const conOtros = estandar.replace(/\s+/g, ' ').includes(OTROS_DOCUMENTOS);
  return halladas.map((c, i) => {
    const enLaOferta = esParaLaOferta(c.momento);
    return {
      hallazgo: {
        ...lugarDelControl(b, capitulos, paginas, c.inicio, c.frase),
        id: `control-carta-del-fabricante-${i + 1}`,
        tipo: enLaOferta ? 'restriccion_injustificada' : 'por_sustentar',
        severidad: enLaOferta ? 'alto' : 'medio',
        titulo: tituloDeLaCarta(c),
        seccion: 'Específica',
        enLasBases: c.frase,
        ...(conOtros
          ? { enElEstandar: `Requisitos para perfeccionar el contrato: «[REQUERIR LA PRESENTACIÓN DE ${OTROS_DOCUMENTOS}]».` }
          : {}),
        analisis: analisisDeLaCarta(c, precedentes, conOtros),
        norma: normaDeLaCarta(conOtros),
        fuentes: ordenar(precedentes),
        paraElProveedor: { tipo: enLaOferta ? 'observacion' : 'consulta', solicitud: solicitudDeLaCarta(c) },
        paraLaEntidad: correccionDeLaCarta(c),
        origen: 'control',
        avisos: [],
      },
      control: { tramo: [c.inicio, c.fin], tema: TEMA_CARTA },
    };
  });
}

/**
 * El procedimiento de las otras penalidades (`otras-penalidades.ts`,
 * documento 25 de César). Solo si el formato lo pide y si se pudieron leer
 * todas las páginas del capítulo: si no, puede estar en las que faltan.
 */
export async function controlDeOtrasPenalidades(
  b: BasesPreparadas,
  capitulos: CapituloDeLasBases[],
  paginas: PaginasDeLasBases | undefined,
  cliente: SupabaseClient | undefined,
  ilegibles?: number[],
): Promise<{ hallazgos: HallazgoBases[]; controles: ControlPropio[] }> {
  const nada = { hallazgos: [], controles: [] };
  if (!capitulos.some((c) => /descargos?/i.test(c.estandar))) return nada;
  const [p] = penalidadesSinProcedimiento(b.texto);
  if (!p) return nada;
  const cap = capituloEn(capitulos, p.inicio);
  if (cap && sinLeerEnElCapitulo(cap, ilegibles, paginas)) return nada;
  const precedentes = cliente ? await precedentesPorNumero(cliente, PRECEDENTES_DE_PENALIDADES).catch(() => [] as FuenteCitada[]) : [];
  return {
    hallazgos: [
      {
        ...lugarDelControl(b, capitulos, paginas, p.inicio, p.frase),
        id: 'control-otras-penalidades-1',
        control: '3.7.2',
        tipo: 'omision',
        severidad: 'alto',
        titulo: tituloDePenalidades(p.falta),
        seccion: 'Específica',
        enLasBases: p.frase,
        enElEstandar: ESTANDAR_DE_PENALIDADES,
        analisis: analisisDePenalidades(p, precedentes, p.repetido.length > 0),
        norma: NORMA_DE_PENALIDADES,
        fuentes: ordenar(precedentes),
        paraElProveedor: { tipo: 'observacion', solicitud: solicitudDePenalidades(p.falta) },
        paraLaEntidad: correccionDePenalidades(),
        origen: 'control',
        avisos: [],
      },
    ],
    controles: [[p.inicio, p.fin] as [number, number], ...p.repetido].map((tramo) => ({
      tramo,
      tema: TEMA_DESCARGOS,
      salvo: ADEMAS_DE_DESCARGOS,
      omision: TEMA_DESCARGOS,
    })),
  };
}

/**
 * El rango de la oferta limitada de estas bases (César, documento 32, fase
 * 4: «no generalices los porcentajes»). Lo dice el propio capítulo de
 * evaluación: el 95 %–110 % solo si las bases lo recogen, y el 90 % de la
 * consultoría de obra si el formato es ese. El cuadro con los límites se
 * exige donde el formato lo manda («se debe incluir») y las bases ya
 * eligieron la oferta limitada, y también en consultoría de obra, aunque su
 * formato diga que la Entidad «puede» incluirlo: el OECE lo mandó poner en
 * cuatro pronunciamientos (César, 29/12/2026; ver `cuentas.ts`).
 */
export function limitesQueCorresponden(capitulos: Array<Pick<CapituloDeLasBases, 'titulo' | 'bases' | 'estandar'>>): OpcionesDeCuentas {
  const deEvaluacion = capitulos.filter((c) => /EVALUACI/i.test(c.titulo));
  const enLasBases = deEvaluacion.map((c) => c.bases).join(' ').replace(/\s+/g, ' ');
  const enElFormato = deEvaluacion.map((c) => c.estandar).join(' ').replace(/\s+/g, ' ');
  const DE_95_A_110 = /95\s?%\s+y\s+(?:el\s+)?110\s?%/i;
  if (DE_95_A_110.test(enElFormato) && DE_95_A_110.test(enLasBases)) {
    const otroMetodo = /fija\s+al\s+100|no\s+se\s+asigna\s+puntaje|componente\s+de\s+dise[ñn]o/i.test(enLasBases);
    return { rango: { inferior: '0.95', superior: '1.10' }, exigeLimites: !otroMetodo };
  }
  // En consultoría de obra el 90 % solo lo dice el cuadro de Generalidades.
  const todoElFormato = capitulos.map((c) => c.estandar).join(' ').replace(/\s+/g, ' ');
  if (!DE_95_A_110.test(enElFormato) && /l[íi]mite\s+correspondiente\s+al\s*90\s?%\s+de\s+la\s+cuant[íi]a/i.test(todoElFormato)) return { rango: { inferior: '0.90' }, exigeLimites: true };
  return {};
}

/**
 * «Carreras afines», personal no clave para el contrato, funciones del
 * personal y garantía comercial (`personal-y-garantia.ts`, documento 32 de
 * César). Lo que falta solo se dice si se leyeron todas las páginas.
 */
export async function controlDePersonalYGarantia(
  b: BasesPreparadas,
  capitulos: CapituloDeLasBases[],
  paginas: PaginasDeLasBases | undefined,
  cliente: SupabaseClient | undefined,
  ilegibles?: number[],
): Promise<{ hallazgos: HallazgoBases[]; controles: ControlPropio[] }> {
  const delFormato = capitulos.map((c) => c.estandar).join('\n');
  // Si no se halló el Capítulo III, no se sabe qué requisitos prevé.
  const conRequisitos = /REQUISITOS\s+DE\s+CALIFICACI[ÓO]N/i.test(delFormato);
  const puntos = personalYGarantia(b.texto, {
    completo: !ilegibles?.length,
    ...limitesQueCorresponden(capitulos),
    noPrevistos: conRequisitos
      ? [
          ...(/EQUIPAMIENTO\s+ESTRAT[ÉE]GICO/i.test(delFormato) ? [] : ['equipamiento' as const]),
          ...(/INFRAESTRUCTURA\s+ESTRAT[ÉE]GICA/i.test(delFormato) ? [] : ['infraestructura' as const]),
        ]
      : [],
  });
  if (puntos.length === 0) return { hallazgos: [], controles: [] };
  const todos = cliente
    ? await precedentesPorNumero(cliente, puntos.flatMap((x) => precedentesDelPunto(x))).catch(() => [] as FuenteCitada[])
    : [];
  const estandar = delFormato.replace(/\s+/g, ' ');
  // Las consultorías y la supervisión piden una columna con las actividades.
  const deLasActividades = estandar.match(/descripci[óo]n de actividades m[íi]nimas/i)?.[0];
  return {
    hallazgos: puntos.map((x) => {
      const ficha = fichaDelPunto(x, 'Las bases');
      const precedentes = precedentesDelPunto(x).flatMap((p) => todos.filter((f) => f.numero === p.numero && f.criterio === p.criterio));
      const delEstandar =
        x.regla === 'funciones' && deLasActividades ? 'el cuadro del personal del requerimiento incluye la columna «Descripción de actividades mínimas (de corresponder)»' : '';
      return {
        ...lugarDelControl(b, capitulos, paginas, x.inicio, x.frase),
        id: `control-personal-y-garantia-${claveDelPunto(x)}`,
        control: ficha.control,
        tipo: ficha.clase,
        severidad: ficha.severidad,
        titulo: ficha.titulo,
        seccion: 'Específica' as const,
        enLasBases: x.frase,
        ...(delEstandar ? { enElEstandar: `Requerimiento: ${delEstandar}.` } : {}),
        analisis: analisisDelPunto(x, ficha, precedentes, delEstandar),
        norma: ficha.fundamento.map((f) => `${f.articulo}, ${f.norma}`).join('; '),
        fuentes: ordenar(precedentes),
        paraElProveedor: { tipo: ficha.tipo, solicitud: ficha.solicitud },
        paraLaEntidad: ficha.correccion,
        origen: 'control' as const,
        avisos: [],
      };
    }),
    controles: puntos.flatMap((x) => {
      const ficha = fichaDelPunto(x, 'Las bases');
      return [x, ...x.repetido].map((r) => ({
        tramo: [r.inicio, r.fin] as [number, number],
        tema: ficha.tema,
        salvo: ficha.salvo,
        ...(x.regla === 'funciones' ? { omision: /funciones|actividades/i } : {}),
      }));
    }),
  };
}

/**
 * El equipamiento médico que no se compra «llave en mano con mantenimiento»
 * (`llave-en-mano.ts`; Reglamento, artículo 129, literal b).
 */
export async function controlDeLlaveEnMano(
  b: BasesPreparadas,
  capitulos: CapituloDeLasBases[],
  paginas: PaginasDeLasBases | undefined,
  cliente: SupabaseClient | undefined,
  denominacion: string | null,
  ilegibles?: number[],
): Promise<{ hallazgos: HallazgoBases[]; controles: ControlPropio[] }> {
  const nada = { hallazgos: [], controles: [] };
  if (!denominacion || !esEquipamientoMedico(denominacion)) return nada;
  // Sin el Capítulo III no se sabe si falta: ese aviso ya lo da la evaluación.
  const capReq = capituloDelRequerimiento(capitulos);
  const s = sistemaDelEquipoMedico(b.texto, !!capReq && capReq.bases.length > 400 && !ilegibles?.length);
  if (!s) return nada;
  const precedentes = cliente ? await precedentesPorNumero(cliente, PRECEDENTES_DE_LLAVE_EN_MANO).catch(() => [] as FuenteCitada[]) : [];
  const lugar = s.inicio >= 0 ? lugarDelControl(b, capitulos, paginas, s.inicio, s.frase) : { capitulo: capReq ? `${capReq.rotulo} — ${capReq.titulo}` : 'Sección Específica', numeral: '' };
  return {
    hallazgos: [
      {
        ...lugar,
        id: 'control-llave-en-mano-1',
        control: '3.2.1',
        tipo: s.caso === 'contradictorio' ? 'inconsistencia' : 'omision',
        severidad: 'alto',
        titulo: TITULO_LLAVE_EN_MANO[s.caso],
        seccion: 'Específica',
        enLasBases: s.frase,
        analisis: analisisDeLlaveEnMano(s, precedentes),
        norma: NORMA_DE_LLAVE_EN_MANO,
        fuentes: ordenar(precedentes),
        paraElProveedor: { tipo: 'observacion', solicitud: solicitudDeLlaveEnMano() },
        paraLaEntidad: correccionDeLlaveEnMano(),
        origen: 'control',
        avisos: [],
      },
    ],
    controles: (s.inicio >= 0 ? [[s.inicio, s.fin] as [number, number], ...s.repetido] : [[-1, -1] as [number, number]]).map((tramo) => ({
      tramo,
      tema: TEMA_LLAVE_EN_MANO,
      salvo: ADEMAS_DEL_SISTEMA,
      omision: TEMA_LLAVE_EN_MANO,
    })),
  };
}

/** Capítulo, numeral, literal y página de lo que halló un control propio. */
function lugarDelControl(
  b: BasesPreparadas,
  capitulos: CapituloDeLasBases[],
  paginas: PaginasDeLasBases | undefined,
  inicio: number,
  frase: string,
): Pick<HallazgoBases, 'capitulo' | 'numeral' | 'literal' | 'pagina' | 'paginaArchivo'> {
  const cap = capituloEn(capitulos, inicio);
  const u = ubicarEnCapitulo({
    hallazgo: { numeral: '', enLasBases: frase, titulo: '', analisis: '' },
    capitulo: cap?.bases ?? b.texto,
    desde: cap?.desde ?? 0,
    paginas,
    posicion: inicio - (cap?.desde ?? 0),
  });
  return {
    capitulo: cap ? `${cap.rotulo} — ${cap.titulo}` : 'Sección Específica',
    numeral: u.numeral,
    ...(u.literal ? { literal: u.literal } : {}),
    ...(u.pagina ? { pagina: u.pagina } : {}),
    ...(u.paginaArchivo ? { paginaArchivo: u.paginaArchivo } : {}),
  };
}

/** Bases estándar de bienes: ahí el objeto del contrato es siempre un bien. */
const ESTANDARES_DE_BIENES = new Set(['be-1', 'be-2', 'be-3', 'be-4']);
/** Las que sirven para bienes o para servicios (SIE, comparación de precios, no competitivo). */
const ESTANDARES_MIXTOS = new Set(['be-17', 'be-18', 'be-19']);

/** ¿El objeto de estas bases es un bien? */
export function contrataUnBien(estandarId: string, texto: string): boolean {
  if (ESTANDARES_DE_BIENES.has(estandarId)) return true;
  if (!ESTANDARES_MIXTOS.has(estandarId)) return false;
  const inicio = texto.slice(0, 20_000);
  return /\b(?:adquisici[oó]n|suministro)\s+de\b|contrataci[oó]n\s+de\s+bienes|\bbienes\s+comunes\b/i.test(inicio) &&
    !/contrataci[oó]n\s+del?\s+servicio|servicio\s+de\s+(?!transporte\s+de\s+bienes)/i.test(inicio.slice(0, 4000));
}

/** Lo que dice el estándar de la capacidad legal o de la admisión, sacado de sus capítulos. */
function estandarDeDisponibilidad(capitulos: CapituloDeLasBases[], donde: 'calificacion' | 'admision'): string {
  const todo = capitulos.map((c) => c.estandar).join('\n');
  if (donde === 'admision') {
    const m = todo.match(/En este literal no debe exigirse ningún documento vinculado a los requisitos de calificación[^⟧]*/);
    return m ? `Documentos para la admisión de la oferta — instrucción para la Entidad: «${m[0].trim()}»` : 'Documentos para la admisión de la oferta: solo los previstos en las bases estándar.';
  }
  const requisito = todo.match(/CAPACIDAD LEGAL\s+Requisitos:\s*(\[[^\]]+\])/);
  const instruccion = todo.match(/El requisito de capacidad legal únicamente es obligatorio[^⟧]*/);
  return (
    `CAPACIDAD LEGAL — Requisitos: ${requisito?.[1] ?? '[INCLUIR DE SER EL CASO, REQUISITOS RELACIONADOS A LA HABILITACIÓN PARA LLEVAR A CABO LA ACTIVIDAD ECONÓMICA MATERIA DE LA CONTRATACIÓN, CONFORME A LA NORMATIVA QUE REGULE EL OBJETO CONTRACTUAL]'}` +
    (instruccion ? ` Instrucción para la Entidad: «${instruccion[0].trim()}»` : '')
  );
}

/**
 * El control de la disponibilidad o stock del bien exigido para calificar
 * o admitir la oferta (`disponibilidad-del-bien.ts`, documento 15 de
 * César).
 */
export async function controlDeDisponibilidadDelBien(
  b: BasesPreparadas,
  capitulos: CapituloDeLasBases[],
  paginas: PaginasDeLasBases | undefined,
  cliente: SupabaseClient | undefined,
  procedimiento: string,
): Promise<Array<HallazgoBases & { tramo: [number, number] }>> {
  const encontradas = disponibilidadDelBien(b.texto);
  if (encontradas.length === 0) return [];
  const precedentes = cliente ? await precedentesDeDisponibilidad(cliente).catch(() => [] as FuenteCitada[]) : [];
  const sinEquipamiento = !capitulos.some((c) => /EQUIPAMIENTO ESTRAT[ÉE]GICO/.test(c.estandar));
  return encontradas.map((d, i) => {
    const cap = capituloEn(capitulos, d.inicio);
    const u = ubicarEnCapitulo({
      hallazgo: { numeral: d.numeral, literal: d.literal, enLasBases: d.frase, titulo: '', analisis: '' },
      capitulo: cap?.bases ?? b.texto,
      desde: cap?.desde ?? 0,
      paginas,
      posicion: d.inicio - (cap?.desde ?? 0),
    });
    const literal = d.literal || u.literal;
    return {
      id: `control-disponibilidad-${i + 1}`,
      tipo: 'exigencia_no_prevista',
      severidad: 'critico',
      titulo:
        d.donde === 'calificacion'
          ? `Se exige acreditar la disponibilidad del bien objeto de la contratación como requisito de calificación («${d.requisito}»)`
          : 'Se exige acreditar la disponibilidad o el stock del bien para la admisión de la oferta',
      seccion: 'Específica',
      capitulo: cap ? `${cap.rotulo} — ${cap.titulo}` : 'Sección Específica',
      numeral: d.numeral || u.numeral,
      ...(literal ? { literal } : {}),
      ...(u.pagina ? { pagina: u.pagina } : {}),
      ...(u.paginaArchivo ? { paginaArchivo: u.paginaArchivo } : {}),
      enLasBases: d.frase,
      enElEstandar: estandarDeDisponibilidad(capitulos, d.donde),
      analisis: analisisDeDisponibilidad({ ...d, literal }, precedentes, { sinEquipamiento }),
      norma: normaDeDisponibilidad(d, procedimiento),
      fuentes: ordenar(precedentes),
      paraElProveedor: { tipo: 'observacion', solicitud: solicitudDeDisponibilidad(d) },
      paraLaEntidad: correccionDeDisponibilidad(d),
      origen: 'control',
      avisos: [],
      tramo: [d.inicio, d.hasta],
    };
  });
}

/**
 * Lo que se reserva al final: para desarrollar cada observación y, antes,
 * para buscarle precedentes.
 */
const PARA_EL_DESARROLLO = 90_000;
const PARA_LA_BIBLIOTECA = 80_000 + PARA_EL_DESARROLLO;

/** Las páginas de la lista que caen en un capítulo. */
export function paginasDelCapitulo(
  c: Pick<CapituloDeLasBases, 'desde' | 'bases'>,
  lista: number[] | undefined,
  paginas: PaginasDeLasBases | undefined,
): number[] | undefined {
  if (!lista?.length) return undefined;
  const hasta = c.desde + c.bases.length;
  const suyas = paginas
    ? lista.filter((n) => (paginas.inicios[n - 1] ?? Infinity) <= hasta && (paginas.inicios[n] ?? Infinity) >= c.desde)
    : lista;
  return suyas.length ? suyas : undefined;
}

/** Las páginas sin leer que caen en un capítulo: «las páginas 44 a 51». */
export function sinLeerEnElCapitulo(
  c: Pick<CapituloDeLasBases, 'desde' | 'bases'>,
  ilegibles: number[] | undefined,
  paginas: PaginasDeLasBases | undefined,
): string | undefined {
  if (!ilegibles?.length) return undefined;
  const hasta = c.desde + c.bases.length;
  const suyas = paginas
    ? ilegibles.filter((n) => (paginas.inicios[n - 1] ?? Infinity) <= hasta && (paginas.inicios[n] ?? Infinity) >= c.desde)
    : ilegibles;
  return suyas.length ? nombrarPaginas(suyas) : undefined;
}

export async function evaluarBases(p: PeticionDeEvaluacion): Promise<ResultadoBases> {
  const fin = p.limiteMs === undefined ? undefined : Date.now() + p.limiteMs;
  const quedan = (reserva = 0) => (fin === undefined ? undefined : Math.max(1_000, fin - reserva - Date.now()));
  const b = prepararBases(p.texto);
  const ranking = identificarEstandar(b, ESTANDARES);
  // Los formatos 20 a 28 solo existen en el proyecto 2027: se eligen si la
  // portada los nombra o si el usuario lo corrige. Se miden aparte para
  // no cambiar cómo se identifican las bases de la serie vigente.
  const idDelProyecto = p.estandarId && esDelProyecto(p.estandarId) ? p.estandarId : !p.estandarId ? formatoDelProyectoEnLaPortada(b.texto) : null;
  const delProyecto = idDelProyecto ? identificarEstandar(b, FORMATOS_DEL_PROYECTO).find((r) => r.estandar.id === idDelProyecto) : undefined;
  const elegida = delProyecto || (p.estandarId && ranking.find((r) => r.estandar.id === p.estandarId)) || ranking[0];
  const estandar = elegida.estandar;
  // Las reglas que dependen del formato (objeto, topes del cuadro, doc 19):
  // las del formato vigente equivalente si es del proyecto.
  const reglas = idParaLasReglas(estandar.id);
  // Las páginas solo valen si el texto es exactamente su unión: así lo
  // arma `leer.ts`, y así una posición del texto dice su página.
  const paginas =
    p.textoPaginas && p.textoPaginas.join('\n') === p.texto
      ? paginasDeLasBases(p.textoPaginas, p.folios)
      : undefined;

  const transcritas = new Set(p.transcritas ?? []);
  const cotejo = perdonarLaTranscripcion(b, cotejarBases(b, estandar), (caracter) => !!paginas && transcritas.has(paginaEn(paginas, caracter).archivo));
  const general = cotejo.filter((r) => r.fijo.s === 'general');
  const deLaGeneral = hallazgosDeLaSeccionGeneral(cotejo, { b, paginas });

  const delEstandar = await capitulosDe(estandar.id);
  const capitulos = partirEnCapitulos(b, cotejo, delEstandar);
  // Un capítulo que no se encuentra no se revisa, y hay que decirlo.
  const sinEncontrar = capitulosSinEncontrar(delEstandar, capitulos);
  // El Capítulo I son los datos del procedimiento: se revisa, pero no
  // hace falta un modelo para cada uno si viene vacío.
  const aRevisar = capitulos.filter((c) => c.bases.length > 400);
  // Las reglas fijas del documento 19 de César (07/12/2026): topes y
  // mínimos del cuadro resumen, evaluador, notas y corchetes sin eliminar.
  // Van antes de la revisión: su lectura del cuadro le dice al Capítulo IV
  // qué factores eligieron las bases (`doc19.ts`).
  const fijas = aplicarReglasFijas({ texto: b.texto, capitulos, estandarId: reglas, paginas, completo: !p.ilegibles?.length });
  // En paralelo con la revisión: el Capítulo III (el requerimiento) contra
  // la biblioteca, tema por tema (Fase 1, reunión con César del 27/11/2026).
  const capReq = capituloDelRequerimiento(capitulos);
  const contraste =
    p.cliente && capReq && capReq.bases.length > 400
      ? contrastarLasBases({
          cliente: p.cliente,
          capitulo: capReq,
          objeto: objetoDelEstandar(reglas, contrataUnBien(reglas, b.texto)),
          paginas,
          alUsar: p.alUsar,
          resto: capitulos
            .filter((c) => c !== capReq)
            .map((c) => c.bases)
            .join('\n'),
          ilegibles: paginasDelCapitulo(capReq, p.ilegibles, paginas),
          transcritas: paginasDelCapitulo(capReq, p.transcritas, paginas),
          limiteMs: quedan(PARA_LA_BIBLIOTECA),
        }).catch((e) => {
          console.error('[bases] el índice maestro del Capítulo III falló:', (e as Error).message);
          return { hallazgos: [] as HallazgoBases[], temas: 0, controles: [] as ResultadoDelControl[] };
        })
      : Promise.resolve({ hallazgos: [] as HallazgoBases[], temas: 0, controles: [] as ResultadoDelControl[] });
  const revisiones = await Promise.allSettled(
    aRevisar.map((c) =>
      revisarCapitulo({
        capitulo: c,
        procedimiento: estandar.titulo,
        desdePdf: p.origen === 'pdf',
        buscarSustento: p.buscarSustento,
        buscarEnBiblioteca: p.buscarEnBiblioteca,
        alUsar: p.alUsar,
        paginas,
        sinLeer: sinLeerEnElCapitulo(c, p.ilegibles, paginas),
        limiteMs: quedan(PARA_LA_BIBLIOTECA),
        estandarId: reglas,
        factores: fijas.cuadro?.factores,
      }),
    ),
  );
  const porCapitulo = revisiones.map((r) => (r.status === 'fulfilled' ? r.value : []));
  const sinRevisar = aRevisar.filter((_, i) => revisiones[i].status === 'rejected').map((c) => c.rotulo);
  // Si no se pudo revisar ningún capítulo, no hay evaluación que dar.
  if (aRevisar.length > 0 && sinRevisar.length === aRevisar.length) {
    throw new Error('No se pudo revisar la sección específica con el modelo. Vuelve a intentarlo en unos minutos.');
  }

  // Obras como servicios similares: un control propio, no el criterio del
  // modelo. Lo que la revisión haya dicho sobre esa misma frase se
  // reemplaza por el control, que trae los precedentes.
  const deObras = ESTANDARES_DE_SERVICIOS.has(reglas)
    ? await controlDeObrasComoSimilares(b, capitulos, paginas, p.cliente)
    : [];
  // La disponibilidad o el stock del bien exigido para calificar o admitir
  // (documento 15 de César): mismo trato. La revisión del modelo lo veía a
  // veces, mezclado con la habilitación, que sí puede pedirse.
  const deDisponibilidad = contrataUnBien(reglas, b.texto)
    ? await controlDeDisponibilidadDelBien(b, capitulos, paginas, p.cliente, estandar.titulo)
    : [];
  const deLaCarta = await controlDeLaCartaDelFabricante(b, capitulos, paginas, p.cliente);
  const dePenalidades = await controlDeOtrasPenalidades(b, capitulos, paginas, p.cliente, p.ilegibles);
  const deLlaveEnMano = contrataUnBien(reglas, b.texto)
    ? await controlDeLlaveEnMano(b, capitulos, paginas, p.cliente, denominacionPorRotulo(p.texto) ?? denominacionDeLaCaratula(p.texto), p.ilegibles)
    : { hallazgos: [], controles: [] };
  const dePersonal = await controlDePersonalYGarantia(b, capitulos, paginas, p.cliente, p.ilegibles);
  const controles: ControlPropio[] = [
    ...fijas.tramos,
    ...dePersonal.controles,
    ...deLaCarta.map((x) => x.control),
    ...dePenalidades.controles,
    ...deLlaveEnMano.controles,
    ...deObras
      .map((h) => {
        const o = b.texto.indexOf(h.enLasBases.slice(0, 80));
        return { tramo: [o, o + h.enLasBases.length] as [number, number], tema: /\bobras?\b/i };
      })
      .filter((c) => c.tramo[0] >= 0),
    ...deDisponibilidad.map((h) => ({ tramo: h.tramo, tema: TEMA_DISPONIBILIDAD })),
  ];
  const delContraste = await contraste;
  const sumados = sinLoQueMandaElEstandar(
    // Las penalidades en UIT son válidas (César, 14/12/2026: `criterios-validos.ts`).
    sinLoQueCubrenLosControles(sumarAlaRevision(porCapitulo.flat(), delContraste.hallazgos), controles, b.texto).filter(
      (h) => !objetaLaUIT({ titulo: h.titulo, cita: h.enLasBases, detalle: h.analisis }),
    ),
    reglas,
  );
  // Lo que la revisión y los 60 controles dicen con otras palabras se junta
  // antes de buscarle biblioteca dos veces (`repetidos.ts`).
  const deLaRevision = await juntarRepetidosDeLasBases(sumados, {
    alUsar: p.alUsar,
    limiteMs: Math.min(15_000, Math.max(3_000, (quedan() ?? 45_000) / 3)),
  }).catch((e) => {
    console.error('[bases] no se juntaron los repetidos:', (e as Error).message);
    return sumados;
  });
  // Los pronunciamientos que cotejamos para cada regla (documento 32).
  const citados = [...fijas.precedentes.values()].flat();
  const hallados = p.cliente && citados.length ? await precedentesPorNumero(p.cliente, citados).catch(() => [] as FuenteCitada[]) : [];
  const deControl: HallazgoBases[] = [
    ...fijas.hallazgos.map((h) => {
      const fuentes = (fijas.precedentes.get(h.id) ?? []).flatMap((x) => hallados.filter((f) => f.numero === x.numero && f.criterio === x.criterio));
      return fuentes.length ? { ...h, fuentes } : h;
    }),
    ...deObras,
    ...deDisponibilidad.map(({ tramo: _tramo, ...h }) => h),
    ...deLaCarta.map((x) => x.hallazgo),
    ...dePenalidades.hallazgos,
    ...deLlaveEnMano.hallazgos,
    ...dePersonal.hallazgos,
  ];

  const porGravedad = (x: HallazgoBases, y: HallazgoBases) => (ORDEN[x.severidad] ?? 9) - (ORDEN[y.severidad] ?? 9);
  const sinDesarrollar = [...deLaGeneral, ...deControl, ...deLaRevision].sort(porGravedad);

  // Primero la biblioteca y después el desarrollo, que explica cada norma
  // con su texto delante (`desarrollo.ts`, documento 25 de César).
  const textos = new Map<string, TextoLeido[]>();
  if (p.cliente) await conLaBiblioteca(p.cliente, sinDesarrollar, estandar.titulo, p.alUsar, quedan(PARA_EL_DESARROLLO), textos);
  for (const h of sinDesarrollar) h.norma = sinDocumentosInternos(h.norma);
  const hallazgos = (
    await desarrollarObservaciones(sinDesarrollar, {
      procedimiento: estandar.titulo,
      bases: b.texto,
      estandar: capitulos.map((c) => c.estandar).join('\n'),
      textos,
      alUsar: p.alUsar,
      limiteMs: quedan(),
    })
  ).sort(porGravedad);
  const criticos = hallazgos.filter((h) => h.severidad === 'critico').length;
  // La tabla de los factores (documento 32, fase 6): «Conforme» solo si el
  // capítulo se leyó entero y su revisión con el modelo terminó.
  const capEvaluacion = capitulos.find((c) => /EVALUACI/i.test(c.titulo));
  const factoresDeEvaluacion = capEvaluacion
    ? tablaDeFactores({
        cuadro: fijas.cuadro,
        estandar: capEvaluacion.estandar,
        hallazgos,
        revisado: aRevisar.includes(capEvaluacion) && !sinRevisar.includes(capEvaluacion.rotulo) && !sinLeerEnElCapitulo(capEvaluacion, p.ilegibles, paginas),
      })
    : [];
  const resumen =
    `Se cotejaron ${general.length} textos de la Sección General con las bases estándar de ${estandar.titulo}: ` +
    (deLaGeneral.length
      ? `${deLaGeneral.length} ${deLaGeneral.length === 1 ? 'tramo difiere' : 'tramos difieren'} del estándar. `
      : 'coinciden todos. ') +
    `En la sección específica se revisaron ${aRevisar.length - sinRevisar.length} capítulos` +
    (hallazgos.length
      ? `, con ${hallazgos.length} ${hallazgos.length === 1 ? 'hallazgo' : 'hallazgos'} en total${criticos ? ` (${criticos} ${criticos === 1 ? 'crítico' : 'críticos'})` : ''}.`
      : ' sin hallazgos.') +
    (sinEncontrar.length
      ? ` No se ${sinEncontrar.length === 1 ? 'encontró' : 'encontraron'} en las bases ${sinEncontrar.join(' ni ')}: no se ${sinEncontrar.length === 1 ? 'revisó' : 'revisaron'}.`
      : '') +
    (sinRevisar.length
      ? ` No se pudo revisar con el modelo: ${sinRevisar.join(', ')}. Vuelve a evaluar para completarlo.`
      : '');

  return {
    generadoEn: new Date().toISOString(),
    origen: p.origen,
    estandar: { id: estandar.id, titulo: estandar.titulo, parecido: elegida.parecido },
    alternativas: ranking
      .filter((r) => r.estandar.id !== estandar.id)
      .slice(0, 3)
      .map((r) => ({ id: r.estandar.id, titulo: r.estandar.titulo, parecido: r.parecido })),
    seccionGeneral: {
      textos: general.length,
      modificados: general.filter((r) => r.estado === 'modificado').length,
      faltan: general.filter((r) => r.estado === 'falta').length,
    },
    capitulosRevisados: aRevisar.filter((c) => !sinRevisar.includes(c.rotulo)).map((c) => `${c.rotulo} — ${c.titulo}`),
    hallazgos,
    resumen:
      (esDelProyecto(estandar.id) ? `${PROYECTO_2027.aviso} ` : '') +
      resumen +
      (p.transcritas?.length
        ? ` ${p.transcritas.length} ${p.transcritas.length === 1 ? 'página venía escaneada y se leyó' : 'páginas venían escaneadas y se leyeron'} transcribiendo la imagen.`
        : '') +
      (p.ilegibles?.length
        ? ` No se pudieron leer ${p.ilegibles.length === 1 ? 'la página' : 'las páginas'} ${p.ilegibles.join(', ')}: lo que digan no se revisó.`
        : ''),
    paginacion: !paginas ? 'sin_paginas' : paginas.folios.some((f) => f !== null) ? 'impresa' : 'archivo',
    ...(p.transcritas?.length ? { transcritas: p.transcritas } : {}),
    ...(p.ilegibles?.length ? { ilegibles: p.ilegibles } : {}),
    ...(factoresDeEvaluacion.length ? { factoresDeEvaluacion } : {}),
    ...(delContraste.controles.length ? { controlesDelRequerimiento: delContraste.controles } : {}),
    proyecto2027: esDelProyecto(estandar.id)
      ? { formatoDelProyecto: true, aviso: PROYECTO_2027.aviso }
      : novedadesDelProyecto(estandar.id)
        ? { formatoDelProyecto: false, novedades: novedadesDelProyecto(estandar.id) }
        : undefined,
  };
}

/**
 * Los documentos de revisión de César guían la evaluación, pero no son una
 * norma que se pueda invocar ante un comité: salen de la columna de la
 * norma si queda otra cosa que citar.
 */
export function sinDocumentosInternos(norma: string): string {
  const partes = norma.split(/\s*;\s*/).filter((t) => t && !/\bC[ée]sar\b|A-LexIA/i.test(t));
  return partes.length ? partes.join('; ') : 'Bases estándar aprobadas por el OECE para el procedimiento; numeral 55.3 del artículo 55 del Reglamento de la Ley N° 32069 (uso obligatorio de las bases estándar)';
}

/**
 * Numeral, literal y página para los hallazgos de una evaluación hecha
 * antes de que existieran esas columnas (antes del 16/10/2026).
 *
 * Sin modelo: se vuelven a preparar las mismas bases, a cotejar con el
 * mismo estándar y a partir en los mismos capítulos —todo determinista—,
 * y cada cita se busca en su capítulo. Así el pliego que César arme
 * desde la evaluación de la LP de reactivos que ya tenía sale con
 * «Literal» y «Página» sin tener que evaluar de nuevo.
 */
export async function ubicarHallazgosGuardados(
  resultado: ResultadoBases,
  lectura: Pick<PeticionDeEvaluacion, 'texto' | 'textoPaginas' | 'folios'>,
): Promise<HallazgoBases[]> {
  const estandar = TODOS.find((e) => e.id === resultado.estandar.id);
  if (!estandar) return resultado.hallazgos;
  const b = prepararBases(lectura.texto);
  const paginas =
    lectura.textoPaginas && lectura.textoPaginas.join('\n') === lectura.texto
      ? paginasDeLasBases(lectura.textoPaginas, lectura.folios)
      : undefined;
  const cotejo = cotejarBases(b, estandar);
  const generales = new Map(hallazgosDeLaSeccionGeneral(cotejo, { b, paginas }).map((h) => [h.id, h]));
  const capitulos = partirEnCapitulos(b, cotejo, await capitulosDe(estandar.id));
  return resultado.hallazgos.map((h) => {
    if (h.pagina || h.literal) return h;
    if (h.origen === 'cotejo') {
      const g = generales.get(h.id);
      return g ? { ...h, literal: g.literal ?? '', pagina: g.pagina, paginaArchivo: g.paginaArchivo } : h;
    }
    // Por el rótulo exacto: «CAPÍTULO II —» también empieza por «CAPÍTULO I».
    const rotulo = h.capitulo.split(' — ')[0].trim();
    const cap = capitulos.find((c) => c.rotulo === rotulo) ?? capituloConLaCita(capitulos, h.enLasBases);
    if (!cap) return h;
    const u = ubicarEnCapitulo({ hallazgo: h, capitulo: cap.bases, desde: cap.desde, paginas });
    return {
      ...h,
      numeral: u.numeral,
      literal: u.literal,
      ...(u.pagina ? { pagina: u.pagina } : {}),
      ...(u.paginaArchivo ? { paginaArchivo: u.paginaArchivo } : {}),
    };
  });
}

function capituloConLaCita(capitulos: CapituloDeLasBases[], cita: string): CapituloDeLasBases | null {
  if (!cita) return null;
  const inicio = cita.replace(/\s+/g, ' ').slice(0, 60);
  return capitulos.find((c) => c.bases.includes(inicio)) ?? null;
}

/**
 * La biblioteca para cada observación (`biblioteca.ts`), y la columna de
 * la norma reordenada con lo que traiga.
 *
 * Los textos de la Sección General que difieren del estándar son todos el
 * mismo problema —la Sección General no se puede modificar—: se busca una
 * sola vez para todos.
 */
async function conLaBiblioteca(
  cliente: SupabaseClient,
  hallazgos: HallazgoBases[],
  procedimiento: string,
  alUsar?: (uso: { entrada: number; salida: number }) => void,
  limiteMs?: number,
  textos?: Map<string, TextoLeido[]>,
): Promise<void> {
  // También las consultas: César pide «mayor bases legal» en cada resultado
  // (documento 25, 14/12/2026), y antes solo la tenían las observaciones.
  const observaciones = hallazgos;
  const generales = observaciones.filter((h) => h.origen === 'cotejo');
  const problemas = observaciones
    // Lo que trajo el contraste por tema, y los dos controles del documento
    // 25, ya vienen con sus precedentes.
    .filter((h) => h.origen !== 'cotejo' && !(/^(?:tema-|control-carta|control-otras-penalidades)/.test(h.id) && h.fuentes?.length))
    .map((h) => ({
      id: h.id,
      titulo: h.titulo,
      texto: h.enLasBases,
      analisis: h.analisis,
      norma: [h.norma, ...(h.fuentes ?? []).map((f) => f.numero)].join('; '),
      claves: h.terminosClave,
    }));
  if (generales.length > 0) {
    problemas.push({
      id: 'seccion-general',
      titulo: 'Modificación u omisión de textos de la Sección General de las bases estándar',
      texto: generales
        .map((h) => h.enLasBases)
        .filter(Boolean)
        .join(' … ')
        .slice(0, 600),
      claves: ['sección general', 'bases estándar'],
      analisis:
        'Las bases estándar disponen que la Sección General no debe ser modificada en ningún extremo, bajo sanción de nulidad. Las bases del procedimiento cambian u omiten textos de esa sección. Uso obligatorio de las bases estándar.',
      norma: generales[0].norma,
    });
  }
  // Con la frase textual de cada fuente comprobada y una segunda búsqueda
  // para lo que se quede solo con la Ley, como en el requerimiento.
  const fuentes = await fundamentarConLaBiblioteca(cliente, problemas, { contexto: procedimiento, alUsar, limiteMs, textos, exigirCita: true, insistir: true });
  for (const h of observaciones) {
    const nuevas = fuentes.get(h.origen === 'cotejo' ? 'seccion-general' : h.id) ?? [];
    const ya = new Set((h.fuentes ?? []).map((f) => f.numero));
    const todas = ordenar([...(h.fuentes ?? []), ...nuevas.filter((f) => !ya.has(f.numero))]);
    if (todas.length === 0) continue;
    h.fuentes = todas;
    h.norma = normaEnJerarquia(h.norma, todas);
  }
}
