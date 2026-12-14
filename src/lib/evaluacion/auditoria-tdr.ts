/**
 * La evaluación del requerimiento (auditoría de TDR / EETT), reforzada
 * con la biblioteca y con el control de obras como servicios similares.
 *
 * Documento 14 de César (16/10/2026) pide lo mismo para las dos
 * evaluaciones —la de bases y la del requerimiento—:
 *
 *   · que analicen la biblioteca de A-LexIA a fondo y citen, cuando
 *     corresponda, resoluciones del Tribunal, acuerdos de Sala Plena,
 *     opiniones y pronunciamientos del OECE, en el orden Ley →
 *     Reglamento → bases estándar → Tribunal → Sala Plena → OECE;
 *   · que, si un requerimiento de SERVICIOS admite la ejecución de OBRAS
 *     como servicio similar, lo detecten y pidan corregirlo.
 *
 * El auditor del requerimiento es un solo prompt que no ve la biblioteca
 * y que tiene prohibido citar resoluciones (para que no las invente). Lo
 * que se añade aquí sale de la biblioteca, con el número de su fila.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { fundamentarConLaBiblioteca } from './bases/biblioteca';
import { NOMBRE_DE_FUENTE, type FuenteCitada } from './bases/fuentes';
import {
  NORMA_OBRAS_COMO_SIMILARES,
  analisisObrasComoSimilares,
  obrasComoSimilares,
  precedentesEnLaBiblioteca,
} from './bases/similares-obras';
import { aplanarBases } from './bases/cotejo';
import {
  analisisDeDisponibilidad,
  correccionDeDisponibilidad,
  disponibilidadDelBien,
  normaDeDisponibilidad,
  precedentesDeDisponibilidad,
  TEMA_DISPONIBILIDAD,
} from './bases/disponibilidad-del-bien';
import { advertirRegimenAnterior, juntarRepetidos } from './requerimiento/depurar';
import { permiteLoObservado, revisarAplicable, unirDiscrepancias, type Discrepancia } from './requerimiento/discrepancias';
import { confundeLosDiasDePago, dependeDeLoNoLeido, estaSinCompletar, niegaLaModalidadDePago, soloFaltaDetalle, topeSinCuantia } from './requerimiento/exigibles';
import { cerrarEstados, controlPorId, type ResultadoDelControl } from './requerimiento/indice-maestro';
import { citaComprobada, fundamentoComprobado, sinDeclararNulidad } from './requerimiento/normas';

/** Página, capítulo, numeral y literal; «No corresponde» cuando el documento no tiene ese nivel. */
export interface UbicacionDetallada {
  pagina: string;
  capitulo: string;
  numeral: string;
  literal: string;
}

export type Solicitud = 'modificar' | 'suprimir' | 'ampliar' | 'precisar' | 'incorporar';

/**
 * Un posible vicio de nulidad. A-LexIA lo advierte y nunca lo declara: lo
 * evalúa la autoridad competente, artículo 70 de la Ley (César, doc 18,
 * 01/12/2026).
 */
export interface PosibleNulidad {
  /** La disposición contravenida. */
  disposicion: string;
  /** El acto afectado. */
  acto: string;
  /** Su incidencia concreta. */
  incidencia: string;
}

