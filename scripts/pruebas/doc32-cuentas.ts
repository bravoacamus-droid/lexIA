/**
 * Documento 32 de César, fase 4: consistencia matemática (28/12/2026).
 * Textos inventados. Sin red ni IA.
 *
 *   npx tsx scripts/pruebas/doc32-cuentas.ts
 */
import fs from 'node:fs';
import { cortarAlCentimo, decimal, enSoles, entre, exacto, leerImporte, por, redondear, subirAlCentimo } from '../../src/lib/evaluacion/cuentas-exactas';
import { PRECEDENTES_DE_CUENTAS, cuentasDelDocumento, type OpcionesDeCuentas, type ReglaDeCuentas } from '../../src/lib/evaluacion/bases/cuentas';
import { aplanarBases, prepararBases } from '../../src/lib/evaluacion/bases/cotejo';
import { analisisDelPunto, fichaDelPunto } from '../../src/lib/evaluacion/bases/personal-y-garantia';
import { controlDePersonalYGarantia, limitesQueCorresponden } from '../../src/lib/evaluacion/bases/evaluar';
import { limitesDeLaOferta } from '../../src/lib/evaluacion/limites-y-bonificaciones';
import { aplicarPersonalYGarantia } from '../../src/lib/evaluacion/requerimiento/personal-y-garantia';
import { mismasCuentas } from '../../src/lib/evaluacion/requerimiento/depurar';
import { leerEnConjunto } from '../../src/lib/evaluacion/requerimiento/lectura-de-conjunto';
import type { AuditoriaDeRequerimiento } from '../../src/lib/evaluacion/auditoria-tdr';

let fallos = 0;
const ok = (que: string, bien: boolean, detalle?: unknown) => {
  console.log(`${bien ? '✅' : '❌'} ${que}`);
  if (!bien) {
    fallos++;
    if (detalle !== undefined) console.log('   ', JSON.stringify(detalle, null, 1)?.slice(0, 1500));
  }
};
const LIMITADA: OpcionesDeCuentas = { rango: { inferior: '0.95', superior: '1.10' } };
const CONSULTORIA: OpcionesDeCuentas = { rango: { inferior: '0.90' } };
const de = (t: string, o: OpcionesDeCuentas = {}) => cuentasDelDocumento(aplanarBases(t), o);
const con = (t: string, regla: ReglaDeCuentas, o: OpcionesDeCuentas = {}) => de(t, o).find((x) => x.regla === regla);

console.log('\n— La aritmética —');
const q = (a: string, b: string) => por(leerImporte(a)!, exacto(b));
ok('César: el 95 % de 1,000,000.08 sube a 950,000.08', enSoles(subirAlCentimo(q('1,000,000.08', '0.95'))) === 'S/ 950,000.08');
ok('Y el 110 % se corta en 1,100,000.08', enSoles(cortarAlCentimo(q('1,000,000.08', '1.1'))) === 'S/ 1,100,000.08');
ok('Un resultado exacto no sube', enSoles(subirAlCentimo(q('350,764.00', '0.9'))) === 'S/ 315,687.60');
ok('Pronunciamiento 319-2026: 831,452.13', enSoles(subirAlCentimo(q('923,835.69', '0.9'))) === 'S/ 831,452.13');
ok('Pronunciamiento 256-2024: sin IGV, desde la cuantía y no desde el límite ya redondeado', enSoles(subirAlCentimo(entre(q("3’591,855.57", '0.9'), exacto('1.18')))) === 'S/ 2,739,550.86');
ok('César: el porcentaje efectivo es 23.1723527293 %', decimal(por(entre(leerImporte('450,589.30')!, leerImporte('1,944,512.52')!), exacto(100)), 10) === '23.1723527293');
ok('23.172353 % da 450,589.31 y 23.1723527 % da 450,589.30', enSoles(redondear(q('1,944,512.52', '0.23172353'))) === 'S/ 450,589.31' && enSoles(redondear(q('1,944,512.52', '0.231723527'))) === 'S/ 450,589.30');
ok('Lee «6’739,943.43», «3 476 417,42» y «1.234.567,89»', ["6’739,943.43", '3 476 417,42', '1.234.567,89'].map((t) => decimal(leerImporte(t)!)).join() === '6739943.43,3476417.42,1234567.89');
const grande = limitesDeLaOferta(987_654_321.13, { minimo: 0.95, maximo: 1.1 });
ok('En ofertas, exacto también con cientos de millones', grande.minimo === 938_271_605.08 && grande.maximo === 1_086_419_753.24, grande);

