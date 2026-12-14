/**
 * Lo que se lleva escrito en el asistente antes de crear el requerimiento.
 *
 * Crear el requerimiento cuesta créditos, así que los tres primeros pasos no
 * tocan la base: se guardan en este navegador. Van con el id de la cuenta
 * para que dos personas en la misma computadora no vean lo de la otra.
 */
import type { Expediente } from '@/lib/generadores/fichas/tipos';
import type { DocumentoDeApoyo } from './paso-necesidad';

export interface BorradorLocal {
  id: string;
  expediente: Expediente;
  paso: number;
  documento: DocumentoDeApoyo | null;
  actualizado: string;
}

const MAXIMO = 10;
const clave = (usuario: string) => `alexia.generador.borradores.${usuario}`;

export function leerBorradores(usuario: string): BorradorLocal[] {
  try {
    const lista = JSON.parse(localStorage.getItem(clave(usuario)) ?? '[]');
    return Array.isArray(lista) ? lista.filter((b) => b?.id && Array.isArray(b?.expediente?.items)) : [];
  } catch {
    return [];
  }
}

/** Devuelve false si el navegador no dejó guardar (lleno o en privado). */
export function guardarBorrador(usuario: string, b: BorradorLocal): boolean {
  const lista = [b, ...leerBorradores(usuario).filter((x) => x.id !== b.id)].slice(0, MAXIMO);
  try {
    localStorage.setItem(clave(usuario), JSON.stringify(lista));
    return true;
  } catch {
    // El texto del documento es lo que más ocupa: sin él suele caber, y se
    // puede volver a adjuntar. Lo contestado a mano, no.
    try {
      localStorage.setItem(clave(usuario), JSON.stringify(lista.map((x) => ({ ...x, documento: null }))));
      return true;
    } catch {
      return false;
    }
  }
}

export function quitarBorrador(usuario: string, id: string) {
  try {
    localStorage.setItem(clave(usuario), JSON.stringify(leerBorradores(usuario).filter((x) => x.id !== id)));
  } catch {
    // Sin almacenamiento no hay nada que quitar.
  }
}

/**
 * El recado para el editor recién abierto: «acaba de crearse, empieza». Se
 * lee una sola vez. Si fuera un parámetro de la dirección, recargar la página
 * volvería a generar el documento.
 */
const recado = (id: string) => `alexia.generador.empezar.${id}`;

export interface Recado {
  documento: DocumentoDeApoyo | null;
}

export function dejarRecado(id: string, r: Recado) {
  try {
    sessionStorage.setItem(recado(id), JSON.stringify(r));
  } catch {
    // Sin recado el editor se abre igual; se genera con su botón.
  }
}

export function tomarRecado(id: string): Recado | null {
  try {
    const crudo = sessionStorage.getItem(recado(id));
    if (!crudo) return null;
    sessionStorage.removeItem(recado(id));
    return JSON.parse(crudo) as Recado;
  } catch {
    return null;
  }
}
