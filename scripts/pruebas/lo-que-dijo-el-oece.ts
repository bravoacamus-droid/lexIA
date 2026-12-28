/**
 * De un pronunciamiento se cita lo que dijo el OECE, no lo que alegó una
 * parte, y se sabe si acogió el pedido. Texto inventado con la forma de los
 * reales. Sin base, sin red, sin IA.
 *
 *   npx tsx scripts/pruebas/lo-que-dijo-el-oece.ts
 */
import { loQueDijoElOece } from '../../src/lib/normativa/lo-que-dijo-el-oece';

let fallos = 0;
function ok(cond: boolean, msg: string, extra?: unknown) {
  console.log(`${cond ? '✅' : '❌'} ${msg}${cond || extra === undefined ? '' : ` → ${JSON.stringify(extra)}`}`);
  if (!cond) fallos++;
}
const relleno = 'Al respecto, corresponde precisar que el área usuaria formula su requerimiento y que las condiciones no deben ser desproporcionadas ni innecesarias para la finalidad de la contratación. '.repeat(3);
const filas = [
  'Cuestionamiento N.° 1 El participante cuestionó la absolución, señalando que: “(…) La exigencia de tres años configura una barrera artificial y carece de fundamento normativo.',
  'Se solicita suprimirla (…)” El subrayado y resaltado es agregado. Pronunciamiento De la revisión de las Bases se aprecia: “Camionetas con tres años (…)”. La Entidad indicó: “(…) Se busca seguridad en la zona (…)”.',
  `${relleno}En ese sentido, este Organismo Técnico Especializado ha decidido NO ACOGER el presente cuestionamiento.`,
  'ha decidido NO ACOGER el presente cuestionamiento. Cuestionamiento N.° 2 El participante señaló: “(…) La penalidad depende del criterio de quien supervisa (…)”.',
  `${relleno}Por tanto, este Organismo Técnico Especializado ha decidido ACOGER PARCIALMENTE el presente cuestionamiento.`,
  '3. ASPECTOS REVISADOS DE OFICIO De la revisión del numeral 2.3 se aprecia lo siguiente: “Presentar la garantía dentro de los plazos”.',
  'Al respecto, cabe señalar que las Bases Estándar no prevén ese documento, por lo que se suprimirá.',
].map((content, i) => ({ id: `f${i}`, chunk_index: i, content }));

const alegato = loQueDijoElOece(filas, 'f0');
ok(alegato?.decision === 'no_acoge', 'el fragmento con el alegato lleva a la decisión: no acogió', alegato);
ok(!/barrera artificial|Se busca seguridad/.test(alegato?.texto ?? 'barrera artificial') && /no deben ser desproporcionadas/.test(alegato!.texto), 'y trae el análisis del OECE, no lo que dijeron las partes', alegato?.texto);
const segundo = loQueDijoElOece(filas, 'f3');
ok(segundo?.decision === 'acoge_parcialmente' || segundo?.decision === 'no_acoge', 'un fragmento entre dos cuestionamientos no se queda sin decisión', segundo);
ok(loQueDijoElOece(filas, 'f4')?.decision === 'acoge_parcialmente' && !/criterio de quien supervisa/.test(loQueDijoElOece(filas, 'f4')!.texto), 'el segundo cuestionamiento tiene la suya');
ok(loQueDijoElOece(filas, 'f5') === null, 'lo que solo transcribe las bases revisadas no se cita');
ok(loQueDijoElOece(filas, 'f6')?.decision === 'de_oficio', 'lo que el OECE dispuso de oficio, sí');
ok(loQueDijoElOece([{ id: 'x', chunk_index: 0, content: 'Un oficio sin decisión.' }], 'x') === null && loQueDijoElOece(filas, 'otro') === null, 'sin decisión que leer, no se cita');

console.log(fallos ? `\n❌ ${fallos} fallos` : '\n✅ Todo bien');
process.exit(fallos ? 1 : 0);
