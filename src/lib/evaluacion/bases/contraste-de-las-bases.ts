/**
 * El contraste por tema con la biblioteca (Fase 1), aplicado a las bases.
 *
 * POR QUÉ (reunión con César del 27/11/2026)
 *
 * La revisión de las bases es por capítulo, contra el estándar y su lista
 * de comprobación, y la biblioteca solo llegaba después, a sustentar lo que
 * la revisión ya había observado. El Capítulo III de las bases es el
 * requerimiento: el mismo contraste tema por tema del evaluador de
 * requerimientos (`requerimiento/contrastar.ts`) corre sobre él, en
 * paralelo con la revisión, y:
 *   · si observa lo mismo que la revisión, a la observación de la revisión
 *     se le suman sus precedentes (y la severidad mayor de las dos);
 *   · si observa algo que la revisión no vio, entra como hallazgo nuevo.
 * Numeral, literal y página salen del texto de las bases, como en la
 * revisión (`ubicarEnCapitulo`).
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { evaluarIndice } from '@/lib/evaluacion/requerimiento/evaluar-indice';
import { cerrarEstados, type ResultadoDelControl } from '@/lib/evaluacion/requerimiento/indice-maestro';
import { juntarRepetidos } from '@/lib/evaluacion/requerimiento/depurar';
import { leerEnConjunto } from '@/lib/evaluacion/requerimiento/lectura-de-conjunto';
import { contrastarConFichas } from '@/lib/evaluacion/requerimiento/fichas-del-objeto';
import type { ObjetoDeContratacion } from '@/lib/evaluacion/requerimiento/comprobaciones';
import type { HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import type { CapituloDeLasBases } from './capitulos';
import type { HallazgoBases, TipoHallazgoBases } from './tipos';
import { ubicarEnCapitulo, type PaginasDeLasBases } from './ubicacion';
import { mismoHallazgo } from './revision';

const ESTANDARES_DE_BIENES = new Set(['be-1', 'be-2', 'be-3', 'be-4']);
const DE_OBRAS = new Set(['be-5', 'be-6']);
const DE_CONSULTORIA_DE_OBRAS = new Set(['be-7', 'be-12', 'be-13']);
const DE_SERVICIOS = new Set(['be-8', 'be-9', 'be-10', 'be-11', 'be-14', 'be-15', 'be-16']);

export function objetoDelEstandar(estandarId: string, contrataUnBien: boolean): ObjetoDeContratacion {
  if (ESTANDARES_DE_BIENES.has(estandarId)) return 'bienes';
  if (DE_OBRAS.has(estandarId)) return 'obras';
  if (DE_CONSULTORIA_DE_OBRAS.has(estandarId)) return 'consultoria_obras';
  if (DE_SERVICIOS.has(estandarId)) return 'servicios';
  return contrataUnBien ? 'bienes' : 'servicios';
}

const TIPO_POR_TEMA: Record<string, TipoHallazgoBases> = {
  direccionamiento_marca: 'restriccion_injustificada',
  experiencia_restrictiva: 'restriccion_injustificada',
  personal_desproporcionado: 'restriccion_injustificada',
  equipamiento_restrictivo: 'restriccion_injustificada',
  requisito_no_previsto: 'exigencia_no_prevista',
};

function comoHallazgoDeBases(h: HallazgoDeAuditoria, c: CapituloDeLasBases, paginas?: PaginasDeLasBases): HallazgoBases {
  const omision = !!h.omision || h.extracto_literal.startsWith('(omisión)');
  const enLasBases = omision ? '' : h.extracto_literal.replace(/…$/, '').trim();
  // El posible vicio de nulidad del documento 18 va en el análisis: se
  // advierte, no se declara (la decisión es de la autoridad competente).
  const nulidad = h.posible_nulidad
    ? ` Posible vicio de nulidad: ${h.posible_nulidad.disposicion} — acto afectado: ${h.posible_nulidad.acto}; ${h.posible_nulidad.incidencia}`
    : '';
  const base: HallazgoBases = {
    id: `tema-${h.id.replace(/^(?:tema|indice)_/, '').replace(/_/g, '-')}`,
    ...(h.control ? { control: h.control } : {}),
    terminosClave: h.terminos_clave,
    tipo: omision ? 'omision' : TIPO_POR_TEMA[h.categoria] ?? (h.categoria === 'otro' ? 'exigencia_no_prevista' : 'inconsistencia'),
    severidad: h.severidad,
    titulo: h.titulo,
    seccion: 'Específica',
    capitulo: `${c.rotulo} — ${c.titulo}`,
    numeral: '',
    enLasBases,
    analisis: h.descripcion + (h.competencia ? ` ${h.competencia}` : '') + nulidad,
    norma: (h.fundamento_normativo ?? [])
      .filter((f) => !f.articulo)
      .map((f) => f.norma)
      .join('; '),
    fuentes: h.fuentes ?? [],
    paraElProveedor: { tipo: h.tipo === 'consulta' || (omision && h.severidad !== 'critico') ? 'consulta' : 'observacion', solicitud: h.recomendacion },
    paraLaEntidad: h.recomendacion,
    origen: 'revision',
    avisos: [],
  };
  if (enLasBases) {
    const u = ubicarEnCapitulo({ hallazgo: { ...base, literal: '' }, capitulo: c.bases, desde: c.desde, paginas });
    base.numeral = u.numeral;
    base.literal = u.literal;
    if (u.pagina) base.pagina = u.pagina;
    if (u.paginaArchivo) base.paginaArchivo = u.paginaArchivo;
  }
  return base;
}

/** Las bases no tienen una lista de consultas aparte: entra como hallazgo leve que se formula como consulta. */
const consultaParaLasBases = (h: HallazgoDeAuditoria): HallazgoDeAuditoria => ({
  ...h,
  recomendacion:
    'Se consulta al comité si lo que se contrata está en una ficha de homologación, en una ficha técnica o en un catálogo electrónico vigente. Si lo está, adecuar el requerimiento a esa ficha; si no, dejar constancia de la diferencia.',
  fundamento_normativo: [{ norma: 'Numeral 44.9 del artículo 44 del Reglamento de la Ley N° 32069' }],
});

