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
import { descarteDeCesar, pagoPorElBanco, parteSimilar, similarEnDuda } from '../../src/lib/evaluacion/experiencia';
import { contrasteSeDesmiente } from '../../src/lib/evaluacion/jurisprudencia';
import { PDFDocument, PDFName, decodePDFRawStream, type PDFRawStream } from 'pdf-lib';
import { leerHojaLegible, quitarTextoInvisible } from '../../src/lib/ai/ocr-pdf';
import { construirActa } from '../../src/lib/evaluacion/acta';
import { piezasDelReporte } from '../../src/lib/evaluacion/acta-complementos';
import { piezasAMarkdown } from '../../src/lib/documentos/markdown';
import { avisoDeBienes, bienesSinOfertar, esPorItems, omisionComprobada } from '../../src/lib/evaluacion/bienes-de-la-oferta';
import { conCorroboracion, juzgarPrecio, modalidadDePago, numeroEnLetras } from '../../src/lib/evaluacion/precio';
import { puntajesPorCuenta, tramosDeTiempo } from '../../src/lib/evaluacion/puntajes-por-cuenta';
import { oraciones, recortar } from '../../src/lib/evaluacion/recortar';
import { hojaIlegible } from '../../src/lib/ingestion/legibilidad';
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
ok(p90.avisos.some((a) => /90 puntos/.test(a) && /nulidad/.test(a)) && /autoridad competente/.test(p90.nulidad ?? ''), 'el Reglamento permite hasta 40: corresponde la nulidad (César, 14/12/2026)');
const p60 = perfilDelProcedimiento(lectura(60, [40]), TITULO);
ok(!p60.nulidad && p60.avisos.some((a) => /no están homologados/.test(a)), '60 puntos: se advierte, porque en homologados se permiten 70');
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

console.log('— Facturas de otra clase y mezcladas (César, 14/12/2026)');
{
  const doc = 'JARABE 100 UND 5.00 500.00\nCREMA 50 UND 10.00 500.00\nTABLETA 1,000 UND 1.00 1,000.00\nTOTAL 2,000.00';
  const renglones = [{ bien: 'JARABE', importe: 500, similar: true }, { bien: 'CREMA', importe: '500.00', similar: true }, { bien: 'TABLETA', importe: '1,000.00', similar: false }];
  const mezcla = { esSimilar: false, similar: 'mezcla', motivoSimilar: 'hay tabletas', renglones };
  const p = parteSimilar(mezcla, 2000, doc);
  ok(p?.monto === 1000 && p.cuadra, 'con el importe de cada bien se computa solo lo similar');
  ok(parteSimilar(mezcla, 2360, doc)?.monto === 1180, 'si los renglones van sin IGV, la parte similar lo lleva');
  const g = parteSimilar({ ...mezcla, renglones: [] }, 2000, 'JARABES Y TABLETAS TOTAL 2,000.00');
  ok(g?.monto === 0 && !g.cuadra && /8323-2026-TCP-S1/.test(g.nota) && !/9380/.test(g.nota), 'monto global: no se computa, con la resolución que lo dice');
  ok(parteSimilar({ ...mezcla, renglones: [{ ...renglones[0], importe: 700 }, { ...renglones[1], importe: 300 }, renglones[2]] }, 2000, doc)?.cuadra === false, 'un importe que no está en el documento no sirve para la cuenta');
  ok(parteSimilar({ esSimilar: false, similar: 'no', motivoSimilar: 'tabletas' }, 2000, doc)?.monto === 0 && parteSimilar({ esSimilar: true }, 2000, doc) === null, 'solo tabletas: nada; todo similar: entera');
}

console.log('— El contraste que se desmiente');
ok(contrasteSeDesmiente('Conclusión: CUMPLE — monto computable S/ 33,000.00 frente a S/ 47,327.36 exigidos', 'cumple'), '«cumple» con 33 000 de 47 327');
ok(!contrasteSeDesmiente('Conclusión: CUMPLE — monto computable S/ 66,011.00 frente a S/ 47,327.36 exigidos', 'cumple'), 'con 66 011 sí es otra lectura');
ok(!contrasteSeDesmiente('El postor acredita lo exigido.', 'cumple'), 'sin cifras no se opina');