/** La forma de un hallazgo de la auditoría (`process/route.ts`). */
export interface HallazgoDeAuditoria {
  id: string;
  /** Sin tipo, una observación. Las consultas van aparte (`requerimiento/consultas.ts`). */
  tipo?: 'consulta';
  categoria: string;
  /** El control del índice maestro de César (doc 18): «3.7.2». */
  control?: string;
  /**
   * Se demuestra con el propio documento (dos horarios que no coinciden, un
   * ítem repetido): no se le buscan precedentes, y ese tiempo queda para
   * las observaciones que sí los necesitan.
   */
  sin_precedentes?: boolean;
  /** Otros controles donde salía el mismo problema (`juntarRepetidos`). */
  tambien?: string[];
  severidad: 'critico' | 'alto' | 'medio' | 'bajo';
  titulo: string;
  /** La ubicación en una línea (la usan la vista, la mejora y el Word). */
  ubicacion: string;
  /** Desde el 27/11/2026: la ubicación por partes (reunión con César). */
  ubicacion_detalle?: UbicacionDetallada;
  extracto_literal: string;
  descripcion: string;
  recomendacion: string;
  solicitud?: Solicitud;
  /** Qué proveedor apto quedaría fuera y por qué exigencia (doc 18). */
  competencia?: string;
  posible_nulidad?: PosibleNulidad;
  /** Falta un contenido exigible, con la norma que lo exige (`exigibles.ts`). */
  omision?: { id: string; contenido: string; sustento: string };
  /** Criterios que se contradicen sobre este punto, con el que se aplica. */
  discrepancias?: Discrepancia[];
  /** Expresiones literales del tema, para buscar en la biblioteca. */
  terminos_clave?: string[];
  fundamento_normativo?: Array<{ norma: string; articulo?: string }>;
  /**
   * De dónde sale: el auditor general, el contraste por tema con la
   * biblioteca (Fase 1, `requerimiento/contrastar.ts`, ya trae sus
   * precedentes) o un control propio (obras como similares,
   * disponibilidad del bien).
   */
  origen?: 'auditor' | 'tema' | 'control' | 'manual';
  /** Los precedentes del contraste por tema, con el documento para abrirlo (las bases los usan así). */
  fuentes?: FuenteCitada[];
}

/** Lo que el contraste por tema revisó: cuántas cláusulas y cuántos documentos de la biblioteca. */
export interface CoberturaDeLaRevision {
  tema: string;
  nombre: string;
  clausulas: number;
  documentosEnLaBiblioteca: number;
  leidos: number;
  hallazgos: number;
  error?: string;
}

export interface AuditoriaDeRequerimiento {
  tipo_documento: 'TDR' | 'EETT' | 'MIXTO';
  objeto_inferido: string;
  /** La denominación de la contratación, copiada del documento. */
  denominacion?: string;
  regimen?: 'menor_8uit' | 'seleccion' | null;
  objeto_contratacion?: 'bienes' | 'servicios' | 'consultoria_obras' | 'obras' | null;
  stats: { criticos: number; altos: number; medios: number; bajos: number };
  hallazgos: HallazgoDeAuditoria[];
  cobertura?: CoberturaDeLaRevision[];
  /** Lo que conviene preguntar al área usuaria (César, doc 24, 14/12/2026). */
  consultas?: HallazgoDeAuditoria[];
  /** El estado de los 60 controles del índice maestro (doc 18). */
  controles?: ResultadoDelControl[];
  /** Páginas escaneadas que se leyeron transcribiendo la imagen. */
  paginas_transcritas?: number[];
  /** Un Word sin las marcas de página que deja Word al guardar: se calcularon y son aproximadas. */
  paginas_estimadas?: boolean;
  /** Páginas que no se pudieron leer: con alguna no se reportan omisiones. */
  paginas_ilegibles?: number[];
}

const NO_CORRESPONDE = 'No corresponde';

const plano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^\(omision\)\s*/, '')
    .trim();

/** ¿Hablan de lo mismo? Misma categoría y misma cita, o mismo numeral y literal. */
function mismoPunto(a: HallazgoDeAuditoria, b: HallazgoDeAuditoria): boolean {
  if (a.categoria !== b.categoria) return false;
  const omisionA = a.extracto_literal.startsWith('(omisión)');
  const omisionB = b.extracto_literal.startsWith('(omisión)');
  // Con el índice (doc 18) una misma categoría reúne varios controles:
  // dos problemas del mismo numeral son el mismo punto solo si son del
  // mismo control, y dos omisiones, si son del mismo grupo (el auditor
  // pone «falta el pago» en 4.3.2 y el índice en 4.3.1). La misma cita sí
  // lo es siempre.
  const ka = controlPorId(a.control);
  const kb = controlPorId(b.control);
  const otroControl = !!ka && !!kb && ka.id !== kb.id;
  if (omisionA && omisionB) return !ka || !kb || ka.grupo === kb.grupo;
  const ca = plano(a.extracto_literal).slice(0, 60);
  const cb = plano(b.extracto_literal).slice(0, 60);
  if (ca.length >= 25 && cb.length >= 25 && (plano(b.extracto_literal).includes(ca) || plano(a.extracto_literal).includes(cb))) return true;
  const ua = a.ubicacion_detalle;
  const ub = b.ubicacion_detalle;
  if (otroControl || !ua || !ub || ua.numeral === NO_CORRESPONDE) return false;
  // «f.» y «f)», «3.3» y «3.3.»: el mismo literal escrito distinto (lo
  // vio la prueba con el CPA 008-2026: «otras penalidades» salía dos veces).
  const marca = (t: string) => t.toLowerCase().replace(/[^a-z0-9ñ]/g, '');
  return marca(ua.numeral) === marca(ub.numeral) && marca(ua.literal) === marca(ub.literal);
}