/** El capítulo del requerimiento: «Capítulo III — Requerimiento», o el que lo diga. */
export function capituloDelRequerimiento(capitulos: CapituloDeLasBases[]): CapituloDeLasBases | undefined {
  return capitulos.find((c) => /requerimiento/i.test(c.titulo)) ?? capitulos.find((c) => c.numero === 3);
}

/**
 * El Capítulo III con los 60 controles del índice maestro (documento 18 de
 * César), como la evaluación de requerimientos. César, 07/12/2026: el
 * documento 18 «es para la funcionalidad de evaluación de bases». Antes
 * corrían aquí los 11 temas del contraste (`contrastar.ts`), que no decían
 * qué estaba conforme ni qué no se pudo comprobar.
 */
export async function contrastarLasBases(args: {
  cliente: SupabaseClient;
  capitulo: CapituloDeLasBases;
  objeto: ObjetoDeContratacion;
  paginas?: PaginasDeLasBases;
  alUsar?: (u: { entrada: number; salida: number }) => void;
  /** Los demás capítulos: lo que regulan no es una omisión del requerimiento. */
  resto?: string;
  /** Las páginas de este capítulo que no se pudieron leer. */
  ilegibles?: number[];
  transcritas?: number[];
  limiteMs?: number;
}): Promise<{ hallazgos: HallazgoBases[]; temas: number; controles: ResultadoDelControl[] }> {
  // El documento 31 de César (22/12/2026) pide lo mismo para el requerimiento
  // y para las bases: el Capítulo III también se lee entero (contradicciones,
  // finalidad, necesidad, ciclo de vida, software, pluralidad) y se busca en
  // las fichas. Si falla, quedan los 60 controles.
  const ctx = { regimen: 'seleccion' as const, objeto: args.objeto, conPaginas: false };
  const fin = args.limiteMs === undefined ? undefined : Date.now() + args.limiteMs;
  const conjunto = leerEnConjunto(
    args.capitulo.bases,
    { ...ctx, ilegibles: args.ilegibles, transcritas: args.transcritas, enBases: true },
    { alUsar: args.alUsar, limiteMs: args.limiteMs },
  )
    .then(async (c) => {
      const fichas = await contrastarConFichas(c.nombres, args.capitulo.bases, {
        ...ctx,
        limiteMs: Math.min(45_000, fin === undefined ? 45_000 : fin - Date.now()),
        alUsar: args.alUsar,
      }).catch(() => ({ hallazgos: [], consultas: [] }));
      return [...c.hallazgos, ...fichas.hallazgos, ...fichas.consultas.map(consultaParaLasBases)];
    })
    .catch((e) => {
      console.error('[bases] la lectura de conjunto del Capítulo III falló:', (e as Error).message);
      return [] as HallazgoDeAuditoria[];
    });
  const r = await evaluarIndice(
    args.cliente,
    args.capitulo.bases,
    { regimen: 'seleccion', objeto: args.objeto, conPaginas: false, ilegibles: args.ilegibles, transcritas: args.transcritas, enBases: true },
    { alUsar: args.alUsar, resto: args.resto, limiteMs: args.limiteMs },
  );
  // Grupos distintos ven a veces el mismo defecto: en el CPA 008-2026, la
  // ubicación del taller salía tres veces (07/12/2026). Se juntan como en
  // la evaluación de requerimientos; el que queda recuerda los otros
  // controles en `tambien`.
  // La consulta de las fichas no cita nada: no se compara con las demás.
  const delConjunto = await conjunto;
  const todos = [...r.hallazgos, ...delConjunto.filter((h) => h.tipo !== 'consulta')];
  const consultas = delConjunto.filter((h) => h.tipo === 'consulta');
  const hallazgos = await juntarRepetidos(todos, { alUsar: args.alUsar, limiteMs: 15_000 }).catch((e) => {
    console.error('[bases] no se juntaron los repetidos del índice:', (e as Error).message);
    return todos;
  });
  return {
    hallazgos: [...hallazgos, ...consultas].map((h) => comoHallazgoDeBases(h, args.capitulo, args.paginas)),
    temas: r.cobertura.filter((c) => !c.error).length,
    // Cada control con su estado final: observado u omitido si tiene una
    // observación, aunque luego se junte con la de la revisión.
    controles: sinDocumentosAjenos(cerrarEstados(r.controles, hallazgos)),
  };
}