console.log('— El plazo sin inicio en las Bases');
const ficha = { requisito: 'Plazo de entrega', resultado: 'cumple', puntaje: 5, puntajeMaximo: 5, hallazgo: '', evidencia: [] } as unknown as FichaRequisito;
const oferta = '=== Página 18 ===\nANEXO N° 12\nDECLARACIÓN JURADA DE PLAZO DE ENTREGA\nme comprometo a entregar los bienes en el plazo de VEINTINUEVE (29) días calendario, contados a partir del día siguiente de la suscripción del contrato y/o la notificación de la orden de compra.\n\n';
const sin = revisarPlazo(ficha, oferta, 'c. PLAZO DE ENTREGA Los bienes se entregan en el plazo de 30 DIAS: d. LUGAR');
ok(sin.puntaje === 0 && sin.resultado === 'no_cumple' && /520-2026-TCP-S1/.test(sin.hallazgo), '«y/o» sin inicio en las Bases: 0 puntos (César, 14/12/2026)');
ok(!/que las Bases no prevén/.test(sin.hallazgo) && /perfeccionamiento del contrato/.test(sin.hallazgo), 'no acusa al postor de alterar las Bases y dice desde cuándo corre');
ok(revisarPlazo(ficha, oferta.replace(' y/o la notificación de la orden de compra', ''), 'se entregan en el plazo de 30 DIAS: d. LUGAR').puntaje === 5, 'con un solo inicio conserva su puntaje');
const con = revisarPlazo(ficha, oferta, 'PLAZO DE ENTREGA de 30 días calendario, computado a partir del día siguiente de la suscripción del contrato.');
ok(con.puntaje === 0 && /Las Bases computan/.test(con.hallazgo), 'con el inicio fijado en las Bases, 0 puntos como pidió César');