/**
 * Junta lo del auditor general con lo del contraste por tema. Si los dos
 * observan el mismo punto, se queda el del contraste (trae precedentes de
 * la biblioteca) con la severidad más alta de los dos.
 */
export function fusionarConElContraste(
  auditoria: AuditoriaDeRequerimiento,
  contraste: { hallazgos: HallazgoDeAuditoria[]; cobertura: CoberturaDeLaRevision[]; controles?: ResultadoDelControl[]; consultas?: HallazgoDeAuditoria[] },
): AuditoriaDeRequerimiento {
  const delTema = contraste.hallazgos.map((h) => ({ ...h }));
  const delAuditor: HallazgoDeAuditoria[] = [];
  // El auditor no reporta omisiones: solo lo exigible, que revisa el
  // índice y se confirma en todo el documento (César, respuesta 1).
  for (const h of sinOmisiones(auditoria).hallazgos) {
    // Lo que parece faltar puede estar en las páginas que no se leyeron.
    if (auditoria.paginas_ilegibles?.length && dependeDeLoNoLeido(h)) continue;
    // El campo sin completar de un contenido que ya sale «Omitido» es el
    // mismo problema.
    if (estaSinCompletar(h.extracto_literal) && delTema.some((t) => t.omision && t.control === h.control)) continue;
    const igual = delTema.find((t) => mismoPunto(t, h));
    if (igual) {
      if (ORDEN[h.severidad] < ORDEN[igual.severidad]) igual.severidad = h.severidad;
      igual.competencia ??= h.competencia;
      igual.posible_nulidad ??= h.posible_nulidad;
      if (h.control && h.control !== igual.control) {
        igual.tambien = [...new Set([...(igual.tambien ?? []), h.control])].sort();
      }
      continue;
    }
    delAuditor.push({ ...h, origen: h.origen ?? 'auditor' });
  }
  const hallazgos = [...delTema, ...delAuditor].sort((a, b) => ORDEN[a.severidad] - ORDEN[b.severidad]);
  return {
    ...auditoria,
    hallazgos,
    stats: contar(hallazgos),
    cobertura: contraste.cobertura,
    ...(contraste.consultas?.length ? { consultas: contraste.consultas } : {}),
    ...(contraste.controles
      ? {
          controles: cerrarEstados(contraste.controles, hallazgos),
        }
      : {}),
  };
}
const SOLICITUDES: Solicitud[] = ['modificar', 'suprimir', 'ampliar', 'precisar', 'incorporar'];
const SEVERIDADES = ['critico', 'alto', 'medio', 'bajo'] as const;

function parteDeUbicacion(v: unknown): string {
  const t = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : typeof v === 'number' ? String(v) : '';
  return t && !/^(n\/?a|ninguno|-+|—)$/i.test(t) ? t.slice(0, 120) : NO_CORRESPONDE;
}

/** «Pág. 7 · Cap. III. Alcance · Numeral 3.2.1 · Literal b)». */
export function ubicacionEnUnaLinea(u: UbicacionDetallada): string {
  return [`Pág. ${u.pagina}`, `Cap. ${u.capitulo}`, `Numeral ${u.numeral}`, `Literal ${u.literal}`].join(' · ');
}

/**
 * Deja la salida del modelo en la forma que esperan la vista, la mejora y
 * el Word: ubicación completa (nunca en blanco), solicitud y severidad
 * válidas, términos clave cortos y conteos recalculados (el modelo ya no
 * los da: se equivocaba al sumar).
 */
