/**
 * La ventana de antigüedad de la experiencia del postor. Las Bases estándar
 * la fijan así: «la experiencia … adquirida durante los quince (15) años
 * anteriores a la fecha de la presentación de ofertas, que se computarán
 * desde la fecha de la conformidad o emisión del comprobante de pago, según
 * corresponda». Hasta el 21/12/2026 el evaluador no miraba fechas: un
 * contrato conformado veinte años atrás se computaba entero.
 *
 * En un servicio periódico o un suministro se computa solo lo conformado o
 * pagado dentro del período (Resoluciones N° 4710-2025-TCP-S1 y
 * N° 176-2025-TCE-S4; matriz del documento 22 de César: «computa la parte
 * ejecutada, acreditada y ubicada dentro del periodo»).
 *
 * Como en el resto de la experiencia, una sola lectura no descarta: si las
 * lecturas no coinciden, o la fecha de presentación no se conoce con
 * certeza, decide el comité.
 */
import { plano } from './equipos';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
const NUMEROS: Record<string, number> = { dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, diez: 10, quince: 15, veinte: 20, veinticinco: 25, treinta: 30 };

/** «12/03/2015», «2015-03-12» o «12 de marzo de 2015» → la fecha (UTC). */
export function diaDe(f: unknown): Date | null {
  // Sin `plano` para los números: convierte las barras en espacios.
  const crudo = String(f ?? '');
  const t = plano(crudo).replace(/septiembre/, 'setiembre');
  let d: Date | null = null;
  const iso = crudo.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  const num = crudo.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/);
  const larga = t.match(/\b(\d{1,2}) de ([a-z]+) (?:de|del) (\d{4})\b/);
  if (iso) d = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  else if (num) d = new Date(Date.UTC(Number(num[3]), Number(num[2]) - 1, Number(num[1])));
  else if (larga && MESES.includes(larga[2])) d = new Date(Date.UTC(Number(larga[3]), MESES.indexOf(larga[2]), Number(larga[1])));
  return d && !Number.isNaN(d.getTime()) && d.getUTCFullYear() > 1950 ? d : null;
}