console.log('— El precio: céntimos, redondeo y bienes que faltan (14/12/2026)');
{
  ok(numeroEnLetras('DOSCIENTOS SETENTA Y OCHO MIL DOSCIENTOS CINCUENTA Y DOS CON SESENTA Y DOS SENTIMOS en SOLES') === 278_252.62, '«con sesenta y dos sentimos» son céntimos, no soles');
  ok(numeroEnLetras('trescientos soles con 05 céntimos') === 300.05 && numeroEnLetras('Trescientos con 00/100 céntimos') === 300, 'céntimos en cifras y en fracción');
  ok(numeroEnLetras('trescientos con mil céntimos') === null, 'unos céntimos imposibles: no se sabe el monto');
  const fila = (descripcion: string, cantidad: number, precioUnitario: number, subtotal: number | null) => ({ descripcion, cantidad, precioUnitario, subtotal });
  const filas = [fila('FURAZOLIDONA 50mg/5mL', 100, 7.23, 722.5), fila('BECLOMETASONA 250mcg', 200, 28.7, 5739.2), fila('ALBENDAZOL 100MG', 300, 2.72, 816)];
  const bien = { items: filas, totalEnNumeros: 7277.7, totalEnLetras: 'Siete mil doscientos setenta y siete con 70/100', pagina: 22 };
  const r = juzgarPrecio(bien);
  ok(r.estado === 'conforme' && /redondeado a dos decimales/.test(r.detalle), 'el precio unitario redondeado (7.225 → 7.23) no es una incongruencia');
  const demas = juzgarPrecio({ ...bien, totalEnNumeros: 8677.7, totalEnLetras: 'Ocho mil seiscientos setenta y siete con 70/100' });
  ok(demas.estado === 'incongruente', 'S/ 1,400 de más en el total sí lo es');
  ok(juzgarPrecio({ ...bien, totalEnNumeros: 8677.7, totalEnLetras: 'Ocho mil seiscientos setenta y siete con 70/100', corroborado: false }).estado === 'partidas_por_revisar', 'si la lectura de las filas no está confirmada, al comité');
  ok(juzgarPrecio({ ...bien, totalEnNumeros: 8677.7, totalEnLetras: 'Ocho mil [ilegible]' }).estado === 'partidas_por_revisar', 'sin el total en letras, se compara con el de números');
  ok(juzgarPrecio({ ...bien, items: filas.map((f) => ({ ...f, subtotal: null })) }).estado === 'indeterminado', 'sin el total de cada fila no se acusa por un redondeo');
  ok(juzgarPrecio({ ...bien, items: [fila('A', 7095, 46, 326_370)], totalEnNumeros: 346_370, totalEnLetras: 'Trescientos cuarenta y seis mil trescientos setenta con 00/100' }).estado === 'incongruente', 'el caso de EDDU (doc 15) sigue siendo incongruente');
  ok(conCorroboracion(bien, '100 7.23 722.50 200 28.70 5,739.20 300 2.72 816.00').corroborado === true && conCorroboracion(bien, '100 7.23 722.50').corroborado === false, 'los montos de la imagen se cotejan con la transcripción');

  const pedidos = [['MUPIROCINA 2 % CREMA', 500], ['PREDNISONA 5 mg JARABE', 959], ['PREDNISOLONA (SUSPENSION OFTALMICA) 10 mg/mL', 40], ['ALBENDAZOL 100 mg', 300], ['YODO POVIDONA (ESPUMA)', 50]].map(([nombre, cantidad]) => ({ nombre: String(nombre), cantidad: Number(cantidad) }));
  const ofrece = [['MUPIROTRIM 2% CREMA', 500], ['PREDNISONA 5mg/5mL SOLUCIÓN', 959], ['ALBENDAZOL 100MG', 300], ['YODO POVIDONA ESPUMA SUSPENSION', 50]].map(([nombre, cantidad]) => ({ nombre: String(nombre), cantidad: Number(cantidad) }));
  const texto = ofrece.map((o) => o.nombre).join('\n');
  const f = bienesSinOfertar(pedidos, ofrece, texto);
  ok(f.faltan.length === 1 && /PREDNISOLONA/.test(f.faltan[0].nombre), 'falta la prednisolona; mupirocina es el mupirotrim de 500');
  ok(/PREDNISOLONA[^.]*cantidad requerida: 40/.test(avisoDeBienes(f, 22) ?? ''), 'se dice cuál falta y cuánto');
  ok(omisionComprobada(pedidos, ofrece, f, 'se adjudica el paquete completo') && /La oferta no se admite/.test(avisoDeBienes(f, 22, true) ?? '') && /8242-2026-TCP-S2/.test(avisoDeBienes(f, 22, true) ?? ''), 'si lo demás cuadra, no se admite (César, 14/12/2026)');
  ok(!omisionComprobada(pedidos, ofrece.slice(1), f, '') && !omisionComprobada(pedidos, ofrece, f, 'La contratación es por ítems'), 'si las filas no cuadran o es por ítems, lo ve el comité');
  ok(!esPorItems('En caso de procedimientos según relación de ítems, consignar lo siguiente') && !esPorItems('contratos derivados de procedimientos de selección por relación de ítems') && esPorItems('ÍTEM N° 2: Gasas'), 'las notas de las bases estándar no hacen la convocatoria por ítems');
  ok(avisoDeBienes(bienesSinOfertar(pedidos.filter((p) => p.cantidad !== 40), ofrece, texto)) === null, 'con la lista completa no se dice nada');
  ok(bienesSinOfertar(pedidos, ofrece.map((o) => (o.cantidad === 300 ? { ...o, cantidad: 200 } : o)), texto).conOtraCantidad[0]?.ofertada === 200, 'y si cambia la cantidad, también');
  ok(bienesSinOfertar(pedidos, [['Laptop', 3], ['Impresora', 2], ['Monitor', 4]].map(([n, c]) => ({ nombre: String(n), cantidad: Number(c) })), 'Laptop Impresora Monitor').faltan.length === 0, 'dos listas que no se parecen no se comparan');

  ok(modalidadDePago('El contrato se rige por la modalidad de pago según las entregas. En caso de la contratación de bienes bajo la modalidad de pago de precios unitarios incluir el siguiente anexo: … En caso de la contratación de bienes bajo la modalidad de pago suma alzada incluir el siguiente anexo:') === null, 'las notas de los anexos no fijan la modalidad');
  ok(modalidadDePago('MODALIDAD DE PAGO El contrato se rige por la modalidad de SUMA ALZADA, de conformidad con el artículo 161') === 'suma_alzada', '«la modalidad de suma alzada», sin «de pago»');
}

