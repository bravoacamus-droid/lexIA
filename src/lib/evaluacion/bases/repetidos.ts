/**
 * Juntar las observaciones repetidas de una evaluación de bases.
 *
 * POR QUÉ (prueba con las bases de obras, 07/12/2026)
 *
 * El Capítulo III lo revisan dos lecturas que no se ven entre sí: la
 * revisión del capítulo contra el estándar (`revision.ts`) y los 60
 * controles del documento 18 (`contraste-de-las-bases.ts`). `sumarAlaRevision`
 * junta lo que cita el mismo texto, pero se escapaban dos redacciones del
 * mismo defecto: «Contradicción en la modalidad de pago» y «Contradicción
 * entre la modalidad de pago a suma alzada y el sistema de precios
 * unitarios», las dos en el numeral 3.3.6, página 33.
 *
 * Se usa el mismo criterio que en la evaluación de requerimientos
 * (`requerimiento/depurar.ts`): el código decide qué parejas se preguntan
 * (misma cita, mismo lugar, o títulos parecidos en la misma página) y el
 * modelo rápido solo dice si son el mismo defecto. Ante la duda, son
 * distintas.
 *
 * Solo entran las observaciones del modelo. La Sección General (cotejo) y
 * los controles propios (reglas fijas, obras como similares,
 * disponibilidad) ya cubren su tramo y no se juntan.
 */