console.log('\n— Los límites —');
const CUANTIA = (x: string) => `1.4. CUANTÍA DE LA CONTRATACIÓN La cuantía de la contratación asciende a la suma de S/ ${x}, incluidos los impuestos de ley. `;
const CUADRO = (...v: string[]) => `Cuantía de la contratación Límite Inferior Límite Superior ${v.map((x) => `S/ ${x}`).join(' ')} 1.5. EXPEDIENTE DE CONTRATACIÓN`;
ok('Límites correctos: nada', de(CUANTIA('1,000,000.08') + CUADRO('1,000,000.08', '950,000.08', '1,100,000.08'), LIMITADA).length === 0);
const cortado = con(CUADRO('923,835.69', '877,643.90', '1,016,219.25'), 'limites', LIMITADA);
ok('El inferior cortado', !!cortado && /877,643\.91/.test(cortado.cuentas!.corregir[0]) && /redondeo matemático|cortaron/.test(cortado.cuentas!.cuentas[0]), cortado?.cuentas);
const subido = con(CUADRO('1,000,000.05', '950,000.05', '1,100,000.06'), 'limites', LIMITADA);
ok('El superior subido', !!subido && /1,100,000\.05/.test(subido.cuentas!.corregir[0]) && /se eliminan/.test(subido.cuentas!.cuentas[0]), subido?.cuentas);
const otroPct = con(CUADRO('1,000,000.00', '900,000.00', '1,100,000.00'), 'limites', LIMITADA);
ok('Un 90 % donde va el 95 %', !!otroPct && /no corresponde a ese porcentaje/.test(otroPct.cuentas!.cuentas[0]) && !otroPct.cuentas!.centimos, otroPct?.cuentas);
ok('Dos errores, una sola observación', de(CUADRO('1,000,000.05', '950,000.04', '1,100,000.06'), LIMITADA).length === 1);
const SIN = (...v: string[]) => `LÍMITES PARA LOS PROVEEDORES QUE CUENTEN CON EL BENEFICIO DE LA LEY N° 27037: Cuantía de la contratación Límite Inferior Con IGV Sin IGV ${v.map((x) => `S/ ${x}`).join(' ')} Para la determinación del límite`;
ok('Con y sin IGV, correctos', de(SIN("3’591,855.57", "3’232,670.02", "2’739,550.86"), CONSULTORIA).length === 0, de(SIN("3’591,855.57", "3’232,670.02", "2’739,550.86"), CONSULTORIA));
const intermedio = con(SIN("3’591,855.57", "3’232,670.02", "2’739,550.87"), 'limites', CONSULTORIA);
ok('Sin IGV calculado sobre el ya redondeado', !!intermedio && /ya redondeado/.test(intermedio.cuentas!.cuentas[0]) && intermedio.cuentas!.cuentas.length === 1, intermedio?.cuentas);
ok('Solo sin IGV: el medio céntimo de la cuantía no se observa', de('Cuantía del componente de diseño Límite Inferior del componente de diseño sin IGV S/ 3 476 417,42 S/ 3 128 775,69 Advertencia').length === 0);
ok('En el diseño el límite es 90 %, también en unas bases de obra', de('Cuantía del componente de diseño con IGV Límite Inferior del componente de diseño con IGV S/ 200,000.00 S/ 180,000.00 Advertencia', LIMITADA).length === 0);
ok('El cuadro parte de otra cuantía', !!con(CUANTIA('1,200,000.00') + CUADRO('1,000,000.00', '950,000.00', '1,100,000.00'), 'limites_base', LIMITADA));
ok('Con cuadros por ítem no se compara con el total', !con(CUANTIA('1,200,000.00') + CUADRO('700,000.00', '665,000.00', '770,000.00', '500,000.00', '475,000.00', '550,000.00'), 'limites_base', LIMITADA));
const omitidos = con(CUANTIA('1,000,000.08'), 'limites_omitidos', { ...LIMITADA, exigeLimites: true });
ok('Faltan los límites y se dice cuáles serían', !!omitidos && /950,000\.08/.test(omitidos.cuentas!.cuentas[0]) && /1,100,000\.08/.test(omitidos.cuentas!.cuentas[1]), omitidos?.cuentas);
ok('Con hojas sin leer no se dice que faltan', !con(CUANTIA('1,000,000.08'), 'limites_omitidos', { ...LIMITADA, exigeLimites: true, completo: false }));