console.log('— Hojas que el escáner dejó ilegibles (14/12/2026)');
async function hojas() {
  const rota = '̀lnwh bh kh m̀?QTO?lf?s̀a?l̀qb̀Y ?fdmdqh bn 画蒜園国亡二画訪露器圏田 '.repeat(8);
  ok(hojaIlegible(`=== Página 15 ===\n${rota}`), 'el texto roto que hay debajo de la imagen se reconoce');
  ok(!hojaIlegible('2000.00 | UNIDAD | FERROSO SULFATO 300 MG (EQUIV. 60 MG FE) TAB MARCA: GENERICO | 0.076271\n'.repeat(5)), 'una factura legible no');
  const pdf = await PDFDocument.create();
  const hoja = pdf.addPage([200, 200]);
  const contenido = 'q\n/R1 Do\nQ\nq\nBT /F1 7 Tf 3 Tr (roto) Tj ET\nQ\nq\nBT /F1 14 Tf 10 10 Td (15) Tj ET\nQ';
  hoja.node.set(PDFName.of('Contents'), pdf.context.register(pdf.context.flateStream(contenido)));
  const quitado = quitarTextoInvisible(hoja);
  const queda = Buffer.from(decodePDFRawStream(hoja.node.Contents() as PDFRawStream).decode()).toString('latin1');
  ok(quitado && !/roto/.test(queda) && /\(15\)/.test(queda) && /R1 Do/.test(queda), 'se quita el texto invisible y se conservan la imagen y el folio');
  ok(!quitarTextoInvisible(hoja), 'una hoja sin texto invisible no se toca');
  const buena = '=== Página 15 ===\nFACTURA ELECTRÓNICA E001-000 Importe total: S/ 52,104.00 por la venta de medicamentos a la red de salud';
  const pedidas: boolean[] = [];
  const leida = await leerHojaLegible(15, async (soloImagen) => (pedidas.push(soloImagen), soloImagen ? buena : rota));
  ok(leida === buena && pedidas.join() === 'false,true', 'hoja por hoja también se relee de la imagen');
  ok(/No la des por no presentada/.test((await leerHojaLegible(15, async () => rota)) ?? ''), 'si ni así se lee, no se da por no presentada');
  ok((await leerHojaLegible(15, async () => buena)) === buena && (await leerHojaLegible(15, async () => null)) === null, 'la hoja buena y la bloqueada quedan como estaban');
  ok(!hojaIlegible('± 5 °C ≤ 30 m² ½" Ø µg/mL ☒ Sí ☐ No '.repeat(10)), 'ni una ficha técnica con símbolos');
}

