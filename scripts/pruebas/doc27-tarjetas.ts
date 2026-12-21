/**
 * Documento 27 de César (21/12/2026): cada contrato de la experiencia del
 * postor y cada certificado del personal en su propia tarjeta, con su
 * estado, su importe y su observación, y el sustento sin repetir el
 * detalle de cada uno.
 *
 * Sin red, sin IA y sin base: entidades e importes inventados.
 *
 * Uso: npx tsx scripts/pruebas/doc27-tarjetas.ts
 */
import { actaADocx, construirActa } from '../../src/lib/evaluacion/acta';
import { complementoADocx, piezasDeLosAnexos, piezasDelReporte } from '../../src/lib/evaluacion/acta-complementos';
import { piezasAMarkdown } from '../../src/lib/documentos/markdown';
import { writeFileSync } from 'node:fs';
import { expedienteDeEjemplo } from '../../src/lib/evaluacion/ejemplo-de-ofertas';
import type { FichaRequisito } from '../../src/lib/evaluacion/etapas';
import { conHastaLaActualidad, emitidoAntesDelFin, mesesSinTraslape } from '../../src/lib/evaluacion/personal';
import { aniosDeLaExperiencia, diaDe, fechaDeReferencia, juzgarAntiguedad } from '../../src/lib/evaluacion/antiguedad';
import { contratistaAjeno, cuentaDeLaExperiencia, duplicadas, medioPorLaPagina, mismoNombre, sinDocumentos, type Contratacion } from '../../src/lib/evaluacion/experiencia';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

const ficha: FichaRequisito = {
  id: 'experiencia',
  requisito: 'Experiencia del postor en la especialidad',
  reglaBases: '',
  documentoPresentado: '',
  evidencia: [],
  hallazgo: 'Acredita la experiencia.',
  jurisprudencia: [],
  resultado: 'cumple',
  confianza: 'alta',
};

const contrato = (n: string, x: Partial<Contratacion> = {}): Contratacion => ({
  n,
  cliente: `Entidad de ejemplo ${n}`,
  objeto: 'Servicio de limpieza de locales',
  tipo: 'servicio',
  folio: `Folios ${n}0 a ${n}5`,
  montoDeclarado: 100_000,
  montoQueConsta: 100_000,
  documentoDeCierre: 'Conformidad del servicio',
  participacion: 100,
  consorcioSinPorcentaje: false,
  tieneModificaciones: false,
  sustentoModificaciones: '',
  montoFinalCierto: null,
  notas: [],
  similarDudoso: '',
  descartada: false,
  incongruencias: [],
  montoIncongruente: false,
  ...x,
});

const EXTRACTO = 'Monto facturado acumulado equivalente a S/ 250,000.00. Acreditación: contratos con su conformidad o comprobantes de pago cancelados.';