const ddmmaaaa = (d: Date) => `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;

/** Los años de la ventana según lo que piden las Bases; null si no la fijan. */
export function aniosDeLaExperiencia(extracto: string): number | null {
  const t = plano(extracto);
  const m =
    t.match(/(?:durante|en) los (?:ultimos )?([a-z]+)?\s*\(?(\d{1,2})?\)?\s*anos (?:anteriores|previos|contados)/) ??
    t.match(/(?:en|durante) los ultimos ([a-z]+)?\s*\(?(\d{1,2})?\)?\s*anos/);
  if (!m) return null;
  const n = Number(m[2]) || NUMEROS[m[1] ?? ''] || 0;
  return n >= 1 && n <= 40 ? n : null;
}

export interface FechaDeReferencia {
  fecha: Date;
  /** «bases»: el calendario la dice. «oferta»: la fecha de la carta o del Anexo N° 1, con margen. */
  fuente: 'bases' | 'oferta';
}

/**
 * La fecha de presentación de ofertas: la del calendario de las Bases o,
 * si no la trae (en las bases estándar el cronograma suele estar solo en
 * el SEACE), la fecha más reciente con que el postor firma su carta o sus
 * anexos en las primeras páginas de la oferta.
 */
export function fechaDeReferencia(textoBases: string, textoOferta: string, hoy = new Date()): FechaDeReferencia | null {
  const enBases = textoBases
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .match(/presentacion de (?:las )?ofertas[^\n]{0,160}?(\d{1,2}[/.-]\d{1,2}[/.-]\d{4}|\d{1,2} de [a-z]+ (?:de|del) \d{4})/i);
  const deBases = enBases ? diaDe(enBases[1]) : null;
  if (deBases && deBases <= hoy) return { fecha: deBases, fuente: 'bases' };
  const paginas = textoOferta.split(/(?==== P[áa]gina \d+ ===)/).slice(0, 25);
  const fechas = paginas
    .filter((p) => /anexo n\W*0?1\b|carta de presentaci|declaraci[oó]n jurada de datos/i.test(p))
    .flatMap((p) => [...plano(p).matchAll(/[a-z]+,? (\d{1,2} de [a-z]+ (?:de|del) \d{4})/g)].map((m) => diaDe(m[1])))
    .filter((d): d is Date => !!d && d <= hoy);
  if (!fechas.length) return null;
  return { fecha: new Date(Math.max(...fechas.map((d) => d.getTime()))), fuente: 'oferta' };
}

export interface Antiguedad {
  /** «fuera»: no se computa. «parte»: solo lo de dentro. «duda»: se computa y decide el comité. */
  estado: 'fuera' | 'parte' | 'duda';
  /** Lo conformado o pagado dentro del período, si es «parte». */
  parte?: number;
  nota: string;
}

/** Margen para cuando la fecha de presentación sale de la oferta y no de las Bases. */
const MARGEN_DIAS = 60;

/**
 * Cada lectura de la contratación trae "fechaCierre" (de la conformidad o
 * constancia) y la fecha de cada pago. Null si se computa entera: está
 * dentro, o no hay fechas que digan lo contrario.
 */
export function juzgarAntiguedad(args: {
  lecturas: Array<Record<string, unknown>>;
  anios: number | null;
  referencia: FechaDeReferencia | null;
  /** Si un pago vale según su medio (los del SIAF no, salvo que las Bases lo admitan). */
  pagoValido?: (pago: Record<string, unknown>) => boolean;
}): Antiguedad | null {
  const { lecturas, anios, referencia } = args;
  if (!anios || !referencia || lecturas.length === 0) return null;
  const limite = new Date(referencia.fecha);
  limite.setUTCFullYear(limite.getUTCFullYear() - anios);
  const valido = args.pagoValido ?? (() => true);
  const juicios = lecturas.map((l) => {
    const cierre = diaDe(l.fechaCierre);
    const pagos = (Array.isArray(l.pagos) ? (l.pagos as Array<Record<string, unknown>>) : []).map((p) => ({ fecha: diaDe(p.fecha), monto: Number(p.monto) || 0, valido: valido(p) }));
    const fechas = [cierre, ...pagos.map((p) => p.fecha)].filter((d): d is Date => !!d);
    if (fechas.length === 0) return { estado: 'sin_fecha' as const };
    if (cierre ? cierre >= limite : pagos.every((p) => !p.fecha || p.fecha >= limite)) return { estado: 'dentro' as const };
    const parte = pagos.filter((p) => p.fecha && p.fecha >= limite && p.valido).reduce((s, p) => s + p.monto, 0);
    const masReciente = new Date(Math.max(...fechas.map((d) => d.getTime())));
    return { estado: 'fuera' as const, parte: Math.round(parte * 100) / 100, cierre, masReciente };
  });
  const fuera = juicios.filter((j) => j.estado === 'fuera');
  if (fuera.length === 0) return null;
  const desde = `${ddmmaaaa(limite)} (${anios} años antes de la presentación de ofertas${referencia.fuente === 'oferta' ? `, que se tomó del ${ddmmaaaa(referencia.fecha)}, fecha de la carta o de los anexos de la oferta` : ` del ${ddmmaaaa(referencia.fecha)}`})`;
  const primera = fuera[0] as Extract<(typeof juicios)[number], { estado: 'fuera' }>;
  const fecha = primera.cierre ? `su conformidad o constancia es del ${ddmmaaaa(primera.cierre)}` : `su comprobante más reciente es del ${ddmmaaaa(primera.masReciente)}`;
  // Una sola lectura no descarta; tampoco una fecha de presentación
  // tomada de la oferta, si el cierre cae a pocos días del límite.
  const cerca = referencia.fuente === 'oferta' && Math.abs(primera.masReciente.getTime() - limite.getTime()) <= MARGEN_DIAS * 86_400_000;
  if (fuera.length < juicios.length || juicios.length < 2 || cerca) {
    return {
      estado: 'duda',
      nota: `${fecha}, antes del inicio del período que admiten las Bases, el ${desde}; ${cerca ? 'la fecha de presentación no consta en las Bases y el cierre está a pocos días del límite' : 'la fecha no se pudo fijar con certeza en los documentos'}: el comité debe verificarlo`,
    };
  }
  const parte = Math.min(...fuera.map((j) => (j.estado === 'fuera' ? j.parte : 0)));
  if (parte > 0) {
    return {
      estado: 'parte',
      parte,
      nota: `${fecha}, antes del inicio del período que admiten las Bases, el ${desde}; solo se computa lo conformado o pagado dentro del período (Resoluciones N° 4710-2025-TCP-S1 y N° 176-2025-TCE-S4)`,
    };
  }
  return {
    estado: 'fuera',
    nota: `${fecha}, antes del inicio del período que admiten las Bases, el ${desde}, y ningún comprobante de pago es de dentro del período; no se computa (Resoluciones N° 4710-2025-TCP-S1 y N° 176-2025-TCE-S4)`,
  };
}
