/**
 * Lo que enseñó la primera evaluación de un caso real de bienes de César
 * (LP Abreviada 003-2026-REDPUQUIO, 13/12/2026), sin IA y sin red:
 *   · las Bases dan 90 puntos al precio: se califica con 90 y se advierte;
 *   · una factura pagada entera no necesita conformidad;
 *   · las lecturas que discrepan sobre lo similar se dicen;
 *   · un «cumple» con menos de lo exigido no es otra lectura;
 *   · sin inicio del cómputo en las Bases, el plazo no pierde el puntaje.
 *
 *   npx tsx scripts/pruebas/bases-de-medicamentos.ts
 */
import type { FichaRequisito } from '../../src/lib/evaluacion/etapas';
import type { LecturaBases } from '../../src/lib/evaluacion/motor';
import { descarteDeCesar, pagoPorElBanco, similarEnDuda } from '../../src/lib/evaluacion/experiencia';
import { contrasteSeDesmiente } from '../../src/lib/evaluacion/jurisprudencia';
import { revisarPlazo } from '../../src/lib/evaluacion/plazo';
import { perfilDelProcedimiento } from '../../src/lib/evaluacion/procedimiento';

let fallos = 0;
const ok = (c: boolean, t: string) => { console.log(`${c ? '✅' : '❌'} ${t}`); if (!c) fallos++; };

console.log('— El puntaje de la oferta económica');
const lectura = (eco: number, tecnicos: number[]) =>
  ({
    procedimiento: { numero: 'LICITACIÓN PÚBLICA ABREVIADA PARA BIENES N° 1' },
    evaluacionEconomica: { tipo: 'simultanea', puntajeMaximo: eco },
    factores: tecnicos.map((p, i) => ({ id: `f${i}`, requisito: `Factor ${i}`, puntajeMaximo: p })),
  }) as unknown as LecturaBases;
const TITULO = 'LICITACIÓN PÚBLICA ABREVIADA PARA BIENES N° 1';
const p90 = perfilDelProcedimiento(lectura(90, [5, 5]), TITULO);
ok(p90.economica.puntajeMaximo === 90, 'las Bases dan 90 y los factores suman 10: se califica sobre 90');
ok(p90.avisos.some((a) => /90 puntos/.test(a) && /nulidad/.test(a)), 'se advierte que el Reglamento permite hasta 40');
const p100 = perfilDelProcedimiento(lectura(100, [30, 30]), TITULO);
ok(p100.economica.puntajeMaximo === 40 && p100.avisos.length === 0, '100 con 60 puntos técnicos es una mala lectura: 40, sin aviso');
const p40 = perfilDelProcedimiento(lectura(40, [60]), TITULO);
ok(p40.economica.puntajeMaximo === 40 && p40.avisos.length === 0, 'con 40 no cambia nada');
ok(perfilDelProcedimiento(lectura(70, [30]), TITULO).economica.puntajeMaximo === 70, 'homologados: 70, como antes');

console.log('— La factura pagada y la conformidad');
const parcial = { tipo: 'bien', modalidad: 'unica', conformidadTotal: false, montoQueConsta: 10_000, documentoDeCierre: 'conformidad de la primera entrega', esSimilar: true };
ok(/ejecución parcial/.test(descarteDeCesar([parcial, parcial]) ?? ''), 'conformidad parcial de una entrega única: se descarta (César, 18/10)');
ok(descarteDeCesar([parcial, parcial], 52_104, 52_104) === null, 'con la factura pagada entera, no');
ok(descarteDeCesar([parcial, parcial], 40_122.5, 41_363.4) === null, 'ni cuando solo falta la retención del 3 %');
ok(descarteDeCesar([parcial, parcial], 20_000, 52_104) !== null, 'un pago a medias no reemplaza la conformidad total');
const organo = { ...parcial, conformidadTotal: true, organoCompleto: false, organoConformidad: 'almacén y dirección' };
ok(descarteDeCesar([organo, organo]) !== null && descarteDeCesar([organo, organo], 100, 100) === null, 'lo mismo con el órgano que firma la conformidad');
const sinCierre = { ...parcial, montoQueConsta: null, documentoDeCierre: '' };
ok(descarteDeCesar([sinCierre, sinCierre]) === null, 'sin documento de cierre no hay conformidad parcial que descartar');