console.log('\n— La estructura de costos —');
const COSTOS = (gg: string, p: string, sub: string, igv: string, total: string) =>
  `Costo Directo 100,000.00 Gastos Generales (${p}%) ${gg} Utilidad (5%) 5,000.00 Sub Total ${sub} Impuesto I.G.V. (18%) ${igv} Monto Total ${total} 1.5 Otros`;
ok('Correcta: nada', de(COSTOS('10,000.00', '10', '115,000.00', '20,700.00', '135,700.00')).length === 0, de(COSTOS('10,000.00', '10', '115,000.00', '20,700.00', '135,700.00')));
const malGG = con(COSTOS('12,000.00', '10', '117,000.00', '21,060.00', '138,060.00'), 'costos');
ok('Los gastos generales no son ese porcentaje', !!malGG && malGG.cuentas!.cuentas.length === 1 && /12 %/.test(malGG.cuentas!.cuentas[0]), malGG?.cuentas);
const malSuma = con(COSTOS('10,000.00', '10', '116,000.00', '20,880.00', '136,880.00'), 'costos');
ok('El subtotal no suma', !!malSuma && /115,000\.00/.test(malSuma.cuentas!.corregir[0]), malSuma?.cuentas);
const centimo = con(COSTOS('10,000.00', '10', '115,000.00', '20,700.00', '135,700.01'), 'costos');
ok('Un céntimo en el total no es de gravedad media (César, 29/12/2026)', !!centimo && fichaDelPunto(centimo, 'Las bases').severidad === 'alto' && /céntimos no lo hace irrelevante/.test(fichaDelPunto(centimo, 'Las bases').porQueImporta), centimo?.cuentas);
const CESAR = 'Costo directo S/ 1,944,512.52 Gastos generales (23.1724 %) S/ 450,589.30 Utilidad (5 %) S/ 97,225.63 Sub total S/ 2,492,327.45';
const precision = con(CESAR, 'costos_precision');
ok('El caso de César: consulta, con los decimales que reproducen el importe', !!precision && /23\.1723527 %/.test(precision.cuentas!.cuentas[0]) && /S\/ 0\.92/.test(precision.cuentas!.cuentas[0]) && de(CESAR).length === 1, de(CESAR).map((x) => x.cuentas));
ok('Y no propone cambiar el importe', !!precision && fichaDelPunto(precision, 'Las bases').tipo === 'consulta' && /No hace falta cambiar el importe/.test(fichaDelPunto(precision, 'Las bases').correccion));
ok('La utilidad sobre costo directo más gastos generales también vale', de('Costo Directo 100,000.00 Gastos Generales (10%) 10,000.00 Utilidad (5%) 5,500.00 Sub Total 115,500.00').length === 0);
ok('Con un concepto que no conocemos en medio, la suma no se juzga', de('Costo Directo 100,000.00 Gastos Generales (10%) 10,000.00 Plan de trabajo 3,000.00 Utilidad (5%) 5,000.00 Sub Total 118,000.00').length === 0);
ok('Dos columnas: la cuantía y su límite', de('Costo Directo 100,000.00 90,000.00 Gastos Generales (10%) 10,000.00 9,000.00 Utilidad (5%) 5,000.00 4,500.00 Sub Total 115,000.00 103,500.00').length === 0);
ok('El desagregado no da la cuantía', !!con(`${CUANTIA('140,000.00')}Costo Directo 100,000.00 Gastos Generales (10%) 10,000.00 Utilidad (5%) 5,000.00 Sub Total 115,000.00 IGV (18%) 20,700.00 CUANTÍA DE CONTRATACIÓN (TOTAL) S/ 135,700.00`, 'costos_cuantia'));

