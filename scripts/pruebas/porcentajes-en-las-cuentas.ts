/**
 * Los porcentajes en las cuentas escritas en frases (`requerimiento/operaciones.ts`):
 * en un consorcio de 50 % y 50 % se decía que la suma no daba 100 (1/1/2027).
 * Sin red, sin base y sin IA.
 *   npx tsx scripts/pruebas/porcentajes-en-las-cuentas.ts
 */
import { comprobarOperaciones } from '../../src/lib/evaluacion/requerimiento/operaciones';

let mal = 0;
function ok(cond: unknown, que: string) {
  console.log(`${cond ? '✅' : '❌'} ${que}`);
  if (!cond) mal++;
}
const op = (operacion: string, operandos: Array<[number, string, string]>, total: [number, string]) =>
  comprobarOperaciones([{ que: 'la prueba', operacion, operandos: operandos.map(([valor, que, cita]) => ({ valor, que, cita })), resultado: { valor: total[0], cita: total[1] } }], () => '7');
const mitad = 'el porcentaje mínimo de cada consorciado es de 50 %';
ok(op('sumar', [[50, '% del primero', mitad], [50, '% del segundo', mitad]], [100, 'la suma debe ser 100 %']).length === 0, '50 % + 50 % son 100 %');
ok(op('sumar', [[40, '% del primer pago', 'primer pago de 40 %'], [50, '% del segundo pago', 'segundo pago de 50 %']], [100, 'el total es 100 %'])[0]?.titulo.includes('resulta 90'), '40 % + 50 % no son 100 %: dice 90');
ok(op('multiplicar', [[500, 'monto', 'un monto de 500 soles'], [18, '% de IGV', 'más el 18 % de IGV']], [90, 'un impuesto de 90 soles']).length === 0, 'al multiplicar, el porcentaje se aplica');
ok(op('sumar', [[500, 'monto', 'un monto de 500 soles'], [18, '% de IGV', 'más el 18 % de IGV']], [590, 'un total de 590 soles']).length === 0, 'un monto más un porcentaje no se afirma');

console.log(mal ? `\n${mal} con error` : '\nTodo bien');
process.exit(mal ? 1 : 0);
