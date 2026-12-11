/**
 * Frases de los criterios de César (22/08/2026) que él mismo cambió después.
 *
 * `criterios.generado.ts` sale de su Word y no se edita a mano, pero su
 * texto va entero al modelo: si contradice una respuesta posterior, el
 * modelo recibe dos reglas opuestas y elige cualquiera.
 */
export const CORRECCIONES: Array<{ id: string; dice: string; ahora: string }> = [
  {
    // César, 11/12/2026 (pregunta 9): «es totalmente correcto […] se comparan
    // los S/ 1 200 000 completos (otorgándole los 30 puntos), sin restar los
    // S/ 500 000 del requisito de calificación». Solo para el postor: el
    // personal clave conserva su regla de no duplicar.
    id: 'experiencia_adicional_postor',
    dice: 'El evaluador debe verificar que la experiencia presentada para obtener puntaje supere el monto facturado acumulado exigido como requisito de calificación. No puedes otorgar puntaje a la experiencia que ya sirvió para calificar al postor.',
    ahora:
      'El monto total de experiencia válida que acredita el postor se ubica en la escala de las Bases, sin restarle el monto con que calificó: los mismos contratos sirven para calificar y para puntuar. Ejemplo: mínimo para calificar S/ 500 000, 30 puntos desde S/ 1 000 000 y S/ 1 200 000 acreditados: se comparan los S/ 1 200 000 completos y corresponden los 30 puntos (Resoluciones N° 8520-2026-TCP-S6 y N° 8914-2026-TCP-S5). Solo se descuenta si las Bases Integradas lo disponen expresamente.',
  },
];

/** El texto de un criterio con lo que César cambió después. */
export function textoVigente(id: string, texto: string): string {
  return CORRECCIONES.filter((c) => c.id === id).reduce((t, c) => t.replace(c.dice, () => c.ahora), texto);
}