console.log('— La redacción del acta (14/12/2026)');
{
  const o = oraciones('No es similar (los bienes como tabletas (ej. Ferroso sulfato) no lo son). El comité decide.');
  ok(o.length === 2, 'no se corta en «ej.» ni dentro de un paréntesis');
  ok(recortar('El comité debe decidir si son similares según las Bases.', 40).endsWith('…'), 'lo que no cabe se corta en una palabra');
  const ficha = (x: Partial<FichaRequisito>) => ({ id: 'a', requisito: 'Experiencia del postor', reglaBases: '', evidencia: [], jurisprudencia: [], confianza: 'alta', hallazgo: 'Conclusión: queda para el comité. Contrataciones revisadas: 1. VENTA', resultado: 'revision_humana', ...x }) as unknown as FichaRequisito;
  const etapa = (nombre: string, f: FichaRequisito[], resultado: string) => ({ etapa: nombre, fichas: f, resultado, subsanaciones: [], fundamento: nombre === 'calificacion' ? 'Revisión humana: repetido' : '', puntaje: 5 });
  const postor = (resultado: string) => ({ postor: 'A', prelacion: 1, puntajeTotal: 90, puntajeTecnico: 5, etapas: [etapa('admision', [], 'cumple'), etapa('calificacion', [ficha({ resultado: resultado as never, conflicto: 'Una revisión concluyó «cumple» y la otra, «queda para el comité»' })], resultado), etapa('evaluacion', [], 'cumple')] });
  const bases = { procedimiento: {}, admision: [], calificacion: [], factores: [], puntajeTecnicoMinimo: null, evaluacionEconomica: null, advertencias: [] };
  const acta = (r: string) => construirActa({ bases, postores: [postor(r)] } as never);
  ok(/orden de prelación es provisional/.test(acta('revision_humana')) && !/se otorga la buena pro/.test(acta('revision_humana')), 'con algo por decidir, el acta no otorga la buena pro');
  ok(/se otorga la buena pro/.test(acta('cumple')), 'sin nada pendiente, sí');
  // Desde el documento 27 (21/12/2026) las revisiones que no coinciden van al reporte interno, no al acta.
  const reporte = piezasAMarkdown(piezasDelReporte({ bases, postores: [postor('revision_humana')] } as never));
  ok(!/CRITERIOS DIVERGENTES|Una revisión concluyó/.test(acta('revision_humana')) && /Una revisión concluyó/.test(reporte), 'dos lecturas distintas no son criterios del Tribunal: van al reporte interno');
  ok(!/repetido/.test(acta('revision_humana')), 'el motivo no se repite debajo del cuadro');
}

console.log('— Las escalas, del texto de las Bases (14/12/2026)');
{
  const bases = 'B.1 EXPERIENCIA ADICIONAL DEL PERSONAL CLAVE … 35 puntos Más de 3 años: 35 puntos Más de 2 hasta 3 años: 25 puntos C. INTEGRIDAD\nA. EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD … M >= 90,000.0020: 50 puntos M >= 70,000.00 y < 90,000.00: 40 puntos M > 50,000.0021 y < 70,000.00: 30 puntos';
  const t = tramosDeTiempo(bases);
  ok(t.length === 2 && t[0].desde === 36 && t[0].puntos === 35 && t[1].desde === 24 && t[1].puntos === 25, 'más de 3 años y más de 2 hasta 3');
  const f = (requisito: string, puntaje: number) => ({ id: requisito, requisito, reglaBases: 'según el monto acreditado', puntaje, puntajeMaximo: 50, hallazgo: '', evidencia: [], jurisprudencia: [], confianza: 'alta', resultado: 'cumple' }) as unknown as FichaRequisito;
  const calificacion = [{ ...f('Experiencia', 0), montoComputable: 72_000, personalVerificado: [{ cargo: 'Técnico', profesional: 'R', exigidos: 24, acreditados: 32 }] }] as unknown as FichaRequisito[];
  const r = puntajesPorCuenta([f('Experiencia adicional del personal clave', 35), f('Experiencia adicional del postor en la especialidad', 50)], calificacion, [], bases);
  ok(r[0].puntaje === 25 && r[1].puntaje === 40, `32 meses son 25 puntos y S/ 72,000 son 40, aunque el resumen no traiga la escala (${r[0].puntaje}, ${r[1].puntaje})`);
}

hojas().then(() => {
  console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
  process.exit(fallos ? 1 : 0);
});
