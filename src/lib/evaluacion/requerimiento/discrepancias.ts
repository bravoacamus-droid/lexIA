/**
 * Criterios que se contradicen: se muestran los dos y cuál se aplica.
 *
 * POR QUÉ (respuesta 3 de César al doc 18, diciembre de 2026)
 *
 * «Si dos criterios pertinentes se contradicen, se muestran ambos y se
 * explica cuál resulta aplicable. La fecha más reciente, por sí sola, no
 * determina qué criterio prevalece.»
 *
 * Su documento del 01/12/2026 agrega: identificar el régimen, la
 * vigencia, los hechos, la etapa y la fuerza jurídica de cada fuente;
 * aplicar el precedente obligatorio de Sala Plena cuando corresponda al
 * caso; justificar la pertinencia de una fuente de la Ley N° 30225 como
 * antecedente; y, si la diferencia sigue siendo decisiva, registrar
 * «Criterio no uniforme — requiere revisión jurídica».
 *
 * El modelo encuentra la contradicción y la explica. El código exige:
 *   · dos documentos distintos, uno que observe y otro que permita lo
 *     mismo, cada uno con sus hechos y su frase textual comprobada;
 *   · una razón de esta lista para decir cuál se aplica. La fecha no está
 *     en la lista, y solo un acuerdo de Sala Plena se aplica por ser
 *     vinculante (artículo 16.1, literal d, de la Ley). Sin una razón
 *     válida se muestran los dos como criterio no uniforme.
 * La fuerza jurídica, la fecha y la ley de cada fuente las pone el código.
 *
 * Que los dos traten de verdad el mismo punto lo juzga el especialista:
 * por eso ve las dos frases.
 *
 * Este archivo lo usa también la pantalla: sin dependencias del servidor.
 */
import type { FuenteCitada } from '@/lib/evaluacion/bases/fuentes';
import { citaEnElFragmento, sinCodigos } from './cita-textual';

export type RazonDeAplicacion = 'regimen' | 'objeto' | 'etapa' | 'hechos' | 'vinculante' | 'jerarquia' | 'norma_vigente';

export const NOMBRE_RAZON: Record<RazonDeAplicacion, string> = {
  regimen: 'el régimen',
  objeto: 'el objeto de la contratación',
  etapa: 'la etapa',
  hechos: 'los hechos del caso',
  vinculante: 'su carácter vinculante',
  jerarquia: 'la jerarquía de las fuentes',
  norma_vigente: 'la norma vigente',
};

export interface CriterioOpuesto {
  tipo: FuenteCitada['tipo'];
  numero: string;
  documentId: string;
  /** Si ese criterio observa la exigencia o la permite. */
  postura: 'observa' | 'permite';
  sostiene: string;
  /** Frase textual comprobada en el fragmento. */
  cita: string;
  /** Los hechos y la etapa del caso que resolvió. */
  hechos?: string;
  /** El fundamento o numeral de donde sale la frase, si se ve en el fragmento. */
  fundamento?: string;
  /** Si es de la Ley N° 30225: por qué sirve como antecedente. */
  pertinencia?: string;
  /** YYYY-MM-DD, solo como dato. */
  fecha?: string;
  /** Es de la Ley N° 30225. */
  regimenAnterior?: boolean;
}

export interface Discrepancia {
  /** Sobre qué se contradicen. */
  punto: string;
  criterios: CriterioOpuesto[];
  /** El número del que se aplica, si se pudo determinar. */
  aplicable?: string;
  razon?: RazonDeAplicacion;
  explicacion: string;
}

/** Como lo pide César cuando la diferencia sigue siendo decisiva. */
export const CRITERIO_NO_UNIFORME = 'Criterio no uniforme — requiere revisión jurídica';

export const SIN_DETERMINAR =
  'La diferencia es decisiva y, con lo disponible, no se puede determinar cuál se aplica. Que uno sea más reciente no basta: hay que revisar el régimen, la vigencia, los hechos, la etapa y la fuerza jurídica de cada uno.';

const FUERZA: Partial<Record<CriterioOpuesto['tipo'], string>> = {
  acuerdo_sala_plena: 'acuerdo de Sala Plena: precedente de observancia obligatoria, si así se emitió',
  resolucion_tce: 'resolución del Tribunal para un caso concreto',
  pronunciamiento: 'pronunciamiento para un procedimiento concreto',
  informe_vicio_nulidad: 'informe sobre un procedimiento concreto',
  dictamen: 'dictamen sobre un procedimiento concreto',
  opinion: 'opinión sobre la normativa',
};

/** Un acuerdo de Sala Plena de la Ley N° 32069. */
const obligatorio = (c: CriterioOpuesto): boolean => c.tipo === 'acuerdo_sala_plena' && !c.regimenAnterior;

