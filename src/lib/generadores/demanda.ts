/**
 * Cuánto hace falta comprar, con la cuenta a la vista (guía maestra de César,
 * 28/12/2026, apartado 8.2): demanda + reserva − existencias − entregas por
 * recibir, sin bajar de cero.
 *
 * Quien pide un bien suele saber cuántos usuarios tiene y cuánto le queda en
 * almacén, no la cantidad final. Lo que decide el resultado —cuántos lo usan,
 * cuánto cada uno y qué hay en almacén— tiene que estar: si falta algo de eso
 * no se da una cantidad. Cero existencias es un dato; en blanco, no.
 *
 * Prueba sin red: `scripts/pruebas/demanda-y-orientacion.ts`.
 */
import { z } from 'zod';

const corto = (n: number) => z.string().max(n);
export const DemandaSchema = z.object({
  usuarios: corto(20),
  porUsuario: corto(20),
  reserva: corto(20),
  existencias: corto(20),
  entregas: corto(20),
  /** De dónde salen los datos: el inventario, el padrón, un informe. */
  fuente: corto(300),
});
export type Demanda = z.infer<typeof DemandaSchema>;
export const demandaVacia = (): Demanda => ({ usuarios: '', porUsuario: '', reserva: '', existencias: '', entregas: '', fuente: '' });

/** En diezmilésimas enteras: 0,1 × 3 no puede dar 0,30000000000000004. */
const ESCALA = 10_000;
function leer(t: string): number | null | 'mal' {
  const s = t.trim().replace(/\s+/g, ' ');
  if (!s) return null;
  const miles = /^\d{1,3}([ ,.])\d{3}(?:\1\d{3})*$/.test(s);
  if (!miles && !/^\d+(?:[.,]\d{1,2})?$/.test(s)) return 'mal';
  return Math.round(Number(miles ? s.replace(/[ ,.]/g, '') : s.replace(',', '.')) * 100);
}
const enTexto = (n: number) => (n / ESCALA).toLocaleString('es-PE', { maximumFractionDigits: 4 });

export interface CuentaDeDemanda {
  /** `null` mientras falte un dato que decide el resultado. */
  neta: number | null;
  /** Lo que falta o no se entiende. */
  faltan: string[];
  /** La cuenta escrita, para enseñarla y para sustentar la cantidad. */
  cuenta: string;
  /** Lo que conviene mirar antes de usarla. */
  notas: string[];
}

export function calcularDemanda(d: Demanda): CuentaDeDemanda {
  const v = { usuarios: leer(d.usuarios), porUsuario: leer(d.porUsuario), reserva: leer(d.reserva), existencias: leer(d.existencias), entregas: leer(d.entregas) };
  const NOMBRE: Record<keyof typeof v, string> = {
    usuarios: 'cuántos lo usarán',
    porUsuario: 'cuánto necesita cada uno',
    existencias: 'cuánto hay en almacén (pon 0 si no hay)',
    reserva: 'la reserva',
    entregas: 'lo que está por llegar',
  };
  const faltan = (Object.keys(NOMBRE) as Array<keyof typeof v>).flatMap((k) =>
    v[k] === 'mal' ? [`${NOMBRE[k]}: escribe solo un número`] : v[k] === null && k !== 'reserva' && k !== 'entregas' ? [NOMBRE[k]] : [],
  );
  if (faltan.length > 0) return { neta: null, faltan, cuenta: '', notas: [] };
  const n = v as Record<keyof typeof v, number | null>;
  const bruta = n.usuarios! * n.porUsuario!;
  const de = (x: number | null) => (x ?? 0) * 100;
  const saldo = bruta + de(n.reserva) - de(n.existencias) - de(n.entregas);
  const neta = Math.max(0, saldo);
  const cuenta =
    `${enTexto(de(n.usuarios))} × ${enTexto(de(n.porUsuario))} = ${enTexto(bruta)}` +
    (n.reserva ? ` + ${enTexto(de(n.reserva))} de reserva` : '') +
    ` − ${enTexto(de(n.existencias))} en almacén` +
    (n.entregas ? ` − ${enTexto(de(n.entregas))} por recibir` : '') +
    ` = ${enTexto(neta)}`;
  const notas: string[] = [];
  if (saldo <= 0) notas.push('Con lo que ya hay alcanza: revisa si hace falta contratar.');
  if (neta % ESCALA !== 0) notas.push('El resultado tiene decimales: redondéalo según la presentación en que se compra.');
  if (n.reserva) notas.push('La reserva se sustenta: di por qué hace falta ese margen.');
  if (n.entregas === null) notas.push('No se descontó nada por recibir. Si hay una entrega pendiente de otra contratación, anótala.');
  return { neta: neta / ESCALA, faltan: [], cuenta, notas };
}

/** Cómo se escribe en el cuadro de ítems: sin separar los miles. */
export const cantidadCalculada = (c: CuentaDeDemanda): string => (c.neta === null ? '' : String(c.neta));

/** Para el sustento de la necesidad. Solo si la cantidad sigue siendo la de la cuenta. */
export function sustentoDeLaCantidad(it: { cantidad: string; demanda?: Demanda }): string | null {
  if (!it.demanda) return null;
  const c = calcularDemanda(it.demanda);
  if (c.neta === null || cantidadCalculada(c) !== it.cantidad.trim()) return null;
  const fuente = it.demanda.fuente.trim().replace(/[.;]+$/, '');
  return `Cómo se calculó la cantidad: ${c.cuenta} (usuarios × cantidad por usuario${it.demanda.reserva.trim() ? ' + reserva' : ''} − existencias${it.demanda.entregas.trim() ? ' − entregas por recibir' : ''}).${fuente ? ` Fuente: ${fuente}.` : ''}`;
}