console.log('\n— Precios, letras y fórmula polinómica —');
const PRECIOS = (parcial: string, total: string) => `ítem descripción cantidad precio unitario parcial 1 Guantes 100 2.50 250.00 2 Cascos 20 35.00 ${parcial} 3 Botas 20 80.00 1,600.00 4 Lentes 50 4.00 200.00 TOTAL ${total}`;
ok('Cuadro correcto', de(PRECIOS('700.00', '2,750.00')).length === 0, de(PRECIOS('700.00', '2,750.00')));
ok('Un parcial mal multiplicado', /700\.00/.test(con(PRECIOS('770.00', '2,820.00'), 'precios')?.cuentas?.corregir[0] ?? ''), de(PRECIOS('770.00', '2,820.00')));
ok('Una suma mal hecha', /2,750\.00/.test(con(PRECIOS('700.00', '2,570.00'), 'precios')?.cuentas?.corregir[0] ?? ''));
ok('El total con IGV vale', de(PRECIOS('700.00', '3,245.00')).length === 0);
ok('Si las columnas no son esas, no se dice nada', de('cantidad meses precio unitario total 4 12 1,500.00 72,000.00 2 12 1,800.00 43,200.00 3 12 1,200.00 43,200.00').length === 0);
const redondeado = de('cantidad precio unitario parcial 100 7.23 722.50 20 35.00 700.00 50 4.00 200.00');
ok('Un precio redondeado es una consulta', redondeado.length === 1 && redondeado[0].regla === 'precios_precision', redondeado);
ok('Números y letras', !!con('asciende a S/ 1,250.50 (mil doscientos cincuenta con 80/100 soles)', 'letras') && de('asciende a S/ 1,250.50 (mil doscientos cincuenta con 50/100 soles)').length === 0);
ok('Una palabra mal escrita no es otro monto', de('S/ 189,309.44 (ciento ochenta y nueve mil trecientos nueve y 44/100 soles)').length === 0);
ok('«5 000,000.00», con espacio de millar', de('S/ 5 000,000.00 (cinco millones y 00/100 soles)').length === 0);
const K = (a: string) => `K = 0.548 (MOr/MOo) + 0.058 (IPCr/IPCo) + 0.127 (ACr/ACo) + 0.088 (CPr/CPo) + 0.104 (AGr/AGo) + ${a} (TPr/TPo)`;
ok('La fórmula polinómica suma 1, o se observa', de(K('0.075')).length === 0 && !!con(K('0.085'), 'polinomica'));

console.log('\n— Los formatos oficiales no se observan —');
const D = 'src/lib/evaluacion/bases/capitulos';
const sucios = fs.readdirSync(D).filter((f) => f.endsWith('.json')).flatMap((f) => {
  const caps = JSON.parse(fs.readFileSync(`${D}/${f}`, 'utf8')) as Array<{ texto: string }>;
  return de(caps.map((c) => c.texto).join('\n'), LIMITADA).map((x) => `${f}: ${x.regla} ${x.frase.slice(0, 80)}`);
});
ok('Ninguno', sucios.length === 0, sucios);