/** Para pedírsela al modelo, igual en todas partes. `codigo` es el nombre del campo. */
export const reglaDeDiscrepancias = (campo: 'codigo' | 'f'): string =>
  `Dos criterios se contradicen solo si, sobre el MISMO punto y con hechos comparables, uno observa la exigencia y el otro la permite. Que traten temas parecidos, que uno sea más detallado o que uno sea un alegato no es una contradicción. Antes de incluirla, pregúntate si las dos decisiones pueden ser correctas a la vez: si pueden, NO se contradicen. Por ejemplo, decidir si las bases pueden EXIGIR un documento y decidir si el que PRESENTÓ un postor sirve como prueba son preguntas distintas. Si la hay y puede cambiar el resultado, muestra los dos y no ocultes el contrario, con la frase EXACTA de cada uno (8 a 40 palabras seguidas, sin puntos suspensivos) donde se decide, los hechos y la etapa del caso que resolvió, y el fundamento o numeral si se ve en el fragmento. Si es de la Ley N° 30225 (anterior), di en "pertinencia" por qué sirve como antecedente.
"aplicable" es el código del criterio que se aplica a ESTE caso y "razon" es una de estas: "regimen", "objeto", "etapa", "hechos", "vinculante", "jerarquia" o "norma_vigente". Explica por qué esa razón lo hace aplicable y cuál es el alcance del otro. Si un acuerdo de Sala Plena de observancia obligatoria corresponde al caso, es el que se aplica ("vinculante"); una resolución, un pronunciamiento o una opinión no se aplica por ser "vinculante". LA FECHA MÁS RECIENTE, POR SÍ SOLA, NO DECIDE. Si los casos son comparables y no se puede determinar, "aplicable" y "razon" son null: es un criterio no uniforme.
Formato: {"punto": "sobre qué se contradicen", "criterios": [{"${campo}": "F1", "postura": "observa" | "permite", "sostiene": "qué decide, en una oración", "hechos": "hechos y etapa del caso, en una oración", "fundamento": "" | "15", "cita": "frase exacta", "pertinencia": ""}], "aplicable": "F1" | null, "razon": "hechos" | null, "explicacion": "2 a 4 oraciones"}`;

const RAZONES = Object.keys(NOMBRE_RAZON);

/** ¿La explicación se apoya solo en que uno es más reciente? */
export function soloPorLaFecha(explicacion: string): boolean {
  const t = explicacion.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (!/mas reciente|posterior|ultim[oa]\b|mas actual|mas nuev[oa]|\bfecha\b|emitid[oa] despues|mas antigu[oa]|anterior en el tiempo/.test(t)) return false;
  return !/regimen|objeto|etapa|hechos|supuesto|vinculante|jerarqu|sala plena|norma|\bley\b|reglamento|bases estandar|modific|derog|vigen/.test(t);
}

interface DocumentoLeido {
  tipo: string;
  numero: string;
  documentId: string;
  /** Lo que leyó el modelo: contra esto se comprueba la frase. */
  texto: string;
}

const texto = (v: unknown): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/** La discrepancia que dio el modelo, comprobada; si no se sostiene, nada. */
export function leerDiscrepancia(crudo: unknown, documento: (codigo: string) => DocumentoLeido | undefined): Discrepancia | undefined {
  if (!crudo || typeof crudo !== 'object') return undefined;
  const d = crudo as Record<string, unknown>;
  const porCodigo = new Map<string, CriterioOpuesto>();
  const vistos = new Set<string>();
  for (const bruto of Array.isArray(d.criterios) ? d.criterios.slice(0, 6) : []) {
    const c = (bruto ?? {}) as Record<string, unknown>;
    const codigo = texto(c.codigo ?? c.f);
    const doc = documento(codigo);
    const sostiene = sinCodigos(texto(c.sostiene));
    const postura = texto(c.postura);
    // La Ley y el Reglamento no son un criterio: son la norma.
    if (!doc || doc.tipo === 'ley' || doc.tipo === 'reglamento' || !sostiene || vistos.has(doc.documentId)) continue;
    if (postura !== 'observa' && postura !== 'permite') continue;
    const cita = citaEnElFragmento(c.cita, doc.texto);
    const hechos = sinCodigos(texto(c.hechos)).slice(0, 400);
    if (!cita || !hechos) continue;
    const pertinencia = sinCodigos(texto(c.pertinencia)).slice(0, 400);
    // El número del fundamento, solo si se ve en el fragmento.
    const n = /\d{1,3}(?:\.\d{1,2})*/.exec(texto(c.fundamento))?.[0];
    const seVe = !!n && new RegExp(`(?<![\\d.])${n.replace(/\./g, '\\.')}(?:\\.|\\)|\\s)(?!\\d)`).test(doc.texto);
    vistos.add(doc.documentId);
    porCodigo.set(codigo, {
      tipo: doc.tipo as CriterioOpuesto['tipo'],
      numero: doc.numero,
      documentId: doc.documentId,
      postura,
      sostiene: sostiene.slice(0, 400),
      cita,
      hechos,
      ...(seVe ? { fundamento: n } : {}),
      ...(pertinencia ? { pertinencia } : {}),
    });
  }
  const criterios = [...porCodigo.values()];
  if (!criterios.some((c) => c.postura === 'observa') || !criterios.some((c) => c.postura === 'permite')) return undefined;

  const punto = sinCodigos(texto(d.punto)).slice(0, 250) || 'el mismo punto';
  const elegido = porCodigo.get(texto(d.aplicable));
  const razon = texto(d.razon);
  const explicacion = sinCodigos(texto(d.explicacion)).slice(0, 900);
  const porSerObligatorio = razon === 'vinculante' && elegido?.tipo !== 'acuerdo_sala_plena';
  if (!elegido || !RAZONES.includes(razon) || porSerObligatorio || explicacion.length < 30 || soloPorLaFecha(explicacion)) {
    return { punto, criterios, explicacion: SIN_DETERMINAR };
  }
  return { punto, criterios, aplicable: elegido.numero, razon: razon as RazonDeAplicacion, explicacion };
}

