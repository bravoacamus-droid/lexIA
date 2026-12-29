/** A qué familia pertenece una pantalla: de ahí sale su color de marca. */
export type FamiliaDeLaRuta = 'evaluar' | 'generar' | 'neutra';

export function familiaDeLaRuta(ruta: string): FamiliaDeLaRuta {
  if (/^\/(evaluar|evaluador|revisor-tdr|revision-oferta)(\/|$)/.test(ruta)) return 'evaluar';
  if (/^\/(generar|generador)(\/|$)/.test(ruta)) return 'generar';
  return 'neutra';
}