console.log('— El abono en el estado de cuenta, sin el modelo');
const factura = '=== Página 13 ===\nFACTURA ELECTRÓNICA\nImporte Total : S/ 13,907.00';
const banco = '=== Página 14 ===\nConsulta de Movimientos de Cuenta Corriente\nABONO PROVEEDORES | S/ 52,104.00 | S/ 221,848.91\nABONO PROVEEDORES | S/ 13,907.00 | S/ 116,849.91\nITF | S/ -2.60';
ok(pagoPorElBanco([factura, banco], 13_907) === 13_907, 'factura y abono por el mismo importe');
ok(pagoPorElBanco([factura], 13_907) === 0 && pagoPorElBanco([banco], 13_907) === 0, 'hacen falta las dos');
ok(pagoPorElBanco([factura, banco], 52_104) === 0, 'el abono de otra factura no vale');
const facturaR = '=== Página 14 ===\nFACTURA ELECTRÓNICA\nBCP Cta Cte. en Soles\nImporte Total 41,363.40\nImporte neto 40,122.50\nRetencion (3%) 1,240.90';
const bancoR = '=== Página 15 ===\nESTADO DE CUENTA\nCARGO / ABONO\n23-09 BCO.NACI0000 2014 40,122.50\n23-09 TRAN.CTAS.TERC.BM 1,250.00-';
ok(pagoPorElBanco([facturaR, bancoR], 41_363.4) === 41_363.4, 'con la retención del 3 %, la factura entera');
ok(pagoPorElBanco([facturaR.replace(/Retencion.*/, ''), bancoR], 41_363.4) === 0, 'si la factura no dice retención, no se supone');
ok(pagoPorElBanco(['FACTURA\nImporte Total 1,250.00', bancoR], 1_250) === 0, 'un cargo no es un abono');
ok(pagoPorElBanco([factura, banco.replace('Consulta de', 'SIAF Consulta de')], 13_907) === 0, 'el reporte del SIAF no vale (César, doc 15)');

console.log('— Lo similar');
const si = { esSimilar: true }; const no = { esSimilar: false, motivoSimilar: 'son tabletas.' }; const nulo = { esSimilar: null, motivoSimilar: 'la factura mezcla tabletas y jarabes' };
const DEF = 'venta de medicamentos semisólidos y líquidos';
ok(/no corresponde/.test(descarteDeCesar([no, no], 100, 100) ?? ''), 'las dos dicen que no: fuera, aunque esté pagada');
ok(/tabletas\)/.test(similarEnDuda([si, no], DEF)), 'una dice que sí y otra que no: se dice por qué');
ok(/mezcla/.test(similarEnDuda([nulo, nulo], DEF)), 'ninguna lo puede decir: se dice');
ok(similarEnDuda([si, si], DEF) === '' && similarEnDuda([si, nulo], DEF) === '', 'sin una negativa no hay duda');
ok(similarEnDuda([si, no], '') === '', 'si las Bases no definen lo similar, no');

console.log('— El contraste que se desmiente');
ok(contrasteSeDesmiente('Conclusión: CUMPLE — monto computable S/ 33,000.00 frente a S/ 47,327.36 exigidos', 'cumple'), '«cumple» con 33 000 de 47 327');
ok(!contrasteSeDesmiente('Conclusión: CUMPLE — monto computable S/ 66,011.00 frente a S/ 47,327.36 exigidos', 'cumple'), 'con 66 011 sí es otra lectura');
ok(!contrasteSeDesmiente('El postor acredita lo exigido.', 'cumple'), 'sin cifras no se opina');

console.log('— El plazo sin inicio en las Bases');
const ficha = { requisito: 'Plazo de entrega', resultado: 'cumple', puntaje: 5, puntajeMaximo: 5, hallazgo: '', evidencia: [] } as unknown as FichaRequisito;
const oferta = '=== Página 18 ===\nANEXO N° 12\nDECLARACIÓN JURADA DE PLAZO DE ENTREGA\nme comprometo a entregar los bienes en el plazo de VEINTINUEVE (29) días calendario, contados a partir del día siguiente de la suscripción del contrato y/o la notificación de la orden de compra.\n\n';
const sin = revisarPlazo(ficha, oferta, 'c. PLAZO DE ENTREGA Los bienes se entregan en el plazo de 30 DIAS: d. LUGAR');
ok(sin.resultado === 'revision_humana' && sin.puntaje === 5, 'conserva el puntaje y va al comité');
ok(!/que las Bases no prevén/.test(sin.hallazgo), 'no acusa al postor de alterar las Bases');
const con = revisarPlazo(ficha, oferta, 'PLAZO DE ENTREGA de 30 días calendario, computado a partir del día siguiente de la suscripción del contrato.');
ok(con.puntaje === 0 && /Las Bases computan/.test(con.hallazgo), 'con el inicio fijado en las Bases, 0 puntos como pidió César');

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