console.log('\n— Cada contrato con su estado e importe —');
{
  const r = cuentaDeLaExperiencia({
    ficha,
    extracto: EXTRACTO,
    objeto: 'servicio',
    esMype: false,
    general: 250_000,
    mype: null,
    fallidas: 0,
    lista: [
      contrato('1'),
      contrato('2', { participacion: 60, montoQueConsta: 200_000, montoDeclarado: 120_000 }),
      contrato('3', { consorcioSinPorcentaje: true, participacion: 100 }),
      contrato('4', { montoQueConsta: null, notas: ['solo presenta el reporte SIAF, que no emite una entidad financiera'] }),
      contrato('5', { incongruencias: ['el monto en números (S/ 50,000.00) y en letras (cinco mil soles) no coincide'], montoQueConsta: 50_000, montoDeclarado: 50_000 }),
    ],
  });
  const c = r.contrataciones ?? [];
  ok(c.length === 5, `cinco tarjetas (${c.length})`);
  ok(c[0]?.estado === 'computa' && c[0].importe === 100_000 && c[0].observaciones.length === 0, '1: computa entero y sin observación');
  ok(c[1]?.estado === 'computa' && c[1].importe === 120_000, `2: en consorcio computa su 60 % (${c[1]?.importe})`);
  ok(c[2]?.estado === 'no_computa' && c[2].importe === 0 && /promesa formal/.test(c[2].observaciones.join(' ')), '3: consorcio sin porcentaje no computa y dice por qué');
  ok(c[3]?.estado === 'no_computa' && /SIAF/.test(c[3].observaciones.join(' ')), '4: solo SIAF no computa');
  ok(c[4]?.estado === 'por_verificar' && c[4].importe === 50_000 && /no cuadra/.test(c[4].observaciones.join(' ')), '5: incongruente se cuenta y queda por verificar');
  ok(r.montosDeLaExperiencia?.exigido === 250_000 && r.montosDeLaExperiencia.computable === 270_000, `montos de la cabecera (${JSON.stringify(r.montosDeLaExperiencia)})`);
  ok(r.montosDeLaExperiencia?.declarado === 470_000, 'el declarado suma lo que declara el postor');
  // El sustento breve no repite lo de cada contrato; el hallazgo entero sí, para el acta.
  ok(!!r.sustentoBreve && !/Contratación 3/.test(r.sustentoBreve) && /Conclusión/.test(r.sustentoBreve), 'el sustento breve es la conclusión sin el detalle de cada contrato');
  ok(/Contratación 3/.test(r.hallazgo) && /Contrataciones revisadas/.test(r.hallazgo), 'el hallazgo para el acta sigue con todo');
  ok(r.hallazgo.startsWith(r.sustentoBreve!.slice(0, 60)) && r.largoDelHallazgo === r.hallazgo.length, 'la pantalla reconoce que el sustento breve es del hallazgo vigente');
}

console.log('\n— Lo general va en el sustento, no en un contrato —');
{
  const r = cuentaDeLaExperiencia({
    ficha,
    extracto: 'Monto facturado acumulado equivalente a S/ 250,000.00. Se consideran servicios similares: limpieza y la ejecución de obras de edificación. Acreditación: contratos con su conformidad.',
    objeto: 'servicio',
    esMype: false,
    general: 250_000,
    mype: null,
    fallidas: 0,
    lista: [contrato('1', { montoQueConsta: null })],
  });
  ok(r.contrataciones?.[0]?.estado === 'por_verificar', 'sin monto hallado y sin nota: por verificar, no descartado');
  ok(/Advertencia sobre las Bases/.test(r.sustentoBreve ?? ''), 'la advertencia sobre las Bases queda en el sustento');
  ok(!(r.contrataciones?.[0]?.observaciones ?? []).some((o) => /Advertencia/.test(o)), 'y no en la tarjeta del contrato');
}