export function normalizarAuditoria(
  crudo: Record<string, unknown>,
  regimen?: AuditoriaDeRequerimiento['regimen'],
): AuditoriaDeRequerimiento {
  const lista = Array.isArray(crudo.hallazgos) ? (crudo.hallazgos as Array<Record<string, unknown>>) : [];
  const hallazgos: HallazgoDeAuditoria[] = lista
    .filter((h) => h && typeof h.titulo === 'string' && h.titulo.trim())
    .map((h, i) => {
      const d = (h.ubicacion_detalle ?? {}) as Record<string, unknown>;
      const detalle: UbicacionDetallada = {
        pagina: parteDeUbicacion(d.pagina),
        capitulo: parteDeUbicacion(d.capitulo),
        numeral: parteDeUbicacion(d.numeral),
        literal: parteDeUbicacion(d.literal),
      };
      const conDetalle = Object.values(detalle).some((v) => v !== NO_CORRESPONDE);
      const severidad = (SEVERIDADES as readonly string[]).includes(String(h.severidad))
        ? (h.severidad as HallazgoDeAuditoria['severidad'])
        : 'medio';
      const solicitud = SOLICITUDES.includes(h.solicitud as Solicitud) ? (h.solicitud as Solicitud) : undefined;
      const control = controlPorId(typeof h.control === 'string' ? h.control : undefined);
      const competencia = typeof h.competencia === 'string' ? sinDeclararNulidad(h.competencia.trim(), regimen) : '';
      const n = (h.posible_nulidad ?? {}) as Record<string, unknown>;
      const parte = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
      const nulidad: PosibleNulidad = {
        disposicion: parte(n.disposicion),
        acto: parte(n.acto),
        incidencia: sinDeclararNulidad(parte(n.incidencia)),
      };
      return {
        id: String(h.id || `hallazgo_${i + 1}`).slice(0, 80),
        // Con control, su categoría: así se reconoce el mismo punto del índice.
        categoria: control?.categoria ?? String(h.categoria || 'otro'),
        ...(control ? { control: control.id } : {}),
        ...(competencia ? { competencia } : {}),
        // La disposición, con un artículo comprobado (`normas.ts`).
        // En un contrato menor no hay (`contratos-menores.ts`).
        ...(regimen !== 'menor_8uit' && citaComprobada(nulidad.disposicion, regimen) && nulidad.acto && nulidad.incidencia ? { posible_nulidad: nulidad } : {}),
        severidad,
        titulo: sinDeclararNulidad(String(h.titulo).trim(), regimen),
        ubicacion: conDetalle ? ubicacionEnUnaLinea(detalle) : String(h.ubicacion ?? '').trim() || ubicacionEnUnaLinea(detalle),
        ubicacion_detalle: detalle,
        extracto_literal: String(h.extracto_literal ?? ''),
        descripcion: sinDeclararNulidad(String(h.descripcion ?? ''), regimen),
        recomendacion: sinDeclararNulidad(String(h.recomendacion ?? ''), regimen),
        ...(solicitud ? { solicitud } : {}),
        terminos_clave: (Array.isArray(h.terminos_clave) ? h.terminos_clave : [])
          .filter((t): t is string => typeof t === 'string')
          .map((t) => t.replace(/["«»']/g, '').trim())
          .filter((t) => t.length >= 3 && t.split(/\s+/).length <= 5)
          .slice(0, 4),
        fundamento_normativo: Array.isArray(h.fundamento_normativo)
          ? fundamentoComprobado(
              (h.fundamento_normativo as Array<{ norma: string; articulo?: string }>).filter((f) => f && typeof f.norma === 'string'),
              regimen,
            )
          : [],
      };
    })
    // La conformidad y el pago se completan después (César, 01/12/2026).
    .filter((h) => !soloFaltaDetalle(h.control, h.titulo) && !confundeLosDiasDePago(h));
  const tipo = crudo.tipo_documento;
  return {
    tipo_documento: tipo === 'EETT' || tipo === 'MIXTO' ? tipo : 'TDR',
    objeto_inferido: String(crudo.objeto_inferido ?? ''),
    denominacion: typeof crudo.denominacion === 'string' ? crudo.denominacion.replace(/\s+/g, ' ').trim().slice(0, 400) : '',
    stats: contar(hallazgos),
    hallazgos,
  };
}

/**
 * El auditor no tiene la lista de lo exigible ni sabe qué quedó sin leer.
 * Caso: los términos de referencia del CPA 008-2026 están escaneados
 * (páginas 28 a 46) y reportaba su «omisión total» como crítica
 * (01/12/2026).
 */
export function sinOmisiones(a: AuditoriaDeRequerimiento): AuditoriaDeRequerimiento {
  const hallazgos = a.hallazgos.filter((h) => !h.extracto_literal.trim().toLowerCase().startsWith('(omisi'));
  return { ...a, hallazgos, stats: contar(hallazgos) };
}

/**
 * ¿Es un servicio? Un TDR lo es; una consultoría de obra o una obra no
 * (ahí las obras similares son lo correcto), ni unas especificaciones
 * técnicas de bienes.
 */
function esServicio(a: AuditoriaDeRequerimiento, texto: string): boolean {
  const objeto = `${a.objeto_inferido} ${texto.slice(0, 4000)}`.toLowerCase();
  if (/consultor[ií]a\s+de\s+obras?|supervisi[óo]n\s+de\s+(?:la\s+)?obra|expediente\s+t[ée]cnico\s+de\s+obra|ejecuci[óo]n\s+de\s+(?:la\s+)?obra\b(?![^.]{0,60}similar)/.test(objeto.slice(0, 600))) {
    return false;
  }
  if (a.tipo_documento === 'EETT') return /\bservicio/.test(objeto.slice(0, 600));
  return true;
}

/**
 * ¿Se contrata un bien? Unas especificaciones técnicas, o un documento
 * cuyo objeto es una adquisición o un suministro, y no un servicio ni una
 * obra.
 */
export function esBien(a: Pick<AuditoriaDeRequerimiento, 'tipo_documento' | 'objeto_inferido'>, texto: string): boolean {
  if (a.tipo_documento === 'TDR') return false;
  const objeto = `${a.objeto_inferido ?? ''} ${texto.slice(0, 3000)}`.toLowerCase();
  if (/consultor[ií]a|ejecuci[óo]n\s+de\s+(?:la\s+)?obra|\bservicio\s+de\b|contrataci[óo]n\s+del\s+servicio/.test((a.objeto_inferido ?? '').toLowerCase())) return false;
  return a.tipo_documento === 'EETT' || /adquisici[óo]n|suministro|\bbienes\b|especificaciones\s+t[ée]cnicas/.test(objeto);
}

export const contar = (hs: HallazgoDeAuditoria[]) => ({
  criticos: hs.filter((h) => h.severidad === 'critico').length,
  altos: hs.filter((h) => h.severidad === 'alto').length,
  medios: hs.filter((h) => h.severidad === 'medio').length,
  bajos: hs.filter((h) => h.severidad === 'bajo').length,
});

const ORDEN = { critico: 0, alto: 1, medio: 2, bajo: 3 } as const;

/** «literal i) … ; numeral 55.3 … ; bases estándar …» → filas de fundamento. */
function filasDeNorma(norma: string): Array<{ norma: string; articulo?: string }> {
  return norma
    .split(/\s*;\s*/)
    .filter(Boolean)
    .map((t) => ({ norma: t }));
}

export async function reforzarAuditoria(
  cliente: SupabaseClient,
  texto: string,
  auditoria: AuditoriaDeRequerimiento,
  alUsar?: (uso: { entrada: number; salida: number }) => void,
  /** Cuánto puede tardar todo; al acabarse queda con las fuentes que tenga. */
  limiteMs = 90_000,
): Promise<AuditoriaDeRequerimiento> {
  const fin = Date.now() + limiteMs;
  let hallazgos = (auditoria.hallazgos ?? []).filter((h) => !topeSinCuantia(h, texto) && !niegaLaModalidadDePago(h));

  // Los dos controles propios que siguen son de las bases y los requisitos
  // de calificación: no se aplican a los contratos menores, que se evalúan
  // con reglas propias (César, respuesta 2).
  const menor = auditoria.regimen === 'menor_8uit';

  // 1. Obras como servicios similares: control propio.
  if (!menor && esServicio(auditoria, texto)) {
    const encontradas = obrasComoSimilares(texto);
    if (encontradas.length > 0) {
      const precedentes = await precedentesEnLaBiblioteca(cliente).catch(() => []);
      const conDirectiva = precedentes.some((p) => /8067-2026|7146-2026/.test(p.numero));
      const norma = conDirectiva
        ? NORMA_OBRAS_COMO_SIMILARES
        : NORMA_OBRAS_COMO_SIMILARES.replace(/; numeral 6 de la Directiva[^;]*$/, '');
      const nuevos: HallazgoDeAuditoria[] = encontradas.map((o, i) => ({
        id: `obras_como_servicios_similares_${i + 1}`,
        origen: 'control',
        control: '6.1.2',
        categoria: 'experiencia_restrictiva',
        severidad: 'critico',
        titulo: 'Se admiten obras como servicios similares en una contratación de servicios',
        ubicacion: 'Definición de servicios similares (experiencia del postor en la especialidad)',
        extracto_literal: o.frase.length > 600 ? `${o.frase.slice(0, 600)}…` : o.frase,
        descripcion: analisisObrasComoSimilares(o, precedentes),
        recomendacion:
          'Retirar la ejecución de obras de la definición de servicios similares y definirlos como servicios de la misma naturaleza que el objeto, acreditables con contratos u órdenes de servicio y su conformidad o constancia de prestación, o con comprobantes de pago, conforme a las bases estándar de servicios.',
        // En el orden de César: Ley, Reglamento, bases estándar, Tribunal,
        // OECE; la directiva, con «lo demás», al final.
        fundamento_normativo: [
          ...filasDeNorma(norma).filter((f) => !/directiva/i.test(f.norma)),
          ...precedentes.map((p) => ({ norma: p.numero, articulo: `${NOMBRE_DE_FUENTE[p.tipo]}: ${p.criterio}` })),
          ...filasDeNorma(norma).filter((f) => /directiva/i.test(f.norma)),
        ],
      }));
      // Lo que el auditor dijera sobre esa misma frase lo reemplaza el control.
      hallazgos = hallazgos.filter(
        (h) =>
          !(/\bobras?\b/i.test(`${h.titulo} ${h.extracto_literal}`) &&
            encontradas.some((o) => o.frase.includes(h.extracto_literal.slice(0, 50)) || h.extracto_literal.includes(o.expresion))),
      );
      hallazgos = [...nuevos, ...hallazgos];
    }
  }

  // 1b. Disponibilidad o stock del bien exigido para calificar o admitir
  // (documento 15 de César): control propio, como el de obras.
  if (!menor && esBien(auditoria, texto)) {
    const plano = aplanarBases(texto);
    const encontradas = disponibilidadDelBien(plano);
    if (encontradas.length > 0) {
      const precedentes = await precedentesDeDisponibilidad(cliente).catch(() => []);
      const nuevos: HallazgoDeAuditoria[] = encontradas.map((d, i) => ({
        id: `disponibilidad_del_bien_${i + 1}`,
        origen: 'control',
        categoria: 'requisito_no_previsto',
        severidad: 'critico',
        titulo:
          d.donde === 'calificacion'
            ? `Se exige acreditar la disponibilidad del bien como requisito de calificación («${d.requisito}»)`
            : 'Se exige acreditar la disponibilidad o el stock del bien para admitir la oferta',
        ubicacion: [
          d.numeral ? `Numeral ${d.numeral}` : '',
          d.literal ? `literal ${d.literal}` : '',
          d.donde === 'calificacion' ? `requisito de calificación «${d.requisito}»` : 'documentos para la admisión de la oferta',
        ]
          .filter(Boolean)
          .join(', '),
        extracto_literal: d.frase.length > 600 ? `${d.frase.slice(0, 600)}…` : d.frase,
        descripcion: analisisDeDisponibilidad(d, precedentes),
        recomendacion: correccionDeDisponibilidad(d),
        fundamento_normativo: [
          ...filasDeNorma(normaDeDisponibilidad(d)),
          ...precedentes.map((p) => ({ norma: p.numero, articulo: `${NOMBRE_DE_FUENTE[p.tipo]}: ${p.criterio}` })),
        ],
      }));
      // Lo que el auditor dijera sobre ese mismo requisito lo reemplaza el control.
      const tramos = encontradas.map((d) => plano.slice(d.inicio, d.hasta));
      hallazgos = hallazgos.filter(
        (h) =>
          !(TEMA_DISPONIBILIDAD.test(`${h.titulo} ${h.extracto_literal} ${h.descripcion}`) &&
            tramos.some((t) => {
              const cita = h.extracto_literal.replace(/\s+/g, ' ').replace(/…$/, '').trim().slice(0, 60);
              return cita.length >= 20 && t.includes(cita);
            })),
      );
      hallazgos = [...nuevos, ...hallazgos];
    }
  }

  // 1c. Los repetidos, antes de buscarles precedentes dos veces.
  hallazgos = await juntarRepetidos(hallazgos, { alUsar, limiteMs: Math.max(1, Math.min(15_000, (fin - Date.now()) / 3)) }).catch((e) => {
    console.error('[tdr-audit] no se juntaron los repetidos:', (e as Error).message);
    return hallazgos;
  });
  // Los más graves, primero: son los que alcanzan si falta tiempo.
  hallazgos.sort((a, b) => ORDEN[a.severidad] - ORDEN[b.severidad]);

  // 2. La biblioteca para cada hallazgo, con los criterios que se
  // contradigan (César, respuesta 3).
  const opuestos = new Map<string, Discrepancia[]>();
  const fuentes = await fundamentarConLaBiblioteca(
    cliente,
    hallazgos
      // También los que ya traen precedentes del juez: aquí se busca con el
      // hallazgo mismo y puede aparecer un criterio contrario.
      .filter((h) => !h.sin_precedentes && !h.id.startsWith('obras_como_servicios_similares'))
      .map((h) => ({
        id: h.id,
        titulo: h.titulo,
        texto: h.extracto_literal,
        analisis: h.descripcion,
        norma: (h.fundamento_normativo ?? []).map((f) => f.norma).join('; '),
        claves: h.terminos_clave,
      })),
    {
      contexto: `${auditoria.objeto_inferido}${menor ? '. ES UN CONTRATO MENOR (≤ 8 UIT), sin procedimiento de selección: un precedente de un procedimiento solo sirve si su criterio no depende de las bases, la calificación ni la selección. Del Reglamento, solo los artículos 144, 145, 226 a 229 y 330.' : ''}`,
      alUsar,
      exigirCita: true,
      insistir: true,
      alDiscrepar: (id, d) => opuestos.set(id, [...(opuestos.get(id) ?? []), d]),
      limiteMs: Math.max(1, fin - Date.now() - 3_000),
    },
  ).catch(() => new Map<string, FuenteCitada[]>());
  for (const h of hallazgos) {
    const opuestas = unirDiscrepancias(h.discrepancias, opuestos.get(h.id));
    if (opuestas.length) h.discrepancias = opuestas;
    // En un contrato menor solo valen los artículos de su lista.
    const fs = (fuentes.get(h.id) ?? []).filter(
      (f) => !menor || (f.tipo !== 'ley' && f.tipo !== 'reglamento') || citaComprobada(f.numero, 'menor_8uit'),
    );
    if (fs.length === 0) continue;
    const ya = new Set((h.fundamento_normativo ?? []).map((f) => f.norma.toLowerCase()));
    const nuevas = fs
      .filter((f) => !ya.has(f.numero.toLowerCase()))
      .map((f) => ({
        norma: f.numero,
        articulo: `${NOMBRE_DE_FUENTE[f.tipo]}: ${f.criterio}`,
      }));
    h.fundamento_normativo = [...(h.fundamento_normativo ?? []), ...nuevas];
  }

  // 3. Que se vea cuáles son de la Ley N° 30225.
  const todas = [...hallazgos.flatMap((h) => h.discrepancias ?? []), ...(auditoria.controles ?? []).flatMap((c) => c.discrepancias ?? [])];
  await advertirRegimenAnterior(cliente, hallazgos, todas).catch((e) => {
    console.error('[tdr-audit] no se advirtió el régimen anterior:', (e as Error).message);
  });

  // 4. Si el criterio que se aplica permite lo observado, la observación se
  // muestra para que la revise el especialista, pero no como grave.
  for (const h of hallazgos) {
    if (!h.discrepancias?.length) continue;
    h.discrepancias = h.discrepancias.map(revisarAplicable);
    if (!h.discrepancias.some(permiteLoObservado)) continue;
    if (ORDEN[h.severidad] < ORDEN.medio) h.severidad = 'medio';
    delete h.posible_nulidad;
  }
  const controles = auditoria.controles?.map((c) => (c.discrepancias ? { ...c, discrepancias: c.discrepancias.map(revisarAplicable) } : c));

  hallazgos.sort((a, b) => ORDEN[a.severidad] - ORDEN[b.severidad]);
  return {
    ...auditoria,
    hallazgos,
    stats: contar(hallazgos),
    // Los controles propios también observan: se vuelven a cerrar los estados.
    ...(controles ? { controles: cerrarEstados(controles, hallazgos) } : {}),
  };
}
