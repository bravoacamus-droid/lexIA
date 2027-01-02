/**
 * Los montos que cambian cada año: la UIT y los topes de los procedimientos
 * de selección. **Una sola tabla: agrega aquí los de cada ejercicio** en
 * cuanto se publiquen, con su norma y la dirección oficial donde se leyó.
 *
 * POR QUÉ
 *
 * Estaban sueltos en cuatro sitios y por año distinto: un redactor siguió con
 * la UIT de 2025 durante todo 2026, y la bonificación MYPE medía con los topes
 * de 2026. La Ley de Presupuesto 2027 bajó el tope de bienes y servicios de
 * S/ 485 000 a S/ 468 000 (24/12/2026): el 1 de enero, sin esto, la app habría
 * seguido con el anterior.
 *
 * Un año sin cargar devuelve null: se dice que no se comprobó, nunca se usa
 * el de otro año.
 */

export interface NormaDeMontos {
  numero: string;
  titulo: string;
  /** AAAA-MM-DD de la publicación. */
  fecha: string;
  fuente: string;
  /** El artículo, literal: es lo que se carga en la biblioteca (`scripts/ingest-montos-del-anio.ts`). */
  texto: string;
}

export interface TopesDeSeleccion {
  /** Desde este monto, licitación o concurso público; por debajo, la modalidad abreviada. */
  bienes: number;
  /** Servicios y consultorías. Falta si no se leyó en la norma. */
  servicios?: number;
  obras?: number;
  /** Desde este monto la obra debe tener supervisión. */
  supervision?: number;
  /** Cómo se cita. */
  cita: string;
  norma?: NormaDeMontos;
}

export interface MontosDelAnio {
  uit?: { valor: number; cita: string; norma?: NormaDeMontos };
  topes?: TopesDeSeleccion;
}

/** El artículo 14 de las leyes de 2026 y 2027 solo cambia en el monto de bienes y servicios. */
const articulo14 = (monto: string, enLetras: string): string =>
  `Artículo 14. Montos para la determinación de los procedimientos de selección

Para los procedimientos de selección previstos en la Ley 32069, Ley General de Contrataciones Públicas, se consideran los siguientes márgenes:

a) En contratación de obras:
- Licitación pública para obras, si la cuantía es igual o superior a S/ 5 000 000,00 (CINCO MILLONES Y 00/100 SOLES).
- Licitación pública abreviada para obras, si la cuantía es inferior a S/ 5 000 000,00 (CINCO MILLONES Y 00/100 SOLES).
Cuando la cuantía de una obra pública sea igual o mayor a S/ 4 300 000,00 (CUATRO MILLONES TRESCIENTOS MIL Y 00/100 SOLES), la entidad debe contratar la supervisión de obra, salvo en el caso de contratos estandarizados de ingeniería y construcción de uso internacional en los que rigen las reglas establecidas en dichos contratos.

b) En contratación de bienes:
- Licitación pública para bienes, si la cuantía es igual o superior a S/ ${monto} (${enLetras} Y 00/100 SOLES).
- Licitación pública abreviada para bienes, si la cuantía es inferior a S/ ${monto} (${enLetras} Y 00/100 SOLES).

c) En contratación de servicios:
- Concurso público, si la cuantía es igual o superior a S/ ${monto} (${enLetras} Y 00/100 SOLES).
- Concurso público abreviado, si la cuantía es inferior a S/ ${monto} (${enLetras} Y 00/100 SOLES).`;

