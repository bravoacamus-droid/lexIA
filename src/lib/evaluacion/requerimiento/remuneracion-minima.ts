/**
 * La remuneración mínima vital (RMV) de una estructura de costos.
 *
 * POR QUÉ (César, 14/12/2026, requerimiento de un servicio de limpieza)
 *
 * La estructura de costos partía de una RMV de S/ 1,130.00, «cuando el
 * D.S. N.° 015-2026-TR incrementó la RMV a S/ 1,230.00 desde el 1 de octubre
 * de 2026 y previó un segundo incremento de S/ 70.00 en el primer semestre
 * de 2027», y el servicio dura 730 días. La evaluación no lo vio: es una
 * cifra contra una tabla con fechas, y eso lo comprueba el código.
 *
 * Solo se observa el monto exacto de una RMV anterior junto a «remuneración
 * mínima», «RMV» o «remuneración básica»: un sueldo distinto puede ser una
 * jornada parcial o una decisión del empleador.
 *
 * AL CAMBIAR LA RMV: añadir la fila nueva en `RMV` y revisar `ANUNCIADA`.
 */
import type { Clausula } from './segmentar';

interface Tramo {
  desde: string;
  monto: number;
  norma: string;
}

export const RMV: Tramo[] = [
  { desde: '2018-04-01', monto: 930, norma: 'Decreto Supremo N° 004-2018-TR' },
  { desde: '2022-05-01', monto: 1025, norma: 'Decreto Supremo N° 003-2022-TR' },
  { desde: '2025-01-01', monto: 1130, norma: 'Decreto Supremo N° 006-2024-TR' },
  // El Peruano, 28/09/2026 (consultado el 14/12/2026).
  { desde: '2026-10-01', monto: 1230, norma: 'Decreto Supremo N° 015-2026-TR' },
];

/** El segundo tramo: lo anuncia el mismo decreto y lo fija otro, «durante el primer semestre del año 2027». */
export const ANUNCIADA = { monto: 1300, aumento: 70, hasta: '2027-06-30', cuando: 'durante el primer semestre de 2027', norma: 'numeral 1.2 del artículo 1 del Decreto Supremo N° 015-2026-TR' };

export const rmvVigente = (hoy: Date): Tramo => {
  const f = hoy.toISOString().slice(0, 10);
  return [...RMV].reverse().find((t) => t.desde <= f) ?? RMV[0];
};

const NOMBRA = /remuneraci[óo]n(?:es)?\s+(?:m[íi]nima|b[áa]sica)|\bR\.?\s?M\.?\s?V\b|sueldo\s+(?:m[íi]nimo|b[áa]sico)|haber\s+b[áa]sico|salario\s+m[íi]nimo/i;
const MONTO = /(?<![\d.,])(\d{1,2}[.,'\s]?\d{3}|\d{3})(?:[.,](\d{2}))?(?![\d]|[.,]\d)/g;

export const soles = (n: number) => `S/ ${n.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

const FECHA = /(?:desde|a partir d?el?|vigente)\b[^.]{0,40}(?:\d{4})/i;

export interface RmvDesactualizada {
  c: Clausula;
  linea: string;
  monto: number;
  vigente: Tramo;
}

export function rmvDesactualizada(clausulas: Clausula[], hoy = new Date()): RmvDesactualizada | null {
  const vigente = rmvVigente(hoy);
  const anteriores = new Set(RMV.filter((t) => t.monto < vigente.monto).map((t) => t.monto));
  for (const c of clausulas) {
    const lineas = c.texto.split('\n');
    for (const [i, linea] of lineas.entries()) {
      const m = NOMBRA.exec(linea);
      if (!m) continue;
      // El monto va después, en la misma fila o en la celda siguiente.
      const cerca = `${linea.slice(m.index)} ${linea.length < 90 && !linea.includes('|') ? (lineas[i + 1] ?? '') : ''}`.slice(0, 220);
      const montos = [...cerca.matchAll(MONTO)].filter((x) => !x[2] || x[2] === '00').map((x) => Number(x[1].replace(/\D/g, '')));
      // «de S/ 1,130 a S/ 1,230»: el texto ya trae la vigente.
      if (montos.includes(vigente.monto) || (FECHA.test(cerca) && montos.some((n) => n > vigente.monto && n < 3_000))) continue;
      const monto = montos.find((n) => anteriores.has(n));
      if (monto) return { c, linea: linea.replace(/\s+/g, ' ').trim(), monto, vigente };
    }
  }
  return null;
}

const dia = (f: string) => {
  const [a, m, d] = f.split('-').map(Number);
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${d} de ${meses[m - 1]} de ${a}`;
};

/** Los textos de la observación. `sinReajuste`: el requerimiento dice que no hay reajuste de pagos. */
export function textosDeLaRmv(r: RmvDesactualizada, o: { sinReajuste: boolean; hoy?: Date }) {
  const falta = (o.hoy ?? new Date()).toISOString().slice(0, 10) <= ANUNCIADA.hasta && r.vigente.monto < ANUNCIADA.monto;
  return {
    titulo: `La estructura de costos usa una remuneración mínima vital que ya no rige (${soles(r.monto)})`,
    descripcion: [
      `El requerimiento calcula los costos con una remuneración mínima vital (RMV) de ${soles(r.monto)}. Desde el ${dia(r.vigente.desde)} es de ${soles(r.vigente.monto)} (${r.vigente.norma}): ${soles(r.vigente.monto - r.monto)} más al mes por cada trabajador.`,
      'La diferencia también aumenta lo que se calcula sobre la remuneración: EsSalud, gratificaciones, CTS, vacaciones y seguros.',
      falta ? `Además, el ${ANUNCIADA.norma} prevé otro aumento de ${soles(ANUNCIADA.aumento)} ${ANUNCIADA.cuando}, que se fija con un nuevo decreto. Si el contrato sigue vigente entonces, el requerimiento debe decir cómo se trata.` : '',
      o.sinReajuste ? 'El mismo requerimiento señala que no hay reajuste de pagos, así que hoy ese costo lo asumiría el contratista sin que se le haya advertido.' : '',
      'Con una estructura desactualizada, las cotizaciones y la cuantía salen por debajo del costo real, y el contratista no podría cumplir con la ley laboral sin perder.',
    ]
      .filter(Boolean)
      .join(' '),
    recomendacion: `Actualizar la estructura de costos con la RMV vigente (${soles(r.vigente.monto)}) y recalcular los conceptos que dependen de ella. Precisar qué tratamiento contractual y económico tendrán los aumentos de remuneraciones y las obligaciones laborales que entren en vigor durante la ejecución.`,
    norma: `${r.vigente.norma} (remuneración mínima vital de ${soles(r.vigente.monto)} desde el ${dia(r.vigente.desde)})`,
  };
}
