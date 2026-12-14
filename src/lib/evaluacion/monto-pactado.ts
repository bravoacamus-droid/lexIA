/**
 * El resultado de un acta de negociación, leído de su texto: el monto
 * pactado o que no hubo acuerdo. Así lo hace el prototipo de César
 * (12/12/2026, `revision.js`), y solo cuando es inequívoco: dos montos
 * distintos, o uno y «no hubo acuerdo», se dejan para quien evalúa.
 */
export type ResultadoDelActa = { monto: number } | { sinAcuerdo: true } | { error: string };

const MONTO = /(?:nuevo\s+monto(?:\s+total)?(?:\s+(?:pactado|acordado))?|monto(?:\s+total)?\s+(?:final\s+pactado|pactado|acordado|negociado)|precio\s+(?:final\s+)?(?:acordado|negociado|pactado))[^\d]{0,40}?S\s*\/\.?\s*((?:\d{1,3}(?:[, ]\d{3})+|\d+)(?:\.\d{2})?)/gi;

export function resultadoDelActa(texto: string): ResultadoDelActa {
  const montos = new Set([...texto.matchAll(MONTO)].map((m) => Number(m[1].replace(/[, ]/g, ''))).filter((n) => n > 0));
  const sinAcuerdo = /no\s+se\s+(?:alcanzó|logró|llegó\s+a)\s+(?:un\s+)?acuerdo|no\s+hubo\s+acuerdo|negociación\s+sin\s+acuerdo/i.test(texto);
  if (montos.size === 1 && !sinAcuerdo) return { monto: [...montos][0] };
  if (montos.size === 0 && sinAcuerdo) return { sinAcuerdo: true };
  return { error: 'No se identificó un resultado inequívoco en el acta. Escríbelo tú.' };
}