/**
 * Con las fechas y la ley de cada ficha ya puestas, lo que el modelo no
 * puede saltarse:
 *   · un criterio de la Ley N° 30225 solo se aplica si se justificó como
 *     antecedente, y nunca por el régimen, la etapa o la norma vigente
 *     frente a uno de la Ley N° 32069;
 *   · frente a un acuerdo de Sala Plena vigente, otro solo se aplica si el
 *     acuerdo no corresponde al caso (por los hechos, el objeto, la etapa,
 *     el régimen o la norma vigente), no por jerarquía.
 */
export function revisarAplicable(d: Discrepancia): Discrepancia {
  const elegido = d.criterios.find((c) => c.numero === d.aplicable);
  if (!elegido) return d;
  const hayVigente = d.criterios.some((c) => !c.regimenAnterior);
  const antecedenteSinSustento =
    elegido.regimenAnterior &&
    (!elegido.pertinencia || (hayVigente && (d.razon === 'norma_vigente' || d.razon === 'regimen' || d.razon === 'etapa')));
  const contraSalaPlena = !obligatorio(elegido) && d.criterios.some(obligatorio) && (d.razon === 'jerarquia' || d.razon === 'vinculante');
  if (!antecedenteSinSustento && !contraSalaPlena) return d;
  const { aplicable: _a, razon: _r, ...resto } = d;
  return { ...resto, explicacion: SIN_DETERMINAR };
}

/** ¿El criterio que se aplica permite lo que se está observando? */
export const permiteLoObservado = (d: Discrepancia): boolean =>
  !!d.aplicable && d.criterios.some((c) => c.numero === d.aplicable && c.postura === 'permite');

/** Sin repetir la misma contradicción (los mismos documentos). */
export function unirDiscrepancias(...listas: Array<Discrepancia[] | undefined>): Discrepancia[] {
  const vistas = new Set<string>();
  return listas
    .flatMap((l) => l ?? [])
    .filter((d) => {
      const clave = d.criterios.map((c) => c.documentId).sort().join('|');
      return !vistas.has(clave) && !!vistas.add(clave);
    });
}

const POSTURA = { observa: 'observa la exigencia', permite: 'permite la exigencia' } as const;

/** «observa la exigencia · resolución del Tribunal para un caso concreto · antecedente de la Ley N° 30225». */
export const etiquetaDelCriterio = (c: CriterioOpuesto): string =>
  [
    POSTURA[c.postura],
    c.regimenAnterior && c.tipo === 'acuerdo_sala_plena' ? 'acuerdo de Sala Plena del régimen anterior' : FUERZA[c.tipo],
    c.regimenAnterior ? 'antecedente de la Ley N° 30225' : '',
  ]
    .filter(Boolean)
    .join(' · ');

/** Por qué un antecedente de la Ley N° 30225 es pertinente; si no se dijo, se avisa. */
export const pertinenciaDe = (c: CriterioOpuesto): string =>
  !c.regimenAnterior ? '' : c.pertinencia || 'No se justificó su pertinencia como antecedente: requiere revisión jurídica.';

/** Para el Word. */
export function discrepanciaEnTexto(d: Discrepancia): string {
  const punto = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);
  const criterios = d.criterios
    .map((c) => {
      const pertinencia = pertinenciaDe(c);
      return [
        `**${c.numero}**${c.fundamento ? `, fundamento ${c.fundamento}` : ''} (${etiquetaDelCriterio(c)}): ${punto(c.sostiene)}`,
        c.hechos ? `Caso: ${punto(c.hechos)}` : '',
        `Texto citado: «${c.cita}».`,
        pertinencia ? `Pertinencia como antecedente: ${punto(pertinencia)}` : '',
      ]
        .filter(Boolean)
        .join(' ');
    })
    .join(' ');
  const cual = d.aplicable
    ? `Criterio aplicable: **${d.aplicable}**, por ${NOMBRE_RAZON[d.razon!]}. ${punto(d.explicacion)}`
    : `**${CRITERIO_NO_UNIFORME}.** ${d.explicacion}`;
  return `**Criterios que se contradicen** sobre ${d.punto.replace(/[.\s]+$/, '')}: ${criterios} ${cual}`;
}