console.log('\n— Ventana de antigüedad (RESUMEN; Res. 4710-2025-TCP-S1) —');
{
  ok(aniosDeLaExperiencia('… durante los quince (15) años anteriores a la fecha de la presentación de ofertas, que se computarán desde la fecha de la conformidad …') === 15, 'lee «quince (15) años anteriores»');
  ok(aniosDeLaExperiencia('en la venta de equipos iguales o similares en los últimos ocho años') === 8, 'lee «los últimos ocho años»');
  ok(aniosDeLaExperiencia('Monto facturado acumulado de S/ 100,000.00.') === null, 'sin ventana: null');
  ok(diaDe('12 de marzo de 2015')?.toISOString().slice(0, 10) === '2015-03-12' && diaDe('05/01/2024')?.toISOString().slice(0, 10) === '2024-01-05', 'lee fechas largas y dd/mm/aaaa');

  const hoy = new Date(Date.UTC(2026, 11, 21));
  const deBases = fechaDeReferencia('CALENDARIO … Presentación de ofertas: 10/12/2026 …', '', hoy);
  ok(deBases?.fuente === 'bases' && deBases.fecha.toISOString().slice(0, 10) === '2026-12-10', 'la fecha de presentación del calendario de las Bases');
  const oferta = '=== Página 1 ===\nCARTA DE PRESENTACIÓN DE LA OFERTA\nCiudad de ejemplo, 3 de diciembre de 2026\n=== Página 2 ===\nANEXO N° 1 DECLARACIÓN JURADA DE DATOS DEL POSTOR\nCiudad de ejemplo, 4 de diciembre de 2026';
  const deOferta = fechaDeReferencia('Las bases no traen calendario.', oferta, hoy);
  ok(deOferta?.fuente === 'oferta' && deOferta.fecha.toISOString().slice(0, 10) === '2026-12-04', 'si las Bases no la traen, la más reciente de la carta o el Anexo N° 1');

  const ref = { fecha: new Date(Date.UTC(2026, 11, 10)), fuente: 'bases' as const };
  const dos = (x: Record<string, unknown>) => [x, { ...x }];
  ok(juzgarAntiguedad({ lecturas: dos({ fechaCierre: '20/05/2015', pagos: [] }), anios: 15, referencia: ref }) === null, 'conformada dentro de los 15 años: se computa entera');
  const vieja = juzgarAntiguedad({ lecturas: dos({ fechaCierre: '20/05/2009', pagos: [] }), anios: 15, referencia: ref });
  ok(vieja?.estado === 'fuera' && /10\/12\/2011/.test(vieja.nota), `conformada en 2009: fuera, desde el 10/12/2011 (${vieja?.estado})`);
  const periodica = juzgarAntiguedad({
    lecturas: dos({ fechaCierre: '30/11/2011', pagos: [{ monto: 40_000, fecha: '31/10/2011' }, { monto: 30_000, fecha: '31/12/2011' }, { monto: 30_000, fecha: '31/01/2012' }] }),
    anios: 15,
    referencia: ref,
  });
  ok(periodica?.estado === 'parte' && periodica.parte === 60_000, `periódica: solo lo pagado dentro (${periodica?.parte})`);
  const enDuda = juzgarAntiguedad({ lecturas: [{ fechaCierre: '20/05/2009' }, { fechaCierre: '20/05/2019' }], anios: 15, referencia: ref });
  ok(enDuda?.estado === 'duda', 'si las lecturas no coinciden en la fecha, decide el comité');
  const una = juzgarAntiguedad({ lecturas: [{ fechaCierre: '20/05/2009' }], anios: 15, referencia: ref });
  ok(una?.estado === 'duda', 'una sola lectura no descarta');
  const cerca = juzgarAntiguedad({ lecturas: dos({ fechaCierre: '01/12/2011' }), anios: 15, referencia: { fecha: ref.fecha, fuente: 'oferta' } });
  ok(cerca?.estado === 'duda', 'a días del límite y con la fecha tomada de la oferta: al comité');
  ok(juzgarAntiguedad({ lecturas: dos({ fechaCierre: '' }), anios: 15, referencia: ref }) === null, 'sin fechas no se descarta nada');
  ok(juzgarAntiguedad({ lecturas: dos({ fechaCierre: '20/05/2009' }), anios: null, referencia: ref }) === null, 'si las Bases no fijan ventana, no se aplica');

  // En la cuenta: la de fuera no computa, la periódica solo su parte.
  const r = cuentaDeLaExperiencia({
    ficha,
    extracto: EXTRACTO,
    objeto: 'servicio',
    esMype: false,
    general: 250_000,
    mype: null,
    fallidas: 0,
    lista: [
      contrato('1'),
      contrato('2', { antiguedad: vieja! }),
      contrato('3', { antiguedad: periodica! }),
      contrato('4', { antiguedad: enDuda! }),
    ],
  });
  const c = r.contrataciones ?? [];
  ok(c[1]?.estado === 'no_computa' && /antes del inicio del período/.test(c[1].observaciones.join(' ')), '2: fuera del período no computa y lo dice');
  ok(c[2]?.estado === 'computa' && c[2].importe === 60_000, `3: periódica computa solo lo de dentro (${c[2]?.importe})`);
  ok(c[3]?.estado === 'por_verificar' && c[3].importe === 100_000, '4: en duda se cuenta y queda por verificar');
  ok(r.resultado === 'revision_humana' && /dentro del período que admiten las Bases/.test(r.hallazgo), `sin la dudosa no alcanza: decide el comité (${r.resultado})`);
}

