/**
 * Sumar consultas y observaciones a un pliego que ya está abierto: las de un
 * archivo del SEACE o las que se formularon con A-LexIA.
 *
 * César, 22/12/2026: «no hay un botón que permita vincular y cargar las
 * consultas y observaciones… a fin de evitar descargar y nuevamente cargar».
 * Antes cada archivo creaba un pliego aparte. Como en su prototipo, se
 * conservan el texto, la numeración y los participantes, y lo que ya estaba
 * no se repite. Por código, sin modelo ni cobro.
 */
import type { FilaImportada } from './importar';
import { textoDelEscrito, type Encabezado, type Formulacion } from './tipos';

export interface FilaPorIncorporar extends FilaImportada {
  tema?: string;
}

export interface Incorporacion {
  filas: FilaPorIncorporar[];
  duplicadas: number;
  avisos: string[];
}

const plegar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\*\*/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Tope de filas por pliego: el mayor que ha mandado César ronda las cuarenta. */
export const MAX_FILAS_DEL_PLIEGO = 500;

/**
 * Qué filas entran y con qué número.
 *
 * Repetida es la que dice lo mismo y no es de otro participante: el SEACE y
 * A-LexIA pueden numerarla distinto. Si el número ya lo tiene otra solicitud
 * —dos participantes formularon con A-LexIA y los dos empiezan en 1—, toma
 * el siguiente libre y se avisa.
 */
export function prepararIncorporacion(
  existentes: Array<Pick<Formulacion, 'numero' | 'participante' | 'cuerpo'>>,
  nuevas: FilaPorIncorporar[],
): Incorporacion {
  const vistas = new Map<string, string[]>();
  const usados = new Set(existentes.map((e) => e.numero));
  const anotar = (texto: string, participante: string) => vistas.set(texto, [...(vistas.get(texto) ?? []), plegar(participante)]);
  for (const e of existentes) {
    const t = plegar(textoDelEscrito(e.cuerpo));
    if (t) anotar(t, e.participante);
  }
  const filas: FilaPorIncorporar[] = [];
  const avisos: string[] = [];
  let duplicadas = 0;
  // Los números que ya traen las demás se respetan al buscar uno libre.
  const delOrigen = new Set(nuevas.map((n) => n.numero));
  let libre = 1;
  for (const n of nuevas) {
    const texto = plegar(textoDelEscrito(n.cuerpo));
    if (!texto) continue;
    const quien = plegar(n.participante ?? '');
    if ((vistas.get(texto) ?? []).some((q) => !q || !quien || q === quien)) {
      duplicadas++;
      continue;
    }
    anotar(texto, n.participante ?? '');
    let numero = n.numero;
    if (usados.has(numero)) {
      while (usados.has(libre) || delOrigen.has(libre)) libre++;
      avisos.push(`El N.° ${numero} ya estaba en el pliego: esta solicitud entra como N.° ${libre}.`);
      numero = libre;
    }
    usados.add(numero);
    filas.push({ ...n, numero });
  }
  return { filas, duplicadas, avisos };
}

/** Una formulación de A-LexIA, como filas para un pliego de absolución. */
export function filasDeUnaFormulacion(formulaciones: Formulacion[], participante: string): FilaPorIncorporar[] {
  return formulaciones.map((f) => ({
    numero: f.numero,
    tipo: f.tipo,
    // En la formulación el participante es uno solo y vive en el encabezado.
    participante: f.participante.trim() || participante,
    ruc: f.ruc ?? '',
    tema: f.tema,
    ubicacion: f.ubicacion,
    cuerpo: f.cuerpo,
    normaVulnerada: f.normaVulnerada,
  }));
}

/** «Licitación pública» y «LP-ABR» → «lp». */
const siglaDe = (t: string) => {
  const p = t.split(' ').filter((x) => x && x !== 'n');
  if (!p[0]) return '';
  return p[0].length > 4 ? p.slice(0, 2).map((x) => x[0]).join('') : p[0];
};

/**
 * «CONCURSO PÚBLICO N.° 006-2026-EJ/CS-1» y «006-2026-EJ/CS-1» son el mismo.
 * «LP-ABR-5-2026-EJ-1» y «CP-ABR-5-2026-EJ-1», no: cada tipo lleva su cuenta.
 */
export function mismoProcedimiento(a: string, b: string): boolean {
  const x = plegar(a);
  const y = plegar(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const numero = (t: string) => t.match(/\d+ 20\d\d( [a-z0-9]+)*$/)?.[0] ?? '';
  if (!numero(x) || numero(x) !== numero(y)) return false;
  const tipo = (t: string) => siglaDe(t.slice(0, t.length - numero(t).length).trim());
  return !tipo(x) || !tipo(y) || tipo(x) === tipo(y);
}

/** La nomenclatura en una sola línea, como la muestra el prototipo de César. */
export function nomenclaturaDe(e: Pick<Encabezado, 'procedimiento' | 'numeroProcedimiento'>): string {
  const n = e.numeroProcedimiento.trim();
  const p = e.procedimiento.trim();
  return n && p ? `${p} N.° ${n}` : n || p;
}

/** Al revés: lo que se escribe en el campo, partido como lo guarda el encabezado. */
export function partirNomenclatura(texto: string): { procedimiento: string; numeroProcedimiento: string } {
  const t = texto.replace(/\s+/g, ' ').trim();
  const m = t.match(/^(.+?)\s+N\s?\.?\s?[°º]\.?\s*(\S.*)$/i);
  if (m) return { procedimiento: m[1].trim(), numeroProcedimiento: m[2].trim() };
  return /\d/.test(t) ? { procedimiento: '', numeroProcedimiento: t } : { procedimiento: t, numeroProcedimiento: '' };
}

/** Cómo se llama el expediente: el objeto, que es la denominación de la contratación. */
export const denominacionDe = (e: Pick<Encabezado, 'procedimiento' | 'objeto'>): string => e.objeto.trim() || e.procedimiento.trim();
