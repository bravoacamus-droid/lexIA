#!/usr/bin/env tsx
/**
 * Documento 30 de César (22/12/2026), respuestas 12 a 15: criterios
 * distintos entre salas en la evaluación de ofertas. Sin base ni IA:
 * `npx tsx scripts/pruebas/doc30-ofertas.ts`
 */
import { rotuloDelMonto } from '../../src/lib/evaluacion/experiencia';
import type { FichaRequisito } from '../../src/lib/evaluacion/etapas';
import { matricesParaEtapa } from '../../src/lib/evaluacion/fichas-de-ofertas';
import { revisarPlazo } from '../../src/lib/evaluacion/plazo';

let fallos = 0;
const ok = (bien: boolean, que: string, detalle?: unknown) => {
  console.log(`   ${bien ? '✅' : '❌'} ${que}${!bien && detalle !== undefined ? ` — ${JSON.stringify(detalle)}` : ''}`);
  if (!bien) fallos++;
};

console.log('\nEl monto contratado (respuesta 12)');
ok(rotuloDelMonto(['CONSTANCIA DE PRESTACIÓN. Contrato 01. Monto contractual: S/ 12,995.00. Se cumplió en su totalidad.'], 12995) === 'contratado', 'una constancia con solo el monto contractual');
ok(rotuloDelMonto(['Monto del contrato: S/ 12,995.00. Monto ejecutado: S/ 12,995.00'], 12995) === 'ejecutado', 'si además dice el ejecutado, vale');
ok(rotuloDelMonto(['Monto contratado S/ 50 000,00; monto facturado S/ 48 000,00'], 48000) === 'ejecutado', 'el facturado vale');
ok(rotuloDelMonto(['se otorga la conformidad por S/ 1,000.00'], 1000) !== 'contratado', 'una conformidad por el monto no es «contratado»');
ok(rotuloDelMonto(['El importe es S/ 1,000.00'], 1000) === null, 'sin rótulo, no se sabe');
ok(rotuloDelMonto(['Monto del contrato final: S/ 1,000.00'], 1000) === null, 'el monto final del contrato no se toma por el original');

console.log('\nEl plazo sin hito (respuesta 15)');
const f = (x: Partial<FichaRequisito> = {}): FichaRequisito =>
  ({ id: 'plazo', requisito: 'B. PLAZO DE ENTREGA', reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: 'cumple', jurisprudencia: [], resultado: 'cumple', confianza: 'alta', puntaje: 10, puntajeMaximo: 10, ...x }) as unknown as FichaRequisito;
const oferta = (plazo: string) => `=== Página 9 ===\nANEXO N° 12\nDECLARACIÓN JURADA DE PLAZO DE ENTREGA\nMe comprometo a entregar los bienes en el plazo de ${plazo}.\n\nLima`;
const bases = 'PLAZO DE ENTREGA de 30 días calendario, computado a partir del día siguiente de la suscripción del contrato.';
ok(revisarPlazo(f(), oferta('15 (QUINCE) DIAS CALENDARIO'), bases).puntaje === 10, 'omitir el hito conserva el puntaje');
const mal = revisarPlazo(f({ resultado: 'no_cumple', puntaje: 0, hallazgo: 'El postor no precisa el hito de inicio del cómputo del plazo.' }), oferta('15 (QUINCE) DIAS CALENDARIO'), bases);
ok(mal.resultado === 'revision_humana' && /3718-2026-TCP-S5/.test(mal.hallazgo), 'si se le quitó por eso, se corrige con la resolución', mal);
const otra = f({ resultado: 'no_cumple', puntaje: 0, hallazgo: 'El plazo ofertado supera el máximo de las Bases.' });
ok(revisarPlazo(otra, oferta('45 DIAS CALENDARIO'), bases) === otra, 'si se le quitó por pasarse del máximo, no se toca');
for (const r of ['entre 10 y 15 días calendario', '10 (diez) a 15 (quince) días calendario', '10 - 15 días']) {
  const x = revisarPlazo(f(), oferta(r), bases);
  ok(x.puntaje === 0 && x.resultado === 'revision_humana' && x.subsanable === false, `«${r}»: rango, sin puntaje y al comité`);
}
ok(revisarPlazo(f(), oferta('30 DIAS CALENDARIO contados desde el día siguiente de la suscripción del contrato'), bases).puntaje === 10, 'el plazo con su hito, como en las Bases');

console.log('\nLas posiciones, en la consulta de cada etapa');
const cal = matricesParaEtapa('calificacion', [{ id: 'infraestructura', requisito: 'Infraestructura estratégica', reglaBases: '' }]);
ok(/351-2026-TCP-S3/.test(cal) && /8701-2026-TCP-S1/.test(cal) && /Posición 2/.test(cal), 'licencia de funcionamiento: las dos posiciones');
const iso = matricesParaEtapa('evaluacion', [{ id: 'integridad', requisito: 'Integridad en la contratación pública', reglaBases: 'ISO 37001:2025' }]);
ok(/005-2026\/TCP/.test(iso) && /Sala Plena unificó/.test(iso), 'ISO 37001: solo el acuerdo de Sala Plena');
ok(!/351-2026-TCP-S3/.test(iso), 'y no entra lo de otra etapa');

console.log(fallos ? `\n❌ ${fallos} fallo(s)` : '\n✅ Todo bien');
process.exit(fallos ? 1 : 0);