/**
 * Documentos que no forman parte de la evaluación de bases. César,
 * 10/12/2026 (respuesta 5): no se van a subir. Un control que solo se
 * comprueba con ellos no queda «No verificable» esperando algo que no
 * llegará: pasa a «No aplica» y dice con qué se comprueba.
 */
const AJENOS_A_LAS_BASES =
  /estrategia\s+de\s+(?:la\s+)?contrataci[óo]n|(?:evidencias?|indagaci[óo]n|estudio)\s+de\s+mercado|pliego\s+(?:absolutorio|de\s+absoluci[óo]n)|absoluci[óo]n\s+de\s+consultas/i;

export function sinDocumentosAjenos(controles: ResultadoDelControl[]): ResultadoDelControl[] {
  return controles.map((c) => {
    if (c.estado !== 'no_verificable' || !c.falta) return c;
    const partes = c.falta.split(/\s*;\s*/).filter(Boolean);
    const propias = partes.filter((p) => !AJENOS_A_LAS_BASES.test(p));
    if (propias.length === partes.length) return c;
    if (propias.length) return { ...c, falta: propias.join('; ') };
    const { falta, ...resto } = c;
    return {
      ...resto,
      estado: 'no_corresponde',
      motivo: `Se comprueba con ${falta}, que no forma parte de la evaluación de bases.`,
    };
  });
}

/**
 * Lo del contraste se suma a la revisión: si es el mismo punto, la
 * observación de la revisión (que trae el cotejo con el estándar) se queda
 * y recibe los precedentes; si no, entra como hallazgo propio.
 */
export function sumarAlaRevision(revision: HallazgoBases[], delContraste: HallazgoBases[]): HallazgoBases[] {
  const PESO = { critico: 0, alto: 1, medio: 2, bajo: 3 } as const;
  const deLaRevision = revision.map((h) => ({ ...h }));
  const nuevos: HallazgoBases[] = [];
  for (const t of delContraste) {
    // Solo contra la revisión: dos temas del contraste nunca son el mismo
    // punto. Una omisión no tiene cita: se junta solo con otra omisión del
    // mismo tema (la prueba juntaba «conformidad» con «forma de pago» por
    // el parecido de sus títulos).
    const igual = deLaRevision.find((h) =>
      t.enLasBases
        ? mismoHallazgo(h, t)
        : h.tipo === 'omision' && !!h.terminosClave?.some((k) => t.terminosClave?.includes(k)),
    );
    if (!igual) {
      nuevos.push(t);
      continue;
    }
    if (t.fuentes?.length) {
      const ya = new Set((igual.fuentes ?? []).map((f) => f.numero));
      igual.fuentes = [...(igual.fuentes ?? []), ...t.fuentes.filter((f) => !ya.has(f.numero))];
    }
    if (PESO[t.severidad] < PESO[igual.severidad]) igual.severidad = t.severidad;
  }
  return [...deLaRevision, ...nuevos];
}