console.log('\n— La detracción sola no es pago (Res. 5482-2025-TCP-S3) —');
{
  const spot = '=== Página 40 ===\nBANCO DE LA NACIÓN\nCONSTANCIA DE DEPÓSITO\nSISTEMA DE PAGO DE OBLIGACIONES TRIBUTARIAS D. LEG. 940\nDETRACCIÓN · Factura E001-120 · S/ 1,200.00';
  const estado = '=== Página 41 ===\nESTADO DE CUENTA · ABONO TRANSFERENCIA INTERBANCARIA Factura E001-120 S/ 8,800.00 · DETRACCIÓN S/ 1,200.00';
  const voucher = '=== Página 42 ===\nVOUCHER DE DEPÓSITO · Factura E001-121 · S/ 5,000.00';
  ok(medioPorLaPagina(spot, 'deposito') === 'detraccion', 'la constancia de la detracción no cuenta como depósito');
  ok(medioPorLaPagina(estado, 'estado_cuenta') === 'estado_cuenta', 'el estado de cuenta que también nombra la detracción sigue valiendo');
  ok(medioPorLaPagina(voucher, 'deposito') === 'deposito', 'un voucher sin detracción no cambia');
}

console.log('\n— La experiencia de un tercero (César, doc 27) —');
{
  const propios = ['CONSORCIO EJEMPLO DEL SUR', 'Constructora Ejemplo Andina S.A.C.', 'Ingeniería Ficticia Norte E.I.R.L.'];
  ok(mismoNombre('Constructora Ejemplo Andina S.A.C.', 'CONSTRUCTORA EJEMPLO ANDINA SAC'), 'el mismo nombre con otra puntuación');
  ok(contratistaAjeno([{ contratista: 'CONSTRUCTORA EJEMPLO ANDINA S.A.C.' }, { contratista: 'Constructora Ejemplo Andina SAC' }], propios) === null, 'del integrante: no es ajeno');
  ok(contratistaAjeno([{ contratista: 'Servicios Otra Persona Lejana S.R.L.' }, { contratista: 'OTRA PERSONA LEJANA SRL' }], propios) !== null, 'de otra empresa en las dos lecturas: ajeno');
  ok(contratistaAjeno([{ contratista: 'Servicios Otra Persona Lejana S.R.L.' }, { contratista: '' }], propios) === null, 'si una lectura no lo nombra, no se marca');
  ok(contratistaAjeno([{ contratista: 'CONSORCIO VIAL LEJANO', enConsorcio: true }, { contratista: 'CONSORCIO VIAL LEJANO', enConsorcio: true }], propios) === null, 'en un consorcio anterior manda su promesa, no el nombre');
  const r = cuentaDeLaExperiencia({
    ficha,
    extracto: EXTRACTO,
    objeto: 'servicio',
    esMype: false,
    general: 250_000,
    mype: null,
    fallidas: 0,
    lista: [contrato('1', { montoQueConsta: 200_000, montoDeclarado: 200_000 }), contrato('2', { contratistaAjeno: 'Servicios Otra Persona Lejana S.R.L.' })],
  });
  ok(r.contrataciones?.[1]?.estado === 'por_verificar' && /no es el postor ni uno de sus integrantes/.test(r.contrataciones[1].observaciones.join(' ')), 'en su tarjeta: por verificar y por qué');
  ok(r.resultado === 'revision_humana' && /experiencia del postor o de un integrante/.test(r.hallazgo), 'si de ella depende el monto, decide el comité');
}