import type { HallazgoDeAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { parejasIguales, parejasPosibles } from '@/lib/evaluacion/requerimiento/depurar';
import type { HallazgoBases } from './tipos';

const plano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const PESO = { critico: 0, alto: 1, medio: 2, bajo: 3 } as const;

/** La forma que lee `parejasPosibles`. */
function comoDeAuditoria(h: HallazgoBases): HallazgoDeAuditoria {
  return {
    id: h.id,
    categoria: 'otro',
    ...(h.control ? { control: h.control } : {}),
    severidad: h.severidad,
    titulo: h.titulo,
    ubicacion: '',
    ubicacion_detalle: { pagina: h.pagina ?? '', capitulo: h.capitulo, numeral: h.numeral, literal: h.literal ?? '' },
    extracto_literal: h.tipo === 'omision' || !h.enLasBases ? `(omisión) ${h.titulo}` : h.enLasBases,
    descripcion: h.analisis,
    recomendacion: h.paraLaEntidad || h.paraElProveedor.solicitud,
  };
}

/**
 * Junta `b` en `a`: queda el mejor sustentado, con la severidad mayor, los
 * precedentes de los dos y el control del índice si alguno lo tiene.
 */
function unir(a: HallazgoBases, b: HallazgoBases): HallazgoBases {
  const puntos = (h: HallazgoBases) => (h.fuentes?.length ?? 0) * 10 + (h.enElEstandar ? 5 : 0) + (3 - PESO[h.severidad]);
  const [queda, sale] = puntos(b) > puntos(a) ? [b, a] : [a, b];
  const ya = new Set((queda.fuentes ?? []).map((f) => f.numero));
  const fuentes = [...(queda.fuentes ?? []), ...(sale.fuentes ?? []).filter((f) => !ya.has(f.numero))];
  const claves = [...new Set([...(queda.terminosClave ?? []), ...(sale.terminosClave ?? [])])];
  return {
    ...queda,
    severidad: PESO[sale.severidad] < PESO[queda.severidad] ? sale.severidad : queda.severidad,
    ...(queda.control || sale.control ? { control: queda.control ?? sale.control } : {}),
    ...(queda.enElEstandar || sale.enElEstandar ? { enElEstandar: queda.enElEstandar ?? sale.enElEstandar } : {}),
    ...(fuentes.length ? { fuentes } : {}),
    ...(claves.length ? { terminosClave: claves } : {}),
  };
}

/** Las partes que cita una contradicción: «cinco días calendario… en un plazo de CINCO días hábiles…». */
const partesCitadas = (cita: string) =>
  cita
    .split(/\.{3}|…|\[|\]| · /)
    .map(plano)
    .filter((x) => x.length >= 45);

/**
 * Una contradicción que cita todas las versiones de una regla incluye a las
 * que citan solo una de ellas.
 *
 * En unas bases de Vaso de Leche, el plazo de entrega salía tres veces:
 * frente al contrato, frente a la orden de compra y una tercera con las
 * tres versiones juntas (14/12/2026). Esto no necesita al modelo: la cita
 * de una está dentro de la otra. Queda la que cita todas.
 */
export function juntarContradicciones(hallazgos: HallazgoBases[]): HallazgoBases[] {
  const lista: Array<HallazgoBases | null> = [...hallazgos];
  const esContradiccion = (h: HallazgoBases) => h.origen === 'revision' && h.tipo === 'inconsistencia';
  for (let i = 0; i < lista.length; i++) {
    const a = lista[i];
    if (!a || !esContradiccion(a)) continue;
    const partes = partesCitadas(a.enLasBases);
    if (partes.length < 2) continue;
    for (let j = 0; j < lista.length; j++) {
      const b = lista[j];
      if (j === i || !b || !esContradiccion(b) || partesCitadas(b.enLasBases).length > 1) continue;
      const cita = plano(b.enLasBases);
      if (!partes.some((x) => cita.includes(x))) continue;
      const junto = unir(lista[i]!, b);
      lista[i] = { ...junto, ...a, severidad: junto.severidad, ...(junto.fuentes ? { fuentes: junto.fuentes } : {}), ...(junto.control ? { control: junto.control } : {}), ...(junto.terminosClave ? { terminosClave: junto.terminosClave } : {}) };
      lista[j] = null;
    }
  }
  return lista.filter((h): h is HallazgoBases => h !== null);
}

export async function juntarRepetidosDeLasBases(
  hallazgos: HallazgoBases[],
  opciones: { limiteMs?: number; alUsar?: (u: { entrada: number; salida: number }) => void } = {},
): Promise<HallazgoBases[]> {
  hallazgos = juntarContradicciones(hallazgos);
  const delModelo = hallazgosDelModelo(hallazgos);
  if (delModelo.length < 2) return hallazgos;
  const iguales = await parejasIguales(
    delModelo.map(({ h }) => comoDeAuditoria(h)),
    opciones,
  );
  return juntarParejas(hallazgos, iguales);
}

/** Las observaciones del modelo, con su posición en la lista completa. */
const hallazgosDelModelo = (hallazgos: HallazgoBases[]) => hallazgos.map((h, i) => ({ h, i })).filter(({ h }) => h.origen === 'revision');

/** Las parejas que se preguntarían al modelo (para las pruebas). */
export function parejasPorPreguntar(hallazgos: HallazgoBases[]): Array<[number, number]> {
  const delModelo = hallazgosDelModelo(hallazgos);
  return parejasPosibles(delModelo.map(({ h }) => comoDeAuditoria(h))).map(([a, b]) => [delModelo[a].i, delModelo[b].i]);
}

/**
 * Junta las parejas iguales. Cada pareja apunta a posiciones entre las
 * observaciones del modelo, en su orden; se juntan en cadena.
 */
export function juntarParejas(hallazgos: HallazgoBases[], iguales: Array<[number, number]>): HallazgoBases[] {
  if (iguales.length === 0) return hallazgos;
  const delModelo = hallazgosDelModelo(hallazgos);
  const lista: Array<HallazgoBases | null> = hallazgos.map((h) => ({ ...h }));
  const destino = new Map<number, number>();
  const raiz = (i: number): number => (destino.has(i) ? raiz(destino.get(i)!) : i);
  for (const [x, y] of iguales) {
    const i = raiz(delModelo[x].i);
    const j = raiz(delModelo[y].i);
    if (i === j || !lista[i] || !lista[j]) continue;
    lista[i] = unir(lista[i]!, lista[j]!);
    lista[j] = null;
    destino.set(j, i);
  }
  return lista.filter((h): h is HallazgoBases => h !== null);
}
