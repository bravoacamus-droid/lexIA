/**
 * Los artículos que A-LexIA puede citar en la evaluación del requerimiento.
 *
 * POR QUÉ (prueba con el CPA 008-2026, 01/12/2026)
 *
 * El modelo citaba con soltura «Ley N° 32069, artículo 20 (Formulación del
 * Requerimiento)» —ese artículo trata de Perú Compras— o «artículo 49 del
 * Reglamento», que eran los requisitos de calificación del Reglamento
 * ANTERIOR: lo copiaba de precedentes de la Ley N° 30225. Pedirle «solo si
 * estás seguro» no basta. Aquí va la lista de los artículos del índice
 * maestro, comprobados uno a uno en el texto consolidado de la biblioteca
 * (con el D.S. N° 001-2026-EF). Uno fuera de la lista no se muestra: queda
 * la norma sin artículo, y la biblioteca agrega después el que encuentre
 * en un fragmento (`fundamentarConLaBiblioteca`, que ya lo comprueba).
 *
 * Los precedentes no amplían la lista, por lo dicho arriba.
 *
 * Los contratos menores tienen la suya: se evalúan con reglas propias
 * (respuesta 2 de César, diciembre de 2026). El artículo 44 o el 119 del
 * Reglamento no se citan en ellos.
 */
import type { Regimen } from './comprobaciones';

const LISTAS: Record<Regimen, { ley: Set<number>; reglamento: Set<number> }> = {
  seleccion: {
    ley: new Set([46, 61, 66, 67, 69, 70]),
    reglamento: new Set([
      44, 72, 119, 120, 121, 129, 130, 131, 136, 137, 144, 154, 156, 157, 158, 159, 161, 162, 163, 178, 204, 205, 209, 213, 215, 332, 346,
    ]),
  },
  menor_8uit: {
    ley: new Set([34, 46, 60, 67, 69, 81]),
    // 24: excepción del RNP hasta 1 UIT. 120: solo si el contrato menor
    // remite a su fórmula. 145.2: garantía del pago anticipado.
    reglamento: new Set([24, 120, 144, 145, 226, 227, 228, 229, 330]),
  },
};

/** Las reglas generales del requerimiento, para dárselas al modelo. */
export const MARCO_GENERAL = [
  'Numeral 46.1 del artículo 46 de la Ley: el requerimiento identifica la finalidad pública y los objetivos de la contratación.',
  'Numeral 46.3 del artículo 46 de la Ley: permite el acceso en condiciones de igualdad, sin obstaculizar la competencia ni direccionar la contratación.',
  'Numeral 46.4 del artículo 46 de la Ley: se formula de manera clara y objetiva, preferentemente en función del desempeño y la funcionalidad.',
  'Numeral 44.2 del artículo 44 del Reglamento: contenido mínimo del requerimiento, de corresponder (alcance y condiciones de ejecución, propuesta de requisitos de calificación, modalidad de pago y sistema de entrega, recursos necesarios y fórmula de reajuste).',
  'Numeral 44.5 del artículo 44 del Reglamento: incluye las normas obligatorias; las normas técnicas voluntarias, solo con el sustento que ahí se exige.',
  'Numeral 44.6 del artículo 44 del Reglamento: sin exigencias desproporcionadas e innecesarias que limiten la concurrencia, ni referencia a procedencia, fabricante, marca, patente, origen o tipo de producción, salvo compatibilización aprobada.',
  'Numeral 44.7 del artículo 44 del Reglamento: la DEC verifica el requerimiento y, de ser el caso, propone mejoras; puede modificarlo durante las actuaciones preparatorias, con la no objeción del área usuaria.',
  'Numeral 72.3 del artículo 72 del Reglamento: tipos de requisitos de calificación (capacidad legal, capacidad técnica y profesional, experiencia del postor, entre otros).',
];

const MARCO_DE_MENORES = [
  'Numeral 46.1 del artículo 46 de la Ley: el requerimiento identifica la finalidad pública y los objetivos de la contratación.',
  'Numeral 46.3 del artículo 46 de la Ley: permite el acceso en condiciones de igualdad, sin obstaculizar la competencia ni direccionar la contratación.',
  'Numeral 46.4 del artículo 46 de la Ley: se formula de manera clara y objetiva, preferentemente en función del desempeño y la funcionalidad.',
  'Numeral 226.1 del artículo 226 del Reglamento: en lo no regulado para los contratos menores, la entidad puede establecer sus procedimientos y condiciones, con transparencia, valor por dinero, simplificación y celeridad.',
  'Numeral 227.1 del artículo 227 del Reglamento: el requerimiento de un contrato menor se elabora conforme al artículo 46 de la Ley, con enfoque de valor por dinero, y la necesidad está en el CMN.',
  'Numeral 227.2 del artículo 227 del Reglamento: la DEC verifica el requerimiento y, de ser el caso, propone mejoras; puede modificarlo, con la no objeción del área usuaria, antes de solicitar cotizaciones.',
  'Numeral 227.5 del artículo 227 del Reglamento: incluye las cláusulas anticorrupción, de solución de controversias y de resolución por incumplimiento; y la de garantías, si hay pago anticipado.',
  'Numeral 228.5 del artículo 228 del Reglamento: si el requerimiento no dice cuándo inicia el plazo, corre desde el día siguiente de notificada la orden o de suscrito el contrato.',
  'Numeral 229.2 del artículo 229 del Reglamento: las penalidades son facultativas y su suma no excede el 10 % del monto del contrato menor.',
  'Numeral 229.3 del artículo 229 del Reglamento: el requerimiento establece las causales de resolución; por incumplimiento, antes se da un plazo de subsanación, salvo que no pueda revertirse.',
  'Numeral 229.4 del artículo 229 del Reglamento: la conformidad se rige por el artículo 144 del Reglamento y el pago por el artículo 67 de la Ley.',
  'Numeral 81.3 del artículo 81 de la Ley: en los contratos menores se pacta la conciliación.',
];