console.log('\n— El anexo y los documentos, con las mismas contrataciones (César, doc 27) —');
{
  const r = cuentaDeLaExperiencia({
    ficha,
    extracto: EXTRACTO,
    objeto: 'servicio',
    esMype: false,
    general: 250_000,
    mype: null,
    fallidas: 0,
    lista: [contrato('1', { montoQueConsta: 200_000, montoDeclarado: 200_000 }), sinDocumentos({ n: '2', cliente: 'Entidad de ejemplo 2', objeto: 'Limpieza', montoDeclarado: 80_000 })],
  });
  ok(r.contrataciones?.length === 2, 'la declarada sin documentos sigue en la lista');
  const d = cuentaDeLaExperiencia({ ficha, extracto: EXTRACTO, objeto: 'servicio', esMype: false, general: 250_000, mype: null, fallidas: 0, lista: [contrato('1', { montoDeclarado: 10_769, montoQueConsta: 107_690, participacion: 50 })] });
  ok(/declara S\/ 10,769\.00 y sus documentos acreditan S\/ 107,690\.00; se computa como máximo lo declarado/.test(d.contrataciones?.[0]?.observaciones.join(' ') ?? '') && d.contrataciones?.[0]?.importe === 10_769, 'el monto del anexo distinto del de los documentos se dice en su tarjeta');
  ok(r.contrataciones?.[1]?.estado === 'por_verificar' && /no se ubicaron sus documentos/.test(r.contrataciones[1].observaciones.join(' ')), 'queda por verificar y dice que no se ubicaron sus documentos');
  ok(r.resultado === 'revision_humana', `con ella se alcanzaría: decide el comité (${r.resultado})`);
}

console.log('\n— Duplicidades (César, doc 27) —');
{
  const a = contrato('1');
  const b = contrato('2', { folio: a.folio });
  const c = contrato('3', { cliente: a.cliente, objeto: a.objeto, folio: 'Folios 90 a 95' });
  const d = contrato('4');
  const m = duplicadas([a, b, c, d]);
  ok(/mismas páginas que la contratación 1/.test(m.get(b) ?? ''), 'mismas páginas que otra: se marca');
  ok(/mismo cliente, el mismo objeto y el mismo monto/.test(m.get(c) ?? ''), 'mismo cliente, objeto y monto: se marca');
  ok(!m.has(a) && !m.has(d), 'la primera y las distintas no');
  const r = cuentaDeLaExperiencia({ ficha, extracto: EXTRACTO, objeto: 'servicio', esMype: false, general: 250_000, mype: null, fallidas: 0, lista: [a, b, contrato('5', { montoQueConsta: 60_000, montoDeclarado: 60_000 })] });
  ok(r.contrataciones?.[1]?.estado === 'por_verificar' && r.resultado === 'revision_humana', `la repetida se cuenta y, si de ella depende, decide el comité (${r.resultado})`);
}

console.log('\n— Personal: «hasta la actualidad» y años de dos dígitos —');
{
  const x = conHastaLaActualidad({ desde: '01/03/2024', hasta: 'actualidad', emitido: '31/08/2024' });
  ok(x.hasta === '31/08/2024' && x.hastaLaActualidad === true, '«hasta la actualidad» vale hasta la fecha de emisión (Res. 01580-2026-TCP-S5)');
  ok(emitidoAntesDelFin(x) === null, 'y no se toma por emitido antes de terminar el período');
  ok(Math.round(mesesSinTraslape([x]) ?? 0) === 6, `seis meses (${mesesSinTraslape([x])})`);
  ok(conHastaLaActualidad({ desde: '01/03/2024', hasta: 'a la fecha', emitido: '' }).hasta === 'a la fecha', 'sin fecha de emisión no se inventa el fin');
  ok(conHastaLaActualidad({ desde: '01/03/2024', hasta: '30/06/2024', emitido: '01/07/2024' }).hasta === '30/06/2024', 'con fecha de fin no cambia nada');
  ok(Math.round(mesesSinTraslape([{ desde: '01/01/19', hasta: '31/12/19' }]) ?? 0) === 12, 'lee «01/01/19 – 31/12/19» como 2019');
}

