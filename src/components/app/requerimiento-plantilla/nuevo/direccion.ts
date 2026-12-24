/**
 * De la portada al asistente, lo elegido viaja en la dirección: recargar no lo
 * pierde y no queda un borrador vacío por mirar. Lo escrito no va aquí, va en
 * el borrador del navegador. Aparte, sin 'use client', porque lo lee la página
 * en el servidor.
 */
import type { Expediente } from '@/lib/generadores/fichas/tipos';
import { prestacionPorId } from '@/lib/generadores/prestaciones';
import { objetosDe, tipoPorId, VIAS, type Objeto, type Via } from '@/lib/generadores/rutas';

export function leerDireccion(p: { via?: string; objeto?: string; tipo?: string }): Partial<Expediente> {
  const prestacion = prestacionPorId(p.tipo);
  const tipo = tipoPorId(prestacion?.tipo);
  if (prestacion && tipo) return { via: tipo.via, objeto: tipo.objeto, tipo: tipo.id, prestacion: prestacion.id };
  const via = VIAS.includes(p.via as Via) ? (p.via as Via) : null;
  const objeto = via && objetosDe(via).includes(p.objeto as Objeto) ? (p.objeto as Objeto) : null;
  return { via, objeto };
}

export function direccionDe(ex: Expediente, entrada: 'describir' | 'documento'): string {
  const q = new URLSearchParams({ entrada });
  if (ex.via) q.set('via', ex.via);
  if (ex.objeto) q.set('objeto', ex.objeto);
  if (ex.prestacion) q.set('tipo', ex.prestacion);
  return q.toString();
}
