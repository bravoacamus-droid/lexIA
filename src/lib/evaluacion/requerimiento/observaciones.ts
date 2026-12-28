/**
 * Observaciones del requerimiento que el usuario edita o añade a mano, y el
 * contraste de una observación con la biblioteca.
 *
 * POR QUÉ (reunión con César del 27/11/2026)
 *
 * «Le faltó uno: lo añado de manera manual… lo contrasto con la IA: no
 * simplemente pongo lo que sea y lo mejoro; me debería decir una alerta,
 * no es correcto lo que tú estás diciendo, por esta razón; y si fuera
 * correcto, mejora la redacción y lo guardo» (César). Y: «quiero precisar
 * el fundamento o la solicitud con mis propias palabras… igual lo contrasto
 * y lo guardo». Después se seleccionan y se descarga el Word solo con las
 * seleccionadas.
 *
 * Este archivo es el CONTRATO entre la pantalla y el servidor. Se guarda
 * todo en `evaluations.result` (lo escribe el servidor con service role):
 *   · `ediciones[hallazgoId]`: lo que el usuario cambió de un hallazgo de
 *     la IA (el original queda intacto, para poder verlo y volver a él);
 *   · `manuales`: las observaciones que añadió él.
 */
import type { FuenteCitada } from '@/lib/evaluacion/bases/fuentes';
import type { HallazgoDeAuditoria, Solicitud, UbicacionDetallada } from '@/lib/evaluacion/auditoria-tdr';
import type { Discrepancia } from './discrepancias';

/** El veredicto del contraste: nunca reemplaza el texto en silencio. */
export type Veredicto = 'compatible' | 'compatible_con_condiciones' | 'incompatible' | 'evidencia_insuficiente';

export const NOMBRE_VEREDICTO: Record<Veredicto, string> = {
  compatible: 'Procede',
  compatible_con_condiciones: 'Procede con precisiones',
  incompatible: 'No procede',
  evidencia_insuficiente: 'Sin sustento suficiente',
};

/** Lo que el usuario escribe o corrige de una observación. */
export interface CamposDeObservacion {
  /** Sin tipo, una observación. */
  tipo?: 'observacion' | 'consulta';
  titulo: string;
  severidad: HallazgoDeAuditoria['severidad'];
  categoria: string;
  ubicacion_detalle: UbicacionDetallada;
  /** Lo que dice el requerimiento (cita literal), o «(omisión) …». */
  extracto_literal: string;
  /** Fundamento. */
  descripcion: string;
  solicitud: Solicitud;
  /** Lo que se pide, con la redacción sugerida. */
  recomendacion: string;
  /** Marco normativo que el usuario indica (texto libre). */
  marco_normativo?: string;
}

export interface ContrasteDeObservacion {
  veredicto: Veredicto;
  /** Por qué, en 2 a 5 oraciones, apoyado en las fuentes. */
  explicacion: string;
  /** Solo documentos de la biblioteca, con su número real. */
  fuentes: FuenteCitada[];
  /** Los criterios que se contradicen, si los hay, y cuál se aplica. */
  discrepancia?: Discrepancia;
  /** La redacción mejorada que propone (el usuario decide si la aplica). */
  propuesta: Pick<CamposDeObservacion, 'titulo' | 'descripcion' | 'recomendacion' | 'solicitud'>;
  en: string;
}

export interface VersionDeEdicion {
  version: number;
  en: string;
  campos: Partial<CamposDeObservacion>;
}

export interface EdicionDeHallazgo {
  /** Los campos tal como quedaron (sobre el hallazgo original). */
  campos: Partial<CamposDeObservacion>;
  version: number;
  editadoEn: string;
  /** El último contraste, si se pidió. */
  contraste?: ContrasteDeObservacion;
  historial: VersionDeEdicion[];
}

/** Una observación añadida a mano: un hallazgo con origen «manual». */
export type ObservacionManual = HallazgoDeAuditoria & {
  origen: 'manual';
  creadaEn: string;
  contraste?: ContrasteDeObservacion;
};

/** Lo que se agrega a `evaluations.result` del requerimiento. */
export interface ObservacionesDelUsuario {
  ediciones?: Record<string, EdicionDeHallazgo>;
  manuales?: ObservacionManual[];
}

/**
 * El informe con que la DEC remite las observaciones a su jefatura (César,
 * doc 24, 14/12/2026). Lo que falte sale entre corchetes en el Word.
 */