export const marcoGeneral = (regimen: Regimen | null | undefined): string[] => (regimen === 'menor_8uit' ? MARCO_DE_MENORES : MARCO_GENERAL);

type Cuerpo = 'ley' | 'reglamento' | 'otra';

/** «Ley N° 28976» no es la Ley; «Reglamento de la Ley N° 32069» es el Reglamento. */
function cuerpoEn(t: string): Cuerpo | null {
  const m = /reglamento|\bley\b(?:\s*N[.°º]*\s*(\d{5}))?/i.exec(t);
  if (!m) return null;
  if (/^reglamento/i.test(m[0])) {
    const deOtra = /^reglamento\s+de\s+la\s+ley\s*N[.°º]*\s*(\d{5})/i.exec(t.slice(m.index));
    return deOtra && deOtra[1] !== '32069' ? 'otra' : 'reglamento';
  }
  return m[1] && m[1] !== '32069' ? 'otra' : 'ley';
}

interface Cita {
  articulo: number;
  cuerpo: Cuerpo | null;
}

/** Los artículos que nombra un texto, cada uno con su norma. */
export function articulosCitados(t: string): Cita[] {
  const re = /(?:\bart(?:[íi]culos?|s?\.)|\bnumerales?)\s*(\d{1,3}(?:\.\d{1,2})?(?:\s*(?:,|y|e)\s*\d{1,3}(?:\.\d{1,2})?(?![\d]))*)/gi;
  const salida: Cita[] = [];
  for (const m of t.matchAll(re)) {
    const fin = m.index! + m[0].length;
    // La norma suele ir después («artículo 46 de la Ley»); si no, antes
    // («Ley N° 32069, artículo 20»).
    const despues = t.slice(fin, fin + 90).split(/[;.]\s/)[0];
    const antes = t.slice(0, m.index!).split(/[;]\s/).pop() ?? '';
    const ultimaAntes = antes.match(/(?:reglamento(?:\s+de\s+la\s+ley\s*N[.°º]*\s*\d{5})?|\bley\b(?:\s*N[.°º]*\s*\d{5})?)(?!.*(?:reglamento|\bley\b))/i)?.[0] ?? '';
    const cuerpo = cuerpoEn(despues) ?? cuerpoEn(ultimaAntes);
    for (const n of m[1].match(/\d{1,3}(?:\.\d{1,2})?/g) ?? []) salida.push({ articulo: Math.trunc(Number(n)), cuerpo });
  }
  return salida;
}

const comprobada = (c: Cita, regimen: Regimen | null | undefined) =>
  c.cuerpo === 'ley' || c.cuerpo === 'reglamento' ? LISTAS[regimen ?? 'seleccion'][c.cuerpo].has(c.articulo) : false;

/** ¿Nombra al menos un artículo, y todos están en la lista? */
export function citaComprobada(t: string, regimen?: Regimen | null): boolean {
  const citas = articulosCitados(t);
  return citas.length > 0 && citas.every((c) => comprobada(c, regimen)) && !/30225/.test(t);
}

/**
 * La norma tal cual si se puede comprobar o si no da un artículo; si no,
 * la norma sola. Vacío si es de la ley anterior, o de otra norma con un
 * artículo que no se puede comprobar.
 */
export function normaComprobada(t: string, regimen?: Regimen | null): string {
  const norma = t.trim();
  if (!norma || /30225/.test(norma)) return '';
  const citas = articulosCitados(norma);
  if (citas.length === 0 || citas.every((c) => comprobada(c, regimen))) return norma;
  if (citas.some((c) => c.cuerpo === 'otra')) return '';
  return /reglamento/i.test(norma) ? 'Reglamento de la Ley N° 32069' : 'Ley N° 32069';
}