export const MONTOS: Record<number, MontosDelAnio> = {
  2025: {
    uit: { valor: 5_350, cita: 'Decreto Supremo N° 260-2024-EF' },
    // De bienes consta en la Opinión N° D000026-2025-OECE-DTN; los demás no se leyeron en la norma.
    topes: { bienes: 485_000, cita: 'numeral 14.2 del artículo 14 de la Ley N° 32185, Ley de Presupuesto 2025' },
  },
  2026: {
    uit: {
      valor: 5_500,
      cita: 'Decreto Supremo N° 301-2025-EF',
      norma: {
        numero: 'Decreto Supremo N° 301-2025-EF',
        titulo: 'Decreto Supremo N° 301-2025-EF — Valor de la Unidad Impositiva Tributaria (UIT) durante el año 2026',
        fecha: '2025-12-17',
        fuente: 'https://busquedas.elperuano.pe/dispositivo/NL/2469116-1',
        texto: `Decreto Supremo que aprueba el valor de la Unidad Impositiva Tributaria durante el año 2026

Artículo 1.- Aprobación de la UIT para el año 2026
Durante el año 2026, el valor de la Unidad Impositiva Tributaria (UIT) como índice de referencia en normas tributarias será de S/ 5 500,00 (Cinco Mil Quinientos y 00/100 Soles).`,
      },
    },
    topes: {
      bienes: 485_000,
      servicios: 485_000,
      obras: 5_000_000,
      supervision: 4_300_000,
      cita: 'artículo 14 de la Ley N° 32513, Ley de Presupuesto 2026',
      norma: {
        numero: 'Ley N° 32513, artículo 14',
        titulo: 'Ley N° 32513, Ley de Presupuesto del Sector Público para el Año Fiscal 2026 — Montos de los procedimientos de selección',
        fecha: '2025-12-04',
        fuente: 'https://www.mef.gob.pe/contenidos/presu_publ/anexos/ppto2026/Ley_N_32513-LeydePpto2026.pdf',
        texto: `Ley N° 32513, Ley de Presupuesto del Sector Público para el Año Fiscal 2026\n\n${articulo14('485 000,00', 'CUATROCIENTOS OCHENTA Y CINCO MIL')}`,
      },
    },
  },
  2027: {
    uit: {
      valor: 5_700,
      cita: 'Decreto Supremo N° 325-2026-EF',
      norma: {
        numero: 'Decreto Supremo N° 325-2026-EF',
        titulo: 'Decreto Supremo N° 325-2026-EF — Valor de la Unidad Impositiva Tributaria (UIT) durante el año 2027',
        fecha: '2026-12-30',
        fuente: 'https://busquedas.elperuano.pe/dispositivo/NL/2587830-4',
        texto: `Decreto Supremo que aprueba el valor de la Unidad Impositiva Tributaria durante el año 2027

Artículo 1.- Aprobación de la UIT para el año 2027
Durante el año 2027, el valor de la Unidad Impositiva Tributaria (UIT) como índice de referencia en normas tributarias será de S/ 5 700,00 (Cinco Mil Setecientos y 00/100 Soles).`,
      },
    },
    topes: {
      bienes: 468_000,
      servicios: 468_000,
      obras: 5_000_000,
      supervision: 4_300_000,
      cita: 'artículo 14 de la Ley N° 32750, Ley de Presupuesto 2027',
      norma: {
        numero: 'Ley N° 32750, artículo 14',
        titulo: 'Ley N° 32750, Ley de Presupuesto del Sector Público para el Año Fiscal 2027 — Montos de los procedimientos de selección',
        fecha: '2026-12-02',
        fuente: 'https://www.gob.pe/institucion/mef/normas-legales/8891064-32750',
        texto: `Ley N° 32750, Ley de Presupuesto del Sector Público para el Año Fiscal 2027\n\n${articulo14('468 000,00', 'CUATROCIENTOS SESENTA Y OCHO MIL')}`,
      },
    },
  },
};

export const anioEnLima = (ahora = new Date()) =>
  Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric' }).format(ahora));

/** La UIT de un año en soles, o null si todavía no está cargada. */
export const uitDelAnio = (anio = anioEnLima()): number | null => MONTOS[anio]?.uit?.valor ?? null;

/** 8 UIT en soles, o null si la UIT del año todavía no está cargada. */
export function topeDeContratoMenor(anio = anioEnLima()): number | null {
  const uit = uitDelAnio(anio);
  return uit ? uit * 8 : null;
}

/** «485 000», como lo escriben las normas. */
export const enSoles = (n: number): string => `S/ ${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}`;

/** Lo que rige en un año, en una línea y con su norma. */
export function lineaDelAnio(anio: number): string {
  const m = MONTOS[anio];
  if (!m) return '';
  const t = m.topes;
  const iguales = t && t.servicios === t.bienes;
  return [
    t
      ? `${iguales ? 'bienes, servicios y consultorías' : 'bienes'}: licitación${iguales ? ' o concurso público' : ' pública'} desde ${enSoles(t.bienes)} y modalidad abreviada por debajo${
          t.obras ? `; obras: licitación pública desde ${enSoles(t.obras)} y abreviada por debajo` : ''
        }${t.supervision ? `; supervisión de obra obligatoria desde ${enSoles(t.supervision)}` : ''} (${t.cita})`
      : '',
    m.uit ? `UIT: ${enSoles(m.uit.valor)} (${m.uit.cita}); 8 UIT, el límite del contrato menor: ${enSoles(m.uit.valor * 8)}` : 'la UIT de ese año todavía no está publicada en la biblioteca: no la supongas',
  ]
    .filter(Boolean)
    .join('. ');
}