console.log('\n— En las bases y en el requerimiento —');
const cap = (id: string) => (JSON.parse(fs.readFileSync(`${D}/${id}.json`, 'utf8')) as Array<{ titulo: string; texto: string }>).map((c) => ({ titulo: c.titulo, estandar: c.texto, bases: c.texto }));
ok('Obras: 95 %–110 %, y sin exigir el cuadro si traen los dos métodos', limitesQueCorresponden(cap('be-5')).rango?.superior === '1.10' && !limitesQueCorresponden(cap('be-5')).exigeLimites, limitesQueCorresponden(cap('be-5')));
ok('Consultoría de obra: 90 %, sin límite superior, y el cuadro se exige', JSON.stringify(limitesQueCorresponden(cap('be-12'))) === '{"rango":{"inferior":"0.90"},"exigeLimites":true}', limitesQueCorresponden(cap('be-12')));
const sinCuadro = con(CUANTIA('1,000,000.08'), 'limites_omitidos', limitesQueCorresponden(cap('be-12')));
ok('Una supervisión sin su límite inferior se observa, con el importe exacto', !!sinCuadro && sinCuadro.cuentas!.cuentas.length === 1 && /900,000\.08/.test(sinCuadro.cuentas!.cuentas[0]) && /279-2026/.test(PRECEDENTES_DE_CUENTAS.limites_omitidos[0].numero), sinCuadro?.cuentas);
ok('Bienes: ningún rango', !limitesQueCorresponden(cap('be-1')).rango);
const textos: string[] = [];
for (const x of [cortado, omitidos, malGG, centimo, precision, con(PRECIOS('770.00', '2,820.00'), 'precios'), redondeado[0]]) {
  if (!x) continue;
  const f = fichaDelPunto(x, 'Las bases');
  textos.push(`${f.titulo}\n${f.problema}\n${f.porQueImporta}\n${f.solicitud}\n${f.correccion}\n${analisisDelPunto(x, f, (PRECEDENTES_DE_CUENTAS[x.regla as ReglaDeCuentas] as never[]) ?? [])}`);
}
ok('Los textos salen completos', textos.length === 7 && textos.every((t) => !/undefined|null|NaN|: \n|\.\./.test(t)), textos.find((t) => /undefined|null|NaN|: \n|\.\./.test(t)));

