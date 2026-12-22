/**
 * La entidad, la nomenclatura y la referencia de las bases, leídas por
 * código del texto de las bases.
 *
 * César, documento 29 (21/12/2026): «la nomenclatura, entidad contratante
 * y referencia de las bases debe ser llenado automáticamente una vez
 * adjuntada las bases» o extraerse del análisis que ya hizo A-LexIA, sin
 * volver a cargarlas. Sin modelo: son datos que las bases estándar traen
 * siempre en el mismo sitio («1.1. ENTIDAD CONTRATANTE / Nombre : …»), y
 * un dato inventado en el encabezado de un escrito que va a la entidad es
 * peor que un campo vacío. Lo que no se encuentra queda vacío para que la
 * persona lo escriba.
 */
import { nomenclaturaDeLasBases } from '@/lib/evaluacion/caratula';

/** Unas bases largas rondan los 300 000 caracteres. */
export const TOPE_BASES = 400_000;

export interface DatosDeLasBases {
  entidad: string;
  /** La nomenclatura partida como el encabezado del pliego. */
  procedimiento: string;
  numeroProcedimiento: string;
  referencia: string;
}

const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** «Entidad contratante», «Nombre de la entidad», «Denominación de la entidad», «Entidad convocante» (prototipo de César). */
const ROTULO_ENTIDAD = /^(?:\d+(?:\.\d+)*\.?\s*)?(?:entidad contratante|nombre de la entidad|denominacion de la entidad|entidad convocante)\b\s*(.*)$/;
/** «Nombre : MUNICIPALIDAD …», la línea que sigue al rótulo en las bases estándar. */
const LINEA_NOMBRE = /^(?:nombre|razon social|denominacion)\s*:\s*(.+)$/;
/** Lo que sigue a un rótulo y no es un nombre: «deberá…», «a través de…». */
const ES_FRASE = /^(?:debe|debera|puede|podra|a traves|en caso|que |se |es |sera|realiza|convoca|y |o |de la presente)/;

function limpiar(t: string): string {
  return t
    .replace(/^[\s:.\-–—]+/, '')
    .replace(/\s+/g, ' ')
    .replace(/[\s.;,]+$/, '')
    .trim()
    .slice(0, 200);
}

/** La entidad contratante, o '' si las bases no la dicen en una línea reconocible. */
export function entidadDeLasBases(texto: string): string {
  const lineas = texto.slice(0, 60_000).split(/\r?\n/).map((l) => l.trim());
  for (let i = 0; i < lineas.length; i++) {
    const plana = sinTildes(lineas[i]);
    const m = plana.match(ROTULO_ENTIDAD);
    if (!m) continue;
    const resto = lineas[i].slice(lineas[i].length - m[1].length);
    // «Entidad contratante: MUNICIPALIDAD …» en la misma línea.
    if (/^\s*:/.test(m[1]) && limpiar(resto).length >= 4) {
      const valor = limpiar(resto);
      if (!ES_FRASE.test(sinTildes(valor))) return valor;
    }
    if (m[1].trim() && !/^[:.\s]*$/.test(m[1])) continue;
    // El rótulo solo, como título: el nombre viene en las líneas siguientes.
    for (const siguiente of lineas.slice(i + 1, i + 5)) {
      if (!siguiente) continue;
      const n = sinTildes(siguiente).match(LINEA_NOMBRE);
      if (n) return limpiar(siguiente.slice(siguiente.length - n[1].length));
      // Una línea en mayúsculas sin dos puntos es el nombre mismo.
      if (!siguiente.includes(':') && siguiente === siguiente.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(siguiente) && siguiente.length <= 200) {
        if (!/^\d/.test(siguiente)) return limpiar(siguiente);
      }
      break;
    }
  }
  return '';
}

/**
 * «Licitación Pública N.° 003-2026-RED» se parte como el encabezado del
 * pliego (tipo y número); la de la Pladicop («CP SER-SM-6-2026-…») va
 * entera en el número.
 */
export function nomenclaturaPartida(texto: string): { procedimiento: string; numeroProcedimiento: string } | null {
  const n = nomenclaturaDeLasBases(texto);
  if (!n) return null;
  const m = n.match(/^(.*?)\s+N\s?\.?\s?[°º]\s*(.+)$/);
  return m ? { procedimiento: m[1].trim(), numeroProcedimiento: m[2].trim() } : { procedimiento: '', numeroProcedimiento: n };
}

/** «Bases integradas · archivo.pdf»: qué bases y de qué archivo (prototipo de César). */
export function referenciaDeLasBases(texto: string, archivo?: string | null): string {
  const cabeza = sinTildes(texto.slice(0, 8_000));
  const tipo = /bases\s+integradas/.test(cabeza)
    ? 'Bases integradas'
    : /bases\s+definitivas/.test(cabeza)
      ? 'Bases definitivas'
      : 'Bases administrativas';
  // La ruta de Storage lleva la carpeta del usuario y una marca de tiempo delante del nombre.
  const nombre = (archivo ?? '').split('/').pop()?.replace(/^\d{10,}[-_]/, '').trim() ?? '';
  return nombre ? `${tipo} · ${nombre}`.slice(0, 300) : tipo;
}

export function datosDeLasBases(texto: string, archivo?: string | null): DatosDeLasBases {
  const nomenclatura = nomenclaturaPartida(texto);
  return {
    entidad: entidadDeLasBases(texto),
    procedimiento: nomenclatura?.procedimiento ?? '',
    numeroProcedimiento: nomenclatura?.numeroProcedimiento ?? '',
    referencia: referenciaDeLasBases(texto, archivo),
  };
}