/** Lo mismo para las filas del auditor, que separan la norma del artículo. */
export function fundamentoComprobado(
  filas: Array<{ norma: string; articulo?: string }>,
  regimen?: Regimen | null,
): Array<{ norma: string; articulo?: string }> {
  const vistas = new Set<string>();
  const salida: Array<{ norma: string; articulo?: string }> = [];
  for (const f of filas) {
    const articulo = typeof f.articulo === 'string' ? f.articulo.trim() : '';
    let fila: { norma: string; articulo?: string } | null = null;
    if (articulo) {
      const completo = /art|numeral/i.test(articulo) ? `${articulo} de ${f.norma}` : `artículo ${articulo} de ${f.norma}`;
      if (citaComprobada(completo, regimen) && !/30225/.test(f.norma)) fila = { norma: f.norma.trim(), articulo };
    }
    if (!fila) {
      const norma = normaComprobada(f.norma, regimen);
      if (norma) fila = { norma };
    }
    const clave = fila ? `${fila.norma}|${fila.articulo ?? ''}`.toLowerCase() : '';
    if (fila && !vistas.has(clave)) {
      vistas.add(clave);
      salida.push(fila);
    }
  }
  return salida;
}

const HABLA_DE_NULIDAD = /\bnulidad(?:es)?\b|\b(?:ser|son|es|resultan?|devienen?)(?:\s+en)?\s+nul[oa]s?\b/i;

/**
 * «Es totalmente correcto no mostrar ni invocar un posible vicio de
 * nulidad de contrato durante la etapa de formulación o revisión del
 * requerimiento» (César, 01/12/2026, sobre los contratos menores): aún no
 * hay contrato, y lo que corresponde es ajustar el requerimiento. El aviso
 * ya no se mostraba, pero la palabra podía salir en los textos.
 *
 * Se quita solo la parte que habla de nulidad («…, lo que podría generar la
 * nulidad del contrato»); si no se puede separar, la oración; y si no hay
 * otra, se cambia la expresión, para no perder el problema.
 */
function sinNulidad(t: string): string {
  if (!HABLA_DE_NULIDAD.test(t)) return t;
  const oraciones = t
    // «N° 32069. Además»: termina la oración. «S.A. Empresa» o «art. 46», no.
    .split(/(?<=[a-záéíóúñ0-9)»\]%]\.)\s+(?=[«¿(]?[A-ZÁÉÍÓÚÑ])/)
    .map((o) =>
      HABLA_DE_NULIDAD.test(o)
        ? o.replace(/[,;]\s*(?:lo que|lo cual|con (?:el )?riesgo|pudiendo|generando|y (?:podr[íi]a|puede|genera))\b(?:[^,.;]|\.(?=\d))*\bnulidad\b(?:[^,.;]|\.(?=\d))*/gi, '')
        : o,
    );
  const quedan = oraciones.filter((o) => !HABLA_DE_NULIDAD.test(o));
  if (quedan.length) return quedan.join(' ').trim();
  return oraciones
    .join(' ')
    .replace(/\b(?:vicios?|causal(?:es)?) de nulidad(?: del contrato)?\b/gi, 'incumplimiento de la norma')
    .replace(/\b(?:la|una) (?:posible )?nulidad(?: del contrato)?\b/gi, 'un incumplimiento de la norma')
    .replace(/\bnulidad(?:es)?(?: del contrato)?\b/gi, 'incumplimiento de la norma')
    .replace(/\b(podr[íi]an?|pueden?) (?:ser|resultar|devenir)(?: en)? nul[oa]s?\b/gi, '$1 incumplir la norma')
    .replace(/\b(?:es|resulta|deviene)(?: en)? nul[oa]\b(?: de pleno derecho)?/gi, 'incumple la norma')
    .replace(/\b(?:son|resultan|devienen)(?: en)? nul[oa]s\b(?: de pleno derecho)?/gi, 'incumplen la norma');
}

/**
 * A-LexIA advierte un posible vicio y no declara la nulidad (César, doc
 * 18). Se le pide al modelo, pero a veces escribe «viciando de nulidad las
 * bases»: se pasa a condicional. En un contrato menor ni se menciona.
 */
export function sinDeclararNulidad(t: string, regimen?: Regimen | null): string {
  if (regimen === 'menor_8uit') return sinNulidad(t);
  return t
    .replace(/\bviciando de nulidad\b/gi, 'con un posible vicio de nulidad en')
    .replace(/\b(?:vicia|vician) de nulidad\b/gi, 'podría viciar de nulidad')
    .replace(/\b(?<!podría |podrían |puede |pueden )(?:genera|generan|acarrea|acarrean|produce|producen|causa|causan|ocasiona|ocasionan|determina|determinan)\s+(?:la\s+)?nulidad\b/gi, 'podría generar la nulidad')
    .replace(/\b(?:es|resulta|deviene)\s+(?:en\s+)?(nul[oa])\b(?:\s+de pleno derecho)?/gi, 'podría ser $1')
    .replace(/\b(?:son|resultan|devienen)\s+(?:en\s+)?(nul[oa]s)\b(?:\s+de pleno derecho)?/gi, 'podrían ser $1')
    .replace(/\s*\b(?:de carácter\s+)?insubsanables?\b/gi, '')
    .replace(/\bnulidad absoluta\b/gi, 'posible nulidad');
}