export interface DatosDelInforme {
  numero?: string;
  /** «siglas de la entidad y de la DEC». */
  siglas?: string;
  dirigidoA?: string;
  cargoDelDestinatario?: string;
  remitente?: string;
  cargoDelRemitente?: string;
  entidad?: string;
  areaUsuaria?: string;
  /** El documento con que el área usuaria remitió el requerimiento. */
  referencia?: string;
  ciudad?: string;
  /** YYYY-MM-DD */
  fecha?: string;
}

/** Los datos de la carátula del Word (prototipo de César). */
export interface CaratulaDelWord {
  entidad?: string;
  dirigidoA?: string;
  elaboradoPor?: string;
  referencia?: string;
  /** YYYY-MM-DD */
  fecha?: string;
}

/**
 * El fundamento con su efecto en la competencia y el posible vicio de
 * nulidad (César, doc 18, 01/12/2026). Es lo que se edita y lo que va al
 * Word: A-LexIA advierte el posible vicio y nunca lo declara.
 */
export function fundamentoCompleto(h: Pick<HallazgoDeAuditoria, 'descripcion' | 'competencia' | 'posible_nulidad'>): string {
  const punto = (t: string) => (/[.!?]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`);
  const n = h.posible_nulidad;
  return [
    h.descripcion,
    h.competencia ? `Efecto en la competencia: ${punto(h.competencia)}` : '',
    n
      ? `Posible vicio de nulidad, para evaluación de la autoridad competente conforme al artículo 70 de la Ley N° 32069. Disposición: ${punto(n.disposicion)} Acto afectado: ${punto(n.acto)} Incidencia: ${punto(n.incidencia)}`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Lo contrario de `fundamentoCompleto`: al editar, la competencia y la
 * posible nulidad quedan dentro del texto, y el Word los lleva en
 * apartados distintos (César, documento 32, 28/12/2026). Si el usuario
 * cambió esa parte y ya no se reconoce, se queda en el texto: no se pierde.
 */
export function separarFundamento(h: Pick<HallazgoDeAuditoria, 'descripcion' | 'competencia' | 'posible_nulidad'>): {
  descripcion: string;
  competencia?: string;
  nulidad?: NonNullable<HallazgoDeAuditoria['posible_nulidad']>;
} {
  if (h.competencia || h.posible_nulidad) return { descripcion: h.descripcion.trim(), competencia: h.competencia, nulidad: h.posible_nulidad };
  let descripcion = h.descripcion.trim();
  const n = /\s*Posible vicio de nulidad,[^.]*?artículo 70 de la Ley N° 32069\.\s*Disposición:\s*([\s\S]+?)\s*Acto afectado:\s*([\s\S]+?)\s*Incidencia:\s*([\s\S]+)$/.exec(descripcion);
  if (n) descripcion = descripcion.slice(0, n.index).trim();
  const c = /(?:^|\s)Efecto en la competencia:\s*([\s\S]+)$/.exec(descripcion);
  if (c) descripcion = descripcion.slice(0, c.index).trim();
  return { descripcion, competencia: c?.[1].trim(), nulidad: n ? { disposicion: n[1].trim(), acto: n[2].trim(), incidencia: n[3].trim() } : undefined };
}

/** El hallazgo con la edición del usuario aplicada (lo que se ve y se descarga). */
export function conEdicion(h: HallazgoDeAuditoria, e?: EdicionDeHallazgo): HallazgoDeAuditoria & { editado?: boolean } {
  if (!e) return h;
  const c = e.campos;
  return {
    ...h,
    ...(c.titulo !== undefined ? { titulo: c.titulo } : {}),
    ...(c.severidad !== undefined ? { severidad: c.severidad } : {}),
    ...(c.categoria !== undefined ? { categoria: c.categoria } : {}),
    ...(c.ubicacion_detalle !== undefined ? { ubicacion_detalle: c.ubicacion_detalle } : {}),
    ...(c.extracto_literal !== undefined ? { extracto_literal: c.extracto_literal } : {}),
    // El editor ya trae la competencia y la posible nulidad dentro del
    // fundamento: si se editó, manda su texto y no se repiten.
    ...(c.descripcion !== undefined ? { descripcion: c.descripcion, competencia: undefined, posible_nulidad: undefined } : {}),
    ...(c.solicitud !== undefined ? { solicitud: c.solicitud } : {}),
    ...(c.recomendacion !== undefined ? { recomendacion: c.recomendacion } : {}),
    ...(c.marco_normativo
      ? { fundamento_normativo: [{ norma: c.marco_normativo }, ...(h.fundamento_normativo ?? []).filter((f) => f.articulo)] }
      : {}),
    editado: true,
  };
}