void (async () => {
  const b = prepararBases(`${CUANTIA('923,835.69')}${CUADRO('923,835.69', '877,643.90', '1,016,219.25')}`);
  const eva = { rotulo: 'CAPÍTULO IV', titulo: 'EVALUACIÓN', desde: 0, hasta: 0, bases: 'en el rango entre el 95% y 110% de la cuantía', estandar: 'en el rango entre el 95% y 110% de la cuantía' };
  const r = await controlDePersonalYGarantia(b, [eva] as never, undefined, undefined);
  ok('En las bases sale crítica y con su id', r.hallazgos.some((h) => h.id.endsWith('-limites') && h.severidad === 'critico'), r.hallazgos.map((h) => h.id));
  const base = { regimen: 'seleccion', objeto_contratacion: 'servicios', stats: {}, consultas: [] } as unknown as AuditoriaDeRequerimiento;
  const t = `[[PÁGINA 1]]\n12. ESTRUCTURA DE COSTOS\n${COSTOS('10,000.00', '10', '116,000.00', '20,880.00', '136,880.00')}`;
  const delModelo = { id: 'm', control: '2.2.13', categoria: 'incoherencia', severidad: 'alto', titulo: 'El subtotal de la estructura de costos no suma', descripcion: 'La suma no coincide.', recomendacion: 'Corregir el subtotal.', extracto_literal: 'Costo Directo 100,000.00 Gastos Generales (10%) 10,000.00', ubicacion: 'Pág. 1' };
  const a = aplicarPersonalYGarantia({ ...base, hallazgos: [delModelo] } as unknown as AuditoriaDeRequerimiento, t, []);
  ok('En el requerimiento, una sola vez', a.hallazgos.filter((h) => /costos/i.test(h.titulo)).length === 1 && a.hallazgos.some((h) => h.id === 'personal_y_garantia_costos'), a.hallazgos.map((h) => h.id));

  console.log('\n— Las cuentas escritas en frases —');
  const DOC = '[[PÁGINA 1]]\n5.1 El contratista realizará dos mantenimientos preventivos mensuales a cada equipo durante la vigencia.\n5.2 El plazo de ejecución del servicio es de 36 meses contados desde el acta.\n[[PÁGINA 2]]\n5.3 Se ejecutarán en total 60 mantenimientos preventivos durante todo el servicio.\n5.4 Se entregan 1,200 raciones diarias en la sede norte y 800 raciones diarias en la sede sur.\n5.5 El total es de 2,000 raciones diarias para las dos sedes.';
  const op = (operandos: Array<[number, string, string]>, valor: number, cita: string, operacion = 'multiplicar') => ({ que: 'mantenimientos', operacion, operandos: operandos.map(([v, que, c]) => ({ valor: v, que, cita: c })), resultado: { valor, cita } });
  const DOS: [number, string, string] = [2, 'al mes', 'dos mantenimientos preventivos mensuales a cada equipo'];
  const MESES: [number, string, string] = [36, 'meses', 'El plazo de ejecución del servicio es de 36 meses'];
  const TOTAL = 'Se ejecutarán en total 60 mantenimientos preventivos';
  const lee = async (ops: unknown[]) => (await leerEnConjunto(DOC, { conPaginas: true, regimen: 'seleccion', objeto: 'servicios' }, { generar: async (s) => JSON.stringify(/SEÑALAS las cuentas/.test(s) ? { operaciones: ops } : { puntos: [] }) })).hallazgos.filter((h) => h.id.startsWith('conjunto_cuentas'));
  const mala = await lee([op([DOS, MESES], 60, TOTAL)]);
  ok('2 al mes × 36 meses no son 60: son 72', mala.length === 1 && /= 72\./.test(mala[0].descripcion) && /12 de diferencia/.test(mala[0].descripcion) && /[Pp]ág/.test(mala[0].ubicacion), mala);
  ok('Una cuenta correcta no sale', (await lee([op([[1200, 'norte', 'Se entregan 1,200 raciones diarias en la sede norte'], [800, 'sur', '800 raciones diarias en la sede sur']], 2000, 'El total es de 2,000 raciones diarias', 'sumar')])).length === 0);
  ok('Un número que no está en su frase no se usa', (await lee([op([[3, 'al mes', DOS[2]], MESES], 60, TOTAL)])).length === 0);
  ok('Una frase inventada, tampoco', (await lee([op([DOS, [36, 'meses', 'la vigencia del contrato será de 36 meses']], 60, TOTAL)])).length === 0);
  const otro = (titulo: string, descripcion: string) => ({ ...mala[0], id: 'indice_1', titulo, descripcion });
  ok('La misma cuenta dicha por un juez se junta', mismasCuentas([otro('Incoherencia entre la frecuencia y el total', 'Dos al mes por 36 meses son 72, y se indican sesenta (60).'), mala[0]]).join() === '1,0');
  ok('Si además falta otra cosa, o los números son otros, no', mismasCuentas([otro('Incongruencia en el total y falta de dirección', 'Son 72 y se indican 60.'), otro('Contradicción en el plazo', 'Dice 60 días y luego 90.'), mala[0]]).length === 0);
  console.log(fallos ? `\n❌ ${fallos} fallos` : '\n✅ Todo bien');
  process.exit(fallos ? 1 : 0);
})();