console.log('\n— El acta no aprueba una buena pro pendiente (César, doc 27) —');
{
  const ej = expedienteDeEjemplo();
  const acta = construirActa({ bases: ej.bases, postores: ej.postores, finales: ej.finales, expediente: ej.expediente });
  ok(/prelación es provisional/.test(acta), 'el ejemplo tiene un punto por decidir: la prelación es provisional');
  ok(/la buena pro no se otorga en este acto/.test(acta) && !/evaluación de las ofertas y otorgamiento de la buena pro/.test(acta), 'y el acuerdo no aprueba el otorgamiento');
  for (const p of ej.postores) for (const e of p.etapas) for (const f of e.fichas) if (f.resultado === 'revision_humana') f.resultado = 'cumple';
  const sinPendientes = construirActa({ bases: ej.bases, postores: ej.postores, finales: ej.finales, expediente: ej.expediente });
  ok(/se otorga la buena pro/.test(sinPendientes) && /evaluación de las ofertas y otorgamiento de la buena pro/.test(sinPendientes), 'sin pendientes, el acuerdo aprueba el otorgamiento');
  ok(/evaluación de cada contratación/.test(acta) && /Empresa Minera de ejemplo S\.A\./.test(acta) && /No se computa/.test(acta), 'el acta trae un cuadro por contrato con su resultado');
  ok(!/Contrataciones revisadas/.test(acta.slice(acta.indexOf('Importaciones Nazca'))), 'y el análisis del requisito no repite el detalle en un párrafo');
}

console.log('\n— Tres documentos: acta, anexos y reporte (César, doc 27) —');
(async () => {
  const ej = expedienteDeEjemplo();
  const datos = { bases: ej.bases, postores: ej.postores, finales: ej.finales, expediente: ej.expediente };
  const acta = construirActa(datos);
  const anexos = piezasAMarkdown(piezasDeLosAnexos(datos));
  const reporte = piezasAMarkdown(piezasDelReporte(datos));
  ok(!/confianza|lectura|revisiones de la oferta/i.test(acta), 'el acta oficial no habla de confianza ni de lecturas');
  ok(/ANEXOS DE EVALUACIÓN DETALLADA/.test(anexos) && /Contratación N\.° 4: Empresa Minera de ejemplo S\.A\./.test(anexos) && /Folios 22 a 41/.test(anexos), 'los anexos traen cada contrato con sus folios');
  ok(/Documento interno/.test(reporte) && /Borrador/.test(reporte) && /Sistema de gestión de la calidad/.test(reporte), 'el reporte dice que es borrador y qué falta decidir');
  ok(/REGISTRO DE VALIDACIONES/.test(reporte), 'el reporte tiene el registro de validaciones');
  const [a, b, c] = await Promise.all([actaADocx(datos), complementoADocx(datos, 'anexos'), complementoADocx(datos, 'reporte')]);
  ok(a.length > 5000 && b.length > 5000 && c.length > 5000, 'los tres salen en Word');
  if (process.env.GUARDAR) {
    writeFileSync('tmp/acta-ejemplo.docx', a);
    writeFileSync('tmp/anexos-ejemplo.docx', b);
    writeFileSync('tmp/reporte-ejemplo.docx', c);
  }
  console.log(fallas ? `\n❌ ${fallas} falla(s)` : '\n✅ Todo bien');
  process.exit(fallas ? 1 : 0);
})();
